'use strict';
// AIDEBUG only. Drive the real OS program shell, never the user's foreground desktop.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {webContents,BrowserWindow}=require('electron');
const {evaluate,waitFor}=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function measure(){
 const data=document.body.dataset;
 const mini=document.querySelector('.chat-layer-mini'),face=mini?.querySelector('.chat-layer-avatar .role-ring');
 const row=[...document.querySelectorAll('.chat-entry.eyra:not(.brief) .role-ring,.program-empty-identity:not([hidden]) > .role-ring')].findLast(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true}));
 const target=face?.checkVisibility({opacityProperty:true,visibilityProperty:true})?face:row;
 const r=target?.getBoundingClientRect(),x=r?.x+r?.width/2,y=r?.y+r?.height/2;
 const hit=r&&document.elementFromPoint(x,y);
 return {at:performance.timeOrigin+performance.now(),program:data.programPage,mode:data.chatTransition,expanded:data.chatExpanded==='true',
  visible:data.portalPresented==='true',ready:data.frameReady==='true',revision:Number(data.frameRevision),origin:target===face?'mini':'row',
  width:innerWidth,height:innerHeight,opacity:Number(getComputedStyle(document.body).opacity),hit:!!hit?.closest('.chat-layer-avatar,.role-ring'),
  center:r&&[x,y],name:mini?.querySelector('.chat-layer-avatar')?.getAttribute('aria-label')};
}
module.exports=async function({home,extensions,browser,folder,report,save,config,captureWindow,inventory}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const surfaces=()=>inventory(home,extensions);
 const win=BrowserWindow.fromId(surfaces().find(s=>s.id===home.id).window);
 const stage=phase=>{report.phase=phase;save();};
 const snap=async label=>captureWindow(win,path.join(folder,label+'.png'));
 const key=id=>evaluate(home,id=>{const button=document.getElementById(id);if(!button?.checkVisibility())throw Error(id+' unavailable');button.click();},id);
 const sample=async wc=>{
  const frame=await evaluate(wc,measure);
  const s=surfaces().find(s=>s.id===wc.id);
  const origin=win.getContentBounds();
  const x=s.bounds.x-origin.x,y=s.bounds.y-origin.y;
  const pos=frame.center?.map((v,i)=>Math.round((v*s.zoom+(i?y:x))*10)/10);
  return {...frame,pos,visible:s.visible&&frame.visible,bounds:[x,y,s.bounds.width,s.bounds.height],zoom:s.zoom};
 };
 const overlay=program=>waitFor('program layer '+program,async()=>{
  for(const surface of surfaces().filter(s=>s.page==='folded-overlay'&&s.visible)){
   const wc=webContents.fromId(surface.id);
   if((await evaluate(wc,measure)).program===program)return wc;
  }
 },9000);
 const settled=(wc,open)=>waitFor('portrait '+open,async()=>{
  const f=await sample(wc);return f.ready&&f.visible&&f.mode==='idle'&&f.expanded===open&&f.pos&&f;
 },5000);
 const site=http.createServer((_req,res)=>res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><title>Navi · 本地测试</title><style>body{margin:72px;font:20px system-ui;background:#f3f6fa}</style><h1>浏览器工作区</h1><input value="保留草稿"><p>本地测试页面</p>'));
 await new Promise((ok,fail)=>{site.on('error',fail);site.listen(0,'127.0.0.1',ok);});
 try{
  const storage=require('../../核心/OS/Client/Desktop/src/paths.cjs').privatePath(config,'browser');
  fs.mkdirSync(storage,{recursive:true});
  const homepage='http://127.0.0.1:'+site.address().port+'/';
  fs.writeFileSync(path.join(storage,'preferences.json'),JSON.stringify({version:1,homepage,search_engine:'auto',new_tab:'homepage'}),{flag:'wx'});
  win.show();win.focus();
  stage('Sera · 打开同一套程序壳');
  await key('api-bubble');
  await waitFor('Sera settings',()=>extensions.contents('settings'),9000);
  await extensions.ready('settings');
  const sera=await overlay('settings');
  report.sera=await settled(sera,false);save();
  assert.match(report.sera.name,/Sera/i);
  await snap('sera-shell');
  stage('Navi · 首帧');
  await key('browser-bubble');
  const target=await waitFor('browser mounted',()=>{const t=browser.captureTarget();return t?.contents?.getURL()===homepage&&t.icon&&t.surface&&t;},9000);
  const {surface,icon}=target;
  const bar=()=>evaluate(surface,()=>({h:document.getElementById('chrome').offsetHeight,inert:document.querySelector('nav').inert}));
  await waitFor('browser tab title',()=>evaluate(surface,()=>!!document.querySelector('[role=tab]')),4000);
  assert.deepEqual(await bar(),{h:0,inert:true});
  const wc=await overlay('browser');
  const first=await settled(wc,false);
  await snap('navi-first');
  stage('导航图标 · 50 次快速反向');
  const cycle=async (toggle,n)=>{
   let stop=false;
   const frames=[];
   const sampler=(async()=>{
    while(!stop&&frames.length<1800){
     await evaluate(wc,()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true))));
     frames.push(await sample(wc));
    }
   })();
   try{
    for(let i=0;i<n;i++){await toggle();await delay([40,71,105,160][i%4]);}
    await delay(700);
   }finally{stop=true;await sampler;}
   report.actions.push({phase:report.phase,frames});save();
   return frames;
  };
  const nav=await cycle(()=>evaluate(icon,()=>document.querySelector('.program-icon-button').click()),50);
  assert.deepEqual(await bar(),{h:0,inert:true});
  assert.ok(nav.length>10);
  const distance=(a,b)=>Math.hypot(a.pos[0]-b.pos[0],a.pos[1]-b.pos[1]);
  assert.ok(nav.every(f=>f.pos&&distance(f,first)<=1&&f.program==='browser'),'toolbar moved the portrait');
  stage('将头像拖离默认位置');
  const point={x:Math.round(first.center[0]),y:Math.round(first.center[1])};
  const dev=wc.debugger,owned=!dev.isAttached(),end={x:point.x+64,y:point.y-55};
  if(owned)dev.attach('1.3');
  try{
   await dev.sendCommand('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});
   await dev.sendCommand('Input.dispatchMouseEvent',{type:'mouseMoved',...end,button:'left',buttons:1});
   await dev.sendCommand('Input.dispatchMouseEvent',{type:'mouseReleased',...end,button:'left',buttons:0,clickCount:1});
  }finally{if(owned)dev.detach();}
  const moved=await waitFor('portrait dragged',async()=>{const f=await sample(wc);return !f.expanded&&f.pos&&distance(f,first)>20&&f;},4000);
  report.dragged={from:first.pos,to:moved.pos};save();
  await delay(350);
  stage('聊天入口 · 50 次快速反向');
  const frames=await cycle(()=>key('browser-bubble'),50);
  const final=await settled(wc,false);
  // Reading native bounds and the renderer are independent round trips.
  // Report mismatches separately. Never assign a stale DOM centre to a new crop.
  const shown=frames.filter(f=>f.visible&&f.ready&&f.opacity>0&&f.pos);
  const aligned=shown.filter(f=>Math.abs(f.width-f.bounds[2]/f.zoom)<=1.5&&Math.abs(f.height-f.bounds[3]/f.zoom)<=1.5);
  const settledCompact=aligned.filter(f=>!f.expanded&&f.mode==='idle');
  const jumps=aligned.slice(1).map((f,i)=>distance(f,aligned[i]));
  report.motion={sampled:frames.length,visible:shown.length,unmatched:shown.length-aligned.length,largest:Math.max(0,...jumps)};
  report.actions.push({first,moved,final,frames:frames.length});save();
  await snap('navi-reversed');
  assert.ok(distance(moved,final)<=1,'top button overwrote the dragged portrait position');
  assert.ok(aligned.length>10&&settledCompact.every(f=>distance(f,moved)<=1),'settled outside the saved anchor');
  assert.ok(aligned.every(f=>f.center[0]>=0&&f.center[0]<f.width&&f.center[1]>=0&&f.center[1]<f.height),'portrait outside native input area');
  assert.ok(final.hit&&frames.every(f=>f.program==='browser'),'wrong program or lost portrait hit area');
  assert.equal(await evaluate(target.contents,()=>document.querySelector('input').value),'保留草稿');
  stage('同一标签拆窗 · 50 次快速反向 · 带着展开状态回嵌');
  await browser.placeModule('program/browser',true);
  const attached=async detached=>waitFor(detached?'detached browser':'embedded browser',()=>{
   const t=browser.captureTarget();
   return t?.detached===detached&&t.surface===surface&&t.contents===target.contents&&t;
  },6000);
  const portal=await attached(true);
  assert.notEqual(portal.owner.id,win.id);
  // The native views move before the new host finishes loading. Begin the
  // reversal sequence only when the new window and its real icon are ready.
  await waitFor('detached browser ready',async()=>portal.owner.isVisible()&&!portal.owner.webContents.isLoadingMainFrame()&&
   await evaluate(portal.owner.webContents,()=>location.href!=='about:blank'&&document.readyState==='complete')&&
   await evaluate(portal.icon,()=>document.querySelector('.program-icon-button')?.checkVisibility()),8000);
  const toggle=()=>evaluate(portal.icon,()=>{
   const button=document.querySelector('.program-icon-button');
   if(!button?.checkVisibility())throw Error('missing detached browser icon');
   button.click();
  });
  const stable=async open=>{
   let shape;
   return waitFor('bar '+open,async()=>{
    shape=await bar();return shape.inert!==open&&shape.h===(open?44:0)&&shape;
   },5000).catch(e=>{throw Error(e.message+' '+JSON.stringify(shape));});
  };
  const start=await stable(false);
  for(let i=0;i<50;i++){
   await toggle();
   await delay([40,71,105,160][i%4]);
   const expected=i%2===0;
   if((await bar()).inert===expected)
    await waitFor('detached request '+(i+1),async()=>(await bar()).inert!==expected,1500);
  }
  const reversed=await stable(false);
  await toggle();
  const expanded=await stable(true);
  await captureWindow(portal.owner,path.join(folder,'navi-detached.png'));
  await browser.placeModule('program/browser',false);
  const back=await attached(false);
  assert.equal(back.owner.id,win.id);
  const embedded=await stable(true);
  await evaluate(back.icon,()=>document.querySelector('.program-icon-button').click());
  await stable(false);
  assert.equal(await evaluate(back.contents,()=>document.querySelector('input').value),'保留草稿');
  report.portal={start,reversed,expanded,embedded,preserved:true};save();
  stage('完成');
 }finally{site.closeAllConnections();site.close();}
};
