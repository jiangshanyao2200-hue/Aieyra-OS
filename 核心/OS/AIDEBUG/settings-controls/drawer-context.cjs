'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {BrowserWindow}=require('electron');
const {evaluate,waitFor,configureModel}=require('../desktop-wire.cjs');
const {captureWindow}=require('../window-contrast.cjs');
const {checkMaterial}=require('./topbar-material.cjs');

const wait=(wc,label,fn,arg)=>waitFor(label,()=>evaluate(wc,fn,arg),12000);
async function click(wc,selector){
 const p=await wait(wc,selector,selector=>{
  const el=document.querySelector(selector);
  if(!el?.checkVisibility())return false;
  el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();
  const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
  return el.contains(document.elementFromPoint(x,y))&&{x,y};
 },selector);
 const zoom=wc.getZoomFactor(),dip={x:Math.round(p.x*zoom),y:Math.round(p.y*zoom)};
 wc.focus();wc.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...dip});wc.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...dip});
}
async function shot(wc,folder,name){
 const image=await wc.capturePage(undefined,{stayAwake:true});assert(!image.isEmpty());fs.writeFileSync(path.join(folder,name+'.png'),image.toPNG());
}
const settled=(home,open)=>wait(home,'drawer settled',open=>{
 const b=document.querySelector('#dock-sessions');
 return b?.getAttribute('aria-expanded')===String(open)&&!document.body.classList.contains('workspace-sliding')&&document.querySelector('#home-inbox').hidden===!open;
},open);

