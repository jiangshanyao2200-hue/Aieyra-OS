'use strict';
// Isolated Electron smoke test. Only the two program surfaces and their
// shells are loaded. No Core, live user directory or visible window.
const electron=require('electron');
const {app,BrowserWindow,ipcMain,session}=electron;
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {setTimeout:wait}=require('node:timers/promises');
const {createExtensions}=require('../host/extensions.cjs');
const {createWorkspaceProgram}=require('../../../Program/workspace/desktop.cjs');
const {projectIndex}=require('../host/project-index.cjs');
const {createCanvasWindows}=require('../host/canvas-windows.cjs');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-canvas-window-'));
app.setPath('userData',temp);
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
const errors=[],events=[];
async function until(label,test){
 const limit=Date.now()+6000;
 do{if(await test())return;await wait(35);}while(Date.now()<limit);
 throw Error(label+' / '+JSON.stringify({events:events.slice(-20),errors:errors.slice(-5)}));
}
async function run(){
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_d,done)=>done({cancel:true}));
 app.on('web-contents-created',(_e,wc)=>{
  wc.on('console-message',event=>{
   if(event.level==='error'||event.level===3)errors.push([event.message.slice(0,170),event.sourceId?.split('/').pop(),event.lineNumber]);
  });
 });
 const dataRoot=path.join(temp,'projects'),config=path.join(temp,'config.json');
 fs.writeFileSync(config,'{}');
 const project=projectIndex(dataRoot);
 const workspace=createWorkspaceProgram({dataRoot,readClipboard:async()=>({sequence:1})});
 const initial=await project.open();
 const owner=new BrowserWindow({width:1000,height:760,show:false,focusable:false,webPreferences:{offscreen:true,sandbox:true}});
 ipcMain.handle('ui:tip',()=>null);
 let windows;
 const invoke=async(method,p,host,sender)=>{
  events.push(method+(p?.action?'/'+p.action:''));
  switch(method){
   case 'systemMessage':errors.push(p.text);break;
   case 'profile':return {ok:true,profile:{name:'Test'}};
   case 'appearance':return require('../host/window-theme.cjs').createWindowTheme(config).read();
   case 'account':return {ok:true,signedIn:false};
   case 'onboard':return {ok:true,models:[]};
   case 'conversation':{
    if(p.action==='models')return [];
    if(['program','program_open'].includes(p.action)){
     const names={workspace:'Mira',executor:'Aria',iris:'Iris'};
     return {ok:true,contact:{id:p.program+'-id',name:names[p.program],program:p.program},configured:false};
    }
    break;
   }
   case 'codeProject':windows.authorize('code',sender);return {ok:true,value:await project.open()};
   case 'codeMap':windows.authorize('code',sender);assert.equal(p.id,initial.id);return {ok:true,connected:false};
   case 'workspaceCanvas':{
    windows.authorize('workspace',sender);
    if(p.action==='models')return {ok:true,value:{owner:{actor_id:'artist-default',project_id:p.projectId,session_id:'iris-test'},models:[]}};
    return workspace.user(p);
   }
  }
  return {ok:true};
 };
 const extensions=createExtensions({electron,owner:()=>owner,config,invoke,offscreen:true,
  hub:{close(){},counts:{}},onChange:()=>windows?.resume(),onReleaseError:err=>errors.push(err.message)});
 windows=createCanvasWindows({extensions,home:()=>owner.webContents,window:()=>owner,activePage:()=> 'home'});
 const read=(id,js)=>extensions.contents(id).executeJavaScript(js);
 const shell=id=>extensions.window(id).host.webContents;
 const get=(id,js)=>shell(id).executeJavaScript(js);
 const ready=async id=>{
  await extensions.ready(id);
  const view=extensions.window(id);
  view.view.setVisible(true);
  await until(id+' loaded',()=>read(id,"document.body.dataset.module==='"+id+"' && document.body.dataset.visible==='true'"));
  await until(id+' shell',()=>get(id,"document.body.dataset.module==='"+id+"' && !!document.querySelector('.module-mark')?.onclick"));
  await until(id+' project',()=>read(id,"document.querySelector('#"+id+"-module-view')?.dataset.projectId==='"+initial.id+"'"));
  assert.equal(view.host.isVisible(),false);
  assert.equal(await read(id,"!!document.querySelector('#status-anchor,#screen,#os-home')"),false);
  const box=await read(id,"(()=>{const r=document.querySelector('#"+id+"-module-view').getBoundingClientRect();return [r.x,r.y,Math.abs(innerWidth-r.width),Math.abs(innerHeight-r.height)]})()");
  assert(box.every(x=>Math.abs(x)<2),id+' canvas did not fit viewport '+JSON.stringify(box));
 };
 try{
  for(const id of ['code','workspace']){
   await extensions.detach({key:id});await ready(id);
  }
  const code=extensions.contents('code'),drawing=extensions.contents('workspace');
  assert.notEqual(code.id,drawing.id);
  await until('Iris',()=>read('workspace',"!!document.querySelector('.ws-artist')"));
  await get('workspace',"document.querySelector('.module-mark').click()");
  await until('Iris chat toggle',()=>read('workspace',"!!document.querySelector('.ws-artist-text')"));
  const text="document.querySelector('.ws-artist-text')";
  await read('workspace',"(()=>{const e="+text+";e.value='isolated draft';e.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await extensions.dock({key:'workspace'});
  assert.equal(extensions.window('workspace').placement,'attached');
  const saved=await workspace.user({action:'open'});
  assert(Object.values(saved.value.scene.drafts).includes('isolated draft'));
  await extensions.detach({key:'workspace'});await ready('workspace');
  assert.equal(extensions.contents('workspace'),drawing);
  await until('Iris reloaded',()=>read('workspace',"!!document.querySelector('.ws-artist')"));
  if(!await read('workspace',"!!"+text))await get('workspace',"document.querySelector('.module-mark').click()");
  await until('draft restored',()=>read('workspace',text+"?.value==='isolated draft'"));
  await extensions.closePage('workspace');
  await extensions.dock({key:'code'});
  await extensions.detach({key:'code'});await ready('code');
  assert.equal(extensions.contents('code'),code);
  await extensions.closePage('code');
  assert.deepEqual(errors,[]);
  console.log('PASS Code + Workspace, isolated renderers and shell, dock and re-open, Iris draft');
 }finally{
  extensions.close();owner.destroy();await workspace.close();
 }
}
app.whenReady().then(run).then(()=>app.exit(0),err=>{console.error(err.message,errors.slice(-5));app.exit(1);});
