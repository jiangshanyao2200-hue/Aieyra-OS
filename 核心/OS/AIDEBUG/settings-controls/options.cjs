'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
module.exports=async function({view,select,waitFor,report,save,form,pane,folder}){
 const record=(control,result)=>{report.actions.push({form,control,result});save();};
 const click=s=>view(s=>{const n=document.querySelector(s);if(!n?.checkVisibility()||n.disabled)throw Error('Unavailable '+s);n.click();},s);
 const wait=(fn,arg)=>waitFor(fn.toString().slice(0,90),()=>view(fn,arg),8000);
 const picker=async(id,index)=>{
  await view(([id,index])=>{
  const n=document.getElementById(id),trigger=n.nextElementSibling;
  if(!trigger?.matches('.glass-select'))throw Error('Unknown visible select for '+id);
  trigger.click();const box=document.getElementById(trigger.getAttribute('aria-controls'));
  const node=box.querySelector('[role=option][data-index="'+index+'"]');if(!node)throw Error('Option missing '+id);node.click();
  },[id,index]);
  await wait(([id,index])=>document.getElementById(id).selectedIndex===index,[id,index]);
  return view(id=>document.getElementById(id).value,id);
 };
 await select('profile');
 for(const [id,key] of [['avatar-user-source','avatar'],['avatar-eyra-source','eyraAvatar']]){
  await click('#'+id);
  await view(()=>[...document.querySelectorAll('.media-choice:popover-open button')].find(n=>n.textContent.includes('随机')).click());
  await view(()=>[...document.querySelectorAll('.media-choice:popover-open button')].find(n=>n.textContent==='30 分钟').click());
  await wait(id=>document.getElementById(id).getAttribute('aria-busy')==='false',id);
  await click('#save-profile');
  await wait(async key=>{const p=(await window.aieyra.profile()).profile;return p.mediaRotation[key]?.intervalSeconds===1800&&p.mediaRotation[key]?.mode==='random';},key);
 }
 await click('#background-random');await wait(()=>document.getElementById('background-random').getAttribute('aria-busy')==='false');
 await click('#background-random-time > button');
 const times=await view(()=>[...document.querySelectorAll('#background-random-time-choices button')].map(n=>n.textContent));
 for(const text of times){
  await view(t=>[...document.querySelectorAll('#background-random-time-choices button')].find(n=>n.textContent===t).click(),text);
  await wait(t=>document.querySelector('#background-random-time > button').textContent.includes(t),text);
  if(text!==times.at(-1))await click('#background-random-time > button');
 }
 await click('#save-profile');await wait(async()=>{const r=(await window.aieyra.profile()).profile.mediaRotation.background;return r.mode==='random'&&r.intervalSeconds===604800;});
 record('two random avatars, random wallpaper and every rotation interval',{times});
 await select('providers');await wait(()=>document.getElementById('provider-preset')?.options.length>1);
 const length=await view(()=>document.getElementById('provider-preset').options.length);const presets=[];
 for(let i=0;i<length;i++)presets.push(await picker('provider-preset',i));
 record('provider visual selector',presets);
 await select('prompts');
 for(const [tab,field] of [['task','task-prompt-editor'],['safety','safety-prompt-editor'],['fixed','prompt-editor']]){
  await click('#'+tab+'-tab');
  await wait(id=>document.getElementById(id).checkVisibility()&&!document.getElementById(id).disabled,field);
 }
 record('three editable prompt sections',{count:3});
 await select('appearance');
 await view(async()=>{const a=await window.aieyra.appearance({action:'os_appearance_read'});const saved=await window.aieyra.appearance({action:'os_appearance_update',expected_version:a.version,patch:{theme_css:'body{--theme-only-mark:#123456}'}});if(!saved.ok)throw Error(saved.error);});
 await select('requests');await select('appearance');await wait(()=>!document.querySelector('#look-theme-remove').hidden);
 await click('#look-theme-remove');await wait(()=>document.querySelector('#look-theme-remove').hidden&&document.querySelector('#look-status').textContent.includes('移除'));
 record('remove existing local theme',await view(async()=>!(await window.aieyra.appearance({action:'os_appearance_read'})).settings.theme_css));
 for(const tab of ['text','people','layout','status']){
  await click('#look-tab-'+tab);
  assert(await view(()=>document.getElementById('look-stage').checkVisibility()&&!document.querySelector('#appearance-settings summary')));
 }
 const capture=async name=>{const image=await pane.capturePage(undefined,{stayAwake:true});fs.writeFileSync(path.join(folder,form+'-'+name+'.png'),image.toPNG());};
 await view(()=>document.getElementById('look-stage').scrollIntoView({block:'center'}));
 const phase=()=>view(()=>document.querySelector('.look-state')?.dataset.phase);
 const before=await phase();await capture('preview-start');
 const changed=await wait(p=>{const s=document.querySelector('.look-state')?.dataset.phase;return s&&s!==p&&s;},before);await capture('preview-next');
 pane.debugger.attach('1.3');
 try{
  await pane.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await wait(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);await pause(200);
  const frozen=await phase();await pause(1750);assert.equal(await phase(),frozen);
  record('four preview panels, active motion and reduced motion',{before,changed,frozen});
 }finally{await pane.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]});pane.debugger.detach();}
};
