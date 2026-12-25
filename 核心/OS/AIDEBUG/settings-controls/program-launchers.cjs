'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {openProgramIcon,openSection,pointClick}=require('../program-navigation.cjs');
const {captureWindow}=require('../window-contrast.cjs');
const programs=require('../../Client/Desktop/assets/programs/identity.json');

module.exports=async function({home,moduleRuntime,extensions,browser,config,folder,report,save}){
 await waitFor('ready desktop',()=>evaluate(home,()=>document.body.dataset.land==='ring'));
 const install=path.resolve(__dirname,'../../..'),catalog=Object.entries(programs);
 const run=promisify(execFile);
 const root=path.resolve(__dirname,'../..'),icons=path.join(root,'Client/Desktop/assets/programs'),homeExe=path.join(install,programs.home.name+'.exe');
 const entries=catalog.filter(([id,p])=>id!=='home'&&!p.owner);
 for(const [,p] of catalog.filter(([,p])=>p.owner))assert(!fs.existsSync(path.join(install,p.name)),p.name+' still has a separate directory');
 async function identity(win,id,bin){
  const handle=win.getNativeWindowHandle(),hwnd=handle.length===8?Number(handle.readBigUInt64LE()):handle.readUInt32LE();
  const raw=await run('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(root,'AIDEBUG/windows-taskbar.ps1'),'-OwnerProcess',String(process.pid),'-IconDirectory',icons],{encoding:'utf8',windowsHide:true,timeout:20000});
  const row=JSON.parse(raw.stdout).find(w=>w.Window===hwnd);
  assert(row&&row.DisplayName===programs[id].name&&row.NativeIcon===id,'Taskbar identity '+JSON.stringify(row));
  assert.equal(row.Relaunch,'"'+bin+'"');assert.equal(row.AppId,require('../../Client/Desktop/host/windows-program-identity.cjs').appId(id));
  return row;
 }
 for(const [id,{name}] of entries){
  const bin=path.join(install,name,name+'.exe');
  const action={id};report.actions.push(action);save();
  await run(bin,['-config',config],{windowsHide:true,timeout:20000});
  await waitFor(name+' visible',()=>{
   const row=moduleRuntime.state().modules[id];
   action.detached=!!row?.detached;action.visible=!!row?.visible;
   return row?.detached&&row.visible&&row;
  });
  assert.equal(Object.values(moduleRuntime.state().modules).filter(row=>row.detached).length,1);
  if(id==='settings'){
   const pane=await waitFor('设置内容',()=>extensions.contents(id));
   const host=extensions.window(id).host;
   host.focus();pane.focus();
   await pointClick(pane,'#appearance-tab');
   action.settingsPage=await waitFor('设置外观页',()=>evaluate(pane,()=>{
    const tab=document.getElementById('appearance-tab');
    const page=document.getElementById(tab.getAttribute('aria-controls'));
    return tab.getAttribute('aria-selected')==='true'&&page?.checkVisibility()&&page.id;
   }));
   assert(await evaluate(pane,()=>document.querySelector('.onboard-header .settings-tabs')?.checkVisibility()&&!document.querySelector('.program-menu')));
   assert.equal(await evaluate(pane,()=>document.getElementById('appearance-tab').getAttribute('aria-selected')),'true');
   action.taskbar=await identity(host,id,bin);
   await captureWindow(host,path.join(folder,'settings-appearance.png'));
  }else{
   const target=id==='browser'?await waitFor('独立网页',()=>{const t=browser.captureTarget();return t?.detached&&t;}):null;
   const pane=target?.icon||await waitFor(id+' 内容',()=>extensions.contents(id)),host=target?.owner||extensions.window(id).host;
   host.focus();pane.focus();
   await openProgramIcon(pane);
   const panel=target?.surface||pane;
   const bounds=await waitFor(id+' 内容区操作面板',()=>evaluate(panel,id=>{
    const box=document.querySelector(id==='browser'?'.browser-navigation':'.program-menu-panel');
    if(!box?.checkVisibility()||box.inert)return null;
    const b=box.getBoundingClientRect();return b.width>0&&b.right<=innerWidth+1&&b.height>0&&b.toJSON();
   },id));
   action.bounds=bounds;
   const bar=await evaluate(host.webContents,()=>document.getElementById('status-anchor')?.getBoundingClientRect().bottom);
   const box=await evaluate(pane,()=>{const b=document.querySelector('.program-icon-button'),img=b.querySelector('img');return {rect:b.getBoundingClientRect().toJSON(),loaded:img.complete&&img.naturalWidth>0,source:img.getAttribute('src'),id:b.dataset.programIcon};});
   const origin=target?target.owner.contentView.children.find(v=>v.children?.some(child=>child.webContents===target.surface)).getBounds():extensions.window(id).view.getBounds();
   action.icon={...box,contentY:origin.y,bar};
   assert(box.loaded&&box.id===id&&origin.y>=bar*host.webContents.getZoomFactor()-1);
   assert(box.rect.left>=0&&box.rect.left<=16&&box.rect.top>=0&&box.rect.top<=16);
   assert.equal(await evaluate(host.webContents,()=>!!document.querySelector('.program-icon-button,.program-menu-orbit')),false);
   action.taskbar=await identity(host,id,bin);
   await captureWindow(host,path.join(folder,id+'-operations.png'));
   const focusState=()=>{
    const button=document.querySelector('.program-icon-button'),active=document.activeElement;
    return {expanded:button.getAttribute('aria-expanded'),onIcon:active===button,
     control:active?.id||active?.className||active?.localName,documentFocused:document.hasFocus()};
   };
   action.beforeEscape=await evaluate(pane,focusState);save();
   await evaluate(pane,()=>document.querySelector('.program-icon-button').focus());
   pane.sendInputEvent({type:'keyDown',keyCode:'Escape'});pane.sendInputEvent({type:'keyUp',keyCode:'Escape'});
   await waitFor(id+' 收起及焦点返回',async()=>{
    action.afterEscape=await evaluate(pane,focusState);
    return action.afterEscape.expanded==='false'&&action.afterEscape.onIcon;
   });
   action.sections=[];
   for(const [child,p] of catalog.filter(([,p])=>p.owner===id)){
    host.focus();pane.focus();
    if(child==='workspace'){
     await run(homeExe,['-config',config,'-module',child],{windowsHide:true,timeout:20000});
     assert.equal(extensions.contents(id),pane);
     assert(!extensions.contents(child));
     action.sections.push({id:child,deepLinkReused:true,window:host.id});continue;
    }
    await openSection(pane,child);
    await waitFor(p.section+' 独立显示',()=>{const row=moduleRuntime.state().modules[child];return row?.detached&&row.visible;});
    await extensions.ready(child);
    const childHost=extensions.window(child).host,content=extensions.contents(child);
    const section={id:child,title:childHost.getTitle(),taskbar:await identity(childHost,id,bin)};
    await run(homeExe,['-config',config,'-module',child],{windowsHide:true,timeout:20000});
    assert.equal(extensions.contents(child),content);assert(moduleRuntime.state().modules[child].detached);
    section.deepLinkReused=true;
    assert.equal(await evaluate(content,()=>document.querySelector('.program-icon-button')?.dataset.programIcon),child);
    await captureWindow(childHost,path.join(folder,child+'-from-'+id+'.png'));
    action.sections.push(section);save();
    await moduleRuntime.action({module:child,action:'dock'});
    await waitFor(p.section+' 已接回 OS',()=>!moduleRuntime.state().modules[child].detached);
   }
  }
  save();
  await moduleRuntime.action({module:id,action:'dock'});
  await waitFor(name+' docked',()=>!moduleRuntime.state().modules[id].detached);
 }
};
