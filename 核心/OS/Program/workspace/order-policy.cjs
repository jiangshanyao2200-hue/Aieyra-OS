'use strict';
// A request id names an immutable order. Two inputs (the project chat and the
// artist) may also reach the desktop with two ids for the same unfinished work.
const {createHash}=require('node:crypto');
const running=new Set(['prepared','queued','running','submitting','cancelling']);
const needsReceipt=new Set([...running,'unknown','persistence_failed','accounting_failed']);
function sameModel(a,b){
  return !!a&&!!b&&a.model_id===b.model_id&&a.profile_id===b.profile_id&&a.config_revision===b.config_revision;
}
const related=r=>JSON.stringify((r?.related||[]).map(v=>[v.projectId,v.placementId,v.artifactId,v.versionId,v.file]));
// Older journals omit the size. This is their original Core default.
const orderSize=row=>row.size||'1536x1024';
function matchOrder(job,p){
  const a=job.reference,b=p.reference;
  if(orderSize(job)!==orderSize(p)||job.prompt!==p.prompt.trim()||job.artifactId!==p.artifactId||job.placementId!==p.placementId||
     job.coord!==p.coord||!sameModel(job.model,p.model)||a?.artifactId!==b?.artifactId||
     a?.versionId!==b?.versionId||a?.file!==b?.file||a?.placementId!==b?.placementId||
     related(a)!==related(b)||job.reissueOf!==p.reissueOf)throw Error('该请求号已用于其他工作，请核对原任务');
}
function verifyReceipt(job,reply){
  const c=reply?.canvas;
  if(reply?.batch_id!==job.id||!c||c.session_id!==job.owner.session_id||
     c.project_id!==job.projectId||c.target_artifact_id!==job.artifactId||
     c.actor_id!==job.owner.actor_id||c.region_id!==job.owner.region_id||c.coord_ref!==job.coord||
     (c.source_artifact_id??'')!==(job.reference?.artifactId??'')||
     (c.source_version_id??'')!==(job.reference?.versionId??'')||
     !sameModel(job.model,c.model_binding))
    throw Error('图片回执与原项目、作品、版本或模型不一致');
}
function intent(job){
  if(job.recordUnavailable)return {id:job.id,recordUnavailable:true};
  const r=job.reference;
  const source=r?[r.artifactId,r.versionId]:null;
  const key=createHash('sha256').update(JSON.stringify([job.prompt,source,related(r),orderSize(job)])).digest('hex');
  return {id:job.id,key,source:source&&JSON.stringify(source),state:job.state,reissueOf:job.reissueOf};
}
// Keep no image bytes or prompt text in the in-memory admission index.
// Only the serial writer may update it. Replay of the same id is handled first.
function checkAdmission(index,job,agent,turns=[]){
  const list=Array.isArray(turns)?turns:[];
  const next=intent(job);
  // Unreferenced requests have no source version to lock. Match the saved
  // user message as well, before accepting another tool-generated rewrite.
  const turn=agent&&!next.source&&list.at(-1);
  const original=turn?.orderId===job.id&&turn.prompt?.trim();
  const relatedIds=original?new Set(list.filter(t=>t?.orderId&&!t.reference&&t.prompt?.trim()===original).map(t=>t.orderId)):null;
  let previous;
  for(const saved of index.values()){
    if(saved.recordUnavailable)throw Error('此画布有绘图记录无法核对，暂未提交');
    if(next.reissueOf&&saved.id===next.reissueOf&&saved.state==='unknown'&&saved.key===next.key){
      previous=saved;continue;
    }
    if(next.reissueOf&&saved.reissueOf===next.reissueOf)
      throw Error('已重新发起，请核对 '+saved.id);
    if(saved.key!==next.key&&!(agent&&next.source&&saved.source===next.source)&&!relatedIds?.has(saved.id))continue;
    if(needsReceipt.has(saved.state)){
      if(saved.state==='unknown'&&saved.replacedBy)continue;
      throw Error('已有待处理的绘图任务，请先核对 '+saved.id);
    }
    if(agent&&saved.key===next.key&&saved.state==='completed'){
      const batch=turn?.batch;
      const earlier=batch?.generate&&list.find(t=>t?.orderId===saved.id&&t.batch?.id===batch.id&&t.batch.index<batch.index&&t.prompt?.trim()===original);
      if(!earlier)throw Error('已有相同重绘结果 '+saved.id+'，请核对原任务。如需再次重绘，请从画布发起');
    }
  }
  if(next.reissueOf&&(!previous||agent))throw Error('请先核对待确认的原任务');
}
function updateIndex(index,job){
  const entry=intent(job),old=index.get(entry.id);
  if(old?.replacedBy)entry.replacedBy=old.replacedBy;
  index.set(entry.id,entry);
  if(entry.reissueOf){
    const prev=index.get(entry.reissueOf);
    if(prev)prev.replacedBy=entry.id;
  }
}
module.exports={running,matchOrder,verifyReceipt,checkAdmission,updateIndex};
