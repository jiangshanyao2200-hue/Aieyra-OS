import test from 'node:test';
import assert from 'node:assert/strict';
import {createScene,addImage,domainId,reference,sceneHistory,makeFolder,placeCopy,shelve,restoreCard,layoutFolder,acceptResult,cardSize,destination} from '../Program/workspace/scene.mjs';
import {cardAddress,ensureNumbers,jobNumber,reserveNumber} from '../Program/workspace/address.mjs';
import {canvasBinding,runCanvas} from '../Program/workspace/canvas-tools.mjs';
import {canvasChoice,canvasRequest,irisWorkflowFor} from '../Program/workspace/image-workflow.mjs';
import {createIrisAgent,projectView} from '../Program/workspace/iris-agent.cjs';

const media={name:'同名',width:1200,height:800,file:'local.png'};
function setup(n=4){
  const s=createScene('proj-tools');
  const cards=Array.from({length:n},(_,i)=>addImage(s,{...media,height:550+i%3*500},{x:250*i,y:430},domainId));
  const h=sceneHistory(s),ctx={scene:s,change:fn=>h.edit(fn),feedback:(...args)=>h.feedback(...args)};
  const bind=(operation,targets,options={})=>{
    const action={operation,targets,...options};
    return {tool:'iris_canvas',action,stamp:canvasBinding(s,action).stamp};
  };
  const act=(...args)=>runCanvas(ctx,bind(...args));
  return {s,cards,h,ctx,act,bind};
}

test('Iris links folders by durable ID rather than connecting two of their pictures',async()=>{
  const {s,cards,act,ctx,bind}=setup(5);
  const [a,b,c,d,e]=cards.map(p=>p.placementId);
  const f=makeFolder(s,[a,b]),g=makeFolder(s,[c,d]);
  const pair=['C-001','C-002'],stale=bind('link',pair);
  await act('link',pair);await act('link',['A-005','C-001']);
  assert.deepEqual(s.links,[{from:f.containerId,to:g.containerId},{from:e,to:f.containerId}]);
  await assert.rejects(runCanvas(ctx,stale),/变化/);
  assert.deepEqual((await projectView(s)).view.links,[pair,['A-005','C-001']]);
  await assert.rejects(act('link',['A-001','C-001']));
  await act('unlink',pair.toReversed());
  assert.deepEqual(s.links,[{from:e,to:f.containerId}]);
});

test('Iris and the bin restore a complete or partially removed container by its original number',async()=>{
  const {s,cards,ctx,h,bind,act}=setup(6);
  const ids=cards.slice(0,5).map(p=>p.placementId),f=makeFolder(s,ids,'镜头');
  const addr='C-001';
  f.size={width:790,height:475};layoutFolder(s,f);
  await act('link',['A-001','A-003']);
  await act('grade',['A-003'],{value:'SSR'});
  s.reference={...reference(s,cards[5]),related:[reference(s,cards[2])]};
  let clears=0;
  ctx.artist={bind:r=>{assert.equal(r,null);s.reference=r;clears++;}};
  await act('remove',['A-003']);
  assert.equal(s.reference,null);assert.equal(clears,1);
  await act('remove',[addr]);
  assert.equal(s.folders.length,0);
  s.irisTurns=[{prompt:'恢复 Ｃ－１'}];
  const {visible,view}=await projectView(s);
  assert(visible.has(addr));assert.equal(view.groups.length,0);
  assert(view.bin.every(r=>r.group===addr&&r.removed===5));
  assert.doesNotMatch(JSON.stringify(view),/placementId|containerId|\.png/);
  const stale=bind('restore',[addr]);
  await act('restore',['A-002']);
  await assert.rejects(runCanvas(ctx,stale),/变化/);
  const partial=bind('restore',[addr]);
  s.folders[0].name='更新的镜头';
  await assert.rejects(runCanvas(ctx,partial),/变化/);
  await act('restore',[addr]);
  assert.equal(s.folders[0].name,'更新的镜头');
  assert.deepEqual(s.folders[0].ids,ids);assert.deepEqual(s.folders[0].size,f.size);
  assert.equal(s.placements.length,6);assert.equal(s.bin.length,0);assert.equal(s.links.length,1);
  assert.equal(s.artifacts[cards[2].artifactId].versions[0].grade,'SSR');
  h.undo();assert.equal(s.bin.length,4);assert.deepEqual(s.selected,[]);h.redo();
  assert.deepEqual(s.folders[0].ids,ids);assert.equal(s.bin.length,0);
});

test('restoring by container includes off-page members, never includes foreign or duplicate rows',async()=>{
  const {s,cards,act,bind}=setup(62);
  const ids=cards.slice(0,60).map(p=>p.placementId);
  makeFolder(s,ids);shelve(s,ids);
  cards[60].domainId='outside';shelve(s,[cards[60].placementId]);
  const {view,visible}=await projectView(s);
  assert.equal(view.bin.length,48);assert(visible.has('C-001'));assert(!visible.has('A-061'));
  assert.equal(view.bin[0].removed,60);
  await assert.rejects(act('restore',['A-001','C-001']));
  assert.equal(s.bin.length,61);
  assert.throws(()=>bind('remove',['C-001']));
  await act('restore',['C-001']);
  assert.deepEqual(s.folders[0].ids,ids);assert.equal(s.bin.length,1);
});

