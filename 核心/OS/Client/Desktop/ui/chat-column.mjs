// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat
// Regions: STRUCTURED; CLAMP_LINES; ICON; iconButton; setIcon; userTextFormat; paintUserText; paintDelivery; userActions; fitUser; HIDDEN_STATES; linkMessagePresentation; linkMessageGeneration; linkMessageAuthor; chatRounds; ARTIFACT_ICONS; FOLDER_ICON; setArtifactError; artifactChips; initial; chatAvatar; setupChatColumn; signatureOf
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/chat-column.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {bindThemeComponent,bindThemeGreeting,disposeThemeTree} from '../../../Theme/runtime/layout.mjs';
import {paintWorkLines} from './current-work.mjs';
// 聊天形态的聊天列（docs/UI设计知识库.md 形态 §4）：左上角起一条列，每条消息是头像、名字和正文；
// 光圈（#emergence）永远是列的最后一个，位置就是 Eyra 下一句回复的头像位。首屏保留最近 20 轮。
import {renderMarkdown} from './markdown.mjs';
import {el} from './views.mjs';
import {problemStatus} from './chat-status.mjs';
import {redactNoticeText} from './system-notices.mjs';
import {roleIdentity,createRoleRing,paintRoleRing,applyContactEffects} from '../../../../../中枢/UI/role-identity.mjs';
import {createThoughtView} from './thought-view.mjs';
import {createArchiveLayout,archiveCutoff} from './chat-history-layout.mjs';
import {animateUI,motionAllowed} from './motion.mjs';
import {isAskReplyMessage,messageInTurn,orderTurnReplies} from './turn-scope.mjs';
import {createWorkDisclosure} from './brief-projection.mjs';
import {createWorkTranscript} from './work-transcript.mjs';

