'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {webContents,BrowserWindow,dialog}=require('electron');
const {evaluate,waitFor,configureModel}=require('../desktop-wire.cjs');
const {openApp,pointClick,openSection}=require('../program-navigation.cjs');

module.exports=async function({home,extensions,moduleRuntime,core,config,folder,report,save}){
 const phase=label=>{report.phase=label;save();};
 const capture=async(wc,name)=>fs.writeFileSync(path.join(folder,name+'.png'),(await wc.capturePage(undefined,{stayAwake:true})).toPNG());
 const until=(wc,label,fn,arg)=>waitFor(label,()=>evaluate(wc,fn,arg),20000);
 const owner=BrowserWindow.getAllWindows().find(w=>w.webContents===home||w.contentView.children.some(v=>v.webContents===home));
 const app=async key=>{
  try{await openApp(home,key);}catch(error){
   report.appMenu=await evaluate(home,async()=>({view:document.body.dataset.view,land:document.body.dataset.land,expanded:document.querySelector('#dock-apps')?.getAttribute('aria-expanded'),list:await window.aieyra.apps({action:'list'})}));
   report.menus=await Promise.all(webContents.getAllWebContents().filter(w=>!w.isDestroyed()&&w.getURL().endsWith('/surface-menu.html')).map(w=>evaluate(w,()=>document.body.innerText)));
   throw error;
  }
  await waitFor(key+' 窗口',()=>extensions.contents(key));await extensions.ready(key);return extensions.contents(key);
 };
 const call=async args=>{const r=await core('workspace.conversation',args);assert.notEqual(r?.ok,false,r?.error);return r;};
 configureModel(config,1);owner.show();owner.focus();
 if(report.part==='project-canvas'){await canvas();return;}
 phase('三个抽屉列表与同名群聊');
 const contact=await call({action:'contact_create',request_id:'navigation-person',name:'林溪'});
 const group=await call({action:'group_create',request_id:'navigation-group',name:'设计评审',members:[contact.id],host_contact:contact.id});
 async function drawer(){
  await until(home,'会话按钮停止移动',()=>!document.body.classList.contains('workspace-sliding'));
  if(await evaluate(home,()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')!=='true'))await pointClick(home,'#dock-sessions');
  await until(home,'抽屉落位',()=>document.querySelector('#home-inbox')?.checkVisibility()&&!document.body.classList.contains('workspace-sliding'));
 }
 const groupRow='.sd-row[data-group="'+group.id+'"]',opened=[];
 for(const tab of ['sessions','groups']){
  await drawer();await pointClick(home,'#sd-tab-'+tab);
  try{await until(home,'群名',s=>document.querySelector(s+' .sd-name')?.textContent==='设计评审',groupRow);}
  catch(error){
   report.drawerState=await evaluate(home,()=>({view:document.body.dataset.view,open:document.querySelector('#dock-sessions')?.ariaExpanded,tab:document.querySelector('.sd-tab[aria-selected=true]')?.id,notice:document.querySelector('.sd-notice')?.innerText,rows:[...document.querySelectorAll('#home-inbox .sd-name')].map(n=>n.textContent)}));
   await capture(home,'drawer-failure');save();throw error;
  }
  await capture(home,'drawer-'+tab);await pointClick(home,groupRow);
  opened.push(await until(home,'打开原群',()=>document.body.dataset.view==='group-view'&&document.querySelector('#group-view')?.getAttribute('aria-label')==='设计评审'&&document.body.dataset.groupId));
 }
 assert.deepEqual(opened,[group.id,group.id]);await drawer();await pointClick(home,'#sd-tab-people');
 await until(home,'联系人',id=>document.querySelector('[data-key="person:'+id+'"] .sd-name')?.textContent==='林溪',contact.id);
 await capture(home,'drawer-people');
 await evaluate(home,()=>document.querySelector('#sd-tab-people').focus());
 home.sendInputEvent({type:'keyDown',keyCode:'Right'});home.sendInputEvent({type:'keyUp',keyCode:'Right'});
 await until(home,'方向键切入群聊',()=>document.activeElement?.id==='sd-tab-groups'&&document.activeElement.getAttribute('aria-selected')==='true');
 report.actions.push({opened,keyboard:true});await pointClick(home,'#dock-sessions');
 phase('中枢左侧坐标');
 const center=await app('center');
 const positions=wc=>until(wc,'固定功能图标',()=>{
  const nodes=[...document.querySelectorAll('.program-menu-sections [data-program-section]')];
  return nodes.length>0&&nodes.map(n=>{const r=n.getBoundingClientRect();return {id:n.dataset.programSection,x:r.x,y:r.y,w:r.width,h:r.height};});
 });
 const compare=async(wc,label)=>{const row=await positions(wc);if(report.fixed)assert.deepEqual(row,report.fixed,label);else report.fixed=row;await capture(wc,label);};
 for(const page of ['overview','updates','knowledge','neural']){
  await pointClick(center,'.center-pages [data-page="'+page+'"]');await compare(center,'center-'+page);
 }
 assert.deepEqual(report.fixed.map(r=>r.id),['center']);
 phase('从其他程序开启与编辑同一联系人');
 await drawer();await pointClick(home,'#sd-tab-people');
 assert.equal(await evaluate(home,()=>document.body.dataset.view),'center-module-view');
 const person='[data-key="person:'+contact.id+'"]',edit=person+' .sd-person-edit',open=person+' .sd-person-open';
 const key=code=>{home.sendInputEvent({type:'keyDown',keyCode:code});home.sendInputEvent({type:'keyUp',keyCode:code});};
 const session=()=>until(home,'联系人私聊',()=>document.body.dataset.view==='conversation-view'&&document.body.dataset.conversationId);
 const initial=await call({action:'contact',id:contact.id});
 for(const s of initial.sessions)await call({action:'session_delete',id:s.id,request_id:'clear-'+s.id});
 assert.equal((await call({action:'contact',id:contact.id})).sessions.length,0);
 for(const width of [1180,460]){
  owner.setMinimumSize(320,300);owner.setSize(width,750);
  await waitFor('实际窗口宽度',()=>Math.abs(owner.getSize()[0]-width)<2);
  await until(home,'抽屉按钮等宽高且可命中',()=>!document.body.classList.contains('workspace-sliding')&&[...document.querySelectorAll('.sd-tabs button')].every(b=>{
   const r=b.getBoundingClientRect(),radius=getComputedStyle(b).borderTopLeftRadius;
   return r.width>20&&Math.abs(r.width-r.height)<1&&(radius==='50%'||parseFloat(radius)>=r.width/2)&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }));
  await capture(home,'contacts-'+width);
 }
 async function typeInto(selector,text){
  await pointClick(home,selector);await until(home,'输入焦点',s=>document.activeElement===document.querySelector(s),selector);
  const input=home.debugger,own=!input.isAttached();
  if(own)input.attach('1.3');
  try{await input.sendCommand('Input.insertText',{text});}finally{if(own)input.detach();}
 }
 await evaluate(home,()=>{
  window.drawerClicks=[];document.addEventListener('click',event=>window.drawerClicks.push({id:event.target.closest('button,input')?.id,x:event.clientX,y:event.clientY}),true);
 });
 try{
  await pointClick(home,'#sd-find');await typeInto('#sd-filter','林溪');
  await until(home,'搜索命中唯一联系人',s=>document.querySelectorAll('.sd-person').length===1&&document.querySelector(s)?.checkVisibility(),open);
 }catch(error){
  report.search=await evaluate(home,()=>{
   const field=document.querySelector('#sd-filter'),button=document.querySelector('#sd-find'),bounds=button.getBoundingClientRect();
   return {field:field.getBoundingClientRect().toJSON(),hidden:field.hidden,value:field.value,focus:document.activeElement.id,open:button.ariaExpanded,
    button:bounds.toJSON(),hit:document.elementFromPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2)?.outerHTML.slice(0,180),
    tab:document.querySelector('.sd-tab[aria-selected=true]').id,zoom:devicePixelRatio,clicks:window.drawerClicks};
  });await capture(home,'search-failure');save();throw error;
 }
 await pointClick(home,open);
 // Exercise a second activation while the first Core request is in flight.
 await evaluate(home,s=>document.querySelector(s)?.click(),open);
 const first=await session();
 await drawer();await pointClick(home,'#sd-tab-people');
 await evaluate(home,s=>document.querySelector(s).focus(),edit);key('Space');
 await until(home,'键盘编辑联系人',()=>document.querySelector('.contact-editor:modal .ce-name')?.value==='林溪');
 await evaluate(home,()=>{const input=document.querySelector('.contact-editor:modal .ce-name');input.focus();input.select();});
 await home.insertText('小林');await pointClick(home,'.contact-editor:modal .ce-save');
 await until(home,'资料已保存',()=>!document.querySelector('.contact-editor:modal'));
 await until(home,'改名后联系人仍可见',s=>document.querySelector(s+' .sd-name')?.textContent==='小林',person);
 await pointClick(home,'#dock-sessions');
 const launcher=path.resolve(__dirname,'../../..','Aieyra OS.exe');
 await require('node:util').promisify(require('node:child_process').execFile)(launcher,['-config',config,'-module','contacts'],{windowsHide:true,timeout:20000});
 await until(home,'旧启动命令打开抽屉',()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')==='true'&&document.querySelector('#sd-tab-people').getAttribute('aria-selected')==='true'&&!document.body.classList.contains('workspace-sliding'));
 await pointClick(home,open);await until(home,'重新进入私聊',()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')==='false');assert.equal(await session(),first);
 const restored=await call({action:'contact',id:contact.id});
 assert.equal(restored.name,'小林');assert.deepEqual(restored.sessions.map(s=>s.id),[first]);
 assert(!extensions.contents('contacts'));owner.setSize(1180,750);
 report.actions.push({contact:contact.id,first,afterEdit:restored.sessions[0].id,centerSections:report.fixed.map(r=>r.id),widths:[1180,460]});save();
 if(report.part==='contact-drawer')return;
 const office=await app('link');const officeTabs=await positions(office);
 assert.deepEqual(officeTabs.map(r=>r.id),['link','servers']);await capture(office,'link-office');
 await openSection(office,'servers');await waitFor('服务器窗口',()=>extensions.contents('servers'));await extensions.ready('servers');
 const servers=extensions.contents('servers');assert.deepEqual(await positions(servers),officeTabs);await capture(servers,'link-servers');
 await openSection(servers,'link');assert.deepEqual(await positions(office),officeTabs);
 phase('设置原分类');
 const settings=await app('settings');await pointClick(settings,'.onboard-header #appearance-tab');
 assert(await evaluate(settings,()=>document.querySelector('#appearance-tab').getAttribute('aria-selected')==='true'&&!document.querySelector('.program-menu')));
 await capture(settings,'settings-attached');await moduleRuntime.action({module:'settings',action:'detach'});
 await pointClick(settings,'.onboard-header #profile-tab');await capture(settings,'settings-detached');
 await moduleRuntime.action({module:'settings',action:'dock'});
 await canvas();
 async function canvas(){
 phase('项目对话与同一张画布');
 const coding=await app('coding');
 coding.on('console-message',(_e,level,message)=>{const value=typeof level==='object'?level.message:message;if(value){(report.console??=[]).push(String(value).slice(0,600));save();}});
 const editor=await until(coding,'完整画布',()=>{const f=document.querySelector('#workbench');return f?.contentDocument?.querySelector('.workflow-canvas')?.checkVisibility()&&f.dataset.activeProject;}).catch(async error=>{
  report.workbench=await evaluate(coding,()=>{
   const frame=document.querySelector('#workbench'),doc=frame?.contentDocument;
   return {frame:frame?.getAttribute('srcdoc')?.length,project:frame?.dataset.project,active:frame?.dataset.activeProject,
    status:document.querySelector('#app-notice')?.textContent,url:doc?.baseURI,ready:doc?.readyState,
    resources:[...doc?.scripts||[]].map(s=>s.src),body:doc?.body?.innerText.slice(0,400)};
  });
  await capture(coding,'canvas-load-state');throw error;
 });
 const read=()=>evaluate(coding,async()=>{const api=window.aieyraApp;const {binding}=await api.invoke({action:'status'});return api.invoke({action:'canvas_read',project_key:binding.project_key});});
 const fold=async()=>{await until(coding,'聊天可折叠',()=>document.body.dataset.chatTransition==='idle');if(await evaluate(coding,()=>document.body.dataset.chatExpanded==='true'))await pointClick(coding,'.chat-layer-fold');};
 await fold();await capture(coding,'canvas-ready');
 const note='原位置的便签';await pointClick(coding,'#canvas-add');await until(coding,'便签输入',()=>document.querySelector('#canvas-note').checkVisibility());
 await evaluate(coding,n=>{document.querySelector('#canvas-text').value=n;document.querySelector('#canvas-note').requestSubmit();},note);
 const card=await waitFor('原版画布绘出便签',async()=>{const n=(await read()).nodes?.find(x=>x.title===note);return n&&await evaluate(coding,id=>!!document.querySelector('#workbench').contentDocument.querySelector('[data-node-id="'+id+'"]'),n.id)&&n;});
 await evaluate(coding,id=>document.querySelector('#workbench').contentDocument.querySelector('[data-node-id="'+id+'"] .coding-reference').click(),card.id);
 await until(coding,'@进入群输入',id=>document.querySelector('#message').value.includes(id),card.id);
 await capture(coding,'canvas-chat');await fold();
 const originalDoc=await evaluate(coding,()=>{const w=document.querySelector('#workbench').contentWindow;return w.__navigationSample=crypto.randomUUID();});
 const old=dialog.showOpenDialog;
 try{
  for(const name of ['春季项目','冬季项目','春季项目']){
   const dir=path.join(path.dirname(config),name);fs.mkdirSync(dir,{recursive:true});
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]});
   await pointClick(coding,'#canvas-project');
   await until(coding,name,n=>document.querySelector('#canvas-project span')?.textContent===n,name);
   const data=await read();
   await until(coding,'切到同项目',id=>document.querySelector('#workbench').dataset.activeProject===id,data.projectId);
   report.actions.push({project:name,id:data.projectId});
  }
 }finally{dialog.showOpenDialog=old;}
 await moduleRuntime.action({module:'workspace',action:'detach'});assert.equal(extensions.contents('coding'),coding);
 await moduleRuntime.action({module:'workspace',action:'dock'});assert.equal(extensions.contents('coding'),coding);
 assert.equal(await evaluate(coding,()=>document.querySelector('#workbench').contentWindow.__navigationSample),originalDoc);
 assert(!extensions.contents('workspace'));report.actions.push({editor,card:card.id,instance:coding.id});save();
 }
};
