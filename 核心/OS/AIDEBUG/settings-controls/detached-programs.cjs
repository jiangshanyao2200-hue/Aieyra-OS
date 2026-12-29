'use strict';
// AI-CHAIN: topbar.order -> desktop.extensions | 两个画布使用真实顶栏、独立窗口和回收入口 | topbar, studio | topbar.detach, studio.persist
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {setTimeout:pause}=require('node:timers/promises');
const {evaluate,waitFor}=require('../desktop-wire.cjs');

module.exports=async function({home,extensions,moduleRuntime,folder,report,save}){
 const phase=label=>{report.phase=label;save();};
 const note=(control,result)=>{report.actions.push({control,result});save();};
 const point=async(wc,selector)=>{
  const r=await waitFor('可点击 '+selector,()=>evaluate(wc,selector=>{
   const e=document.querySelector(selector);
   if(!e?.checkVisibility()||e.disabled||e.closest('[inert]'))return;
   const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
   if(e.contains(document.elementFromPoint(x,y)))return {x,y};
  },selector),10000);
  const zoom=wc.getZoomFactor();return {x:Math.round(r.x*zoom),y:Math.round(r.y*zoom)};
 };
 async function click(wc,selector){
  const at=await point(wc,selector);wc.focus();
  wc.sendInputEvent({type:'mouseMove',...at});
  for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,...at,button:'left',clickCount:1});
 }
 const project=(wc,id)=>waitFor(id+' 载入项目',()=>evaluate(wc,id=>{
  const view=document.getElementById(id+'-module-view');
  return view?.checkVisibility()&&view.dataset.projectId;
 },id),12000);
 const snapshot=async(wc,label)=>{
  const shot=await wc.capturePage(undefined,{stayAwake:true});
  assert(!shot.isEmpty());const file=label+'.png';
  fs.writeFileSync(path.join(folder,file),shot.toPNG());report.panels.push({page:label,shot:file});save();
 };
 async function drag(id,expected){
  const selector='#dock-'+id;
  phase('长按拖出 '+id);
  home.focus();await pause(450);
  home.sendInputEvent({type:'mouseMove',...await point(home,selector)});
  await pause(200);
  const from=await point(home,selector),to={x:from.x,y:from.y+145};
  home.sendInputEvent({type:'mouseMove',...from});await pause(60);
  await evaluate(home,()=>{
   window.__detachNotices=[];
   window.__stopDetachNotices=window.aieyra.onNotice(item=>{
    if(item?.windowId&&window.__detachNotices.length<6)window.__detachNotices.push({id:item.windowId,error:String(item.text).slice(0,200)});
   });
   window.__dockInput=[];
   window.__dockWatch=new AbortController();
   for(const name of ['pointerdown','pointermove','gotpointercapture','lostpointercapture','pointercancel','blur']){
    window.addEventListener(name,e=>{if(window.__dockInput.length<16)window.__dockInput.push([name,e.target?.id,e.clientX,e.clientY,e.buttons]);},{signal:window.__dockWatch.signal,capture:true});
   }
  });
  home.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...from});
  try{
   await waitFor(id+' 长按就绪',()=>evaluate(home,s=>document.querySelector(s)?.getAttribute('aria-grabbed')==='true',selector),3500);
   home.sendInputEvent({type:'mouseMove',button:'left',clickCount:1,modifiers:['leftButtonDown'],...to});
   await waitFor(id+' 拖出预览',()=>evaluate(home,s=>document.querySelector(s)?.classList.contains('module-drag-out'),selector),3500);
  }catch(error){
   error.message+=' '+JSON.stringify(await evaluate(home,()=>({events:window.__dockInput,focus:document.hasFocus()})));
   throw error;
  }finally{
   home.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...to});
   await evaluate(home,()=>{window.__dockWatch.abort();delete window.__dockWatch;delete window.__dockInput;});
  }
  const wc=await waitFor(id+' 独立窗口',()=>{
   const state=moduleRuntime.state().modules[id];
   return state?.detached&&state.visible&&!state.starting&&extensions.contents(id);
  },18000);
  assert.equal(await project(wc,id),expected);
  assert(await evaluate(home,s=>document.querySelector(s).hidden,selector));
  assert.equal(await evaluate(wc,()=>!!document.querySelector('#screen,#os-home,#desktop-dock')),false);
  const host=extensions.window(id).host;
  let titlebar;
  try{
   titlebar=await waitFor(id+' 独立窗标题栏',()=>evaluate(host.webContents,id=>{
    const mark=document.querySelector('.module-mark');
    if(document.body.dataset.module!==id||mark?.disabled||typeof mark?.onclick!=='function'||!mark.checkVisibility())return;
    const r=mark.getBoundingClientRect(),title=document.querySelector('#module-title')?.textContent;
    if(title&&mark.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return {title,enabled:true,hit:true};
   },id),10000);
   const changed=await evaluate(home,id=>window.__detachNotices.some(item=>item.id===id&&item.error.includes('编程项目已切换')),host.id);
   assert.equal(changed,false,'首次绑定项目不应报告切换');
  }catch(error){
   const bar=await evaluate(host.webContents,()=>{
    const mark=document.querySelector('.module-mark');
    return {module:document.body.dataset.module,ready:document.readyState,title:document.querySelector('#module-title')?.textContent,
     present:!!mark,disabled:mark?.disabled,click:typeof mark?.onclick,visible:!!mark?.checkVisibility()};
   });
   const notices=await evaluate(home,id=>window.__detachNotices.filter(item=>item.id===id),host.id);
   error.message+=' '+JSON.stringify({bar,notices});throw error;
  }finally{
   await evaluate(home,()=>{window.__stopDetachNotices();delete window.__stopDetachNotices;delete window.__detachNotices;});
  }
  await moduleRuntime.action({module:id,action:'open'});
  assert.equal(extensions.contents(id),wc);
  note(id,{sameProject:true,webContents:wc.id,host:host.id,singleWindow:true,titlebar});
  await pause(300);await snapshot(wc,id);await snapshot(host.webContents,id+'-bar');
  return wc;
 }
 async function restore(id){
  phase('回收 '+id);
  const shell=extensions.window(id).host;
  await click(shell.webContents,'#module-dock');
  await waitFor(id+' 放回顶栏',async()=>!moduleRuntime.state().modules[id].detached&&
   await evaluate(home,id=>document.getElementById('dock-'+id)?.checkVisibility(),id),18000);
  assert(shell.isDestroyed());
  await click(home,'#dock-'+id);
  assert.equal(await project(home,id),original);
  note('回收 '+id,{sameProject:true,inline:true});
 }
 async function iris(wc){
  await waitFor('Iris 就绪',()=>evaluate(wc,()=>!!document.querySelector('.ws-artist')),10000);
  if(!await evaluate(wc,()=>document.querySelector('.ws-artist-text')?.checkVisibility()))await click(wc,'.ws-artist');
  await waitFor('Iris 编辑区',()=>evaluate(wc,()=>document.querySelector('.ws-artist-text')?.checkVisibility()),8000);
  await waitFor('Iris 展开动画结束',()=>evaluate(wc,()=>{
   const portrait=document.querySelector('.ws-artist[data-phase=expanded]');
   return portrait&&!portrait.getAnimations().some(a=>a.pending||a.playState==='running');
  }),4000);
  if(await evaluate(wc,()=>!!document.querySelector('.ws-tools-toggle[aria-expanded=false]')))await click(wc,'.ws-tools-toggle');
  await waitFor('Iris 工具行展开',()=>evaluate(wc,()=>document.querySelector('.agent-sidebar-tray[data-open=true]')?.getBoundingClientRect().height>30),3000);
  const frame=await evaluate(wc,()=>{
   const dock=document.querySelector('.agent-sidebar');
   const area=document.querySelector('.workspace-viewport').getBoundingClientRect();
   const rect=dock.getBoundingClientRect(),fold=dock.querySelector('.ws-fold').getBoundingClientRect();
   const editor=dock.querySelector('.ws-write').getBoundingClientRect();
   return {width:rect.width,height:rect.height,edge:rect.right-fold.right,top:fold.top-editor.bottom,
    diff:Math.max(...['top','bottom','left'].map(edge=>Math.abs(rect[edge]-area[edge])))};
  });
  assert(frame.width>0&&frame.height>0&&frame.diff<=1&&frame.edge>=0&&frame.top>=-1,JSON.stringify(frame));
  await point(wc,'.ws-artist-text');await point(wc,'.ws-fold');
  note('Iris 侧栏对话',{window:wc===home?'home':'detached',...frame});
 }
 async function draft(wc,text){
  await iris(wc);
  return evaluate(wc,text=>{
   const input=document.querySelector('.ws-artist-text');
   if(text){input.focus();input.value=text;input.dispatchEvent(new InputEvent('input',{bubbles:true}));}
   return input.value;
  },text);
 }
 phase('打开顶栏 Code');
 await click(home,'#dock-code');
 const original=await project(home,'code');
 const code=await drag('code',original);
 phase('打开顶栏 Workspace 并编辑 Iris 草稿');
 await click(home,'#dock-workspace');assert.equal(await project(home,'workspace'),original);
 await draft(home,'Iris · 画布草稿 01');
 const workspace=await drag('workspace',original);
 assert.notEqual(code.id,workspace.id);
 assert.equal(await draft(workspace),'Iris · 画布草稿 01');
 await draft(workspace,'Iris · 画布草稿 02');
 await snapshot(workspace,'workspace-draft');
 await restore('workspace');
 assert.equal(await draft(home),'Iris · 画布草稿 02');
 note('Iris 草稿双向交接',{saved:true});
 await restore('code');
 phase('重开独立窗口并关闭');
 for(const id of ['workspace','code']){
  await moduleRuntime.action({module:id,action:'detach'});
  const wc=extensions.contents(id);
  assert.equal(wc,id==='code'?code:workspace);assert.equal(await project(wc,id),original);
  if(id==='workspace')assert.equal(await draft(wc),'Iris · 画布草稿 02');
  await moduleRuntime.action({module:id,action:'close'});
  await waitFor(id+' 恢复入口',()=>evaluate(home,id=>document.getElementById('dock-'+id)?.checkVisibility(),id));
  note('重开 '+id,{reused:true,closed:true});
 }
 phase('完成');
};
