'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {createHash,randomUUID}=require('node:crypto');
const {createWorkspaceProgram}=require('../Program/workspace/desktop.cjs');
const raw=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const digest=createHash('sha256').update(raw).digest('hex');
const model={profile_id:'img',model_id:'sample',config_revision:'fixture'};
test('a cut is checked against the native clipboard revision immediately before writing the scene',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'canvas-cut-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 let sequence=19,reads=0;
 const desk=createWorkspaceProgram({dataRoot:root,downloads:root,generatedRoot:root,
  readClipboard:async(id,probe)=>{assert(probe);reads++;return {sequence};}});
 const {current:projectId}=await desk.invoke('open');
 const scene={canvasSchemaVersion:1,projectId,camera:{x:4,y:0,scale:1},placements:[],folders:[],artifacts:{}};
 await desk.invoke('save',{projectId,scene,revision:0});
 scene.camera.x=25;
 await assert.rejects(desk.invoke('save',{projectId,scene,revision:1,cutSequence:18}),/剪贴板/);
 const original=await desk.invoke('open');
 assert.equal(original.scene.camera.x,4);assert.equal(original.revision,1);
 await desk.invoke('save',{projectId,scene,revision:1,cutSequence:19});
 assert.equal((await desk.invoke('open')).scene.camera.x,25);
 assert.equal(reads,2);
});
async function fixture(t,accounting=false){
 const dataRoot=await fs.mkdtemp(path.join(os.tmpdir(),'Aieyra 画布 '));
 t.after(()=>fs.rm(dataRoot,{recursive:true,force:true}));
 const options={dataRoot,downloads:path.join(dataRoot,'out'),generatedRoot:dataRoot,decodeImage:data=>({data,width:1,height:1})};
 let submits=0,order;
 const imageCall=async p=>{
  if(p.action==='models')return {owner:{project_id:p.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'example'},access:{revision:4,enabled:true},models:[{...model,ready:true,edit:true}]};
  if(p.action==='create'){
   order={batch_id:p.request_id,canvas:{session_id:p.session_id,target_artifact_id:p.target_artifact_id,project_id:p.project_id,
    actor_id:p.actor_id,region_id:p.region_id,model_binding:p.model_binding,coord_ref:p.coord_ref,
    source_artifact_id:p.source_artifact_id,source_version_id:p.source_version_id},state:'prepared'};
   return order;
  }
  if(p.action==='run'){
   submits++;
   const file=path.join(dataRoot,digest+'.png');
   await fs.writeFile(file,raw);
   order={...order,images:[{id:digest,path:file}],state:'completed',submitted:1,completed:1};
   if(accounting)return {...order,state:'accounting_failed',accounting_error:'ENOSPC'};
   throw Error('lost reply after dispatch');
  }
  assert.equal(p.action,accounting?'recover':'status');
  return order;
 };
 const open=()=>createWorkspaceProgram({...options,imageCall});
 return {open,count:()=>submits,dataRoot};
}
test('clipboard bridge passes the native owner, works with file lists and imports a screenshot only on paste',async t=>{
 const {createClipboardBridge}=require('../Program/workspace/clipboard.cjs');
 const dataRoot=await fs.mkdtemp(path.join(os.tmpdir(),'画布剪贴板 '));
 t.after(()=>fs.rm(dataRoot,{recursive:true,force:true}));
 let sequence=198,files=[],reads=0;
 const owner=()=>({getNativeWindowHandle:()=>Buffer.from('7856341242000000','hex')});
 const clipboard={readImage(){reads++;return {isEmpty:()=>false,toPNG:()=>raw};}};
 const rpc=async p=>{
   assert.equal(p.owner,BigInt('0x4212345678').toString());
   assert.equal(p.project_id,projectId);
   if(p.action==='copy'){sequence++;files=p.paths;}
   return {sequence,paths:files};
 };
 const desk=createWorkspaceProgram({dataRoot,downloads:dataRoot,generatedRoot:dataRoot,decodeImage:data=>({data,width:1,height:1}),
   ...createClipboardBridge({owner,clipboard,rpc})});
 const {current:projectId}=await desk.invoke('open');
 const item=await desk.invoke('import',{projectId,bytes:raw,name:'封面 月亮.png'});
 const refs=[item,{...item,name:'夜景 🌙.png'}];
 await desk.invoke('copy',{projectId,refs});
 assert.equal(files.length,2);
 for(const f of files)assert.deepEqual(await fs.readFile(f),raw);
 assert.equal((await desk.invoke('clipboard',{projectId,sequenceOnly:true})).sequence,199);
 assert.equal(reads,0);
 if(process.platform==='win32'){
   files.push(path.join(dataRoot,'无关文件.txt'));
   const result=await desk.invoke('clipboard',{projectId});
   assert.deepEqual(result.items.map(i=>i.name),refs.map(i=>i.name));
   assert.deepEqual(result.items.map(i=>i.sha256),[digest,digest]);
   assert.equal(result.errors.length,1);
   assert.equal(reads,0);
 }
 files=[];sequence++;
 const shot=await desk.invoke('clipboard',{projectId});
 assert.equal(reads,1);assert.equal(shot.items[0].sha256,digest);
 assert.equal(shot.items[0].name,'剪贴板.png');
});
test('original bytes, identical names, stale writes, project boundaries and restart',async t=>{
 const {open}=await fixture(t);
 const desk=open();
 const {current:projectId}=await desk.invoke('open');
 const a=await desk.invoke('import',{projectId,bytes:raw,name:'封面.png'});
 const b=await desk.invoke('import',{projectId,bytes:raw,name:'原图.png'});
 assert.equal(a.sha256,digest);assert.equal(a.file,b.file);
 const scene={canvasSchemaVersion:1,projectId,camera:{x:10,y:20,scale:2},folders:[],artifacts:{art:{artifactId:'art',versions:[{versionId:'v1',...a}]}},placements:[{placementId:'copy',artifactId:'art',activeVersionId:'v1',x:10,y:20}]};
 const p={projectId,scene,revision:0};
 assert.equal((await desk.invoke('save',p)).revision,1);
 await assert.rejects(desk.invoke('save',p),/阻止覆盖/);
 assert.deepEqual((await open().invoke('open')).scene,scene);
 const exports=await Promise.all([1,2].map(()=>desk.invoke('export',{projectId,...a,versionId:'v1'})));
 assert.equal(new Set(exports.map(x=>x.name)).size,2);
 assert(exports.some(x=>x.name==='封面_v1.png'));
 for(const x of exports)assert.deepEqual(await fs.readFile(x.path),raw);
 const next=await desk.invoke('open',{create:true});
 await assert.rejects(desk.invoke('preview',{projectId:next.current,file:a.file}));
 await assert.rejects(desk.invoke('preview',{projectId,file:'../secret'}));
 await assert.rejects(desk.invoke('import',{projectId,bytes:new Uint8Array(15)}));
});
test('lost response, repeated submit, no second generation on reload',async t=>{
 const {open,count}=await fixture(t);
 const desk=open(),projectId=(await desk.invoke('open')).current;
 const p={projectId,model,id:'canvas-'+randomUUID(),prompt:'night',coord:'A1',artifactId:'art'};
 await Promise.all([desk.invoke('submit',p),desk.invoke('submit',p)]);
 const result=await open().invoke('submit',p);
 assert.equal(count(),1);assert.equal(result.output.sha256,digest);
 assert.equal((await open().invoke('open')).jobs.length,1);
 await assert.rejects(open().invoke('submit',{...p,prompt:'changed'}));
 assert.equal(count(),1);
});

