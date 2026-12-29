// The renderer, desktop, project snapshots and order receipts are real. The
// only model transport is this in-process fixture with distinct image bytes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {createIrisTurns} from '../Program/workspace/iris-turn.mjs';
import {refsOf,canvasChoice,capabilityInquiry,drawingContext} from '../Program/workspace/image-workflow.mjs';
import {acceptResult,addImage,createScene,domainId,getVersion,makeFolder} from '../Program/workspace/scene.mjs';

const original='按照eyra的角色建模帮我们画一张SSR级别的Eyra 壁纸';
const again='刚才的一轮完成的不是很好，继续一轮任务。';
const model={profile_id:'paint',model_id:'test-image',config_revision:'v1'};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const pixels=n=>Buffer.concat([png,Buffer.from([n])]);
const expectedPreviews=[1,2,3,4].map(i=>pixels(i).toString('base64'));
const hash=data=>createHash('sha256').update(data).digest('hex');

async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'iris-followup-'));
  const calls=[],orders=[],deliveries=[],pins=[];
  const desktop=createWorkspaceProgram({
    dataRoot:root,generatedRoot:root,decodeImage:data=>({data,width:1,height:1}),
    notify(event){ctx.receive(event);},
    async imageCall(q){
      if(q.action==='models')return {
        owner:{project_id:q.project_id,actor_id:'artist-default',region_id:'artist-default',session_id:'fixture'},
        access:{enabled:true,revision:1},iris_models:[{id:'artist-chat'}],
        models:[{...model,ready:true,edit:true,managed:true,image_model:true}]
      };
      if(q.action==='iris_turn'){
        if(q.board.delivery){deliveries.push(q);return {text:'已交付这次的作品。'};}
        calls.push(q);
        if(q.board.capability_query)return {text:'可以执行任务。'};
        // Even an unsolicited tool call must be harmless on a discussion turn.
        return {tool:{name:'iris_image',brief:'我会按要求绘制。',prompt:'画面方案 '+calls.length}};
      }
      if(q.action==='create'){
        orders.push(q);
        return {canvas:q,batch_id:q.request_id,state:'prepared'};
      }
      assert.equal(q.action,'run');
      const index=orders.findIndex(p=>p.request_id===q.batch_id);
      assert.ok(index>=0);
      const output=pixels(100+index),path=join(root,'out-'+index+'.png');
      await writeFile(path,output);
      return {canvas:orders[index],batch_id:q.batch_id,state:'completed',submitted:1,completed:1,images:[{id:hash(output),path}]};
    }
  });
  t.after(async()=>{await desktop.close();await rm(root,{recursive:true,force:true});});
  const {current:projectId}=await desktop.invoke('open');
  const scene=createScene(projectId),api=(op,args)=>desktop.invoke(op,{projectId,...args});
  let revision=0,flushed=Promise.resolve(),review;
  const ctx={scene,request:api,redraw(){},mark(){},tell(){},
    artist:{firstSlot:()=>({x:2300+orders.length*360,y:800})},
    flush(){
      const snapshot=structuredClone({...scene,jobs:[]});
      pins.push(snapshot.reference);
      flushed=flushed.then(async()=>{
        revision=(await api('save',{revision,scene:snapshot})).revision;
        if(snapshot.irisTurns?.at(-1)?.review&&snapshot.irisTurns.length>review?.start)review.resolve();
      });
      return flushed;
    },
    receive({job}){
      const i=scene.jobs.findIndex(j=>j.id===job.id),prev=scene.jobs[i];
      if(prev&&(prev.changed>job.changed||prev.output&&!job.output))return;
      if(i<0)scene.jobs.push(job);else scene.jobs[i]=job;
      iris.notify(job);acceptResult(scene,job);
    }};
  const iris=createIrisTurns(ctx);
  scene.model=model;scene.irisModel='artist-chat';
  const cards=[];
  for(let i=1;i<=5;i++){
    const asset=await api('import',{bytes:pixels(i),name:'样图'+i+'.png'});
    cards.push(addImage(scene,asset,{x:i*310,y:180},domainId));
  }
  const eyra=cards.slice(0,4);
  makeFolder(scene,eyra.map(p=>p.placementId),'艾拉角色建模');
  scene.selected=[];
  const files=eyra.map(p=>getVersion(scene,p).file);
  async function draw(text){
    review={...Promise.withResolvers(),start:scene.irisTurns?.length||0};
    await iris.send(text,()=>{});
    const turn=scene.irisTurns.at(-1);
    assert.equal(turn.state,'ordered',turn.reply||turn.status||text);
    await review.promise;
    const job=scene.jobs.find(j=>j.id===turn.orderId),placed=scene.placed[turn.orderId];
    assert.equal(job?.state,'completed');
    assert.ok(placed);
    const version=scene.artifacts[placed.artifactId].versions.find(v=>v.versionId===placed.versionId);
    assert.equal(version.requestId,job.id);
    assert.equal(version.file,job.output.file);
    assert.equal(version.sha256,job.output.sha256);
    assert.equal(job.output.sha256,hash(pixels(99+orders.length)));
    return {turn,job,placed};
  }
  async function previous(legacy){
    // Older Iris builds sent the user instruction without resolving the sheet.
    // Reproduce that snapshot while preserving an actual sealed, delivered order.
    const {turn,job}=await draw(legacy?'画一张横屏壁纸':original);
    if(legacy){
      assert.equal(job.reference,null);
      assert.equal(turn.reference,null);
      turn.prompt=original;
      await ctx.flush();
    }else{
      assert.deepEqual(refsOf(job.reference).map(r=>r.file),files);
      assert.deepEqual(calls[0].previews,expectedPreviews);
    }
    const saved=await api('open');
    assert.equal(saved.scene.irisTurns.at(-1).prompt,original);
    assert.equal(saved.scene.reference,null);
    const placed=saved.scene.placed[job.id];
    assert.equal(saved.jobs[0].output.sha256,saved.scene.artifacts[placed.artifactId].versions[0].sha256);
    Object.assign(scene,saved.scene,{jobs:saved.jobs});
    return structuredClone(saved.scene);
  }
  return {scene,calls,orders,deliveries,pins,files,api,iris,draw,previous};
}

