'use strict';
const assert=require('node:assert/strict');
const {bounded,evaluate,waitFor}=require('../desktop-wire.cjs');

// Start in the actual desktop, with the same recent snapshot for both archive layouts.
module.exports=async function homeCold({scene,phase,home,core,picture,probe}){
 const [name,seed,first,last]=String(process.env.AIEYRA_HOME_SAMPLE||'').split(',');
 const seedMs=Number(seed),activeBytes=Number(last),totalBytes=activeBytes+(scene==='homearchive'?Number(first):0);
 const start=Number(process.env.AIEYRA_STARTUP_SAMPLE_MS)+seedMs;
 // Let the renderer commit the final text or finish the panel entrance before
 // capture. Evidence collection stays outside the input and history timers.
 const capture=async()=>{
  await evaluate(home,async()=>{
   const frame=()=>new Promise(requestAnimationFrame);
   await frame();
   const transitions=document.getAnimations().filter(a=>{
    const end=a.effect?.getComputedTiming().endTime;
    return a.playState==='running'&&Number.isFinite(end)&&end<=600;
   });
   await Promise.race([Promise.allSettled(transitions.map(a=>a.finished)),new Promise(r=>setTimeout(r,650))]);
   await frame();await frame();
  });
  return picture();
 };
 assert.equal(name,scene);
 assert(Number.isFinite(start)&&totalBytes>20*1024*1024);
 phase('首页可编辑');
 const timing=await waitFor('首页首次绘制与可输入',()=>evaluate(home,start=>{
  const input=performance.getEntriesByName('aieyra:input-ready')[0];
  const paint=performance.getEntriesByName('first-contentful-paint')[0];
  const message=document.getElementById('message');
  if(!input||!paint||message.disabled)return;
  const origin=performance.timeOrigin-start;
  return {rendererMs:Math.round(origin),paintMs:Math.round(origin+paint.startTime),inputReadyMs:Math.round(origin+input.startTime)};
 },start));
 phase('无预聚焦首次键入');
 home.focus();
 await evaluate(home,()=>{
  const message=document.getElementById('message');
  let keyAt;
  document.addEventListener('keydown',()=>{keyAt=performance.now();},{once:true,capture:true});
  window.__homeFirstKey=new Promise(resolve=>{
   message.addEventListener('input',event=>{
    const firstKey=message.value,inputAt=performance.now();
    requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({
     firstKey,trusted:event.isTrusted,focused:document.activeElement===message,visible:message.checkVisibility(),keyWorkMs:Math.round(inputAt-keyAt),
     inputAt:performance.timeOrigin+inputAt,paintAt:performance.timeOrigin+performance.now()
    })));
   },{once:true});
   setTimeout(()=>resolve(null),5000);
  });
 });
 const sent=Date.now();
 for(const type of ['keyDown','char','keyUp'])home.sendInputEvent({type,keyCode:'a'});
 const hit=await evaluate(home,()=>window.__homeFirstKey);
 assert(hit?.trusted&&hit.focused&&hit.visible&&hit.firstKey==='a',JSON.stringify(hit));
 const keyToPaintMs=Math.round(hit.paintAt-sent);
 await home.insertText('海岸');
 const snapshot=await core('workspace.snapshot',{});
 const recent=snapshot.messages.filter(m=>m.from==='user'||m.to==='user').length;
 assert.equal(recent,40);
 assert.match(snapshot.messages.at(-1).text,/第 1500 站/);
 const draft=await waitFor('草稿与末轮同时可见',()=>evaluate(home,()=>{
  const input=document.querySelector('#message');
  return input.value==='a海岸'&&document.activeElement===input&&
   document.querySelector('#conversation').textContent.includes('第 1500 站')&&input.value;
 }),5000);
 const tail=await evaluate(home,async()=>{
  const box=document.querySelector('#conversation');
  const begin=performance.now();
  for(;;){
   await new Promise(requestAnimationFrame);
   const text=[...box.querySelectorAll('.chat-text,#voice')].find(n=>n.textContent.includes('第 1500 站'));
   const r=text?.getBoundingClientRect(),v=box.getBoundingClientRect(),elapsed=performance.now()-begin;
   const visible=!!r&&r.height>0&&r.bottom<=v.bottom+1&&r.top>=v.top;
   if((visible&&document.body.dataset.chatTransition!=='playing')||elapsed>1400)
    return {visible,elapsed:Math.round(elapsed),gap:Math.round(box.scrollHeight-box.scrollTop-box.clientHeight),form:document.body.dataset.form};
  }
 });
 const shot=await capture();
 assert(tail.visible&&tail.gap<=12,'打开后末条回复不可读 '+JSON.stringify(tail));
 phase('历史完整索引与首轮定位');
 home.focus();
 const opened=performance.now();
 await probe.command({op:'key',key:'h',modifiers:['control'],ms:0});
 await waitFor('最新页加载完成',()=>evaluate(home,()=>{
  const list=document.querySelector('#panel .hx-list');
  return list?.checkVisibility()&&list.textContent.includes('第 1500 站')&&document.querySelector('.hx-top')?.hidden;
 }),30000);
 const historyMs=Math.round(performance.now()-opened);
 const historyShot=await capture();
 const page=await core('workspace.history',{task_id:snapshot.session_id,segment:snapshot.history_segment,page:150,all_history:true});
 assert(!page.indexing&&!page.warning);
 assert.equal(page.pages,150);
 const oldest=page.entries.some(m=>m.text?.includes('路线 0001'));
 assert(oldest);
 home.focus();
 await probe.command({op:'key',key:'Escape'});
 assert.equal(await evaluate(home,()=>document.querySelector('#message').value),draft);
 phase('从附件主动打开相册，关闭后草稿仍在');
 await waitFor('历史已收起，附件入口恢复到可操作状态',()=>evaluate(home,()=>{
  const b=document.getElementById('add-attachment'),r=b.getBoundingClientRect();
  return !b.disabled&&b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&
   document.getElementById('panel').hidden&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
 }),2500);
 await probe.command({op:'click',selector:'#add-attachment',ms:240});
 await waitFor('附件菜单相册入口可见',()=>evaluate(home,()=>document.querySelector('#composer-menu [data-action=album]')?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})),2500);
 await probe.command({op:'click',selector:'#composer-menu [data-action=album]',ms:240});
 await waitFor('相册面板已打开',()=>evaluate(home,()=>document.querySelector('#image-album')?.checkVisibility()),3200);
 await probe.command({op:'click',selector:'#image-album .al-exit',ms:0});
 await waitFor('收起相册并归还输入焦点',()=>evaluate(home,()=>{
  const panel=document.querySelector('#image-album');
  return panel?.hidden&&panel.inert&&!document.body.classList.contains('album-open')&&document.activeElement?.id==='add-attachment';
 }),3500);
 const album=await evaluate(home,()=>({orb:!!document.querySelector('#image-orb,#image-ball'),
  closed:!document.querySelector('#image-album')?.checkVisibility(),draft:document.querySelector('#message').value}));
 assert.deepEqual(album,{orb:false,closed:true,draft});
 return {scene,activeBytes,totalBytes,recent,turns:1500,seedMs,...timing,firstKey:hit.firstKey,focused:hit.focused,
  draft,dispatchMs:Math.round(hit.inputAt-sent),keyWorkMs:hit.keyWorkMs,keyToPaintMs,firstKeyAtMs:Math.round(hit.paintAt-start),
  pages:page.pages,oldest,historyMs,shot,historyShot,tail,album};
};