module.exports=async function({home,extensions,moduleRuntime,config,folder,report,save}){
 const owner=BrowserWindow.fromWebContents(home)||BrowserWindow.getAllWindows().find(w=>w.contentView.children.some(c=>c.webContents===home));
 const phase=name=>{report.phase=name;save();},record=(control,result)=>{report.actions.push({control,result});save();};
 configureModel(config,1);
 owner.setMinimumSize(440,480);owner.setContentSize(1180,740);
 await wait(home,'hamburger',()=>document.getElementById('dock-sessions')?.checkVisibility());
 if(await evaluate(home,()=>document.getElementById('dock-sessions').getAttribute('aria-expanded')==='true')){await click(home,'#dock-sessions');await settled(home,false);}
 phase('home drawer');
 const result=await evaluate(home,async()=>{
  const button=document.querySelector('#dock-sessions'),drawer=document.querySelector('#home-inbox');
  const screen=document.querySelector('#screen'),input=document.querySelector('#message'),bar=document.querySelector('#bottom-bar');
  const title=document.querySelector('#status-anchor'),reader=document.querySelector('#conversation');
  const nodes=[screen,title,bar,reader];
  const rects=()=>nodes.map(n=>({x:n.getBoundingClientRect().x,width:n.getBoundingClientRect().width}));
  const base=rects(),draft='drawer draft',top=reader.scrollTop;input.value=draft;input.dispatchEvent(new Event('input',{bubbles:true}));
  const drawerHead=document.querySelector('.session-drawer-head');
  let maxWidthChange=0,maxOffsetError=0,headEdgeError=0,midFrames=0,insetEvents=0;
  const count=()=>insetEvents++;document.addEventListener('workspace-inset-change',count);
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  for(const count of [4,3,0,0]){
   button.click();let elapsed=0;
   do{
    await frame();elapsed++;
    const x=parseFloat(screen.style.getPropertyValue('--workspace-x'))||0,now=rects();
    if(x>0.1&&x<drawer.offsetWidth-.1){
     midFrames++;
     headEdgeError=Math.max(headEdgeError,Math.abs(drawerHead.getBoundingClientRect().right-title.getBoundingClientRect().left));
    }
    for(let i=0;i<nodes.length;i++)if(base[i].width){
     maxWidthChange=Math.max(maxWidthChange,Math.abs(now[i].width-base[i].width));
     maxOffsetError=Math.max(maxOffsetError,Math.abs(now[i].x-base[i].x-x));
    }
   }while(count?elapsed<count:document.body.classList.contains('workspace-sliding'));
  }
  document.removeEventListener('workspace-inset-change',count);
  return {base,maxWidthChange,maxOffsetError,headEdgeError,midFrames,insetEvents,sameInput:input===document.querySelector('#message'),draft:input.value,scrollChange:reader.scrollTop-top,closed:drawer.hidden};
 });
 record('home rapid reversal',result);
 assert(result.closed&&result.sameInput&&result.draft==='drawer draft'&&result.midFrames>0);
 assert(result.maxWidthChange<1&&result.maxOffsetError<1&&result.headEdgeError<1&&result.scrollChange===0&&result.insetEvents===0);
 phase('attached settings');
 await click(home,'#api-bubble');await waitFor('settings created',()=>extensions.contents('settings'));await extensions.ready('settings');
 const pane=extensions.contents('settings'),shell=extensions.window('settings');
 await wait(home,'settings foreground',()=>document.body.dataset.view==='settings-view');
 await wait(pane,'settings ready',()=>document.getElementById('status-anchor')?.dataset.ready==='true');
 await click(pane,'#connection-tab');
 const range='.context-slider input[type=range]',number='.context-slider input[type=number]';
 await wait(pane,'context controls',s=>document.querySelector(s)?.checkVisibility(),number);
 for(const width of [1180,460]){
  owner.setContentSize(width,740);
  await waitFor('resting zoom and native settings geometry',async()=>{
   const z=home.getZoomFactor();if(Math.abs(z-(width===1180?1:.8))>.001||Math.abs(z-pane.getZoomFactor())>.001)return false;
   const rect=await evaluate(home,()=>{const r=document.getElementById('settings-surface').getBoundingClientRect();return {y:r.y,height:r.height};});
   const native=shell.view.getBounds();
   return Math.abs(native.y-rect.y*z)<2&&Math.abs(native.height-rect.height*z)<2&&
    await evaluate(pane,({w,h})=>Math.abs(innerWidth-w)<2&&Math.abs(innerHeight-h)<2,{w:width/z,h:native.height/z});
  });
  await evaluate(pane,selector=>{
   const section=document.querySelector('#settings-body'),input=document.querySelector(selector);
   const scroller=section;scroller.scrollTop=Math.min(60,scroller.scrollHeight-scroller.clientHeight);
   window.drawerProbe={input,width:innerWidth,top:scroller.scrollTop,scroller,resizes:0};
   window.drawerResize=()=>window.drawerProbe.resizes++;addEventListener('resize',window.drawerResize);
  },number);
  const bounds=shell.view.getBounds();
  const avatar=await waitFor('settings Agent visible',async()=>{
   for(const view of owner.contentView.children){
    const wc=view.webContents;
    if(wc?.getURL().endsWith('/folded-overlay.html')&&await evaluate(wc,()=>document.body.dataset.programPage==='settings'&&document.body.dataset.portalPresented==='true'))return view;
   }
  });
  const avatarBefore=avatar.getBounds();
  await click(home,'#dock-sessions');await settled(home,true);
  const drawerWidth=await evaluate(home,()=>document.querySelector('#home-inbox').getBoundingClientRect().width);
  await waitFor('native page translated',()=>Math.abs(shell.view.getBounds().x-bounds.x-drawerWidth*home.getZoomFactor())<2,3000);
  await waitFor('settings Agent translated',()=>Math.abs(avatar.getBounds().x-avatarBefore.x-drawerWidth*home.getZoomFactor())<2,3000);
  const avatarOpen=avatar.getBounds();assert.equal(avatarOpen.width,avatarBefore.width);assert.equal(avatarOpen.height,avatarBefore.height);
  assert.deepEqual([shell.view.getBounds().width,shell.view.getBounds().height],[bounds.width,bounds.height]);
  assert.equal(await evaluate(home,()=>document.body.dataset.view),'settings-view');
  const original=await checkMaterial(home,home,'#home-inbox');
  record('drawer material '+width,original);
  const head=await checkMaterial(home,home,'.session-drawer-head');
  const joint=await evaluate(home,()=>{
   const head=document.querySelector('.session-drawer-head').getBoundingClientRect(),bar=document.querySelector('#status-anchor').getBoundingClientRect(),list=document.querySelector('#home-inbox').getBoundingClientRect();
   return {left:head.left,top:head.top,rightGap:bar.left-head.right,bottomGap:list.top-head.bottom};
  });
  assert(Object.values(joint).every(value=>Math.abs(value)<1),JSON.stringify(joint));
  record('drawer header '+width,{...head,joint});
  if(width===460){
   const writeTheme=css=>evaluate(pane,async css=>{
    const api=window.aieyra;
    const current=await api.appearance({action:'os_appearance_read'});
    const saved=await api.appearance({action:'os_appearance_update',expected_version:current.version,patch:{theme_css:css}});
    if(!saved.ok)throw Error(saved.error);
    return current.settings.theme_css||'';
   },css);
   const previous=await writeTheme(':root{--ui-glass:rgba(26,30,39,.94);--glass-filter:blur(9px)}');
   try{
    await wait(home,'saved titlebar theme',()=>getComputedStyle(document.querySelector('#status-anchor')).backdropFilter==='blur(9px)');
    const custom=await checkMaterial(home,home,'#home-inbox');
    await checkMaterial(home,home,'.session-drawer-head');
    assert.notEqual(custom.surface,original.surface);
    record('drawer saved theme',custom);
   }finally{await writeTheme(previous);}
   await wait(home,'restored drawer theme',expected=>{
    const style=getComputedStyle(document.querySelector('#home-inbox'));
    return style.backgroundColor===expected.surface&&style.backdropFilter===expected.filter;
   },original);
  }
  let capture='window';
  try{await captureWindow(owner,path.join(folder,'drawer-'+width+'.png'));}
  catch(error){
   capture=error.message;
   await shot(home,folder,'drawer-home-'+width);await shot(pane,folder,'drawer-settings-'+width);
  }
  await click(home,'#dock-sessions');await settled(home,false);
  const held=await evaluate(pane,selector=>{
   const p=window.drawerProbe;removeEventListener('resize',window.drawerResize);delete window.drawerProbe;delete window.drawerResize;
   return {sameNode:p.input===document.querySelector(selector),width:innerWidth,before:p.width,resizes:p.resizes,scrollDelta:p.scroller.scrollTop-p.top};
  },number);
  record('settings drawer '+width,{drawerWidth,held,bounds,avatarBefore,avatarOpen,capture});
  assert(held.sameNode&&held.width===held.before&&held.resizes===0&&held.scrollDelta===0);
 }
 const stored=async tokens=>wait(pane,'persisted '+tokens,async value=>{
  const r=await window.aieyra.onboard({action:'pool',op:'view'});
  return r.models.find(m=>m.id===r.roles.matrix_profile)?.compact_at_tokens===value;
 },tokens);
 async function enter(value,key){
  await click(pane,number);
  await wait(pane,'number input focused',s=>document.activeElement===document.querySelector(s),number);
  const dev=pane.debugger;dev.attach();
  async function press(key,code,keyCode,modifiers=0,commands=[]){
   const event={key,code,windowsVirtualKeyCode:keyCode,modifiers};
   await dev.sendCommand('Input.dispatchKeyEvent',{...event,type:'rawKeyDown',commands});
   await dev.sendCommand('Input.dispatchKeyEvent',{...event,type:'keyUp'});
  }
  try{
   await press('a','KeyA',65,2,['SelectAll']);
   if(value)await dev.sendCommand('Input.insertText',{text:value});else await press('Backspace','Backspace',8);
   assert.equal(await evaluate(pane,s=>document.querySelector(s).value,number),value,'typed K value');
   await press(key,key,{Enter:13,Escape:27,Tab:9}[key]);
  }finally{dev.detach();}
 }
 for(const form of ['attached','detached']){
  phase(form+' K input');
  if(form==='detached'){
   await moduleRuntime.action({module:'settings',action:'detach'});
   shell.host.setMinimumSize(420,480);shell.host.setContentSize(460,740);
   const fit=require('../../Client/Desktop/src/interface-zoom.cjs').fit(1,...shell.host.getContentSize(),520,380);
   await waitFor('detached viewport',()=>Math.abs(pane.getZoomFactor()-fit)<.001&&
    evaluate(pane,w=>document.body.dataset.placement==='detached'&&Math.abs(innerWidth-w)<2,shell.view.getBounds().width/fit));
  }
  await click(pane,range);
  // Move near the upper end of the real logarithmic track.
  const track=await evaluate(pane,s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.left+7+(r.width-14)*.971,y:r.top+r.height/2};},range);
  // Chromium input uses CSS pixels just like the measured slider track, at every host zoom.
  const dev=pane.debugger;dev.attach();
  try{
   await dev.sendCommand('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...track});
   await dev.sendCommand('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...track});
  }finally{dev.detach();}
  const dragged=await wait(pane,'high K value',s=>{const n=document.querySelector(s).valueAsNumber;return n>800&&n<1000&&n;},number);await stored(dragged*1000);
  await enter('853.125','Enter');await stored(853125);
  await enter('860','Escape');await enter('','Tab');await stored(853125);
  await enter('9','Tab');await stored(10000);await enter('1001','Enter');await stored(1000000);
  const readout=await evaluate(pane,s=>{
   const n=document.querySelector(s),unit=n.nextElementSibling,r=n.getBoundingClientRect(),u=unit.getBoundingClientRect(),track=n.closest('.context-slider').querySelector('input[type=range]').getBoundingClientRect();
   return {k:n.valueAsNumber,unit:unit.textContent,trackRight:track.right,numberLeft:r.left,unitRight:u.right,viewport:innerWidth,baselineOverlap:Math.min(r.bottom,u.bottom)-Math.max(r.top,u.top)};
  },number);
  await shot(pane,folder,'context-'+form);
  assert(readout.k===1000&&readout.unit==='K'&&readout.baselineOverlap>0&&readout.numberLeft>=readout.trackRight&&readout.unitRight<=readout.viewport,JSON.stringify(readout));
  await enter('853.125','Enter');await stored(853125);
  const ready=new Promise(resolve=>pane.once('did-finish-load',resolve));pane.reload();await ready;
  await wait(pane,'settings reloaded',()=>document.getElementById('status-anchor')?.dataset.ready==='true');await click(pane,'#connection-tab');
  await wait(pane,'exact K restored',s=>document.querySelector(s)?.value==='853.125',number);
  record(form+' K edit, cancel, limits and reload',{dragged,readout,restoredK:853.125});
 }
};
