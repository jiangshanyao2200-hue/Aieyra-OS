// AI-CHAIN: hub.replays -> hub.sensing | 离线合成时序逐点调用 observe，复验告警和正常样本隔离 | center | center.module-evidence
// Offline only. Run with node 中枢/AIDEBUG/health-replay.mjs.
// Each sequence owns fresh state. No desktop, profile or remote model is used.
import {pathToFileURL} from 'node:url';
import {observe} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';

// Mulberry32 + Box-Muller. Preserve the draw order of the calibration run,
// including the first sample drawn before applying a block's override.
function random(seed){
 let state=seed>>>0;
 function uniform(){
  state=(state+0x6D2B79F5)|0;
  let t=Math.imul(state^(state>>>15),1|state);
  t=(t+Math.imul(t^(t>>>7),61|t))^t;
  return ((t^(t>>>14))>>>0)/4294967296;
 }
 function normal(){
  let u=0,v=0;
  while(!u)u=uniform();
  while(!v)v=uniform();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
 }
 return {uniform,normal};
}

function alternating(seed,step){
 const {normal}=random(303+seed),s={};
 let alerts=0,watches=0;
 for(let i=0;i<300;i++){
  const centre=Math.floor(i/6)%2?13.5:7;
  step(s,'frame',Math.max(.5,centre*Math.exp(.07*normal())),10000+(i+1)*1500);
  if(i<16)continue;
  if(s.status==='alert')alerts++;
  if(s.status==='watch')watches++;
 }
 return {total:284,alerts,watches};
}

function mixed(seed,step){
 const {uniform,normal}=random(1001+seed),s={};
 let tp=0,fp=0,fn=0,tn=0,changedOnRejection=0,sincePositive=Infinity;
 const falseAlerts={earlyDrift:0,recovery:0,other:0};
 // Forty-eight half-hour blocks at simulated 3.75-second intervals.
 for(let i=0;i<48*480;i++){
  const mode=Math.floor(i/480)%8,j=i%480;
  let value=12+.7*normal(),positive=false,rising=false;
  if(mode===2)value=14.2+.8*normal();
  else if(mode===3){
   if(j>=100&&j<280){
    const delta=(j-100)/180*14;
    value=12+delta+.8*normal();
    positive=delta>=5.5;
    rising=delta>=2&&!positive;
   }else value=12+.7*normal();
  }else if(mode===5&&j>=160&&j<240){
   value=21.5+.9*normal();positive=true;
  }else if(mode===6&&(j%120===100||j%120===101)&&j<360){
   value=42+25*uniform();positive=true;
  }
  const before=s.samples?.slice()||[],ref=s.ref,ewma=s.ewma;
  const result=step(s,'frame',Math.max(2,value),100000+(i+1)*3750);
  if(result.anomaly&&(s.ref!==ref||s.ewma!==ewma||s.samples.length!==before.length||
      before.some((n,k)=>n!==s.samples[k])))changedOnRejection++;
  sincePositive=positive?0:sincePositive+1;
  // Every non-positive alert stays in the FP count. Break it down without
  // changing the labels or treating a watch as a hit.
  if(positive){
   if(s.status==='alert')tp++;else fn++;
  }else if(s.status==='alert'){
   fp++;
   if(rising)falseAlerts.earlyDrift++;
   else if(sincePositive<=12)falseAlerts.recovery++;
   else falseAlerts.other++;
  }else tn++;
 }
 const ratio=(n,d)=>Number((n/Math.max(1,d)).toFixed(4));
 return {total:tp+fp+tn+fn,tp,fp,tn,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),
  f1:ratio(2*tp,2*tp+fp+fn),falseAlerts,changedOnRejection};
}

export function replayHealth(seed,step=observe){
 return {seed,alternating:alternating(seed,step),mixed:mixed(seed,step)};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const run=seed=>replayHealth(seed);
 console.log(JSON.stringify({calibration:[0,1000].map(run),holdout:[7777,8888,31337,20261218].map(run)},null,2));
}
