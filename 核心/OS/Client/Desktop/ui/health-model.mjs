// AI-NODE: hub.sensing | 中枢感知 | createHealthMonitor | center.sensing
// AI-CHAIN: runtime.immune -> hub.sensing | 本地时序基线与近期信号 | center | center.module-evidence
// AI-CHAIN: hub.sensing -> hub.map | 固定中央入口，查看关联与证据 | center | center.neural, center.module-evidence
import {isForegroundOutcome,outcomeAge,outcomeFailure,safeOutcomes,validOutcome} from './ui-outcomes.mjs';
import {createOperationJournal} from './operation-evidence.mjs';
// Bounded online baselines. Timings and categorical UI results remain separate.
// No polling, URL, title, prompt, clipboard, coordinates or identifiers from a request.
export const healthSampleAge=900000;
const key='aieyra.health.baseline.v1',limit=32,stale=7*86400000,maxSeries=128,maxStoreBytes=65536,writeInterval=180000;
const views=new Map(Object.entries({
 home:'os.home','hub-view':'hub.map','code-module-view':'code.canvas','workspace-module-view':'workspace.canvas',
 'link-module-view':'link.canvas','link-view':'link.canvas','operations-module-view':'operations.canvas',
 'settings-view':'settings.main','browser-module-view':'browser.surface','browser-view':'browser.surface',
 'conversation-view':'contacts.session','group-view':'contacts.groups','growth-room-view':'contacts.groups','contacts-module-view':'contacts.session',
 'control-view':'link.canvas',panel:'eyra.pages'
}));
const programs=new Map([['environment','os.matrix'],['terminal','os.matrix'],['library','os.matrix-library'],['servers','os.servers']]);
const detachedPages=new Set(['settings','code','workspace','hub','link','browser','operations']);
const scopePattern=/^[a-z0-9_-]{1,16}$/;
const allowed=new Set(['ui.entry',...views.values(),...programs.values()]);
export const monitoredNode=id=>allowed.has(id);
export function viewNode(body){
 const page=body?.dataset?.view;
 if(page==='home')return programs.get(body.dataset.systemProgram)||'os.home';
 if(body?.dataset?.desktopPage==='settings'&&page==='onboarding')return 'settings.main';
 return views.get(page)||'ui.entry';
}
function safeScope(value){
 return typeof value==='string'&&scopePattern.test(value)?value:'';
}
function windowScope(win,explicit){
 if(explicit!=null)return safeScope(explicit);
 const body=win?.document?.body;
 const page=body?.dataset?.desktopPage;
 if(body?.classList?.contains?.('canvas-window')&&detachedPages.has(page))return page;
 if(detachedPages.has(page))return page;
 return '';
}
function parseSeriesId(id){
 if(typeof id!=='string')return null;
 const [node,kindScope,rest]=id.split('/');
 if(!allowed.has(node)||!kindScope||rest!==undefined)return null;
 const [kind,scope,extra]=kindScope.split('@');
 if(!Object.hasOwn(measures,kind)||extra!==undefined)return null;
 if(scope!==undefined&&!scopePattern.test(scope))return null;
 return {node,kind,scope:scope||''};
}
export const measures={
 input:{label:'输入至绘制回调',unit:'ms',floor:12,relative:.5,threshold:65,critical:200},
 frame:{label:'交互帧间隔 P95',unit:'ms',floor:5,relative:.35,threshold:33.34,critical:90},
 switch:{label:'切页至第二帧',unit:'ms',floor:35,relative:.50,threshold:200,critical:600},
 heap:{label:'窗口 JS 堆',unit:'MiB',floor:64,relative:.45,threshold:512,critical:1024},
 busy:{label:'主线程长任务',unit:'ms',floor:42,relative:.6,threshold:180,critical:320}
};
// Before the next flush a full stored batch may coexist with one local
// observation per node and metric in the current renderer scope.
export const maxHealthRows=maxSeries+allowed.size*Object.keys(measures).length;
const round=x=>Math.round(x*100)/100;
const valid=n=>Number.isFinite(n)&&n>=0&&n<1e7;
// Elapsed time to two animation callbacks, never a claim about paint or CPU.
export function switchDetail(total,detail){
 if(!valid(total)||!['first','return'].includes(detail?.visit)||!valid(detail.firstMs)||detail.firstMs>total)return null;
 const firstMs=round(detail.firstMs);
 return {visit:detail.visit,firstMs,secondMs:round(round(total)-firstMs)};
}
const ascending=(a,b)=>a-b;
const median=x=>x.length?(x[(x.length-1)>>1]+x[x.length>>1])/2:0;
// The sorted window splits into two nondecreasing streams of distances
// from its middle. Merge only through the median instead of sorting again.
function deviation(x,mid){
 const half=x.length>>1;
 let left=half-1,right=half,prev=0,current=0;
 for(let i=0;i<=half;i++){
  const lo=left>=0?mid-x[left]:Infinity,hi=right<x.length?x[right]-mid:Infinity;
  prev=current;
  if(lo<=hi){current=lo;left--;}else{current=hi;right++;}
 }
 return x.length%2?current:(prev+current)/2;
}
function windowCeiling(sorted,mid,spec){
 const i=(sorted.length-1)*tune.upperQ,lo=Math.floor(i),hi=Math.ceil(i);
 const upper=sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo);
 const spread=Math.max(spec.floor,3.5*deviation(sorted,mid)/.6745,tune.upperK*(upper-mid));
 return {upper,spread,ceiling:Math.min(spec.threshold,mid+Math.max(spread,spec.relative*mid))};
}
// See 中枢/AIDEBUG/health-replay.mjs for the fixed-seed replay.
// A second, legitimate operating speed can widen the upper tail even
// while most samples and the median absolute deviation remain small.
const tune={
 upperQ:.85,upperK:1.7,allow:.5,trigger:1.9,gateBase:.85,gateRamp:.98,
 rampMinShift:.08,rampTail:.16,subGateGain:.38,
 allowBusy:.58,triggerBusy:1.8,gateBusy:.86,
 cap:3.5,stepCap:.85,decay:.75,recover:.45,recoveryDecay:.4,heapGapDecay:.85,
 ewmaBase:.54,ewmaRamp:.78,ewmaShare:.75,
 refFreeze:.25,refBand:.35,refUp:.015,refDown:.06
};
export function detect(s,kind,value){
 const spec=measures[kind],sorted=(s.samples||[]).slice().sort(ascending);
 const mid=median(sorted),ready=sorted.length>=8;
 let ceiling=spec.threshold,drift=0,trend=false;
 if(ready){
  const {upper,spread,ceiling:bound}=windowCeiling(sorted,mid,spec);
  ceiling=bound;
  // Compare sustained changes to a slower reference. Otherwise the
  // rolling median can follow a gradual regression and conceal it.
  const base=Number.isFinite(s.ref)?Math.min(mid,s.ref):mid;
  const margin=Math.max(spread,spec.relative*base),z=(value-base)/margin;
  const smoothed=Number.isFinite(s.ewma)?(s.ewma-base)/margin:0;
  const shift=(mid-base)/margin,tail=(upper-mid)/margin;
  // An active gradual ramp widens the upper semi-interquantile tail as the
  // median rises; abrupt steps from flat baselines and settled plateaus have tight tails.
  const activeRamp=Number.isFinite(s.ewma)&&shift>=tune.rampMinShift&&tail>=tune.rampTail;
  const busy=kind==='busy',allow=busy?tune.allowBusy:tune.allow;
  const trigger=busy?tune.triggerBusy:tune.trigger;
  const gate=busy?tune.gateBusy:(activeRamp?tune.gateRamp:tune.gateBase);
  const previous=s.drift||0;
  const gain=z>=gate?1:tune.subGateGain;
  if(z>allow){
   // Bound single-sample drift increment so an isolated non-critical spike cannot
   // saturate drift to cap and falsely lock post-spike recovery into alert.
   const inc=Math.min(tune.stepCap,(z-allow)*gain);
   drift=Math.min(tune.cap,previous+inc);
  }else{
   // Bleed residual drift faster when returning to normal from an active anomaly.
   const decay=(s.consecutive||0)>0?tune.recoveryDecay:tune.decay;
   drift=Math.max(0,previous*decay-(allow-z)*tune.recover);
  }
  const ewmaGate=activeRamp?tune.ewmaRamp:tune.ewmaBase;
  trend=z>=gate&&(drift>=trigger||(!busy&&smoothed>=ewmaGate&&drift>=trigger*tune.ewmaShare));
 }
 return {anomaly:value>=ceiling||trend,trend,drift:round(drift),ready,mid:round(mid),ceiling:round(ceiling),critical:value>=spec.critical};
}
export function observe(s,kind,x,at){
 if(!Object.hasOwn(measures,kind)||!valid(x)||!Number.isSafeInteger(at)||at<0)return null;
 if(s.at!=null&&at-s.at>stale)for(const field of Object.keys(s))delete s[field];
 if(s.at>at)return null;
 if(s.at!=null&&at-s.at>=healthSampleAge){
  // Across long idle gaps, do not merge two isolated spikes into consecutive>=2,
  // but remember an unbroken low-frequency anomaly streak (3+ consecutive bad runs).
  s.gapAnomalies=(s.consecutive||0)>0?Math.min(8,(s.gapAnomalies||0)+1):0;
  s.normalRun=0;s.consecutive=0;
  s.drift=kind==='heap'?round((s.drift||0)*tune.heapGapDecay):0;
 }
 const value=round(x),result=detect(s,kind,value);
 const samples=s.samples??=[];
 delete s.awaitingSample;
 if(result.anomaly)s.normalRun=0;
 s.drift=result.critical?0:result.drift;
 s.at=at;s.last=value;s.total=Math.min(1e9,(s.total||0)+1);
 s.consecutive=result.anomaly?Math.min(999,(s.consecutive||0)+1):0;
 const persistentGap=result.anomaly&&(s.gapAnomalies||0)>=2;
 s.status=result.critical||s.consecutive>=2||persistentGap?'alert':result.anomaly?'watch':result.ready?'steady':'learning';
 let graduatedCeiling=null,graduatedMid=null;
 if(!result.anomaly){
  s.gapAnomalies=0;
  samples.push(value);if(samples.length>limit)samples.shift();
  s.normalRun=Math.min(8,(s.normalRun||0)+1);
  s.ewma=s.ewma==null?value:round(.18*value+.82*s.ewma);
  // Seed once. A rising run freezes the reference; only accepted,
  // calm observations can move it, with faster adaptation on recovery.
  if(!result.ready&&samples.length===8){
   const sorted=samples.slice().sort(ascending);
   const mid=median(sorted),mad=deviation(sorted,mid),spec=measures[kind];
   const baseBand=Math.max(spec.floor,spec.relative*mid,3.5*mad/.6745);
   const coldGate=mid+2*baseBand;
   const outliers=samples.filter(v=>v>coldGate);
   // Trim at most 1-2 earlier cold-start outliers only after the latest sample
   // has settled (value<=coldGate), never >=3 (preserves bimodal & slow hosts).
   if(value<=coldGate&&outliers.length>0&&outliers.length<=2&&(s.coldTrimmed||0)<4){
    const clean=samples.filter(v=>v<=coldGate);
    samples.length=0;samples.push(...clean);
    s.coldTrimmed=(s.coldTrimmed||0)+outliers.length;
    s.ewma=round(median(clean.slice().sort(ascending)));
    s.status='learning';
   }else{
    s.ref=round(mid);
    s.ewma=s.ref;
    s.status='steady';
    delete s.coldTrimmed;
    graduatedMid=round(mid);
    graduatedCeiling=round(windowCeiling(sorted,mid,spec).ceiling);
   }
  }
  else if(result.ready){
   const spec=measures[kind],ref=s.ref??result.mid;
   const band=Math.max(spec.floor,spec.relative*ref);
   if(result.drift<=tune.refFreeze&&value<=ref+tune.refBand*band){
    const rate=value<ref?tune.refDown:tune.refUp;
    s.ref=round((1-rate)*ref+rate*value);
   }else s.ref=ref;
  }
 }else{
  s.anomalies=Math.min(1e9,(s.anomalies||0)+1);s.latestAnomaly=at;
 }
 s.ceiling=graduatedCeiling??result.ceiling;
 s.median=graduatedMid??result.mid;
 return result;
}
function read(raw,now){
 const empty=()=>({schema:1,enabled:true,series:{},outcomes:[]});
 try{
  if(!raw)return empty();
  if(raw.length>maxStoreBytes)return {schema:1,enabled:false,series:{},invalid:true};
  const data=JSON.parse(raw);
  if(data.schema!==1||typeof data.enabled!=='boolean'||!data.series)throw Error();
  const result=empty();result.enabled=data.enabled;
  if(Number.isSafeInteger(data.outcomeSince)&&data.outcomeSince>0&&data.outcomeSince<=now)result.outcomeSince=data.outcomeSince;
  if(Number.isSafeInteger(data.resetAt)&&data.resetAt>0&&data.resetAt<=now+5000)result.resetAt=data.resetAt;
  if(Number.isSafeInteger(data.modeAt)&&data.modeAt>0&&data.modeAt<=now+5000)result.modeAt=data.modeAt;
  if(Number.isSafeInteger(data.pauseAt)&&data.pauseAt>0&&data.pauseAt<=now+5000)result.pauseAt=data.pauseAt;
  result.outcomes=safeOutcomes(data.outcomes,monitoredNode,now);
  for(const [id,s] of Object.entries(data.series)){
   const parsed=parseSeriesId(id);
   if(!parsed||!Number.isSafeInteger(s?.at)||s.at>now+5000||now-s.at>stale)continue;
   const {kind}=parsed;
   const plausible=n=>valid(n)&&n<measures[kind].threshold;
   if(!Array.isArray(s.samples)||s.samples.length>limit||!s.samples.every(plausible)||!valid(s.last))continue;
   const normalRun=Number.isInteger(s.normalRun)&&s.normalRun>=0&&s.normalRun<=Math.min(8,s.samples.length)?s.normalRun:0;
   const safe={samples:s.samples,at:s.at,last:s.last,normalRun};
   if(Number.isInteger(s.gapAnomalies)&&s.gapAnomalies>0&&s.gapAnomalies<=8)safe.gapAnomalies=s.gapAnomalies;
   if(Number.isInteger(s.coldTrimmed)&&s.coldTrimmed>0&&s.coldTrimmed<=4&&s.samples.length<8)safe.coldTrimmed=s.coldTrimmed;
   if(s.awaitingSample===true)safe.awaitingSample=true;
   // Old v1 stores contain only the recent accepted samples. Use
   // those to seed the new statistic and discard incompatible drift.
   if(s.samples.length>=8){
    if(plausible(s.ref)){
     safe.ref=s.ref;
     if(valid(s.drift)&&s.drift<=tune.cap)safe.drift=s.drift;
    }else safe.ref=round(median(s.samples.slice().sort(ascending)));
   }
   if(plausible(s.ewma))safe.ewma=s.ewma;
   for(const k of ['total','anomalies','consecutive','latestAnomaly','ceiling','median']){
    if(Number.isFinite(s[k])&&s[k]>=0&&s[k]<=now+5000)safe[k]=s[k];
   }
   if(safe.total!=null&&safe.total<s.samples.length)safe.total=s.samples.length;
   if(safe.anomalies!=null&&safe.total!=null&&safe.anomalies>safe.total)delete safe.anomalies;
   safe.status=['steady','watch','alert','learning'].includes(s.status)?s.status:'learning';
   result.series[id]=safe;
  }
  return result;
 }catch{return {schema:1,enabled:false,series:{},invalid:true};}
}
function pruneStore(store,time){
 store.outcomes=safeOutcomes(store.outcomes,monitoredNode,time);
 const ids=()=>Object.keys(store.series);
 while(ids().length>maxSeries||JSON.stringify(store).length>maxStoreBytes){
  const keys=ids();
  if(keys.length){
   // Drop oldest non-alert series first; only drop alert series if still over byte cap.
   const rankDrop=id=>(store.series[id]?.status==='alert'?1:0);
   keys.sort((a,b)=>rankDrop(a)-rankDrop(b)||(store.series[a]?.at||0)-(store.series[b]?.at||0));
   delete store.series[keys[0]];
   continue;
  }
  if(store.outcomes.length){
   store.outcomes.pop();
   continue;
  }
  break;
 }
 return store;
}
// The owner is the main renderer. Detached surfaces isolate their own series by
// scope and merge per-series deltas on flush/storage without clobbering peers.
export function createHealthMonitor(win,{outcomeSince,scope}={}){
 let persistent=true,closed=false,dirty=false,lastWrite=0,retryAt=0;
 let enabledDirty=false,resetPending=false;
 const seriesScope=windowScope(win,scope);
 const touchedSeries=new Set();
 const touchedOutcomes=new Map();
 const seriesKey=(node,kind)=>seriesScope?`${node}/${kind}@${seriesScope}`:`${node}/${kind}`;
 const now=()=>Date.now();
 const operations=createOperationJournal(now);
 const get=()=>{try{return read(win.localStorage.getItem(key),now());}catch{persistent=false;return read(null,now());}};
 let data=get();
 // Keep callback splits in this renderer only. A normal storage flush can
 // reconstruct series objects, so match the exact local sample before use.
 const switches=new Map();
 function switchFor(id,s){
  const local=switches.get(id);
  return local&&local.at===s.at&&local.last===s.last&&local.total===s.total?local.timing:null;
 }
 const listeners=new Set();
 function notify(kind){for(const fn of listeners){try{fn(kind);}catch{ /* Consumer failure cannot break sampling. */ }}}
 function clearPending(){touchedSeries.clear();touchedOutcomes.clear();enabledDirty=false;resetPending=false;dirty=false;}

 function pauseSeries(s){
  s.normalRun=0;s.drift=0;s.consecutive=0;s.gapAnomalies=0;
  s.status='learning';s.awaitingSample=true;
 }
 function demoteOutcome(r){
  return outcomeFailure(r.kind,r.result)?{...r,failed:r.result,failedAt:r.at,result:'unknown'}:r;
 }

 function mergeWithRemote(remote,time){
  if(remote.invalid||(remote.resetAt||0)>(data.resetAt||0)||(remote.pauseAt||0)>(data.pauseAt||0)){
   switches.clear();operations.clear();
  }
  if(remote.invalid){
   if(!resetPending){data=remote;clearPending();}
   return false;
  }
  if(!resetPending&&(remote.resetAt||0)>(data.resetAt||0)){
   data=remote;clearPending();
   return false;
  }
  const remotePausedNewer=(remote.pauseAt||0)>(data.pauseAt||0);
  const mergedSeries={...remote.series};
  for(const id of [...touchedSeries]){
   const local=data.series[id];
   if(!local){touchedSeries.delete(id);continue;}
   if(remotePausedNewer&&local.at<=remote.pauseAt)pauseSeries(local);
   const peer=mergedSeries[id];
   if(!peer||local.at>=peer.at)mergedSeries[id]=local;
   else touchedSeries.delete(id);
  }
  if(remotePausedNewer){
   for(const [k,r] of [...touchedOutcomes]){
    if(r.at<=remote.pauseAt)touchedOutcomes.set(k,demoteOutcome(r));
   }
  }
  const remoteWinsMode=!enabledDirty&&((remote.modeAt||0)>(data.modeAt||0)||(!remote.enabled&&data.enabled&&(remote.modeAt||0)>=(data.modeAt||0)));
  const enabled=remoteWinsMode?remote.enabled:data.enabled;
  const modeAt=Math.max(remote.modeAt||0,data.modeAt||0);
  const resetAt=Math.max(remote.resetAt||0,data.resetAt||0);
  const pauseAt=Math.max(remote.pauseAt||0,data.pauseAt||0);
  const nextOutcomeSince=outcomeSince||Math.max(data.outcomeSince||0,remote.outcomeSince||0);
  let mergedOutcomes=safeOutcomes([...touchedOutcomes.values(),...(remote.outcomes||[])],monitoredNode,time);
  if(!enabled){
   operations.clear();
   for(const s of Object.values(mergedSeries))pauseSeries(s);
   mergedOutcomes=mergedOutcomes.map(demoteOutcome);
   for(const [k,r] of [...touchedOutcomes])touchedOutcomes.set(k,demoteOutcome(r));
  }
  data={
   schema:1,
   enabled,
   ...(nextOutcomeSince?{outcomeSince:nextOutcomeSince}:{}),
   ...(resetAt?{resetAt}:{}),
   ...(modeAt?{modeAt}:{}),
   ...(pauseAt?{pauseAt}:{}),
   series:mergedSeries,
   outcomes:mergedOutcomes,
  };
  return true;
 }

 function flush(force=false){
  if(!dirty||closed)return;
  const time=now();
  if(time<retryAt||!force&&time-lastWrite<writeInterval)return;
  if(!resetPending){
   const remote=get();
   if(!mergeWithRemote(remote,time))return;
   if(!enabledDirty&&!remote.enabled){
    // Another window paused monitoring while we buffered samples; honor pause without reviving writes.
    dirty=false;
    return;
   }
  }
  if(outcomeSince)data.outcomeSince=outcomeSince;
  pruneStore(data,time);
  try{
   win.localStorage.setItem(key,JSON.stringify(data));
   persistent=true;lastWrite=time;retryAt=0;clearPending();
  }catch{
   // Retain pending samples and wait for a later observation to retry.
   persistent=false;retryAt=time+writeInterval;
  }
 }
 function flushControl(){retryAt=0;flush(true);}
 function onStorage(e){
  if(e.key!==key&&e.key!==null)return;
  const time=now();
  let raw=null;
  try{raw=win.localStorage.getItem(key);}catch{persistent=false;}
  if(e.key===null&&raw===null){
   switches.clear();operations.clear();data=read(null,time);clearPending();notify('storage');return;
  }
  const remote=read(raw,time);
  if(mergeWithRemote(remote,time)){
   dirty=touchedSeries.size>0||touchedOutcomes.size>0||enabledDirty||resetPending;
  }
  notify('storage');
 }
 win.addEventListener('storage',onStorage);
 return {
  get enabled(){return data.enabled&&!closed;},
  beginOperation(scenario){
   if(this.enabled&&!data.invalid)return operations.begin(scenario);
  },
  subscribe(fn){if(!closed)listeners.add(fn);return ()=>listeners.delete(fn);},
  record(node,kind,value,age=0,detail=null){
   if(closed||!data.enabled||!allowed.has(node)||!Object.hasOwn(measures,kind)||!valid(value))return;
   if(!Number.isSafeInteger(age)||age<0||age>=healthSampleAge)return;
   const id=seriesKey(node,kind);
   const item=data.series[id]??={};
   const alerting=item.status==='alert',result=observe(item,kind,value,now()-age);
   if(!result)return;
   if(kind==='switch'){
    const timing=switchDetail(value,detail);
    if(timing)switches.set(id,{at:item.at,last:item.last,total:item.total,timing});
    else switches.delete(id);
   }
   touchedSeries.add(id);
   dirty=true;flush(!alerting&&item.status==='alert'&&now()-lastWrite>30000);notify('sample');return result;
  },
  recordOutcome(node,kind,result,from,source){
   if(!this.enabled||!monitoredNode(node)||!validOutcome(kind,result))return;
   if(kind==='conversation'&&(node!=='os.home'||!isForegroundOutcome(kind,result,source)))return;
   const at=now(),rows=data.outcomes??=[],prior=rows.find(r=>r.node===node&&r.kind===kind);
   const since=outcomeSince||data.outcomeSince||0;
   if(result==='unknown'&&prior&&prior.result!=='unknown'&&prior.at>=since&&at-prior.at<outcomeAge)return;
   const next={...prior,node,kind,result,at};
   // Origin belongs only to the newest operation, never to an inherited
   // failure or to another sample with the same node and verdict.
   if(isForegroundOutcome(kind,result,source))next.origin='foreground-input';
   else delete next.origin;
   if(kind==='navigation'&&monitoredNode(from)&&from!==node)next.from=from;
   else delete next.from;
   if(outcomeFailure(kind,result))Object.assign(next,{failed:result,failedAt:at});
   data.outcomes=safeOutcomes([next,...rows.filter(r=>r!==prior)],monitoredNode,at);
   touchedOutcomes.set(node+'/'+kind,next);
   dirty=true;flush(prior?.result!==result||prior?.origin!==next.origin);notify('outcome');
  },
  setEnabled(enabled){
   if(closed||data.invalid)return;
   const time=now();
   data.enabled=enabled===true;
   data.modeAt=Math.max(time,(data.modeAt||0)+1);
   if(!data.enabled){
    switches.clear();operations.clear();
    data.pauseAt=Math.max(time,(data.pauseAt||0)+1);
    for(const [id,s] of Object.entries(data.series)){
     pauseSeries(s);
     touchedSeries.add(id);
    }
    data.outcomes=(data.outcomes||[]).map(demoteOutcome);
    for(const r of data.outcomes)touchedOutcomes.set(r.node+'/'+r.kind,r);
   }
   enabledDirty=true;dirty=true;flushControl();notify('mode');
  },
  reset(){
   if(closed)return;
   const time=now();
   switches.clear();operations.clear();
   const resetAt=Math.max(time,(data.resetAt||0)+1);
   const nextSince=outcomeSince||data.outcomeSince||0;
   data={schema:1,enabled:data.enabled,...(nextSince?{outcomeSince:nextSince}:{}),resetAt,...(data.modeAt?{modeAt:data.modeAt}:{}),...(data.pauseAt?{pauseAt:data.pauseAt}:{}),series:{},outcomes:[]};
   touchedSeries.clear();touchedOutcomes.clear();enabledDirty=false;resetPending=true;dirty=true;
   flushControl();notify('reset');
  },
  snapshot(){
   const time=now(),rows=[];
   for(const [id,s] of Object.entries(data.series)){
    const parsed=parseSeriesId(id);
    if(!parsed)continue;
    const {node,kind}=parsed,spec=measures[kind];
    const timing=kind==='switch'&&this.enabled&&!s.awaitingSample&&time>=s.at&&time-s.at<healthSampleAge&&switchFor(id,s);
    rows.push({node,kind,label:spec.label,unit:spec.unit,n:s.total,accepted:s.samples.length,last:s.last,
     median:s.median,ewma:s.ewma,ceiling:s.ceiling,at:s.at,
     recent:s.normalRun===8?s.samples.slice(-8):[],anomalies:s.anomalies||0,
     ...(timing?{switchTiming:{...timing}}:{}),
     ...(s.awaitingSample?{awaitingSample:true}:{}),
     status:!data.enabled?'paused':time<s.at||time-s.at>=healthSampleAge?'stale':s.status});
   }
   return {version:1,enabled:this.enabled,persistent,invalid:!!data.invalid,rows,
    operations:this.enabled&&!data.invalid?operations.snapshot():[],
    operationSince:Math.max(outcomeSince||0,data.pauseAt||0,data.resetAt||0),
    outcomeSince:outcomeSince||data.outcomeSince,outcomes:safeOutcomes(data.outcomes,monitoredNode,time)};
  },
  close(){flushControl();closed=true;operations.clear();listeners.clear();win.removeEventListener('storage',onStorage);}
 };
}
