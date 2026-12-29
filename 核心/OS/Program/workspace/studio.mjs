// AI-CHAIN: workspace.canvas -> core.rpc | Drafts follow the expert and target. A request owns an immutable model and reference.
import {modelMenuLabel} from '../../Client/Desktop/ui/model-ui.mjs';
import {applySidebarChatLayout} from '../../Client/Desktop/ui/chat-layout.mjs';
import {composerLayout} from '../../Client/Desktop/ui/composer-surface.mjs';
import {createEmptyChatIdentity} from '../../../../中枢/UI/role-identity.mjs';
import {artistAlias,artistName} from './artist-identity.mjs';
import {el,button} from './elements.mjs';
import {expertHeading,insertStyle} from './expert-heading.mjs';
import {acceptResult,domainId,artworkMentions,getGroup,gridAt,getVersion,resolveReference,reference,uid,underway} from './scene.mjs';
import {mentionToken,cardAddress,codeOf,referenceCode,jobNumber} from './address.mjs';
import {canvasModelGroups,canvasModelInfo,duplicateOrder,imageCapability,retrySource,usageNote} from './studio-status.mjs';
import {irisScene,bundle,refsOf,refKey,checkRefs,referenceImage,feedbackText,modes} from './image-workflow.mjs';
import {svg} from '../../Client/Desktop/ui/model-ui.mjs';
import {createIrisTurns,irisTimeline} from './iris-turn.mjs';
import {mountReceiptLog} from './receipt-log.mjs';
import {modelChoice,openModelPicker,openIrisModelPicker} from './model-picker.mjs';
import {createAgentSidebar} from '../../../../中枢/UI/agent-sidebar.mjs';

// The tool may inspect or draw from more images than the user attached.
// Old single turns marked implicit sources, while old batch orders did not.
export function userMessageReference(turn){
  if(!turn||turn.notice)return null;
  if(Object.hasOwn(turn,'userReference'))return turn.userReference||null;
  if(turn.automatic||turn.character||turn.batch)return null;
  return turn.reference||null;
}

// A pasted card number on its own is the canvas's copy-number shortcut.
// An ordinary sentence ending in a number must stay intact when sent.
export function composerMention(input){
  const token=mentionToken(input);
  return token&&(token.explicit||input.value.trim()===token.query)?token:null;
}

// Assigning textarea.value does not fire input. Clear only the acknowledged
// draft and remeasure immediately, even when the textarea keeps focus.
export function settleDraft(drafts,slot,value,current,input,layout){
  if(drafts[slot]!==value)return false;
  delete drafts[slot];
  if(input&&current===slot&&input.value===value){
    input.value='';
    input.scrollTop=0;
    layout?.();
  }
  return true;
}

