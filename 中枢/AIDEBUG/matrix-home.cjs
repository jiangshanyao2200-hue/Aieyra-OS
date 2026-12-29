'use strict';
// AI-CHAIN: os.home -> os.matrix-library | Only the isolated desktop may exercise profile writes. | eyra | eyra.matrix
const assert=require('node:assert/strict');
async function verify({home,settings,call,picture,wire}){
 assert(process.env.AIEYRA_FOREGROUND_DEMO,'isolated profile required');
 const pane=await settings.open('profile');
 const read=()=>wire.evaluate(pane,()=>{
  const root=document.querySelector('#profile-settings');
  const actions=root.querySelector('.background-actions'),preview=root.querySelector('#background-preview');
  const rect=actions.getBoundingClientRect(),image=preview.getBoundingClientRect();
  return {memory:!!root.querySelector('.memory-preferences,#memory-enabled,#memory-budget'),
    aligned:rect.width>0&&rect.top>=image.bottom&&Math.abs(rect.left-image.left)<2,
    overflow:actions.scrollWidth-actions.clientWidth,buttons:actions.querySelectorAll('button').length};
 });
 const wait=()=>wire.waitFor('背景来源位于预览左下',async()=>{
  const r=await read();return !r.memory&&r.aligned&&r.overflow<=1&&r.buttons===4&&r;
 },6000);
 let before,after,profile;
 try{
  before=await wait();
  await settings.click('#appearance-tab');await settings.click('#profile-tab');
  after=await wait();
  await wire.evaluate(pane,()=>document.querySelector('.background-source').scrollIntoView({block:'center',behavior:'instant'}));
  profile=await picture('settings');
 }finally{await settings.close();}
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
