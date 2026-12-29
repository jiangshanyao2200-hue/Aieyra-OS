'use strict';
// AI-CHAIN: hub.engine -> contacts.drawer | same host, nonpersistent partition, synthetic contact RPC | contacts | contacts.drawer
const path=require('node:path'),{fileURLToPath}=require('node:url');
async function mount(){
 const {setupContacts}=await import('../../../Program/contacts/contacts.mjs');
 const people=['a','b','c'].map(id=>({id,name:id.toUpperCase(),prompt:'Test contact '+id,tools:[],sessions:[{id:'session-'+id,title:id.toUpperCase()}]}));
 people.push({id:'nova',name:'Nova',program:'hub',tools:[]});
 const groups=['x','y'].map(id=>({id,name:id.toUpperCase(),members:[{key:'a',name:'A'},{key:'b',name:'B'}]}));
 const faces=new Map(),stats=window.labPortrait={writes:0,reads:0,fields:[]};
 const api={async onboard(p){
  if(p.op==='view')return {ok:true,version:'test',roles:{matrix_profile:'local'},models:[{id:'local',kind:'chat',name:'本地测试'}],media_roles:people.map(r=>({...r,effective:{}}))};
  if(p.op==='agent_thinking')return {ok:true,thinking:null};
  throw Error('取消编辑不应提交模型参数');
 },async conversation(p){
  if(p.action==='contacts')return people;
  if(p.action==='models'){stats.models=(stats.models||0)+1;return [{id:'local',name:'本地测试'}];}
  if(p.action==='contact')return {...people.find(c=>c.id===p.id),avatar_rev:0,avatar_revision:1};
  if(p.action==='groups')return groups.map(g=>({...g}));
  const g=groups.find(g=>g.id===p.id);
  if(p.action==='group_avatar'&&g){stats.reads++;return {avatar_rev:g.avatar_rev,avatar:faces.get(g.id)||''};}
  if(p.action==='group_update'&&g){if(p.expected_avatar_rev!==(g.avatar_rev||0))throw Error('stale group portrait');faces.set(g.id,p.avatar);g.avatar_rev=(g.avatar_rev||0)+1;g.has_avatar=!!p.avatar;stats.writes++;stats.fields=Object.keys(p).sort();}
  if((p.action==='group'||p.action==='group_update')&&g)return {...g,seq:0,messages:[],members:g.members.map(m=>({...m,state:'idle'}))};
  throw Error('Unexpected fixture call: '+p.action);
 }};
 Object.assign(document.body.dataset,{land:'ring',chatLayer:'true',view:'home',visible:'true'});
 document.getElementById('status-anchor').dataset.ready='true';
 const nav={current:null,is(id){return id===this.current;},open(id){this.current=id;},register(){},title(value){document.title=value;}};
 const ctl=setupContacts(api,nav,{home:true,onError:m=>{window.labError=m;}});
 window.contactFixture=ctl;
 ctl.openPeople('people');
}
async function exercise(phase){
 const $=s=>document.querySelector(s),list=()=>$('.sd-list'),rows=()=>[...list().children],keys=()=>rows().map(n=>n.dataset.key);
 const row=k=>rows().find(n=>n.dataset.key===k),folder=()=>rows().find(n=>n.dataset.folder&&n.dataset.team!=='true');
 const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
 const until=async(fn)=>{for(let i=0;i<80;i++){if(window.labError)throw Error(window.labError);if(fn())return;await wait(20);}throw Error('Expected state did not appear');};
 const steps=[];let current='';
 const check=async(id,fn)=>{current=id;await until(fn);steps.push({id,pass:true});};
 function context(n){n.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:24,clientY:95}));}
 function choice(name){const button=[...document.querySelectorAll('.sd-context:popover-open button')].find(n=>n.lastElementChild.textContent===name);if(!button)throw Error('Missing menu option: '+name);button.click();}
 function submit(name){const d=$('.sd-name-dialog:modal');d.querySelector('input').value=name;d.querySelector('form').requestSubmit();}
 const tab=id=>document.getElementById('sd-tab-'+id).click();
 async function drag(from,to,hold=false){
  const src=row(from),dst=to?row(to):list(),dataTransfer=new DataTransfer();
  const fire=(n,type)=>n.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer}));
  fire(src,'dragstart');fire(dst,'dragover');if(hold)await check('drawer.merge-ready',()=>dst.dataset.drop==='merge');
  fire(dst,'drop');fire(src,'dragend');
 }
 try{
  await check('drawer.team-members',()=>row('person:nova')?.dataset.grouped==='true'&&row('person:nova').draggable===false&&row('person:c')?.draggable);
  const community='folder:aieyra-growth';
  await check('growth.directory',()=>row(community)?.textContent.includes('Aieyra OS 共创')&&row(community).dataset.team==='true'&&row(community).className===row('folder:aieyra-team').className);
  await check('workspace.retired',()=>!row('folder:aieyra-work-team')&&!row('person:artist-default'));
  await drag('person:c',community);
  await check('growth.no-drag-in',()=>!row('person:c').dataset.grouped);
  row(community).click();await check('growth.collapse',()=>row(community).getAttribute('aria-expanded')==='false'&&row('person:nova'));
  row(community).click();await check('growth.expand',()=>row(community).getAttribute('aria-expanded')==='true'&&row('person:nova'));
  if(phase==='write'){
   context(row('person:a'));
   await check('contact.menu-clean',()=>{
    const items=[...document.querySelectorAll('.sd-context:popover-open button')].map(b=>b.lastElementChild.textContent);
    return items.includes('编辑资料')&&items.includes('删除联系人')&&!items.includes('更换头像');
   });
   choice('编辑资料');
   await check('contact.editor-open',()=>$('.contact-editor:modal .ce-avatar')&&!$('.contact-editor:modal .ce-delete')&&document.querySelectorAll('.contact-editor:modal .ce-effect-field').length===6);
   const panel=id=>$('.contact-editor:modal #ce-tab-'+id);
   const statsUI=window.labPortrait;
   const ctl=window.contactFixture;
   let changed=0;
   const stop=ctl.store.subscribe(()=>changed++);
   for(let i=0;i<5;i++)await ctl.store.refresh();
   stop();
   await check('contact.unchanged-quiet',()=>changed===1&&!statsUI.models);
   panel('prompt').click();
   const input=$('.ce-prompt'),original=input.value;
   input.value='测试切页草稿';input.dispatchEvent(new Event('input',{bubbles:true}));
   panel('api').click();
   await check('contact.lazy-models',()=>statsUI.models===1&&!$('.ce-model').disabled&&!$('.ce-role-preview'));
   panel('appearance').click();panel('api').click();panel('prompt').click();
   await check('contact.retain-draft',()=>input.value==='测试切页草稿'&&statsUI.models===1);
   input.value=original;input.dispatchEvent(new Event('input',{bubbles:true}));
   panel('appearance').click();
   $('.contact-editor:modal .ce-avatar').click();
   const menu=()=>$('.contact-editor:modal .ce-menu:not([hidden])'),option=name=>[...menu().querySelectorAll('button')].find(n=>n.textContent===name);
   await check('contact.portrait-sources',()=>menu()&&['头像库','随机','自定义','移除'].every(option));
   option('随机').click();await check('contact.portrait-periods',()=>menu()?.getAttribute('aria-label')==='随机时间'&&menu().querySelectorAll('button').length>2);
   option('返回').click();await check('contact.portrait-back',()=>menu()&&option('自定义'));
   $('.contact-editor:modal .ce-cancel').click();await check('contact.portrait-dismiss',()=>!$('.contact-editor:modal'));
   await drag('person:nova',null);
   await drag('person:nova','person:a');
   await drag('person:b','person:nova');
   await check('drawer.team-fixed',()=>row('person:nova')?.dataset.grouped==='true'&&!row('person:b').dataset.grouped);
   context(row('person:nova'));
   await check('drawer.team-menu',()=>![...document.querySelectorAll('.sd-context:popover-open button')].some(n=>['移出分组','移动到','编辑资料','对话','删除联系人'].includes(n.lastElementChild.textContent)));
   document.querySelector('.sd-context:popover-open').hidePopover();
   context(row('person:c'));choice('置顶');await check('drawer.pin-root',()=>keys()[0]==='person:c');
   await drag('person:b','person:a');await check('drawer.reorder',()=>!folder()&&keys().indexOf('person:b')<keys().indexOf('person:a'));
   await drag('person:b','person:a',true);await check('drawer.merge-dialog',()=>$('.sd-name-dialog:modal'));submit('Test folder');
   await check('drawer.merge-members',()=>folder()?.nextElementSibling?.dataset.grouped==='true'&&row('person:a').dataset.grouped==='true'&&row('person:b').dataset.grouped==='true');
   await drag('person:nova',folder().dataset.key);
   await check('drawer.reject-custom-team',()=>row('person:nova').dataset.grouped==='true'&&!JSON.parse(localStorage.getItem('aieyra.drawer.layout.v1')).people.member['person:nova']);
   context(folder());choice('重命名');submit('Renamed');
   await check('drawer.rename',()=>folder().textContent.includes('Renamed'));
   context(folder());choice('置顶');await check('drawer.pin-folder',()=>list().firstElementChild===folder());
   folder().click();await check('drawer.collapse',()=>!row('person:a')&&!row('person:b')&&row('person:c'));
  }else{
   await check('drawer.reopen-layout',()=>folder()?.getAttribute('aria-expanded')==='false'&&folder().textContent.includes('Renamed')&&folder().dataset.pinned==='true'&&row('person:c').dataset.pinned==='true');
   folder().click();await check('drawer.expand',()=>row('person:a')?.dataset.grouped==='true');
   await drag('person:a',null);await check('drawer.drag-out',()=>row('person:a')&&!row('person:a').dataset.grouped);
   context(row('person:a'));choice('移动到');choice('Renamed');await check('drawer.move-menu',()=>row('person:a').dataset.grouped==='true');
   context(row('person:b'));choice('移出分组');await check('drawer.remove-member',()=>!row('person:b').dataset.grouped);
   context(row('person:c'));choice('取消置顶');await check('drawer.unpin',()=>row('person:c').dataset.pinned==='false');
   const key=folder().dataset.key;context(folder());choice('解散分组');
   await check('drawer.dissolve',()=>!folder()&&!row('person:a').dataset.grouped&&!JSON.parse(localStorage.getItem('aieyra.drawer.layout.v1')).people.pins.includes(key));
   tab('sessions');await check('drawer.sessions',()=>row('session-a'));
   context(row('session-a'));choice('置顶');await check('drawer.sessions-pin',()=>row('session-a')?.dataset.pinned==='true'&&keys()[0]==='session-a');
   context(row('session-a'));choice('取消置顶');await check('drawer.sessions-unpin',()=>row('session-a')?.dataset.pinned==='false');
   await drag('session-b','session-a');await check('drawer.sessions-reorder',()=>!folder()&&!row('session-b')?.dataset.grouped&&keys().indexOf('session-b')<keys().indexOf('session-a'));
   tab('groups');await check('drawer.groups',()=>row('group:x')&&!folder());
   const face=row('group:x').querySelector('.group-face'),tile=face?.firstElementChild?.firstElementChild;
   await check('drawer.group-portrait',()=>face?.dataset.tiles==='2'&&face.textContent==='AB');
   const groupsPath='./groups.mjs';
   const {paintGroupFace}=await import(groupsPath);
   paintGroupFace(face,{name:'X',members:[{key:'a',name:'A'},{key:'b',name:'B'}]},()=>null);
   await check('drawer.group-portrait-stable',()=>tile===face.firstElementChild.firstElementChild);
   context(row('group:x'));choice('编辑群聊');
   const editor=()=>$('.group-editor:modal'),field=()=>editor().querySelector('input[type=file]'),stats=window.labPortrait;
   await check('group.editor',()=>editor()?.querySelector('.ge-face[aria-label]'));
   async function selectPhoto(){
    const canvas=document.createElement('canvas');canvas.width=60;canvas.height=20;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#2080e0';ctx.fillRect(0,0,60,20);
    const file=new File([await new Promise(ok=>canvas.toBlob(ok))],'fixture.png',{type:'image/png'}),dt=new DataTransfer();dt.items.add(file);field().files=dt.files;field().dispatchEvent(new Event('change'));
    await until(()=>$('.image-crop:modal canvas'));
   }
   await selectPhoto();$('.image-crop:modal .quiet').click();
   await check('group.crop-cancel',()=>!$('.image-crop:modal')&&editor().querySelector('.ge-reset').hidden&&stats.writes===0);
   await selectPhoto();const canvas=$('.image-crop:modal canvas');canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'+',bubbles:true}));
   const pixel=canvas.getContext('2d').getImageData(150,150,1,1).data;
   await check('group.crop-pixels',()=>pixel[0]===32&&pixel[1]===128&&pixel[2]===224&&pixel[3]===255);
   $('.image-crop:modal .crop-actions button:last-child').click();
   await check('group.crop-preview',()=>editor()?.querySelector('.ge-face img')?.naturalWidth===192&&stats.writes===0);
   editor().querySelector('.ce-cancel').click();await until(()=>$('.contact-confirm:modal'));$('.contact-confirm:modal button[value=ok]').click();
   await check('group.editor-discard',()=>!editor()&&face.dataset.tiles==='2'&&stats.writes===0&&!document.body.dataset.groupId);
   context(row('group:x'));choice('编辑群聊');await until(editor);await selectPhoto();$('.image-crop:modal .crop-actions button:last-child').click();await until(()=>editor()?.querySelector('.ge-face img')?.naturalWidth===192);
   editor().querySelector('.ce-primary').click();
   await check('group.photo-save',()=>!editor()&&stats.writes===1&&stats.fields.join(',')==='action,avatar,expected_avatar_rev,id'&&face.querySelector('img')?.naturalWidth===192);
   // The offscreen lab stubs navigation. The native contacts replay checks visibility.
   row('group:x').click();await check('group.open-members',()=>document.body.dataset.groupId==='x'&&$('.gv-members-button'));
   $('.gv-members-button').click();
   await check('group.photo-members',()=>$('.gv-station:not([hidden]) .gv-face img')?.naturalWidth===192);
   $('.gv-manage').click();await until(()=>editor()?.querySelector('.ge-face img')?.naturalWidth===192);
   editor().querySelector('.ge-reset').click();await check('group.photo-reset-preview',()=>editor()?.querySelector('.ge-face .group-face')?.dataset.tiles==='2'&&stats.writes===1);
   editor().querySelector('.ce-primary').click();await until(()=>!editor()&&stats.writes===2);
   $('.gv-members-button').click();
   await check('group.photo-reset-members',()=>stats.reads===1&&!$('.gv-face img')&&$('.gv-face .group-face')?.dataset.tiles==='2');
   $('.gv-station-close').click();
   const drawer=$('#home-inbox');
   if(drawer.inert)$('#dock-sessions').click();
   tab('groups');
   await check('group.photo-reset-list',()=>{
    const portrait=row('group:x')?.querySelector('.group-face');
    return !drawer.inert&&$('#sd-tab-groups').getAttribute('aria-selected')==='true'&&
      portrait?.dataset.tiles==='2'&&!portrait.querySelector('img');
   });
   context(row('group:x'));choice('置顶');await check('drawer.groups-pin',()=>row('group:x')?.dataset.pinned==='true'&&keys()[0]==='group:x');
   context(row('group:x'));choice('取消置顶');await check('drawer.groups-unpin',()=>row('group:x')?.dataset.pinned==='false');
   context(row('group:x'));
   await check('drawer.groups-no-folder-menu',()=>![...document.querySelectorAll('.sd-context:popover-open button')].some(b=>b.textContent.includes('新建分组')));
   document.querySelector('.sd-context:popover-open')?.hidePopover();
   await drag('group:y','group:x');await check('drawer.groups-reorder',()=>!folder()&&!row('group:y')?.dataset.grouped&&keys().indexOf('group:y')<keys().indexOf('group:x'));
   tab('people');await check('drawer.separate-tabs',()=>!folder()&&row('person:a')&&!row('person:a').dataset.grouped);
  }
  return {steps};
 }catch(e){return {steps,reason:current+': '+e.message+' (rows='+keys().length+', contacts='+document.getElementById('sd-tab-people')?.getAttribute('aria-selected')+', hidden='+document.hidden+')'};}
}
exports.contactLab=async function(root){
 const {BrowserWindow,session}=require('electron'),ses=session.fromPartition('aidebug-contact-fixture');
 if(ses.isPersistent())throw Error('Expected an in-memory diagnostic partition.');
 const entry=path.join(root,'Client/Desktop/ui/index.html'),skip=path.join(root,'Client/Desktop/host/entry.mjs');
 const report={source:'same-instance-isolated-dom',input:'synthetic-dom-events',steps:[],status:'fail'};
 await ses.clearStorageData();
 ses.setPermissionRequestHandler((_wc,_permission,done)=>done(false));ses.setPermissionCheckHandler(()=>false);
 ses.webRequest.onBeforeRequest((r,done)=>{
  let allow=false;
  if(r.url.startsWith('file:')){const f=fileURLToPath(r.url),rel=path.relative(path.resolve(root,'../..'),f);allow=f!==skip&&!rel.startsWith('..')&&!path.isAbsolute(rel)&&/\.(?:html|mjs|js|css|png|svg|woff2?|ttf)$/i.test(f);}
  done({cancel:!allow});
 });
 const surface=new BrowserWindow({show:false,focusable:false,skipTaskbar:true,width:1100,height:720,webPreferences:{offscreen:true,session:ses,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false}});
 const wc=surface.webContents;wc.setFrameRate(30);wc.setWindowOpenHandler(()=>({action:'deny'}));
 try{
  for(const phase of ['write','reopen']){
   await wc.loadFile(entry);await wc.executeJavaScript('('+mount+')()');
   const result=await wc.executeJavaScript('('+exercise+')('+JSON.stringify(phase)+')');
   report.steps.push(...result.steps);if(result.reason)throw Error(result.reason);
  }
  report.status='pass';
 }catch(e){report.reason=e.message;}finally{if(!surface.isDestroyed())surface.destroy();await ses.clearStorageData();}
 return report;
};
