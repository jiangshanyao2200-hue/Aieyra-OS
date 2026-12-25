'use strict';
const assert=require('node:assert/strict');
const {BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function measureResize(owner,page,nativeView,traceFile){
 const wide=1180,narrow=520,steps=72;
 owner.setContentSize(wide,740);
 await waitFor('wide viewport',()=>evaluate(page,w=>innerWidth===w,wide));
 await sleep(400);
 const dev=page.debugger;
 dev.attach();let nativeWrites=0,duplicateWrites=0;
 const original=nativeView?.setBounds;
 if(nativeView)nativeView.setBounds=function(bounds){
  nativeWrites++;
  const old=this.getBounds();
  if(Object.keys(bounds).every(k=>bounds[k]===old[k]))duplicateWrites++;
  return original.call(this,bounds);
 };
 try{
  await dev.sendCommand('Performance.enable');
  const trace=[];
  const onTrace=(_event,method,payload)=>{if(method==='Tracing.dataCollected')trace.push(...payload.value);};
  if(traceFile){
   dev.on('message',onTrace);
   await dev.sendCommand('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline.stack,disabled-by-default-devtools.timeline.invalidationTracking,blink.user_timing',transferMode:'ReportEvents'});
  }
  const metrics=async()=>Object.fromEntries((await dev.sendCommand('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const before=await metrics();
  await evaluate(page,()=>new Promise(resolve=>requestAnimationFrame(start=>{
   const frames=[];let previous=start,id,resizeEvents=0,minWidth=innerWidth;
   const pixelRatios=new Set([devicePixelRatio]);
   const resize=()=>{resizeEvents++;minWidth=Math.min(minWidth,innerWidth);pixelRatios.add(devicePixelRatio);};
   addEventListener('resize',resize);
   function frame(now){frames.push(now-previous);previous=now;id=requestAnimationFrame(frame);}
   id=requestAnimationFrame(frame);
   window.finishResizeSample=()=>{
    cancelAnimationFrame(id);removeEventListener('resize',resize);delete window.finishResizeSample;
    return {frames,resizeEvents,minWidth,viewport:[innerWidth,innerHeight],pixelRatios:[...pixelRatios]};
   };
   resolve();
  })));
  for(let i=1;i<=steps;i++){
   const t=1-Math.abs(1-2*i/steps);
   owner.setContentSize(Math.round(wide-(wide-narrow)*t),Math.round(740-120*t));
   await sleep(16);
  }
  // Include presentation of the last native resize, without adding polling frames to the sample.
  const sample=await evaluate(page,w=>new Promise(resolve=>{
   function finish(){if(innerWidth===w)resolve(window.finishResizeSample());else requestAnimationFrame(finish);}
   requestAnimationFrame(finish);
  }),wide);
  const after=await metrics(),frames=sample.frames.sort((a,b)=>a-b);
  if(traceFile){
   await new Promise((resolve,reject)=>{
    const finish=(_event,method)=>{if(method==='Tracing.tracingComplete'){dev.off('message',finish);resolve();}};
    dev.on('message',finish);void dev.sendCommand('Tracing.end').catch(reject);
   });
   dev.off('message',onTrace);fs.writeFileSync(traceFile,JSON.stringify({traceEvents:trace}));
  }
  // Small hosts can fit the UI at 80% zoom. Check CSS viewport travel in
  // that coordinate system and allow one coalesced resize near the turnaround.
  assert(frames.length>0&&sample.resizeEvents>0&&sample.minWidth<=narrow/.8+60,'resize trajectory not presented: '+JSON.stringify([sample.resizeEvents,sample.minWidth]));
  const ms=n=>Math.round(n*10)/10;
  return {steps,viewport:sample.viewport,minWidth:sample.minWidth,pixelRatios:sample.pixelRatios,resizeEvents:sample.resizeEvents,frames:frames.length,
   p50Ms:ms(frames[Math.ceil(frames.length*.5)-1]),p95Ms:ms(frames[Math.ceil(frames.length*.95)-1]),
   maxMs:ms(frames.at(-1)),over50Ms:frames.filter(n=>n>50).length,
   layouts:after.LayoutCount-before.LayoutCount,layoutMs:ms(1000*(after.LayoutDuration-before.LayoutDuration)),
   styleMs:ms(1000*(after.RecalcStyleDuration-before.RecalcStyleDuration)),nativeWrites,duplicateWrites};
 }finally{
  if(nativeView)nativeView.setBounds=original;
  dev.detach();
 }
}

module.exports=async function({home,extensions,moduleRuntime,folder,report,save}){
 const owner=BrowserWindow.fromWebContents(home)||BrowserWindow.getAllWindows().find(w=>w.contentView.children.some(c=>c.webContents===home));
 owner.setMinimumSize(440,480);
 await waitFor('home initialized',()=>evaluate(home,()=>document.body.dataset.land==='ring'&&document.querySelector('#dock-sessions')?.checkVisibility()));
 const record=async(name,window,page,view)=>{
  report.phase=name;save();
  const traceFile=process.env.AIEYRA_RESIZE_TRACE==='1'&&path.join(folder,name+'-trace.json');
  report.actions.push({control:name,result:await measureResize(window,page,view,traceFile)});save();
 };
 await record('home',owner,home,owner.contentView.children.find(c=>c.webContents===home));
 await evaluate(home,()=>document.getElementById('api-bubble').click());await extensions.ready('settings');
 const pane=extensions.contents('settings'),shell=extensions.window('settings');
 await waitFor('settings presented',async()=>extensions.window('settings').isVisible()&&
  await evaluate(home,()=>document.body.dataset.view==='settings-view')&&
  await evaluate(pane,()=>document.body.dataset.visible==='true'&&document.getElementById('status-anchor').dataset.ready==='true'));
 await evaluate(pane,()=>document.getElementById('appearance-tab').click());
 await waitFor('appearance controls',()=>evaluate(pane,()=>document.querySelector('#look-fields input[type=range]')?.checkVisibility()));
 await record('settings attached',owner,pane,shell.view);
 // A resting narrow window still fits the saved scale, including its native
 // page. Manual zoom must propagate to that page without another resize.
 owner.setContentSize(520,620);
 await waitFor('narrow scale applied to settings and owner',()=>Math.abs(pane.getZoomFactor()-.8)<.001&&Math.abs(owner.webContents.getZoomFactor()-.8)<.001);
 owner.setContentSize(1180,740);
 await waitFor('wide scale restored',()=>Math.abs(pane.getZoomFactor()-1)<.001);
 pane.focus();
 for(const [key,scale] of [['=',1.05],['0',1]]){
  for(const type of ['keyDown','keyUp'])pane.sendInputEvent({type,keyCode:key,modifiers:['control']});
  await waitFor('manual scale '+scale,()=>[pane,owner.webContents].every(wc=>Math.abs(wc.getZoomFactor()-scale)<.001));
 }
 report.zoomCheck={narrow:.8,restored:1,manual:1.05,reset:1};save();
 await moduleRuntime.action({module:'settings',action:'detach'});
 shell.host.setMinimumSize(440,480);
 await record('settings detached',shell.host,pane,shell.view);
 await moduleRuntime.action({module:'settings',action:'dock'});
 await evaluate(home,()=>document.getElementById('dock-link').click());
 const link=await waitFor('Link workstation created',()=>extensions.contents('link'));
 await extensions.ready('link');
 await waitFor('Link workstation presented',async()=>extensions.window('link').isVisible()&&await evaluate(link,()=>document.getElementById('canvas')?.checkVisibility()));
 await record('Link attached',owner,link,extensions.window('link').view);
};
