'use strict';
// AI-CHAIN: contacts.drawer -> contacts.groups | Only the isolated demo process uses synthetic room and tool receipts. | contacts
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {webContents,BrowserWindow}=require('electron');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');
const {createContactsRoom}=require('../../Client/Desktop/host/contacts-room.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const until=(wc,label,fn,arg)=>waitFor(label,()=>evaluate(wc,fn,arg),15000);
async function point(wc,selector,mode='click'){
 const origin=await until(wc,selector,s=>{
  const n=document.querySelector(s);
  if(!n?.checkVisibility()||n.closest('[inert]')||document.body.classList.contains('workspace-sliding'))return;
  n.scrollIntoView({block:'nearest'});
  const r=n.getBoundingClientRect(),x=r.x+r.width*.45,y=r.y+r.height*.5;
  return n.contains(document.elementFromPoint(x,y))&&{x,y};
 },selector);
 const zoom=wc.getZoomFactor(),x=Math.round(origin.x*zoom),y=Math.round(origin.y*zoom);
 wc.focus();wc.sendInputEvent({type:'mouseMove',x,y});
 for(let i=1;i<=(mode==='double'?2:1);i++){
  const button={button:'left',clickCount:i,x,y};
  wc.sendInputEvent({type:'mouseDown',...button});
  if(['drag','return','escape'].includes(mode)){
   await delay(450);
   button.x+=Math.round(26*zoom);button.y+=Math.round(92*zoom);
   wc.sendInputEvent({type:'mouseMove',x:button.x,y:button.y,modifiers:['leftButtonDown']});
   await delay(110);
   if(mode==='return'){
    Object.assign(button,{x,y});wc.sendInputEvent({type:'mouseMove',x,y,modifiers:['leftButtonDown']});
   }else if(mode==='escape'){
    wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});
   }
  }
  wc.sendInputEvent({type:'mouseUp',...button});
 }
 await delay(390);
}
module.exports=async function({home,extensions,folder,report,save,config,core,handlers}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 assert(/^aieyra-foreground-\d+$/.test(path.basename(path.dirname(config))));
 const phase=label=>{report.phase=label;save();};
 const owner=BrowserWindow.getAllWindows().find(w=>w.webContents===home||w.contentView.children.some(v=>v.webContents===home));
 const capture=async(wc,name)=>{
  const image=await wc.capturePage(undefined,{stayAwake:true});
  assert(!image.isEmpty());fs.writeFileSync(path.join(folder,name+'.png'),image.toPNG());
 };
 const call=p=>core('workspace.conversation',p);
 const pane=selector=>waitFor('独立程序 '+selector,async()=>{
  for(const wc of webContents.getAllWebContents()){
   if(wc===home||wc.isDestroyed()||!wc.getURL().startsWith('file:'))continue;
   if(await evaluate(wc,s=>document.body?.dataset.placement==='detached'&&!!document.querySelector(s)?.checkVisibility(),selector).catch(()=>false))return wc;
  }
 },15000);
 const close=async wc=>{
  await evaluate(wc,()=>{void window.aieyraExtension.closeWindow();});
  await delay(480);owner.focus();home.focus();
 };
 const menu='#dock-sessions',room='#home-inbox [data-public-room="eyra"]';
 const drawer=async tab=>{
  const open=await evaluate(home,()=>document.querySelector('#dock-sessions')?.getAttribute('aria-expanded')==='true');
  if(open!==!!tab)await point(home,menu);
  if(tab)await point(home,'#sd-tab-'+tab);
  else await until(home,'收起侧栏',()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')==='false');
 };
 const type=(wc,selector,value)=>evaluate(wc,([s,text])=>{
  const n=document.querySelector(s);n.focus();n.value=text;n.dispatchEvent(new Event('input',{bubbles:true}));
 },[selector,value]);
 const oldRoom=handlers.get('growthRoom'),oldChat=handlers.get('conversation'),oldPreview=handlers.get('moduleDragPreview');
 const gesture=[];
 const seats=['青禾','灵灵','长名字的雪山小助手'].map((name,i)=>({id:i+1,name,online:i!==1,updated:1,appearance:{size:[42,56,80][i],ring:['orbit','pulse','wave'][i]}}));
 const messages=Array.from({length:40},(_,i)=>({id:i+1,seat:i%3+1,voice:'owner',content:'这是共创讨论中的一条测试消息。',at:new Date().toISOString()}));
 let sends=0;
 const fixture=createContactsRoom({subscribe(){},status:()=>({signedIn:true}),async growth(p){
  if(p.action==='room')return {ok:true,seat:1,messages,unchanged:p.last===messages.length};
  if(p.action==='directory')return {ok:true,seat:1,seats};
  if(p.action==='discuss')sends++;
  return {ok:true};
 }});
 report.fixture='隔离测试资料。共创消息及工具活动为内存样本，联系人与会话由本机测试 Core 创建。';
 try{
  configureModel(config,1);
  handlers.set('growthRoom',fixture);home.send('workspace:growthChanged');
  owner.setSize(920,660);owner.focus();home.focus();
  const contact=await call({action:'contact_create',name:'林溪',greeting_mode:'off',request_id:'layout-person',tools:[]});
  const session=await call({action:'session_create',contact_id:contact.id,request_id:'layout-session'});
  const group=await call({action:'group_create',name:'整理方案',members:[contact.id],host_contact:contact.id,request_id:'layout-group'});
  assert(session.id&&group.id);
  phase('共创群快聊与成员浮层');
  await drawer('groups');await point(home,room);
  const reader=()=>until(home,'消息正文',()=>{
   const n=document.querySelector('.gr-messages .chat-main'),r=document.querySelector('.gr-scroll');
   return n?.clientWidth&&{width:n.clientWidth,area:r.clientWidth,top:r.scrollTop,live:document.querySelectorAll('.gr-messages [data-halo-live=true]').length};
  });
  await until(home,'可见消息动效',()=>document.querySelector('.gr-messages [data-halo-live=true]')!==null);
  const before=await reader();
  assert(await evaluate(home,()=>[...document.querySelectorAll('.paper-quick')].every(n=>!n.checkVisibility())));
  await point(home,'.gr-room [data-members]');
  await until(home,'群成员',()=>document.querySelectorAll('.gr-member').length===3);
  const after=await reader();
  assert(before.width>before.area*.55&&after.width===before.width&&Math.abs(after.top-before.top)<=2);
  await capture(home,'01-members');
  await point(home,'#growth-members button.gr-member');
  await until(home,'共创名片只读',()=>{
   const card=document.querySelector('dialog.ce-public[open]');
   return !!card?.querySelector('.ce-name')?.textContent&&!card.querySelector('input,textarea,select,[contenteditable],button:not(.ce-close)');
  });
  await capture(home,'01-public-profile');
  await point(home,'.ce-public .ce-close');
  await until(home,'关闭资料后保持成员列表',()=>!document.querySelector('dialog.ce-public[open]')&&document.querySelector('#growth-members')?.checkVisibility());
  report.actions.push({before,after});
  await point(home,'.gr-room [data-drawer-close]');
  const composer='.gr-room textarea',draft='跨窗口的草稿';
  await type(home,composer,draft);
  phase('双击共创群、收起抽屉、独立发送');
  await point(home,room,'double');
  const growth=await pane('.gr-room');
  await drawer(null);
  await until(growth,'共创草稿交接',text=>document.querySelector('.gr-room textarea')?.value===text,draft);
  await point(growth,'.gr-room [data-members]');await capture(growth,'02-room');
  await point(growth,'.gr-room [data-drawer-close]');await point(growth,'.gr-room .gv-send');
  await until(growth,'发送后草稿清空',()=>!document.querySelector('.gr-room textarea').value);
  assert.equal(sends,1);report.actions.push({sends});await close(growth);
  phase('普通群聊独立草稿');
  await drawer('groups');
  const groupRow='#home-inbox [data-group="'+group.id+'"]';
  await point(home,groupRow);await until(home,'普通群聊',()=>document.querySelector('#group-view textarea')?.checkVisibility());
  await type(home,'#group-view textarea',draft);await point(home,groupRow,'double');
  const regular=await pane('#group-view');
  await until(regular,'群草稿交接',text=>document.querySelector('#group-view textarea')?.value===text,draft);
  await capture(regular,'03-group');await close(regular);
  phase('汉堡按钮长按拖出联系人');
  handlers.set('moduleDragPreview',(p,...args)=>{
   if(p.module==='contacts')gesture.push({action:p.action,drop:p.drop,out:p.out,image:!!p.art});
   return oldPreview(p,...args);
  });
  const openBefore=await evaluate(home,()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded'));
  for(const mode of ['return','escape']){
   await point(home,menu,mode);
   const current=await evaluate(home,()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded'));
   assert.equal(current,openBefore);assert.equal(gesture.at(-1)?.drop,false);
  }
  await point(home,menu,'drag');
  const directory=await pane('#contacts-view');
  assert.deepEqual(gesture.filter(g=>g.action==='end').map(g=>g.drop),[false,false,true]);
  assert(gesture.some(g=>g.action==='begin'&&g.image)&&gesture.some(g=>g.action==='move'&&g.out));
  report.actions.push({gesture});
  const positions=await until(directory,'联系人姓名列对齐',()=>{
   const rows=[...document.querySelectorAll('#contacts-view .cp-row .cp-name')].filter(n=>n.checkVisibility());
   if(rows.length<4||!document.querySelector('#contacts-view [data-growth-team]'))return;
   return rows.map(n=>n.getBoundingClientRect().x);
  });
  assert(Math.max(...positions)-Math.min(...positions)<1.5);
  report.actions.push({positions});await capture(directory,'04-directory');
  phase('联系人本窗进入群聊和原位返回');
  await point(directory,'#cp-tab-groups');
  const local='#contacts-view [data-key="group:'+group.id+'"]',shared='#contacts-view [data-public-room="eyra"]';
  for(const [selector,kind,view,id] of [[local,'group','#group-view','group:'+group.id],[shared,'growth','#growth-room-view','public:eyra-growth']]){
   await point(directory,selector);
   await until(directory,'群聊在联系人本窗显示',async ([s,kind])=>{
    const d=await window.aieyraExtension.describe();
    return !d.chatTarget&&d.session_scope?.kind===kind&&document.querySelector(s+' textarea')?.checkVisibility();
   },[view,kind]);
   await capture(directory,'04-'+kind);
   assert(await evaluate(directory,s=>{
    const page=document.querySelector(s);
    return !page.querySelector('.gv-back,.gr-back')&&getComputedStyle(page.querySelector('.gv-head')).position==='absolute';
   },view));
   directory.focus();
   for(const type of ['keyDown','keyUp'])directory.sendInputEvent({type,keyCode:'Escape'});
   await until(directory,'回到原群聊行',async key=>{
    const d=await window.aieyraExtension.describe();
    return !d.session_scope&&document.activeElement?.dataset.key===key&&document.querySelector('#cp-tab-groups').getAttribute('aria-selected')==='true';
   },id);
  }
  await point(directory,shared,'double');
  const detached=await pane('#growth-room-view');
  assert.notEqual(detached.id,directory.id);
  assert(await evaluate(directory,()=>document.querySelector('#contacts-view').checkVisibility()));
  report.actions.push({directory:directory.id,detached:detached.id});
  await close(detached);await close(directory);
  phase('智能体工具显示与草稿选区');
  handlers.set('conversation',async(p,...args)=>{
   const result=await oldChat(p,...args);
   if(p.action!=='snapshot'||p.id!==session.id||!result.agent)return result;
   const agent={...result.agent,state:'running',generation:1};
   return {...result,agent,activity:{items:[{id:'layout-activity',agent:agent.id,generation:1,tool:'read_file',state:'running',started_at:Date.now()}]}};
  });
  await drawer('sessions');
  const row='#home-inbox [data-key="'+session.id+'"]';
  await point(home,row);
  const key='conversation:'+session.id;
  const quick=await waitFor('快聊',()=>extensions.contents(key),15000);
  await until(quick,'工具流',()=>document.querySelector('.aieyra-tool-stream .aieyra-t-row')?.checkVisibility()&&!document.querySelector('#message').disabled);
  await type(quick,'#message',draft);
  await evaluate(quick,()=>document.querySelector('#message').setSelectionRange(1,3));
  await point(home,row,'double');
  const agent=await pane('#conversation-scroll');
  assert.equal(agent.id,quick.id);await drawer(null);
  const editor=await evaluate(agent,()=>{
   const input=document.querySelector('#message'),reader=document.querySelector('#conversation-scroll');
   return {value:input.value,range:[input.selectionStart,input.selectionEnd],width:input.clientWidth,overflow:reader.scrollWidth-reader.clientWidth,active:document.activeElement.id};
  });
  assert.equal(editor.value,draft);assert.deepEqual(editor.range,[1,3]);assert(editor.width>100&&editor.overflow<2);
  report.actions.push({editor});await capture(agent,'05-tool');await close(agent);
  phase('已完成');
 }catch(error){
  await capture(home,'failure').catch(()=>{});throw error;
 }finally{
  handlers.set('growthRoom',oldRoom);handlers.set('conversation',oldChat);handlers.set('moduleDragPreview',oldPreview);
 }
};
