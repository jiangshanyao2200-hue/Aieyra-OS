import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {createIrisAgent,projectView} from '../Program/workspace/iris-agent.cjs';
import {acceptResult,addImage as putImage,createScene,domainId,reference,uid} from '../Program/workspace/scene.mjs';
import {createIrisTurns,irisTimeline,manual} from '../Program/workspace/iris-turn.mjs';

const addImage=(s,m,p,domain=domainId,meta)=>putImage(s,m,p,domain,meta);
const model={profile_id:'paint',model_id:'sea',config_revision:'v1'};
const media={width:12,height:24,name:'not-sent',file:'private.png',prompt:'private prompt'};
const request=()=>({id:uid('iris'),state:'thinking',prompt:'看看这张图'});
function fake(){
  const s=createScene('proj-iris'),row=request(),calls=[];
  s.irisTurns=[row];s.irisModel='artist-chat';s.model=model;
  const config={enabled:true,revision:2};
  const options={model,access:config,iris_models:[{id:'artist-chat'}],models:[{...model,ready:true,edit:true}]};
  const f={s,config,calls,row,options,reads:0,current:s.projectId,result:{text:'可以留白。'}};
  const agent=createIrisAgent({characters:p=>f.characters(p),store:{catalog:async()=>({current:f.current}),scene:async()=>structuredClone(s),read:async()=>{f.reads++;f.onRead?.();return Buffer.from('pixels');}},
    decodeImage:data=>({data}),imageCall:async q=>{calls.push(q);return f.result;},
    orders:{active:new Map(),models:async()=>options,submit:async(p,resolve,check)=>{await check(s);calls.push(p);return p;}}});
  f.invoke=action=>agent.invoke(action,{projectId:s.projectId,id:row.id,point:{x:500,y:600}});
  f.draw=async()=>{
    if(row.prompt==='看看这张图')row.prompt='画一张晨雾中的海面';
    f.result={tool:{name:'iris_image',prompt:'蓝绿色海面，晨雾'}};const r=await f.invoke('iris_turn');Object.assign(row,{state:'drawing',orderId:r.orderId});};
  return f;
}

test('inspection with a pinned reference forbids stray model image calls and destructive canvas actions',async()=>{
  const f=fake(),p=addImage(f.s,media,{x:40,y:90});
  f.row.reference=f.s.reference=reference(f.s,p);
  for(const prompt of ['先别生图，只分析这张图','看看这张图','不要删除 A-001，先说说构图','只看图，不要执行操作']){
    f.row.prompt=prompt;
    f.result={text:'光线柔和。'};
    assert.equal((await f.invoke('iris_turn')).text,'光线柔和。');
    assert.equal(f.calls.at(-1).can_draw,false);assert.equal(f.calls.at(-1).board.read_only,true);
    for(const tool of [{name:'iris_image',prompt:'不应提交'},{name:'iris_canvas',operation:'remove',targets:['A-001']}]){
      f.result={tool};await assert.rejects(f.invoke('iris_turn'));
    }
    await assert.rejects(f.invoke('iris_submit'),/失效/);
  }
  f.row.prompt='不要改构图，把天空改成蓝色';
  f.result={tool:{name:'iris_image',prompt:'蓝色天空'}};
  assert.equal((await f.invoke('iris_turn')).tool,'iris_image');
});

test('an unrelated removal or a conflicting pinned edit is rejected before any order',async()=>{
  const f=fake(),a=addImage(f.s,media,{x:20,y:20});
  addImage(f.s,media,{x:350,y:20});
  f.row.prompt='请把 A-001 移到回收站';
  f.result={tool:{name:'iris_canvas',operation:'remove',targets:['A-002']}};
  await assert.rejects(f.invoke('iris_turn'),/编号/);
  f.row.reference=f.s.reference=reference(f.s,a);f.row.prompt='把 A-002 改成水彩';
  f.result={tool:{name:'iris_image',prompt:'水彩'}};
  await assert.rejects(f.invoke('iris_turn'),/编号/);
  assert.equal(f.calls.length,1);
});