test('a chat redraw is bound to a selected version, placement, model revision and one durable receipt',async t=>{
 const {open,count}=await fixture(t);
 const desk=open(),projectId=(await desk.invoke('open')).current;
 const asset=await desk.invoke('import',{projectId,bytes:raw,name:'A.png'});
 const reference={projectId,artifactId:'art',placementId:'p',versionId:'v1',file:asset.file};
 const card={...reference,activeVersionId:'v1',x:10,y:20,coordRef:'A1'};
 const scene={canvasSchemaVersion:1,projectId,camera:{x:10,y:20,scale:2},folders:[],reference,
  artifacts:{art:{artifactId:'art',versions:[{versionId:'v1',...asset}]}},placements:[card,{...card,placementId:'q'}]};
 const signal=new AbortController().signal;
 const id='canvas-'+'a'.repeat(32);
 const ask=extra=>desk.arrange(projectId,{id,version:'v1',artifact:'art',placement:'p',coord:'A1',prompt:'redraw',revision:4,...extra},signal);
 await desk.invoke('save',{projectId,scene,revision:0});
 await assert.rejects(ask({}),/模型/);
 scene.model=model;
 await desk.invoke('save',{projectId,scene,revision:1});
 for(const change of [{coord:'C3'},{artifact:'other'},{placement:'q'},{version:'v2'},{revision:1},{ordinal:2}]){
  await assert.rejects(ask(change),/不一致|权限/);
 }
 assert.equal(count(),0);
 const ack=await ask({});
 assert.equal(ack.request_id,id);
 for(let i=0;i<80&&desk.activity().active;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal((await desk.invoke('status',{projectId,id})).state,'completed');
 assert.equal((await ask({})).request_id,id);
 assert.equal((await ask({})).state,'completed');
 for(const change of [{coord:'A2'},{artifact:'other'},{placement:'q'},{version:'v2'},{prompt:'new'}])
  await assert.rejects(ask(change),/原请求|不一致/);
 await assert.rejects(ask({id:'canvas-'+'f'.repeat(32)}),/已有相同重绘结果/);
 assert.equal(count(),1);
});
test('paired chat references are project bound and preserve the chosen bytes and coordinate through edits',async t=>{
 const {open}=await fixture(t),desk=open();
 const {current:projectId}=await desk.invoke('open');
 const a=await desk.invoke('import',{projectId,bytes:raw,name:'图.png'});
 const item={name:'原图',artifactId:'art',versions:[{versionId:'v1',...a}]};
 const card={placementId:'copy',artifactId:'art',activeVersionId:'v1',x:10,y:20,coordRef:'A1'};
 const folder={name:'组图',containerId:'box',coordRef:'B1',ids:['copy']};
 const scene={canvasSchemaVersion:1,projectId,camera:{x:10,y:20,scale:2},folders:[folder],artifacts:{art:item},placements:[card]};
 await desk.invoke('save',{projectId,scene,revision:0});
 const select=referenceId=>desk.chat.options({project_id:projectId,referenceId});
 const {references}=await select();
 assert.equal(references.length,3);
 assert.match(references.find(r=>r.kind==='image').thumbnail,/^data:image\/png/);
 const refs=await Promise.all(['copy@v1','box'].map(select));
 const data={program:'workspace',references:refs.map(r=>r.reference)};
 const pinned=await desk.chat.context(projectId,data);
 item.name='另一个名字';item.versions.push({...a,versionId:'v2'});item.adoptedVersionId='v2';
 card.coordRef='C2';card.activeVersionId='v2';scene.folders=[];
 await desk.invoke('save',{projectId,scene,revision:1});
 assert.equal(await open().chat.context(projectId,data),pinned);
 assert.match(pinned,/"readFromCoord":"A1"/);assert.match(pinned,/"version_id":"v1"/);
 assert(!pinned.includes('原图')&&!pinned.includes('.png'));
 assert.equal((await select()).references.find(r=>r.id==='copy@v1').alternate,true);
 const bad=structuredClone(data);bad.references[0].sourceNodeIds[0]='copy/art/v2/C2';
 await assert.rejects(desk.chat.context(projectId,bad),/重新选择/);
 const next=await desk.invoke('open',{create:true});
 await assert.rejects(desk.chat.context(projectId,data),/原来的画布/);
 await assert.rejects(desk.chat.context(next.current,data),/重新选择/);
});
test('repair usage after the asset was saved, without replaying the paid request',async t=>{
 const {open,count}=await fixture(t,true),desk=open();
 const projectId=(await desk.invoke('open')).current;
 const p={projectId,id:'canvas-'+randomUUID(),artifactId:'art',coord:'A1',prompt:'night',model};
 const result=await desk.invoke('submit',p);
 assert.equal(result.state,'accounting_failed');assert.equal(result.output.sha256,digest);
 assert.equal((await open().invoke('open')).jobs[0].accountingPending,true);
 const fixed=await open().invoke('recover',p);
 assert.equal(fixed.state,'completed');assert.equal(fixed.output.sha256,digest);
 assert(!(await open().invoke('submit',p)).accountingPending);
 assert.equal(count(),1);
});

test('an unavailable Downloads folder never blocks opening, restoration or clipboard operations',async t=>{
 const dataRoot=await fs.mkdtemp(path.join(os.tmpdir(),'缺少下载目录 '));
 t.after(()=>fs.rm(dataRoot,{recursive:true,force:true}));
 let attempts=0,picks=0;
 const options={dataRoot,generatedRoot:dataRoot,decodeImage:data=>({data,width:1,height:1}),
  downloads(){attempts++;throw Error('Downloads unavailable');},
  chooseExport:async()=>++picks===1?'':path.join(dataRoot,'新位置'),
  copyFiles:async()=>({sequence:12})};
 const desk=createWorkspaceProgram(options);
 const {current:projectId}=await desk.invoke('open');
 const asset=await desk.invoke('import',{projectId,bytes:raw,name:'新项目.png'});
 await desk.invoke('copy',{projectId,refs:[asset]});
 assert.equal((await createWorkspaceProgram(options).invoke('open')).current,projectId);
 assert.equal(attempts,0);assert.equal(picks,0);
 const ref={...asset,projectId};
 assert.deepEqual(await desk.invoke('export',ref),{cancelled:true});
 const out=await desk.invoke('export',ref);
 assert.equal(out.path,path.join(dataRoot,'新位置','新项目.png'));
 assert.deepEqual(await fs.readFile(out.path),raw);
 assert.equal(attempts,2);assert.equal(picks,2);
});

test('artist references hide location and still resolve old project drafts after a move',async t=>{
 const {open}=await fixture(t),desk=open();
 const {current:projectId}=await desk.invoke('open');
 const scene={canvasSchemaVersion:1,projectId,camera:{x:10,y:20,scale:1},
  expert:{id:'artist-default',x:-60,y:-80},placements:[],folders:[],artifacts:{}};
 await desk.invoke('save',{projectId,scene,revision:0});
 const select=referenceId=>desk.chat.options({project_id:projectId,referenceId});
 const item=async()=>(await select()).references.find(r=>r.kind==='expert');
 assert.equal((await item()).coord,'');assert.equal((await item()).title,'Iris · 绘图专家');
 const pin=async()=>({program:'workspace',references:[(await select('artist-default')).reference]});
 const data=await pin();
 const read=async ctx=>JSON.parse((await open().chat.context(projectId,ctx)).trim().split('\n').at(-1)).items[0];
 assert.equal((await read(data)).readFromCoord,'-A-1');
 Object.assign(scene.expert,{x:681,y:600});
 await desk.invoke('save',{projectId,scene,revision:1});
 assert.equal((await item()).coord,'');assert.equal((await item()).title,'Iris · 绘图专家');
 assert.equal((await read(data)).readFromCoord,'-A-1');
 assert.equal((await read(await pin())).readFromCoord,'B2');
});
test('the hub reads only the selected project, never starts a job, wakes a model or writes a record',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'canvas-activity-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 let calls=0;
 const app=createWorkspaceProgram({dataRoot:root,imageCall:async()=>{calls++;throw Error('no remote requests');}});
 const peek=async extra=>(await app.user({action:'orderActivity',...extra})).value;
 assert.deepEqual(await peek(),{projectId:null,jobs:[]});assert.deepEqual(await fs.readdir(root),[]);
 const {current:id}=await app.invoke('open');
 const dir=path.join(root,'projects',id,'orders');
 await fs.mkdir(dir);
 const data={projectId:id,owner:{actor_id:'artist-default',session_id:'os',project_id:id},prompt:'private',error:'private',cachedImage:{path:'private'}};
 const put=async(n,state,extra={})=>{
  const name='canvas-test-'+n;
  await fs.writeFile(path.join(dir,name+'.json'),JSON.stringify({...data,id:name,state,changed:n,started:n,...extra}));
 };
 await put(1,'unknown');await put(2,'running');await put(3,'failed');await put(4,'completed');
 const original=await peek();
 assert.equal(original.projectId,id);assert.deepEqual(original.jobs.map(j=>j.state),['unknown','interrupted','completed']);
 assert(!JSON.stringify(original).includes('private'));
 for(const job of original.jobs)assert.deepEqual(Object.keys(job).sort(),['changed','id','started','state']);
 await put(5,'failed',{owner:{...data.owner,project_id:'elsewhere'}});
 await assert.rejects(peek(),/归属/);
 const {current:other}=await app.invoke('open',{create:true});
 assert.deepEqual(await peek({projectId:id}),{projectId:other,jobs:[]});
 const empty=path.join(root,'projects',other);
 assert.deepEqual(await fs.readdir(empty),[]);
 await fs.rmdir(empty);
 await assert.rejects(peek(),/ENOENT|不存在|更改/);
 await assert.rejects(fs.stat(empty),{code:'ENOENT'});
 assert.equal(calls,0);
});

