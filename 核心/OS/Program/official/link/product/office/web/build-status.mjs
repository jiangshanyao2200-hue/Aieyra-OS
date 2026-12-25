// Both surfaces use the same vocabulary. Missing data never means idle.
const results={passed:'通过',failed:'失败',expired:'需复验',cancelled:'已取消',interrupted:'已中断'};
const name=row=>row.kind==='build'?'构建':row.observation?.phase==='publishing'?'发布快照':'回放 '+row.scene;
export function buildStatus(queue){
  if(!queue||queue.state==='unavailable')return {text:'暂时无法核对',tone:'unknown'};
  const running=queue.jobs.filter(job=>job.started),waiting=queue.jobs.length-running.length;
  const last=queue.last||queue.recent?.[0];
  if(queue.jobs.length){
    const parts=[...running.map(name),waiting&&waiting+' 项排队'].filter(Boolean);
    return {text:parts.join(' · '),tone:'busy'};
  }
  if(!last)return {text:'空闲',tone:'idle'};
  const phase=last.observation?.phase;
  const publication=phase==='published'?' · 已发布':phase==='collected'?' · 待汇总':'';
  return {text:'上次'+name(last)+' '+(results[last.result]||'待核对')+publication,at:last.ended,
    tone:['passed','cancelled'].includes(last.result)?'idle':'warning'};
}
