'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {BrowserWindow}=require('electron');
const http=require('node:http');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {captureWindow}=require('../window-contrast.cjs');

// Values come from the rendered controls, including the native browser's separate icon view.
function geometry(isBrowser){
 const root=document.querySelector(isBrowser?'.browser-navigation':'.program-menu');
 if(!root)return;
 const rect=root.getBoundingClientRect(),visible=n=>n.checkVisibility()&&!n.closest('[inert]');
 const buttons=[...root.querySelectorAll('button')].filter(visible);
 const controls=buttons.map(n=>{
  const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
  const label=n.getAttribute('aria-label')||n.title||n.textContent.trim()||n.dataset.tip;
  return {label,x,y,w:r.width,h:r.height,hit:n.contains(document.elementFromPoint(x,y)),disabled:n.disabled};
 });
 const sections=[...root.querySelectorAll('[data-program-section]')].map(n=>n.dataset.programSection);
 const images=[...root.querySelectorAll('img')].filter(visible);
 const clippedImages=images.filter(n=>!n.complete||!n.naturalWidth).map(n=>n.getAttribute('src'));
 const surface=isBrowser?getComputedStyle(document.querySelector('#chrome')):getComputedStyle(root,'::before');
 return {width:innerWidth,bar:{x:rect.x,y:rect.y,w:rect.width,h:rect.height},controls,sections,clippedImages,
  surface:surface.backgroundColor,blur:surface.backdropFilter,overflow:document.documentElement.scrollWidth>innerWidth+1};
}
function collectMotion(isBrowser){
 const node=document.querySelector(isBrowser?'.browser-bar-track':'.program-menu-panel');
 const started=performance.now(),samples=[];
 const measure=()=>samples.push(isBrowser?node.getBoundingClientRect().height:getComputedStyle(node).clipPath);
 measure();let observing=true;
 const tick=()=>{if(observing&&performance.now()-started<1400){measure();requestAnimationFrame(tick);}};
 requestAnimationFrame(tick);
 window.finishBarSample=()=>{observing=false;measure();return new Set(samples).size;};
}
async function toggle(wc,trigger,native,expanded){
 await evaluate(wc,collectMotion,native);await openProgramIcon(trigger,expanded);
 await waitFor(expanded?'顶栏展开完成':'顶栏收起完成',()=>evaluate(wc,({native,expanded})=>{
  const node=document.querySelector(native?'.browser-bar-track':'.program-menu-panel');
  if(node.getAnimations().some(a=>a.playState==='running'))return false;
  if(native)return expanded?node.getBoundingClientRect().height>=59:node.getBoundingClientRect().height<1;
  const style=getComputedStyle(node);
  return expanded?style.visibility==='visible'&&!node.inert&&style.clipPath==='inset(0px)':
   style.visibility==='hidden'&&node.inert;
 },{native,expanded}));
 return evaluate(wc,()=>window.finishBarSample());
}
async function reducedMotion(wc,trigger,native){
 const clients=[...new Set([wc,trigger])].map(c=>c.debugger);
 const owned=clients.filter(c=>!c.isAttached());
 try{
  for(const c of owned)c.attach('1.3');
  for(const c of clients)await c.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const duration=await evaluate(wc,b=>getComputedStyle(document.querySelector(b?'.browser-bar-track':'.program-menu-panel')).transitionDuration,native);
  const close=await toggle(wc,trigger,native,false),open=await toggle(wc,trigger,native,true);
  return {duration,close,open};
 }finally{
  for(const c of clients)if(c.isAttached())await c.sendCommand('Emulation.setEmulatedMedia',{features:[]});
  for(const c of owned)if(c.isAttached())c.detach();
 }
}
module.exports=async function({home,extensions,browser,folder,report,save,config,core}){
 if(process.env.AIEYRA_AIDEBUG_NAVI==='workbench'){
  return require('./navi-workbench.cjs')({home,browser,core,report,config,save,folder,captureWindow,extensions,inventory:require('../ui-probe/surfaces.cjs').inventory});
 }
 if(process.env.AIEYRA_AIDEBUG_NAVI==='plugins'){
  return require('./navi-plugins.cjs')({home,browser,core,report,config,save,folder});
 }
 if(process.env.AIEYRA_AIDEBUG_NAVI==='portrait'){
  const {inventory}=require('../ui-probe/surfaces.cjs');
  return require('../../../../中枢/AIDEBUG/browser-portrait.cjs')({home,extensions,browser,folder,report,save,config,core,captureWindow,inventory});
 }
 const {openApp,openSection,openProgramIcon,pointClick}=require('../program-navigation.cjs');
 const win=BrowserWindow.getAllWindows().find(w=>w.webContents===home||w.contentView.children.some(v=>v.webContents===home));
 const capture=async(wc,name)=>fs.writeFileSync(path.join(folder,name+'.png'),(await wc.capturePage(undefined,{stayAwake:true})).toPNG());
 const contents=async id=>{await waitFor(id+' 文档',()=>extensions.contents(id));await extensions.ready(id);return extensions.contents(id);};
 const failures=report.failures;
 function check(ok,page,width,issue){if(!ok)failures.push({page,width,issue});}
 win.show();win.focus();win.setMinimumSize(420,450);
 const site=http.createServer((_req,res)=>res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><html lang="zh"><meta charset="utf-8"><title>项目工作记录</title><style>body{max-width:640px;margin:50px auto;padding:0 24px;font:16px/1.65 system-ui;color:#263038;background:#f6f5f1}h1{font-size:26px}li{padding:8px 0}</style><main><h1>项目工作记录</h1><ul><li>确认程序导航</li><li>复查项目画布</li></ul></main></html>'));
 await new Promise((resolve,reject)=>{site.once('error',reject);site.listen(0,'127.0.0.1',resolve);});
 const url='http://127.0.0.1:'+site.address().port+'/review';
 let restore;
 try{for(const width of [1180,460]){
  if(width===460){
   const settings=await contents('settings');
   const write=css=>evaluate(settings,async css=>{
    const api=window.aieyra,current=await api.appearance({action:'os_appearance_read'});
    const next=await api.appearance({action:'os_appearance_update',expected_version:current.version,patch:{theme_css:css}});
    if(!next.ok)throw Error(next.error);return current.settings.theme_css||'';
   },css);
   const previous=await write(':root{--ui-glass:rgba(26,30,39,.94);--glass-filter:blur(9px)}');
   restore=()=>write(previous);
   await waitFor('外观设置应用到 OS',()=>evaluate(home,()=>getComputedStyle(document.getElementById('status-anchor')).backdropFilter==='blur(9px)'));
  }
  win.setSize(width,750);
  await waitFor('窗口宽度改变',()=>Math.abs(win.getSize()[0]-width)<2);
  for(const id of ['center','link','servers','coding','browser','settings']){
   report.phase=id+' '+width;save();
   if(id==='servers')await openSection(await contents('link'),id);
   else await openApp(home,id);
   if(id==='settings'){
    const wc=await contents(id);await pointClick(wc,'#appearance-tab');
    const state=await evaluate(wc,()=>({own:!!document.querySelector('.onboard-header .settings-tabs')?.checkVisibility(),
     shared:!!document.querySelector('.program-menu'),selected:document.querySelector('#appearance-tab').getAttribute('aria-selected')}));
    check(state.own&&!state.shared&&state.selected==='true',id,width,'原分类及外观页');
    report.actions.push({id,width,...state});await capture(wc,id+'-'+width);continue;
   }
   const native=id==='browser',target=native&&await waitFor('原生浏览器',()=>{const t=browser.captureTarget();return t?.surface&&t.icon&&t;});
   if(native){
    const group=browser.status().groups.find(g=>g.owner==='program/browser');
    if(target.contents.getURL()!==url){const result=await browser.execute('program/browser',{action:'open',group_id:group.id,url});assert.notEqual(result.ok,false,result.error);}
    await waitFor('真实网页绘制',()=>{const c=browser.captureTarget()?.contents;return c&&c.getURL()===url&&evaluate(c,()=>document.querySelector('main h1')?.innerText==='项目工作记录');});
    await waitFor('标签标题读回',()=>evaluate(target.surface,()=>document.getElementById('tabs').innerText.includes('项目工作记录')));
   }
   const wc=native?target.surface:await contents(id),trigger=native?target.icon:wc;
   await openProgramIcon(trigger,true);
   const grouped=['link','servers'].includes(id);
   const state=await waitFor('顶栏与实际窗口等宽、图标加载',async()=>{
    const s=await evaluate(wc,geometry,native);
    const windowWidth=win.getContentSize()[0];
    return s&&Math.abs(s.width*wc.getZoomFactor()-windowWidth)<3&&Math.abs(s.bar.h-60)<1&&(!grouped||s.sections.length===2)&&s.controls.length&&!s.clippedImages.length&&s;
   });
   const material=await evaluate(home,()=>{const s=getComputedStyle(document.querySelector('#status-anchor'));return {surface:s.backgroundColor,blur:s.backdropFilter};});
   check(state.surface===material.surface&&state.blur===material.blur,id,width,'顶栏材质与本人外观不一致');
   check(!state.overflow,id,width,'窗口水平溢出');
   check(state.controls.every(b=>b.label&&b.w>0&&b.h>0),id,width,'无名称或零尺寸的按钮');
   const first=state.controls.filter(b=>!b.disabled&&b.x>=0&&b.x<state.width);
   check(first.every(b=>Math.abs(b.y-state.bar.h/2-state.bar.y)<2),id,width,'按钮未对齐同一行');
   check(state.sections.join(',')===({center:'center',link:'link,servers',servers:'link,servers'}[id]||''),id,width,'分页归属');
   const tools=native?'.browser-navigation':'.program-menu-tools';
   const last=await evaluate(wc,s=>{
    const box=document.querySelector(s);if(!box)return false;
    if(s==='.browser-navigation'){
     const more=box.querySelector('#browser-menu'),r=more?.getBoundingClientRect();
     return !!r&&r.width>0&&r.right<=innerWidth&&more.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&box.scrollWidth<=box.clientWidth+1;
    }
    if(box.scrollWidth<=box.clientWidth+1)return true;
    const end=[...box.querySelectorAll('button')].filter(n=>n.checkVisibility()&&!n.disabled).at(-1);
    if(!end)return false;end.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    const r=end.getBoundingClientRect(),hit=end.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));box.scrollLeft=0;return hit;
   },tools);check(last,id,width,'窄窗末项命中');
   check(first.every(b=>b.hit),id,width,'可见按钮被遮挡');
   if(native)await captureWindow(win,path.join(folder,id+'-'+width+'.png'));else await capture(wc,id+'-'+width);
   const frames=await toggle(wc,trigger,native,false);
   const prefersReduced=await evaluate(wc,()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion'));
   const focused=await evaluate(trigger,()=>document.activeElement===document.querySelector('.program-icon-button'));
   check(focused,id,width,'收起焦点');
   if(native)await captureWindow(win,path.join(folder,id+'-folded-'+width+'.png'));
   const openingFrames=await toggle(wc,trigger,native,true);
   check(prefersReduced||frames>2,id,width,'收起动画缺少中间帧');
   check(prefersReduced||openingFrames>2,id,width,'展开动画缺少中间帧');
   const reduced=width===460?await reducedMotion(wc,trigger,native):null;
   if(reduced)check(reduced.duration.split(',').every(d=>parseFloat(d)===0)&&reduced.close<=2&&reduced.open<=2,id,width,'减少动态效果');
   report.actions.push({id,...state,viewport:state.width,width,frames,openingFrames,reduced,focused,last});save();
  }
 }}finally{site.closeAllConnections();site.close();if(restore)await restore();}
 assert.equal(failures.length,0,JSON.stringify(failures));
};
