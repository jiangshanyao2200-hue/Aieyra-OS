// The catalog tells us what the transport accepts. Only a successful local
// edit counts as evidence, scoped to the project and this exact connection.
export function imageCapability(model,scene){
  if(!model?.ready)return {kind:'unavailable',label:'不可用',detail:model?.reason||'请检查连接设置'};
  if(!model.edit)return {kind:'generate',label:'仅文生图',detail:'此连接未开放重绘'};
  const verified=scene.jobs.some(j=>j.projectId===scene.projectId&&j.reference?.file&&j.output?.sha256&&
    ['completed','accounting_failed'].includes(j.state)&&model.config_revision&&
    j.model?.config_revision===model.config_revision&&j.model.profile_id===model.profile_id&&j.model.model_id===model.model_id);
  return verified
    ?{kind:'used',label:'已用参考图',detail:'此项目已用该模型成功生成带参考图的作品'}
    :{kind:'unverified',label:'可带参考图',detail:'可选择画布作品或角色建模作为参考图'};
}

export function duplicateOrder(scene,prompt,reference){
  if(!prompt)return null;
  // An Iris order stores the model's rewritten description. A repeat of the
  // original message must stay blocked even if the next rewrite would differ.
  const pending=scene.jobs.filter(j=>j.reference?.artifactId===reference?.artifactId&&
    j.reference?.versionId===reference?.versionId&&(
      ['queued','submitting','prepared','cancelling','running','persistence_failed','accounting_failed'].includes(j.state)||
      j.state==='unknown'&&!scene.jobs.some(other=>other.reissueOf===j.id)));
  if(!pending.length)return;
  const orders=new Set(pending.map(j=>j.id));
  const prior=scene.irisTurns?.find(t=>orders.has(t.orderId)&&t.prompt?.trim()===prompt);
  return pending.find(j=>j.prompt===prompt||j.id===prior?.orderId);
}

// Reuse the same state words on a running card, the temporary slot and
// the collapsed expert. No artificial progress percentages.
export function orderLabel(job){
  if(job.recordUnavailable)return '记录待修复';
  if(job.state==='unknown')return '待核对';
  if(job.state==='persistence_failed')return '待保存';
  if(job.state==='accounting_failed')return '用量待补记';
  if(job.state==='cancelling')return '停止中';
  return job.state==='queued'?'排队中':'生成中';
}

// A transport receipt with zero counters is not a price statement. Some
// image gateways report per-request billing without reporting any tokens.
export function usageNote(job){
  if(job.accountingPending)return '用量待补记';
  const rows=Array.isArray(job.usage)?job.usage.filter(r=>r?.usage_reported===true):[];
  if(!rows.length)return job.submitted||job.output?'服务未提供用量，以账单为准':'';
  const ids=new Set();
  let input=0,output=0;
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  for(const row of rows){
    if(row.source_id&&ids.has(row.source_id))continue;
    ids.add(row.source_id);
    input+=count(row.input_tokens);output+=count(row.output_tokens);
  }
  if(!input&&!output)return '回执用量为 0，费用以账单为准';
  return '输入 '+input+'  输出 '+output+' tokens，费用以账单为准';
}

export function retrySource(scene,id){
  const prior=scene.jobs.find(j=>j.id===id);
  if(!prior||prior.state!=='unknown'||scene.jobs.some(j=>j.reissueOf===id))
    throw Error('原任务状态已改变，请先查看记录');
  return prior;
}

// The pool may include custom deployments with no reliable modality label.
// Keep those explicit choices accessible after the known image routes.
export function canvasModelGroups(options){
  const groups=new Map();
  const rank=m=>{
    const id=m.model_id.toLowerCase();
    const family=/^gpt-image-2\.6/.test(id)?0:/^gpt-image-2\.5/.test(id)?1:/^gpt-image-/.test(id)?2:3;
    return (/(?:-upscale|-超分)$/.test(id)?10:0)+family;
  };
  for(const m of options){
    const title=m.managed?'Eyra Workbench':m.source?'Aieyra · '+m.source:m.image_model?'生图模型':'其他已连接模型';
    const priority=m.managed?0:m.source?1:m.image_model?2:3;
    if(!groups.has(title))groups.set(title,{title,priority,models:[]});
    groups.get(title).models.push(m);
  }
  const sorted=[...groups.values()].sort((a,b)=>a.priority-b.priority||a.title.localeCompare(b.title,'zh-CN'));
  for(const g of sorted)g.models.sort((a,b)=>Number(b.ready)-Number(a.ready)||rank(a)-rank(b)||
    a.model_id.localeCompare(b.model_id,'en',{numeric:true}));
  return sorted;
}

export function canvasModelInfo(m){
  const tags=[];
  if(m.managed){
    tags.push(m.group||'自动分组');
    if(Number.isFinite(m.multiplier))tags.push(m.multiplier+'×');
  }
  if(/(?:-upscale|-超分)$/i.test(m.model_id))tags.push('超分');
  if(m.sizes?.length===1&&m.sizes[0]==='auto')tags.push('自动尺寸');
  else if(m.sizes?.includes('3840x2160'))tags.push('最高 4K');
  return tags.join(' · ');
}
