'use strict';
// Run with Electron, optionally --wall-clock. Use the same AIDEBUG bridge as Sera.
const {app,BrowserWindow,ipcMain,session}=require('electron');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-navi-shell-'));
app.setPath('userData',root);
const {evaluate,waitFor}=require('../../../AIDEBUG/desktop-wire.cjs');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
app.whenReady().then(async()=>{
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_d,done)=>done({cancel:true}));
 const win=new BrowserWindow({width:1070,height:610,show:false,webPreferences:{
  preload:path.join(__dirname,'../src/browser-shell-preload.cjs'),sandbox:true,contextIsolation:true,backgroundThrottling:false
 }});
 const pane=win.webContents;
 const errors=[],layouts=[];
 pane.on('console-message',(_event,details)=>{if(details.level==='error')errors.push(details.message.slice(0,240));});
 ipcMain.on('agent-browser:layout',({sender},v)=>{if(sender===pane)layouts.push({...v,time:Date.now()});});
 ipcMain.handle('ui:tip',()=>null);
 const state={language:'zh-CN',url:'https://fixture.invalid/',control:'agent',mergedTitlebar:true,visible:true,embedded:true,
  tabs:[{active:true,tab_id:'a',group_id:'g',title:'Navi · 本地测试',url:'https://fixture.invalid/'}],downloads:[],bookmarks:[],preferences:{},profiles:[]};
 const publish=(changes={})=>pane.send('agent-browser:state',{...state,...changes});
 const intent=action=>pane.send('agent-browser:titlebar',{action,group_id:'g'});
 const read=()=>evaluate(pane,()=>({h:document.querySelector('.browser-bar-track').getBoundingClientRect().height,
  folded:document.body.classList.contains('navigation-folded'),inert:document.querySelector('nav').inert,focus:document.activeElement.id}));
 const steady=async open=>waitFor('toolbar '+open,async()=>{
  const g=await read();return g.folded!==open&&g.inert!==open&&g.h===(open?44:0)&&g;
 },3000);
 try{
  await win.loadFile(path.join(__dirname,'../../../Program/official/browser/ui/browser-shell.html'),{query:{embedded:'1'}});
  assert.equal((await read()).h,0);
  publish();await waitFor('shell',()=>evaluate(pane,()=>!!document.querySelector('[role=tab]')),4000);
  await steady(false);assert.ok(layouts.every(v=>v.top===0),'visible first frame');
  intent('address');await steady(true);
  assert.equal((await read()).focus,'address');
  await evaluate(pane,()=>{const el=document.getElementById('address');el.value='保留这段文字';el.dispatchEvent(new Event('input'));el.setSelectionRange(1,4);});
  publish({loading:true});await wait(80);
  assert.deepEqual(await evaluate(pane,()=>{const el=document.getElementById('address');return [el.value,el.selectionStart,el.selectionEnd];}),['保留这段文字',1,4]);
  pane.send('agent-browser:shortcut','stop');
  for(let i=0;i<50;i++){intent('toggle-bar');await wait([40,63,97,160][i%4]);}
  await steady(true);
  publish({visible:false,mergedTitlebar:false});publish({detached:true});publish();await steady(true);
  intent('toggle-bar');await steady(false);
  publish({visible:false,mergedTitlebar:false});publish();await steady(false);
  assert.equal(layouts.at(-1).top,0);
  console.log(JSON.stringify({first:0,reversals:50,layouts:layouts.length,errors,output:root}));
  if(process.argv.includes('--wall-clock')){
   const start=Date.now();intent('toggle-bar');await steady(true);
   await wait(599000-(Date.now()-start));
   assert.equal((await read()).h,44);
   await steady(false);
   const elapsed=layouts.find(v=>v.time>=start&&!v.barOpen&&v.barMoving)?.time-start;
   assert.ok(elapsed>=600000&&elapsed<602000,String(elapsed));
   console.log(JSON.stringify({wallClockMs:elapsed,closed:true}));
  }
  assert.deepEqual(errors,[]);
 }catch(e){console.error(errors,layouts.slice(-2));throw e;}
 finally{win.destroy();}
}).then(()=>app.exit(0),e=>{console.error(e);app.exit(1);});
