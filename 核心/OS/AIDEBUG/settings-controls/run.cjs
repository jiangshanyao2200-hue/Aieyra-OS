'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {captureWindow}=require('../window-contrast.cjs');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const tabs=['profile','appearance','aieyra','providers','connection','requests','prompts','updates'];

// Runs once in the isolated startup renderer. Buffered animation frames
// measure presentation time. The monitor reports only its latest long task.
function startupTail(windowMs){
 const perf=window.performance;
 const marks=perf.getEntriesByName('aieyra:home-snapshot','mark');
 const baseline=window[Symbol.for('aieyra.runtime.immune')]?.baseline;
 if(!baseline?.enabled||marks.length!==1||!Number.isFinite(marks[0].startTime))return null;
 const anchor=marks[0].startTime;
 const observedMs=Math.min(windowMs,Math.max(0,Math.floor(perf.now()-anchor)));
 const valid=n=>Number.isFinite(n)&&n>=0;
 const inWindow=offset=>valid(offset)&&offset<observedMs;
 const supported=window.PerformanceObserver?.supportedEntryTypes||[];
 const frames=supported.includes('long-animation-frame')?[]:null;
 if(frames)for(const frame of perf.getEntriesByType('long-animation-frame')){
  const offset=frame.startTime-anchor;
  if(!inWindow(offset)||!valid(frame.duration)||frame.duration<50)continue;
  frames.push({offsetMs:Math.round(offset),durationMs:Math.round(frame.duration),
   blockingMs:valid(frame.blockingDuration)?Math.round(frame.blockingDuration):null});
  if(frames.length>=20)break;
 }
 const state=baseline.snapshot();
 if(state.invalid||!state.enabled)return null;
 const row=state.rows.find(r=>r.node==='os.home'&&r.kind==='busy'&&r.status!=='stale');
 const offset=row?.at-row?.last-Math.round(perf.timeOrigin+anchor);
 const latestTask=supported.includes('longtask')&&Number.isSafeInteger(row?.at)&&Number.isSafeInteger(row?.last)&&
  row.last>0&&inWindow(offset)&&row.at<=Date.now()&&row.at>=(state.outcomeSince||0)?
  {offsetMs:offset,durationMs:row.last}:null;
 return {observedMs,frames,latestTask};
}

