// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: native-chat
// Regions: createProgramOverlayBridge; programShellCall
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/program-agent-overlay.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const { ownedPrograms, partnerFor } = require('../../../Contracts/program-partners.cjs');
// Native overlay requests are already authenticated against the visible frame.
// Resolve the persistent program binding again before reading private originals.
function createProgramOverlayBridge({conversation,attachment,emit,homeRead,assertLive=null}){
 const check=r=>{if(r?.ok===false)throw Error(r.error||'程序操作未完成');return r;};
 return async p=>{
  const guard=assertLive?assertLive(p):null;
  const ensureCurrent=()=>{
   guard?.();
   if(p.isCurrent&&!p.isCurrent())throw Error('程序页面已切换，请重试');
  };
  ensureCurrent();
  if(p.program==='home'){
   if(!homeRead)throw Error('此窗口没有首页会话');
   const result=await homeRead(p);
   ensureCurrent();
   return result;
  }
  const room=p.project_id&&p.program==='workspace'?{program:'workspace',project_id:p.project_id}:{program:p.program};
  const binding=check(await conversation({action:'program',...room}));
  ensureCurrent();
  if(!binding.session||binding.session.id!==p.task_id)throw Error('程序会话所属身份已变化');
  const id=p.task_id;
  const finish=async promise=>{const result=await promise;ensureCurrent();return result;};
  if(p.action==='retry_chat'){
   if(p.id&&p.id!==id)throw Error('请由主角色继续原任务');
   if(p.generation!==undefined&&(!Number.isSafeInteger(p.generation)||p.generation<=0))throw Error('重试代次无效');
   return finish(conversation({action:'retry_chat',id,generation:p.generation,attempt:p.attempt,...room}));
  }
  if(p.action==='document_read'||p.action==='document_state')return finish(conversation({action:p.action,id,document_id:p.id,operation:p.operation,expected_revision:p.expected_revision}));
  if(p.program==='workspace'&&p.action==='jobs')return finish(conversation({action:'program_image_jobs',id}));
  if(p.program==='workspace'&&p.action==='job_control')return finish(conversation({action:'program_image_control',id,jobId:p.jobId,operation:p.operation}));
  if(p.action==='attachment'){
   if(!['imageLibrary','attachmentMedia'].includes(p.method))throw Error('此侧栏只允许预览所属附件');
   return finish(attachment({id,method:p.method,args:p.args||{}}));
  }
  if(p.action==='references')return finish(conversation({action:'program_references',id,project_id:room.project_id,projectId:p.projectId,referenceId:p.referenceId,listOnly:p.listOnly===true}));
  if(p.action==='chat_page')return finish(conversation({action:'chat_page',id,kind:'conversation',before:String(p.before||''),limit_rounds:20}));
  if(p.action==='history')return finish(conversation({action:'history',id,page:p.page,before:p.before,limit:p.limit,query:p.query}));
  if(p.action==='history_receipt')return finish(conversation({action:'history_receipt',id,entry_id:p.entry_id,input_offset:p.input_offset,output_offset:p.output_offset}));
  if(p.action==='receipt')return finish(p.entry_id?conversation({action:'history_receipt',id,entry_id:p.entry_id,input_offset:p.input_offset,output_offset:p.output_offset}):conversation({action:'receipt',id,call_id:p.id,receipt_generation:p.receipt_generation,receipt_version:p.receipt_version,input_offset:p.input_offset,output_offset:p.output_offset}));
  if(p.action==='terminal_read')return finish(conversation({action:'terminal_read',id,call_id:p.call_id,receipt_generation:p.receipt_generation,offset:p.offset}));
  if(p.action==='image')return finish(conversation({action:'image',id,image_id:p.image_id}));
  if(p.action==='program_projection')return finish(conversation({...p,action:'program_projection',id}));
  if(p.action==='files'){
   if(!binding.configured)throw Error('请从右上角选择此程序的模型');
   const paths=p.paths||[],files=p.files||[];
   if(!Array.isArray(paths)||!Array.isArray(files)||paths.length+files.length>10)throw Error('每次最多添加 10 个附件');
   const attachments=[],receipts=[];let total=0;
   const collect=result=>{check(result);attachments.push(...result.attachments||[]);receipts.push(...result.receipts||[result.receipt].filter(Boolean));};
   for(const file of files){total+=file.bytes?.byteLength||0;if(total>64*1024*1024)throw Error('附件合计最多 64 MiB');}
   for(const part of require('./file-drop-router.cjs').dropParts(paths,files,p.order)){
    const request=part.paths?{method:'stageAttachmentPaths',args:part}:{method:'stageFileBytes',args:part.file};
    collect(await attachment({id,...request}));ensureCurrent();
   }
   ensureCurrent();
   emit({action:'files',task_id:id,core_epoch:p.core_epoch,...(room.project_id?{project_id:room.project_id}:{}),text:JSON.stringify({attachments,receipts})});return {ok:true};
  }
  throw Error('未知程序浮层操作');
 };
}
// The shell cannot select another program/contact/session. Resolve ownership on
// every call, including delayed attachment and model-menu submissions.
async function programShellCall({record,args,invoke,electron,config,registerDrop,halo=null}){
 const target=record.window.host;
 if(!target||target.isDestroyed()||record.placement!=='detached')throw Error('程序窗口已放回 OS');
 // A window's navigation key is distinct from its immutable Agent binding.
 // Code owns Mira's project room. Iris owns the conversation on the canvas.
 const programKind=record.kind==='hub'?'center':record.kind==='code'?'workspace':record.kind==='workspace'?'iris':record.kind;
 if(programKind==='coding'&&args.method==='chat_toggle'){record.window.webContents.send('plugin:event',{type:'chat-layer',action:'toggle'});return {ok:true};}
 const check=r=>{if(r?.ok===false)throw Error(r.error||'程序操作失败');return r;};
 const p=args.args||{};
 const projectId=record.projectId,revision=record.projectRevision||0,receiptLife=record.receiptLife||0,wasVisible=record.visible!==false;
 const assertWindow=()=>{
  if(record.window.host!==target||target.isDestroyed()||record.placement!=='detached'||record.destroying)throw Error('程序窗口已关闭');
 };
 const alive=(expected=projectId,version=revision)=>{
  assertWindow();
  if((record.kind==='code'||record.kind==='workspace')&&(expected!==record.projectId||version!==(record.projectRevision||0)))throw Error(record.kind==='code'?'编程项目已切换':'画布已切换');
 };
 const assertReadable=()=>{
  alive();
  if(wasVisible&&(record.visible===false||target.isMinimized?.()||(record.receiptLife||0)!==receiptLife))throw Error('记录所属窗口已隐藏、关闭或更新，请重新展开');
 };
 const project=record.kind==='code'&&projectId?{project_id:projectId}:{};
 const canvasCommand=(type,detail)=>{
  if(!record.visible||record.window.webContents.isDestroyed())throw Error('程序页面已隐藏');
  record.window.webContents.send('extension:canvasCommand',{type,detail});return {ok:true};
 };
 if(record.kind==='workspace'){
  if(args.method==='chat_toggle')return canvasCommand('toggle');
  if(args.method==='workspaceCanvas'&&p.action==='iris_usage'&&projectId&&p.projectId===projectId){
   const result=check(await invoke('workspaceCanvas',{action:'iris_usage',projectId},target,record.window.webContents));
   assertReadable();
   const {owner,summary,context}=result.value;
   return {ok:true,value:{owner,summary,context}};
  }
 }
 if(record.kind==='code'){
  if(p.project_id&&projectId!==p.project_id)throw Error('编程项目已切换');
  if(args.method==='codeMap'&&projectId&&p.id===projectId){
   if(String(p.action).startsWith('document_'))throw Error('请从 Code 编辑区访问源码');
   const result=await invoke('codeMap',p,target,record.window.webContents);
   alive();
   return result;
  }
  if(args.method==='canvasEvent'&&['code-activity','code-map-refresh','code-overlay-bounds'].includes(p.type))return canvasCommand(p.type,p.detail);
 }
 if(args.method==='foldedSurface'&&p.movePortrait){
  if(p.content?.program!==programKind)throw Error('浮层不属于此程序');
  if(record.kind==='code'&&p.content?.project_id&&p.content.project_id!==projectId)throw Error('编程项目已切换');
  alive();
  return record.programOverlay?.surface(p)||{ok:true,moved:false};
 }
 if(['sessionModelMenu','sessionUsageMenu','openModelSettings'].includes(args.method))return invoke(args.method,p,target);
 if(args.method==='account'&&['status','menu','dismiss_menu'].includes(p.action))return invoke('account',p,target);
 const call=p=>invoke('conversation',p,target).then(check);
 // The shell may bind Mira before the canvas announces its initial project.
 // Only this unscoped, read-only lookup can follow that first announcement.
 if(record.kind==='code'&&args.method==='conversation'&&p.action==='program'){
  const program=ownedPrograms(programKind).includes(p.program)?p.program:programKind;
  let result=await call({action:'program',program,...project});
  assertWindow();
  const first=record.projectId,version=record.projectRevision||0;
  if(!p.project_id&&!projectId&&first&&version===revision+1){
   result=await call({action:'program',program,project_id:first});
   alive(first,version);
  }else alive();
  return result;
 }
 const b=await call({action:'program',program:programKind,...project});
 const partnerKind=partnerFor(programKind)?.secondary||'';
 const pb=partnerKind&&partnerKind!==programKind?await call({action:'program',program:partnerKind,...project}).catch(()=>null):null;
 alive();
 const id=b.session?.id;
 const partnerId=pb?.session?.id;
 const ownedSet=new Set(ownedPrograms(programKind));
 const ownedSessionIds=new Set([id,partnerId].filter(Boolean));
 const ownedContactIds=new Set([b.contact?.id,pb?.contact?.id].filter(Boolean));
 const resolveOwnedId=()=>{
  const requested=p.id||id;
  if(!requested||!ownedSessionIds.has(requested))throw Error('会话不属于此程序');
  return requested;
 };
 const owns=()=>{if(!id||p.id&&p.id!==id)throw Error('会话不属于此程序');};
 if(args.method==='chatLayerPreference'){
  if(p.key!=='program:'+programKind+':'+(id||b.contact.id)&&!(record.kind==='code'&&p.key==='program:workspace:'+b.contact.id))throw Error('对话显示偏好不属于此程序');
  return invoke('chatLayerPreference',{key:p.key,open:p.open,position:p.position},target);
 }
 if(args.method==='conversation'){
  if(['program','program_open'].includes(p.action)){
   const targetProgram=p.program&&ownedSet.has(p.program)?p.program:programKind;
   if(record.kind==='code'&&p.action==='program_open'&&!projectId)throw Error('请先选择编程项目');
   const result=await call({action:p.action,program:targetProgram,...project});
   alive();return result;
  }
  if(p.action==='contacts')return [b.contact,...(pb?.contact?[pb.contact]:[])];
  if(p.action==='groups')return [];
  if(p.action==='models')return call({action:'models'});
  if(p.action==='session_model'){
   // The top bar can only change this program's current conversation. Core
   // checks its revision, including a switch back to the inherited model.
   if(!id||p.id!==id||typeof p.model_id!=='string'||!Number.isSafeInteger(p.revision)||p.revision<0)throw Error('请重新选择当前会话的模型');
   const result=await call({action:'session_model',id,model_id:p.model_id,revision:p.revision,...project});
   alive();return result;
  }
  if(programKind==='coding'&&p.action==='session_usage'&&p.id===b.binding?.scope_id){
   const result=await call({action:'session_usage',id:p.id});
   alive();return result;
  }
  if(p.action==='contact_avatar'){
   const cid=p.id&&ownedContactIds.has(p.id)?p.id:b.contact.id;
   const result=await call({action:p.action,id:cid});
   alive();return result;
  }
  if(p.action==='contact_update'&&ownedContactIds.has(p.id)&&Number.isInteger(p.expected_model_revision)&&p.expected_model_revision>=0&&Object.keys(p).every(key=>['action','id','model_id','model_unconfigured','expected_model_revision'].includes(key))){
   const result=await call(p);
   alive();return result;
  }
  if(!['snapshot','send','retry_chat','cancel','compact','draft_shared_load','draft_shared_save','session_usage','history','history_receipt','receipt','chat_page','human_reply','terminal_read','image','program_projection'].includes(p.action))throw Error('程序窗口不支持此会话操作');
  if(p.action==='cancel'&&(!Number.isSafeInteger(p.generation)||p.generation<=0))throw Error('请指定要停止的工作代次');
  const strictRead=['receipt','history_receipt','terminal_read','program_projection','image'].includes(p.action);
  if(strictRead)assertReadable();
  const targetId=resolveOwnedId();
  if(p.action==='send'||p.action==='draft_shared_save'){
   const result=await invoke('conversation',{...p,id:targetId,...project},target);
   alive();return result;
  }
  const result=await call({...p,id:targetId,...project});
  if(strictRead)assertReadable();else alive();
  return result;
 }
 if(args.method==='conversationAttachment'){
  owns();
  const result=await invoke('conversationAttachment',{...p,id},target);
  alive();return result;
 }
 if(args.method==='sessionModel'){
  if(programKind==='coding'&&p.id===b.binding?.scope_id){if(!id||p.target!==id)throw Error('模型目标不属于此程序');const result=await invoke('sessionModel',{...p,kind:'group'},target);alive();return result;}
  const targetId=resolveOwnedId();if(p.target&&p.target!==targetId)throw Error('模型目标不属于此程序');const result=await invoke('sessionModel',{...p,id:targetId,target:targetId,kind:'program'},target);alive();return result;
 }
 if(args.method==='builtinRole'&&programKind==='coding'&&p.builtin==='cota'&&['read','save'].includes(p.action)&&Object.keys(p).every(key=>['action','builtin','profile_version','model_version','model_id'].includes(key))){const result=await invoke('builtinRole',p,target);alive();return result;}
 if(args.method==='onboard'&&p.action==='pool'&&['view','thinking','context'].includes(p.op)){const result=await invoke('onboard',p,target);alive();return result;}
 if(args.method==='foldedSurface'){
  if(p.visible){
   if(p.content?.program!==programKind||p.content?.task_id!==(id||b.contact.id)&&!(record.kind==='code'&&p.content?.task_id===b.contact.id&&!p.content?.project_id))throw Error('浮层不属于此程序');
   if(record.kind==='code'&&p.content?.project_id&&p.content.project_id!==projectId)throw Error('编程项目已切换');
  }
  if(!record.programOverlay){
   const checkOverlay=(payload,expectedRevision)=>{
    if(record.window.host!==target||target.isDestroyed()||record.placement!=='detached'||record.destroying)throw Error('程序窗口已关闭');
    if(record.kind==='code'){
     if(payload?.project_id&&payload.project_id!==(record.projectId||''))throw Error('编程项目已切换');
     if(expectedRevision!==undefined&&expectedRevision!==(record.projectRevision||0))throw Error('编程项目已切换');
    }
   };
   const emit=value=>{
    if(record.window.host!==target||target.isDestroyed()||record.placement!=='detached'||record.destroying)return;
    if(record.kind==='code'&&value?.project_id&&value.project_id!==(record.projectId||''))return;
    target.webContents.send('extension:foldedAction',value);
   };
   record.programOverlay=require('./folded-overlay.cjs').createFoldedOverlay({electron,win:target,registerDrop,detachedComposer:true,blocked:()=>record.modal===true,
    theme:require('./window-theme.cjs').createWindowTheme(config),halo:halo||require('../../../Halo/runtime/settings.cjs').createHaloStore(config),
    onSystemMessage:text=>invoke('systemMessage',{text},target),
    onChatMaterial:p=>invoke('chatLayerPreference',p,target),
    onAction:value=>{
     try{checkOverlay(value);}catch(error){return {ok:false,error:error.message};}
     if(programKind==='center'&&value.action==='board_hint'&&record.window.webContents&&!record.window.webContents.isDestroyed()){
      try{const hint=JSON.parse(value.text||'null');if(hint&&typeof hint==='object')record.window.webContents.send('extension:hubBoardHint',{...hint,origin:hint.origin||'user_click'});}catch{}
     }
     emit(value);return {ok:true};
    },
    onRead:createProgramOverlayBridge({
     conversation:call,
     attachment:value=>invoke('conversationAttachment',value,target),
     emit,
     assertLive:payload=>{
      const snapRev=record.projectRevision||0;
      const snapLife=record.receiptLife||0;
      return ()=>{
       checkOverlay(payload,snapRev);
       if(record.visible===false||target.isMinimized?.()||(record.receiptLife||0)!==snapLife)throw Error('程序页面已切换，请重试');
      };
     }
    })});
  }
  alive();
  if(programKind==='center'&&record.window.webContents&&!record.window.webContents.isDestroyed()){
   record.window.webContents.send('extension:hubOverlayBounds',{visible:Boolean(p.visible&&p.content?.expanded),bounds:p.bounds||null,program:'center'});
  }
  return record.programOverlay.surface(p);
 }
 throw Error('程序窗口不支持此操作');
}
module.exports={createProgramOverlayBridge,programShellCall};