test('a clipboard batch allocates unique shell leaf names and discards incomplete batches',async t=>{
 const dataRoot=await fs.mkdtemp(path.join(os.tmpdir(),'批量复制 '));
 t.after(()=>fs.rm(dataRoot,{recursive:true,force:true}));
 const batches=[];
 const desk=createWorkspaceProgram({dataRoot,decodeImage:data=>({data,width:1,height:1}),
  copyFiles:async(id,files)=>({sequence:batches.push(files)})});
 const {current:projectId}=await desk.invoke('open');
 const item=await desk.invoke('import',{projectId,bytes:raw,name:'同名 🌙.png'});
 const refs=[item,item,{...item,name:'同名 🌙_v1.png'}];
 await desk.invoke('copy',{projectId,refs});
 const files=batches[0],dir=path.dirname(files[0].path),root=path.dirname(dir);
 assert.equal(new Set(files.map(x=>path.basename(x.path).toLowerCase())).size,refs.length);
 assert(files.every(x=>path.dirname(x.path)===dir));
 for(const f of files)assert.deepEqual(await fs.readFile(f.path),raw);
 await assert.rejects(desk.invoke('copy',{projectId,refs:[item,{...item,file:'bad'}]}));
 assert.deepEqual(await fs.readdir(root),[path.basename(dir)]);
 await desk.invoke('open',{create:true});
 await assert.rejects(desk.invoke('copy',{projectId,refs}),/画布/);
 await assert.rejects(desk.invoke('clipboard',{projectId}),/画布/);
 assert.equal(batches.length,1);
});
test('clipboard changes during native screenshot read cannot inject a different picture',async()=>{
 const {createClipboardBridge}=require('../Program/workspace/clipboard.cjs');
 let sequence=88,imports=0;
 const bridge=createClipboardBridge({owner:()=>({getNativeWindowHandle:()=>Buffer.alloc(8)}),
  rpc:async()=>({sequence}),clipboard:{readImage(){sequence++;return {isEmpty:()=>false,toPNG:()=>raw};}}});
 await assert.rejects(bridge.readClipboard('proj-test',false,async()=>imports++),/剪贴板/);
 assert.equal(imports,0);
});