function inventory(panel){
 const root=document.getElementById(panel);
 const selector='button,input,textarea,select,summary,[role=combobox],[role=option]';
 return [...root.querySelectorAll(selector)].map((node,i)=>{
  const group=node.closest('[data-look-field],[data-role],[data-key-id],.key-line,.slider-field,.request-actions');
  return {index:i,id:node.id,tag:node.localName,type:node.type||'',role:node.getAttribute('role')||'',
   label:node.getAttribute('aria-label')||node.title||node.labels?.[0]?.innerText?.trim()||node.innerText?.trim()||node.placeholder||'',
   group:group?.dataset.lookField||group?.dataset.role||group?.id||'',classes:node.className||'',
   visible:node.checkVisibility(),enabled:!node.disabled&&!node.closest('[inert]')};
 });
}
async function run({home,extensions,moduleRuntime,officialAccount,community,browser,codingProgram,core,config,handlers,quit}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 assert(/^aieyra-foreground-\d+$/.test(path.basename(path.dirname(config))));
 const folder=path.join(path.dirname(config),'settings-controls');fs.mkdirSync(folder,{recursive:true});
 const part=process.env.AIEYRA_CONTROLS_PART||'inventory',capture=process.env.AIEYRA_CONTROLS_CAPTURE||'renderer';
 const report={part,capture,passed:false,panels:[],actions:[],failures:[]};
 const save=()=>fs.writeFileSync(path.join(folder,'matrix.json'),JSON.stringify(report,null,2));
 let pane,gallerySession;
 try{
  await waitFor('settings OS entry',()=>evaluate(home,()=>typeof document.getElementById('api-bubble')?.onclick==='function'));
  // AI-CHAIN: hub.replays -> link.lino | Hidden desktop Lino program conversation. | link | link.development
  if(part==='workspace-wires'){
   await require('./workspace-wires.cjs')({home,extensions,moduleRuntime,browser,folder,report,save,config,handlers});report.passed=true;return;
  }
  if(part==='lino'){
   await require('../../../../中枢/AIDEBUG/lino.cjs')({home,extensions,core,config,folder,report,save});
   report.passed=true;return;
  }
  if(part==='ui-probe'){
   await require('../ui-probe/office.cjs')({home,extensions,folder,report,save,config,core,officialAccount,handlers});
   report.passed=!report.failures.length;return;
  }
  if(part==='contacts-layout'){
   await require('../ui-probe/contacts-layout.cjs')({home,extensions,folder,report,save,config,core,handlers});
   report.passed=true;return;
  }
  if(part==='startup'){
   const start=Number(process.env.AIEYRA_STARTUP_SAMPLE_MS);
   assert(Number.isFinite(start)&&start>0);
   const {homeSteps}=await import('../../../../中枢/AIDEBUG/situation.mjs');
   const sample=await waitFor('可输入的首页',()=>evaluate(home,({start,homeSteps})=>{
    const input=performance.getEntriesByName('aieyra:input-ready')[0];
    const paint=performance.getEntriesByName('first-contentful-paint')[0];
    if(!input||!paint||document.querySelector('#message')?.disabled)return;
    const origin=performance.timeOrigin-start;
    const phases={};
    for(const key of homeSteps){
     const marks=performance.getEntriesByName('aieyra:home-'+key,'mark');
     if(marks.length===1)phases[key]=Math.round(origin+marks[0].startTime);
    }
    return {rendererMs:Math.round(origin),paintMs:Math.round(origin+paint.startTime),inputMs:Math.round(origin+input.startTime),phases};
   },{start,homeSteps}));
   // Preserve input/paint timestamps and inspect the next second without polling.
   const windowMs=1000;
   await pause(windowMs);
   sample.afterSnapshot=await evaluate(home,startupTail,windowMs);
   report.actions.push(sample);report.passed=true;return;
  }
  if(['coding-gateway','eyra-web'].includes(part)){
   await require('./gateway-work.cjs')({home,extensions,moduleRuntime,browser,core,config,folder,report,save});
   report.passed=true;return;
  }
  if(part==='artifact-preview'){
   await require('./artifact-preview.cjs')({home,core,browser,config,folder,report,save});report.passed=true;return;
  }
  if(['project-canvas','contact-drawer'].includes(part)){await require('./project-navigation.cjs')({home,extensions,moduleRuntime,core,config,folder,report,save});report.passed=true;return;}
  if(part==='interactive-terminal')throw Error('无工具研发首页已移除交互终端；保留旧历史收据读取。');
  if(['browser-multiview','program-bars','project-navigation','window-resize','drawer-context','program-switch','workspace-canvas','workspace-mentions','program-launchers','coding-team','contact-action','browser-server-action','center-bell','center-browser-recovery'].includes(part)){
   await require('./'+part+'.cjs')({home,extensions,moduleRuntime,browser,core,config,folder,report,save});
   report.passed=true;return;
  }
  if(['desktop-review','topbar'].includes(part)){
   await require('./desktop-review.cjs')({home,extensions,moduleRuntime,officialAccount,codingProgram,core,config,folder,report,save});
   report.passed=true;return;
  }
  if(part==='detached-programs'){
   await require('./detached-programs.cjs')({home,extensions,moduleRuntime,folder,report,save});report.passed=true;return;
  }
  if(part==='browser-link'){
   await require('./browser-link.cjs')({home,extensions,moduleRuntime,browser,folder,report,save,config});report.passed=true;return;
  }
  await waitFor('home presented before opening settings',()=>evaluate(home,()=>document.body.dataset.land==='ring'&&document.getElementById('dock-sessions')?.checkVisibility()));
  await evaluate(home,()=>document.getElementById('api-bubble').click());await extensions.ready('settings');pane=extensions.contents('settings');
  const view=async(fn,arg)=>{
   const source='(async()=>{try{return {value:await ('+fn.toString()+')('+JSON.stringify(arg??null)+')}}catch(e){return {error:String(e.stack||e)}}})()';
   const result=await pane.executeJavaScript(source);
   if(result.error)throw Error(result.error);
   return result.value;
  };
  await waitFor('settings initialized',()=>view(()=>document.getElementById('status-anchor').dataset.ready==='true'));
  if(part==='clearance'){
   await waitFor('settings foreground',()=>evaluate(home,()=>document.body.dataset.view==='settings-view'));
   await waitFor('initial settings Agent',()=>extensions.window('settings').owner.contentView.children.find(v=>v.getVisible()&&v.webContents?.getURL().endsWith('/folded-overlay.html')));
   const rows=await require('../settings-clearance.cjs')({root:folder,pane,extensions,moduleRuntime});
   report.actions.push(...rows);save();
   assert.equal(rows.length,64);assert(rows.every(row=>row.passed),'settings clearance or control is outside the viewport');
   report.passed=true;return;
  }
  const select=async name=>{
   await view(n=>document.getElementById(n+'-tab').click(),name);
   return waitFor('selected '+name,()=>view(n=>{
    const button=document.getElementById(n+'-tab'),panel=button.getAttribute('aria-controls');
    return button.getAttribute('aria-selected')==='true'&&document.getElementById(panel).checkVisibility()&&panel;
   },name));
  };
  const forms=['attached-wide','attached-narrow','detached-wide','detached-narrow'];
  if(part==='gallery-pages')gallerySession=await require('./gallery-pages.cjs').connect(community);
  for(const form of forms){
   if(form==='detached-wide')await moduleRuntime.action({module:'settings',action:'detach'});
   const shell=extensions.window('settings'),owner=shell.host||shell.owner;
   owner.setMinimumSize(440,480);owner.setSize(form.endsWith('wide')?1180:460,750);
   if(capture==='window'){owner.show();owner.focus();}
   if(['model-editor','gallery','gallery-pages'].includes(part)){owner.show();owner.focus();pane.setBackgroundThrottling(false);}
   await pause(350);
   if(part!=='inventory'&&part!=='connection-inventory'){
    if(!['actions','appearance','models','model-editor','media','gallery','gallery-pages','branches','options','account','keyboard','keyboard-before','sera','snow'].includes(part))throw Error('Unknown settings scene '+part);
    const scenario=part==='keyboard-before'?'keyboard':part;
    await require('./'+scenario+'.cjs')({view,select,waitFor,report,save,pane,folder,config,form,officialAccount,moduleRuntime});
    continue;
   }
   for(const name of part==='connection-inventory'?['connection']:tabs){
    const panel=await select(name);await pause(200);
    const scopes= name==='appearance'?await view(()=>[...document.querySelectorAll('#look-tabs button')].map(n=>n.id)):
      name==='prompts'?['fixed-tab','task-tab','safety-tab']:[null];
    for(const scope of scopes){
     if(scope){await view(id=>document.getElementById(id).click(),scope);await pause(100);}
     const controls=await view(inventory,panel);
     const size=await view(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1}));
     const file=[form,name,scope].filter(Boolean).join('-')+'.png';
     if(capture==='window')await captureWindow(owner,path.join(folder,file));
     else {const shot=await pane.capturePage(undefined,{stayAwake:true});assert(!shot.isEmpty());fs.writeFileSync(path.join(folder,file),shot.toPNG());}
     report.panels.push({form,page:name,secondary:scope,viewport:size,controls,shot:file});
     save();
    }
   }
  }
  report.passed=!report.failures.length;
 }catch(error){report.error=String(error.stack||error);}
 finally{try{await gallerySession?.close();}finally{
  save();const receipt=await quit();
  if(receipt?.ok===false){report.passed=false;report.error=report.error||receipt.error;report.shutdown=receipt;save();}
 }}
}
module.exports={run};
