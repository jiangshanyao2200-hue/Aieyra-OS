'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {evaluate,waitFor}=require('../desktop-wire.cjs');

module.exports=async function({home,browser,config,folder,report,save}){
 const project=path.join(path.dirname(config),'Project'),dir=path.join(project,'Desktop'),file=path.join(dir,'today.html');
 fs.mkdirSync(dir,{recursive:true});
 const tabs=[];
 for(const title of ['今晚读什么','周末书单']){
  fs.writeFileSync(file,'<!doctype html><meta charset="utf-8"><title>'+title+'</title><h1>'+title+'</h1><button onclick="this.textContent=\'已读\'">读完了</button>');
  await evaluate(home,async()=>{
   const {artifactChips}=await import('./chat-column.mjs');
   document.querySelector('#fixture-artifact')?.remove();
   const chip=artifactChips([{path:'Desktop/today.html',kind:'html'}]);chip.id='fixture-artifact';document.body.append(chip);
   chip.querySelector('.artifact-open').click();
  });
  let page;
  try{
   page=await waitFor('visible '+title,async()=>{
    const tip=await evaluate(home,()=>document.querySelector('#fixture-artifact .missing')?.dataset.tip);
    if(tip)throw Error(tip);
    const target=browser.captureTarget()?.contents;
    if(!target?.getURL().includes('.artifact.aieyra.invalid/today.html'))return null;
    return await evaluate(target,()=>document.title)===title&&target;
   },16000);
  }catch(error){
   report.browser=browser.status();report.screen=await evaluate(home,()=>({view:document.body.dataset.view,chip:document.querySelector('#fixture-artifact .artifact-chip')?.dataset.tip,error:document.querySelector('#browser-error')?.textContent}));
   save();throw error;
  }
  const result=await evaluate(page,()=>{const b=document.querySelector('button');b.click();return {title:document.querySelector('h1').innerText,button:b.innerText};});
  assert.equal(result.title,title);assert.equal(result.button,'已读');tabs.push(page.id);report.actions.push(result);save();
  fs.writeFileSync(path.join(folder,'preview-'+tabs.length+'.png'),(await page.capturePage()).toPNG());
 }
 assert.equal(tabs[0],tabs[1]);
};
