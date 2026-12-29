'use strict';
// AI-CHAIN: hub.replays -> workspace.canvas | Isolated Iris artwork, actual mouse gestures and persisted links | studio | studio.assets, studio.persist
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {setTimeout:pause}=require('node:timers/promises');
const {evaluate,waitFor}=require('../desktop-wire.cjs');

module.exports=async function({home,folder,report,save,config,handlers,extensions,moduleRuntime}){
 assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO&&/^aieyra-foreground-\d+$/.test(path.basename(path.dirname(config))));
 const originWindow=home;
 const view=(fn,arg)=>evaluate(home,fn,arg);
 const phase=label=>{report.phase=label;save();};
 const record=(step,value)=>{report.actions.push({step,value});save();};
 const shot=async name=>{
  await pause(250);
  const image=await home.capturePage(undefined,{stayAwake:true});
  assert(!image.isEmpty());
  fs.writeFileSync(path.join(folder,name+'.png'),image.toPNG());
  report.panels.push({page:name,shot:name+'.png'});save();
 };
 const canvas=async(action,p={})=>{
  const r=home===originWindow?await handlers.get('workspaceCanvas')({action,...p}):
   await view(args=>window.aieyraCanvas.workspaceCanvas(args),{action,...p});
  if(!r.ok)throw Error(r.error?.message||r.error);
  return r.value;
 };
 const point=({x,y})=>({x:Math.round(x*home.getZoomFactor()),y:Math.round(y*home.getZoomFactor())});
 const mouse=(type,p,held=false)=>home.sendInputEvent({type,...point(p),button:'left',clickCount:1,modifiers:held?['leftButtonDown']:[]});
 const click=async p=>{mouse('mouseMove',p);await pause(50);mouse('mouseDown',p);mouse('mouseUp',p);};
 const center=(selector,text)=>waitFor(text||selector,()=>view(({selector,text})=>{
  const node=[...document.querySelectorAll(selector)].find(n=>n.checkVisibility()&&(!text||n.textContent.trim()===text));
  if(!node)return;
  const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  if(node.contains(document.elementFromPoint(x,y)))return {x,y};
 },{selector,text}),6500);
 phase('准备独立工作区和四张本地样图');
 const {current:projectId}=await canvas('open',{create:true,name:'连线验收'});
 const {createScene,addImage}=await import('../../Program/workspace/scene.mjs');
 const scene=createScene(projectId);
 const {w,h,images}=await view(()=>{
  const images=['#23637b','#527452','#825884','#527da2'].map((color,i)=>{
   const c=document.createElement('canvas');c.width=480;c.height=336;
   const g=c.getContext('2d'),sky=g.createLinearGradient(0,0,0,c.height);
   sky.addColorStop(0,color);sky.addColorStop(1,'#f7c49e');g.fillStyle=sky;g.fillRect(0,0,c.width,c.height);
   g.fillStyle='#ffe3b2';g.beginPath();g.arc(115+i*65,115,37,0,Math.PI*2);g.fill();
   for(let j=0;j<3;j++){
    g.fillStyle=['#455e7c','#29465f','#162f44'][j];g.beginPath();g.moveTo(0,c.height);
    for(let x=0;x<=c.width;x+=4)g.lineTo(x,202+37*j+22*Math.cos(x/49+i+j));
    g.lineTo(c.width,c.height);g.fill();
   }
   return c.toDataURL('image/png').split(',')[1];
  });
  return {w:innerWidth,h:innerHeight,images};
 });
 const scale=Math.max(.35,Math.min(1,(w-32)/900,(h-120)/540));
 scene.camera={x:Math.max(0,(w-900*scale)/2),y:8,scale};scene.fullCanvas=true;
 for(const [i,[x,y]] of [[65,95],[620,95],[344,60],[620,336]].entries()){
  const media=await canvas('import',{projectId,bytes:Buffer.from(images[i],'base64'),name:'连线样图 '+(i+1)+'.png',point:{x,y},surfaceTarget:'workspace-canvas'});
  addImage(scene,media,{x,y});
 }
 const ids=scene.placements.map(p=>p.placementId),card=i=>'.ws-card[data-placement="'+ids[i]+'"]';
 await canvas('save',{projectId,scene,revision:0});
 phase('顶栏进入 Workspace');
 home.focus();await click(await center('#dock-workspace'));
 await waitFor('四张图片就绪',()=>view(id=>document.querySelector('#workspace-module-view')?.dataset.projectId===id&&
  [...document.querySelectorAll('.workspace-world .ws-card img')].filter(n=>n.naturalWidth>0).length===4,projectId),13000);
 await pause(350);
 const links=async(expected,visible=expected.map(([a,b])=>[a,b,1]))=>waitFor('核对屏幕连线、合并条数和保存方向',async()=>{
  const rows=await view(()=>[...document.querySelectorAll('.ws-wire:not(.is-draft)')].map(n=>[n.dataset.from,n.dataset.to,n.dataset.count??'1']));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!same(rows,visible.map(([a,b,count])=>[ids[a],ids[b],String(count)])))return;
  const stored=(await canvas('open',{projectId})).scene.links||[];
  return same(stored.map(e=>[ids.indexOf(e.from),ids.indexOf(e.to),e.fromSide,e.toSide]),expected);
 },6500);
 const drag=async(a,side,b,hold=false)=>{
  const src=card(a),dst=card(b);
  mouse('mouseMove',await center(src));await pause(100);
  const start=await center(src+' .ws-link-port[data-side="'+side+'"]');
  const end=await center(dst);
  mouse('mouseMove',start);await pause(45);mouse('mouseDown',start);
  let draft;
  try{
   if(hold){
    await pause(370);
    assert(await view(s=>document.querySelector(s)?.classList.contains('is-link-source'),src));
   }
   for(let i=1;i<=12;i++){
    mouse('mouseMove',{x:start.x+(end.x-start.x)*i/12,y:start.y+(end.y-start.y)*i/12},true);
    await pause(14);
   }
   draft=await waitFor('拖动预览命中目标',()=>view(s=>document.querySelector(s)?.classList.contains('is-link-target')&&
    document.querySelector('.ws-wire.is-draft .ws-wire-line')?.getAttribute('d'),dst),3500);
  }finally{mouse('mouseUp',end);}
  const path=await waitFor('连线完成',()=>view(([from,to])=>[...document.querySelectorAll('.ws-wire')].find(n=>n.dataset.from===from&&n.dataset.to===to)?.querySelector('.ws-wire-line').getAttribute('d'),[ids[a],ids[b]]),4500);
  assert.equal(path,draft);
 };
 const key=async keyCode=>{
  await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));
  for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode,modifiers:['control']});
 };
 const wirePoint=async(a,b)=>{
  const p=await view(([a,b])=>{
   const edge=[...document.querySelectorAll('.ws-wire')].find(g=>g.dataset.from===a&&g.dataset.to===b);
   const line=edge.querySelector('.ws-wire-hit');
   for(const t of [.35,.55,.25,.75,.15,.85]){
    const m=line.getPointAtLength(line.getTotalLength()*t).matrixTransform(line.getScreenCTM());
    if(document.elementFromPoint(m.x,m.y)===line)return {x:m.x,y:m.y};
   }
  },[ids[a],ids[b]]);
  assert(p,'找不到当前连线的点击位置');return p;
 };
 const trace=async(a,b)=>{
  const p=await wirePoint(a,b);
  mouse('mouseMove',p);
  await waitFor('悬停只突出这一对端点',()=>view(([a,b])=>document.querySelectorAll('.ws-card[data-wire-endpoint]').length===2&&
    document.querySelector('.ws-card[data-wire-endpoint=from]')?.dataset.placement===a&&
    document.querySelector('.ws-card[data-wire-endpoint=to]')?.dataset.placement===b,[ids[a],ids[b]]),4000);
  return p;
 };
 phase('横跨第三张图片，移动中间图片不改变两端路线');
 await drag(0,'right',1);await links([[0,1,'right','left']]);
 const pathOfWire=()=>view(()=>document.querySelector('.ws-wire-line')?.getAttribute('d'));
 const original=await pathOfWire();
 const crossing=await view(id=>{
  const path=document.querySelector('.ws-wire-line');
  const p=path.getPointAtLength(path.getTotalLength()/2).matrixTransform(path.getScreenCTM());
  return document.elementFromPoint(p.x,p.y)?.closest('.ws-card')?.dataset.placement===id;
 },ids[2]);
 assert(crossing,'中间图片必须覆盖原线并保留自身命中');
 await trace(0,1);
 assert.equal(await view(()=>document.querySelector('.ws-bridge-line')?.getAttribute('d')),original);
 await shot('wire-through-trace');
 const middle=await center(card(2));
 mouse('mouseMove',middle);await pause(100);mouse('mouseDown',middle);
 try{
  for(let i=1;i<=10;i++){
   mouse('mouseMove',{x:middle.x,y:middle.y+18*i*scale},true);
   await pause(28);
   assert.equal(await pathOfWire(),original,'拖动无关作品时曲线不应移动');
  }
 }finally{mouse('mouseUp',{x:middle.x,y:middle.y+180*scale});}
 await pause(300);
 const shift=(await center(card(2))).y-middle.y;
 assert(shift>100*scale,'中间图片必须真实移动');
 assert.equal(await pathOfWire(),original);
 await shot('wire-through-moved');
 await key('Z');
 await waitFor('中间图片复位',async()=>Math.abs((await center(card(2))).y-middle.y)<1);
 await links([[0,1,'right','left']]);
 await key('Z');await links([]);
 record('第三张图遮挡与拖动',{shift,previewMatches:true,sameCurve:true,picksPicture:crossing});
 phase('从右图向左拖线并撤销重做');
 const first=[1,0,'right','right'],second=[3,0,'left','right'];
 const sockets=await view(()=>[...document.querySelectorAll('.workspace-world .ws-card[data-placement]')].map(n=>
   [...n.querySelectorAll('.ws-link-port')].map(p=>p.dataset.side)));
 assert.deepEqual(sockets,Array.from({length:4},()=>['left','right']));
 const select=async(a,side,b)=>{
  const src=card(a);
  mouse('mouseMove',await center(src));await pause(100);
  await click(await center(src+' .ws-link-port[data-side="'+side+'"]'));
  await waitFor('已点选起点',()=>view(s=>document.querySelector(s)?.classList.contains('is-link-source'),src),2500);
  await click(await center(card(b)));
  await waitFor('已结束连线',()=>view(()=>!document.querySelector('.workspace-world[data-linking]')),2500);
  assert.equal(await view(()=>document.querySelector('.workspace-world [data-canvas-focus]')?.dataset.number||null),null,
    '连接终点不能改变局部缩放对象');
 };
 await drag(1,'right',0);await links([first]);
 await key('Z');await links([]);await key('Y');await links([first]);
 record('拖线、撤销、重做',{previewMatches:true,restored:true});
 phase('短按断点，一键撤销，长按松开不改变原线');
 const portPoint=async(selector,side)=>{
  mouse('mouseMove',await center(selector.startsWith('.ws-folder')?selector+' .ws-folder-title b':selector));await pause(130);
  const target=selector+' .ws-link-port[data-side="'+side+'"]';
  await waitFor('已连提示出现',()=>view(s=>Number(document.querySelector(s)?.dataset.connected)>0,target));
  return center(target);
 };
 const cut=async(selector,side)=>{
  await click(await portPoint(selector,side));
  await waitFor('断开后提供撤销',()=>view(()=>!!document.querySelector('.ws-note:not([hidden]) button')));
  assert(await view(()=>!document.querySelector('.ws-menu:not([hidden]),.workspace-world[data-linking]')));
 };
 const undoCut=async()=>click(await center('.ws-note button','撤销'));
 await cut(card(1),'right');await links([]);
 await shot('wire-cut');
 await undoCut();await links([first]);
 const held=await portPoint(card(1),'right');
 mouse('mouseMove',held);mouse('mouseDown',held);
 try{
  await waitFor('按住已连点可拉线',()=>view(()=>!!document.querySelector('.workspace-world[data-linking]')));
 }finally{mouse('mouseUp',held);}
 await pause(175);
 assert(await view(()=>!document.querySelector('.workspace-world[data-linking]')));
 await links([first]);
 phase('点选图片，共用右侧锚点');
 await select(3,'left',0);await links([first,second]);
 await cut(card(0),'right');await links([]);
 await key('Z');await links([first,second]);
 await trace(1,0);await shot('wire-trace-first');
 const anchor=await trace(3,0);await shot('wire-trace-second');
 await click(anchor);
 const disconnect=await center('.ws-menu button','断开连线');
 const actions=await view(()=>[...document.querySelectorAll('.ws-menu button')].filter(n=>n.checkVisibility()&&!n.disabled).map(n=>n.textContent.trim()));
 for(const label of ['改接起点','改接终点','定位起点 A-004','定位终点 A-001','断开连线'])assert(actions.includes(label),'连线菜单缺少可用操作 '+label);
 await click(disconnect);await links([first]);
 await select(3,'left',0);await links([first,second]);
 await select(0,'left',3);await links([first,second]);
 record('断开、重连、同一对端点去重',{from:'A-004',to:'A-001'});
 phase('竖排图片仍使用侧边锚点');
 await drag(1,'right',3,true);
 await waitFor('长按已连点拖出第三条，原线保留',()=>view(()=>document.querySelectorAll('.ws-wire:not(.is-draft)').length===3));
 await key('Z');await links([first,second]);
 await drag(3,'right',1);const expected=[first,second,[3,1,'right','right']];
 await links(expected);
 const measure=()=>view(()=>{
  const world=document.querySelector('.workspace-world');
  const rows=[...world.querySelectorAll('.ws-wire')].map(g=>{
   const arrow=g.querySelector('.ws-wire-end'),line=g.querySelector('.ws-wire-line');
   const point=line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM());
   const target=[...world.querySelectorAll('.ws-card')].find(n=>n.dataset.placement===g.dataset.to).getBoundingClientRect();
   const side=g.dataset.toSide;
   const m=arrow.getScreenCTM();
   return {side,angle:Math.round(Math.atan2(m.b,m.a)*180/Math.PI),width:arrow.getBoundingClientRect().width,drift:Math.hypot(target[side]-point.x,target.y+target.height/2-point.y)};
  });
  const r=document.querySelector('.workspace-viewport').getBoundingClientRect();
  return {scale:new DOMMatrixReadOnly(world.style.transform).a,rows,x:r.left+r.width*.53,y:r.top+r.height*.56};
 });
 const localFocus=()=>view(()=>document.querySelector('.workspace-world [data-canvas-focus]')?.dataset.number||null);
 const before=await measure();
 record('滚轮前局部焦点',{number:await localFocus(),scale:before.scale});
 assert.equal(await localFocus(),null,'完成连线不应把滚轮交给单张图');
 home.sendInputEvent({type:'mouseWheel',...point(before),deltaX:0,deltaY:-128,canScroll:true});
 await waitFor('画布倍率变化',async()=>Math.abs((await measure()).scale-before.scale)>.01,4000);
 await pause(360);const after=await measure();
 for(const frame of [before,after]){
  assert.equal(frame.rows.length,3);
  for(const r of frame.rows){
   assert.equal((r.angle+360)%360,({right:180,left:0})[r.side]);
   assert(r.drift<.2&&Math.abs(r.width-11)<.2,JSON.stringify(r));
  }
  assert.deepEqual(frame.rows.map(r=>r.side),['right','right','right']);
 }
 await links(expected);record('缩放前后箭头与目标边缘',{before,after});
 await shot('wire-zoom');
 phase('创建容器并用侧边点连接独立图片');
 home.sendInputEvent({type:'mouseWheel',...point(before),deltaX:0,deltaY:128,canScroll:true});
 await waitFor('返回适合操作的倍率',async()=>Math.abs((await measure()).scale-before.scale)<.02,4000);
 await pause(320);
 const at=point(await center(card(2)));
 home.sendInputEvent({type:'mouseMove',...at});
 for(const type of ['mouseDown','mouseUp'])home.sendInputEvent({type,...at,button:'right',clickCount:1});
 for(const label of ['移动到图片容器','新建图片容器','保存'])await click(await center('.ws-menu button',label));
 const group=await waitFor('容器已保存',async()=>{
  const s=(await canvas('open',{projectId})).scene;
  return s.folders?.find(f=>f.ids.includes(ids[2]))?.containerId;
 },6000);
 ids.push(group);
 const groupSelector='.ws-folder[data-folder="'+group+'"]';
 const ports=()=>view(s=>[...document.querySelectorAll(s+' .ws-link-port')].map(n=>n.dataset.side),groupSelector);
 assert.deepEqual(await ports(),['left','right']);
 mouse('mouseMove',await center(groupSelector+' .ws-folder-title b'));await pause(200);
 await click(await center(groupSelector+' .ws-link-port[data-side=right]'));
 await waitFor('点中容器右侧',()=>view(s=>document.querySelector(s).classList.contains('is-link-source'),groupSelector));
 mouse('mouseMove',await center(card(1)));await pause(150);
 await shot('wire-folder-target');
 await click(await center(card(1)+' .ws-link-port[data-side=left]'));
 const all=[...expected,[4,1,'right','left']];await links(all);
 mouse('mouseMove',await center(groupSelector+' .ws-folder-title b'));
 await shot('wire-folder');
 phase('成员与容器连向同一图片，显示合并并分别保存');
 mouse('mouseMove',await center(card(2)));await pause(150);
 await click(await center(card(2)+' .ws-link-port[data-side=right]'));
 await waitFor('点中容器内图片右侧',()=>view(()=>!!document.querySelector('.workspace-world[data-linking]')));
 mouse('mouseMove',await center(card(1)));await pause(150);
 await click(await center(card(1)+' .ws-link-port[data-side=left]'));
 const stored=[...all,[2,1,'right','left']],visible=[...expected.map(([a,b])=>[a,b,1]),[4,1,2]];
 await links(stored,visible);
 await shot('wire-folder-merged');
 phase('按原编号断开与改接一条合并线，焦点不离开画布');
 const memberAction=async label=>{
  await click(await wirePoint(4,1));
  mouse('mouseMove',await center('.ws-menu button','A-003 → A-002'));
  await click(await center('.ws-submenu button',label));
 };
 await memberAction('断开连线');await links(all);
 // Deliberately keep the native focus left by the submenu. A test that
 // focuses the viewport here masks Ctrl+Z being swallowed by the SVG.
 for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'Z',modifiers:['control']});
 await links(stored,visible);
 await memberAction('改接终点');
 await waitFor('进入改接模式',()=>view(()=>!!document.querySelector('.workspace-world[data-reconnecting=to]')));
 mouse('mouseMove',await center(card(3)));await pause(180);
 await click(await center(card(3)+' .ws-link-port[data-side=left]'));
 const changed=[...all,[2,3,'right','left']];
 await links(changed,[...visible.slice(0,-1),[4,1,1],[4,3,1]]);
 await shot('wire-folder-reconnected');
 await key('Z');await links(stored,visible);
 record('按编号编辑一条合并线',{shortcutRestored:true,reconnected:true,source:2,to:3,undoRestored:true});
 await key('Z');await links(all);
 record('撤销成员连线后保留容器连线',{visible:visible.length,saved:stored.length,merged:2,afterUndo:all.length});
 phase('分别断开和恢复容器两端的连线');
 await cut(card(1),'left');await links(expected);await undoCut();await links(all);
 await cut(groupSelector,'right');await links(expected);await undoCut();await links(all);
 record('轻点断开与长按拉线',{tapImmediately:true,undoButton:true,ctrlZ:true,holdKeepsOriginal:true,
  dragAddsOne:true,sharedAnchor:2,otherSideRetained:true,folder:true});
 record('容器侧边连接图片',{ports:await ports(),saved:all.length});
 phase('从原工作区拆出，同项目重读连线和连接点');
 await moduleRuntime.action({module:'workspace',action:'detach'});
 const detached=await waitFor('独立工作区可用',()=>{
  const state=moduleRuntime.state().modules.workspace;
  return state?.detached&&state.visible&&!state.starting&&extensions.contents('workspace');
 },18000);
 assert.notEqual(home.id,detached.id);
 await assert.rejects(()=>canvas('open',{projectId}),/程序窗口已切换/);
 home=detached;home.focus();
 await waitFor('独立工作区打开原项目',()=>view(id=>document.querySelector('#workspace-module-view')?.dataset.projectId===id,projectId),14000);
 await links(all);assert.deepEqual(await ports(),['left','right']);
 const endpoints=await view(()=>[...document.querySelectorAll('.workspace-world .ws-card[data-placement]')].map(n=>
   [...n.querySelectorAll('.ws-link-port')].map(p=>p.dataset.side)));
 assert.deepEqual(endpoints,sockets);
 await shot('wire-detached');
 record('独立窗还原同一项目全部连接',{previousOwnerBlocked:true,sameProject:true,ports:await ports(),links:all.length});
 await moduleRuntime.action({module:'workspace',action:'close'});
 phase('完成');
};