test('hub follows a single image from the service to a real reopened placement without repairing or resubmitting',async t=>{
 const {open,count,dataRoot}=await fixture(t);
 const {createScene,acceptResult}=await import('../Program/workspace/scene.mjs');
 const desk=open(),projectId=(await desk.invoke('open')).current;
 const uid=randomUUID(),id='canvas-'+uid;
 const job=await desk.invoke('submit',{projectId,model,id,prompt:'private prompt',coord:'A1',
  artifactId:'art-private',placementId:'pl-private',position:{x:62,y:95}});
 const s=createScene(projectId);
 const inspect=async (app,expected)=>{
   const a=await app.invoke('orderActivity');
   assert.equal(a.delivery?.stage,expected);
   assert.equal(a.delivery.id,id);
   assert.equal(a.delivery.changed,job.changed);
   assert(!JSON.stringify(a).includes('private'));
   assert(!JSON.stringify(a).includes(job.output.sha256));
   assert.equal(count(),1);
   return a.delivery;
 };
 await inspect(desk,'unplaced');
 assert(acceptResult(s,job));
 await inspect(desk,'unplaced');
 s.irisTurns=[{id:'iris-'+uid,orderId:id,state:'ordered'}];
 let revision=0;
 async function save(){revision=(await desk.invoke('save',{projectId,scene:s,revision})).revision;}
 await save();
 assert.equal((await inspect(desk,'saved')).iris,true);
 const next=open();
 await inspect(next,'saved');
 const restored=await next.invoke('open',{projectId});
 assert.equal(restored.scene.placed[id].versionId,'v1');
 assert.equal((await inspect(next,'reopened')).otherVersion,false);
 const art=s.artifacts[job.artifactId],v=art.versions[0],p=s.placements[0];
 art.versions.push({...v,requestId:'canvas-later',versionId:'v2'});
 p.activeVersionId='v2';await save();
 assert.equal((await inspect(next,'reopened')).otherVersion,true);
 s.placed[id].versionId='v2';await save();await inspect(next,'mismatch');
 s.placed[id].versionId='v1';s.placements=[];s.bin=[{card:p}];await save();
 await inspect(next,'recycled');
 s.bin=[];await save();await inspect(next,'detached');
 s.placements=[p];await save();
 const dir=path.join(dataRoot,'projects',projectId),original=path.join(dir,'assets',job.output.file);
 await fs.writeFile(original,Buffer.from('damaged'));await inspect(next,'original');
 assert.equal((await fs.readFile(original)).toString(),'damaged');
 await fs.writeFile(path.join(dir,'scene.json'),'damaged');await inspect(next,'snapshot');
 assert.equal(await fs.readFile(path.join(dir,'scene.json'),'utf8'),'damaged');
 assert.equal(count(),1);
});