test('a pre-Iris core never receives a dialogue as an image batch or sees an implicit retry',async()=>{
  const f=fake();
  delete f.options.iris_models;
  await assert.rejects(f.invoke('iris_turn'),/重启 Aieyra OS/);
  assert.equal(f.row.prompt,'看看这张图');
  f.options.iris_models=[];
  await assert.rejects(f.invoke('iris_turn'),/连接对话模型/);
  f.options.iris_models=[{id:'different'}];
  await assert.rejects(f.invoke('iris_turn'),/重新选择/);
  assert.equal(f.calls.length,0);
  f.options.iris_models=[{id:'artist-chat'}];
  assert.equal((await f.invoke('iris_turn')).text,'可以留白。');
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].request_id,f.row.id);
  assert.equal(f.calls[0].action,'iris_turn');
});
test('ordinary conversation uses Iris and has no image permission when drawing is paused',async()=>{
  const f=fake();f.config.enabled=false;
  assert.deepEqual(await f.invoke('iris_turn'),{text:'可以留白。'});
  assert.equal(f.calls[0].can_draw,false);assert.equal(f.calls[0].chat_profile,'artist-chat');
  assert.equal(f.calls.length,1);await assert.rejects(f.invoke('iris_submit'),/失效/);
  await assert.rejects(f.draw(),/未提交/);
});
test('only explicitly referenced pixels and scoped metadata reach the model',async()=>{
  const f=fake(),p=addImage(f.s,{...media,score:84,comment:'保留晨光'},{x:420,y:230});
  f.s.selected=[p.placementId];
  for(let i=0;i<65;i++)addImage(f.s,media,{x:i*214,y:240});
  await f.invoke('iris_turn');
  const before=f.calls[0];assert.equal(before.preview,undefined);
  assert.equal(before.board.cards.length,48);assert.equal(before.board.count,66);
  assert.equal(before.board.cards[0].score,84);assert.equal(before.board.cards[0].comment,'保留晨光');
  assert.doesNotMatch(JSON.stringify(before.board),/private|not-sent|placementId/);
  f.row.reference=f.s.reference=reference(f.s,p);await f.invoke('iris_turn');
  assert.equal(f.calls[1].preview,Buffer.from('pixels').toString('base64'));
  f.s.reference.projectId='proj-other';await assert.rejects(projectView(f.s),/引用/);
});
test('Iris only reads pixels for the reference saved with this specific user turn',async()=>{
  for(const change of ['none','removed','replaced','project','file','version']){
    const f=fake(),a=addImage(f.s,media,{x:140,y:330}),b=addImage(f.s,media,{x:900,y:330});
    const original=reference(f.s,a);
    f.row.reference=change==='none'?null:{...original};
    f.s.reference=change==='removed'?null:change==='replaced'?reference(f.s,b):original;
    if(change==='project')f.row.reference.projectId='proj-away';
    if(change==='file')f.row.reference.file='other.png';
    if(change==='version')f.row.reference.versionId='v2';
    await assert.rejects(f.invoke('iris_turn'),/参考图/,change);
    assert.equal(f.reads,0,change);
    assert.equal(f.calls.length,0,change);
  }
});
test('switching the image while decoding cancels before dispatch and a changed source turn cannot spend a grant',async()=>{
  const f=fake(),a=addImage(f.s,media,{x:140,y:330});
  f.row.reference=f.s.reference=reference(f.s,a);
  f.onRead=()=>{f.s.reference=null;};
  await assert.rejects(f.invoke('iris_turn'),/参考图/);
  assert.equal(f.reads,1);assert.equal(f.calls.length,0);
  const g=fake();await g.draw();
  g.row.reference={...f.row.reference};
  await assert.rejects(g.invoke('iris_submit'),/改变/);
  assert.equal(g.calls.length,1);
});
test('only an image call mints a single-use grant and the model cannot replace its project, request or target',async()=>{
  const f=fake();await f.draw();
  const job=await f.invoke('iris_submit');
  assert.equal(job.prompt,'蓝绿色海面，晨雾');assert.equal(job.projectId,f.s.projectId);
  assert.equal(job.id,'canvas-'+f.row.id.slice(5));assert.equal(job.model.profile_id,'paint');
  await assert.rejects(f.invoke('iris_submit'),/失效/);
});
test('permission revisions, late project switches, changed model, mode and reference all stop submission',async()=>{
  for(const change of [f=>f.config.revision++,f=>f.current='proj-new',f=>f.s.irisMode='manual',
    f=>f.s.model={...model,config_revision:'v2'},f=>f.s.reference={placementId:'x'},f=>f.s.irisModel='other']){
    const f=fake();await f.draw();change(f);
    await assert.rejects(f.invoke('iris_submit'));assert.equal(f.calls.length,1);
  }
});
test('a stale card movement is rejected, a new target cannot be substituted',async()=>{
  const s=createScene('proj-iris'),p=addImage(s,media,{x:0,y:0});
  const {targets}=await projectView(s);p.x=8;
  const t=createIrisTurns({scene:s,request:async()=>({tool:'iris_move',target:targets[0],x:14,y:2}),
    mark(){},redraw(){},flush(){},agentMove(){assert.fail('stale image moved');}});
  await t.send('放到右边',()=>{});
  assert.equal(s.irisTurns.at(-1).state,'failed');assert.equal(p.x,8);
});
test('manual mode cannot start an Iris request and stopping suppresses late calls',async()=>{
  const s=createScene('proj-iris'),calls=[];let resolve;
  const pending=new Promise(r=>resolve=r);
  const t=createIrisTurns({scene:s,mark(){},redraw(){},flush(){},request:async action=>{calls.push(action);return action==='iris_turn'?pending:{};}});
  assert.equal(manual(s),false);
  s.irisMode='manual';await t.send('画山',()=>{});assert.deepEqual(calls,[]);
  s.irisMode='smart';const task=t.send('画山',()=>{});await Promise.resolve();
  t.stop();resolve({tool:'iris_image'});await task;
  assert.deepEqual(calls,['iris_turn','iris_stop']);assert.equal(s.irisTurns.at(-1).state,'stopped');
});
test('an interrupted turn is never resent and a matching order appears once',()=>{
  const s=createScene('proj-iris'),t=createIrisTurns({scene:s,mark(){}});
  s.irisTurns=[request()];t.recover(s);
  assert.equal(s.irisTurns[0].state,'interrupted');
  s.irisTurns[0].orderId='canvas-single';s.jobs=[{id:'canvas-single',state:'completed'}];
  assert.equal(irisTimeline(s).jobs.length,1);
});
test('smart redraw follows the result exactly once without changing a newer draft or original order',()=>{
  for(const draft of ['', '保留草稿']){
    const s=createScene('proj-iris'),p=addImage(s,media,{x:0,y:0});
    const ref=s.reference=reference(s,p);
    s.drafts[domainId+'/'+p.artifactId]=draft;
    s.irisTurns=[{orderId:'canvas-a'}];
    const job={id:'canvas-a',projectId:s.projectId,reference:ref,artifactId:p.artifactId,placementId:p.placementId,output:{...media,file:'green.png'}};
    acceptResult(s,job);assert.equal(acceptResult(s,job),null);
    assert.equal(p.activeVersionId,'v2');assert.equal(ref.versionId,'v1');
    assert.equal(s.reference.versionId,draft?'v1':'v2');
  }
});
test('real desktop store and journal admit an Iris round trip exactly once and persist its two distinct prompts',async t=>{
  const dataRoot=await mkdtemp(join(tmpdir(),'iris-dialog-'));
  t.after(()=>rm(dataRoot,{recursive:true,force:true}));
  const raw=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const file=join(dataRoot,'sample.png'),hash=createHash('sha256').update(raw).digest('hex');
  await writeFile(file,raw);
  let deliver,receipts=0,latest;
  const delivered=new Promise(r=>deliver=r);
  const desk=createWorkspaceProgram({dataRoot,generatedRoot:dataRoot,decodeImage:data=>({data,width:1,height:1}),
    notify({job}){if(job.output)deliver(job);},
    async imageCall(p){
      if(p.action==='models')return {owner:{project_id:p.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'fixture'},
        access:{enabled:true,revision:1},iris_models:[{id:'artist-chat'}],models:[{...model,ready:true,edit:true}]};
      if(p.action==='iris_turn'){assert.equal(p.message,'画一张正方形的海景');return {tool:{name:'iris_image',prompt:'冷色调蓝海'}};}
      if(p.action==='create'){
        receipts++;assert.equal(p.size,'1024x1024');
        latest={state:'prepared',canvas:p,batch_id:p.request_id};return latest;
      }
      assert.equal(p.action,'run');
      return {...latest,state:'completed',submitted:1,completed:1,images:[{id:hash,path:file}]};
    }});
  const {current:projectId}=await desk.invoke('open');
  const scene=createScene(projectId);scene.model=model;
  let revision=0;
  const api=(action,p)=>desk.invoke(action,{projectId,...p});
  const ctx={scene,mark(){},redraw(){},artist:{firstSlot:()=>({x:900,y:400})},request:api,
    async flush(){revision=(await api('save',{revision,scene:{...scene,jobs:[]}})).revision;},
    receive({job}){scene.jobs=[job];acceptResult(scene,job);}};
  const iris=createIrisTurns(ctx);
  await iris.send('画一张正方形的海景',()=>{});
  assert.equal(scene.irisTurns.at(-1).state,'ordered',scene.irisTurns.at(-1).reply);
  const job=await delivered;ctx.receive({job});await ctx.flush();
  await desk.close();
  const reloaded=await desk.invoke('open',{projectId});
  assert.equal(reloaded.jobs[0].prompt,'冷色调蓝海');assert.equal(reloaded.scene.irisTurns[0].prompt,'画一张正方形的海景');assert.equal(reloaded.jobs[0].size,'1024x1024');
  assert.equal(reloaded.scene.placements.length,1);assert.equal(receipts,1);
  assert.equal(irisTimeline({...reloaded.scene,jobs:reloaded.jobs}).jobs.length,1);
});

