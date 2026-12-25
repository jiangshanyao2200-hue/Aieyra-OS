// AI-CHAIN: workspace.canvas -> workspace.artist | Isolated feedback and gesture checks use no desktop clipboard or files.
import assert from 'node:assert/strict';
import {createWorkspaceLens} from '../Program/workspace/work-area.mjs';
import test from 'node:test';
import {acceptResult,addImage,createScene,detachCards,getCard,getVersion,makeFolder,placeCopy,reference,sceneHistory} from '../Program/workspace/scene.mjs';
import {createTransfer} from '../Program/workspace/transfer.mjs';
import {createGallery} from '../Program/workspace/gallery.mjs';

function fixture(){
  const s=createScene('proj-iris');
  const p=addImage(s,{name:'海风',file:'pic.png',width:600,height:400},{x:48,y:82});
  s.selected=[p.placementId];
  return {s,p,image:getVersion(s,p),history:sceneHistory(s)};
}
function edit(s,p,id='canvas-rerender'){
  return acceptResult(s,{id,projectId:s.projectId,placementId:p.placementId,artifactId:p.artifactId,
    reference:reference(s,p),output:{name:'海风',file:id+'.png',width:600,height:400}});
}

test('a score and comment follow the pinned picture, and undo never discards a newer result',()=>{
  const {s,p,image,history}=fixture();
  const [copy]=placeCopy(s,[reference(s,p)],{x:360,y:280});
  const set=(field,value)=>history.feedback(p,'v1',field,value);
  for(const bad of [0,101,-1,1.2,'10',Infinity,NaN,null])assert.throws(()=>set('score',bad),/整数/);
  assert.throws(()=>set('comment','图'.repeat(501)),/500/);
  assert.throws(()=>set('prompt','unsafe'),/未知/);
  assert.equal(set('score',1),true);
  assert.equal(set('score',1),false);
  set('score',100);set('comment',' 好看\n');
  assert.equal(image.comment,'好看');
  assert.equal(getVersion(s,getCard(s,copy)).score,100);
  assert.deepEqual(getVersion(structuredClone(s),p),image);
  edit(s,p);
  assert.equal(getVersion(s,p).score,undefined);
  assert.throws(()=>set('score',40),/已变化/);
  assert(history.undo());assert.equal(image.comment,undefined);
  assert(history.undo());assert.equal(image.score,1);
  assert(history.redo());assert.equal(image.score,100);
  assert(history.redo());assert.equal(image.comment,'好看');
  history.feedback(getCard(s,copy),'v1','comment',' ');
  assert.equal(image.comment,undefined);
  assert.equal(p.activeVersionId,'v2');
  assert.equal(s.artifacts[p.artifactId].versions.length,2);
});

test('× removes just its own placement, reflows folders and keeps receipts across undo and reload',()=>{
  const {s,p,image,history}=fixture();
  const other=addImage(s,{name:'海岸',file:'other.png'},{x:310,y:80});
  const ids=[p.placementId,other.placementId],folder=makeFolder(s,ids);
  s.selected=[...ids];
  edit(s,p);
  history.edit(()=>detachCards(s,[p.placementId]));
  assert.deepEqual(folder.ids,[other.placementId]);
  assert.deepEqual(s.selected,[other.placementId]);
  assert.equal(s.artifacts[p.artifactId].versions[0],image);
  assert.equal(acceptResult(s,{id:'canvas-rerender',output:{},projectId:s.projectId}),null);
  assert(history.undo());assert.deepEqual(folder.ids,ids);
  assert.equal(getCard(s,p.placementId).activeVersionId,'v2');
  assert(history.redo());assert.equal(getCard(s,p.placementId),undefined);
});

test('missing version numbers and archived order IDs are not reassigned to later edits',()=>{
  const {s,p}=fixture();
  s.placed['canvas-old']={artifactId:p.artifactId,versionId:'v4',placementId:p.placementId};
  edit(s,p);
  assert.equal(p.activeVersionId,'v5');
  edit(s,p,'canvas-again');
  assert.equal(p.activeVersionId,'v6');
});

