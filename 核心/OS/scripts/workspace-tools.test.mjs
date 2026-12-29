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

test('Iris cannot create or cut hidden sibling links and keeps member and folder ports distinct',async()=>{
  const {s,act,ctx,bind,h}=setup(4);
  const pair=['A-001','A-002'],external=['A-001','A-004'],folder=['C-001','A-004'];
  await act('link',pair);
  const stale=bind('unlink',pair);
  await act('group',[...pair,'A-003']);
  await assert.rejects(runCanvas(ctx,stale),/变化/);
  await assert.rejects(act('link',['A-001','A-003']),/同一容器/);
  await assert.rejects(act('unlink',pair.toReversed()),/同一容器/);
  await act('link',external);
  await act('link',folder);
  const visible=async()=>(await projectView(s)).view.links;
  assert.deepEqual(await visible(),[external,folder]);
  await act('unlink',external);
  assert.deepEqual(await visible(),[folder]);
  await act('dissolve',['C-001']);
  assert.deepEqual(await visible(),[pair]);
  assert(h.undo());assert.deepEqual(await visible(),[folder]);
  assert(h.redo());assert.deepEqual(await visible(),[pair]);
  await act('unlink',pair.toReversed());
  assert.deepEqual(s.links,[]);
});

test('Iris and the bin restore a complete or partially removed container by its original number',async()=>{
  const {s,cards,ctx,h,bind,act}=setup(6);
  await act('link',['A-001','A-003']);
  const ids=cards.slice(0,5).map(p=>p.placementId),f=makeFolder(s,ids,'镜头');
  const addr='C-001';
  f.size={width:790,height:475};layoutFolder(s,f);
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
  assert.equal((await projectView(s)).view.links,undefined);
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

test('Iris explains selected wire geometry using the same route and a non-mutating preview',async()=>{
  const {s,cards}=setup(4);
  const [a,obstacle,b]=cards;
  s.selected=[a.placementId];
  s.links=[{from:a.placementId,to:b.placementId,fromSide:'left',toSide:'right'}];
  s.irisTurns=[{prompt:'为什么这条线绕这么远？先比较布局和端口'}];
  assert.equal(irisWorkflowFor(s.irisTurns[0].prompt),'compose');
  assert.equal(canvasChoice(s,s.irisTurns[0].prompt),null);
  assert.equal(canvasRequest(s.irisTurns[0].prompt),false);
  assert.equal(canvasRequest('把 A-001 和 A-003 连线'),true);
  const before=structuredClone(s.links);
  const {view,wireStamp}=await projectView(s);
  const evidence=view.wire_inspection;
  assert.deepEqual(evidence.focus,['A-001']);
  assert.equal(evidence.read_only,true);
  const [lane]=evidence.lanes;
  assert.deepEqual([lane.from,lane.to],['A-001','A-003']);
  assert.deepEqual(lane.current.ports,['left','right']);
  assert(lane.current.turns>lane.alternative.turns);
  assert(lane.current.length>lane.alternative.length);
  assert(lane.alternative.outline.length>2);
  assert(lane.alternative.overlaps.some(x=>x.code==='A-002'&&x.at_percent>=0&&x.at_percent<=100));
  assert(!JSON.stringify(view).includes(a.placementId));
  assert(!JSON.stringify(view).includes(wireStamp));
  assert.doesNotMatch(JSON.stringify(evidence),/local.png|artifactId|placementId|containerId/);
  assert.deepEqual(s.links,before);
  obstacle.y+=500;
  const after=(await projectView(s)).view.wire_inspection.lanes[0];
  assert.deepEqual(after.current.outline,lane.current.outline);
  assert.deepEqual(after.alternative.outline,lane.alternative.outline);
  assert(!after.alternative.overlaps.some(x=>x.code==='A-002'));
  s.camera.scale=1.8;
  assert.equal((await projectView(s)).view.wire_inspection.zoom,1.8);
  s.irisTurns[0].prompt='分析 A-999 的连线';
  assert.deepEqual((await projectView(s)).view.wire_inspection.missing,['A-999']);
  assert.equal((await projectView(s)).view.wire_inspection.lanes.length,0);
  s.irisTurns[0].prompt='说说这张图片';
  assert.equal((await projectView(s)).view.wire_inspection,undefined);
});

test('projected lanes preserve real members, distinguish hidden internal edges and guard port edits',async()=>{
  const {s,cards,act,ctx,bind}=setup(5);
  await act('link',['A-001','A-002']);
  await act('link',['A-001','A-003']);
  await act('link',['A-002','A-003']);
  const f=makeFolder(s,cards.slice(0,2).map(p=>p.placementId));
  s.irisTurns=[{prompt:'只检查 C-001 的连线和端口'}];
  const {view}=await projectView(s);
  const {lanes,hidden_internal}=view.wire_inspection;
  assert.equal(hidden_internal,1);
  assert.equal(lanes.length,1);
  assert.deepEqual([lanes[0].from,lanes[0].to,lanes[0].edge_count],['C-001','A-003',2]);
  assert.deepEqual(lanes[0].edges.map(e=>e.from),['A-001','A-002']);
  assert.equal(s.links.length,3);
  const pending=()=>bind('unlink',['A-001','A-003']);
  const old=pending();s.links[1].fromSide='left';
  await assert.rejects(runCanvas(ctx,old),/变化/);
  const moved=pending();f.width+=10;
  await assert.rejects(runCanvas(ctx,moved),/变化/);
  const changed=pending();f.ids.reverse();
  await assert.rejects(runCanvas(ctx,changed),/变化/);
  assert.equal(s.links.length,3);
  cards[2].domainId='other';
  const scoped=(await projectView(s)).view.wire_inspection;
  assert.equal(scoped.lanes.length,0);
  assert(!JSON.stringify(scoped).includes('A-003'));
});

test('wire inspection reaches the Iris turn without pixels, write privileges or stale replies',async()=>{
  const {s,cards,act}=setup(3);
  await act('link',['A-001','A-003']);
  const id='iris-'+crypto.randomUUID();
  s.irisTurns=[{id,prompt:'分析 A-001 和 A-003 的连线为何绕远',state:'thinking'}];
  s.irisModel='chat';s.model={profile_id:'paint',model_id:'img',config_revision:2};
  let during=()=>({text:'已核对端口'});
  const agent=createIrisAgent({
    store:{catalog:async()=>({current:s.projectId}),scene:async()=>structuredClone(s),read:()=>assert.fail('no image')},
    orders:{active:new Map(),models:async()=>({access:{enabled:true},models:[{...s.model,ready:true}],iris_models:[{id:'chat'}]})},
    imageCall:async q=>{
      assert.equal(q.board.read_only,true);assert.equal(q.can_draw,false);
      assert(!q.preview&&!q.previews&&!q.require_image);
      assert.equal(q.board.wire_inspection.lanes.length,1);
      assert(!JSON.stringify(q.board).includes(cards[0].placementId));
      return during();
    }
  });
  const invoke=()=>agent.invoke('iris_turn',{projectId:s.projectId,id});
  assert.equal((await invoke()).text,'已核对端口');
  during=()=>({tool:{name:'iris_canvas',operation:'unlink',targets:['A-001','A-003']}});
  await assert.rejects(invoke(),/不执行/);
  during=()=>{s.links[0].toSide='right';return {text:'旧回执'};};
  await assert.rejects(invoke(),/变化/);
  during=()=>{cards[2].x++;return {text:'旧布局'};};
  await assert.rejects(invoke(),/变化/);
  assert.equal(s.links.length,1);
});

test('wire evidence prioritizes a distant peer and preserves the bounded card window',async()=>{
  const {s,cards}=setup(84);
  const folder=makeFolder(s,cards.slice(0,66).map(c=>c.placementId));
  s.selected=folder.ids.slice();
  s.links=[{from:cards[60].placementId,to:cards[83].placementId}];
  s.irisTurns=[{prompt:'看看这条线为什么绕远'}];
  const {view}=await projectView(s);
  assert.equal(view.cards.length,48);
  assert.deepEqual(view.wire_inspection.focus,['C-001']);
  assert.equal(view.wire_inspection.partial,true);
  const [lane]=view.wire_inspection.lanes;
  assert.deepEqual([lane.from,lane.to],['C-001','A-084']);
  assert.deepEqual([lane.edges[0].from,lane.edges[0].to],['A-061','A-084']);
});

test('Iris includes off-list obstacles and earlier branches without exposing additional addresses',async()=>{
  const {s,cards}=setup(51);
  const [a,b]=cards;
  a.x=0;b.x=2000;
  for(const p of cards.slice(2))p.y=4000;
  const obstacle=cards[49],peer=cards[50];
  obstacle.x=1000;obstacle.y=a.y;
  s.links=[{from:a.placementId,to:b.placementId}];
  s.irisTurns=[{prompt:'分析 A-001 和 A-002 的连线'}];
  const inspect=async()=> (await projectView(s)).view.wire_inspection;
  const data=await inspect();
  assert.equal(data.partial,true);
  const line=data.lanes[0].current;
  assert.equal(line.overlaps_count,1);
  assert.deepEqual(line.overlaps,[]);
  assert.equal(line.unlisted_overlaps,1);
  assert(!JSON.stringify(data).includes('A-050'));
  obstacle.domainId='other';
  assert.equal((await inspect()).lanes[0].current.overlaps_count,0);
  // An earlier lane sharing the other socket changes the control points,
  // even when its first picture is beyond Iris's 48-card reply window.
  b.y+=400;peer.x=0;
  const plain=(await inspect()).lanes[0].current;
  s.links.unshift({from:peer.placementId,to:b.placementId});
  // Use the bounded set directly to reproduce an exhausted context.
  const {inspectWires}=await import('../Program/workspace/wire-inspection.mjs');
  const codes=new Map([[a.placementId,'A-001'],[b.placementId,'A-002']]);
  const one=inspectWires(s,codes,['A-001']).report.lanes[0].current;
  codes.set(peer.placementId,'A-051');
  const both=inspectWires(s,codes,['A-001']).report.lanes[0].current;
  assert.notDeepEqual(both.outline,plain.outline);
  assert.deepEqual(one.outline,both.outline);
});
