'use strict';
const assert=require('node:assert/strict');
// Probe the production message reconciler in the isolated renderer. A web
// reference can change while its file name and underlying bytes stay the same.
module.exports=async({home,wire,picture})=>{
 try{
  const before=await wire.evaluate(home,async()=>{
   const {setupChatColumn}=await import('./chat-column.mjs');
   const {createAttachmentCards,renderAttachmentList}=await import('./attachments.mjs');
   const {chatStatus}=await import('./chat-status.mjs');
   const panel=document.createElement('section'),feed=document.createElement('div'),tail=document.createElement('div');
   const draft=document.createElement('div'),fallback=document.createElement('div');
   panel.style.cssText='z-index:3000;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,88vw);max-height:88vh;border:1px solid #ffffff30;border-radius:23px;background:#151c25;box-shadow:0 30px 90px #0004;padding:22px;box-sizing:border-box;overflow:auto;color:#ebeff8';
   feed.className=tail.className='chat-messages';draft.style='display:flex;flex-wrap:wrap;gap:8px;margin-top:15px';
   panel.append(feed,tail,fallback,draft);document.body.append(panel);
   const settings={getProfile:()=>({name:'样本'}),compact:true};
   let redraws=0;
   const column=setupChatColumn(feed,{...settings,attachmentCards:entries=>{redraws++;return createAttachmentCards(entries);}});
   const plain=setupChatColumn(fallback,settings);
   const keys=[],events=[],onPreview=e=>{
    e.preventDefault();e.stopImmediatePropagation();
    events.push({revision:e.detail.attachment.web_reference.revision,files:e.detail.attachments.length});
   };
   const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   const secret='attachment-private-snapshot',host='https://attachment.invalid/';
   const web={id:'reference-01',text:secret.repeat(512),url:host+'not-displayed',revision:1,role:'正文',locator:['main',1]};
   const files=[
    {name:'风的形状',kind:'file',label:'文件1',web_reference:web,sha256:'a'.repeat(64),bytes:1420},
    {name:'蓝调时刻与星空的研究草图'.repeat(4)+'.png',kind:'image',label:'图1',sha256:'b'.repeat(64),bytes:20487},
    {name:'备忘.txt',kind:'file',sha256:'c'.repeat(64)}
   ];
   const message={id:'submission',from:'user',text:'请参考上面的素材。',attachments:files,delivery:'pending',state:'queued'};
   const stream={from:'assistant',id:'stream',runId:'flow',identity:{name:'Eyra'},streaming:true,text:'正在整理'};
   const paint=(live=true)=>column.paint([structuredClone(message),...(live?[stream]:[])],{motion:false,tailRoot:tail,tailIds:live?new Set():new Set([message.id])});
   const cleanup=()=>{
    window.removeEventListener('eyra-web-reference',onPreview,true);
    column.close();plain.close();panel.remove();delete window.__readingCardsProbe;
   };
   window.__readingCardsProbe={cleanup};
   window.addEventListener('eyra-web-reference',onPreview,true);
   paint(false);await frame();
   const card=tail.querySelector('button.attachment-card'),row=tail.querySelector('.chat-entry.user');
   if(!card||!row)throw Error('队列尾部附件卡片缺失');
   message.delivery='accepted';message.state='';paint();await frame();
   if(feed.querySelector('button.attachment-card')!==card||row!==feed.querySelector('.chat-entry.user'))throw Error('已受理行替换了原卡片');
   for(const type of ['keydown','keypress','click'])card.addEventListener(type,event=>keys.push([type,event.key||'',event.isTrusted]));
   card.focus({preventScroll:true});
   const scan=feed.querySelectorAll;
   let fullScans=0;
   feed.querySelectorAll=function(selector){if(selector.includes('.chat-entry.user'))fullScans++;return scan.call(this,selector);};
   try{
    for(let i=0;i<36;i++){stream.text='正在整理'+(i%3?'…':'');paint();}
   }finally{delete feed.querySelectorAll;}
   await frame();await frame();
   const compact=chatStatus({activities:[{brief:'整理图片',state:'running'},{state:'running',brief:'写入清单'}]});
   const alert=chatStatus({activities:[{brief:'整理图片',state:'running'},{state:'waiting_user',brief:'请回答'}]});
   const redacted=chatStatus({activities:[{state:'running',brief:'正在准备 API_KEY=privateexample'}]});
   const html=panel.outerHTML;
   if([secret,host,'data-attachments=','NaN',' · '].some(s=>html.includes(s)))throw Error('页面含有隐藏正文或无效显示');
   const cards=Array.from(row.querySelectorAll('.attachment-card'));
   const clipped=cards.some(b=>b.getBoundingClientRect().right>panel.getBoundingClientRect().right+1);
   if(redraws!==1||cards.length!==3||clipped||document.activeElement!==card||fullScans)throw Error('附件重绘或越界 '+JSON.stringify({redraws,cards:cards.length,clipped,focus:document.activeElement===card,fullScans}));
   if(compact!=='整理图片，另有 1 项操作'||!alert.startsWith('等待你的回复')||redacted.includes('privateexample'))throw Error('并行状态或脱敏错误');
   window.__readingCardsProbe.verify=async()=>{
    if(events.length!==1||events[0].revision!==1||events[0].files!==3||!keys.some(([k,,trusted])=>k==='click'&&trusted))throw Error('键盘预览未定位到原始引用 '+JSON.stringify({events,keys,focus:document.activeElement===card}));
    web.revision=2;web.locator[1]=2;web.text=secret+'2';paint();await frame();
    const next=feed.querySelector('button.attachment-card');
    if(!next||card.isConnected||redraws!==2||!row.isConnected||panel.outerHTML.includes(secret))throw Error('原位替换没有刷新引用');
    next.click();
    if(events.length!==2||events[1].revision!==2)throw Error('快照指向旧引用');
    message.attachments=[];paint();await frame();
    if(row.querySelector('.chat-attachments')||!row.isConnected)throw Error('已移除的卡片仍可见');
    plain.paint([{...message,attachments:files}],{motion:false});
    if(fallback.querySelectorAll('.chat-file-name').length!==files.length||fallback.outerHTML.includes(secret))throw Error('只读附件列表不完整');
    renderAttachmentList(draft,files.slice(0,2),()=>{});
    if(draft.querySelectorAll('.attachment-meta span').length!==4||draft.textContent.includes(' · '))throw Error('草稿元数据分组失效');
    return {redraws,keys,revisions:events.map(x=>x.revision),removed:true,fallback:true,draft:true};
   };
   return {redraws,fullScans,focus:true,frames:36,privateSnapshot:true,compact,alert,clipped};
  });
  const shot=await picture();
  // Use the renderer's keyboard pipeline on its private desktop without
  // activating any native Windows window or affecting a user's input focus.
  const own=!home.debugger.isAttached();
  if(own)home.debugger.attach('1.3');
  try{
   const key={key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13};
   await home.debugger.sendCommand('Input.dispatchKeyEvent',{...key,type:'keyDown',text:'\r',unmodifiedText:'\r'});
   await home.debugger.sendCommand('Input.dispatchKeyEvent',{...key,type:'keyUp'});
  }finally{if(own&&home.debugger.isAttached())home.debugger.detach();}
  const after=await wire.evaluate(home,()=>window.__readingCardsProbe.verify());
  assert.deepEqual(after.revisions,[1,2]);
  return {before,after,shot};
 }finally{await wire.evaluate(home,()=>window.__readingCardsProbe?.cleanup());}
};
