// Offline coverage for the actual Workspace renderer, desktop order and local snapshot paths.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {createIrisAgent} from '../Program/workspace/iris-agent.cjs';
import {drawingSlot} from '../Program/workspace/characters.mjs';
import {createIrisTurns,revealReservation} from '../Program/workspace/iris-turn.mjs';
import {bundle,canvasChoice,modelReferenceIntent,refsOf} from '../Program/workspace/image-workflow.mjs';
import {cardAddress,jobNumber,reserveNumber} from '../Program/workspace/address.mjs';
import {acceptResult,addImage,createScene,domainId,drawingFrame,getVersion,gridAt,makeFolder,
  moveDrawing,reference,reservations,resultPoint,openSpace,uid} from '../Program/workspace/scene.mjs';

const prompt='根据艾拉的角色建模画一张横屏壁纸，不要文字';
const model={profile_id:'paint',model_id:'sea',config_revision:'v1'};
const media=i=>({width:64,height:88,file:i+'.png',name:'素材'+i});
const released={x:-780,y:920};

test('only a foreground reservation outside the canvas merits a camera adjustment',()=>{
  const state={x:125,y:0,scale:1.5},calls=[];
  const ctx={scene:createScene('reserved'),camera:{state},artist:{chat:true,canvasArea:()=>({left:125,right:925})},
    active:()=>true,viewport:{clientHeight:600},center:(point,options)=>calls.push({point,...options})};
  const job={id:'held',position:{x:180,y:310},state:'running'};
  ctx.scene.jobs=[job];
  revealReservation(ctx,job.id,state);
  assert.equal(calls.length,1);
  const {anchor,scale,point}=calls[0];
  assert.equal(scale,state.scale);
  assert.equal(anchor.y+192*scale/2,534);
  assert.equal(anchor.x,state.x+point.x*scale);
  assert.deepEqual(job.position,{x:180,y:310});
  for(const change of [{position:{x:150,y:80}},{reference:{}},{state:'completed'},{state:'failed'},{recordUnavailable:true}]){
    ctx.scene.jobs=[{...job,...change}];
    revealReservation(ctx,job.id,state);
  }
  ctx.scene.jobs=[job];
  revealReservation({...ctx,suspended:true},job.id,state);
  revealReservation({...ctx,active:()=>false},job.id,state);
  revealReservation({...ctx,camera:{state,moving:true}},job.id,state);
  revealReservation({...ctx,gallery:{moving:true}},job.id,state);
  revealReservation(ctx,job.id,{...state});
  ctx.scene.drawingPositions={[job.id]:{x:560,y:900}};
  revealReservation(ctx,job.id,state);
  assert.equal(calls.length,1);
});

test('reservation and delivery see the same folder boundary, including a folder moved after admission',()=>{
  const scene=createScene('project-reservation'),image={width:768,height:528,file:'canvas.png'};
  const ids=[0,200].map(x=>addImage(scene,image,{x,y:0},domainId).placementId);
  const folder=makeFolder(scene,ids);
  const position=openSpace(scene,{x:folder.x+100,y:folder.y+folder.height+12},drawingFrame());
  assert.equal(position.x,folder.x+100);
  const job={id:'canvas-a',projectId:scene.projectId,artifactId:'art-a',placementId:'pl-a',position,output:image};
  const moved=structuredClone(scene);
  Object.assign(moved.folders[0],position);
  assert.equal(acceptResult(moved,job),null);
  const card=acceptResult(scene,job);
  assert.deepEqual({x:card.x,y:card.y},position);
  assert.equal(acceptResult(scene,job),null);
});

function sheets(scene,assets=Array.from({length:5},(_,i)=>media(i))){
  const cards=assets.map((a,i)=>addImage(scene,a,{x:i*320,y:180},domainId));
  const eyra=cards.slice(0,3),other=cards.slice(3);
  const group=makeFolder(scene,eyra.map(p=>p.placementId),'艾拉角色建模');
  const second=makeFolder(scene,other.map(p=>p.placementId),'澄光角色建模');
  return {eyra,other,group,second};
}

