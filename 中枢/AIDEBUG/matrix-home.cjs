'use strict';
// AI-CHAIN: os.home -> os.matrix-library | Only the isolated desktop may exercise profile writes. | eyra | eyra.matrix
const assert=require('node:assert/strict');
async function verify({home,settings,call,picture,wire}){
 assert(process.env.AIEYRA_FOREGROUND_DEMO,'isolated profile required');
 const pane=await settings.open('profile');
 const read=()=>wire.evaluate(pane,()=>{
  const button=document.getElementById('memory-enabled'),budget=document.getElementById('memory-budget');
  const row=button.closest('.memory-preferences');
  return {ready:!button.disabled,on:button.getAttribute('aria-checked')==='true',budget:budget.value,
   locked:budget.disabled,overflow:row.scrollWidth-row.clientWidth,note:document.getElementById('memory-state').textContent};
 });
 const wait=async on=>wire.waitFor('永久记忆设置回执',async()=>{
  const r=await read();return r.ready&&(on===undefined||r.on===on)&&r;
 },6000);
 let before,after,profile;
 try{
  await wire.evaluate(pane,()=>document.getElementById('memory-enabled').scrollIntoView({block:'center',behavior:'instant'}));
  before=await wait();assert(!before.overflow);
  await settings.click('#memory-enabled');
  after=await wait(!before.on);assert.equal(after.locked,before.on);
  await settings.click('#appearance-tab');await settings.click('#profile-tab');
  const reopened=await wait(after.on);assert.equal(reopened.budget,before.budget);
  await wire.evaluate(pane,()=>document.getElementById('memory-enabled').scrollIntoView({block:'center',behavior:'instant'}));
  profile=await picture('settings');
 }finally{
  if(before&&(await read()).on!==before.on){await settings.click('#memory-enabled');await wait(before.on);}
  await settings.close();
 }
 await call({op:'click',selector:'#launch-library'});
 const view=fn=>wire.evaluate(home,fn);
 await wire.waitFor('显示专业成员',()=>view(()=>document.querySelectorAll('.lib-department').length>=4),6000);
 const directory=await picture();
 const count=await view(()=>document.querySelectorAll('.lib-department').length);
 const hits=await view(()=>{
  const search=document.querySelector('.lib-filter');
  search.value='iris_canvas';search.dispatchEvent(new Event('input',{bubbles:true}));
  return [...document.querySelectorAll('.lib-department')].map(el=>[el.dataset.department,el.scrollWidth-el.clientWidth]);
 });
 assert.deepEqual(hits,[['iris',0]]);
 const filtered=await picture();
 await call({op:'click',selector:'#close-library',ms:350});
 // A clean, read-only tool directory closes immediately. A running project owns confirmation.
 if(await view(()=>!!document.querySelector('.task-confirm[open]')))await call({op:'click',selector:'.task-confirm button:last-child',ms:440});
 await wire.waitFor('工具库已关闭',()=>view(()=>!document.getElementById('close-library')?.getClientRects().length),3500);
 return {before,after,count,profile,directory,filtered};
}
module.exports={verify};
