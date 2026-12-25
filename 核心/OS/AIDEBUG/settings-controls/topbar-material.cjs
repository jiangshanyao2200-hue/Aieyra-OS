'use strict';
const assert=require('node:assert/strict');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const os=require('node:os');
const {BrowserWindow}=require('electron');
const {evaluate,waitFor,bounded}=require('../desktop-wire.cjs');

// The renderer supplies theme colours. Composite them on white and black to
// check the readable range even when the desktop compositor disables blur.
function material(selector){
 const root=document.querySelector(selector),style=getComputedStyle(root);
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 const light=()=>{
  const channels=[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(b=>b/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
 };
 const fields=[root,...root.querySelectorAll('*')].filter(n=>n.checkVisibility()&&
  [...n.childNodes].some(child=>child.nodeType===Node.TEXT_NODE&&child.textContent.trim()));
 const colors=new Set((fields.length?fields:[root]).map(n=>getComputedStyle(n).color));
 const contrast={};
 for(const base of ['white','black']){
  const ratios=[];
  for(const color of colors){
   for(const fill of [base,style.backgroundColor]){ctx.fillStyle=fill;ctx.fillRect(0,0,1,1);}
   const back=light();
   ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
   const front=light();
   ratios.push((Math.max(front,back)+.05)/(Math.min(front,back)+.05));
  }
  contrast[base]=Math.min(...ratios);
 }
 return {surface:style.backgroundColor,filter:style.backdropFilter,image:style.backgroundImage,contrast};
}

async function checkMaterial(home,contents,selector,popup){
 const bar=await evaluate(home,material,'#status-anchor'),panel=await evaluate(contents,material,selector);
 assert.equal(panel.surface,bar.surface,selector+' tint');
 assert.equal(panel.filter,bar.filter,selector+' blur');
 assert.equal(panel.image,bar.image,selector+' extra overlay');
 assert(Math.min(...Object.values(panel.contrast))>=4.5,selector+' text contrast '+JSON.stringify(panel));
 if(popup&&process.platform==='win32'&&Number(os.release().split('.')[2])>=22621){
  const handle=popup.getNativeWindowHandle().readUInt32LE(0);
  const query='import ctypes,sys; v=ctypes.c_int(); r=ctypes.windll.dwmapi.DwmGetWindowAttribute(ctypes.c_void_p(int(sys.argv[1])),38,ctypes.byref(v),4); print(r,v.value)';
  const {stdout}=await promisify(execFile)('python',['-c',query,String(handle)],{windowsHide:true,timeout:5000});
  const [result,type]=stdout.trim().split(/\s+/).map(Number);
  // Transparent rounded native popups must NOT enable DWM acrylic (3), which paints a rectangular second layer behind rounded corners.
  assert.equal(result,0,'DWM material query');assert.notEqual(type,3,'DWM acrylic must stay disabled on rounded native popups');
  panel.dwmBackdrop=type;
 }
 return panel;
}

// Moving the fixture behind the panel keeps the focused menu and its native
// window visible for both samples, including on an isolated Windows desktop.
async function checkTextBackdrop(contents,selector){
 const popup=BrowserWindow.fromWebContents(contents);
 await waitFor(selector+' presented',()=>popup.isVisible()&&popup.getOpacity()>.9&&evaluate(contents,s=>{
  const panel=document.querySelector(s);
  return panel?.checkVisibility()&&getComputedStyle(panel).opacity==='1';
 },selector),6000);
 const throttled=contents.getBackgroundThrottling();
 const sample=async(stage)=>{
  const label=selector+' '+stage;
  assert(popup.isVisible(),label+' window hidden before capture');
  await bounded(label+' animation frames',()=>evaluate(contents,()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))),5000);
  const image=await bounded(label+' pixels',()=>contents.capturePage(undefined,{stayAwake:true,stayHidden:true}),5000);
  assert(!image.isEmpty()&&popup.isVisible(),label+' has no visible frame');
  const {width,height}=image.getSize(),bytes=image.toBitmap(),row=Math.min(6,height-1),levels=[];
  for(let x=Math.floor(width/4);x<width*3/4;x++){
   const i=(row*width+x)*4;levels.push((bytes[i]+bytes[i+1]+bytes[i+2])/3);
  }
  return {image,range:Math.round(Math.max(...levels)-Math.min(...levels))};
 };
 try{
  contents.setBackgroundThrottling(false);
  await evaluate(contents,()=>{
   const layer=document.createElement('div');
   layer.id='aidebug-text-backdrop';layer.inert=true;
   Object.assign(layer.style,{position:'fixed',inset:'0',zIndex:'2147483647',pointerEvents:'none',overflow:'hidden',
    background:'repeating-linear-gradient(90deg,#fff 0 4px,#070707 4px 8px)',color:'#090909',font:'bold 16px/1.1 sans-serif'});
   layer.textContent='今天的书单  12:30  正在阅读  '.repeat(450);
   document.body.prepend(layer);
  });
  const base=await sample('uncovered');
  await evaluate(contents,()=>{document.getElementById('aidebug-text-backdrop').style.zIndex='-1';});
  const panel=await sample('through panel');
  assert(base.range>140,'background text fixture is visible');
  assert(panel.range<base.range*.18,'background strokes remain legible through panel: '+panel.range);
  return {image:panel.image,before:base.range,after:panel.range};
 }catch(error){
  if(!popup.isDestroyed())error.message+=' (window visible='+popup.isVisible()+', opacity='+popup.getOpacity()+')';
  throw error;
 }finally{
  if(!contents.isDestroyed()){
   try{await evaluate(contents,()=>document.getElementById('aidebug-text-backdrop')?.remove());}
   finally{contents.setBackgroundThrottling(throttled);}
  }
 }
}
module.exports={checkMaterial,checkTextBackdrop};