import {arrange,bundle,checkRefs,currentTargets,feedbackText,refsOf} from '../Program/workspace/image-workflow.mjs';
import {artworkMentions,makeFolder,shelve,restoreCard,sceneHistory,getVersion} from '../Program/workspace/scene.mjs';
test('Iris only sees explicitly attached versions in order, preserves their feedback and rejects changes',async()=>{
  const f=fake(),a=addImage(f.s,media,{x:25,y:80}),b=addImage(f.s,{...media,file:'source.png',rating:9,grade:'SR',comment:'保留海面'},{x:401,y:300});
  const ref=bundle([reference(f.s,a),reference(f.s,b)]);
  assert.throws(()=>bundle([ref,reference(f.s,a)]),/已在引用/);
  f.s.reference=f.row.reference=ref;
  await f.invoke('iris_turn');
  const q=f.calls[0];
  assert.equal(q.preview,undefined);assert.equal(q.previews.length,2);
  assert.deepEqual(q.preview_layout.map(v=>v.x),[25,401]);
  assert.equal(q.board.pictures[1].grade,'SR');
  assert.equal(q.board.pictures[1].scale,10);
  assert.equal(q.board.pictures[1].score,9);
  assert.equal(q.board.pictures[1].comment,'保留海面');
  assert.doesNotMatch(JSON.stringify(q.board),/private|source.png|not-sent|placementId/);
  await f.draw();
  f.s.reference.related[0].file='replaced.png';
  await assert.rejects(f.invoke('iris_submit'),/已改变/);
  assert.equal(f.calls.length,2);
  assert.throws(()=>checkRefs(f.s,refsOf(ref)),/版本/);
});
test('visual checks never authorize drawing or layout changes and detect a changed second input',async()=>{
  for(const mode of ['sheet','layout']){
    const f=fake(),a=addImage(f.s,media,{x:110,y:230}),b=addImage(f.s,media,{x:440,y:230});
    f.s.irisWorkflow=f.row.workflow=mode;
    f.s.reference=f.row.reference=bundle([reference(f.s,a),reference(f.s,b)]);
    f.result={tool:{name:'iris_image',prompt:'不应执行'}};
    await assert.rejects(f.invoke('iris_turn'),/未提交/);
    assert.equal(f.calls[0].can_draw,false);
    f.result={tool:{name:'iris_organize',cards:[1,2],operation:'group'}};
    await assert.rejects(f.invoke('iris_turn'),/不执行/);
    f.onRead=()=>{f.s.reference=reference(f.s,a);};
    await assert.rejects(f.invoke('iris_turn'),/已改变/);
    assert.equal(f.calls.length,2);
  }
});
test('Iris sees actual mosaic bounds and visible, stable placement links only',async()=>{
  const {cardSize,connectCards}=await import('../Program/workspace/scene.mjs');
  const s=createScene('proj-iris');
  const [a,b,c,d]=[1,2,3,4].map(i=>addImage(s,{...media,width:i*120,height:210},{x:270*i,y:140},domainId));
  assert(connectCards(s,a.placementId,b.placementId));
  const group=makeFolder(s,[a.placementId,b.placementId]);
  assert(connectCards(s,b.placementId,c.placementId));
  assert(connectCards(s,b.placementId,d.placementId));
  assert(connectCards(s,group.containerId,d.placementId));
  shelve(s,[c.placementId]);
  s.reference=reference(s,b);
  const {view}=await projectView(structuredClone(s));
  assert.deepEqual(view.links,[['A-002','A-004'],['C-001','A-004']]);
  assert(!JSON.stringify(view).includes(c.placementId));
  const box=cardSize(s,b);
  assert.deepEqual(view.cards[0].display,[Math.round(box.width),Math.round(box.height)]);
  assert.equal(view.pictures[0].displayWidth,box.width);
  assert.equal(view.pictures[0].displayHeight,box.height);
});
test('a bin survives reload and undo, keeps version notes and recovers folder membership',()=>{
  const s=createScene('proj-iris'),a=addImage(s,media,{x:110,y:230},domainId,{prompt:media.prompt}),b=addImage(s,media,{x:440,y:230});
  const h=sceneHistory(s),ids=[a.placementId,b.placementId],f=h.edit(()=>makeFolder(s,ids,'海岸'));
  for(const [field,val] of [['rating',0],['rating',11],['grade','SS'],['promptDraft','a'.repeat(24001)]])
    assert.throws(()=>h.feedback(a,'v1',field,val));
  for(const [field,val] of [['rating',10],['grade','SSR'],['comment','蓝色'],['promptDraft','新词']])
    assert(h.feedback(a,'v1',field,val));
  assert.equal(getVersion(s,a).prompt,media.prompt);
  assert.equal(feedbackText(getVersion(s,a)),'SSR · 蓝色');
  h.edit(()=>Object.assign(f,{size:{width:500,height:370}}));
  h.edit(()=>shelve(s,ids));
  assert.equal(s.placements.length,0);assert.equal(s.bin.length,2);
  h.undo();assert.equal(s.bin?.length||0,0);assert.equal(s.placements.length,2);h.redo();
  const reopened=structuredClone(s);
  for(const id of [...ids].reverse())restoreCard(reopened,id);
  assert.deepEqual(reopened.folders[0].ids,ids);
  assert.equal(reopened.folders[0].containerId,f.containerId);
  assert.deepEqual(reopened.folders[0].size,{width:500,height:370});
  assert.equal(feedbackText(reopened.folders[0]),'');
  assert.equal(reopened.bin.length,0);
  assert.equal(getVersion(reopened,a).grade,'SSR');
});
test('a folder keeps its order when removed in waves and restored out of order',()=>{
  const s=createScene('proj-iris');
  const ids=[0,1,2,3,4].map(i=>addImage(s,media,{x:210*i,y:150}).placementId);
  const group=makeFolder(s,ids,'晨光');
  shelve(s,[ids[2],ids[0]]);
  shelve(s,[ids[3]]);
  shelve(s,[ids[1],ids[4]]);
  const next=structuredClone(s);
  for(const i of [4,2,0,3,1])restoreCard(next,ids[i]);
  assert.equal(next.folders[0].containerId,group.containerId);
  assert.deepEqual(next.folders[0].ids,ids);
});

test('scoped mentions retain global addresses and a stale target prevents the whole group move',()=>{
  const s=createScene('proj-iris'),ps=Array.from({length:5},()=>addImage(s,media,{x:15,y:10}));
  const h=sceneHistory(s),ctx={scene:s,change:fn=>h.edit(fn)};
  const targets=currentTargets(s,ps.slice(2).map(p=>p.placementId));
  ps[4].x++;
  assert.throws(()=>arrange(ctx,targets,'group'),/变化/);assert.equal(s.folders.length,0);
  ps[4].x--;arrange(ctx,targets,'group');
  const folder=s.folders[0];
  assert.equal(artworkMentions(s,'',40,folder.containerId).length,3);
  assert.equal(artworkMentions(s,'A-1',40,folder.containerId).length,0);
  assert.equal(artworkMentions(s,'A-3',40,folder.containerId).length,1);
  const refs=currentTargets(s,folder.ids);arrange(ctx,refs,'grid');
  assert.equal(s.folders.length,0);assert.equal(s.placements.length,5);
  h.undo();assert.equal(s.folders.length,1);
});
test('batch mode separates sources, waits for placed results and stops before the third item after a failure',async()=>{
  const s=createScene('proj-iris'),ps=[0,1,2].map(i=>addImage(s,media,{x:i*200,y:300}));
  s.reference=bundle(ps.map(p=>reference(s,p)));s.irisWorkflow='batch';
  const seen=[],ctx={scene:s,redraw(){},mark(){},tell(){},async flush(){},artist:{firstSlot:()=>({x:0,y:0})},
    async request(action,data){
      const t=s.irisTurns.at(-1);
      if(action==='iris_turn'){
        assert.equal(t.batch.index,seen.length);assert.equal(t.reference.related,undefined);
        if(t.batch.index>0)assert.equal(ps[0].activeVersionId,'v2');
        seen.push(t.reference.artifactId);
        return {tool:'iris_image',orderId:'canvas-'+data.id.slice(5)};
      }
      assert.equal(action,'iris_submit');
      const r=t.reference;
      return {id:t.orderId,projectId:s.projectId,artifactId:r.artifactId,placementId:r.placementId,reference:r,
        ...t.batch.index?{state:'failed'}:{state:'completed',output:{...media,file:'result.png'}}};
    },
    receive({job}){s.jobs.push(job);acceptResult(s,job);}
  };
  const iris=createIrisTurns(ctx);
  await iris.send('按顺序换标题',()=>{});
  assert.deepEqual(seen,ps.slice(0,2).map(p=>p.artifactId));
  assert.equal(iris.busy,false);assert.equal(s.irisTurns.length,2);
  iris.recover(s);assert.equal(seen.length,2);
});