test('wire conflicts keep the last committed scene and revision; legacy pins and branching survive reopen',async t=>{
 const {open}=await fixture(t),desk=open();
 const {current:projectId}=await desk.invoke('open');
 const a=await desk.invoke('import',{projectId,bytes:raw,name:'作品.png'});
 const card=id=>({placementId:id,artifactId:'art',activeVersionId:'v1',x:10,y:20});
 const first={from:'a',to:'b',fromSide:'top',toSide:'bottom'};
 const branch={from:'a',to:'c',fromSide:'right',toSide:'left'};
 const scene={canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},
  artifacts:{art:{artifactId:'art',versions:[{versionId:'v1',...a}]}},
  folders:[{containerId:'folder',x:0,y:0}],placements:[{...card('a'),containerId:'folder'},card('b'),card('c')],
  links:[first,branch]};
 const save=(links,revision)=>desk.invoke('save',{projectId,scene:{...scene,links},revision});
 assert.equal((await save(scene.links,0)).revision,1);
 for(const [from,to,message] of [['a','folder',/自己的图片/],['folder','a',/自己的图片/],
  ['a','a',/失去端点/],['a','missing',/失去端点/],['a','b',/重复/],['b','a',/重复/]]){
  await assert.rejects(save([...scene.links,{from,to}],1),message);
 }
 const reopened=await open().invoke('open');
 assert.equal(reopened.revision,1);assert.deepEqual(reopened.scene.links,scene.links);
 assert.equal((await save([branch],1)).revision,2);
 await assert.rejects(save([first],1),/阻止覆盖/);
 assert.deepEqual((await open().invoke('open')).scene.links,[branch]);
});

