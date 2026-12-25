'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {dialog}=require('electron');
const {png}=require('../fixtures/official-themes.cjs');
module.exports=async function({view,select,waitFor,report,save,pane,folder,form,config}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const specimen=path.join(folder,'selected-local-image.png');
 if(!fs.existsSync(specimen))fs.writeFileSync(specimen,png(640,480,41));
 const nativePick=dialog.showOpenDialog,requests=[];
 dialog.showOpenDialog=async(owner,options)=>{
  if(!['选择头像','选择空间背景'].includes(options.title))return nativePick.call(dialog,owner,options);
  requests.push(options.title);return {canceled:false,filePaths:[specimen]};
 };
 const click=s=>view(s=>{const n=document.querySelector(s);if(!n?.checkVisibility()||n.disabled)throw Error('Unavailable '+s);n.click();},s);
 const label=(s,title)=>view(([s,t])=>{const n=[...document.querySelectorAll(s+' button')].find(n=>n.checkVisibility()&&(n.textContent.trim()===t||n.getAttribute('aria-label')===t));if(!n)throw Error(s+' '+t);n.click();},[s,title]);
 const wait=(fn,arg)=>waitFor('media '+fn.toString().slice(0,70),()=>view(fn,arg),6500);
 const shot=async id=>{const image=await pane.capturePage(undefined,{stayAwake:true});fs.writeFileSync(path.join(folder,form+'-'+id+'.png'),image.toPNG());};
 const menu='.media-choice:popover-open';
 try{
  await select('profile');
  for(const [target,id] of [['avatar','avatar-user-source'],['eyraAvatar','avatar-eyra-source'],['background','background-custom']]){
   const avatar=target!=='background';
   async function choose(){await click('#'+id);if(avatar)await label(menu,'更换图片');await wait(()=>!!document.querySelector('.image-crop[open]'));}
   await choose();await label('.image-crop[open]','取消');
   await wait(()=>!document.querySelector('.image-crop[open]'));
   await choose();await view(()=>{const n=document.querySelector('.image-crop[open] [type=range]');n.value='2.3';n.dispatchEvent(new Event('input',{bubbles:true}));const num=n.closest('label').querySelector('[type=number]');num.value='2.5';num.dispatchEvent(new Event('change',{bubbles:true}));});
   if(target==='background')await shot('crop');
   await label('.image-crop[open]','使用');await wait(()=>!document.querySelector('.image-crop[open]'));
   await click('#save-profile');
   const actual=await wait(async key=>{const p=(await window.aieyra.profile()).profile;return p.mediaRotation[key]?.mode==='custom'&&p[key]?.length>100&&{bytes:p[key].length,mode:p.mediaRotation[key].mode};},target);
   report.actions.push({form,target,control:'local image picker fixture, native image read, crop/cancel/use, persisted',actual});save();
   if(avatar){
    await click('#'+id);await label(menu,'随机 ›');await label(menu,'‹ 返回');await label(menu,'从主题应用');
    await wait(()=>!!document.querySelector('.theme-picker[open]'));
    const state=await view(()=>({title:document.querySelector('.theme-picker-head strong').textContent,search:!!document.querySelector('.theme-picker .theme-search')}));
    assert(!state.search);await label('.theme-picker-head','关闭');
    await click('#'+id);await label(menu,'移除');
   }else{
    await click('#background-choose');await wait(()=>!!document.querySelector('.theme-picker[open]'));
    await shot('theme-picker');await label('.theme-picker-head','关闭');
    await click('#background-clear');
   }
   await click('#save-profile');await wait(async key=>{const p=(await window.aieyra.profile()).profile;return !p[key]&&p.mediaRotation[key]?.mode==='off';},target);
   report.actions.push({form,target,control:'theme picker, close, remove, saved empty'});save();
  }
  assert.equal(requests.length,6);
 }finally{dialog.showOpenDialog=nativePick;}
};