test('named modelling references use only the matching container and preserve deliberate subsets',()=>{
  const s=createScene('proj-model'),{eyra,other,second}=sheets(s);
  s.selected=[other[0].placementId];
  for(const text of [prompt,'按照 Eyra 的建模生成一张横屏壁纸','根据艾拉建模画一张横屏壁纸']){
    const pick=canvasChoice(s,text);
    assert.equal(pick?.reason,'角色建模',text);
    assert.deepEqual(refsOf(pick.reference).map(r=>r.placementId),eyra.map(p=>p.placementId));
    assert.equal(pick.reviewOnly,false);
  }
  for(const text of ['不要参考艾拉建模画一张壁纸','如何根据艾拉建模画一张壁纸？','解释“根据艾拉建模画一张壁纸”']){
    assert.equal(modelReferenceIntent(text),false,text);
  }
  s.selected=[eyra[1].placementId];
  assert.deepEqual(refsOf(canvasChoice(s,prompt).reference),[reference(s,eyra[1])]);
  s.reference=reference(s,eyra[2]);
  assert.equal(canvasChoice(s,prompt),null);
  assert.deepEqual(refsOf(s.reference),[reference(s,eyra[2])]);
  s.reference=bundle([reference(s,eyra[1]),reference(s,other[0])]);
  assert.equal(canvasChoice(s,prompt).missing,true);
  s.reference=null;
  second.name='Eyra 角色建模';
  assert.match(canvasChoice(s,prompt).reason,/多个/);
});

test('desktop rejects a conflicting pin or swapped automatic character before reading pixels or calling a model',async()=>{
  const s=createScene('proj-conflict'),{eyra,other}=sheets(s);
  const calls=[];
  const agent=createIrisAgent({
    store:{catalog:async()=>({current:s.projectId}),scene:async()=>structuredClone(s),read:async()=>calls.push('read')},
    orders:{models:async()=>calls.push('models')},imageCall:async()=>calls.push('model')
  });
  const row={id:uid('iris'),state:'thinking',prompt,reference:reference(s,other[0])};
  s.irisTurns=[row];s.reference=row.reference;
  const run=()=>agent.invoke('iris_turn',{projectId:s.projectId,id:row.id});
  await assert.rejects(run(),/角色建模与已引用的图片不一致/);
  s.reference=null;row.automatic='角色建模';
  await assert.rejects(run(),/自动识别的图片已变化/);
  row.reference=bundle(eyra.map(p=>reference(s,p)));
  s.selected=[eyra[0].placementId];
  await assert.rejects(run(),/自动识别的图片已变化/);
  assert.deepEqual(calls,[]);
});

test('pending frame tracks the drop point even if completion wins the pointer release race',()=>{
  const s=createScene('proj-drag'),source=addImage(s,media(1),{x:70,y:100},domainId);
  const ref=reference(s,source),id=uid('canvas');
  const job={id,projectId:s.projectId,state:'running',reference:ref,size:'1536x864',
    artifactId:uid('art'),placementId:uid('pl'),position:{x:420,y:230,origin:{x:s.expert.x,y:s.expert.y}}};
  s.jobs=[job];
  assert.equal(moveDrawing(s,id,released),false,'an ordinary edit has no standalone frame');
  job.independent=true;
  reserveNumber(s,id,null);
  const original=structuredClone(job);
  assert.equal(moveDrawing(s,id,{x:NaN,y:42}),false);
  assert.equal(moveDrawing(s,id,{x:360,y:850}),true);
  s.expert.x+=140;
  assert.deepEqual(reservations(s),[{x:360,y:850,domainId,...drawingFrame(job.size)}]);
  assert.deepEqual(job,original);
  const done={...job,output:media(2),state:'completed'};
  s.jobs=[done];
  const card=acceptResult(s,done);
  assert.deepEqual([card.x,card.y],[360,850]);
  assert.equal(moveDrawing(s,id,released),true);
  assert.deepEqual([card.x,card.y,card.coordRef],[released.x,released.y,gridAt(released)]);
  assert.deepEqual(reference(s,source),ref);
  assert.equal(s.drawingPositions[id],undefined);
  assert.equal(acceptResult(s,done),null);
  assert.deepEqual(reservations(s),[]);
});