// Keep the cold-start measurements separate. All hooks are confined to the
// private archive fixture, after the normal first input has been saved.
// AI-CHAIN: hub.replays -> os.home | 隔离启动中断、回执核对、同窗重载和关窗读回 | homearchive | homearchive.first-input, homearchive.recovery
module.exports.recovery=async function recovery({home,owner,config,handlers,core,phase,picture,draft}){
 assert.equal(process.env.AIEYRA_HOME_FIXTURE,'homearchive');
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const {createComposerDraft}=require('../../Client/Desktop/host/composer-draft.cjs');
 const snapshot=await core('workspace.snapshot',{});
 const inspect=async()=>{
  const reader=createComposerDraft(config,snapshot.workdir);
  try{return await reader.inspect();}finally{await reader.close();}
 };
 const reload=()=>bounded('重载首页',()=>new Promise(resolve=>{
  home.once('did-finish-load',resolve);home.reload();
 }),15000);
 const last=snapshot.messages.findLast(m=>m.from==='user');
 assert.equal(last.text,'路线 1500 从哪里出发？');
 const waiting={session_id:'archive-previous',request_id:'1'.padStart(32,'0'),text:'路线 0001 从哪里出发？',delivery:'pending',attachments:[]};
 const confirmed={...waiting,request_id:last.id,text:last.text};
 const bootstrap=handlers.get('bootstrap'),receipt=handlers.get('sendReceipt'),send=handlers.get('send');
 const queries=[];
 let reads=0,sends=0,offline=false,seeded=false;
 const readHome=()=>evaluate(home,id=>{
  const input=document.getElementById('message'),panel=document.querySelector('.recovered-sends');
  if(!input||input.disabled||!panel||panel.hidden)return;
  const visible=node=>!node.closest('[inert]')&&node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  return {value:input.value,visible:visible(input)&&visible(panel),
   rows:[...panel.querySelectorAll('.recovered-send textarea')].map(n=>n.value),
   cache:JSON.parse(sessionStorage.getItem('send-attempt:'+id)),marker:sessionStorage.getItem('aidebug:archive')};
 },waiting.session_id);
 phase('保留首轮和末轮待确认项，丢弃首次启动响应');
 await waitFor('首键草稿已写入',async()=>(await inspect()).value===draft,5000);
 handlers.set('bootstrap',async(...args)=>{
  const initial=await bootstrap(...args);
  if(++reads!==1)return initial;
  const {token,draft:original}=initial.composer_draft;
  const saved=await handlers.get('saveComposerDraft')({session_id:snapshot.session_id,token,sequence:1,
   draft:{...original,outbox:[waiting,confirmed]}});
  seeded=saved.ok&&!saved.stale;
  return {ok:false,error:'隔离样本首次读取中断'};
 });
 handlers.set('sendReceipt',async(p,...args)=>{
  const result=offline?{ok:false,error:'隔离样本回执暂不可用'}:await receipt(p,...args);
  queries.push([p.request_id,offline?'offline':result.accepted]);
  return result;
 });
 handlers.set('send',()=>{sends++;return {ok:false,error:'隔离样本禁止发送'};});
 try{
  await reload();
  phase('恢复草稿，核对已受理和缺回执的原消息');
  const first=await waitFor('恢复首页并核实末轮',async()=>{
   const view=await readHome();
   return view?.rows.length===1&&view.visible&&view;
  },10000);
  assert(seeded);assert.equal(reads,2);
  assert.deepEqual(queries,[[waiting.request_id,false],[confirmed.request_id,true]]);
  assert.equal(first.value,draft);
  assert.deepEqual(first.rows,[waiting.text]);
  assert.deepEqual(first.cache,[waiting]);
  assert.deepEqual((await inspect()).outbox,[waiting]);
  const recoveredShot=await picture();
  phase('同窗重载时断开回执查询，保留未确认原文');
  await evaluate(home,()=>sessionStorage.setItem('aidebug:archive','same-window'));
  offline=true;
  await reload();
  const second=await waitFor('离线重载恢复输入',async()=>{
   const view=await readHome();
   return view?.visible&&queries.length>=3&&view;
  },10000);
  assert.equal(second.marker,'same-window');
  assert.deepEqual(second.rows,[waiting.text]);
  assert.deepEqual(second.cache,[waiting]);
  assert.equal(second.value,draft);
  phase('继续输入，关闭并重新打开主窗口，独立读取本地草稿');
  home.focus();
  await evaluate(home,()=>{
   const input=document.getElementById('message');
   input.focus();input.setSelectionRange(input.value.length,input.value.length);
  });
  await home.insertText('续写');
  const edited=draft+'续写';
  assert.equal((await readHome()).value,edited);
  const closed=await handlers.get('moduleExit')({mode:'os'});
  const hidden=closed.main_open===false&&!owner.isVisible();
  const opened=await handlers.get('moduleAction')({module:'home',action:'open'});
  assert(hidden&&opened.main_open);
  const saved=await inspect();
  assert.equal(saved.value,edited);
  assert.deepEqual(saved.outbox,[waiting]);
  await waitFor('主窗重开显示已保存草稿',async()=>{
   const view=await readHome();
   return owner.isVisible()&&view?.visible&&view.value===edited;
  },5000);
  const reopenedShot=await picture();
  assert.deepEqual(queries.slice(2),[[waiting.request_id,'offline']]);
  assert.equal(sends,0);
  return {reads,queries,sends,hidden,reopened:opened.main_open,edited,pending:saved.outbox.length,recoveredShot,reopenedShot};
 }finally{
  handlers.set('bootstrap',bootstrap);handlers.set('sendReceipt',receipt);handlers.set('send',send);
 }
};
