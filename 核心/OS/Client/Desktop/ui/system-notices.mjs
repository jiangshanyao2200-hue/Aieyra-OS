// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: redactNoticeText; noticeFailureText; createNoticeInteraction; createNoticeCopy; setupSystemNotices
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/system-notices.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {el} from './views.mjs';
import {renderMarkdown} from './markdown.mjs';
import {positionTopbarMenu,topbarMenuGeometry} from './interaction.mjs';
import {animateUI,cancelMotion} from './motion.mjs';
import {followComposer} from './feedback.mjs';
import {classifyNotice} from './runtime-immune.mjs';

// Preserve diagnostics and error codes; only credential values are removed.
export function redactNoticeText(value){
  return String(value??'')
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,'[私钥已隐藏]')
    .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi,'$1[凭据已隐藏]@')
    // Keep surrounding diagnostic punctuation while removing the complete credential value.
    // Quoted and bracketed values are handled first so a closing `]`/`}` is not
    // left behind by the plain-value expression below.
    .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)("(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*')/gi,(match,prefix)=>prefix+'[已隐藏]')
    .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)(\[(?:\\.|[^\]\r\n])*\])/gi,'$1[已隐藏]')
    .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)(\{(?:\\.|[^}\r\n])*\})/gi,'$1{已隐藏}')
    .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)(?!["'\[{])([^\r\n,;&}\]]+?)(?=\s+[\w.-]+["']?\s*[:=]|[,;&}\]\r\n]|$)/gi,'$1[已隐藏]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,'Bearer [已隐藏]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/gi,'[密钥已隐藏]');
}

export function stripHtmlNotice(value){
  const text=String(value??'');
  if(!/<!DOCTYPE\s+html|<html[\s>]/i.test(text))return text;
  const title=text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g,' ').trim()||'';
  const status=text.match(/HTTP\s*(\d{3})|状态码[:：]?\s*(\d{3})/i);
  const code=status?.[1]||status?.[2]||'';
  const stripped=text.replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  const prefix=code?`HTTP ${code}`:'上游网页响应';
  return title?`${prefix}（${title.slice(0,40)}）`:`${prefix}：${stripped.slice(0,120)}`;
}

export function noticeFailureText(snapshot,caption){
  const role=snapshot.roles?.find(r=>r.role==='matrix'),parts=[stripHtmlNotice(caption)];
  if(role?.failure?.code)parts.push('错误码：'+role.failure.code);
  const rawErr=stripHtmlNotice(role?.error||'');
  if(rawErr&&!String(caption).includes(rawErr))parts.push('原始错误：'+rawErr);
  return redactNoticeText(parts.filter(Boolean).join('\n'));
}

// Reading holds both lifetime timers and automatic DOM changes. Deferred changes
// coalesce by key, so a poll cannot replace the text being selected.
export function createNoticeInteraction(node,onChange=()=>{}){
  const doc=node.ownerDocument,win=doc.defaultView,pending=new Map(),listeners=[];
  let hovered=false,pressed=false,holds=0,locked=false,disposed=false,selectionCache=null;
  const listen=(target,name,fn,options)=>{target.addEventListener(name,fn,options);listeners.push(()=>target.removeEventListener(name,fn,options));};
  function selected(){
    const selection=doc.getSelection();if(!selection||selection.isCollapsed){selectionCache=null;return false;}
    const {anchorNode,anchorOffset,focusNode,focusOffset,rangeCount}=selection,old=selectionCache;
    if(old&&old.selection===selection&&old.anchorNode===anchorNode&&old.anchorOffset===anchorOffset&&old.focusNode===focusNode&&old.focusOffset===focusOffset&&old.rangeCount===rangeCount)return old.value;
    let value=false;
    for(let i=0;i<rangeCount;i++)try{if(selection.getRangeAt(i).intersectsNode(node)){value=true;break;}}catch{}
    selectionCache={selection,anchorNode,anchorOffset,focusNode,focusOffset,rangeCount,value};return value;
  }
  function refresh(){
    if(disposed)return;
    // A range remains selectable while a toast/popover is being hidden or
    // re-laid out. Selection therefore protects the notice independently of
    // CSS visibility; polling must not replace text underneath the selection.
    const next=holds>0||hovered||pressed||node.contains(doc.activeElement)||selected();
    if(next===locked)return;
    locked=next;
    if(!locked){const work=[...pending.values()];pending.clear();for(const update of work)update();}
    onChange(locked);
  }
  listen(node,'pointerenter',()=>{hovered=true;refresh();});
  listen(node,'pointerleave',()=>{hovered=false;refresh();});
  listen(node,'pointerdown',event=>{if(event.button===0){pressed=true;refresh();}});
  const release=()=>{pressed=false;refresh();};
  listen(doc,'pointerup',release,true);listen(doc,'pointercancel',release,true);
  listen(node,'focusin',refresh);listen(node,'focusout',()=>queueMicrotask(refresh));
  // Selection is document-wide; a long chat range must not be walked again
  // for each notice refresh. Endpoints also catch changes before the event.
  listen(doc,'selectionchange',()=>{selectionCache=null;refresh();});listen(win,'blur',()=>{hovered=false;release();});
  listen(node,'copy',event=>{
    if(selected()&&event.clipboardData){event.clipboardData.setData('text/plain',redactNoticeText(doc.getSelection().toString()));event.preventDefault();}
  });
  return {
    get locked(){return locked;},
    refresh(){hovered=node.matches(':hover');refresh();},
    defer(update,key='text'){if(locked)pending.set(key,update);else update();},
    hold(){holds++;refresh();let done=false;return ()=>{if(!done){done=true;holds--;refresh();}};},
    dispose(){disposed=true;pending.clear();for(const remove of listeners)remove();}
  };
}