test('real Iris journal binds primary and secondary files in order, rejects changed retry and restores references', async t=>{
  const dataRoot=await mkdtemp(join(tmpdir(),'iris-refs-'));
  t.after(()=>rm(dataRoot,{recursive:true,force:true}));
  const raw=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const requests=[];
  let delivered;
  const done=new Promise(r=>delivered=r);
  const desk=createWorkspaceProgram({dataRoot,generatedRoot:dataRoot,decodeImage:data=>({data,width:1,height:1}),
    notify({job}){if(job.state==='failed'||job.state==='completed'||job.state==='unknown')delivered(job);},
    async imageCall(p){
      if(p.action==='models')return {owner:{project_id:p.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'fixture'},
        access:{enabled:true,revision:1},iris_models:[{id:'artist-chat'}],models:[{...model,ready:true,edit:true}]};
      if(p.action==='iris_turn'){
        assert.equal(p.previews.length,2);assert.equal(p.board.pictures[1].grade,'S');
        return {tool:{name:'iris_image',prompt:'用第二张的树替换第一张的树'}};
      }
      if(p.action==='create'){
        requests.push(p);return {canvas:p,batch_id:p.request_id,state:'prepared'};
      }
      assert.equal(p.action,'run');
      return {canvas:requests[0],batch_id:requests[0].request_id,state:'failed',submitted:1,error:'测试终止'};
    }});
  const {current:projectId}=await desk.invoke('open');
  const scene=createScene(projectId);scene.model=model;
  let revision=0;
  const api=(action,p)=>desk.invoke(action,{projectId,...p});
  const ctx={scene,mark(){},redraw(){},artist:{firstSlot:()=>({x:300,y:80})},request:api,
    async flush(){revision=(await api('save',{revision,scene:{...scene,jobs:[]}})).revision;},
    receive({job}){scene.jobs=[job];}};
  const cards=[];
  for(const i of [1,2]){
    const input=Buffer.concat([raw,Buffer.from([i])]);
    const asset=await api('import',{bytes:input,name:'样张'+i+'.png'});
    const p=addImage(scene,asset,{x:i*212,y:80});cards.push(p);
  }
  getVersion(scene,cards[1]).grade='S';
  const refs=cards.map(p=>reference(scene,p));
  scene.reference=bundle(refs);
  scene.templates=[{id:'fixture',name:'换树',prompt:'把树替换',refs}];
  const iris=createIrisTurns(ctx);
  await iris.send('换成图二的树',()=>{});
  assert.equal(scene.irisTurns[0].state,'ordered',scene.irisTurns[0].reply);
  const job=await done;
  assert.equal(requests.length,1);
  assert.deepEqual(requests[0].images.map(file=>file.split(/[\\/]/).pop()),refs.map(r=>r.file));
  await assert.rejects(api('submit',{...job,reference:refs[0]}),/其他工作/);
  scene.reference=null;
  shelve(scene,[cards[1].placementId]);await ctx.flush();
  const loaded=(await api('open')).scene;
  assert.equal(loaded.bin.length,1);
  assert.throws(()=>checkRefs(loaded,loaded.templates[0].refs),/版本/);
  restoreCard(loaded,cards[1].placementId);
  assert.equal(checkRefs(loaded,loaded.templates[0].refs).related[0].versionId,'v1');
  assert.equal(requests.length,1);await desk.close();
});

test('stopping a running batch cancels only the admitted order and never starts the second image',async()=>{
  const s=createScene('proj-iris'),ps=[0,1].map(i=>addImage(s,media,{x:260*i,y:130}));
  s.irisWorkflow='batch';s.reference=bundle(ps.map(p=>reference(s,p)));
  const calls=[];let admitted;
  const ready=new Promise(resolve=>{admitted=resolve;});
  const ctx={scene:s,redraw(){},mark(){},tell(){},async flush(){},artist:{firstSlot:()=>({x:1,y:1})},
    async request(op,data){
      calls.push([op,data.id]);
      if(op==='iris_turn')return {tool:'iris_image',orderId:'canvas-'+data.id.slice(5)};
      if(op==='iris_submit')return {projectId:s.projectId,id:s.irisTurns.at(-1).orderId,state:'running'};
      if(op==='cancel')return {projectId:s.projectId,id:data.id,state:'cancelled'};
      throw Error('unexpected operation');
    },
    receive({job}){s.jobs=[job];if(job.state==='running')setImmediate(admitted);}
  };
  const iris=createIrisTurns(ctx),flow=iris.send('逐张美化',()=>{});
  await ready;
  assert(!iris.thinking&&!iris.busy&&iris.progress?.total===2);
  iris.stop();await flow;
  assert.equal(iris.busy,false);assert.equal(s.irisTurns.length,1);
  assert.deepEqual(calls.map(([op])=>op),['iris_turn','iris_submit','cancel']);
  assert.equal(calls[2][1],s.irisTurns[0].orderId);assert.equal(s.jobs[0].state,'cancelled');
  assert.equal(s.placements.length,2);
});

