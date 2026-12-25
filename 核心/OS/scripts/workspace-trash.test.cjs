// AI-CHAIN: workspace.canvas -> desktop.ipc | Isolated workspace, fake recycle bin, synthetic receipts only.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const os=require('node:os');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createWorkspaceProgram}=require('../Program/workspace/desktop.cjs');
const data=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const model={profile_id:'test',model_id:'fixture',config_revision:'1'};

async function setup(t){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'iris-recycle-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const bin=path.join(root,'bin'),moves=[];
  await fs.mkdir(bin);
  const state={move:file=>fs.rename(file,path.join(bin,path.basename(file)))};
  const launch=extra=>createWorkspaceProgram({
    dataRoot:root,downloads:path.join(root,'downloads'),generatedRoot:root,
    decodeImage:data=>({width:1,height:1,data}),
    imageCall:async()=>{throw Error('离线测试不调用模型');},
    trashItem:async file=>{moves.push(file);await state.move(file);},...extra
  });
  const desk=launch(),{current:projectId}=await desk.invoke('open');
  const dir=path.join(root,'projects',projectId);
  const item=await desk.invoke('import',{projectId,bytes:data,name:'花.png'});
  const src=path.join(dir,'assets',item.file);
  const card={placementId:'p',artifactId:'art',activeVersionId:'v1',x:30,y:20,coordRef:'A1'};
  const ref={projectId,placementId:'p',artifactId:'art',versionId:'v1',file:item.file};
  const art={artifactId:'art',name:'花',versions:[{...item,versionId:'v1'}]};
  const scene={canvasSchemaVersion:1,projectId,placements:[card],artifacts:{art},drafts:{'artist-default/art':'保留原稿'},
    camera:{x:0,y:0,scale:1},folders:[],selected:['p'],reference:ref,placed:{},jobs:[],serial:1};
  const args={projectId,placementId:'p',artifactId:'art',versionId:'v1',revision:1};
  const save=(revision=0)=>desk.invoke('save',{projectId,scene,revision});
  const trash=extra=>desk.invoke('trash',{...args,...extra});
  return {root,bin,state,moves,launch,desk,projectId,dir,item,src,card,ref,art,scene,args,save,trash};
}

test('right-click recycles the bound project file once, protects exports, retires an empty folder and rejects stale writers',async t=>{
  const {root,bin,src,card,scene,args,desk,item,launch,moves,save,trash}=await setup(t);
  card.containerId='folder';
  scene.folders.push({containerId:'folder',name:'组',ids:['p'],x:0,y:0});
  await save();
  const outside=path.join(root,'原图.png');await fs.writeFile(outside,data);
  const copy=await desk.invoke('export',{...args,...item});
  const reply=await desk.user({action:'trash',...args,path:outside,file:'../原图.png'});
  assert.equal(reply.ok,true);
  const result=reply.value;
  assert.equal(result.revision,2);
  assert.equal(result.shared,false);
  assert.deepEqual(moves,[src]);
  assert.deepEqual(result.scene.placements,[]);
  assert.deepEqual(result.scene.selected,[]);
  assert.deepEqual(result.scene.folders,[]);
  assert.deepEqual(result.scene.artifacts,{});
  assert.deepEqual(result.scene.drafts,scene.drafts);
  assert.equal(result.scene.reference,null);
  for(const file of [outside,copy.path,path.join(bin,item.file)])assert.deepEqual(await fs.readFile(file),data);
  await assert.rejects(fs.stat(src),{code:'ENOENT'});
  await assert.rejects(desk.invoke('preview',{projectId:args.projectId,file:item.file}));
  await assert.rejects(trash(),/重新选择/);
  await assert.rejects(save(1),/阻止覆盖/);
  assert.deepEqual((await launch().invoke('open')).scene,result.scene);
  assert.deepEqual(moves,[src]);
});

test('other placements and independent copies share bytes until the last reference',async t=>{
  const {scene,card,item,src,save,trash,desk,moves}=await setup(t);
  scene.placements.push({...card,placementId:'q'},{...card,placementId:'r',artifactId:'copy'});
  scene.artifacts.copy={artifactId:'copy',versions:[{...item,versionId:'v1'}]};
  await save();
  const p=await trash();
  assert(p.shared);assert(p.scene.artifacts.art);
  assert.equal(p.scene.reference,null);
  const q=await trash({placementId:'q',revision:p.revision});
  assert(q.shared);assert(!q.scene.artifacts.art);
  assert.equal(moves.length,0);
  assert.deepEqual(await fs.readFile(src),data);
  assert.equal((await desk.invoke('open')).scene.placements[0].placementId,'r');
  const r=await trash({placementId:'r',artifactId:'copy',revision:q.revision});
  assert.equal(r.shared,false);
  assert.deepEqual(moves,[src]);
});