export function createStudio(ctx){
  const {mark,request,run,redraw,flush,tell,receive}=ctx;
  let dock,text,send,log,link,hint,lookup,modelsButton,agentButton,modelLabel,composing=false,loading=false,options=[],fault='',epoch=0;
  let reading,blocked=false,model,access,pending,matched=[],picked=0,tokenAt=0;
  let heading,profile,inbox,inboxId,welcome,composerResize,layoutInput,layoutMessages,stopBatch,sidebar;
  const chatIdentity=()=>({...ctx.irisContact?.identity,name:displayName(),role:'conversation'});
  const userProfile=()=>{
    const profile=ctx.irisContact?.profile||{};
    return {...profile,name:ctx.userName?.()?.trim()||profile.name||'你'};
  };
  let tokenEnd=0,searchTerm='',scope;
  const key=s=>domainId+'/'+(s.reference?.artifactId||'generate');
  const displayName=()=>ctx.irisContact?.id?ctx.irisContact.identity.name:artistAlias(profile?.name);
  const label=r=>['@'+referenceCode(ctx.scene,r),r.name,r.versionId].filter(Boolean).join('  ');
  function sync(){
    const s=ctx.scene;
    if(!text||!s)return;
    s.drafts[key(s)]=text.value;layoutInput?.();mark();
  }
  function focus(){
    if(ctx.active()&&text?.isConnected)text.focus({preventScroll:true});
  }
  function applyTemplate(template){
    const s=ctx.scene;
    if(!text||composing||pending||iris.busy)throw Error('请先完成当前输入或任务');
    const ref=checkRefs(s,template.refs);
    const target=key({reference:ref});
    const source=key(s)===target?text.value:s.drafts[target]||'';
    const next=[source,template.prompt].filter(Boolean).join('\n');
    if(next.length>text.maxLength)throw Error('草稿空间不足，原文已保留');
    bind(ref,false);text.value=next;sync();redraw();focus();
  }
  function bind(ref,shouldFocus=true,append=false){
    if(append&&ref&&ctx.scene?.reference){
      const refs=refsOf(ctx.scene.reference);
      if(refs.some(r=>refKey(r)===refKey(ref))){focus();return;}
      ref=bundle([...refs,ref]);
    }
    const s=ctx.scene;
    if(!s||!text)return;
    const sentence=!s.reference&&ref&&shouldFocus?text.value:'';
    sync();s.reference=ref;
    text.value=s.drafts[key(s)]||'';
    if(sentence.trim()&&!text.value){text.value=sentence;sync();}
    else layoutInput?.();
    lookup.hidden=true;mark();redraw();
    if(shouldFocus)focus();
  }
  function select(m){
    model=m;ctx.scene.model=m?{profile_id:m.profile_id,model_id:m.model_id,config_revision:m.config_revision}:null;
    mark();redraw();
  }
  function addStyle(template,quick=false){
    if(!text||composing||text.disabled||text.readOnly){
      tell('请完成当前输入再加入模板');return;
    }
    const s=ctx.scene,slot=key(s),old=text.value,start=text.selectionStart,end=text.selectionEnd;
    const next=insertStyle(old,template,end,text.maxLength);
    if(!next){tell('草稿空间不足，原文已保留');return;}
    text.value=next.value;text.setSelectionRange(next.caret,next.caret);
    sync();lookup.hidden=true;redraw();focus();
    if(quick)return;
    tell('已加入草稿','撤回',()=>{
      if(s!==ctx.scene||key(s)!==slot||!text||text.value!==next.value||composing||text.disabled||text.readOnly){
        tell('草稿或目标已改变，保留当前内容');return;
      }
      text.value=old;text.setSelectionRange(start,end);sync();redraw();focus();
    });
  }
  // The drawing conversation owns a project-local chat choice. Never rebind Mira.
  const iris=createIrisTurns(ctx,binding=>{
    const next=options.find(m=>m.ready&&m.profile_id===binding.profile_id&&m.model_id===binding.model_id&&m.config_revision===binding.config_revision);
    if(!next)throw Error('模型列表已更新，未切换');
    select(next);
  });
  let chats=[],inherited='',agentLabel,mentionButton,smartAvailable=false;
  function agentMenu(){
    const s=ctx.scene,menuEpoch=epoch;
    return openIrisModelPicker(ctx,sidebar,agentButton,{
      title:displayName()+' · 对话模型',chats,inherited,
      canApply:()=>ctx.scene===s&&!iris.busy&&!pending&&epoch===menuEpoch,
      onApply:(id,params)=>{
        s.irisModel=id;
        if(params)s.irisParams=params;else delete s.irisParams;
        mark();controls();focus();
      }
    });
  }
  function modelMenu(){
    const rows=[],s=ctx.scene,menuEpoch=epoch;
    if(fault)rows.push(el('small','ws-request',fault));
    for(const group of canvasModelGroups(options)){
      const header=el('div','ws-model-group');
      header.append(el('span','',group.title),el('small','',String(group.models.length)));
      rows.push(header);
      for(const m of group.models){
        const capability=imageCapability(m,ctx.scene);
        const info=capability.kind==='unverified'&&!m.image_model&&!m.managed&&!m.default?
          {...capability,label:'能力未确认',detail:'该连接未声明生图能力。仅在服务商明确支持时选择。'}:capability;
        const line=canvasModelInfo(m);
        const secondary=[m.name&&m.name!==m.model_id&&m.model_id,line].filter(Boolean).join(' · ');
        const choice=modelChoice(m.name||m.model_id,secondary,model===m,()=>{
          ctx.dismiss(true);
          if(s===ctx.scene&&!iris.busy&&!pending&&epoch===menuEpoch&&m.ready){select(m);focus();}
        });
        choice.dataset.capability=info.kind;choice.dataset.profileId=m.profile_id;
        choice.disabled=!m.ready;
        choice.dataset.search=group.title+' '+m.model_id;
        choice.dataset.tip=[m.source,m.name!==m.model_id&&m.name,m.model_id,line,info.detail].filter(Boolean).join('\n');
        choice.append(el('small','ws-model-state surface-model-meta',info.label));
        rows.push(choice);
      }
    }
    openModelPicker(ctx,sidebar,modelsButton,{title:displayName()+' · 生图模型',rows,actions:[
      ['刷新模型列表',()=>load(true)],
      ...(access?[[access.enabled?'暂停本项目绘图':'允许本项目绘图',async()=>{
        const s=ctx.scene;
        await request('setImageAccess',{enabled:!access.enabled,revision:access.revision});
        if(s===ctx.scene&&dock)await load();
      }]]:[])]});
  }
  async function load(refresh=false){
    const stamp=++epoch,s=ctx.scene;
    if(ctx.viewport.querySelector('.ws-model-list'))ctx.dismiss(true);
    loading=true;fault='';render();
    try{
      const result=await request('models',refresh===true?{refresh:true}:{});
      if(stamp!==epoch||s!==ctx.scene)return;
      // An updated renderer may be talking to the previous Go process.
      // A project with no configured chat models still has the Iris protocol.
      smartAvailable=Array.isArray(result.iris_models);
      inherited=result.iris_default||'';
      access=result.access;options=result.models||[];chats=smartAvailable?result.iris_models:[];
      profile=result.expert;heading?.update(profile,result.expert_note);
      model=options.find(m=>m.profile_id===s.model?.profile_id&&m.model_id===s.model?.model_id);
      if(!model&&!s.model){
        const suggested=canvasModelGroups(options).flatMap(g=>g.models);
        model=options.find(m=>m.default&&m.ready)||suggested.find(m=>m.image_model&&m.ready&&!/(?:-upscale|-超分)$/i.test(m.model_id));
      }
      // Persist the first real binding too. A replaced credential/config is a new choice.
      if(model?.ready&&!s.model?.config_revision){
        s.model={profile_id:model.profile_id,model_id:model.model_id,config_revision:model.config_revision};
        mark();
      }else if(model&&s.model?.config_revision!==model.config_revision)model=null;
      fault=!model&&s.model?'原连接或报价已更改，请重新选模型':result.catalog_incomplete?'部分账号模型暂未同步，可刷新重试':model?'':result.reason||'';
    }catch(e){if(stamp===epoch){smartAvailable=false;model=null;options=[];chats=[];fault=e.message;}}
    finally{if(stamp===epoch){loading=false;redraw();}}
  }
  function activeDuplicate(s){
    return duplicateOrder(s,text.value.trim(),s.reference);
  }
  function controls(){
    if(!dock)return;
    const s=ctx.scene,r=s.reference;
    const caption=loading?'读取中':model?.ready?modelMenuLabel(model.name||model.model_id):s.model?'重新选择':'选择模型';
    if(modelLabel.textContent!==caption)modelLabel.textContent=caption;
    modelsButton.setAttribute('aria-label','生图模型 · '+caption);
    if(s.reference)link.title='引用此版本。支持看图的对话模型可读取预览';
    const tip=model?[model.source,model.model_id,canvasModelInfo(model),imageCapability(model,s).detail].filter(Boolean).join('\n'):fault||'查看模型';
    if(modelsButton.dataset.tip!=='生图模型 · '+tip)modelsButton.dataset.tip='生图模型 · '+tip;
    const thinking=iris.thinking,waiting=!!pending||iris.busy;
    const series=iris.progress;
    stopBatch.hidden=!series;
    if(series){
      const count=series.done+(series.total?' / '+series.total:' 张');
      stopBatch.textContent=count+' · 停止'+(series.total?'这批':'连续生成');
    }
    agentButton.disabled=loading||waiting||!smartAvailable;
    modelsButton.disabled=loading||waiting;
    const current=chats.find(m=>m.id===(s.irisModel||inherited));
    const chatName=loading?'读取中':current?modelMenuLabel(current.name||current.model||current.id):s.irisModel||inherited?'重新选择':'角色默认';
    if(agentLabel.textContent!==chatName)agentLabel.textContent=chatName;
    agentButton.dataset.tip=displayName()+' · 对话模型 · '+(s.irisModel?'':'跟随角色 · ')+chatName;
    agentButton.setAttribute('aria-label',agentButton.dataset.tip);
    mentionButton.disabled=waiting||composing;
    text.setAttribute('aria-label','发消息给 Iris');
    text.placeholder='告诉 '+displayName()+' 你的想法';
    let warning='';
    if(!loading){
      if(refsOf(r).some(ref=>!referenceImage(s,ref)))warning='参考图已不在画布，请恢复或重新选择。';
      else if(s.jobs.some(j=>j.recordUnavailable))warning='绘图记录未能核对，已暂停本画布的新提交。原图和草稿已保留。';
      else if(activeDuplicate(s))warning='原任务尚未确认结束，请先查询原任务。';
      else if(!smartAvailable)warning=access?'重启 Aieyra OS 后可与 Iris 聊天。草稿会保留。':'暂时读不到模型，请重试。';
      else if(!chats.length)warning='请先在设置中连接对话模型。';
      else if((s.irisModel||inherited)&&!current)warning='请给 Iris 重新选择对话模型';
    }
    blocked=!!warning;
    if(!blocked&&!loading&&access?.enabled===false)warning='本项目已暂停绘图，仍可与 Iris 对话。';
    hint.hidden=!warning;
    if(hint.dataset.warning!==warning){
      hint.dataset.warning=warning;hint.textContent=warning;
      if(!smartAvailable&&!loading)hint.append(button('重试',run(load)));
      const unreadable=s.jobs.find(j=>j.recordUnavailable);
      if(unreadable)hint.append(button('重新读取',run(()=>control(unreadable,'status'))));
    }
    send.disabled=!thinking&&(loading||blocked||!text.value.trim()||waiting||composing);
    const name=thinking?'停止回复':'发送消息';
    send.setAttribute('aria-label',name);send.title=thinking?name:name+' · Enter 发送，Shift + Enter 换行';
    send.dataset.stop=String(thinking);
  }
  function choose(index){
    const row=matched[index];
    if(!row||!text||lookup.hidden)return;
    const current=composerMention(text);
    if(!current||current.start!==tokenAt||current.end!==tokenEnd||current.query!==searchTerm){
      lookup.hidden=true;focus();return;
    }
    text.setRangeText('',tokenAt,tokenEnd,'end');lookup.hidden=true;
    if(row.clearScope){scope=null;sync();redraw();focus();return;}
    if(row.ref){
      // A mention edited inline belongs to the sentence being written. Keep
      // the original draft in its own slot and never overwrite a target draft.
      const sentence=text.value,caret=text.selectionStart;
      try{bind(row.ref,true,true);}catch(e){tell(e);sync();return;}
      if(!text.value&&sentence.trim()){
        text.value=sentence;text.setSelectionRange(caret,caret);sync();controls();
      }
      return;
    }
    if(row.folder){
      const f=getGroup(irisScene(ctx.scene),row.folder);if(!f)return;
      scope=f.containerId;
      redraw();
      // Keep the composer stationary so a second @ can immediately pick a member.
    }
    sync();controls();focus();
  }
  function search(){
    if(!text||composing)return;
    const token=composerMention(text);
    if(!token){lookup.hidden=true;matched=[];return;}
    tokenAt=token.start;tokenEnd=token.end;searchTerm=token.query;
    const space=irisScene(ctx.scene),folder=getGroup(space,scope);
    matched=artworkMentions(space,searchTerm,40,folder?.containerId);
    if(folder){
      if(!searchTerm)matched.push({clearScope:true,label:'返回全部图片 · '+folder.name});
    }else{
      const needle=codeOf(searchTerm);
      const folders=space.folders.filter(f=>cardAddress(space,f).startsWith(needle)||f.name.toUpperCase().includes(needle))
        .slice(0,matched.length?12:40).map(f=>({folder:f.containerId,
          label:cardAddress(space,f)+'  '+f.name+'  '+f.ids.length+' 张'}));
      matched=[...folders,...matched].slice(0,40);
    }
    if(!token.explicit&&!matched.length){lookup.hidden=true;return;}
    picked=0;lookup.hidden=false;
    lookup.replaceChildren(...matched.map(({ref,label},i)=>{
      const code=ref&&referenceCode(ctx.scene,ref);
      const b=button(ref?[code,code===label?'':label,ref.name,ref.versionId].filter(Boolean).join('   '):label,()=>choose(i));
      if(ref&&i<8){
        b.title=feedbackText(referenceImage(ctx.scene,ref))||label;
        const img=el('img','ws-reference-image');img.alt='';img.draggable=false;b.prepend(img);
        request('preview',{file:ref.file}).then(({url})=>{if(img.isConnected)img.src=url;}).catch(()=>img.remove());
      }
      b.classList.toggle('picked',!i);return b;
    }));
    if(!matched.length)lookup.append(el('small','','没有匹配的图片'));
  }
  function acknowledge(job){
    iris.notify(job);
    if(!pending||pending.id!==job.id)return;
    const s=ctx.scene,d=pending;
    if(!d.retry&&d.scene===s&&job.state!=='failed'&&settleDraft(s.drafts,d.key,d.value,key(s),text,layoutInput))mark();
    pending=null;
  }
  async function submit(reissueOf){
    if(!dock||pending||iris.busy||loading||composing)return;
    if(!reissueOf&&send.disabled)return;
    if(!reissueOf){
      // A precise address is consumed when the user selects a reference.
      // Never send an unbound placement as a paid text-only request.
      const unresolved=/(?:^|[^\p{Script=Latin}\p{N}._%+-])@(?:-?[a-z]{1,7}-?\d+#\d*|[ac]-\d*)/iu.test(text.value.normalize('NFKC'));
      if(unresolved||(!lookup.hidden&&mentionToken(text)?.explicit)){
        focus();search();tell('请先选择参考图或删除未确认的引用');return;
      }
    }
    if(!reissueOf){
      const s=ctx.scene,slot=key(s),value=text.value;
      if(!value.trim()||s.reference&&!resolveReference(s,s.reference))return;
      sync();
      return iris.send(value,()=>{
        if(s!==ctx.scene||!settleDraft(s.drafts,slot,value,key(s),text,layoutInput))return;
        mark();
        if(text&&key(s)===slot&&!text.value){lookup.hidden=true;controls();}
      });
    }
    if(access?.enabled===false||!model?.ready)throw Error('请先启用绘图并选择可用的图像模型');
    if(ctx.scene.jobs.some(j=>j.recordUnavailable))throw Error('请先核对本画布的绘图记录');
    const s=ctx.scene,prior=reissueOf?retrySource(s,reissueOf):null;
    const ref=prior?prior.reference:s.reference,prompt=prior?prior.prompt:text.value.trim();
    if(!prompt||!prior&&activeDuplicate(s))return;
    if(ref&&!model.edit)throw Error('当前模型仅支持文生图，原图已保留');
    if(ref&&!resolveReference(s,ref))throw Error('原图已移出画布，请重新选择参考图');
    if(!prior)sync();
    const point=ref?resolveReference(s,ref):ctx.artist.firstSlot();
    const bound=ref?{...ref,placementId:point.placementId,worldXY:[point.x,point.y],regionId:point.domainId,
      coordAtSend:gridAt(point),addressAtSend:cardAddress(s,point),readFromCoord:gridAt(point)}:null;
    const position={x:point.x,y:point.y};
    if(!bound)position.origin={x:s.expert.x,y:s.expert.y};
    const job={id:uid('canvas'),model:{profile_id:model.profile_id,model_id:model.model_id,config_revision:model.config_revision},
      prompt,reference:bound,projectId:s.projectId,reissueOf:prior?.id,
      artifactId:ref?.artifactId||uid('art'),placementId:bound?.placementId||uid('pl'),position,coord:gridAt(point)};
    const token=pending={scene:s,id:job.id,key:key(s),value:text.value,retry:!!prior};
    controls();
    try{
      await flush();
      if(s!==ctx.scene||ctx.busy)return;
      const result=await request('submit',job);
      receive({projectId:s.projectId,job:result});
    }catch(e){
      if(s!==ctx.scene)return;
      // A transport loss may occur after reservation. Query the same id once, never submit another.
      let status;
      try{status=await request('status',{id:job.id,projectId:s.projectId});}catch{}
      if(status)receive({projectId:s.projectId,job:status});
      else{tell(e);if(dock)run(load)();}
    }finally{if(pending===token)pending=null;controls();}
  }
  async function control(j,action){
    const result=await request(action,{id:j.id,projectId:j.projectId});
    receive({projectId:j.projectId,job:result});
  }
  // A previous message owns its reference, including an explicit absence of one.
  // Check the destination before switching, so a failed restore changes no draft.
  function restoreMessage(scene,ref,value){
    if(scene!==ctx.scene||!text||composing||pending||iris.busy)return;
    if(text.value.trim()){tell('输入框已有草稿');return;}
    if(ref){
      if(refsOf(ref).some(r=>!referenceImage(scene,r))){
        tell('原参考图已不在画布上，请找回原图或复制消息文字');return;
      }
      const placement=resolveReference(scene,ref);
      if(!placement||placement.placementId!==ref.placementId||
         getVersion(scene,placement,ref.versionId)?.file!==ref.file){
        tell('原参考图已不在画布上，请找回原图或复制消息文字');return;
      }
    }
    const target=key({reference:ref});
    const saved=scene.drafts[target];
    if(target!==key(scene)&&saved?.trim()&&saved!==value){
      tell('目标已有草稿，原输入已保留');return;
    }
    bind(ref?{...ref}:null,false);
    text.value=value;sync();controls();focus();
    tell(ref?'已恢复原文和参考图，未发送':'已恢复原文，未附图，未发送');
  }
  function receipt(j,location,p){
    const s=ctx.scene,id=j.id,response=el('div','ws-job-actions');
    const dialogue=j.dialogue?j:s.irisTurns?.find(t=>t.orderId===id);
    const attached=userMessageReference(dialogue);
    const refs=attached?el('div','chat-canvas-links'):null;
    const visible=dialogue?.prompt??j.prompt??'绘图记录';
    const record={prompt:visible,turnId:dialogue?.id,batch:dialogue?.batch?.id,answer:dialogue?.brief||'',refs,actions:response};
    for(const r of refsOf(attached)){
      const code=referenceCode(s,r);
      const caption=['@'+(code||r.name||'图片'),r.versionId].filter(Boolean).join(' · ');
      const jump=button(caption,()=>ctx.locate(r,{reveal:true}),'quiet ws-old-ref');
      jump.title=label(r);jump.setAttribute('aria-label',jump.title);refs.append(jump);
    }
    if(j.recordUnavailable){
      record.answer='这条记录暂时不可用';
      response.append(el('small','ws-request',id),button('重新读取',run(()=>control(j,'status'))));
      return record;
    }
    if(j.dialogue){
      const legacy=j.state==='failed'&&j.reply?.includes('画布批次需要稳定的 canvas- 请求编号');
      record.answer=legacy?(smartAvailable?'上次消息未送达。恢复到输入框后可以重新发送。':'上次消息未送达，请先重启 Aieyra OS。'):
        j.brief||j.reply||'';
      if(j.status||j.state==='failed'&&!legacy){
        response.append(el('small','ws-request',j.status||j.reply));
        if(!j.status)record.answer='';
      }
      if(['failed','stopped','interrupted'].includes(j.state))
        response.append(button('恢复到输入框',()=>restoreMessage(s,attached,j.prompt),'ws-restore-draft'));
      return record;
    }
    const state=el('strong','ws-status'),actions=el('div','ws-ops');
    const status=el('div','ws-receipt-line');
    const source=el('small','ws-order-model',j.model?.model_id||'');
    source.title='本次使用 '+source.textContent;
    const code=jobNumber(s,j);
    const batch=dialogue?.batch;
    const count=refsOf(j.reference).length;
    const summary=[count?'用 '+count+' 张参考图生成':'生成图片',j.size?.replace('x',' × ')].filter(Boolean).join(' · ');
    const phase=underway(j)?'running':j.output?'completed':j.state==='cancelled'?'cancelled':j.state==='unknown'?'unknown':'failed';
    record.operation={id,call_id:id,member:'iris',tool:'image_gen',action:count?'edit':'generate',
      brief:summary,state:phase,started_at:j.started,preview:{
        state:phase,model:j.model?.model_id,requested:1,completed:j.output?1:0,error:j.error,
        images:j.output?[{name:code,width:j.output.width,height:j.output.height}]:[]
      }};
    if(dialogue?.review?.state==='unavailable')
      response.append(el('small','ws-request','本次未完成画面核对'));
    if(batch)source.textContent+=' · '+(batch.index+1)+(batch.total?'/'+batch.total:' · 持续生成');
    if(Number.isFinite(j.started)){
      const time=el('time','',new Date(j.started).toTimeString().slice(0,5));
      time.title=new Date(j.started).toLocaleString('zh-CN');source.append(' · ',time);
    }
    response.append(source);
    status.append(state);
    const footer=el('div','ws-event-foot');footer.append(status,actions);response.append(footer);
    const action=(title,fn)=>actions.append(button(title,run(fn)));
    const more=button('⋯',()=>{
      const count=Number.isSafeInteger(j.submitted)?'提交 '+j.submitted+' 次':'提交次数待核对';
      const rows=[el('small','ws-request',[j.model?.model_id,id,count,usageNote(j)].filter(Boolean).join('\n'))];
      if(j.restored)rows.push(el('small','ws-request','已从本机校验副本找回记录'));
      if(j.copyWarning)rows.push(el('small','ws-error','原记录已保存，未能更新本机副本'));
      if(j.error)rows.push(el('small','ws-error',j.error));
      if(j.state==='unknown'){
        rows.push(['从原回执恢复',()=>control(j,'recover')]);
        rows.push(['忽略此单',()=>{(s.ignored??={})[id]=true;mark();redraw();}]);
        const replacement=s.jobs.find(other=>other.reissueOf===id);
        if(replacement)rows.push(el('small','ws-request','已重新发起  '+replacement.id));
        else rows.push(['重新发起（可能再次计费）',()=>submit(j.id),'ws-danger',model?.model_id]);
      }
      rows.push(['恢复为草稿',()=>restoreMessage(s,attached,visible)]);
      ctx.popup(more,rows);
    },'ws-job-more');
    more.title='任务详情与更多操作';more.setAttribute('aria-label',more.title);
    if(j.output){
      if(!location){
        state.textContent='已完成，待放置';
        action('放到当前视口',()=>{
          const next=acceptResult(s,j,ctx.artist.firstSlot());
          if(next){mark();redraw();ctx.locate(reference(s,next),{reveal:true});}else tell('该作品无法放置，图片已暂存');
        });
      }else if(p){
        const ref={...reference(s,p),versionId:location.versionId,coordAtSend:j.coord};
        state.textContent='已完成 · '+cardAddress(s,p);
        action('定位',()=>ctx.locate(ref,{reveal:true}));
      }else state.textContent='已完成，原摆放已移除';
      if(j.accountingPending){
        state.textContent+='  用量待补记';
        action('补记原回执',()=>control(j,'recover'));
      }
    }else if(j.state==='cancelling'){
      state.textContent='已申请停止，等待服务确认';action('查询原任务',()=>control(j,'status'));
    }else if(underway(j)){
      state.textContent=(code?code+' · ':'')+(j.state==='queued'?'排队等待图像服务…':'正在生成…');
      action('停止',()=>control(j,'cancel'));
    }else if(j.state==='unknown'){
      state.textContent=s.ignored?.[id]?'已忽略，仍可查询':
        j.cancelRequested?'已申请停止，结果待核对':'请求可能已送达，结果待核对';
      action('查询原任务',()=>control(j,'status'));
    }else if(j.state==='persistence_failed'||j.state==='accounting_failed'){
      state.textContent='已生成，未能保存到项目';action('重试保存',()=>control(j,'recover'));
      if(j.savable)action('另选目录保存',async()=>{
        const copy=await request('rescue',{projectId:j.projectId,id:j.id});
        if(!copy.cancelled)tell('原图已另存至 '+copy.path+'，可稍后重试放入项目');
      });
    }else if(j.state==='cancelled')state.textContent='已停止';
    else if(j.state==='interrupted')state.textContent='发送前已中断，可从记录恢复草稿';
    else state.textContent=j.error||'此次未生成，已保留记录';
    actions.append(more);
    return record;
  }
  function render(){
    if(!dock)return;
    const s=ctx.scene,ref=s.reference;
    const folder=scope&&getGroup(irisScene(s),scope),refs=refsOf(ref);
    link.hidden=!ref&&!folder;
    const token=JSON.stringify([ref?.placementId,folder?.containerId,folder?.name,...refs.map(r=>{const img=referenceImage(s,r);return [refKey(r),r.name,!!img,feedbackText(img)];})]);
    if(link.dataset.ref!==token){
      link.dataset.ref=token;
      link.replaceChildren();
      if(folder)link.append(button(cardAddress(ctx.scene,folder)+' · '+folder.name+' ×',()=>{scope=null;redraw();focus();},'ws-scope'));
      for(const [i,r] of refs.entries()){
        const img=referenceImage(s,r),summary=feedbackText(img);
        const row=el('div','ws-ref-item');
        const jump=button((refs.length>1?(i+1)+' · ':'')+label(r)+(summary?' · '+summary:''),()=>ctx.locate(r,{reveal:true}));
        jump.title=label(r)+(summary?'\n'+summary:'');
        const clear=button('×',()=>{
          const remaining=refs.filter((_,index)=>index!==i);
          const draft=text.value;
          const next=bundle(remaining);
          if(next&&key(s)!==key({reference:next})&&draft&&s.drafts[key({reference:next})]){
            tell('下一张图片已有草稿，请先保留当前输入');return;
          }
          bind(next);
          if(next&&draft&&!text.value){text.value=draft;sync();controls();}
        });
        clear.title='移除参考图';clear.setAttribute('aria-label',clear.title+' '+referenceCode(s,r));
        if(img){
          const preview=el('img','ws-reference-image');preview.alt='';preview.draggable=false;
          jump.prepend(preview);
          request('preview',{file:r.file}).then(({url})=>{if(preview.isConnected)preview.src=url;}).catch(()=>{preview.hidden=true;});
        }
        row.append(jump,clear);link.append(row);
      }
    }
    const awaiting=s.jobs.filter(j=>j.output&&!s.placed?.[j.id]);
    inbox.hidden=!awaiting.length;
    if(awaiting.length){
      inbox.textContent='待放置 '+awaiting.length;
      inboxId=awaiting[0].id;
      inbox.title='前往待放置的作品，不会覆盖当前画面';
    }
    controls();log.update(irisTimeline(s));
    welcome.update(s.jobs.length||s.irisTurns?.length?null:chatIdentity());
  }
  function elapsed(id,seconds){
    const item=log?.item(id);
    if(item&&['running','submitting'].includes(item.dataset.state))item.querySelector('.ws-status').textContent=[jobNumber(ctx.scene,{id}),'正在生成 '+seconds+'s'].filter(Boolean).join(' · ');
  }
  function mount(region){
    iris.recover(ctx.scene);
    const toolsButton=button('',null,'ws-tools-toggle');
    toolsButton.setAttribute('aria-label','对话工具');
    toolsButton.dataset.tip='引用画布图片、选择模型或收起侧栏';
    toolsButton.append(svg('add'));
    agentButton=button('',run(agentMenu),'ws-agent-model');
    agentButton.setAttribute('aria-label','选择 Iris 对话模型');
    agentButton.setAttribute('aria-haspopup','menu');agentButton.dataset.tip='Iris 对话模型';
    modelsButton=button('',modelMenu,'ws-model');
    const selectors=el('div','ws-model-row');
    agentLabel=el('span');modelLabel=el('span');
    for(const [control,kind,name] of [[agentButton,'对话',agentLabel],[modelsButton,'生图',modelLabel]]){
      control.setAttribute('aria-expanded','false');
      control.append(el('small','',kind),name);
      selectors.append(control);
    }
    modelsButton.setAttribute('aria-haspopup','menu');
    heading=expertHeading(ctx,addStyle);heading.update(profile);
    inbox=button('',()=>log.reveal(inboxId),'ws-inbox');
    inbox.hidden=true;
    log=mountReceiptLog(receipt,reading,userProfile,chatIdentity);
    // Recompute the shared avatar column from this reader's local sizes.
    log.root.querySelector('.ws-log').classList.add('chat-viewport');
    hint=el('div','ws-hint');link=el('div','ws-ref');lookup=el('div','ws-search ws-glass');lookup.hidden=true;
    hint.setAttribute('role','status');
    const add=mentionButton=button('@',()=>{focus();text.setRangeText('@',text.selectionStart,text.selectionEnd,'end');sync();search();});
    let submitted=0;
    send=button('',()=>{
      if(iris.thinking){if(performance.now()-submitted>320)iris.stop();return;}
      submitted=performance.now();run(submit)();
    },'ws-primary');
    send.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7"/><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
    add.title='引用画布图片';add.setAttribute('aria-label',add.title);add.className='ws-mention';
    send.title='Enter 发送，Shift + Enter 换行';
    stopBatch=button('',()=>iris.stopRun(),'ws-batch-stop');stopBatch.hidden=true;
    stopBatch.title='停止本批后续出图，并请求取消本批正在生成的订单';
    // Layout follows Workspace across projects and detached windows. Keep it
    // out of project files, model settings and the movable portrait position.
    const widthKey='program:iris:sidebar';
    const shell=sidebar=createAgentSidebar(ctx.doc,{
      host:region,onLayout:ctx.fitControls,
      readWidth:async()=>(await ctx.api.chatLayerPreference?.({key:widthKey}))?.sidebarWidth,
      saveWidth:run(sidebarWidth=>ctx.api.chatLayerPreference?.({key:widthKey,sidebarWidth})),
      label:'与 '+displayName()+' 对话',greeting:'',inputLabel:'绘图要求',maxLength:24000,
      transcript:log.root,onCollapse:()=>ctx.artist.toggleChat(false),
      composeExtras:[stopBatch,inbox,lookup,hint,link],selectors,toolsButton,toolsBefore:[add],submit:send
    });
    dock=shell.root;dock.classList.add('ws-studio','iris-conversation');
    dock.dataset.canvasInput='';dock.dataset.surface='artist-chat';
    dock.addEventListener('contextmenu',event=>{
      const target=event.target.closest('.chat-name,.program-empty-identity');
      if(!target||!heading.label||target.closest('.user-text,[data-author="user"]'))return;
      event.preventDefault();event.stopPropagation();
      heading.show(target);
    });
    shell.collapse.classList.add('ws-fold');
    shell.collapse.dataset.canvasInput='';
    shell.composer.classList.add('ws-write');shell.row.classList.add('ws-send-row');
    welcome=createEmptyChatIdentity(ctx.doc);
    shell.welcome.replaceChildren(welcome.node);
    text=shell.input;text.classList.add('ws-artist-text');
    text.value=ctx.scene.drafts[key(ctx.scene)]||'';
    // Chromium can dispatch composition events without an IDL event-handler
    // property. Track the actual composition, even if Enter arrives as 229.
    text.addEventListener('compositionstart',()=>{composing=true;lookup.hidden=true;controls();});
    text.addEventListener('compositionend',()=>{composing=false;sync();controls();search();});
    text.oninput=e=>{
      if(e.isComposing)composing=true;
      sync();controls();search();
      if(e.inputType==='insertFromPaste'&&!composing&&!lookup.hidden&&matched.length===1&&
         matched[0].ref&&matched[0].exact)choose(0);
    };
    text.onkeyup=e=>{
      if(!lookup.hidden&&!composing&&['ArrowLeft','ArrowRight','End','Home'].includes(e.key))search();
    };
    text.onclick=()=>{if(!lookup.hidden)search();};
    text.onkeydown=e=>{
      if(e.isComposing||composing||e.keyCode===229)return;
      if(!lookup.hidden&&e.key==='Enter'&&!e.shiftKey&&!matched.length){
        e.preventDefault();lookup.hidden=true;tell('找不到引用，请检查编号或名称');return;
      }
      if(!lookup.hidden&&matched.length&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
        if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();choose(picked);return;}
        if(['ArrowUp','ArrowDown'].includes(e.key)){
          e.preventDefault();lookup.children[picked].classList.remove('picked');
          picked=(picked+(e.key==='ArrowUp'?-1:1)+matched.length)%matched.length;
          const b=lookup.children[picked];b.classList.add('picked');b.scrollIntoView({block:'nearest'});return;
        }
      }
      if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();run(submit)();}
    };
    // Scope the existing desktop composer to this panel without duplicate OS IDs.
    const surface={documentElement:dock,defaultView:ctx.win,get activeElement(){return ctx.doc.activeElement;},
      getElementById:id=>id==='message'?shell.input:shell.composer};
    layoutInput=()=>composerLayout(surface,{viewportHeight:shell.root.clientHeight,folded:true});
    layoutMessages=()=>{
      applySidebarChatLayout(dock.style,userProfile().sidebarChatLayout,dock.clientWidth);
      layoutInput();
    };
    for(const event of ['chat-profile-changed','os-theme-change'])ctx.doc.addEventListener(event,layoutMessages);
    composerResize=new ResizeObserver(layoutMessages);composerResize.observe(dock);
    composerResize.observe(region);
    text.addEventListener('focus',layoutInput);text.addEventListener('blur',layoutInput);
    layoutMessages();
    render();
    run(load)();
  }
  function release(){
    if(!dock)return;
    for(const event of ['chat-profile-changed','os-theme-change'])ctx.doc.removeEventListener(event,layoutMessages);
    composerResize.disconnect();composerResize=layoutMessages=layoutInput=null;
    if(ctx.viewport.querySelector('.ws-model-list'))ctx.dismiss();
    reading=log.suspend();sidebar.release();sidebar=null;
    welcome=null;
    ++epoch;dock=text=log=lookup=null;composing=false;
    stopBatch=null;
    link=send=hint=modelsButton=modelLabel=agentLabel=agentButton=mentionButton=heading=inbox=inboxId=null;matched=[];
  }
  return {mount,render,focus,bind,applyTemplate,acknowledge,elapsed,release,refresh(){if(dock)run(load)();},get name(){return profile?.name;},get dock(){return dock;},get blocked(){return blocked;},get thinking(){return iris.thinking;},
    escape(){
      if(lookup&&!lookup.hidden){lookup.hidden=true;return true;}
      if(sidebar?.toolsOpen){sidebar.showTools(false);return true;}
      return false;
    },
    reset(){scope=null;iris.reset();smartAvailable=false;chats=[];inherited='';++epoch;release();reading=null;pending=null;profile=null;options=[];model=null;access=null;blocked=false;loading=false;}
  };
}
