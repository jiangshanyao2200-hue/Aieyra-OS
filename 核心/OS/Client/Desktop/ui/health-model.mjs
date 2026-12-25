// AI-NODE: hub.sensing | 中枢感知 | createHealthMonitor | center.module-evidence
// AI-CHAIN: runtime.immune -> hub.sensing | 本地时序基线与近期信号 | center | center.module-evidence
// AI-CHAIN: hub.sensing -> hub.map | 固定中央入口，查看关联与证据 | center | center.neural, center.module-evidence
import {outcomeAge,outcomeFailure,safeOutcomes,validOutcome} from './ui-outcomes.mjs';
// Bounded online baselines. Timings and categorical UI results remain separate.
// No polling, URL, title, prompt, clipboard, coordinates or identifiers from a request.
const key='aieyra.health.baseline.v1',limit=32,stale=7*86400000;
const views=new Map(Object.entries({
 home:'os.home','hub-view':'hub.map','code-module-view':'code.canvas','workspace-module-view':'workspace.canvas',
 'link-module-view':'link.canvas','link-view':'link.canvas','operations-module-view':'operations.canvas',
 'settings-view':'settings.main','browser-module-view':'browser.surface','browser-view':'browser.surface',
 'conversation-view':'contacts.session','group-view':'contacts.groups','growth-room-view':'contacts.groups','contacts-module-view':'contacts.session',
 'control-view':'link.canvas',panel:'eyra.pages'
}));
const programs=new Map([['environment','os.matrix'],['terminal','os.matrix'],['library','os.matrix-library'],['servers','os.servers']]);
const allowed=new Set(['ui.entry',...views.values(),...programs.values()]);
export const monitoredNode=id=>allowed.has(id);
export function viewNode(body){
 const page=body?.dataset?.view;
 if(page==='home')return programs.get(body.dataset.systemProgram)||'os.home';
 if(body?.dataset?.desktopPage==='settings'&&page==='onboarding')return 'settings.main';
 return views.get(page)||'ui.entry';
}
export const measures={
 input:{label:'输入至绘制回调',unit:'ms',floor:12,relative:.5,threshold:65,critical:200},
 frame:{label:'交互帧间隔 P95',unit:'ms',floor:5,relative:.35,threshold:33.34,critical:90},
 switch:{label:'切页至第二帧',unit:'ms',floor:35,relative:.50,threshold:200,critical:600},
 heap:{label:'窗口 JS 堆',unit:'MiB',floor:64,relative:.45,threshold:512,critical:1024},
 busy:{label:'主线程长任务',unit:'ms',floor:42,relative:.6,threshold:180,critical:320}
};
const round=x=>Math.round(x*100)/100;
const valid=n=>Number.isFinite(n)&&n>=0&&n<1e7;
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
// See 中枢/AIDEBUG/health-replay.mjs for the fixed-seed replay.
// A second, legitimate operating speed can widen the upper tail even
// while most samples and the median absolute deviation remain small.
const tune={
 upperQ:.85,upperK:1.7,allow:.5,trigger:1.9,gateBase:.85,gateRamp:.98,
 rampMinShift:.08,rampTail:.16,subGateGain:.38,
 allowBusy:.58,triggerBusy:1.8,gateBusy:.86,
 cap:3.5,decay:.75,recover:.45,ewmaBase:.54,ewmaRamp:.78,ewmaShare:.75,
 refFreeze:.25,refBand:.35,refUp:.015,refDown:.06
};
export function detect(s,kind,value){
 const spec=measures[kind],sorted=(s.samples||[]).slice().sort(ascending);
 const mid=median(sorted),ready=sorted.length>=8;
 let ceiling=spec.threshold,drift=0,trend=false;
 if(ready){
  const i=(sorted.length-1)*tune.upperQ,lo=Math.floor(i),hi=Math.ceil(i);
  const upper=sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo);
  const spread=Math.max(spec.floor,3.5*deviation(sorted,mid)/.6745,tune.upperK*(upper-mid));
  ceiling=Math.min(spec.threshold,mid+Math.max(spread,spec.relative*mid));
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
  drift=z>allow?Math.min(tune.cap,previous+(z-allow)*gain):Math.max(0,previous*tune.decay-(allow-z)*tune.recover);
  const ewmaGate=activeRamp?tune.ewmaRamp:tune.ewmaBase;
  trend=z>=gate&&(drift>=trigger||(!busy&&smoothed>=ewmaGate&&drift>=trigger*tune.ewmaShare));
 }
 return {anomaly:value>=ceiling||trend,trend,drift:round(drift),ready,mid:round(mid),ceiling:round(ceiling),critical:value>=spec.critical};
}
export function observe(s,kind,x,at){
 if(!Object.hasOwn(measures,kind)||!valid(x)||!Number.isSafeInteger(at)||at<0)return null;
 if(s.at!=null&&at-s.at>stale)for(const field of Object.keys(s))delete s[field];
 if(s.at>at)return null;
 if(s.at!=null&&at-s.at>=900000){s.normalRun=0;s.consecutive=0;s.drift=0;}
 const value=round(x),result=detect(s,kind,value);
 const samples=s.samples??=[];
 if(result.anomaly)s.normalRun=0;
 s.drift=result.critical?0:result.drift;
 s.at=at;s.last=value;s.total=Math.min(1e9,(s.total||0)+1);
 s.consecutive=result.anomaly?Math.min(999,(s.consecutive||0)+1):0;
 s.status=result.critical||s.consecutive>=2?'alert':result.anomaly?'watch':result.ready?'steady':'learning';
 if(!result.anomaly){
  samples.push(value);if(samples.length>limit)samples.shift();
  s.normalRun=Math.min(8,(s.normalRun||0)+1);
  s.ewma=s.ewma==null?value:round(.18*value+.82*s.ewma);
  // Seed once. A rising run freezes the reference; only accepted,
  // calm observations can move it, with faster adaptation on recovery.
  if(samples.length===8){
   s.ref=round(median(samples.slice().sort(ascending)));
   s.status='steady';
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
 s.ceiling=result.ceiling;s.median=result.mid;
 return result;
}
function read(raw,now){
 const empty=()=>({schema:1,enabled:true,series:{},outcomes:[]});
 try{
  if(!raw)return empty();
  if(raw.length>65536)return {schema:1,enabled:false,series:{},invalid:true};
  const data=JSON.parse(raw);
  if(data.schema!==1||typeof data.enabled!=='boolean'||!data.series)throw Error();
  const result=empty();result.enabled=data.enabled;
  if(Number.isSafeInteger(data.outcomeSince)&&data.outcomeSince>0&&data.outcomeSince<=now)result.outcomeSince=data.outcomeSince;
  result.outcomes=safeOutcomes(data.outcomes,monitoredNode,now);
  for(const [id,s] of Object.entries(data.series)){
   const [node,kind,rest]=id.split('/');
   if(!allowed.has(node)||!Object.hasOwn(measures,kind)||rest!==undefined||!Number.isSafeInteger(s?.at)||s.at>now+5000||now-s.at>stale)continue;
   const plausible=n=>valid(n)&&n<measures[kind].threshold;
   if(!Array.isArray(s.samples)||s.samples.length>limit||!s.samples.every(plausible)||!valid(s.last))continue;
   const normalRun=Number.isInteger(s.normalRun)&&s.normalRun>=0&&s.normalRun<=Math.min(8,s.samples.length)?s.normalRun:0;
   const safe={samples:s.samples,at:s.at,last:s.last,normalRun};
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
   safe.status=['steady','watch','alert','learning'].includes(s.status)?s.status:'learning';
   result.series[id]=safe;
  }
  return result;
 }catch{return {schema:1,enabled:false,series:{},invalid:true};}
}
// The owner is the main renderer. A detached map can read, pause and reset
// via the same profile. Storage events invalidate old in-memory snapshots.
export function createHealthMonitor(win,{outcomeSince}={}){
 let persistent=true,closed=false,dirty=false,lastWrite=0;
 const now=()=>Date.now();
 const get=()=>{try{return read(win.localStorage.getItem(key),now());}catch{persistent=false;return read(null,now());}};
 let data=get();
 const listeners=new Set();
 function notify(kind){for(const fn of listeners){try{fn(kind);}catch{ /* Consumer failure cannot break sampling. */ }}}

 function flush(force=false){
  if(!dirty||closed||(!force&&now()-lastWrite<180000))return;
  if(outcomeSince)data.outcomeSince=outcomeSince;
  try{win.localStorage.setItem(key,JSON.stringify(data));persistent=true;lastWrite=now();dirty=false;}catch{persistent=false;}
 }
 function onStorage(e){if(e.key===key||e.key===null){data=get();dirty=false;notify('storage');}}
 win.addEventListener('storage',onStorage);
 return {
  get enabled(){return data.enabled&&!closed;},
  subscribe(fn){if(!closed)listeners.add(fn);return ()=>listeners.delete(fn);},
  record(node,kind,value){
   if(closed||!data.enabled||!allowed.has(node)||!Object.hasOwn(measures,kind)||!valid(value))return;
   const item=data.series[node+'/'+kind]??={};
   const alerting=item.status==='alert',result=observe(item,kind,value,now());
   if(!result)return;
   dirty=true;flush(!alerting&&item.status==='alert'&&now()-lastWrite>30000);notify('sample');return result;
  },
  recordOutcome(node,kind,result,from){
   if(!this.enabled||!monitoredNode(node)||!validOutcome(kind,result))return;
   const at=now(),rows=data.outcomes??=[],prior=rows.find(r=>r.node===node&&r.kind===kind);
   if(result==='unknown'&&prior&&prior.result!=='unknown'&&prior.at>=(outcomeSince||0)&&at-prior.at<outcomeAge)return;
   const next={...prior,node,kind,result,at};
   if(kind==='navigation'&&monitoredNode(from)&&from!==node)next.from=from;
   else delete next.from;
   if(outcomeFailure(kind,result))Object.assign(next,{failed:result,failedAt:at});
   data.outcomes=[next,...rows.filter(r=>r!==prior)];
   dirty=true;flush(prior?.result!==result);notify('outcome');
  },
  setEnabled(enabled){
   if(closed||data.invalid)return;
   data.enabled=enabled===true;
   if(!data.enabled)for(const s of Object.values(data.series)){s.normalRun=0;s.drift=0;s.consecutive=0;s.status='learning';}
   dirty=true;flush(true);notify('mode');
  },
  reset(){if(!closed){data={schema:1,enabled:data.enabled,series:{}};dirty=true;flush(true);notify('reset');}},
  snapshot(){
   const time=now(),rows=[];
   for(const [id,s] of Object.entries(data.series)){
    const [node,kind]=id.split('/'),spec=measures[kind];
    rows.push({node,kind,label:spec.label,unit:spec.unit,n:s.total,accepted:s.samples.length,last:s.last,
     median:s.median,ewma:s.ewma,ceiling:s.ceiling,at:s.at,
     recent:s.normalRun===8?s.samples.slice(-8):[],anomalies:s.anomalies||0,
     status:!data.enabled?'paused':time<s.at||time-s.at>=900000?'stale':s.status});
   }
   return {version:1,enabled:this.enabled,persistent,invalid:!!data.invalid,rows,
    outcomeSince:outcomeSince||data.outcomeSince,outcomes:safeOutcomes(data.outcomes,monitoredNode,time)};
  },
  close(){flush(true);closed=true;listeners.clear();win.removeEventListener('storage',onStorage);}
 };
}
