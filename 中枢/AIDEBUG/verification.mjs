// Every non-exempt check contributes to the denominator exactly once.
// Blocked and expired evidence remain pending, never failures or successes.
export function verification(rows){
 const counts={pass:0,fail:0,blocked:0,expired:0,unknown:0};
 for(const {status} of rows){
  if(status==='na')continue;
  counts[Object.hasOwn(counts,status)?status:'unknown']++;
 }
 const {pass:passed,fail:failed,blocked,expired,unknown}=counts;
 const decided=passed+failed,pending=blocked+expired+unknown,total=decided+pending;
 return {passed,failed,blocked,expired,unknown,pending,total,decided,
  score:total?Math.round(100*passed/total):null,
  decidedPassRate:decided?Math.round(100*passed/decided):null};
}

// A failed prerequisite invalidates any downstream replay. Rank current
// observations before missing evidence, and avoid stale failure attribution.
export function nextCheck(rows){
 const order=['fail','blocked','expired','unknown'],risk=['blocking','high','medium','low'];
 const staticPrereq=row=>row.basis==='static'&&(row.status==='fail'||row.status==='blocked');
 const rank=row=>(staticPrereq(row)?0:100)+order.indexOf(row.status)*10+
  (row.basis==='static'?0:5)+(risk.includes(row.risk)?risk.indexOf(row.risk):4)+(row.firstBreak===row.id?-1:0);
 const item=rows.filter(r=>order.includes(r.status))
  .sort((a,b)=>rank(a)-rank(b)||String(a.id||'').localeCompare(String(b.id||'')))[0];
 if(!item)return null;
 const {id,scene,status,detail,phase,failureSource,captures}=item;
 const replay=typeof scene==='string'&&/^[a-z][a-z0-9-]*$/.test(scene);
 const mode=replay?'replay '+scene+' --isolated':id==='edition.integrity'?'edition all':id==='map.bindings'?'check':'status';
 return {id,status,scene:scene??null,reason:detail||({unknown:'尚无可用证据',expired:'证据已过期',blocked:'运行受阻',fail:'断言未通过'})[status],
  phase:status==='expired'?null:phase??null,source:status==='expired'?null:failureSource??null,
  capture:status==='expired'?null:captures?.[0]?.url??null,
  command:'node ./中枢/AIDEBUG/hub.mjs '+mode};
}