test('a right-click removes only the chosen version and never touches a different historical file',async t=>{
  const {art,scene,desk,projectId,dir,save,trash,moves,src}=await setup(t);
  const bytes=Buffer.concat([data,Buffer.from('old')]);
  const older=await desk.invoke('import',{projectId,bytes,name:'第二版.png'});
  art.versions.push({...older,versionId:'v2'});
  art.adoptedVersionId='v1';
  scene.placed['canvas-legacy']={artifactId:'art',placementId:'p',versionId:'v1'};
  await save();
  const result=await trash();
  assert.deepEqual(moves,[src]);
  assert.deepEqual(result.scene.placed,scene.placed);
  assert(!result.scene.artifacts.art.adoptedVersionId);
  assert.deepEqual(result.scene.artifacts.art.versions.map(v=>v.versionId),['v2']);
  assert.deepEqual(await fs.readFile(path.join(dir,'assets',older.file)),bytes);
});

test('a switch, mismatched identities and stale revisions never reach the system adapter',async t=>{
  const {src,save,desk,trash,moves}=await setup(t);
  await save();
  for(const patch of [{revision:'1'},{revision:0},{placementId:'missing'},{artifactId:'other'},
    {versionId:'v2'},{projectId:'../../other'}])await assert.rejects(trash(patch),/重新选择/);
  await desk.invoke('open',{create:true});
  await assert.rejects(trash(),/重新选择/);
  assert.deepEqual(moves,[]);assert.deepEqual(await fs.readFile(src),data);
});

test('no adapter, denied move or a no-op never removes the artwork or consumes a revision',async t=>{
  const {args,launch,save,trash,state,src,moves,scene}=await setup(t);
  await save();
  await assert.rejects(launch({trashItem:undefined}).invoke('trash',args),/回收站/);
  for(const move of [async()=>{throw Error('EACCES');},async()=>{}]){
    state.move=move;
    await assert.rejects(trash(),/回收站|未移走/);
    const restored=await launch().invoke('open');
    assert.equal(restored.revision,1);
    assert.deepEqual(restored.scene,scene);
    assert.deepEqual(await fs.readFile(src),data);
  }
  assert.deepEqual(moves,[src,src]);
});

test('hash changes, linked files and a substituted assets directory cannot redirect deletion',async t=>{
  const {root,item,src,save,trash,moves}=await setup(t);
  await save();
  await fs.writeFile(src,Buffer.from('unrelated'));
  await assert.rejects(trash(),/校验/);
  await fs.writeFile(src,data);
  const external=path.join(root,'external.png');
  await fs.link(src,external);
  await assert.rejects(trash(),/重新选择/);
  const assets=path.dirname(src),real=path.join(root,'original-assets');
  await fs.rename(assets,real);
  await fs.symlink(real,assets,process.platform==='win32'?'junction':'dir');
  await assert.rejects(trash(),/目录|重新选择/);
  assert.deepEqual(moves,[]);
  assert.deepEqual(await fs.readFile(path.join(real,item.file)),data);
  assert.deepEqual(await fs.readFile(external),data);
});

test('an interrupted shell transfer resolves from disk without calling the shell on startup or replaying the previous image',async t=>{
  const {state,save,trash,dir,src,scene,moves,launch}=await setup(t);
  await save();
  const move=state.move,files=['scene.json','scene.previous.json','scene.delta.json'].map(name=>path.join(dir,name));
  let pending;
  state.move=async file=>{
    pending=await Promise.all(files.map(name=>fs.readFile(name)));
    await move(file);
  };
  const result=await trash();
  const simulateCrash=()=>Promise.all(files.map((file,i)=>fs.writeFile(file,pending[i])));
  await simulateCrash();
  const moved=await launch().invoke('open');
  assert.equal(moved.revision,2);assert.deepEqual(moved.scene,result.scene);
  await fs.writeFile(files[0],'{');
  await fs.writeFile(files[2],'{');
  assert.deepEqual((await launch().invoke('open')).scene,result.scene);
  await fs.writeFile(src,data);
  await simulateCrash();
  const prior=await launch().invoke('open');
  assert.equal(prior.revision,1);assert.deepEqual(prior.scene,scene);
  assert.deepEqual(moves,[src]);
});

test('a simultaneous delete and stale save cannot move a new revision',async t=>{
  const {src,save,trash,moves}=await setup(t);
  await save();
  const [first,next,stale]=await Promise.allSettled([trash(),trash(),save(1)]);
  assert.equal(first.status,'fulfilled');assert.equal(next.status,'rejected');assert.equal(stale.status,'rejected');
  assert.deepEqual(moves,[src]);
});

test('another desktop cannot misinterpret a live shell call as an interrupted session',async t=>{
  const {state,save,trash,launch}=await setup(t);
  await save();
  const move=state.move;
  const fresh=launch();
  let opening;
  state.move=async file=>{
    opening=await fresh.invoke('open').catch(e=>e);
    await move(file);
  };
  const result=await trash();
  assert.match(opening.message,/删除尚待核对/);
  assert.deepEqual((await fresh.invoke('open')).scene,result.scene);
});

test('a shell that moves the file and loses its reply leaves no dangling card and never claims success',async t=>{
  const {state,save,trash,launch,moves,src}=await setup(t);
  await save();
  const move=state.move;
  state.move=async file=>{await move(file);throw Error('Reply unavailable');};
  await assert.rejects(trash(),/核对回收站/);
  const current=await launch().invoke('open');
  assert.equal(current.revision,2);assert.deepEqual(current.scene.placements,[]);
  assert.deepEqual(moves,[src]);
});

