'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {evaluate,waitFor,configureModel}=require('./desktop-wire.cjs');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function run({home,extensions,moduleRuntime,config,core,quit}){
 assert.equal(process.env.AIEYRA_FOREGROUND_DEMO,config);
 const root=process.env.AIEYRA_ROOT,file=path.join(path.dirname(config),'contact-new-session.json');
 const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'Program/contacts/contacts.mjs'))).digest('hex');
 const report={passed:false,source:digest,config,pid:process.pid,corePid:process.ppid,cases:[]};
 const save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2));
 if(process.env.AIEYRA_TRACE_RETIRED_EXTENSIONS==='1')observeRetiredExtensions(path.dirname(file));
 const step=phase=>{report.phase=phase;save();};
 const call=p=>core('workspace.conversation',p);
 const server=http.createServer((_req,res)=>res.writeHead(503).end());
 const request=http.request;let active,release;
 const view=()=>evaluate(home,()=>({view:document.body.dataset.view,conversation:document.body.dataset.conversationId||''}));
 async function nativeClick(wc,selector,count=1){
  const point=await waitFor('visible '+selector,()=>evaluate(wc,selector=>{
   const n=document.querySelector(selector);if(!n||!n.checkVisibility())return null;
   n.scrollIntoView({block:'nearest'});const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
  },selector),9000);
  wc.focus();wc.sendInputEvent({type:'mouseMove',...point});await sleep(120);
  const hit=await evaluate(wc,({selector,p})=>document.querySelector(selector).contains(document.elementFromPoint(p.x,p.y)),{selector,p:point});
  assert(hit,'control is covered: '+selector);
  for(let i=0;i<count;i++){wc.sendInputEvent({type:'mouseDown',button:'left',clickCount:i+1,...point});wc.sendInputEvent({type:'mouseUp',button:'left',clickCount:i+1,...point});}
 }
 const tab=async id=>{await waitFor('tab '+id,()=>evaluate(home,id=>!!document.getElementById(id)?.onclick,id));await evaluate(home,id=>document.getElementById(id).click(),id);};
 async function show(entry){
  if(entry==='home'){
   await moduleRuntime.action({module:'home',action:'open'});
   await waitFor('home ready',()=>evaluate(home,()=>!!document.getElementById('dock-home')?.onclick));
   if(!await evaluate(home,()=>document.getElementById('sd-new')?.checkVisibility()))await tab('dock-home');
   await waitFor('home session drawer',()=>evaluate(home,()=>document.getElementById('sd-new')?.checkVisibility()));
   return home;
  }
  if((await view()).view!=='contacts-module-view')await tab('dock-contacts');
  await extensions.ready('contacts');
  const wc=extensions.contents('contacts');
  if(await evaluate(wc,()=>!document.body.dataset.roomWindow&&document.body.dataset.view==='group-view')){
   wc.focus();
   wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});
   wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});
   await waitFor('return to contacts',()=>evaluate(wc,()=>document.querySelector('#contacts-view')?.checkVisibility()));
  }
  return wc;
 }
 const selector=(entry,id)=>entry==='home'?'.sd-pick[data-contact="'+id+'"]':'.cp-row[data-key="'+id+'"] button[aria-label="新会话"]';
 async function clickCreate(entry,wc,id,count=1){
  if(entry==='home')await nativeClick(wc,'#sd-new');
  await nativeClick(wc,selector(entry,id),count);
 }
 try{
  if(process.env.AIEYRA_CONTACT_ROSTER==='1'){
   const pane=await show('contacts');
   const catalog=await call({action:'contacts',include_archived:true});
   const current=catalog.filter(row=>!row.archived_contact);
   const rows=await waitFor('contact roster',()=>evaluate(pane,()=>{
    const rows=[...document.querySelectorAll('.cp-section[data-column="people"] .cp-row[data-key]')];
    if(rows.length!==10)return false;
    return rows.map(row=>({id:row.dataset.key,name:row.querySelector('.cp-name').textContent,
     bio:row.querySelector('.cp-desc').textContent,program:row.dataset.program||'',actions:[...row.querySelectorAll('button')].map(button=>button.getAttribute('aria-label'))}));
   }));
   assert.equal(current.length,10);
   for(const row of rows){
    const person=current.find(person=>person.id===row.id);
    assert(person&&row.name===person.name&&row.bio&&row.bio===person.description);
   }
   for(const program of ['browser','center','contacts','link','servers','settings','workspace'])
    assert.equal(rows.filter(row=>row.program===program).length,1);
   for(const person of ['eyra','cota','vaya'])assert.equal(current.filter(row=>row.builtin===person).length,1);
   const aria=rows.find(row=>row.program==='workspace');
   assert.deepEqual(aria.actions,['打开 Workspace','新会话','资料']);
   report.cases.push({passed:false,rows});
   step('roster-visible');
   fs.writeFileSync(path.join(path.dirname(config),'contact-roster.png'),(await pane.capturePage()).toPNG());
   await nativeClick(pane,'.cp-row[data-program="workspace"] button[aria-label="打开 Workspace"]');
   await waitFor('Workspace window requested',()=>extensions.contents('workspace'));
   await extensions.ready('workspace');
   const canvas=extensions.contents('workspace');
   const opened=await waitFor('Workspace canvas',()=>evaluate(canvas,()=>({
    title:document.title,toolbar:!!document.querySelector('[aria-label="Workspace"]'),ready:!!window.aieyraConfig
   })).then(result=>result.ready&&result));
   const selected=await waitFor('Workspace selected',async()=>{const state=await view();return String(state.view).startsWith('workspace-')&&state;});
   const binding=await call({action:'program',program:'workspace'});
   assert.equal(binding.contact.id,aria.id);
   assert.equal((await call({action:'contact',id:aria.id})).sessions.length,0);
   Object.assign(report.cases[0],{passed:true,opened,selected,binding:binding.contact.id});
   report.passed=true;step('complete');return;
  }
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  configureModel(config,server.address().port);
  if(process.env.AIEYRA_CONTACT_CONTRAST==='1'){
   const pane=await show('contacts');
   const model=require('../Client/Desktop/src/config.cjs').load(config).settings.matrix_profile;
   await require('./contact-contrast.cjs')({home,pane,model,call,moduleRuntime,extensions,nativeClick,report,save,dir:path.dirname(config)});
   report.passed=report.cases.every(row=>row.passed);step('complete');return;
  }
  if(process.env.AIEYRA_CONTACT_COLUMNS==='1'){
   const pane=await show('contacts');
   const model=require('../Client/Desktop/src/config.cjs').load(config).settings.matrix_profile;
   await require('./contact-columns.cjs')({pane,model,call,moduleRuntime,extensions,show,view,report,save,dir:path.dirname(config)});
   report.passed=report.cases.every(row=>row.passed);step('complete');return;
  }
  if(process.env.AIEYRA_CONTACT_ACTION_FOCUS==='1'){
   const pane=await show('contacts');
   const model=require('../Client/Desktop/src/config.cjs').load(config).settings.matrix_profile;
   for(const placement of ['attached','detached']){
    if(placement==='detached')await moduleRuntime.action({module:'contacts',action:'detach'});
    const create=name=>call({action:'contact_create',request_id:crypto.randomUUID(),name,model_id:model});
    const target=await create('资料目标 '+placement),other=await create('更新来源 '+placement);
    const row='.cp-row[data-key="'+target.id+'"]',selector=row+' button[aria-label="资料"]';
    const rowName=(id,name)=>waitFor('contact update',()=>evaluate(pane,({id,name})=>
     document.querySelector('.cp-row[data-key="'+id+'"] .cp-name')?.textContent===name,{id,name}));
    await rowName(target.id,target.name);
    pane.focus();
    await evaluate(pane,s=>{
     const b=document.querySelector(s);b.scrollIntoView({block:'center'});b.focus();window.heldProfileButton=b;
    },selector);
    await call({action:'contact_update',id:other.id,name:other.name+'改'});await rowName(other.id,other.name+'改');
    const focus=await evaluate(pane,s=>({same:document.querySelector(s)===window.heldProfileButton,focused:document.activeElement.matches(s)}),selector);
    report.cases.push({placement,action:'background',...focus,passed:focus.same&&focus.focused});save();
    const current=await evaluate(pane,s=>{
     const b=document.querySelector(s);b.focus();const r=b.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    },selector);
    pane.sendInputEvent({type:'mouseMove',...current});await sleep(250);
    const hit=await evaluate(pane,({s,p})=>document.querySelector(s).contains(document.elementFromPoint(p.x,p.y)),{s:selector,p:current});
    assert(hit,'profile button is covered');
    await evaluate(pane,()=>{
     window.contactClickTrace=[];
     for(const name of ['mousedown','mouseup','click'])document.addEventListener(name,event=>{
      const target=event.target.closest('button,.cp-row');
      window.contactClickTrace.push([name,target?.getAttribute('aria-label'),target?.closest('.cp-row')?.dataset.key]);
     },{once:true,capture:true});
    });
    pane.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...current});
    await waitFor('actual press',()=>evaluate(pane,()=>window.contactClickTrace.length>0));
    const renamed=target.name+'改';
    await call({action:'contact_update',id:target.id,name:renamed});await rowName(target.id,renamed);
    const releaseHit=await evaluate(pane,({s,p})=>{
     const b=document.querySelector(s);
     return {same:b===window.heldProfileButton,hit:b.contains(document.elementFromPoint(p.x,p.y)),rect:b.getBoundingClientRect().toJSON()};
    },{s:selector,p:current});
    pane.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...current});
    await waitFor('opened profile',()=>evaluate(pane,()=>!!document.querySelector('.contact-editor[open]')),2500).catch(()=>{});
    const opened=await evaluate(pane,()=>({open:!!document.querySelector('.contact-editor[open]'),name:document.querySelector('.contact-editor .ce-name')?.value}));
    report.cases.push({placement,action:'held-click',...opened,trace:await evaluate(pane,()=>window.contactClickTrace),current,releaseHit,passed:opened.open&&opened.name===renamed});save();
    if(opened.open)await nativeClick(pane,'.contact-editor .ce-close');
    for(const reason of ['move-away','deleted']){
     const point=await evaluate(pane,s=>{
      const button=document.querySelector(s);button.focus();button.scrollIntoView({block:'nearest'});
      const r=button.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
     },selector);
     pane.sendInputEvent({type:'mouseMove',...point});await sleep(160);
     pane.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...point});
     let end=point;
     if(reason==='deleted'){
      await call({action:'contact_delete',id:target.id});
      await waitFor('removed target',()=>evaluate(pane,s=>!document.querySelector(s),selector));
     }else{
      await call({action:'contact_update',id:other.id,name:other.name+'再改'});await rowName(other.id,other.name+'再改');
      end={x:5,y:5};pane.sendInputEvent({type:'mouseMove',...end});
     }
     pane.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...end});await sleep(450);
     const dialogs=await evaluate(pane,()=>document.querySelectorAll('.contact-editor[open]').length);
     report.cases.push({placement,action:reason,dialogs,passed:dialogs===0});save();
    }
   }
   report.passed=report.cases.every(row=>row.passed);step('complete');return;
  }
  http.request=function(...args){
   const req=request.apply(this,args);if(req.path!=='/v1/rpc')return req;
   const end=req.end;req.end=function(body,...tail){
    const wire=Buffer.isBuffer(body)&&JSON.parse(body.toString()),p=wire?.arguments,c=active;
    if(c&&wire.action==='workspace.conversation'&&p?.action==='session_create'&&p.contact_id===c.contact){
     c.requests.push(p.request_id);save();
     if(c.mode==='lost'&&c.requests.length===1){
      req.prependOnceListener('response',res=>{c.droppedStatus=res.statusCode;save();res.destroy(Error('AIDEBUG create response interrupted'));});
     }
     if(c.mode!=='lost'){void c.gate.then(()=>end.call(req,body,...tail));return req;}
    }
    return end.call(this,body,...tail);
   };return req;
  };
  for(const [entry,mode] of ['contacts','home'].flatMap(entry=>['double','lost','leave','group','intentional'].map(mode=>[entry,mode]))){
   step(entry+' '+mode);
   const model=require('../Client/Desktop/src/config.cjs').load(config).settings.matrix_profile;
   const fixture=await call({action:'contact_create',request_id:'contact-'+entry+'-'+mode,name:entry+' '+mode,model_id:model});
   const id=fixture.id,initial=fixture.sessions.map(s=>s.id),wc=await show(entry);
   const c=active={entry,mode,contact:id,initial,requests:[]};report.cases.push(c);
   if(mode==='group'){
    c.group=(await call({action:'group_create',request_id:'group-'+entry,name:'目标群 '+entry,members:[id],host_contact:id})).id;assert(c.group);
   }
   Object.defineProperty(c,'gate',{value:new Promise(resolve=>release=resolve)});
   const loaded=await evaluate(wc,async()=>{
    const {createContactStore}=await import('../../../Program/contacts/contacts.mjs');
    return {url:new URL('../../../Program/contacts/contacts.mjs',location.href).href,store:createContactStore.toString()};
   });
   c.rendererSource=loaded.url;
   const source=fs.readFileSync(require('node:url').fileURLToPath(loaded.url),'utf8');
   assert(source.includes(loaded.store));assert.equal(crypto.createHash('sha256').update(source).digest('hex'),digest);
   await clickCreate(entry,wc,id,entry==='contacts'&&mode==='double'?2:1);
   await waitFor('first request on wire',()=>c.requests.length);
   if(mode==='double'&&entry==='home')await clickCreate(entry,wc,id);
   if(mode==='lost'){
    await waitFor('fault after successful response',()=>c.droppedStatus===200);
    await sleep(350);await clickCreate(entry,wc,id);
    await waitFor('retry reaches wire',()=>c.requests.length>=2);
   }
   if(mode==='leave'){
    await tab('api-bubble');await waitFor('settings visible before confirmation',async()=>(await view()).view==='settings-view');c.beforeRelease=await view();
   }
   if(mode==='group'){
    const pane=await show('contacts');await require('./group-receipts.cjs').openGroup(pane,c.group);
    c.beforeRelease={...await view(),group:await evaluate(pane,()=>document.body.dataset.groupId)};
   }
   release();await waitFor('created in Core',async()=>(await call({action:'contact',id})).sessions.length>initial.length);
   if(mode!=='leave'&&mode!=='group')await waitFor('new conversation visible',async()=>(await view()).view==='conversation-view',9000).catch(e=>{c.navigationError=e.message;});
   if(mode==='intentional'){
    c.firstConversation=(await view()).conversation;await clickCreate(entry,await show(entry),id);
    await waitFor('second intentionally created conversation',async()=>{const v=await view();return v.view==='conversation-view'&&v.conversation!==c.firstConversation;},9000);
   }
   await sleep(1000);const detail=await call({action:'contact',id});
   c.added=detail.sessions.map(s=>s.id).filter(id=>!initial.includes(id));c.after=await view();
   if(mode==='group'){
    const pane=extensions.contents('contacts');
    c.after.group=await evaluate(pane,()=>document.querySelector('#group-view textarea')?.checkVisibility()?document.body.dataset.groupId:null);
   }
   const count=mode==='intentional'?2:1;
   const rightView=mode==='leave'?c.after.view==='settings-view':mode==='group'?c.after.view==='contacts-module-view'&&c.after.group===c.group
    :c.after.view==='conversation-view'&&c.added.includes(c.after.conversation);
   c.passed=c.added.length===count&&new Set(c.requests).size===count&&rightView;
   save();active=null;
  }
  report.passed=report.cases.every(c=>c.passed);step('complete');
 }catch(error){report.error=error.stack;}
 finally{release?.();http.request=request;save();server.close();await quit();}
}
module.exports={run};

function observeRetiredExtensions(dir){
 const {ipcMain,app,webContents}=require('electron');
 const remove=ipcMain.removeHandler,late=[];
 const output=path.join(dir,'retired-extension-calls.json');
 function save(){fs.writeFileSync(output,JSON.stringify({late},null,2));}
 ipcMain.removeHandler=function(channel){
  if(channel!=='extension:invoke')return remove.call(this,channel);
  const sources=new Map(webContents.getAllWebContents().map(w=>[w.id,path.basename(w.getURL().split('?')[0])]));
  remove.call(this,channel);ipcMain.removeHandler=remove;
  // Observe the rejected call after shutdown without running any operation.
  ipcMain.handle(channel,(event,p={})=>{
   late.push({source:sources.get(event.sender.id)||'destroyed',method:p.method,action:p.args?.action});save();
   return {ok:false,error:'程序窗口已关闭'};
  });
  save();
 };
 app.once('will-quit',()=>{ipcMain.removeHandler=remove;save();});
}