test('rapid paste waits for the native copy, never pastes on failure, reset or project switch',async()=>{
  for(const action of ['copy','reject','reset','switch']){
    const {s,p,history}=fixture();
    let finish,fail,reads=0;
    const gate=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
    const ctx={scene:s,viewport:{dataset:{},addEventListener(){},focus(){}},gallery:{selection(){}},
      active:()=>true,run:fn=>fn,change:fn=>history.edit(fn),tell(){},mark(){},redraw(){},flush(){},
      request:async (op,args)=>{
        if(op==='copy')return gate;
        assert.equal(op,'clipboard');assert(args.sequenceOnly);reads++;return {sequence:17};
      }};
    const t=createTransfer(ctx);
    const copying=t.copy(),paste=t.paste({at:{x:280,y:90},domain:''});
    assert.equal(reads,0);assert.equal(s.placements.length,1);
    if(action==='reset')t.reset();
    if(action==='switch')ctx.scene=createScene('proj-other');
    if(action==='reject'){fail(Error('clipboard unavailable'));await assert.rejects(copying,/clipboard/);}
    else{finish({sequence:17});await copying;}
    await paste;
    assert.equal(reads,action==='copy'?1:0);
    assert.equal(s.placements.length,action==='copy'?2:1);
    assert.equal(s.placements[0],p);
    if(action==='copy'){
      assert.equal(s.placements[1].artifactId,p.artifactId);
      assert.equal(s.placements[1].pinnedVersionId,'v1');assert(history.undo());
    }
    if(action==='switch')assert.equal(ctx.scene.placements.length,0);
    t.reset();
  }
});

// Exercise actual card callbacks without user data, native windows or a browser.
test('a single card exposes feedback, image context actions, double-click view and two side ports without a destructive overlay',t=>{
  class Target{
    children=[];dataset={};style={};classList={toggle(){}};
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    addEventListener(type,handler){this['on'+type]=handler;}
    setAttribute(name,value){this[name]=value;}
    getBoundingClientRect(){return {x:0,y:0,width:150,height:35};}
    focus(){} querySelector(){return null;}
  }
  const before={document:globalThis.document,observer:globalThis.IntersectionObserver};
  globalThis.document={createElement:()=>new Target()};
  globalThis.IntersectionObserver=class{observe(){}};
  t.after(()=>{
    if(before.document)globalThis.document=before.document;else delete globalThis.document;
    if(before.observer)globalThis.IntersectionObserver=before.observer;else delete globalThis.IntersectionObserver;
  });
  const {s,p,history}=fixture(),calls=[];p.domainId=s.expert.id;
  const sceneActions={scene:s,lens:createWorkspaceLens(),doc:document,root:new Target(),world:new Target(),overlay:new Target(),viewport:new Target(),
    bounds:{width:800,height:600},camera:{state:s.camera},mark(){},queueNotice(){},tell(){},undoHint(message){this.notice=message;},eventPoint:()=>({x:0,y:0}),
    change:fn=>history.edit(fn),run:fn=>fn,artist:{bind:r=>calls.push(r.addressAtSend)},viewer:{open:card=>calls.push(card.placementId)},
    transfer:{pending(){},copy:()=>calls.push('copy'),paste:p=>calls.push(p.at),clearCut(){},copyNumber:p=>calls.push(p.serial)},
    exportImage:(_,version,mode)=>calls.push([version,mode]),trash:(card,id)=>calls.push(['trash',card.placementId,id]),
    popup:(point,rows)=>sceneActions.rows=rows};
  const gallery=createGallery(sceneActions);gallery.render();
  s.expert.open=true;sceneActions.artist.bounds=()=>({offset:{x:0,y:0},x:0,y:0,width:800,height:600});gallery.render();
  const card=gallery.item(p.placementId),toolbar=card.children[0].children[1].children[0];
  assert.deepEqual(toolbar.children.map(b=>b.className),['ws-serial','ws-rate','ws-info','ws-link-port','ws-link-port','ws-image-grip']);
  const ports=toolbar.children.filter(b=>b.className==='ws-link-port');
  assert.deepEqual(ports.map(p=>p.dataset.side),['left','right']);
  assert.deepEqual(ports.map(p=>p['aria-label']),['左侧连接点','右侧连接点']);
  assert.ok(toolbar.children.slice(1,3).every(b=>b.innerHTML.includes('<svg')&&b['aria-label']));
  card.ondblclick({target:{closest:()=>null}});
  card.oncontextmenu({preventDefault(){},stopPropagation(){}});
  assert.deepEqual(sceneActions.rows.map(r=>r[0]),['复制','粘贴','复制编号','@ 引用图片','作品信息','编辑提示词','连接图片','创建提示词模板','移动到图片容器','存档','另存为','移除','删除']);
  for(const label of ['复制','粘贴','复制编号','@ 引用图片','另存为','删除'])sceneActions.rows.find(r=>r[0]===label)[1]();
  assert.deepEqual(calls,[p.placementId,'copy',{x:p.x,y:p.y},1,'A-001',['v1','choose'],['trash',p.placementId,'v1']]);
  const oldDelete=sceneActions.rows.at(-1)[1];
  edit(s,p);
  assert.throws(oldDelete,/图片已变化/);
  card.oncontextmenu({preventDefault(){},stopPropagation(){}});
  sceneActions.rows.find(r=>r[0]==='移除')[1]();
  assert.equal(sceneActions.notice,'已移入画布回收站');
  assert.equal(s.placements.length,0);
  assert.equal(calls.length,7);assert.equal(s.artifacts[p.artifactId].versions.length,2);
});
