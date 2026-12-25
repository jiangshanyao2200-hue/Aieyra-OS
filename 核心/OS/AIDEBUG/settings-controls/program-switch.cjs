'use strict';
const assert=require('node:assert/strict');
const {app}=require('electron');
const {bounded,evaluate,waitFor}=require('../desktop-wire.cjs');
const {pointClick}=require('../program-navigation.cjs');

// Record the first native document independently of the main renderer's
// navigation event. The two renderers share epoch timestamps, not a time origin.
function observeNativePages(extensions){
 const stages=new Map(),stop=new Set();
 const created=(_event,contents)=>{
  const start=event=>{
   if(!event.isMainFrame||event.isInPlace)return;
   const key=/\/(coding|center)\/ui\/\1\.html$/.exec(event.url)?.[1];
   if(!key||extensions.contents(key)!==contents||stages.has(key))return;
   const window=extensions.window(key),stage={startedAt:Date.now(),states:[]};stages.set(key,stage);
   const dom=()=>{stage.domAt=Date.now();};
   const shown=()=>{stage.shownAt=Date.now();};
   const loaded=()=>{stage.loadedAt=Date.now();};
   const failed=(_event,code,reason,_url,mainFrame)=>{if(mainFrame)stage.failure={code,reason};};
   const gone=(_event,value)=>{stage.states.push(value.reason);};
   contents.once('dom-ready',dom);
   contents.once('did-finish-load',loaded);
   contents.on('did-fail-load',failed);
   contents.on('render-process-gone',gone);
   window.on('show',shown);
   stop.add(()=>{
    contents.removeListener('dom-ready',dom);contents.removeListener('did-finish-load',loaded);
    contents.removeListener('did-fail-load',failed);contents.removeListener('render-process-gone',gone);
    window.removeListener('show',shown);
   });
  };
  contents.on('did-start-navigation',start);
  stop.add(()=>contents.removeListener('did-start-navigation',start));
 };
 app.on('web-contents-created',created);
 return {async sample(key,at,first){
  const stage=stages.get(key);
  assert(stage,'Missing native page instrumentation for '+key);
  const contents=extensions.contents(key);
  const frame=await bounded(key+' native frame',()=>evaluate(contents,()=>new Promise(resolve=>{
   const sample=()=>{
    const icon=document.querySelector('.program-icon-button'),r=icon?.getBoundingClientRect();
    const hit=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!hit||!icon.contains(hit)||document.body.dataset.visible!=='true'){requestAnimationFrame(sample);return;}
    const navigation=performance.getEntriesByType('navigation')[0];
    resolve({at:performance.timeOrigin+performance.now(),documentMs:navigation.domContentLoadedEventEnd,
     resources:performance.getEntriesByType('resource').length});
   };
   requestAnimationFrame(sample);
  })),5000);
  assert(extensions.window(key)?.view.getVisible(),'Missing native surface for '+key);
  const elapsed=time=>Number.isFinite(time)?Math.round((time-at)*10)/10:null;
  return {attachedMs:elapsed(stage.shownAt),nativeFrameMs:elapsed(frame.at),...(first?{
   loadStartedMs:elapsed(stage.startedAt),domReadyMs:elapsed(stage.domAt),
   loadFinishedMs:elapsed(stage.loadedAt),documentMs:frame.documentMs,resources:frame.resources
  }:{})};
 },diagnostics(){return Object.fromEntries(stages);},
 close(){app.removeListener('web-contents-created',created);for(const release of stop)release();}};
}

async function checkColdRetry(home,extensions){
 const key='coding',target='#dock-coding';
 await extensions.releasePage(key);
 const {DockableView}=require('../../Client/Desktop/host/dockable-view.cjs');
 const load=DockableView.prototype.loadURL;
 let fail;
 DockableView.prototype.loadURL=function(url){
  if(this.owner.webContents!==home||!url.endsWith('/coding/ui/coding.html'))return load.call(this,url);
  return new Promise((_,reject)=>{fail=reject;});
 };
 try{
  await pointClick(home,target);
  await waitFor('Coding cold load in flight',()=>fail);
  const abandoned=extensions.ready(key);
  await pointClick(home,'#dock-home');
  await waitFor('Home cancelled the pending Coding selection',()=>evaluate(home,()=>
   document.body.dataset.view==='home'&&!document.querySelector('#dock-coding').hasAttribute('aria-busy')));
  fail(Error('AIDEBUG: delayed Coding load failure'));
  await assert.rejects(abandoned,/delayed Coding load failure/);
  assert.equal(extensions.window(key).view.getVisible(),false);
  assert.equal(await evaluate(home,()=>document.body.dataset.view),'home');
  assert.equal(await evaluate(home,()=>document.body.innerText.includes('AIDEBUG: delayed Coding load failure')),false);
 }finally{DockableView.prototype.loadURL=load;fail?.(Error('AIDEBUG: controlled load ended'));}
 await pointClick(home,target);
 await waitFor('Coding actually visible after retry',()=>extensions.window(key)?.view.getVisible());
 const coding=extensions.contents(key);
 await waitFor('Coding operation can be hit after retry',()=>evaluate(coding,()=>{
  const icon=document.querySelector('.program-icon-button'),box=icon?.getBoundingClientRect();
  return box&&icon.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
 }));
 return {cancelled:true,lateFailureStayedHidden:true,retryHit:true,viewId:coding.id};
}