for(const legacy of [true,false])for(const message of [again,'再来一版']){
  test('Iris follows a delivered '+(legacy?'legacy unbound':'four-view')+' wallpaper order for '+message,{timeout:15000},async t=>{
    const f=await fixture(t),prior=await f.previous(legacy);
    // An unrelated selection made after delivery is not the subject of a new version.
    f.scene.selected=[f.scene.placements[4].placementId];
    const {turn,job,placed}=await f.draw(message);
    assert.equal(turn.prompt,message);
    assert.equal(f.calls.length,2);
    const q=f.calls[1];
    assert.equal(q.can_draw,true);
    assert.equal(q.require_image,true);
    assert.equal(q.has_reference,true);
    assert.notEqual(q.board.read_only,true);
    assert.equal(q.preview,undefined);
    assert.deepEqual(q.previews,expectedPreviews);
    assert.equal(q.board.pictures.length,4);
    assert.equal(f.orders.length,2);
    const paid=f.orders[1];
    assert.equal(paid.operation,'edit');
    assert.deepEqual(paid.images.map(path=>basename(path)),f.files);
    assert.notEqual(paid.target_artifact_id,paid.source_artifact_id);
    assert.notEqual(paid.request_id,f.orders[0].request_id);
    assert.equal(job.independent,true);
    assert.equal(placed.artifactId,paid.target_artifact_id);
    assert.equal(placed.versionId,'v1');
    assert.equal(prior.artifacts[placed.artifactId],undefined);
    assert.deepEqual(refsOf(job.reference).map(r=>r.file),f.files);
    assert.equal(f.scene.reference,null);
    assert.ok(f.pins.every(r=>r===null));
    const saved=await f.api('open');
    assert.equal(saved.scene.reference,null);
    assert.equal(saved.jobs.length,2);
    assert.equal(saved.scene.placements.length,prior.placements.length+1);
    assert.deepEqual(saved.scene.folders,prior.folders);
    for(const p of prior.placements){
      assert.deepEqual(saved.scene.placements.find(c=>c.placementId===p.placementId),p);
      assert.deepEqual(saved.scene.artifacts[p.artifactId],prior.artifacts[p.artifactId]);
    }
    assert.equal(f.deliveries.length,2);
    assert.equal(f.deliveries[1].can_draw,false);
  });
}

for(const text of ['继续','只讨论上一轮的构图，继续分析。','刚才的一轮完成的不是很好，不要继续一轮任务。']){
  test('Iris withholds drawing permission for '+text,{timeout:12000},async t=>{
    const f=await fixture(t);
    if(text!=='继续')await f.previous(false);
    const count=f.orders.length,at=f.calls.length;
    await f.iris.send(text,()=>{});
    for(const q of f.calls.slice(at)){
      assert.equal(q.can_draw,false);
      assert.equal(q.require_image,false);
    }
    const turn=f.scene.irisTurns.at(-1);
    assert.equal(turn.prompt,text);
    assert.equal(turn.orderId,undefined);
    assert.equal(f.orders.length,count);
    assert.equal(f.scene.reference,null);
    await assert.rejects(f.api('iris_submit',{id:turn.id,point:{x:810,y:600}}),/失效/);
  });
}

test('a valid local asset cannot stand in for the previous order receipt',{timeout:12000},async t=>{
  const f=await fixture(t);
  await f.previous(false);
  const id=f.scene.irisTurns.at(-1).orderId,placed=f.scene.placed[id];
  const version=f.scene.artifacts[placed.artifactId].versions.find(v=>v.versionId===placed.versionId);
  const other=getVersion(f.scene,f.scene.placements[4]);
  // Keep a well-formed snapshot but break its actual association with the sealed order.
  Object.assign(version,{file:other.file,sha256:other.sha256});
  await f.iris.send('再来一版',()=>{});
  assert.equal(f.orders.length,1);
  assert.equal(f.scene.irisTurns.at(-1).orderId,undefined);
  assert.ok(f.calls.slice(1).every(q=>!q.can_draw&&!q.require_image));
});