export function createNoticeCopy(getText,interaction){
  // 不再显示复制按钮（用户 2026-10-24）：双击文字复制，此节点只携带完整文本。
  const button=el('button','复制','quiet notice-copy');button.type='button';button._copyText=()=>redactNoticeText(getText());
  button.setAttribute('aria-label','复制完整提示');
  // A pointer click must preserve the existing text selection.
  button.addEventListener('pointerdown',event=>{if(event.button===0)event.preventDefault();});
  button.onclick=async()=>{
    const release=interaction?.hold();
    try{
      await navigator.clipboard.writeText(redactNoticeText(getText()));
      button.textContent='已复制';button.title='完整文本已复制';
    }catch{button.textContent='手动复制';button.title='未能写入剪贴板，请选中文字后复制';}
    finally{release?.();}
  };
  return button;
}

// Error previews expire independently of the unread record in the bell.
// Only the passive caption follows the composer. The opened bell stays on the top bar.
// AI-SPEC: immune.peek-vs-history | 短提示淡出和系统记录清除是两件事；详情仍按原通知 ID 查找 | 知识库/共识/模块/M07-运行期免疫与系统通知中心.md
export function setupNoticePreview({node,text,details,close,bubble,onDetails}){
  node.classList.add('ui-transient');
  const caption=followComposer(node),queue=[];
  let current=null,timer=0,deadline=0,remaining=0,turn=0;
  const interaction=createNoticeInteraction(node,locked=>locked?pause():schedule());
  if(close){close.hidden=true;close.setAttribute('aria-hidden','true');close.tabIndex=-1;}
  function pause(){
    clearTimeout(timer);
    if(deadline)remaining=Math.max(0,deadline-performance.now());
    deadline=0;
  }
  function schedule(){
    pause();
    if(!current||interaction.locked)return;
    deadline=performance.now()+remaining;
    timer=setTimeout(()=>end(),remaining);
  }
  function position(){
    caption.refresh();
  }
  function next(){
    if(current||!queue.length)return;
    current=queue.shift();turn++;
    const info=classifyNotice({text:current.text,error:true});
    node.dataset.severity=info.severity;
    node.style.setProperty('--sev-color',info.color);
    node.style.setProperty('--sev-glow',info.glow);
    text.textContent=info.headline;node.hidden=false;
    try{node.showPopover?.();}catch{}
    position();
    remaining=2100;interaction.refresh();schedule();
  }
  function end({immediate=false,clear=false,focus=false}={}){
    if(clear)queue.length=0;
    pause();
    if(node.hidden)return;
    const ticket=++turn;
    const finish=()=>{
      if(ticket!==turn)return;
      try{node.hidePopover?.();}catch{}
      node.hidden=true;current=null;
      if(focus)bubble.focus({preventScroll:true});
      if(!clear)next();
    };
    const animation=immediate?null:animateUI(node,[{opacity:1,transform:'translateX(-50%)'},{opacity:0,transform:'translate(-50%,4px)'}],{duration:190,easing:'cubic-bezier(.4,0,.6,1)',key:'notice-preview'});
    if(animation)void animation.finished.then(finish,finish);
    else {cancelMotion(node,'notice-preview');finish();}
  }
  const openDetail=()=>{if(current){const {id}=current;end({immediate:true,clear:true});onDetails(id);}};
  if(details)details.onclick=openDetail;
  node.onclick=ev=>{if(!ev.target.closest('button'))openDetail();};
  if(close)close.onclick=()=>end({immediate:true,focus:node.contains(node.ownerDocument.activeElement)});
  const keydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();end({immediate:true,focus:true});}};
  node.addEventListener('keydown',keydown);
  return {
    push(id,value){
      if(id===current?.id||queue.some(n=>n.id===id))return;
      // Keep only latest 2 queued peeks so bursts never stall behind old errors.
      if(queue.length>=2)queue.shift();
      queue.push({id,text:value});
      next();
    },
    reset(){end({immediate:true,clear:true});},
    position,
    dispose(){end({immediate:true,clear:true});caption.dispose();interaction.dispose();node.removeEventListener('keydown',keydown);}
  };
}