module.exports=async function({home,extensions,report,save}){
 home.setBackgroundThrottling(false);
 await waitFor('desktop dock ready',()=>evaluate(home,()=>document.body.dataset.land==='ring'&&document.getElementById('dock-coding')?.checkVisibility()));
 const tabs=await evaluate(home,()=>[...document.querySelectorAll('#desktop-dock button')].filter(el=>el.checkVisibility()).map(el=>({id:el.id,key:el.dataset.viewKey||({'dock-home':'home','dock-contacts':'contacts'})[el.id]})).filter(tab=>tab.key));
 for(const key of ['home','coding','browser','link','center','settings'])assert(tabs.some(tab=>tab.key===key),'Missing dock entry '+key);
 assert(!tabs.some(tab=>['contacts','servers','workspace'].includes(tab.key)),'Merged page still pinned separately');
 const route=[...tabs.filter(t=>t.key!=='home'),...tabs.filter(t=>t.key==='home')];
 const native=observeNativePages(extensions);
 try{
 for(let round=0;round<4;round++)for(const tab of route){
  await evaluate(home,async({id,key})=>{
   const {programForView}=await import(new URL('./program-agent-surface.mjs',location.href).href);
   const active=()=>{const page=document.body.dataset.view;return key==='home'?page==='home':programForView(page)===key;};
   const entry=document.getElementById(id);
   window.programSwitchSample=new Promise(resolve=>{
    let committed=null,frame=0,started=null,handlerMs=null,trusted=false,requests=0;
    const request=()=>{requests++;};
    const change=()=>{if(started!==null&&committed===null&&active())committed=performance.now()-started;};
    const clicked=event=>{
     started=event.timeStamp;trusted=event.isTrusted;
     queueMicrotask(()=>{handlerMs=performance.now()-started;});frame=requestAnimationFrame(presented);
    };
    const clean=()=>{
     document.removeEventListener('workspace-view-request',request);document.removeEventListener('workspace-view-change',change);
     entry.removeEventListener('click',clicked,true);cancelAnimationFrame(frame);clearTimeout(timer);
    };
    const timer=setTimeout(()=>{
     clean();resolve({error:'Timed out opening '+id,view:document.body.dataset.view,clicked:started!==null,trusted,requests,
      busy:entry.getAttribute('aria-busy'),entryState:entry.dataset.moduleState,notice:document.getElementById('system-alert-text')?.textContent||''});
    },15000);
    document.addEventListener('workspace-view-request',request);
    document.addEventListener('workspace-view-change',change);
    entry.addEventListener('click',clicked,{capture:true,once:true});
    function presented(){
     if(!active()){frame=requestAnimationFrame(presented);return;}
     change();
     frame=requestAnimationFrame(()=>{clean();resolve({at:performance.timeOrigin+started,trusted,handlerMs,viewMs:committed,frameMs:performance.now()-started});});
    }
   });
  },tab);
  await pointClick(home,'#'+tab.id);
  const sample=await evaluate(home,()=>window.programSwitchSample);
  if(sample.error){report.inputFailure=sample;throw Error(sample.error+' from '+sample.view);}
  assert(sample.trusted,'switch sample requires a real pointer event');
  const {at,...timing}=sample;
  const nativeTiming=['coding','center'].includes(tab.key)?await native.sample(tab.key,at,round===0):null;
  report.actions.push({round,key:tab.key,...timing,...(nativeTiming?{native:nativeTiming}:{})});save();
  await new Promise(resolve=>setTimeout(resolve,180));
 }
 report.coldRetry=await checkColdRetry(home,extensions);save();
 }catch(error){
  report.navigationFailure={native:native.diagnostics(),windows:extensions.state().windows.map(({key,visible,placement})=>({key,visible,placement}))};
  throw error;
 }finally{native.close();}
};