// 用户消息（R64）：结构化粘贴（代码块、标题、列表、表格、引用）按 Markdown 排版，其余保留原换行；
// 长消息保留展开控件，正文沿用系统选字复制。
const STRUCTURED=/^\s*```|^ {0,3}#{1,6}\s+\S|^\s*(?:[-*+]|\d+[.)])\s+\S|^\s*\|.+\|\s*$|^\s*>\s?\S/m;
const CLAMP_LINES=8;
const ICON={
 expand:'<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
 collapse:'<path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5"/>',
};
function iconButton(name,label){
 const b=document.createElement('button');b.type='button';b.className='chat-action quiet';b.dataset.action=name;b.title=label;b.setAttribute('aria-label',label);
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[name]+'</svg>';return b;
}
function setIcon(button,name){button.querySelector('svg').innerHTML=ICON[name];}
export function userTextFormat(value){return STRUCTURED.test(String(value||''))?'markdown':'plain';}
function paintUserText(node,value,referenceText){
 const text=node.querySelector('.chat-text');node._raw=value;
 const refs=referenceText?.(value);
 renderUserText(text,refs?.text??value);
 node.querySelector('.chat-canvas-links')?.remove();
 if(refs){
  const links=document.createElement('div');links.className='chat-canvas-links';
  for(const ref of refs.links){
   const button=document.createElement('button');button.type='button';button.className='quiet';
   button.textContent=ref.label;button.title='在画布中定位';button.onclick=ref.open;links.append(button);
  }
  text.after(links);
 }
}
export function renderUserText(text,value){
 const markdown=userTextFormat(value)==='markdown';
 text.classList.toggle('user-md',markdown);
 text.classList.toggle('plain-cjk',!markdown&&/\p{Script=Han}/u.test(value));
 if(markdown){renderMarkdown(text,value);return;}
 text.classList.remove('markdown');
 if(text.textContent!==value||text.childElementCount){disposeThemeTree(text);text.textContent=value;}
}
function paintDelivery(node,e){
 node.dataset.delivery=e.delivery||'';
 let status=node.querySelector('.chat-send-status');
 // Terminal execution states belong to their original inputs.
 const state=e.state==='interrupted'||e.state==='cancelled'?e.state:e.delivery;
 const text=({cancelled:'已停止，原消息已保留',interrupted:'执行已中断，原消息已保留',unknown:'尚未确认是否收到，原消息已保留',prepared:e.rejected?'消息尚未发送，请检查后重试':''})[state]||'';
 if(!text){status?.remove();return;}
 if(!status){status=document.createElement('small');status.className='chat-send-status';node.querySelector('.chat-main').append(status);}
 status.textContent=text;status.dataset.delivery=state;
}
function userActions(node){
 const bar=document.createElement('span');bar.className='chat-actions';
 const expand=iconButton('expand','查看全部');
 expand.hidden=true;expand.setAttribute('aria-expanded','false');bar.append(expand);
 expand.onclick=()=>{const open=node.dataset.expanded!=='true';node.dataset.expanded=String(open);expand.setAttribute('aria-expanded',String(open));setIcon(expand,open?'collapse':'expand');expand.title=open?'收起':'查看全部';expand.setAttribute('aria-label',expand.title);};
 return bar;
}
function fitUsers(nodes){
 const measured=[];
 for(const node of nodes){
  const text=node.querySelector('.chat-text');
  if(!text||!node.isConnected||!text.clientWidth)continue;
  const style=getComputedStyle(text),lineHeight=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.8;
  measured.push({node,text,height:Math.round(lineHeight*CLAMP_LINES)+'px',clamped:text.scrollHeight>lineHeight*(CLAMP_LINES+.5)});
 }
 // 批量读取完再写，避免窄窗、字体改变或打开历史时每条消息触发一次重排。
 for(const {node,text,height,clamped} of measured){
  if(clamped&&text.style.getPropertyValue('--clamp-height')!==height)text.style.setProperty('--clamp-height',height);
  if(node.dataset.clamped!==String(clamped))node.dataset.clamped=String(clamped);
  const expand=node.querySelector('.chat-action[data-action=expand]');
  if(expand&&expand.hidden===clamped)expand.hidden=!clamped;
 }
}
const HIDDEN_STATES=new Set(['commentary','cancelled','failed','timed_out','interrupted','persistence_failed']);

// Only a host result with matching provenance has an internal reference tail.
// Keep its exact original available without applying text cleanup to replies.
// Chain chat / communication boundary: live consumers receive Brief only;
// the original dialogue remains available through explicit history/receipts.
// Update home, OS conversation and program-agent consumers together.
export function linkMessagePresentation(message,{history=false}={}){
 if(!history)return {text:String(message?.brief||'').trim()||(message?.kind==='result'?'交回协作结果':'同步协作进展'),brief:true};
 const text=String(message?.text||'');
 if(message?.kind!=='result'||!/^core-link-[a-f0-9]{64}$/.test(message.request||'')||!/^[a-f0-9]{32}$/.test(message.from||'')||!Number.isSafeInteger(message.sender_generation)||message.sender_generation<1)return {text};
 const tail='\n完整结果引用：instance='+message.from+' generation='+message.sender_generation;
 return text.endsWith(tail)?{text:text.slice(0,-tail.length),receipt:text}:{text};
}

export function linkMessageGeneration(message,actor){
 const generation=message.from===actor?message.sender_generation:message.to===actor?message.target_generation:0;
 return Number.isSafeInteger(generation)&&generation>0?generation:0;
}

// Released seats disappear from members, not from existing message identity.
// Core authors is bounded to this page/scope; do not infer execution authority
// from a historical author or substitute the current reader's role/avatar.
export function linkMessageAuthor(link,message){
 return (link?.members||[]).find(m=>m.id===message.from)||(link?.authors||[]).find(m=>m.id===message.from);
}

// 纯函数：从消息里取最近 limit 轮。用户的消息全部算（包括还在发送的），Eyra 只算给用户的、已完成的回复。
// 开场问候不是一条消息（它在 snapshot.greeting 里）：作为 Eyra 的一句话放进列里，不再等着被展示期消散。
// 它发生在第 after 轮结束之后，所以排在那一轮最后一条消息的后面。
// commentary：工作形态里传入当前轮次，本轮的过程正文也作为 Eyra 的普通消息列进来；任务结束后不再传，它们就从列里退场。
export function chatRounds(messages=[],pending=[],{limit=10,greeting=null,commentary=null,talk=[],pairedTurns=null}={}){
 const seen=new Set(),list=[];
  for(const m of [...messages,...pending]){
   if(!m?.id||seen.has(m.id))continue;seen.add(m.id);
   if(isAskReplyMessage(m))continue;
   if(m.from==='user'&&typeof m.text==='string')list.push({id:m.id,from:'user',text:m.text,at:m.at||'',state:m.state||'',delivery:m.delivery||'',attachments:m.attachments||[],generation:m.generation,origin:m.origin||''});
  // In a shared turn a cancellation belongs to the individual reply.
  // No partial output or private execution record enters its public status.
  else if(m.from==='matrix'&&m.to==='user'&&m.state==='cancelled'&&m.turn_id&&pairedTurns?.has(m.turn_id))
   list.push({id:m.id,from:'eyra',turnID:m.turn_id,text:'已停止',state:'stopped',at:m.at||'',generation:m.generation});
  else if(m.from==='matrix'&&m.to==='user'&&typeof m.text==='string'&&m.text.trim()&&!HIDDEN_STATES.has(m.state)&&m.state==='completed')list.push({id:m.id,from:'eyra',turnID:m.turn_id||'',text:m.text,at:m.at||'',generation:m.generation,...(m.model_change?{model_change:m.model_change}:{}),artifacts:Array.isArray(m.artifacts)?m.artifacts:[]});
  else if(commentary!==null&&m.from==='matrix'&&m.to==='user'&&m.state==='commentary'&&(typeof commentary==='object'?messageInTurn(m,commentary,messages):m.generation===commentary)&&typeof m.text==='string'&&m.text.trim())list.push({id:m.id,from:'eyra',turnID:m.turn_id||'',text:m.text,at:m.at||'',generation:m.generation,progress:true});
 }
 if(pairedTurns?.size){
  const stopped=new Set(list.filter(e=>e.state==='stopped').map(e=>e.turnID));
  for(const e of list)if(e.from==='user'&&stopped.has(e.id)&&e.state==='cancelled'){e.state='';e.delivery='';}
 }
 // Completion can commit after another user has already queued a message.
 // The receipt's input identity determines where the reply belongs; log arrival
 // order must never make it the answer to that later input.
 list.splice(0,list.length,...orderTurnReplies(list));
 if(greeting?.id&&String(greeting.text||'').trim()){
  let index=0;
  if(Object.hasOwn(greeting,'afterID'))index=Math.max(0,list.findIndex(e=>e.id===greeting.afterID)+1);
  else for(const [i,e] of list.entries())if(Number.isFinite(e.generation)&&e.generation>0&&e.generation<=(greeting.after||0))index=i+1;
  list.splice(index,0,{id:greeting.id,from:'eyra',text:String(greeting.text).trim(),at:'',greeting:true});
 }
 // 团队对话：Eyra、Vaya、Cota 之间只放一句 brief，按时间插进对话里；原文不进聊天。
 for(const t of Array.isArray(talk)?talk:[]){
  if(!t?.id||!String(t.brief||'').trim()||seen.has('talk:'+t.id))continue;seen.add('talk:'+t.id);
  const row={id:'talk:'+t.id,from:'eyra',role:t.from,to:t.to,text:String(t.brief).trim(),at:t.at||'',talk:true,brief:true,generation:t.generation,kind:t.kind||''};
  const at=Date.parse(row.at)||0,i=at?list.findIndex(e=>(Date.parse(e.at)||0)>at):-1;
  if(i<0)list.push(row);else list.splice(i,0,row);
 }
 let users=0,start=0;
 for(let i=list.length-1;i>=0;i--)if(list[i].from==='user'&&++users===limit){start=i;break;}
 return list.slice(start);
}

// 产物卡片（README.md 运行时 · 产物 B1）：Eyra 这一轮新建或改过的文件。点卡片：网页、图片在预览窗口打开，其他文件用系统程序打开；
// 悬停时出现“在文件夹中显示”。动作交给 app.mjs（eyra-artifact 事件），失败时卡片变暗并在提示里说明。
const ARTIFACT_ICONS={
 html:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9M12 3C9.5 5.6 8.2 8.6 8.2 12s1.3 6.4 3.8 9"/></svg>',
 image:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/></svg>',
 file:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h6.5L18 8v12.5H7z"/><path d="M13.5 3.5V8H18M9.5 12.5h6M9.5 16h6"/></svg>',
};
const FOLDER_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>';
export function setArtifactError(chip,message=''){
 if(!chip)return;
 chip.classList.toggle('missing',!!message);chip.removeAttribute('title');
 if(message)chip.dataset.tip=message;else delete chip.dataset.tip;
 // Both interactive targets must expose the error, then restore their own hint.
 // Removing title alone cannot clear a hint already absorbed by tooltip.mjs.
 for(const button of chip.querySelectorAll('[data-artifact-hint]')){
  button.removeAttribute('title');button.dataset.tip=message||button.dataset.artifactHint;
 }
}
export function artifactChips(list){
 const row=document.createElement('div');row.className='chat-artifacts';
 for(const a of list.slice(0,12)){
  const chip=document.createElement('div'),open=document.createElement('button'),reveal=document.createElement('button');
  const preview=['html','image'].includes(a.kind),name=String(a.path||'').split('/').pop();
  chip.className='artifact-chip';chip.dataset.kind=a.kind||'other';
  open.type='button';open.className='artifact-open';open.dataset.tip=open.dataset.artifactHint=(preview?'预览 ':'打开 ')+a.path;
  open.innerHTML=ARTIFACT_ICONS[a.kind]||ARTIFACT_ICONS.file;
  const label=document.createElement('span');label.className='artifact-name';label.textContent=name;open.append(label);
  reveal.type='button';reveal.className='artifact-reveal';reveal.dataset.tip=reveal.dataset.artifactHint='在文件夹中显示';reveal.setAttribute('aria-label','在文件夹中显示 '+name);reveal.innerHTML=FOLDER_ICON;
  const send=action=>document.dispatchEvent(new CustomEvent('eyra-artifact',{detail:{path:a.path,action,chip}}));
  open.onclick=()=>send(preview?'preview':'open');reveal.onclick=()=>send('reveal');
  chip.append(open,reveal);row.append(chip);
 }
 return row;
}

const initial=name=>([...String(name||'').trim()][0]||'·').toUpperCase();

export function chatAvatar(src,name,kind){
 const node=document.createElement('span');node.className='chat-avatar '+kind;
 if(src){const img=document.createElement('img');img.alt='';img.src=src;node.append(img);}
 else if(kind==='user'||kind==='archive')node.textContent=initial(name);
 return node;
}

// Shared chat owner: appearance, identity nodes and incremental row reuse live
// here. Compact/program/session consumers compose this column; they must not
// restyle names, status or avatars independently or rebuild rows on snapshots.
// Home keeps its latest solo reply beside the portrait until the next
// turn. That slot and archived messages share the same verified boundary.
export function paintModelBoundary(node,value,target){
 if(node._switched===value)return;
 node._switched=value;
 const container=target?node.querySelector(target):node;
 if(!container)return;
 container.querySelector(':scope > .chat-model-divider')?.remove();
 if(!value)return;
 const mark=el('small','已切换至 '+value,'chat-model-divider');
 container.prepend(mark);
}

// AI-NODE: eyra.chat-column | 共用聊天列 | #conversation-content | eyra.chat, eyra.workflow, handover.pending, handover.stop, reading.portrait
export function setupChatColumn(root,{getProfile,referenceText,compact=false,workReaders={},autoExpand=true,attachmentCards=null}){
 let latestCall=null;
 // IPC reissues equal arrays. A new receipt or streaming sibling must leave
 // focus on the existing preview. Keep snapshots off DOM attributes, including
 // the URL, text and locator of a web selection.
 const snapshots=new WeakMap();
 function equalSnapshot(a,b){
  if(Object.is(a,b))return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equalSnapshot(a[k],b[k]));
 }
 // Only the structured fields below need a copy. Keep strings (including
 // inline avatars) by value and never echo them into DOM attributes.
 function snapshot(value){
  if(!value||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map(snapshot);
  const out=Object.create(null);
  for(const k of Object.keys(value))out[k]=snapshot(value[k]);
  return out;
 }
 function syncAttachments(node,entries){
  const before=snapshots.get(node);
  if(!before&&!entries?.length||equalSnapshot(before,entries))return;
  const old=node.querySelector('.chat-attachments');
  if(old){disposeThemeTree(old);old.remove();}
  if(!entries?.length){snapshots.delete(node);return;}
  const copy=structuredClone(entries);
  let next;
  if(attachmentCards)next=attachmentCards(copy);
  else{
   next=el('div','','chat-attachments chat-file-labels');
   for(const a of copy){
    const name=el('span',a.name||'附件','chat-file-name');
    next.append(name);
   }
  }
  snapshots.set(node,copy);node.querySelector('.chat-main').append(next);
 }
 let archive;
 const doc=root.ownerDocument||document,win=doc.defaultView||globalThis;
 const nodes=new Map(),fits=new Set();let painted=false,profileKey='',fitFrame=0,widthSeen=0,closed=false;
 const cancelFit=()=>{if(fitFrame){win.cancelAnimationFrame?.(fitFrame);fitFrame=0;}};
 const scheduleFit=()=>{if(fitFrame||!fits.size||closed)return;fitFrame=win.requestAnimationFrame(()=>{fitFrame=0;if(closed)return;fitUsers(fits);fits.clear();});};
 // 列宽变化会改变折叠判断；只在宽度真正变化时重量用户消息。
 const ResizeObs=win.ResizeObserver||ResizeObserver;
 const observer=new ResizeObs(entries=>{const w=Math.round(entries[0]?.contentRect.width||0);if(w===widthSeen)return;widthSeen=w;for(const n of nodes.values())if(n.classList.contains('user'))fits.add(n);scheduleFit();});observer.observe(root);
 function body(node,e){
  paintModelBoundary(node,e.model_change,'.chat-main');
  const text=node.querySelector('.chat-text');
  const disclosure=!compact&&(e.operation||e.operations);
  const mode=disclosure?(e.operations?'group':'operation'):e.problem?'problem':e.work?'work':
   e.subprocess&&e.thought?'thought':e.talk?'talk':e.subprocess&&['tool','waiting'].includes(e.phase)?'tool':'body';
  // A retained row can change renderers and later return to identical text.
  // Only the current renderer owns the subtree and its content cache.
  const call=mode==='operation'?JSON.stringify([e.operation.member,e.operation.agent,e.operation.generation,e.operation.call_id||e.operation.id]):'';
  if(node._mode!==mode||node._call!==call){
   if(node._mode){
    node._work?.close();node._work=null;
    node._brief?.close();node._brief=null;delete node.dataset.disclosure;
    node._thought?.detach();node._thought=null;
    node._bodyText=null;node._toolLabel=null;node._failure=null;
    disposeThemeTree(text);text.replaceChildren();text.classList.remove('markdown');
    node.querySelector('.chat-work-status')?.remove();
    const workName=node.querySelector('.work-name');if(workName)workName.replaceWith(workName.textContent);
   }
   node._mode=mode;node._call=call;
  }
  if((mode!=='work'||!e.work.rounds?.length)&&node._lines){node._lines.remove();node._lines=null;}
  setFlag(node,'brief',!!e.brief);node.classList.toggle('brief',!!e.brief);
  setFlag(node,'work',!!e.work);setFlag(node,'response',!!e.response||!!e.work);
  setFlag(node,'subprocess',!!e.subprocess&&!e.work);setFlag(node,'thought',!!e.thought);
  setFlag(node,'phase',e.phase||'');
  if(disclosure){
   if(!node._brief){
    node._brief=createWorkDisclosure(text,e,{...workReaders,getProfile});
    node.dataset.disclosure='';
   }
   node._brief.update(e);return;
  }
  if(e.problem){
   const header=node.querySelector('.chat-name');
   let status=header.querySelector('.chat-work-status');
   if(!status){status=document.createElement('small');status.className='chat-work-status';header.append(status);}
   if(status.textContent!==problemStatus)status.textContent=problemStatus;
   const attempt=e.retry?.attempt;
   if(node._failure===e.text&&node._retryable===e.retryable&&node._retryAttempt===attempt)return;
   node._failure=e.text;node._retryable=e.retryable;node._retryAttempt=attempt;
   const title=document.createElement('strong'),detail=document.createElement('p');
   title.textContent='遇到问题';detail.className='chat-failure-detail';detail.textContent=e.text;disposeThemeTree(text);text.replaceChildren(title,detail);
   if(e.retryable){
    const button=document.createElement('button'),result=document.createElement('span');
    button.type='button';button.className='ui-outline chat-failure-retry';button.textContent='重试';result.setAttribute('role','status');text.append(button,result);
    button.onclick=async()=>{
     if(button.disabled)return;button.disabled=true;result.textContent='';
     try{
      if(!node.isConnected)return;
      const detail={...e.retry,failureId:e.id};
      node.dispatchEvent(new CustomEvent('aieyra:chat-retry',{bubbles:true,detail}));
      if(!detail.submit)throw Error('当前会话尚未就绪。');
      await detail.submit();button.textContent='已提交';
     }catch(error){result.textContent=redactNoticeText(error.message);button.disabled=false;}
    };
   }
   return;
  }
  if(e.work){
   if(!node._work){
    const header=node.querySelector('.chat-name'),label=document.createElement('span');
    label.className='work-name';label.textContent=header.firstChild?.textContent||'';header.replaceChildren(label);
    node._work=createWorkTranscript(text);
   }
   node._work.update(e.work);
   if(!compact&&e.work.rounds?.length){
    if(!node._lines){node._lines=document.createElement('div');node._lines.className='turn-tool-lines';text.after(node._lines);}
    paintWorkLines(node._lines,e.work.rounds);
   }
   let status=node.querySelector('.chat-work-status');if(!status){status=document.createElement('small');status.className='chat-work-status';node.querySelector('.chat-name').append(status);}
   const summary=e.work.status||'';
   if(status.textContent!==summary){status.textContent=summary;status.removeAttribute('title');}
   if(status.hidden!==!summary)status.hidden=!summary;
   return;
  }
  const cardKey=JSON.stringify(e.memberCards||[]);
  if(node._memberKey!==cardKey){
   node._memberKey=cardKey;
   node.querySelector('.chat-member-cards')?.remove();
   if(e.memberCards?.length){
    const list=document.createElement('div');list.className='chat-member-cards';
    for(const member of e.memberCards){
     const b=document.createElement('button');b.type='button';b.dataset.memberId=member.id;
     const role=member.kind==='canvas_expert'?'在画布查看':({all:'角色全权',none:'纯聊天',custom:'自定义工具'})[member.toolsMode]||'查看联系人';
     b.append(el('b',member.name),el('small',role),el('span','↗'));
     b.onclick=()=>document.dispatchEvent(new CustomEvent('os-member-card',{detail:member.id}));
     list.append(b);
    }
    text.after(list);
   }
  }
  if(mode==='thought'){
   // AI-CHAIN: eyra.chat-column -> lib.thought | 消息行复用思考流
   if(!node._thought){node._thought=createThoughtView({doc});node._thought.attach(text);}node._thought.update(e.text);
  }else if(mode==='talk'){
   if(text.textContent!==e.text)text.textContent=e.text;
  }else if(mode==='tool'){
   if(!node._toolLabel){
    const line=document.createElement('div');line.className='sub-tool-line';
    const dot=document.createElement('span');dot.className='sub-tool-dot';dot.setAttribute('aria-hidden','true');
    node._toolLabel=document.createElement('span');line.append(dot,node._toolLabel);text.append(line);
   }
   const label=e.text||e.title||'';
   if(node._toolLabel.textContent!==label)node._toolLabel.textContent=label;
  }else if(e.from==='user')paintUserText(node,e.text,referenceText);
  else if(node._bodyText!==e.text){renderMarkdown(text,e.text);node._bodyText=e.text;}
 }
 function entry(e,profile,fresh,signature){
  const user=e.from==='user',node=document.createElement('article');
  // A submitted user message is visible in the same event turn; never fade it in.
  if(user)fresh=false;
  node.className='chat-entry '+(user?'user':'eyra')+(e.progress?' progress':'')+(e.talk?' talk':'')+(e.origin==='link'?' link-notice':'')+(fresh?' fresh':'');node.dataset.id=e.id;
  const role=e.role||'matrix',identity=e.identity||roleIdentity(profile,role),name=user?profile.name||'你':identity.name;
  if(!user&&identity?.effects)applyContactEffects(node,identity.effects);
  node.dataset.greeting=String(!!e.greeting);node.dataset.system=String(!!e.system);node.dataset.role=user?'user':role;node.dataset.thought=String(!!e.thought);node.dataset.streaming=String(!!e.streaming);
  const main=document.createElement('div'),header=document.createElement('header'),text=document.createElement('div');
  main.className='chat-main';header.className='chat-name';header.textContent=name;text.className='chat-text';
  if(e.talk&&e.to)header.append(el('small','发给 '+e.to,'chat-recipient'));
  if(user)header.append(userActions(node));
  if(e.thought&&!e.work){const label=document.createElement('small');label.className='chat-phase';label.textContent=e.streaming?'正在思考':'思考';header.append(label);}
  main.append(header,text);
  if(!user&&e.artifacts?.length)main.append(artifactChips(e.artifacts));
  if(e.memberReceipt&&e.memberCards?.length){
   // This is an accessory to the completed task. No second speaker, halo
   // or fold target. Keep the same card controls used by ordinary replies.
   node.classList.add('member-receipt');header.remove();node.append(main);
  }else{
   const interactiveAvatar=!compact&&role==='matrix'&&!e.talk;
   const avatar=user?chatAvatar(profile.avatar,name,'user'):createRoleRing(identity,{state:e.haloState|| (e.streaming?(e.phase|| (e.thought?'thinking':'body')):'idle'),toolEffect:e.effect,recent:e.recent,live:e.live===true,interactive:interactiveAvatar,history:true});
   if(user)avatar.style.setProperty('--user-ring-color',profile.userRingColor||'#e6e9f0');
   // Live layers own single/double-click arbitration on their portrait root.
   if(!user&&interactiveAvatar)avatar.onclick=()=>{
    if(!avatar.closest('#conversation-content,#program-panel-content'))document.getElementById('eyra-trigger')?.click();
   };
   if(e.greeting&&!user){const identity=document.createElement('div');identity.className='chat-greeting-identity';identity.append(avatar);node.append(identity,main);bindThemeGreeting(node,{identity,answer:main});}
   // AI-CHAIN: eyra.chat-column -> desktop.theme | 将消息交给主题插槽
   else{node.append(avatar,main);if(!compact)bindThemeComponent(node,'message',{avatar,content:main});}
  }
  body(node,e);if(user)paintDelivery(node,e);
  // Keep the comparison private. History and tool receipts have no reason
  // to be duplicated into live DOM attributes on every streamed delta.
  node._chatSignature=signature;node._chatText=e.text;node._artifactKey=JSON.stringify(e.artifacts||[]);
  return node;
 }
 return {
  // 增量对齐：新条目带入场动画（首次绘制不带），已有条目只在内容变化时更新。
  paint(entries,{prepend=false,tailRoot=null,tailIds=new Set(),motion=true,hasLiveTail=false}={}){
   if(closed)return [];
   const profile=getProfile(),key=JSON.stringify([profile.name,profile.eyraName,profile.avatar,profile.eyraAvatar,profile.userRingColor,profile.eyraRingColor,profile.roles]),profileChanged=key!==profileKey;
   if(profileChanged){profileKey=key;for(const [id,n] of nodes){
    // Identity changes must not replace a user's editor, selection, pending
    // request or retry identity. Refresh its existing identity slots in place.
    if(n.classList.contains('user')){const name=profile.name||'你',header=n.querySelector('.chat-name'),avatar=n.querySelector('.chat-avatar'),fresh=chatAvatar(profile.avatar,name,'user');if(header?.firstChild?.nodeType===3)header.firstChild.nodeValue=name;if(avatar){avatar.replaceChildren(...fresh.childNodes);avatar.style.setProperty('--user-ring-color',profile.userRingColor||'#e6e9f0');}fits.add(n);continue;}
    // Assistant identity is refreshed in its existing slots below. A profile
    // change must not replace its reader, halo, selection or in-flight motion.
   }}
   const keep=new Set(entries.map(e=>e.id));
   for(const [id,node] of nodes)if(!keep.has(id)){archive?.reset(node);node._thought?.detach();node._work?.close();node._brief?.close();node._pageMotion?.cancel();disposeThemeTree(node);node.remove();nodes.delete(id);}
   const lastPrimaryAssistantId=hasLiveTail?null:entries.findLast(x=>x&&x.from!=='user'&&!x.brief&&!x.talk&&!x.problem&&!x.memberReceipt)?.id||null;
   let previous=null,tailPrevious=null,added=[],position=0;
   const cutoff=compact?0:archiveCutoff(entries.length);
   if(cutoff&&!archive)archive=createArchiveLayout(root);
   for(const value of entries){
    const autoLive=value.live!==undefined?value.live:(value.greeting?(!hasLiveTail&&value===entries.at(-1)):(!!lastPrimaryAssistantId&&value.id===lastPrimaryAssistantId));
    let node=nodes.get(value.id);
    const isNew=!node,signature=signatureOf(value,autoLive);
    const identityChanged=isNew||!equalSnapshot(node._chatIdentity,value.identity);
    if(identityChanged||profileChanged||node._chatText!==value.text||node._chatSignature!==signature){
     const e=autoLive!==value.live?{...value,live:autoLive}:value;
     if(node)archive?.reset(node);
     if(node&&e.from==='user'){
      // A queued message and its accepted receipt are the same visible row.
      // Preserve its avatar, selection and entrance instead of replacing it.
      if(node._raw!==e.text){paintUserText(node,e.text,referenceText);fits.add(node);}
      paintDelivery(node,e);node._chatSignature=signature;node._chatText=e.text;
     }else if(node&&e.from!=='user'){
      const text=node.querySelector('.chat-text'),nearBottom=!e.work&&text.scrollTop>0&&text.scrollHeight-text.scrollTop-text.clientHeight<8;
      body(node,e);if(nearBottom&&!e.work)text.scrollTop=text.scrollHeight;
      // A work row becomes the final reply in place, including any real
      // artifacts/receipts published at completion. Keep unchanged cards and
      // their disclosure state while updating only the affected accessory.
      const main=node.querySelector('.chat-main'),artifactKey=JSON.stringify(e.artifacts||[]);
      if(node._artifactKey!==artifactKey){node.querySelector('.chat-artifacts')?.remove();if(e.artifacts?.length)main.append(artifactChips(e.artifacts));node._artifactKey=artifactKey;}
      node._chatSignature=signature;node._chatText=e.text;
      if(node.dataset.streaming!==String(!!e.streaming))node.dataset.streaming=String(!!e.streaming);
      const identity=e.identity||roleIdentity(profile,e.role||'matrix'),header=node.querySelector('.chat-name');const nameNode=header?.querySelector('.work-name')?.firstChild||header?.firstChild;if(nameNode?.nodeType===3&&nameNode.nodeValue!==identity.name)nameNode.nodeValue=identity.name;
      if(identity?.effects)applyContactEffects(node,identity.effects);
      if(e.talk){
       const recipient=header.querySelector('.chat-recipient');
       if(!e.to)recipient?.remove();
       else if(recipient)recipient.textContent='发给 '+e.to;
       else header.append(el('small','发给 '+e.to,'chat-recipient'));
      }
      const ring=node.querySelector('.role-ring');if(ring)paintRoleRing(ring,identity,e.haloState|| (e.streaming?(e.phase|| (e.thought?'thinking':'body')):'idle'),root.ownerDocument,{toolEffect:e.effect,recent:e.recent,live:e.live===true});
      const label=node.querySelector('.chat-phase');if(label){label.hidden=!e.thought;label.textContent=e.streaming?'正在思考':'思考';}
     }else{const next=entry(e,profile,motion&&painted&&isNew&&!prepend,signature);if(node){node._thought?.detach();node._work?.close();node._brief?.close();node._pageMotion?.cancel();disposeThemeTree(node);node.replaceWith(next);}node=next;nodes.set(e.id,node);}
     if(identityChanged)node._chatIdentity=snapshot(value.identity);
     if(isNew)added.push(e);
     if(e.from==='user')fits.add(node);
    }
    const e=value;
    if(e.from==='user')syncAttachments(node,e.attachments);
    archive?.track(node,e,position++<cutoff&&!autoLive);
    const trailing=!!tailRoot&&tailIds.has(e.id),container=trailing?tailRoot:root,last=trailing?tailPrevious:previous;
    const owner=e.operation?JSON.stringify([e.role,e.identity?.name,e.operation.member||e.operation.agent,e.turnID||e.generation]):'';
    const continuation=String(!!owner&&last?._toolOwner===owner);
    if(node._toolOwner!==owner){node.dataset.toolOwner=owner;node._toolOwner=owner;}
    if(node._continuation!==continuation){node.dataset.toolContinuation=continuation;node._continuation=continuation;}
    const stopping=e.stopRun,stopKey=stopping?JSON.stringify(stopping):'';
    if((node._stopKey||'')!==stopKey){
     node._stopKey=stopKey;node._stopControl?.remove();node._stopControl=null;
     if(stopping)node.dataset.stoppable='';else delete node.dataset.stoppable;
     if(stopping){
      const b=el('button','停止 '+stopping.name,'chat-stop-member');b.type='button';
      b.dataset.stopRun=stopping.id;b.dataset.generation=String(stopping.generation);
      node.querySelector('.chat-main')?.append(b);node._stopControl=b;
     }
    }
    const run=e.runId||e.run_id||'',finished=String(!(e.streaming||e.work));
    if(node._run!==run){node._run=run;if(run)node.dataset.runId=run;else delete node.dataset.runId;}
    if(node._finished!==finished){node._finished=finished;node.dataset.finished=finished;}
    const anchor=last?last.nextSibling:container.firstChild;
    if(node!==anchor)container.insertBefore(node,anchor);
    if(prepend&&isNew&&motionAllowed(root))node._pageMotion=animateUI(node,[{opacity:0},{opacity:1}],{kind:'enter'});
    // Initial streaming text may arrive before this new row is attached.
    // ThoughtView intentionally ignores detached nodes; flush once mounted.
    if(e.subprocess&&e.thought)node._thought?.update(e.text);
    if(trailing)tailPrevious=node;else previous=node;
   }
   // A newly submitted long message must take its final folded height before
   // the parent measures the live row's destination, not one frame afterward.
   const newUsers=added.filter(e=>e.from==='user').map(e=>nodes.get(e.id));
   if(newUsers.length){fitUsers(newUsers);for(const node of newUsers)fits.delete(node);}
   const latest=entries.findLast(e=>e.operation)?.id;
   if(latestCall!==latest){
    for(const [id,node] of nodes)node._brief?.expand(autoExpand&&id===latest);
    latestCall=latest;
   }
   painted=true;scheduleFit();
   return added;
  },
  visibility(value){for(const n of nodes.values()){n._work?.visibility(value);n._brief?.visible(value);}},
  close(){if(closed)return;closed=true;observer.disconnect();cancelFit();fits.clear();this.clear();},
  clear(){cancelFit();fits.clear();archive?.clear();for(const n of nodes.values()){n._thought?.detach();n._work?.close();n._brief?.close();n._pageMotion?.cancel();disposeThemeTree(n);n.remove();}nodes.clear();painted=false;latestCall=null;},
 };
}
function setFlag(node,key,value){if(node.dataset[key]!==String(value))node.dataset[key]=String(value);}
// Long history text is compared directly. Keep mutable metadata value-based.
function signatureOf(e,live){
 // Fast primitive path for ordinary history rows avoids allocating arrays and
 // calling JSON.stringify on every historical turn during streaming deltas.
 if(!(e.operation||e.operations||e.work||e.retry||e.memberCards||e.artifacts?.length||
  typeof e.problem==='object'&&e.problem||typeof e.receipt==='object'&&e.receipt||typeof e.brief==='object'&&e.brief)){
  if(!(e.title||e.talk||e.receipt||e.system||e.greeting||e.role||e.to||e.state||e.delivery||e.rejected||e.streaming||
   e.thought||e.subprocess||e.response||e.brief||e.phase||e.effect||e.recent||e.haloState||
   e.problem||e.retryable||e.model_change||e.memberReceipt))return !!live;
  const recentKey=typeof e.recent==='object'&&e.recent?(e.recent.key??e.recent.id??'1'):(e.recent?String(e.recent):'');
  return (live?'1':'0')+'\x1f'+(e.title||'')+'\x1f'+(e.talk?1:0)+'\x1f'+(e.receipt||'')+'\x1f'+(e.system?1:0)+'\x1f'+
   (e.greeting?1:0)+'\x1f'+(e.role||'')+'\x1f'+(e.to||'')+'\x1f'+(e.state||'')+'\x1f'+(e.delivery||'')+'\x1f'+(e.rejected?1:0)+'\x1f'+
   (e.streaming?1:0)+'\x1f'+(e.thought?1:0)+'\x1f'+(e.subprocess?1:0)+'\x1f'+(e.response?1:0)+'\x1f'+
   (e.brief||'')+'\x1f'+(e.phase||'')+'\x1f'+(e.effect||'')+'\x1f'+recentKey+'\x1f'+(e.haloState||'')+'\x1f'+
   (e.problem||'')+'\x1f'+(e.retryable?1:0)+'\x1f'+(e.model_change||'')+'\x1f'+(e.memberReceipt?1:0);
 }
 const fields=[e.title,e.talk,e.receipt,e.system,e.greeting,e.role,e.to,e.state,e.delivery,!!e.rejected,e.streaming,
  e.thought,e.subprocess,e.response,e.brief,e.operation,e.operations,e.phase,e.effect,e.recent,e.haloState,
  e.work,e.problem,e.retryable,e.retry,e.model_change,e.memberReceipt,e.memberCards,e.artifacts?.length?e.artifacts:null];
 return JSON.stringify([!!live,fields]);
}