test('automatic batch references never become the next user pin',{timeout:12000},async t=>{
  const f=await fixture(t);
  f.scene.selected=f.scene.placements.slice(0,2).map(p=>p.placementId);
  await f.draw('逐张把选中的图片改成蓝色');
  assert.equal(f.orders.length,2);
  assert.deepEqual(f.orders.map(q=>q.images.map(file=>basename(file))),f.files.slice(0,2).map(file=>[file]));
  assert.equal(f.scene.reference,null);
  assert.ok(f.pins.every(r=>r===null));
  const saved=await f.api('open');
  assert.equal(saved.scene.reference,null);
  assert.deepEqual(saved.scene.placements.slice(0,2).map(p=>p.activeVersionId),['v2','v2']);
});


const statusQuestion='你看看现在你可以进行执行任务了吗';
test('a capability check ignores the selection, legacy overview and prior refusal, and never submits',async t=>{
  const f=await fixture(t);
  const s=f.scene;
  const old=canvasChoice(s,'看看整个画布');
  assert.equal(refsOf(old.reference).length,5);
  s.selected=[s.placements.at(-1).placementId];
  for(const text of [statusQuestion,statusQuestion+'？当前画布上有多少张图片？请不要查看图片，仅回答数量与执行能力。','你看看现在能不能出图','当前工作台还是只读模式吗','你能看图吗','你支持哪些工具？','Can you generate images?']){
    assert.ok(capabilityInquiry(text),text);
    assert.equal(canvasChoice(s,text),null);
    await f.iris.send(text,()=>{});
    const last=s.irisTurns.at(-1),q=f.calls.at(-1);
    assert.equal(last.state,'answered',last.reply);
    assert.equal(last.prompt,text);
    assert.equal(last.automatic,undefined);
    assert.equal(last.reference,null);
    assert.equal(q.message,text);
    assert.deepEqual(q.history,[]);
    assert.equal(q.board.generation_ready,true);
    assert.equal(q.board.reference_ready,true);
    assert.equal(q.board.image_models.selected,model.model_id);
    assert.equal(q.board.read_only,true);
    assert.equal(q.board.count,5);
    assert.equal(q.board.folders,1);
    assert.equal(q.board.selected_count,1);
    assert.equal(q.board.cards,undefined);
    assert.equal(q.board.pictures,undefined);
    assert.equal(q.has_reference,false);
    assert.equal(q.can_draw,false);
    assert.equal(q.require_image,false);
    assert.equal(q.preview,undefined);
    assert.equal(q.previews,undefined);
  }
  assert.equal(f.orders.length,0);
  const prior=await f.api('open');
  const row=prior.scene.irisTurns.at(-1);
  Object.assign(row,{prompt:statusQuestion,automatic:old.reason,reference:old.reference,state:'thinking'});
  await f.api('save',{revision:prior.revision,scene:prior.scene});
  assert.equal((await f.api('iris_turn',{id:row.id})).text,'可以执行任务。');
  assert.equal(f.calls.at(-1).previews,undefined);
  assert.equal(f.orders.length,0);
});

test('a failed capability check cannot replace the last delivered wallpaper order',async t=>{
  const f=await fixture(t);
  await f.previous(true);
  const s=f.scene,old=canvasChoice(s,'看看整个画布');
  s.irisTurns.push({id:'iris-'+crypto.randomUUID(),prompt:statusQuestion,state:'failed',reference:old.reference,automatic:old.reason});
  s.selected=[s.placements[4].placementId];
  const query='继续执行刚才的绘图任务';
  const ctx=drawingContext(s,query);
  assert.equal(ctx.follow.request,original);
  assert.equal(ctx.choice.total,4);
  await f.draw(query);
  assert.deepEqual(f.calls.at(-1).previews,expectedPreviews);
  assert.equal(f.orders.length,2);
  // An actual unconfirmed order or a failure unrelated to status still blocks.
  s.irisTurns.push({prompt:'重画一版',state:'failed'});
  assert.equal(drawingContext(s,query).unresolved,true);
  Object.assign(s.irisTurns.at(-1),{prompt:statusQuestion,orderId:'unconfirmed'});
  assert.equal(drawingContext(s,query).unresolved,true);
});

test('specific picture requests keep their scope and incidental words do not send an overview',async t=>{
  const f=await fixture(t);
  for(const text of ['你看看周末安排','看看怎么写一封信','现在能画图吗？','现在能执行这个任务了吗？'])
    assert.equal(canvasChoice(f.scene,text),null,text);
  for(const text of ['看看这张图里的人物','能看清这张图上的文字吗','查看当前选中的图片','根据 Eyra 的角色建模画一张横屏壁纸']){
    assert.ok(!capabilityInquiry(text),text);
    assert.ok(canvasChoice(f.scene,text)?.reference,text);
  }
});