test('a two-image workflow writes two independent ordered edits and reloads without repeating either', {timeout:10000},async t=>{
  const root=await mkdtemp(join(tmpdir(),'iris-queue-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const requests=[],counts=[],states=new Map(),reviews=[];
  const desktop=createWorkspaceProgram({dataRoot:root,generatedRoot:root,decodeImage:data=>({data,width:1,height:1}),
    notify(event){ctx.receive(event);},
    async imageCall(p){
      if(p.action==='models')return {owner:{project_id:p.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'fixture'},
        access:{enabled:true,revision:1},iris_models:[{id:'artist-chat'}],models:[{...model,ready:true,edit:true}]};
      if(p.action==='iris_turn'){
        if(p.board.read_only){reviews.push(p);return {text:'两张成图标题均清晰。'};}
        counts.push([p.board.batch.index,p.board.batch.total,p.board.pictures.length,Object.keys(scene.placed).length]);
        return {tool:{name:'iris_image',prompt:'更新标题'}};
      }
      if(p.action==='create'){
        requests.push(p);
        const entry={state:'prepared',canvas:p,batch_id:p.request_id};
        states.set(p.request_id,entry);return entry;
      }
      assert.equal(p.action,'run');
      const output=Buffer.concat([bytes,Buffer.from([10+requests.length])]),file=join(root,'out-'+requests.length+'.png');
      await writeFile(file,output);
      return {...states.get(p.batch_id),state:'completed',submitted:1,completed:1,
        images:[{id:createHash('sha256').update(output).digest('hex'),path:file}]};
    }});
  const {current:projectId}=await desktop.invoke('open');
  let revision=0;
  const scene=createScene(projectId),api=(op,p)=>desktop.invoke(op,{projectId,...p});
  const ctx={scene,request:api,redraw(){},mark(){},tell(){},artist:{firstSlot:()=>({x:500,y:210})},
    async flush(){revision=(await api('save',{revision,scene:{...scene,jobs:[]}})).revision;},
    receive({job}){scene.jobs=[...scene.jobs.filter(j=>j.id!==job.id),job];iris.notify(job);acceptResult(scene,job);}};
  const iris=createIrisTurns(ctx);
  scene.irisWorkflow='batch';scene.model=model;
  const refs=[];
  for(const i of [1,2]){
    const asset=await api('import',{bytes:Buffer.concat([bytes,Buffer.from([i])]),name:'封面'+i+'.png'});
    refs.push(reference(scene,addImage(scene,asset,{x:240*i,y:230})));
  }
  scene.reference=bundle(refs);
  await iris.send('逐张更新标题',()=>{});
  for(let i=0;i<100&&!scene.irisTurns.at(-1)?.review;i++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(reviews.length,1,JSON.stringify(scene.irisTurns.at(-1).review));
  assert.equal(reviews[0].previews.length,2);assert.equal(reviews[0].board.workflow,'sheet');
  assert.equal(reviews[0].can_draw,false);assert.deepEqual(reviews[0].history,[]);
  assert.equal(scene.irisTurns.at(-1).review.state,'seen');
  await assert.rejects(api('iris_review',{ids:scene.irisTurns.map(t=>t.id)}),/已结束/);
  const restored=await api('open');
  assert.deepEqual(counts,[[1,2,1,0],[2,2,1,1]]);
  assert.deepEqual(requests.map(q=>q.source_artifact_id),refs.map(r=>r.artifactId));
  assert.deepEqual(requests.map(q=>q.images.length),[1,1]);
  assert.deepEqual(restored.scene.placements.map(p=>p.activeVersionId),['v2','v2']);
  assert.equal(Object.keys(restored.scene.placed).length,2);
  assert.equal(restored.jobs.length,2);
  assert.equal(irisTimeline({...restored.scene,jobs:restored.jobs}).jobs.filter(j=>!j.notice).length,2);
  assert.equal(new Set(requests.map(q=>q.request_id)).size,2);
  await desktop.close();
});

import {canvasChoice,irisScene} from '../Program/workspace/image-workflow.mjs';
test('the map cannot expand Iris access, even across a matching position, stale reference or old conversation',async()=>{
  const f=fake(),p=addImage(f.s,media,{x:290,y:122});
  const outer=putImage(f.s,{...media,file:'outer.png',comment:'outside-only'},{x:p.x,y:p.y},'');
  const outside=reference(f.s,outer);
  f.s.selected=[outer.placementId];
  f.s.irisTurns.unshift({prompt:'outside-only',reference:outside,state:'answered',reply:'outside-only'});
  const group=makeFolder(f.s,[p.placementId],'海岸');
  Object.assign(group,{rating:9,grade:'SR',comment:'保留天空'});
  assert.deepEqual(irisScene(f.s).selected,[]);
  assert(canvasChoice(f.s,'美化选中的图').missing);
  assert(canvasChoice(f.s,'请帮我把这张图改成白天').missing);
  assert.throws(()=>checkRefs(f.s,[outside]),/引用/);
  await assert.rejects(projectView(f.s,outside),/引用/);
  const automatic=canvasChoice(f.s,'看看画布上有什么');
  f.row.prompt='看看画布上有什么';
  Object.assign(f.row,{reference:automatic.reference,automatic:automatic.reason});
  await f.invoke('iris_turn');
  const q=f.calls[0];assert.equal(q.board.count,1);assert.equal(f.reads,1);
  assert.equal(q.board.groups[0].rating,undefined);assert.equal(q.board.groups[0].comment,undefined);
  assert.equal(q.can_draw,false);assert.doesNotMatch(JSON.stringify(q),/outer.png|outside-only/);
  p.domainId='';
  assert.throws(()=>checkRefs(f.s,[automatic.reference]),/引用/);
  await assert.rejects(f.invoke('iris_turn'));assert.equal(f.calls.length,1);
});
test('implicit visual references distinguish inspection, fresh work, a specific edit and a stale permit',async()=>{
  for(const stale of [false,true]){
    const f=fake(),a=addImage(f.s,media,{x:140,y:260}),b=addImage(f.s,media,{x:500,y:260});
    assert.equal(canvasChoice(f.s,'这几张图帮我美化一下').reviewOnly,true);
    f.s.selected=[a.placementId];
    assert.equal(canvasChoice(f.s,'生成一张水彩风格的海报图片'),null);
    assert.equal(canvasChoice(f.s,'你好'),null);
    assert.equal(canvasChoice(f.s,'只聊构图，不带图片'),null);
    assert.equal(canvasChoice(f.s,'只讨论构图中的三分法，不要画图'),null);
    assert.equal(canvasChoice(f.s,'什么是构图中的三分法？'),null);
    assert.equal(canvasChoice(f.s,'只讨论这张图的构图，别画')?.reference.placementId,a.placementId);
    assert.equal(canvasChoice(f.s,'不要看画布，帮我写一段提示词'),null);
    assert.equal(canvasChoice(f.s,'看看右边那张').reference.placementId,b.placementId);
    f.row.prompt='帮我把这张图改成夜景';
    const choice=canvasChoice(f.s,f.row.prompt);
    assert.equal(choice.reference.placementId,a.placementId);assert.equal(choice.reviewOnly,false);
    Object.assign(f.row,{reference:choice.reference,automatic:choice.reason});
    await f.draw();assert.equal(f.calls[0].can_draw,true);
    if(stale){a.domainId='';await assert.rejects(f.invoke('iris_submit'));assert.equal(f.calls.length,1);}
    else{const job=await f.invoke('iris_submit');assert.equal(job.reference.placementId,a.placementId);}
  }
});

// No extra model is called to summarize a board. Stable facts come from
// the authoritative scene and are projected into the current turn only.
test('Iris sends scoped summaries without pixels for dimensions, inventory and private text',async()=>{
  const f=fake(),p=addImage(f.s,{...media,score:88,comment:'保留天空'},{x:50,y:100});
  f.row.reference=f.s.reference=reference(f.s,p);
  for(const prompt of ['A-001 的尺寸是多少','看看我的评分','只聊文字，请不要上传任何图片','画布里有几张图']){
    f.row.prompt=prompt;
    await f.invoke('iris_turn');
    const q=f.calls.at(-1);
    assert.equal(q.preview,undefined);assert.equal(q.previews,undefined);assert.equal(q.can_draw,false);
    assert.equal(q.board.pictures[0].score,88);
  }
  assert.equal(f.reads,0);
  f.row.prompt='放大 A-001';await f.invoke('iris_turn');
  assert.equal(f.reads,0);assert.equal(f.calls.at(-1).can_draw,false);
  f.row.prompt='看看 A-001 的构图和颜色';await f.invoke('iris_turn');
  assert.equal(f.reads,1);assert.ok(f.calls.at(-1).preview);
});

test('a clear image order rejects text completion and never promotes a prompt-writing question to an order',async()=>{
  const f=fake();
  for(const prompt of ['希望生成一张S级海报','请画一张夜空','draw a night sky']){
    f.row.prompt=prompt;f.result={text:'已经画好了'};
    await assert.rejects(f.invoke('iris_turn'),/未调用绘图工具/);
    assert.equal(f.calls.at(-1).require_image,true);
    await assert.rejects(f.invoke('iris_submit'),/失效/);
  }
  for(const prompt of ['如何生成一张海报','先别画一张新图，给我建议','帮我写生成一张照片的提示词','只分析，不要画新图','能不能生成一张新图？','刚才生图失败了','生图 Agent 还是没有能够真正生图','解释这句话“画一张花”','写一个生图提示词','不要给我画一张图']){
    f.row.prompt=prompt;f.result={tool:{name:'iris_image',prompt:'不执行'}};
    await assert.rejects(f.invoke('iris_turn'));
    assert.equal(f.calls.at(-1).can_draw,false,prompt);
    assert.equal(f.calls.at(-1).require_image,false);
  }
  f.row.prompt='画一张夜空';f.s.model=null;
  await assert.rejects(f.invoke('iris_turn'),/重新选择生图模型/);
});

test('large canvas uses bounded summaries and historical version labels without image strings',async()=>{
  const f=fake();
  const list=Array.from({length:48},(_,i)=>addImage(f.s,{...media,comment:'有层次的手绘笔触'.repeat(62)},{x:i*22,y:40}));
  const refs=list.slice(0,8).map(p=>reference(f.s,p));
  f.row.reference=f.s.reference=bundle(refs);
  f.row.prompt='请分析第一张图的颜色';
  const previous=Array.from({length:12},()=>({...request(),reference:refs[0],state:'answered',
    prompt:'看图 data:image/png;base64,'+'X'.repeat(1810),reply:'保留深蓝色。'.repeat(310)}));
  f.s.irisTurns.unshift(...previous);
  const t=performance.now();
  await f.invoke('iris_turn');
  const q=f.calls.at(-1),old=await projectView(f.s),before=Buffer.byteLength(JSON.stringify(old.view)),after=Buffer.byteLength(JSON.stringify(q.board));
  assert.equal(q.previews.length,8);assert.equal(q.board.pictures.length,8);assert.equal(q.board.cards.length,48);
  assert.equal(q.board.pictures.at(-1).address,'A-008');
  assert.match(q.history.at(-1).user,/A-001@v1/);
  assert.doesNotMatch(JSON.stringify(q.history),/base64|XXXX|private\.png/);
  assert.ok(q.history.reduce((n,r)=>n+r.user.length+r.assistant.length,0)<=6000);
  assert.ok(after<before*0.3,'expected smaller metadata projection');
  console.log('Iris fixture: 48 cards 8 references',JSON.stringify({before,after,history:q.history.length,ms:Math.round(performance.now()-t)}));
});

import {matchOrder,checkAdmission,updateIndex} from '../Program/workspace/order-policy.cjs';
test('the approved Iris turn supplies output format independently of its rewritten image prompt',async()=>{
  for(const [prompt,size] of [
    ['请画一张正方形的极简静物摄影。','1024x1024'],
    ['请生成两张正方形极简静物图片。','1024x1024'],
    ['生成 3 张正方形风景','1024x1024'],
    ['画两幅正方形的静物，改为竖图','1024x1536'],
    ['生成两张正方形桌子的照片',undefined],
    ['生成一张竖版海报','1024x1536'],
    ['根据参考图画一张竖屏壁纸','864x1536'],
    ['请画一张 9:16 手机壁纸','864x1536'],
    ['请画一张竖版海报，构图 3:4',undefined],
    ['请画一张 4:3 的海报','1536x1152'],
    ['画一张桌面壁纸','1536x864'],
    ['画一张正方形桌子的竖版海报','1024x1536'],
    ['画一张正方形的桌子，做成横版海报','1536x1024'],
    ['画一张正方形桌子',undefined],
    ['画一张海景，近处摆着一张正方形的桌子',undefined],
    ['画一张正方形海景','1024x1024'],
    ['生成一张海报，不要正方形，输出竖图','1024x1536'],
    ['参考图是正方形，输出横图','1536x1024'],
    ['画一张图，题字『正方形』，画幅 2:3','1024x1536'],
    ['生成一张竖版海报，画幅 1:1',undefined],
    ['画一张正方形的海景，输出 1280x800','1280x800'],
    ['请画一张海报，画幅 1：1','1024x1024'],
    ['请画一张图，输出 1280 × 800','1280x800'],
    ['请画一张图，背景里有一个正方形的盒子',undefined],
    ['画一张海报，不要竖版',undefined],
    ['画一张图，标题“竖版”',undefined],
  ]){
    const f=fake();f.row.prompt=prompt;await f.draw();
    const job=await f.invoke('iris_submit');
    assert.equal(job.size,size,prompt);
  }
});
test('replay recognizes the old default and rejects changing dimensions under the same order ID',()=>{
  const old={id:'canvas-old',prompt:'晨雾',model,artifactId:'art-1',placementId:'pl-1',coord:'A1',state:'unknown'};
  const square={...old,size:'1024x1024'};
  assert.doesNotThrow(()=>matchOrder(old,{...old,size:'1536x1024'}));
  assert.throws(()=>matchOrder(old,square),/请求号/);
  const index=new Map();updateIndex(index,square);
  assert.throws(()=>checkAdmission(index,{...old,id:'canvas-new',reissueOf:old.id},false),/核对/);
  assert.doesNotThrow(()=>checkAdmission(index,{...square,id:'canvas-new',reissueOf:old.id},false));
});
import {drawingRun} from '../Program/workspace/image-workflow.mjs';
test('Iris: only explicit generation requests authorize extra pictures',()=>{
 for(const text of ['不要生成三张图','别持续画图','比如不断的生成图片','请分析“生成3张图”','生成三张图片的提示词','给我画一张山景','逐张检查5张照片','支持批量生图吗','别生成三张图','取消持续生图','持续生成代码','生成三张图多少钱','Can you generate 5 images?'])
   assert.equal(drawingRun(text),undefined,text);
 for(const [text,n] of [['生成两张海报',2],['帮我画12张图',12],['不断的生成图片',0],['持续生图直到我喊停',0],['draw 4 pictures',4]])
   assert.equal(drawingRun(text)?.total,n,text);
});
test('Iris: slow model leaves the composer usable, groups reviews and stops a continuous run',{timeout:15000},async t=>{
 const root=await mkdtemp(join(tmpdir(),'iris-overlap-'));
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
 const states=new Map(),seen=[],checks=[];
 let release;
 const held=new Promise(resolve=>{release=resolve;});
 let serial=0;
 const desktop=createWorkspaceProgram({dataRoot:root,generatedRoot:root,decodeImage:data=>({data,width:1,height:1}),
  notify(event){ctx.receive(event);},
  async imageCall(p){
   if(p.action==='models')return {owner:{project_id:p.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'fixture'},
    access:{enabled:true,revision:1},iris_models:[{id:'artist-chat'}],models:[{...model,ready:true,edit:true}]};
   if(p.action==='iris_turn'){
    if(p.board.delivery){
      assert.equal(p.board.read_only,true);assert.equal(p.can_draw,false);assert.equal(p.require_image,false);
      checks.push(p);return {text:'核对本次的 '+p.board.pictures.length+' 张图。'};
    }
    if(p.message.includes('三分法'))return {text:'三分法有两个分割点。'};
    seen.push(p.board.batch||null);return {tool:{name:'iris_image',prompt:'独立海报'+(p.message.includes('大海')?'大海':p.message.includes('不断')?'森林':'山景')}};
   }
   if(p.action==='create'){
    const entry={state:'prepared',canvas:p,batch_id:p.request_id};
    states.set(p.request_id,entry);return entry;
   }
   assert.equal(p.action,'run');
   const n=++serial;
   if(n===1)await held;
   const output=Buffer.concat([bytes,Buffer.from([n+24])]),file=join(root,'created-'+n+'.png');
   await writeFile(file,output);
   return {...states.get(p.batch_id),state:'completed',submitted:1,completed:1,
     images:[{id:createHash('sha256').update(output).digest('hex'),path:file}]};
  }});
 t.after(async()=>{release();await desktop.close();await rm(root,{recursive:true,force:true});});
 const {current:projectId}=await desktop.invoke('open');
 const scene=createScene(projectId),api=(op,p)=>desktop.invoke(op,{projectId,...p});
 scene.model=model;
 let revision=0,committing=Promise.resolve();
 const ctx={scene,request:api,redraw(){},mark(){},tell(){},artist:{firstSlot:()=>({x:150+serial*260,y:130})},
   flush(){return committing=committing.then(async()=>{revision=(await api('save',{revision,scene:{...scene,jobs:[]}})).revision;});},
   receive({job}){
    scene.jobs=[...scene.jobs.filter(j=>j.id!==job.id),job];
    iris.notify(job);acceptResult(scene,job);
   }};
 const iris=createIrisTurns(ctx),send=text=>iris.send(text,()=>{});
 const waitFor=async fn=>{
  for(let i=0;i<230;i++){
   if(fn())return;
   const failed=scene.irisTurns.find(t=>t.state==='failed');
   if(failed)assert.fail(failed.reply);
   await new Promise(resolve=>setTimeout(resolve,12));
  }
  assert.fail(JSON.stringify({serial,seen,turns:scene.irisTurns.map(t=>[t.state,t.reply,t.review]),jobs:scene.jobs.map(j=>[j.state,j.error])}));
 };
 const batch=send('生成两张山景海报');
 await waitFor(()=>serial===1&&!iris.busy);
 assert.deepEqual(iris.progress,{done:0,total:2});
 await send('只讨论三分法，不要画图');
 assert.equal(scene.irisTurns.at(-1).state,'answered');
 assert.equal(serial,1);
 await send('生成一张大海的插画');
 await waitFor(()=>scene.irisTurns[2].review?.state==='seen');
 assert(!scene.placed[scene.irisTurns[0].orderId]);
 release();await batch;
 await waitFor(()=>scene.irisTurns.at(-1).review?.state==='seen');
 assert.deepEqual(checks.map(p=>p.board.pictures.length),[1,2]);
 assert.equal(checks[1].previews.length,2);
 assert(checks.every(p=>p.board.read_only&&p.can_draw===false&&p.history.length===0));
 assert.equal(irisTimeline(scene).jobs.filter(j=>j.notice).length,2);
 assert.equal(serial,3);assert.equal(new Set(scene.jobs.map(j=>j.id)).size,3);
 assert.deepEqual(seen.map(v=>v?.index||null),[1,null,2]);
 const nonstop=send('不断的生成图片，森林');
 await waitFor(()=>serial>=5&&iris.progress?.done===2);
 await send('停止持续生图');await nonstop;
 await waitFor(()=>scene.irisTurns.at(-1).review?.state==='seen');
 assert.equal(iris.progress,null);assert.equal(serial,5);
 await ctx.flush();
 const restored=await api('open');
 assert.equal(restored.jobs.length,5);assert.equal(Object.keys(restored.scene.placed).length,5);
 assert.equal(irisTimeline({...restored.scene,jobs:restored.jobs}).jobs.filter(j=>j.notice).length,4);
});
import {containerGrid} from '../Program/workspace/mosaic.mjs';
test('a fixed frame keeps the opposite edge and fits native image ratios when reflowing',()=>{
 for(const count of [1,2,6,12,46]){
  const cards=Array.from({length:count},(_,i)=>({width:[1800,900,300][i%3],height:[500,800,1250][i%3]}));
  const base=containerGrid(cards);
  for(const size of [{width:base.width+120,height:base.height},{width:base.width,height:base.height+230},{width:218,height:190}]){
   const result=containerGrid(cards,size);
   assert.deepEqual([result.width,result.height],[size.width,size.height]);
   assert.equal(result.tiles.length,cards.length);
   for(const [i,t] of result.tiles.entries()){
    assert(t.x>=9.999&&t.y>=34.999&&t.x+t.width<=size.width-9.999&&t.y+t.height<=size.height-9.999);
    assert(Math.abs(t.width/t.height-cards[i].width/cards[i].height)<1e-6);
   }
  }
 }
});

test('Iris sees fresh image capabilities once without exposing keys or old live state',async()=>{
  const f=fake();
  const data={...f.options.models[0],managed:true,source:'secret label',image_model:true,group:'IMAGE图片',multiplier:1.55,sizes:['auto']};
  f.options.models=[data,{...data,model_id:'nano-banana-3',profile_id:'private-id',edit:false}];
  f.row.prompt='有哪些生图模型和分组？';
  f.s.irisTurns.unshift({id:uid('iris'),state:'answered',prompt:'原来的画面',reply:'海。',board:{image_models:['stale']}});
  await f.invoke('iris_turn');
  const q=f.calls.at(-1);
  assert.equal(q.board.image_models.route,'Eyra Workbench');
  assert.equal(q.board.image_models.multiplier,1.55);
  assert.deepEqual(q.board.image_models.available,['sea','nano-banana-3']);
  assert.doesNotMatch(JSON.stringify(q),/private-id|secret label|stale/);
  data.multiplier=1;data.sizes=['1024x1024'];
  f.s.irisTurns=[...f.s.irisTurns.slice(0,-1),{...f.row,state:'answered',reply:'已核对',board:q.board},f.row];
  await f.invoke('iris_turn');
  const next=f.calls.at(-1);
  assert.equal(next.board.image_models.multiplier,1);
  assert.doesNotMatch(JSON.stringify(next.history),/image_models|1\.55|stale/);
  f.row.prompt='你好';
  await f.invoke('iris_turn');
  assert.equal(f.calls.at(-1).board.image_models,undefined);
});
test('a batch command becomes one frame per tool call without rewriting the artwork or original request',async()=>{
  const f=fake();
  f.row.prompt='生成三张海报，三个人站在“生成三张”招牌前';
  f.row.workflow='compose';
  f.row.batch={id:uid('flow'),generate:true,total:3,index:0};
  f.result={tool:{name:'iris_image',prompt:f.row.prompt}};
  const result=await f.invoke('iris_turn');
  assert.match(f.calls.at(-1).message,/生成一张海报，三个人站在“生成三张”/);
  Object.assign(f.row,{state:'drawing',orderId:result.orderId});
  await f.invoke('iris_submit');
  assert.equal(f.calls.at(-1).prompt,'生成一张海报，三个人站在“生成三张”招牌前');
  assert.equal(f.row.prompt,'生成三张海报，三个人站在“生成三张”招牌前');
});
test('image model menu keeps same-name Workbench and account choices distinct and retains custom deployments',async()=>{
 const {canvasModelGroups,canvasModelInfo}=await import('../Program/workspace/studio-status.mjs');
 const pool=[{model_id:'user-model',ready:true},{model_id:'gpt-image-2.6-upscale',source:'管理员',ready:true},
  {model_id:'nano-banana-3',source:'管理员',ready:true},{model_id:'gpt-image-2.6',source:'管理员',ready:true},
  {model_id:'gpt-image-2.6',managed:true,group:'IMAGE图片',multiplier:1.55,sizes:['3840x2160'],ready:true}];
 const groups=canvasModelGroups(pool);
 assert.deepEqual(groups.map(g=>g.title),['Eyra Workbench','Aieyra · 管理员','其他已连接模型']);
 assert.deepEqual(groups[1].models.map(m=>m.model_id),['gpt-image-2.6','nano-banana-3','gpt-image-2.6-upscale']);
 assert.match(canvasModelInfo(groups[0].models[0]),/IMAGE图片 · 1.55× · 最高 4K/);
 assert.equal(groups.flatMap(g=>g.models).length,5);
});

test('Iris selects only a listed library sample, without gallery paths, pixels, source prompts, old selections or image grants',async()=>{
  const f=fake(),asset={id:'hidden-project-id',name:'澄光',prompt:'独有角色提示词',coverId:'ref-2',samples:[
    {id:'ref-1',file:'private-path',prompt:'original prompt'},{id:'ref-2'}]};
  f.characters=async p=>{
    assert.equal(p.projectId,f.s.projectId);assert.equal(p.op,'list');
    return {revision:5,folders:[],items:[{...asset,name:'路人'},asset]};
  };
  f.row.prompt='从角色库取出澄光的第二张样图放到画布';
  f.result={tool:{name:'iris_character',index:1,sample:2}};
  const result=await f.invoke('iris_turn'),call=f.calls.at(-1);
  assert.deepEqual(result,{tool:'iris_character',character:{projectId:f.s.projectId,id:asset.id,sampleId:'ref-2',revision:5}});
  assert.equal(call.can_draw,false);assert.equal(call.require_image,false);assert.equal(call.has_reference,false);
  assert.equal(call.board.characters.length,1);assert.equal(call.board.characters[0].name,asset.name);
  assert.doesNotMatch(JSON.stringify(call),/路人|hidden-project-id|private-path|original prompt|独有角色提示词|ref-2/);
  assert.equal(f.reads,0);await assert.rejects(f.invoke('iris_submit'));
  for(const tool of [{name:'iris_character',index:2},{name:'iris_character',index:1,sample:3},
    {name:'iris_image',prompt:'绘图'},{name:'iris_canvas',operation:'delete',targets:['A-001']}]){
    f.result={tool};await assert.rejects(f.invoke('iris_turn'));
  }
  f.result={tool:{name:'iris_character',index:1}};
  f.row.prompt='看看角色库有哪些角色？';
  await assert.rejects(f.invoke('iris_turn'));assert.equal(f.calls.at(-1).board.read_only,true);
  f.row.prompt='从角色库挑一个角色放到画布';let revision=0;
  f.characters=async()=>({revision:revision++,folders:[],items:[asset]});
  await assert.rejects(f.invoke('iris_turn'),/角色库已变化/);
});
test('ordinary and negative turns cannot grant a library copy',async()=>{
  const f=fake();let reads=0;
  f.characters=async()=>{++reads;return {folders:[],items:[]};};
  for(const text of ['给我讲讲配色技巧','不要从角色库选取角色','解释“从角色库挑一个角色”是什么意思']){
    f.row.prompt=text;f.result={tool:{name:'iris_character',index:1}};
    await assert.rejects(f.invoke('iris_turn'));assert(!f.calls.at(-1).board.characters);
  }
  assert.equal(reads,0);
});

test('a named library artwork resolves one character, verifies all views and submits one wide order',async()=>{
  const f=fake(),asset={id:'eyra',name:'艾拉角色建模',samples:[1,2,3,4].map(n=>({file:n+'.png'}))};
  let revision=8;
  f.characters=async()=>({revision,items:[{...asset,name:'其他角色'},asset]});
  f.row.prompt='画一个角色库里面的eyra 根据建模画出一个横屏壁纸，不要文字';
  const selected=await f.invoke('iris_turn');
  assert.equal(selected.draw,true);assert.equal(selected.tool,'iris_character');
  assert.equal(f.calls.length,0);
  const refs=asset.samples.map((m,i)=>reference(f.s,addImage(f.s,{...media,...m},{x:i*320,y:0})));
  f.row.character=selected.character;
  f.row.reference={...refs[0],related:refs.slice(1)};
  await f.draw();
  assert.equal(f.calls[0].previews.length,4);
  assert.equal(f.calls[0].require_image,true);
  assert.equal(f.s.reference,null);
  const result=await f.invoke('iris_submit');
  assert.equal(result.size,'1536x864');
  assert.equal(result.reference.related.length,3);
  await assert.rejects(f.invoke('iris_submit'),/失效/);
  f.row.state='thinking';
  revision++;await assert.rejects(f.invoke('iris_turn'),/引用已变化/);
  revision--;f.row.reference.related.pop();await assert.rejects(f.invoke('iris_turn'),/引用已变化/);
});
test('a drawing cannot choose an unrelated character, ambiguous names or replace explicit references',async()=>{
  const f=fake(),asset={id:'character',name:'澄光',samples:[{file:media.file}]};
  f.characters=async()=>({revision:1,items:[asset]});
  f.row.prompt='根据角色库里的流萤画一张 16:9 壁纸';
  await assert.rejects(f.invoke('iris_turn'),/未找到/);
  f.row.prompt='根据角色库里的澄光画一张 16:9 壁纸';
  f.characters=async()=>({revision:1,items:[asset,{...asset,id:'other'}]});
  await assert.rejects(f.invoke('iris_turn'),/不唯一/);
  f.characters=async()=>({revision:1,items:[asset]});
  f.s.reference=f.row.reference=reference(f.s,addImage(f.s,media,{x:0,y:0}));
  await assert.rejects(f.invoke('iris_turn'),/已有画布引用/);
  f.options.models[0].edit=false;
  await assert.rejects(f.invoke('iris_turn'),/支持参考图/);
  assert.equal(f.calls.length,0);assert.equal(f.reads,0);
});

test('a model switch is a separate text-only action with a live, checked binding',async()=>{
  const f=fake();
  const alt={...model,model_id:'image-lake',profile_id:'private-link',ready:true,image_model:true,edit:true};
  f.options.models.push(alt);
  f.s.irisParams={profileId:'artist-chat',compactAtTokens:128000,thinkingPatch:{reasoning_effort:'high'}};
  const p=addImage(f.s,media,{x:10,y:50});
  f.row.reference=f.s.reference=reference(f.s,p);
  f.row.prompt='把生图模型换成第2个';
  f.result={tool:{name:'iris_model',slot:2,brief:'这个模型可以继续使用参考图。'}};
  const next=await f.invoke('iris_turn');
  assert.deepEqual(next.binding,{model_id:alt.model_id,profile_id:alt.profile_id,config_revision:model.config_revision});
  assert.equal(f.calls.length,1);
  const [q]=f.calls;
  assert.equal(q.board.model_slots,2);
  assert.equal(q.can_draw,false);
  assert.equal(q.require_image,false);
  assert.equal(q.has_reference,false);
  assert.equal(f.reads,0);
  assert.equal(q.chat_parameters.compactAtTokens,128000);
  assert.doesNotMatch(JSON.stringify(q),/private-link/);
  f.row.prompt='还有哪些生图模型？';
  await assert.rejects(f.invoke('iris_turn'),/未切换/);
  assert.equal(f.calls.at(-1).board.model_slots,undefined);
  assert.equal(f.reads,0);
  assert.equal(f.s.model.model_id,'sea');
});


test('moving the same overview keeps the original image order, changing a version never substitutes pixels',async()=>{
  const {canvasChoice}=await import('../Program/workspace/image-workflow.mjs');
  const f=fake(),a=addImage(f.s,media,{x:40,y:90});
  const b=addImage(f.s,{...media,file:'second.png'},{x:160,y:90});
  const prompt='看看整个画布',auto=canvasChoice(f.s,prompt);
  Object.assign(f.row,{prompt,workflow:'compose',automatic:auto.reason,reference:auto.reference});
  b.y=5;
  // The same two cards are reordered at dispatch, then a card moves during decode.
  f.onRead=()=>{a.x+=5;};
  await f.invoke('iris_turn');
  assert.deepEqual(f.calls[0].board.pictures.map(p=>p.address),['A-001','A-002']);
  assert.equal(f.calls[0].can_draw,false);
  f.onRead=undefined;
  const art=f.s.artifacts[a.artifactId];
  art.versions.push({...art.versions[0],versionId:'v2',file:'changed.png'});
  a.activeVersionId='v2';
  await assert.rejects(f.invoke('iris_turn'),/自动识别的图片已变化/);
  assert.equal(f.calls.length,1);
  assert.equal(f.reads,2);
});

test('a status query preserves manual pins without reading or sending them and reports a disabled connection accurately',async()=>{
  const f=fake(),p=addImage(f.s,media,{x:40,y:90});
  f.row.reference=f.s.reference=reference(f.s,p);
  f.row.prompt='你看看现在你可以进行执行任务了吗';
  for(const [permission,ready] of [[true,false],[false,true],[true,true]]){
    f.config.enabled=permission;
    f.options.models[0].ready=ready;
    await f.invoke('iris_turn');
    const q=f.calls.at(-1);
    assert.equal(q.board.generation_ready,permission&&ready);
    assert.equal(q.board.drawing_enabled,permission);
    assert.equal(q.has_reference,false);
    assert.equal(q.board.count,1);
    assert.equal(q.preview,undefined);
    assert.equal(f.reads,0);
    assert.deepEqual(f.s.reference,reference(f.s,p));
    assert.equal(q.can_draw,false);
  }
  f.result={tool:{name:'iris_image',prompt:'irrelevant'}};
  await assert.rejects(f.invoke('iris_turn'));
  await assert.rejects(f.invoke('iris_submit'),/失效/);
});
