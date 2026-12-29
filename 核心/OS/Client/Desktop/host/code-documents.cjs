// AI-CHAIN: code.canvas -> desktop.ipc | Project-bound single-document review. | partners | partners.navigation
// AI-CHAIN: desktop.ipc -> core.rpc | Submit only an approved version to the current project. | partners | partners.navigation
'use strict';
const {randomUUID}=require('node:crypto');
const drafts=new WeakMap();
const actions=new Set(['document_status','document_read','document_list','document_search','document_preview','document_apply','document_receipt','document_discard','document_proposal','document_proposal_discard']);
const expired=()=>Error('此预览已失效，请重新查看改动');
const requireString=(value,limit,empty=false)=>{
  if(typeof value!=='string'||(!value&&!empty)||Buffer.byteLength(value)>limit)throw Error('文档参数无效或超出范围');
  return value;
};
function pathOf(value){
  const name=requireString(value,2048);
  if(/[:\\\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(name)||name.split('/').some(v=>!v||v==='.'||v==='..'))throw Error('请从已关联的项目选择文件');
  return name;
}
function discard(sender,draft=drafts.get(sender)){
  if(!draft||drafts.get(sender)!==draft)return;
  clearTimeout(draft.timer);drafts.delete(sender);
}
async function documentRequest({p,navigate,check,sender,owner,dialog,offscreen}){
  const op=p.action;
  if(!actions.has(op))throw Error('未知文档操作');
  if(op==='document_discard'){
    const pending=drafts.get(sender);
    if(pending?.id===p.preview_id)discard(sender,pending);
    return {discarded:true};
  }
  const selection=await check();
  const status=await navigate('status');
  await check();
  const binding=status.binding;
  const last=drafts.get(sender);
  if(last&&(last.input.binding!==binding||last.selection!==selection||!status.read_content))discard(sender,last);
  if(op==='document_status')return {connected:!!status.connected,read_content:!!status.read_content,
    name:status.name,binding,selection,revision:status.revision,files:status.files};
  if(!status.connected||!status.read_content||!binding)throw Error('请先授权读取当前项目正文');
  if(!selection||p.selection!==selection||binding!==p.binding)throw Error('项目或权限已变化，请重新打开文件');
  if(op==='document_receipt'){
    if(!/^[a-f0-9]{64}$/.test(requireString(p.expected_sha,64)))throw expired();
    return navigate(op,{binding,path:pathOf(p.path),expected_sha:p.expected_sha,request_id:requireString(p.request_id,110)});
  }
  if(op==='document_proposal')return navigate(op,{binding});
  if(op==='document_proposal_discard'){
    const proposal_id=requireString(p.proposal_id,192);
    if(last?.input.proposal_id===proposal_id)discard(sender,last);
    return navigate(op,{binding,proposal_id});
  }
  if(op==='document_read')return navigate(op,{binding,path:pathOf(p.path),expected_sha:requireString(p.expected_sha??'',64,true)});
  if(op==='document_list'||op==='document_search')return navigate(op,{binding,query:requireString(p.query??'',128,op==='document_list'),
    cursor:requireString(p.cursor??'',4096,true),ranked:op==='document_search'&&p.ranked===true});
  if(op==='document_preview'){
    discard(sender);
    const dependencies=p.dependencies??[];
    if(!Array.isArray(dependencies)||dependencies.length>32)throw Error('请检查依赖范围');
    const input={binding,path:pathOf(p.path),version:requireString(p.version,256),text:requireString(p.text,524288,true),
      buffer_revision:requireString(p.buffer_revision,100),dependencies:dependencies.map(d=>({path:pathOf(d.path),sha256:requireString(d.sha256,64)}))};
    if(p.proposal_id)input.proposal_id=requireString(p.proposal_id,192);
    const preview=await navigate(op,input);
    await check();
    const until=Math.min(Date.now()+600000,Date.parse(preview.expires_at));
    if(!preview.preview_id||preview.binding!==binding||preview.path!==input.path||!(until>Date.now()))throw expired();
    const entry={id:preview.preview_id,input,selection,until,request:randomUUID(),confirming:false};
    discard(sender);
    drafts.set(sender,entry);
    entry.timer=setTimeout(()=>discard(sender,entry),until-Date.now());
    entry.timer.unref?.();
    return {...preview,request_id:entry.request};
  }
  // Never accept a renderer-provided approval, payload or replacement scope.
  const item=drafts.get(sender);
  const current=()=>item&&item===drafts.get(sender)&&item.id===p.preview_id&&
    item.request===p.request_id&&item.until>Date.now()&&item.input.binding===binding&&item.selection===selection;
  if(!current()||item.confirming)throw expired();
  if(offscreen||process.env.AIEYRA_DEMO_SCENE||process.env.AIEYRA_UI_PROBE||process.env.AIEYRA_AIDEBUG_PROBE)throw Error('演示与观察窗口不可写入项目');
  item.confirming=true;
  try{
    const verified=await navigate('document_preview',item.input);
    await check();
    if(!current()||verified.preview_id!==item.id)throw expired();
    const decision=await dialog.showMessageBox(owner,{type:'question',title:'Code · 保存文件',
      message:'将预览中的改动保存到「'+status.name+'」？',
      detail:item.input.path+'\n'+(item.input.proposal_id?'来自 Aria 的提案。':'')+'仅写入这一份文件。提交前将再次核对文件和关联入口的版本。',
      buttons:['取消','保存这份改动'],defaultId:0,cancelId:0,noLink:true});
    if(decision.response!==1)return {cancelled:true};
    return await check.commit(selection,()=>{
      if(!current())throw expired();
      discard(sender,item);
      return navigate('document_apply',{...item.input,approved:true,preview_id:item.id,request_id:item.request});
    });
  }finally{item.confirming=false;}
}
module.exports={documentRequest,discard};