test('a project predating selection and receipts can remove one image without discarding its neighbor',async t=>{
  const {scene,card,args,save,trash}=await setup(t);
  delete scene.placed;delete scene.selected;
  scene.placements.push({...card,placementId:'next'});
  await save();
  const result=await trash(args);
  assert.equal(result.shared,true);
  assert.deepEqual(result.scene.placements.map(p=>p.placementId),['next']);
  assert.deepEqual(result.scene.placed,{});assert.deepEqual(result.scene.selected,[]);
});

test('legacy images need neither feedback field, new scores and comments are bounded',async t=>{
  const {save,art,launch}=await setup(t);
  await save();
  const v=art.versions[0];
  for(const bad of [0,101,1.2,'50',null]){
    v.score=bad;await assert.rejects(save(1),/评分/);
  }
  for(const score of [1,100]){
    v.score=score;v.comment='星'.repeat(500);
    await save(score===1?1:2);
    const copy=(await launch().invoke('open')).scene.artifacts.art.versions[0];
    assert.equal(copy.score,score);assert.equal(copy.comment,v.comment);
  }
  for(const bad of ['星'.repeat(501),{},null]){
    v.comment=bad;await assert.rejects(save(3),/评价/);
  }
});

async function virtualArtist(lab,wait){
  const {root,launch,projectId,item}=lab;
  const generated=path.join(root,item.file),actions=[];
  await fs.writeFile(generated,data);
  const owner={actor_id:'artist-default',region_id:'artist-default',project_id:projectId,session_id:'fixture'};
  const desk=launch({imageCall:async p=>{
    actions.push(p.action);
    if(p.action==='models')return {owner,access:{enabled:true},models:[{...model,ready:true,edit:true}]};
    if(p.action!=='create')throw Error('Unexpected dispatch');
    if(wait)await wait();
    return {batch_id:p.request_id,state:'completed',completed:1,submitted:1,images:[{id:item.sha256,path:generated}],
      canvas:{...owner,model_binding:model,coord_ref:p.coord_ref,target_artifact_id:p.target_artifact_id,
        source_artifact_id:p.source_artifact_id,source_version_id:p.source_version_id}};
  }});
  return {desk,generated,actions};
}

test('a paid original remains in the receipt store, reopening cannot auto-place a recycled image or pay again',async t=>{
  const api=await import('../Program/workspace/scene.mjs');
  const lab=await setup(t);
  const {projectId,scene,args,save,src,moves,launch}=lab;
  scene.placements=[];scene.artifacts={};scene.reference=null;
  const {desk,generated,actions}=await virtualArtist(lab);
  const job=await desk.invoke('submit',{projectId,id:'canvas-first',prompt:'花',model,
    artifactId:'art',placementId:'p',position:{x:0,y:0},coord:'A1'});
  assert.ok(api.acceptResult(scene,job));
  delete scene.placed[job.id]; // legacy data keeps a request ID but has no marker
  await save();
  const result=await desk.invoke('trash',args);
  assert.equal(result.shared,false);
  assert.deepEqual(moves,[src]);assert.deepEqual(await fs.readFile(generated),data);
  const resumed=await launch().invoke('open');
  assert.equal(resumed.jobs[0].id,job.id);
  assert.equal(resumed.jobs[0].state,'completed');
  assert.equal(api.acceptResult(resumed.scene,resumed.jobs[0]),null);
  assert.equal(resumed.scene.placements.length,0);
  assert.deepEqual(actions,['models','create']);
});

test('an unplaced delivery sharing the same content keeps its bytes and can still be placed',async t=>{
  const {acceptResult}=await import('../Program/workspace/scene.mjs');
  const lab=await setup(t),{projectId,args,save,src,moves,launch}=lab;
  const {desk}=await virtualArtist(lab);
  await save();
  const order=await desk.invoke('submit',{projectId,id:'canvas-next',prompt:'树',model,
    artifactId:'other',placementId:'new',position:{x:380,y:0},coord:'B1'});
  const result=await desk.invoke('trash',args);
  assert(result.shared);assert(!moves.length);
  const resumed=await launch().invoke('open');
  assert.equal(acceptResult(resumed.scene,order).placementId,'new');
  assert.deepEqual(await fs.readFile(src),data);
});

test('a redraw holding the live source fences deletion without resubmitting or touching the file',async t=>{
  const lab=await setup(t),{args,ref,save,src,moves}=lab;
  const sent=Promise.withResolvers(),done=Promise.withResolvers();
  const {desk}=await virtualArtist(lab,()=>{sent.resolve();return done.promise;});
  await save();
  const result=desk.invoke('submit',{...args,id:'canvas-edit',prompt:'冬天',model,coord:'A1',reference:ref});
  await Promise.race([sent.promise,result]);
  try{
    await assert.rejects(desk.invoke('trash',args),/使用此图/);
    assert(!moves.length);assert.deepEqual(await fs.readFile(src),data);
  }finally{
    done.resolve();assert.equal((await result).state,'completed');
  }
});