test('chat references isolate thumbnail cache per project, invalidate deleted assets, and tolerate folders without ids',async t=>{
 const {dataRoot,open}=await fixture(t),desk=open();
 const {current:projectA}=await desk.invoke('open');
 const a=await desk.invoke('import',{projectId:projectA,bytes:raw,name:'图.png'});
 const makeScene=projectId=>({
  canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},
  folders:[{name:'无ids文件夹',containerId:'f-no-ids',coordRef:'B1'}],
  artifacts:{art:{name:'原图',artifactId:'art',versions:[{versionId:'v1',...a}]}},
  placements:[{placementId:'p1',artifactId:'art',activeVersionId:'v1',x:10,y:20,coordRef:'A1'}]
 });
 await desk.invoke('save',{projectId:projectA,scene:makeScene(projectA),revision:0});
 const optA=await desk.chat.options({project_id:projectA});
 assert.match(optA.references.find(r=>r.kind==='image').thumbnail,/^data:image\/png/,'folder without ids must not crash and thumbnail populates for projectA');

 // Switch to projectB without importing the asset into projectB -> must NOT leak projectA thumbnail!
 const {current:projectB}=await desk.invoke('open',{create:true,name:'项目B'});
 await desk.invoke('save',{projectId:projectB,scene:makeScene(projectB),revision:0});
 const optB=await desk.chat.options({project_id:projectB});
 assert.equal(optB.references.find(r=>r.kind==='image').thumbnail,'','projectB must not inherit cached thumbnail from projectA');

 // Switch back to projectA, delete the asset on disk -> stale thumbnail must NOT be served!
 await desk.invoke('open',{projectId:projectA});
 await fs.unlink(path.join(dataRoot,'projects',projectA,'assets',a.file));
 const optA2=await desk.chat.options({project_id:projectA});
 assert.equal(optA2.references.find(r=>r.kind==='image').thumbnail,'','deleted asset must invalidate cached thumbnail');
});