test('move to the side of the current container detaches exactly one member and avoids occupied slots',async()=>{
  const {s,cards,act,h}=setup(4);
  const f=makeFolder(s,cards.slice(0,3).map(c=>c.placementId));
  const obstacle=cards[3];obstacle.x=f.x+f.width+20;obstacle.y=f.y;
  await act('move',['A-002'],{destination:'C-001',side:'right'});
  const p=cards[1],size=cardSize(s,p),other=cardSize(s,obstacle);
  assert(!p.containerId);assert.equal(f.ids.length,2);assert(p.x>=f.x+f.width);
  assert(p.x+size.width<=obstacle.x||p.x>=obstacle.x+other.width||p.y+size.height<=obstacle.y||p.y>=obstacle.y+other.height);
  h.undo();assert.equal(f.ids.length,3);assert.equal(p.containerId,f.containerId);
});

test('missing, conflicting, duplicated and full-width identifiers do not silently redirect an edit',()=>{
  const {s,cards}=setup(2);
  assert.equal(canvasChoice(setup(0).s,'把 A-009 改成夜景').missing,true);
  assert.equal(canvasChoice(s,'把 Ａ－２ 改成夜景').reference.placementId,cards[1].placementId);
  assert.equal(canvasChoice(s,'把 A-002 改成夜景'+ ' 参考 A-002'.repeat(10)).reference.placementId,cards[1].placementId);
  s.reference=reference(s,cards[0]);
  assert.equal(canvasChoice(s,'把 A-002 改成夜景').missing,true);
  assert.equal(canvasChoice(s,'把 A-001 改成夜景'),null);
  assert.equal(canvasChoice(s,'放大容器 C-001'),null);
  assert.equal(s.reference.placementId,cards[0].placementId);
});

test('numbering migrates old copies and bin members once and never recycles order numbers',()=>{
  const {s,cards:[p]}=setup(1);
  placeCopy(s,[reference(s,p)],{x:500,y:500},false,domainId);
  const folder=makeFolder(s,s.placements.map(p=>p.placementId));
  shelve(s,[s.placements[1].placementId]);
  delete p.serial;delete folder.serial;delete s.bin[0].card.serial;delete s.bin[0].folder.serial;
  delete s.containerSerial;delete s.reservedNumbers;s.serial=1;
  assert(ensureNumbers(s));assert(!ensureNumbers(s));
  const copy=restoreCard(s,s.bin[0].card.placementId);
  assert.equal(cardAddress(s,copy),'A-002');assert.equal(cardAddress(s,folder),'C-001');
  assert.equal(destination(s,'＠Ｃ－１').folder,folder);assert.equal(destination(s,'B2#1'),null);
  const job={id:'canvas-fresh',artifactId:'new',placementId:'new',projectId:s.projectId,position:{x:7200,y:500},state:'running'};
  assert.equal(reserveNumber(s,job.id),3);assert.equal(reserveNumber(s,job.id),3);
  assert.equal(jobNumber(s,job),'A-003');
  const concurrent=addImage(s,media,{x:8000,y:40},domainId);
  assert.equal(cardAddress(s,concurrent),'A-004');
  const placed=acceptResult(s,{...job,output:media});
  assert.equal(cardAddress(s,placed),jobNumber(s,job));
  assert.equal(reserveNumber(s,'edit',reference(s,p)),1);
  assert.equal(jobNumber(s,{id:'edit',reference:reference(s,p)}),'A-001');
});

test('container resizing wraps, preserves pixels and identity through undo, movement and reload',async()=>{
  const {s,cards,h,act}=setup(8),codes=cards.map(p=>cardAddress(s,p));
  await act('group',codes,{value:'分镜'});
  const f=s.folders[0];
  const rows=()=>new Set(cards.map(p=>p.y)).size;
  await act('resize',['C-001'],{width:430,height:1200});
  const tall=rows(),size=cardSize(s,f);
  await act('resize',['C-001'],{width:1350,height:355});
  assert(rows()<tall);assert(f.width>size.width);
  for(const p of cards){
    const b=cardSize(s,p),v=s.artifacts[p.artifactId].versions[0];
    assert(Math.abs(b.width/b.height-v.width/v.height)<1e-6);
    assert(p.x>=f.x+9.99&&p.x+b.width<=f.x+f.width-9.99);
    assert(p.y>=f.y+34.99&&p.y+b.height<=f.y+f.height-9.99);
  }
  h.undo();assert.deepEqual(cardSize(s,f),size);h.redo();
  const copy=structuredClone(s);
  layoutFolder(copy,copy.folders[0]);
  assert.deepEqual(copy.placements.map(p=>[p.x,p.y]),cards.map(p=>[p.x,p.y]));
  await act('arrange',['C-001']);assert(!f.size);
  await act('ungroup',['A-001']);await act('move',['A-001'],{destination:'C-001',side:'right'});
  assert(cards[0].x>f.x+f.width);
  await act('add_to',['A-001'],{destination:'C-001'});
  assert.equal(cards[0].containerId,f.containerId);
  assert.deepEqual(cards.map(p=>cardAddress(s,p)),codes);
});