// AI-NODE: topbar.notices | 右上角七色系统信息 | #system-slot | topbar.notices
// Notices share the report store, but reading them never leaves the current view.
export function setupSystemNotices({load,markRead,dismiss=async()=>false,nativeOpen,onOpen=()=>{}}){
  const $=id=>document.getElementById(id),slot=$('system-slot'),bubble=$('system-bubble'),popover=$('system-popover');
  // The top layer escapes titlebar clipping while the DOM position keeps the
  // panel immediately after its trigger in the keyboard focus order.
  popover.setAttribute('popover','manual');
  bubble.classList.add('ui-topbar-trigger');popover.classList.add('ui-topbar-menu');
  const entries=new Map(),contentCache=new Map(),header=el('div',undefined,'system-heading'),count=el('span',undefined,'system-count'),clear=el('button','全部清除','quiet system-clear'),close=el('button','','quiet ui-icon-button system-close'),list=el('div',undefined,'system-list');
  // Hover detail card for human-friendly explanation of each runtime immune notice.
  // Use manual popover so it enters the Top Layer above #system-popover.
  const hoverCard=el('aside',undefined,'system-hover-card');
  hoverCard.id='system-hover-card';
  hoverCard.setAttribute('popover','manual');
  hoverCard.hidden=true;hoverCard.setAttribute('role','tooltip');
  hoverCard.innerHTML=`<header class="shc-head"><span class="shc-dot" aria-hidden="true"></span><strong class="shc-level"></strong><span class="shc-source"></span></header><p class="shc-reason"></p><pre class="shc-detail" hidden></pre>`;
  document.body.append(hoverCard);
  let scope='',revision=0,documents=[],localNotices=[],clearing=false,menuEpoch=0,closing=false,hoverTimer=0,hoverRow=null;
  const localContents=new Map();
  const isLocalNotice=id=>localNotices.some(x=>x.id===id);
  async function loadNotice(doc){
    if(doc?.local||localContents.has(doc?.id)){
      return {document:doc,content:localContents.get(doc.id)??redactNoticeText(doc.message||doc.preview||doc.title||'')};
    }
    return contentCache.get(doc.id)||await load(doc);
  }
  async function markNoticeRead(id){
    if(isLocalNotice(id)){
      localNotices=localNotices.map(d=>d.id===id?{...d,read:true}:d);
      paint(scope||'local',lastRemote);
      return true;
    }
    return await markRead(id);
  }
  async function dismissNotice(id){
    if(isLocalNotice(id)){
      localNotices=localNotices.filter(d=>d.id!==id);
      localContents.delete(id);
      contentCache.delete(id);
      paint(scope||'local',lastRemote);
      return true;
    }
    return await dismiss(id);
  }
  const interaction=createNoticeInteraction(popover);
  const topbarRegion=()=>{
    const bar=$('status-anchor').getBoundingClientRect();
    const anchor=slot.hidden?{left:bar.right-390}:slot.getBoundingClientRect();
    return {left:anchor.left,right:bar.right,width:Math.max(390,bar.right-anchor.left)};
  };
  const previewNode=$('system-alert-preview');
  const shortNotice=previewNode&&setupNoticePreview({node:previewNode,text:$('system-alert-text'),details:$('system-alert-details'),close:$('system-alert-close'),bubble,onDetails:show});
  // 关闭用图标；“全部清除”把当前信息全部移出列表（与单条“关闭”同一个动作）。
  close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
  close.setAttribute('aria-label','收起系统信息');header.append(count,clear,close);popover.replaceChildren(header,list);
  popover.style.animation='none';
  function hideHoverCard(immediate=false){
    clearTimeout(hoverTimer);hoverTimer=0;
    const done=()=>{hoverRow=null;try{hoverCard.hidePopover?.();}catch{}hoverCard.hidden=true;};
    if(immediate){done();return;}
    hoverTimer=setTimeout(()=>{if(!hoverCard.matches(':hover'))done();},140);
  }
  function placeHoverCard(anchor){
    if(hoverCard.hidden||!anchor?.isConnected)return;
    const r=anchor.getBoundingClientRect(),p=popover.getBoundingClientRect();
    const w=hoverCard.offsetWidth||300,h=hoverCard.offsetHeight||120,pad=12;
    let x=p.left-w-10;
    if(x<pad)x=Math.min(window.innerWidth-w-pad,p.right+10);
    if(x<pad)x=Math.max(pad,r.left);
    let y=r.top-6;
    if(y+h+pad>window.innerHeight)y=window.innerHeight-h-pad;
    if(y<64)y=64;
    hoverCard.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  }
  function showHoverCard(row){
    clearTimeout(hoverTimer);
    hoverTimer=setTimeout(()=>{
      if(popover.hidden||!row.node.isConnected)return;
      hoverRow=row;
      if(!row.loaded&&!row.loading)void content(row);
      const info=row.info||classifyNotice({title:row.doc?.title,text:row.text||row.doc?.summary||row.doc?.title,error:true});
      hoverCard.dataset.severity=info.severity;
      hoverCard.style.setProperty('--sev-color',info.color);
      hoverCard.style.setProperty('--sev-glow',info.glow);
      hoverCard.querySelector('.shc-level').textContent=info.severityLabel;
      hoverCard.querySelector('.shc-source').textContent=info.source;
      hoverCard.querySelector('.shc-reason').textContent=info.reason;
      const detailEl=hoverCard.querySelector('.shc-detail');
      const rawDetail=info.detail||row.text||'';
      if(rawDetail&&rawDetail!==info.headline&&rawDetail!==info.reason){detailEl.textContent=rawDetail.slice(0,360);detailEl.hidden=false;}
      else detailEl.hidden=true;
      hoverCard.hidden=false;
      try{hoverCard.showPopover?.();}catch{}
      placeHoverCard(row.summary);
    },140);
  }
  hoverCard.addEventListener('pointerenter',()=>clearTimeout(hoverTimer));
  hoverCard.addEventListener('pointerleave',()=>hideHoverCard(false));
  function hide(focus=false,immediate=false){
    hideHoverCard(true);
    if(bubble.getAttribute('aria-expanded')!=='false')bubble.setAttribute('aria-expanded','false');
    if(!popover.hidden||closing){
      const mine=closing&&!immediate?menuEpoch:++menuEpoch;
      const remove=()=>{if(mine!==menuEpoch)return;try{popover.hidePopover();}catch{}popover.hidden=true;popover.style.pointerEvents='';closing=false;interaction.refresh();};
      if(immediate||popover.hidden){cancelMotion(popover,'notice-presence');remove();}
      else if(!closing){closing=true;popover.style.pointerEvents='none';const from=Number(getComputedStyle(popover).opacity);popover.style.opacity='0';const animation=animateUI(popover,[{opacity:from},{opacity:0}],{kind:'fast',key:'notice-presence'});if(animation)void animation.finished.then(remove,remove);else remove();}
    }
    if(!focus)return;
    // Clearing everything hides the entry itself; keep keyboard focus on the main input instead of BODY.
    const input=document.getElementById('message'),target=!slot.hidden?bubble:input?.checkVisibility?.()?input:document.getElementById('eyra-trigger');target?.focus({preventScroll:true});interaction.refresh();}
  function position(){
    shortNotice?.position();
    if(popover.hidden)return;
    positionTopbarMenu(popover,bubble,{region:topbarRegion,align:'end',minWidth:390});
    if(hoverRow&&!hoverCard.hidden)placeHoverCard(hoverRow.summary);
  }
  function preview(text){return String(text||'').replace(/\s+/g,' ').trim().slice(0,100);}
  function applySeverity(row,doc,loadedText=''){
    const info=classifyNotice({title:doc.title||'',text:loadedText||doc.preview||doc.text||doc.title||'',error:doc.error!==false,severity:doc.severity||'',source:doc.source||''});
    row.info=info;
    row.node.dataset.severity=info.severity;
    row.node.style.setProperty('--sev-color',info.color);
    row.node.style.setProperty('--sev-glow',info.glow);
    if(row.title.textContent!==info.headline)row.title.textContent=info.headline;
    if(row.source)row.source.textContent=info.source;
    if(row.reason)row.reason.textContent=info.reason;
    if(hoverRow===row&&!hoverCard.hidden)showHoverCard(row);
    return info;
  }
  function metadata(row,doc){
    row.doc=doc;
    const status=doc.read?'已读':'未读';
    applySeverity(row,doc,row.text||'');
    if(row.status.textContent!==status)row.status.textContent=status;row.node.classList.toggle('unread',!doc.read);
    row.read.hidden=!!doc.read&&!row.saving;row.read.disabled=row.saving||!row.loaded;
    const date=new Date(doc.at),valid=Number.isFinite(date.getTime());
    const time=valid?date.toLocaleString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
    if(row.time.textContent!==time)row.time.textContent=time;
    row.time.dateTime=valid?date.toISOString():'';row.time.hidden=!valid;
  }
  // 用户刚展开的这一条只显示“正在读取…”占位；读到后立即替换占位，不等指针移开（B035）。
  const fill=update=>update();
  async function content(row){
    if(row.loaded||row.loading||row.queued)return;
    const ticket=revision;row.loading=true;row.message.textContent='正在读取详情…';row.message.hidden=false;row.retry.hidden=true;row.node.setAttribute('aria-busy','true');
    try{
      const result=await loadNotice(row.doc);
      if(ticket!==revision||entries.get(row.doc.id)!==row)return;
      if(result.document?.id!==row.doc.id)throw Error('信息编号不匹配，请重试');
      if(!row.doc.local)contentCache.set(row.doc.id,result);
      // System notices are Markdown; even a damaged HTML record remains plain text.
      const text=redactNoticeText(result.content||'');row.queued=true;
      fill(()=>{
        if(ticket!==revision||entries.get(row.doc.id)!==row)return;
        row.queued=false;row.text=text;
        applySeverity(row,row.doc,text);
        if(result.document.format==='html')row.body.textContent=text;
        else renderMarkdown(row.body,text);
        row.preview.textContent=row.info?.reason||preview(row.body.textContent)||'';row.loaded=true;row.message.hidden=true;row.read.disabled=row.saving;row.copy.disabled=false;
      },'content:'+row.doc.id);
    }catch(error){
      if(ticket!==revision||entries.get(row.doc.id)!==row)return;
      row.queued=true;fill(()=>{
        if(ticket!==revision||entries.get(row.doc.id)!==row)return;
        row.queued=false;row.text=redactNoticeText('暂未读到内容：'+error.message);row.message.textContent=row.text;row.preview.textContent='暂未读到内容';row.retry.hidden=false;row.copy.disabled=false;
      },'content:'+row.doc.id);
    }finally{
      row.loading=false;row.node.setAttribute('aria-busy','false');position();
    }
  }
  function entry(doc){
    const node=el('details',undefined,'system-entry'),summary=el('summary'),dot=el('span',undefined,'system-sev-dot'),title=el('span',undefined,'system-title'),time=el('time'),status=el('span',undefined,'system-read-status sr-only'),hint=el('span',undefined,'system-preview');
    const removeOne=el('button','','quiet system-dismiss');
    removeOne.type='button';removeOne.setAttribute('aria-label','清除这条信息');removeOne.title='清除';
    removeOne.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
    const detailBox=el('div',undefined,'system-detail-box'),source=el('small',undefined,'system-source'),reason=el('p',undefined,'system-reason');
    const body=el('div',undefined,'system-content'),message=el('p',undefined,'system-load-status'),actions=el('div',undefined,'system-actions'),read=el('button','知道了','quiet'),retry=el('button','重试读取','quiet');
    const row={node,summary,dot,title,time,status,preview:hint,source,reason,body,message,read,retry,doc,text:'',info:null,loaded:false,loading:false,saving:false};
    row.copy=createNoticeCopy(()=>row.text,interaction);row.copy.disabled=true;
    dot.setAttribute('aria-hidden','true');
    node.dataset.noticeId=doc.id;node.open=false;
    summary.append(dot,title,status,time,removeOne);
    detailBox.append(source,reason,message,body,actions);
    actions.append(row.copy,read,retry);node.append(summary,detailBox);retry.hidden=true;
    summary.addEventListener('pointerenter',()=>showHoverCard(row));
    summary.addEventListener('pointerleave',()=>hideHoverCard(false));
    removeOne.onclick=async ev=>{
      ev.preventDefault();ev.stopPropagation();
      hideHoverCard(true);
      try{await dismissNotice(doc.id);}catch{}
    };
    node.addEventListener('toggle',()=>{if(node.open&&!popover.hidden&&entries.get(doc.id)===row){hideHoverCard(true);void content(row);}});
    retry.onclick=()=>void content(row);
    read.onclick=async()=>{
      if(row.saving||!row.loaded)return;
      const ticket=revision;row.saving=true;read.disabled=true;read.textContent='正在保存…';
      try{
        const saved=await markNoticeRead(doc.id);
        if(ticket!==revision||entries.get(doc.id)!==row)return;
        if(saved===false)return;
        row.doc={...row.doc,read:true};documents=documents.map(d=>d.id===doc.id?row.doc:d);
        node.open=false;
        if(!documents.some(d=>!d.read))hide(true);
        else {const next=[...entries.values()].find(r=>!r.doc.read);next?.summary.focus({preventScroll:true});}
      }finally{
        row.saving=false;read.textContent='知道了';metadata(row,row.doc);
      }
    };
    return row;
  }
  function show(id){
    if(!documents.length)return;
    shortNotice?.reset();
    onOpen();
    const from=popover.hidden?0:Number(getComputedStyle(popover).opacity);menuEpoch++;closing=false;cancelMotion(popover,'notice-presence');popover.style.pointerEvents='';popover.style.opacity='1';
    popover.hidden=false;try{popover.showPopover();}catch{}bubble.setAttribute('aria-expanded','true');position();animateUI(popover,[{opacity:from},{opacity:1}],{kind:'fast',key:'notice-presence'});
    const target=entries.get(id);
    if(target){target.node.open=true;target.node.scrollIntoView({block:'nearest'});target.summary.focus({preventScroll:true});}
    // Hydrate top newest unread rows lazily so human headlines and hover details are accurate right away.
    for(const row of [...entries.values()].slice(0,12))if(!row.loaded)void content(row);
  }
  let nativeBusy=null,nativeTicket=0;
  const nativeQueue=[];
  function closeNative(){
    const request=nativeBusy;if(!request)return;
    nativeBusy=null;bubble.setAttribute('aria-expanded','false');
    void nativeOpen({action:'dismiss',...request}).catch(error=>{bubble.title='系统信息未收起：'+error.message;});
  }
  const useNative=()=>nativeOpen&&(['browser-view','settings-view','control-view','link-view'].includes(document.body.dataset.view)||/-module-view$/.test(document.body.dataset.view||''));
  async function openBell(id,external){
    shortNotice?.reset();
    nativeTicket++;nativeQueue.length=0;
    if(nativeBusy){
      const same=nativeBusy.windowId===external?.windowId;
      closeNative();
      if(same&&!id)return;
    }
    if(useNative()||external){
      if(!documents.length)return;
      if(!popover.hidden)hide(false,true);
      onOpen();bubble.setAttribute('aria-expanded','true');
      const ticket=revision,docs=[...documents].sort((a,b)=>Number(b.id===id)-Number(a.id===id)),request_id=crypto.randomUUID();let active=true,flushTimer=0;
      const batch=[];
      const request=nativeBusy={windowId:external?.windowId,request_id};
      const current=()=>active&&nativeBusy===request&&ticket===revision;
      try{
        const targets=clearTargets(docs);
        const rows=docs.slice(0,200).map(doc=>{
          const info=classifyNotice({title:doc.title||'',text:doc.preview||doc.title||'',error:doc.error!==false});
          return {id:doc.id,title:info.headline,severity:info.severity,severityLabel:info.severityLabel,color:info.color,source:info.source,reason:info.reason,read:!!doc.read,at:doc.at,content:null};
        });
        const box=external?.box||topbarMenuGeometry(bubble,{region:topbarRegion,align:'end',minWidth:400});
        const anchor=external?box.anchor:bubble.getBoundingClientRect().toJSON();
        const opened=nativeOpen({...request,anchor,x:box.left,y:box.top,attachment:{kind:'topbar',width:box.width,maxHeight:box.maxHeight},rows});
        let cursor=0;
        const flushBatch=()=>{
          if(flushTimer){clearTimeout(flushTimer);flushTimer=0;}
          if(!batch.length||!current()){batch.length=0;return;}
          const chunk=batch.splice(0);
          void nativeOpen({action:'update',request_id,rows:chunk}).catch(()=>{});
        };
        const hydrate=async()=>{while(current()&&cursor<rows.length){
          const index=cursor++,row=rows[index];if(row.content!==null)continue;
          try{
            const result=await loadNotice(docs[index]);
            if(!current())return;
            if(result.document?.id!==row.id)throw Error('信息编号不匹配，请重试');
            if(!docs[index]?.local)contentCache.set(row.id,result);
            const raw=redactNoticeText(result.content||'').slice(0,16000);
            const info=classifyNotice({title:result.document?.title||'',text:raw,error:true});
            row.title=info.headline;row.severity=info.severity;row.severityLabel=info.severityLabel;row.color=info.color;row.source=info.source;row.reason=info.reason;row.content=raw;
          }catch(error){row.content=redactNoticeText('读取失败：'+error.message);}
          if(current()){
            batch.push(row);
            if(batch.length>=16)flushBatch();
            else if(!flushTimer)flushTimer=setTimeout(flushBatch,32);
          }
        }};
        void Promise.all(Array.from({length:Math.min(4,rows.length)},hydrate)).finally(flushBatch);
        const action=await opened;
        if(nativeBusy!==request)return;
        if(action?.ok===false)throw Error(action.error);if(ticket!==revision||typeof action!=='string'||!action)return;
        if(action==='clear')await clearNotices(targets,current);
        else if(action.startsWith('dismiss:'))await dismissNotice(action.slice(8));
        else if(action.startsWith('read:'))await markNoticeRead(action.slice(5));
      }catch(error){if(nativeBusy===request){bubble.title='系统信息暂未展开：'+error.message;show();}}
      finally{active=false;if(flushTimer){clearTimeout(flushTimer);flushTimer=0;}batch.length=0;if(nativeBusy===request){nativeBusy=null;if(popover.hidden)bubble.setAttribute('aria-expanded','false');}}
      return;
    }
    popover.hidden||closing?show(id):hide();
  }
  bubble.onclick=()=>openBell();close.onclick=()=>hide(true);
  async function previewError(id,text,windowId){
    const doc=documents.find(d=>d.id===id);
    if(!doc||doc.read||!popover.hidden||nativeBusy)return;
    if(windowId&&nativeOpen){
      const delivered=await nativeOpen({action:'deliver',windowId,id,text}).catch(()=>null);
      if(delivered?.ok)return;
    }
    if(!useNative()){shortNotice?.push(id,text);return;}
    const previewInfo=classifyNotice({text,error:true});
    if(nativeQueue.some(item=>item.id===id))return;
    nativeQueue.push({id,text,headline:previewInfo.headline,color:previewInfo.color,reason:previewInfo.reason});
    if(nativeQueue.length>1)return;
    const ticket=++nativeTicket;
    while(ticket===nativeTicket&&nativeQueue.length){
      const current=nativeQueue[0];
      if(!useNative())shortNotice?.push(current.id,current.text);
      else try{
        const box=topbarMenuGeometry(bubble,{region:topbarRegion,align:'end',minWidth:390});
        const action=await nativeOpen({action:'preview',...current,x:box.left,y:box.top,attachment:{kind:'topbar',width:box.width,maxHeight:box.maxHeight}});
        if(ticket!==nativeTicket)return;
        if(action==='details'){await openBell(current.id);return;}
      }catch{if(ticket===nativeTicket)shortNotice?.push(current.id,current.text);}
      if(ticket===nativeTicket)nativeQueue.shift();
    }
  }
  // A repaint can add errors or replace the session while the menu or animation is open.
  const clearTargets=docs=>docs.map(doc=>({doc,row:entries.get(doc.id)}));
  function setClearing(value){
    clearing=value;clear.disabled=value;clear.textContent=value?'正在清除…':'全部清除';
  }
  async function clearNotices(targets,nativeCurrent){
    if(clearing||!targets.length)return;
    const ticket=revision;
    const current=()=>ticket===revision&&(!nativeCurrent||nativeCurrent());
    setClearing(true);
    let failed=false;
    try{
      if(!nativeCurrent){
        targets.forEach(({row},i)=>{if(!row?.node)return;row.node.style.transitionDelay=(i*40)+'ms';row.node.classList.add('leaving');});
        const wait=parseFloat(getComputedStyle(document.body).getPropertyValue('--t2'))||0;
        await new Promise(r=>setTimeout(r,wait?wait+targets.length*40:0));
      }
      for(const {doc,row} of targets){
        if(!current())return;
        if(!row||entries.get(doc.id)!==row||!!doc.local!==isLocalNotice(doc.id))continue;
        if(doc.local&&row.doc!==doc)continue;
        try{if(await dismissNotice(doc.id)===false)failed=true;}
        catch{failed=true;}
      }
      if(current()&&!nativeCurrent&&!failed&&!documents.length)hide(true);
    }finally{
      if(!nativeCurrent)for(const {row} of targets){
        if(!row?.node)continue;
        row.node.classList.remove('leaving');row.node.style.transitionDelay='';
      }
      if(ticket===revision)setClearing(false);
    }
  }
  clear.onclick=()=>clearNotices(clearTargets(documents));
  const outside=event=>{if(!event.target?.closest?.('#system-slot,#system-popover,#system-hover-card')){if(nativeBusy&&!nativeBusy.windowId)closeNative();hide();}};
  const leaving=()=>{if(nativeBusy&&!nativeBusy.windowId)closeNative();hide(false,true);};
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('workspace-view-before-change',leaving);
  // Capture: the open notice panel takes Escape before the input below can fold.
  const escape=event=>{
    if(event.key!=='Escape'||event.isComposing||!nativeBusy&&popover.hidden)return;
    event.preventDefault();event.stopImmediatePropagation();closeNative();hide(true);
  };
  document.addEventListener('keydown',escape,true);
  window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);
  function paint(nextScope,next){
    if(scope!==nextScope){if(scope)shortNotice?.reset();nativeTicket++;nativeQueue.length=0;scope=nextScope;revision++;setClearing(false);closeNative();hide(false,true);entries.clear();contentCache.clear();list.replaceChildren();popover.scrollTop=0;}
    const remote=next.filter(d=>d.kind==='system'&&!d.dismissed).sort((a,b)=>(Date.parse(b.at||'')||0)-(Date.parse(a.at||'')||0));
    documents=[...localNotices,...remote];
    if(!documents.length&&!entries.size&&slot.hidden&&popover.hidden&&!closing)return;
    const unread=documents.filter(d=>!d.read).length,keep=new Set(documents.map(d=>d.id));
    slot.hidden=!documents.length;bubble.classList.toggle('unread',unread>0);
    bubble.title=unread?'系统信息 · '+unread+' 条未读':'系统信息';bubble.setAttribute('aria-label',bubble.title);count.textContent=unread?'系统信息 · '+unread+' 条未读':'系统信息';
    for(const [id,row] of entries)if(!keep.has(id)){row.node.remove();entries.delete(id);contentCache.delete(id);}
    let topSev=null;
    documents.forEach((doc,index)=>{
      let row=entries.get(doc.id);if(!row){row=entry(doc);entries.set(doc.id,row);}
      metadata(row,doc);
      if(!doc.read&&row.info&&(!topSev||row.info.level>topSev.level))topSev=row.info;
      if(list.children[index]!==row.node)list.insertBefore(row.node,list.children[index]||null);
      if(!popover.hidden&&row.node.open)void content(row);
    });
    if(topSev){
      bubble.dataset.severity=topSev.severity;
      bubble.style.setProperty('--sev-color',topSev.color);
      bubble.style.setProperty('--sev-glow',topSev.glow);
    }else{
      delete bubble.dataset.severity;
      bubble.style.removeProperty('--sev-color');
      bubble.style.removeProperty('--sev-glow');
    }
    if(!documents.length){closeNative();hide(false,true);}position();
  }
  let lastRemote=[];
  function reportLocal(input={}){
    const id=input.id||'local-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
    const doc={
      id,
      kind:'system',
      local:true,
      title:input.headline||input.title||'系统状态提醒',
      preview:input.reason||input.message||'',
      message:input.message||input.reason||'',
      source:input.source||'runtime.immune',
      severity:input.severity||undefined,
      error:true,
      read:false,
      at:new Date().toISOString(),
    };
    localNotices=[doc,...localNotices.filter(x=>x.id!==id)].slice(0,20);
    const bodyText=redactNoticeText([input.reason,input.message,input.action].filter(Boolean).join('\n\n'));
    localContents.set(id,bodyText);
    for(const key of [...localContents.keys()])if(!localNotices.some(x=>x.id===key))localContents.delete(key);
    paint(scope||'local',lastRemote);
    return id;
  }
  function clearLocal(){
    localNotices=[];
    localContents.clear();
    paint(scope||'local',lastRemote);
  }
  const api={show,openBell,preview:previewError,report:reportLocal,clearLocal,dispose(){
    revision++;nativeTicket++;nativeQueue.length=0;closeNative();hide(false,true);bubble.onclick=null;
    document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);
    document.removeEventListener('workspace-view-before-change',leaving);
    window.removeEventListener('resize',position);window.visualViewport?.removeEventListener('resize',position);window.visualViewport?.removeEventListener('scroll',position);
    shortNotice?.dispose();interaction.dispose();hoverCard.remove();
    if(window[Symbol.for('aieyra.system.notices')]===api)delete window[Symbol.for('aieyra.system.notices')];
  },get visible(){return !popover.hidden||!!nativeBusy;},paint(nextScope,next){
    lastRemote=Array.isArray(next)?next:[];
    if(popover.hidden&&interaction.locked)interaction.refresh();
    if(clearing||scope!==nextScope)paint(nextScope,lastRemote);
    else interaction.defer(()=>{if(scope===nextScope)paint(nextScope,lastRemote);},'paint');
  }};
  try{window[Symbol.for('aieyra.system.notices')]=api;}catch{}
  return api;
}
