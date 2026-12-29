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
  // Check real pointer targets. Calling click() on an element beyond the
  // scroll port would also succeed when the user could not see the control.
  const layout=await view(async()=>{
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const profile=document.getElementById('profile-settings');
   if(profile.querySelector('.memory-preferences,#memory-enabled,#memory-budget'))throw Error('个人设置仍在显示记忆控件');
   const preview=profile.querySelector('#background-preview').getBoundingClientRect();
   const first=profile.querySelector('#background-choose').getBoundingClientRect();
   if(first.top<preview.bottom||Math.abs(first.left-preview.left)>2)throw Error('背景来源未在预览图左下对齐');
   const ids=['background-choose','background-custom','background-random','background-clear','save-profile','background-blur','background-opacity','chat-blur','chat-opacity'];
   const time=document.getElementById('background-random-time');
   if(!time.hidden)ids.push('background-random-time');
   return ids.map(id=>{
    const el=document.getElementById(id),r=el.getBoundingClientRect();
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return {id,visible:r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,
     hit:el.matches(':disabled')||el.contains(hit),top:r.top,bottom:r.bottom};
   });
  });
  await new Promise(resolve=>setTimeout(resolve,280));await shot('background');
  report.actions.push({form,control:'background source and save',layout});save();
  assert(layout.every(item=>item.visible&&item.hit),JSON.stringify({form,layout}));
  for(const [target,id] of [['avatar','avatar-user-source'],['eyraAvatar','avatar-eyra-source'],['background','background-custom']]){
   const avatar=target!=='background';
   async function choose(){await click('#'+id);if(avatar)await label(menu,'更换图片');await wait(()=>!!document.querySelector('.image-crop[open]'));}
   await choose();await label('.image-crop[open]','取消');
   await wait(()=>!document.querySelector('.image-crop[open]'));
   await choose();
   const zoom=await view(()=>{
    const canvas=document.querySelector('.image-crop[open] canvas');
    const wheel=new WheelEvent('wheel',{deltaY:-110,bubbles:true,cancelable:true});
    const key=new KeyboardEvent('keydown',{key:'+',bubbles:true,cancelable:true});
    canvas.dispatchEvent(wheel);canvas.dispatchEvent(key);
    return wheel.defaultPrevented&&key.defaultPrevented;
   });
   assert(zoom,'裁切画布应处理滚轮和键盘缩放');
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
  await click('#background-random');await wait(()=>document.getElementById('background-random').getAttribute('aria-busy')==='false');
  await wait(()=>document.querySelector('#background-random').getAttribute('aria-pressed')==='true'&&
   document.querySelector('#background-random-time > button').checkVisibility());
  await new Promise(resolve=>setTimeout(resolve,300));await shot('random');
  await click('#background-random-time > button');
  const times=await view(()=>[...document.querySelectorAll('#background-random-time-choices button')].map(n=>n.textContent));
  for(const text of times){
   await view(t=>[...document.querySelectorAll('#background-random-time-choices button')].find(n=>n.textContent===t).click(),text);
   await wait(t=>document.querySelector('#background-random-time > button').textContent.includes(t),text);
   if(text!==times.at(-1))await click('#background-random-time > button');
  }
  await click('#save-profile');await wait(async()=>{const r=(await window.aieyra.profile()).profile.mediaRotation.background;return r.mode==='random'&&r.intervalSeconds===604800;});
  assert(times.length>1);
  await wait(()=>document.querySelector('#background-random').getAttribute('aria-pressed')==='true');
  report.actions.push({form,control:'random wallpaper and every rotation interval',times});save();
  assert.equal(requests.length,6);
 }finally{dialog.showOpenDialog=nativePick;}
};