test('a deferred Iris wallpaper order persists its moved frame, source provenance and independent card through reopen',
  {timeout:12000},async t=>{
  const root=await mkdtemp(join(tmpdir(),'iris-placement-'));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const pixels=i=>Buffer.concat([png,Buffer.from([i])]);
  const started=Promise.withResolvers(),finish=Promise.withResolvers(),reviewed=Promise.withResolvers();
  const requests=[],reviews=[],draws=[];
  const desktop=createWorkspaceProgram({
    dataRoot:root,generatedRoot:root,decodeImage:data=>({data,width:1,height:1}),
    notify(event){ctx.receive(event);},
    async imageCall(q){
      if(q.action==='models')return {owner:{project_id:q.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'fixture'},
        access:{enabled:true,revision:1},iris_models:[{id:'artist-chat'}],models:[{...model,ready:true,edit:true}]};
      if(q.action==='iris_turn'){
        if(q.board.read_only){reviews.push(q);return {text:'已核对结果。'};}
        draws.push(q);
        return {tool:{name:'iris_image',prompt:'艾拉站在海边，横向构图'}};
      }
      if(q.action==='create'){
        requests.push(q);
        return {state:'prepared',canvas:q,batch_id:q.request_id};
      }
      assert.equal(q.action,'run');
      started.resolve();
      await finish.promise;
      const output=pixels(99),file=join(root,'result.png');
      await writeFile(file,output);
      return {canvas:requests[0],batch_id:q.batch_id,state:'completed',submitted:1,completed:1,
        images:[{id:createHash('sha256').update(output).digest('hex'),path:file}]};
    }
  });
  t.after(async()=>{finish.resolve();await desktop.close();await rm(root,{recursive:true,force:true});});
  const {current:projectId}=await desktop.invoke('open');
  const scene=createScene(projectId),api=(op,args)=>desktop.invoke(op,{projectId,...args});
  const slot={x:2100,y:590};
  let revision=0;
  const ctx={scene,request:api,redraw(){},mark(){},tell(){},artist:{firstSlot(box){assert.deepEqual(box,drawingFrame('1536x864'));return slot;}},
    async flush(){
      revision=(await api('save',{revision,scene:{...scene,jobs:[]}})).revision;
      if(scene.irisTurns?.at(-1)?.review)reviewed.resolve();
    },
    receive({job}){
      const prev=scene.jobs.find(j=>j.id===job.id);
      if(prev&&(prev.changed>job.changed||prev.output&&!job.output))return;
      scene.jobs=[job];iris.notify(job);acceptResult(scene,job);
    }};
  const iris=createIrisTurns(ctx);
  scene.model=model;scene.irisModel='artist-chat';
  const assets=[];
  for(let i=0;i<5;i++)assets.push(await api('import',{bytes:pixels(i),name:'素材'+i+'.png'}));
  const {eyra,group,other}=sheets(scene,assets);
  scene.selected=[other[0].placementId];
  const original=structuredClone({artifacts:scene.artifacts,placements:scene.placements,folders:scene.folders});
  await iris.send(prompt,()=>{});
  const turn=scene.irisTurns.at(-1);
  assert.equal(turn.state,'ordered',turn.reply);
  assert.equal(turn.automatic,'角色建模');
  await started.promise;
  assert.equal(draws.length,1);
  assert.deepEqual(draws[0].previews,eyra.map((_,i)=>pixels(i).toString('base64')));
  assert.equal(requests.length,1);
  const paid=requests[0],job=scene.jobs[0];
  assert.equal(paid.operation,'edit');
  assert.equal(paid.images.length,eyra.length);
  assert.equal(paid.source_artifact_id,eyra[0].artifactId);
  assert.notEqual(paid.target_artifact_id,paid.source_artifact_id);
  assert.equal(paid.target_artifact_id,job.artifactId);
  assert.equal(job.independent,true);
  assert.equal(job.size,'1536x864');
  const number=jobNumber(scene,job),receipt=structuredClone(job.position);
  assert.deepEqual(resultPoint(scene,job),{...slot,domainId});
  assert.equal(moveDrawing(scene,job.id,released),true);
  await ctx.flush();
  const pending=await api('open');
  assert.deepEqual(pending.scene.drawingPositions[job.id],released);
  assert.deepEqual(resultPoint(pending.scene,pending.jobs[0]),{...released,domainId});
  assert.deepEqual(pending.jobs[0].position,receipt);
  finish.resolve();
  await reviewed.promise;
  const reopened=await api('open'),saved=reopened.scene,done=reopened.jobs[0];
  assert.equal(done.state,'completed');
  assert.deepEqual(done.position,receipt);
  assert.equal(done.independent,true);
  assert.equal(reopened.jobs.length,1);
  assert.equal(requests.length,1);
  assert.equal(saved.placements.length,original.placements.length+1);
  assert.deepEqual(saved.folders,original.folders);
  assert.deepEqual(saved.folders[0].ids,group.ids);
  for(const p of original.placements){
    assert.deepEqual(saved.placements.find(c=>c.placementId===p.placementId),p);
    assert.deepEqual(saved.artifacts[p.artifactId],JSON.parse(JSON.stringify(original.artifacts[p.artifactId])));
  }
  const placed=saved.placed[job.id],card=saved.placements.find(c=>c.placementId===placed.placementId);
  assert.equal(card.artifactId,paid.target_artifact_id);
  assert.equal(card.containerId,undefined);
  assert.equal(cardAddress(saved,card),number);
  assert.deepEqual([card.x,card.y],[released.x,released.y]);
  assert.equal(saved.drawingPositions?.[job.id],undefined);
  const version=getVersion(saved,card);
  assert.equal(version.versionId,'v1');
  assert.equal(version.parentVersionId,undefined);
  assert.deepEqual(refsOf(version.sourceRef).map(r=>r.file),assets.slice(0,3).map(a=>a.file));
  assert.equal(acceptResult(saved,done),null);
  assert.equal(reviews.length,1);
  assert.equal(reviews[0].can_draw,false);
  assert.deepEqual(reviews[0].previews,[pixels(99),...eyra.map((_,i)=>pixels(i))].map(p=>p.toString('base64')));
  assert.equal(reviews[0].board.pictures.filter(p=>!p.reference_only).length,1);
  assert.equal(reviews[0].board.pictures.filter(p=>p.reference_only).length,eyra.length);
});

test('out of order landscape results keep both reserved positions in a narrow viewport',()=>{
  const s=createScene('project-orders'),size='1536x1024',frame=drawingFrame(size);
  function admit(i){
   const position=drawingSlot(s,{x:192,y:240},null,{x:0,y:0,scale:1.25},480,frame,600);
   const job={id:'job'+i,projectId:s.projectId,artifactId:'art'+i,placementId:'pl'+i,position,size,state:'running'};
   s.jobs.push(job);return job;
  }
  function arrive(job){job.state='completed';job.output={width:1536,height:1024,file:job.id+'.png'};return acceptResult(s,job);}
  const first=admit(1),second=admit(2);
  assert.ok(second.position.y+frame.height<first.position.y);
  for(const job of [second,first]){
    const p=arrive(job);
    assert.deepEqual({x:p.x,y:p.y},job.position);
  }
  assert.equal(s.placements.length,2);
});
