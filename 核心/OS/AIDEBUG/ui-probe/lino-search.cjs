// AI-CHAIN: link.canvas -> core.rpc | Hidden native search replay for Lino's maintenance unit. | link | link.lino
'use strict';
const {app,BrowserWindow,session}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const web=path.resolve(__dirname,'../../Program/official/link/product/office/web');
const unit='station-search.mjs', base='https://link-test.invalid/';
const folder=process.argv[2];
let phase='startup';
if(!folder||!path.isAbsolute(folder))throw Error('Expected an isolated evidence directory');
app.setPath('userData',path.join(folder,'electron'));
app.disableHardwareAcceleration();
const read=name=>fs.readFileSync(path.join(web,name),'utf8');
// Fixed historical maintenance fixture for station-search.mjs so removing user-facing
// search from index.html never breaks Lino's isolated preview drill or expands write scope.
const panel=`<section id="station-search" popover aria-label="查找工位"><div class="station-query"><input id="station-query" type="text" role="combobox" aria-autocomplete="list" aria-controls="station-results" aria-expanded="false" autofocus autocomplete="off"></div><div id="station-results" role="listbox"></div><p id="station-count" role="status" hidden></p></section>`;
const button=`<button type="button" id="find-station" popovertarget="station-search">查找工位</button>`;
const fixtureCss=`#station-search{position:fixed;inset:auto 12px 48px auto;margin:0;width:336px;max-height:360px;padding:7px;overflow:hidden}#station-search:popover-open{display:flex;flex-direction:column}#station-results{overflow:auto;max-height:280px;scrollbar-width:none}#station-results [role=option]{display:grid;grid-template-columns:minmax(0,1fr) auto;min-height:40px;padding:8px 10px}`;
const harness=`
import {setupStationSearch} from './station-search.mjs';
const rows=Array.from({length:18},(_,i)=>({id:'desk-'+i,name:'第'+(i+1)+'席 · 协作工位与窄窗长姓名检验',members:[],state:'idle',project:'os',detail:'Link 搜索',status:'待命'}));
const search=setupStationSearch({items:()=>rows,opening(){},locate(id){document.body.dataset.located=id;}});
document.querySelector('#refresh').onclick=()=>{rows[0].status='更新';search.refresh();};
document.body.dataset.ready=1;`;
const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><link rel="stylesheet" href="/link.css"><link rel="stylesheet" href="/fixture.css"><body>${panel}<div class="zoom-tools">${button}</div><button hidden id="refresh"></button><script type="module" src="/host.mjs"></script></body></html>`;
async function run(source,name){
 const partition='lino-'+name;
 const isolated=session.fromPartition(partition,{cache:false});
 const files={'/':['text/html',html],'/host.mjs':['text/javascript',harness],'/link.css':['text/css',read('link.css')],'/fixture.css':['text/css',fixtureCss],['/'+unit]:['text/javascript',source]};
 isolated.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 isolated.setPermissionCheckHandler(()=>false);
 isolated.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!details.url.startsWith(base)}));
 isolated.protocol.handle('https',req=>{
   const item=req.url.startsWith(base)&&files[new URL(req.url).pathname];
   if(!item)return new Response('',{status:404});
   return new Response(item[1],{headers:{'Content-Type':item[0]+'; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"}});
 });
 const win=new BrowserWindow({show:false,frame:false,width:360,height:440,useContentSize:true,
   webPreferences:{partition,sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false,offscreen:true}});
 const wc=win.webContents;
 wc.setWindowOpenHandler(()=>({action:'deny'}));
 wc.on('will-navigate',event=>event.preventDefault());
 const observe=code=>wc.executeJavaScriptInIsolatedWorld(1001,[{code}]);
 const until=async(code,what)=>{
   phase=name+' '+what;
   for(let n=0;n<160;n++){if(await observe(code))return;await delay(20);}
   throw Error(name+' '+what);
 };
 // A hidden offscreen window need not be the focused native window.
 // Address this renderer only and acknowledge each trusted key exactly once.
 // The candidate's actual key handlers still own selection and scrolling.
 const keys={Down:['ArrowDown',40],Up:['ArrowUp',38],Enter:['Enter',13],Escape:['Escape',27]};
 let delivered=0;
 const key=async kind=>{
   phase=name+' keyboard '+kind;
   const [key,code]=keys[kind];
   const data={key,code:key,windowsVirtualKeyCode:code,nativeVirtualKeyCode:code};
   await wc.debugger.sendCommand('Input.dispatchKeyEvent',{...data,type:'rawKeyDown'});
   await wc.debugger.sendCommand('Input.dispatchKeyEvent',{...data,type:'keyUp'});
   // Input.dispatchKeyEvent accepts a queued event. The renderer may not
   // have dispatched it yet. Wait for the isolated-world receipt without
   // ever re-sending a key or moving selection on behalf of the page.
   await until('globalThis.__linoKeys.length>'+delivered,'keyboard '+kind);
   const events=await observe('globalThis.__linoKeys.slice()');
   assert.equal(events.length,++delivered,'unexpected, missing or duplicate keydown');
   assert.deepEqual(events.at(-1),[key,'station-query',true],'key did not reach the focused field');
 };
 const open=async()=>{
   await observe("document.getElementById('find-station').focus();document.getElementById('find-station').click()");
   await until("document.activeElement?.id==='station-query' && document.querySelectorAll('[role=option]').length===18",'open');
   // In particular, the second offscreen browser can have DOM focus
   // before its render widget has produced the popover's first frame.
   await observe('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
   const ready=await wc.capturePage(undefined,{stayAwake:true});
   assert(!ready.isEmpty(),'no focused field frame');
   wc.focus();
   await until("document.hasFocus() && document.activeElement?.id==='station-query' && document.querySelector('[aria-selected=true]')?.id==='station-result-0'",'focused');
 };
 try{
   await wc.loadURL(base);
   // Pin CSS pixels even when Windows rounds the frameless border at high DPI.
   await wc.debugger.attach('1.3');
   await wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width:360,height:440,deviceScaleFactor:1,mobile:false});
   await wc.debugger.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:true});
   await until("document.body.dataset.ready==='1' && document.hasFocus()",'load');
   await observe("globalThis.__linoKeys=[];document.addEventListener('keydown',e=>globalThis.__linoKeys.push([e.key,e.target.id,e.isTrusted]),true);true");
   await open();
   await key('Down');
   await until("document.querySelector('[aria-selected=true]')?.id==='station-result-1'",'down');
   await key('Up');
   await until("document.querySelector('[aria-selected=true]')?.id==='station-result-0'",'up');
   await key('Up');
   await until("document.querySelector('[aria-selected=true]')?.id==='station-result-17'",'last');
   phase=name+' capture';
   await observe('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
   const info=await observe(`(()=>{
     const list=document.querySelector('#station-results'), selected=list.children[17], r=selected.getBoundingClientRect(),box=list.getBoundingClientRect();
     return {width:innerWidth,height:innerHeight,rows:list.children.length,visible:r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.bottom<=innerHeight,
       scrollbar:getComputedStyle(list).scrollbarWidth,overflow:list.scrollWidth-list.clientWidth,active:document.activeElement.getAttribute('aria-activedescendant')};
   })()`);
   await delay(50);
   const shot=await wc.capturePage(undefined,{stayAwake:true});
   assert(!shot.isEmpty());
   fs.writeFileSync(path.join(folder,name+'.png'),shot.toPNG());
   assert.deepEqual([info.width,info.height,info.rows,info.scrollbar,info.active],[360,440,18,'none','station-result-17']);
   assert(info.overflow<=1);
   await observe("document.querySelector('#refresh').click()");
   await until("document.activeElement?.id==='station-query' && document.querySelector('[aria-selected=true]')?.id==='station-result-17'",'refresh lost selection');
   await key('Enter');
   await until("document.body.dataset.located==='desk-17'&&!document.querySelector(':popover-open')",'enter');
   await open();await key('Escape');
   await until("!document.querySelector(':popover-open') && document.activeElement.id==='find-station'",'escape');
   assert.equal(await observe('globalThis.__linoKeys.length'),5);
   return {...info,refresh:true,enter:true,escape:true,trustedKeys:delivered};
 }finally{win.destroy();isolated.protocol.unhandle('https');}
}
app.on('window-all-closed',()=>{});
app.whenReady().then(async()=>{
 const current=read(unit);
 const result={};
 if(process.argv[3]==='verify'){
   for(const stage of ['base','candidate']){
     const source=fs.readFileSync(path.join(folder,stage,unit),'utf8');
     result[stage]=await run(source,stage);
   }
 }else{
   result.current=await run(current,'current');
   assert.equal(result.current.visible,true,'source last row clipped');
   const broken=current.replace("if(scroll)target.scrollIntoView({block:'nearest'});","if(scroll)void 0;");
   assert.notEqual(current,broken);
   result.injected=await run(broken,'injected');
   assert.equal(result.injected.visible,false,'fixture did not reproduce');
 }
 fs.writeFileSync(path.join(folder,'search.json'),JSON.stringify(result));
 console.log(JSON.stringify(result));
 app.exit(0);
}).catch(error=>{
 // Only a host-defined stage may leave this process. Errors can contain candidate text.
 fs.writeFileSync(path.join(folder,'stage.txt'),phase);
 console.error(error.stack);app.exit(1);
});