test('canvas operations preserve original data and reject stale, guessed and cross-domain targets',async()=>{
  const {s,cards,ctx,act,bind}=setup();
  const pair=['A-001','A-002'];
  await act('link',pair);assert.equal(s.links.length,1);
  await act('unlink',pair.toReversed());assert.equal(s.links.length,0);
  await act('group',pair);
  const command=bind('dissolve',['C-001']);
  await act('rename',['C-001'],{value:'人物'});
  await assert.rejects(runCanvas(ctx,command),/变化/);
  await act('duplicate',['C-001']);assert.equal(s.folders.length,2);
  await act('remove',['C-002']);assert.equal(s.bin.length,2);
  await act('restore',['A-005','A-006']);assert.equal(s.folders[1].serial,2);
  await act('dissolve',['C-002']);assert.equal(s.folders.length,1);
  await act('grade',['A-001'],{value:'SSR'});await act('comment',['A-001'],{value:'保留光照'});
  await act('prompt',['A-001'],{value:'色彩柔和'});
  const v=s.artifacts[cards[0].artifactId].versions[0];
  assert.deepEqual([v.grade,v.comment,v.promptDraft],['SSR','保留光照','色彩柔和']);
  const a=bind('remove',pair);
  cards[1].x+=20;
  await assert.rejects(runCanvas(ctx,a),/变化/);
  cards[2].domainId='another';
  for(const target of ['A-003','A-900','A1#2','../image',1])assert.throws(()=>bind('focus',[target]));
  assert.throws(()=>bind('remove',['A-001','A-001']));
  assert.equal(s.placements.length,6);
});

test('references are resolved by number without @ and exceed neither the visible scope nor the preview cap',async()=>{
  const {s,cards}=setup(68);
  makeFolder(s,[cards[60].placementId,cards[61].placementId]);
  s.irisTurns=[{prompt:'选中 C-001 和 A-067'}];
  assert.equal(irisWorkflowFor('调整画布布局，移动 A-002'),'compose');
  assert.equal(canvasChoice(s,'调整 C-001 的大小'),null);
  assert.equal(canvasChoice(s,'比较 C-001 的光线').reference.related.length,1);
  const {reference:ref}=canvasChoice(s,'把 A-067 的背景替换成 A-002 的海面');
  assert.equal(ref.addressAtSend,'A-067');assert.equal(ref.related[0].addressAtSend,'A-002');
  const {view,visible}=await projectView(s);
  assert(visible.has('A-067')&&visible.has('C-001')&&visible.has('A-062'));
  assert.equal(view.cards.length,48);assert.equal(view.count,68);
  assert.doesNotMatch(JSON.stringify(view),/"[xy]"|placementId|\.png|worldXY|coordRef/);
  assert.throws(()=>canvasBinding(s,{operation:'focus',targets:['A-068']},visible));
});

test('spoken selection, review, pixel edits and prompt drafts retain distinct permissions',()=>{
  const {s,cards}=setup(3);
  s.selected=[cards[2].placementId];
  const edit=canvasChoice(s,'帮我把选中的图改成水彩');
  assert.equal(edit.reference.placementId,cards[2].placementId);
  assert(!edit.reviewOnly);
  assert(canvasChoice(s,'看看选中的图片').reviewOnly);
  assert(canvasRequest('编辑 A-002 的提示词'));
  assert(canvasRequest('把 A-002 和 A-003 放到一个容器里'));
  assert.equal(irisWorkflowFor('批量重排文字'),'batch');
  s.irisWorkflow='batch';s.selected=cards.map(c=>c.placementId);
  assert.equal(canvasChoice(s,'批量重排文字').reference.related.length,2);
});

test('desktop rechecks the captured canvas after the model replies and never charges a management request',async()=>{
  const {s,cards,ctx}=setup(2);
  const id='iris-'+crypto.randomUUID();
  s.irisTurns=[{id,prompt:'把 A-001 和 A-002 放入新容器',state:'thinking'}];
  s.irisModel='chat';s.model={profile_id:'paint',model_id:'img',config_revision:2};
  let during=()=>{};
  const agent=createIrisAgent({
    store:{catalog:async()=>({current:s.projectId}),scene:async()=>structuredClone(s)},
    orders:{active:new Map(),models:async()=>({access:{enabled:true},models:[{...s.model,ready:true}],iris_models:[{id:'chat'}]})},
    imageCall:async q=>{
      assert.equal(q.can_draw,false);assert(!q.preview);
      during();return {tool:{name:'iris_canvas',operation:'group',targets:['A-001','A-002']}};
    }
  });
  const invoke=()=>agent.invoke('iris_turn',{projectId:s.projectId,id});
  during=()=>cards[0].x++;
  await assert.rejects(invoke(),/变化/);
  during=()=>{};
  const result=await invoke();
  assert.match(await runCanvas(ctx,result),/C-001/);
  assert.equal(s.folders[0].ids.length,2);
});
