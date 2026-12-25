'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const paths=require('../../Client/Desktop/src/paths.cjs');
module.exports=async function({view,select,waitFor,report,save,form,config}){
 const add=(operation,result)=>{report.actions.push({form,operation,result});save();};
 const click=s=>view(s=>{const n=document.querySelector(s);if(!n?.checkVisibility()||n.disabled)throw Error('Unavailable '+s);n.click();},s);
 const wait=(fn,arg)=>waitFor(fn.toString().slice(0,90),()=>view(fn,arg),6000);
 const input=(id,value)=>view(([id,value])=>{const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));},[id,value]);
 await select('profile');
 const digits=await view(()=>{
  const result={};
  for(const key of ['background-blur','background-opacity','chat-blur','chat-opacity']){
   const range=document.getElementById(key),number=range.closest('label').querySelector('input[type=number]');
   number.value='7.25';number.dispatchEvent(new Event('change',{bubbles:true}));result[key]=range.value;
  }
  document.querySelector('#save-profile').click();return result;
 });
 assert(Object.values(digits).every(v=>Number(v)===7.25));await wait(async()=>(await window.aieyra.profile()).profile.backgroundOpacity===.0725);add('four precise background values',digits);
 await select('connection');
 for(const [name,tab] of [['供应商','providers'],['Aieyra API','aieyra']]){
  await select('connection');
  await wait(()=>document.querySelectorAll('#links-body button').length>=2);
  await view(name=>[...document.querySelectorAll('#links-body button')].find(b=>b.textContent===name).click(),name);
  await wait(id=>document.getElementById(id+'-tab').getAttribute('aria-selected')==='true',tab);
 }
 add('empty routing links',{providers:true,aieyra:true});
 const dir=path.join(paths.privatePath(config,'tasks'),'os-tasks','settings-controls-usage');
 assert(path.resolve(dir).startsWith(path.dirname(config)+path.sep));fs.mkdirSync(dir,{recursive:true});
 const rows=Array.from({length:53},(_,i)=>({session:'fixture',role:i%2?'matrix':'vision',usage:{at:new Date(Date.now()-i*1000).toISOString(),
  model:i%2?'fixture-A':'fixture-B',host:'127.0.0.1',input_tokens:25,output_tokens:2,cached_tokens:9,usage_reported:true,duration_ms:65}}));
 fs.writeFileSync(path.join(dir,'usage.jsonl'),rows.map(row=>JSON.stringify(row)).join('\n')+'\n');
 await select('requests');await click('#request-reload');await wait(()=>document.querySelectorAll('#request-rows tr').length===50);
 await click('#request-next');await wait(()=>document.querySelectorAll('#request-rows tr').length===3);
 await click('#request-prev');await wait(()=>document.querySelectorAll('#request-rows tr').length===50);
 await click('#request-pages [aria-label="第 2 页"]');await wait(()=>document.querySelectorAll('#request-rows tr').length===3);
 await click('#request-pages [aria-label="第 1 页"]');await wait(()=>document.querySelectorAll('#request-rows tr').length===50);
 const filters=await view(()=>[...document.querySelectorAll('#request-breakdown button')].map(n=>n.textContent));
 assert(filters.length>=4);for(const filter of filters){
  const toggle=()=>view(t=>[...document.querySelectorAll('#request-breakdown button')].find(n=>n.textContent===t).click(),filter);
  await toggle();await wait(()=>document.querySelectorAll('#request-rows tr').length<50&&document.querySelectorAll('#request-rows tr').length>0);
  await toggle();await wait(()=>document.querySelectorAll('#request-rows tr').length===50);
 }
 add('53-row local ledger, number buttons, next/previous, model and role filters',{page1:50,page2:3,filters});
 await select('prompts');await click('#fixed-tab');await wait(()=>!document.getElementById('prompt-editor').disabled);
 const draft='人格并发草稿 '+form;await input('prompt-editor',draft);
 await view(async()=>{
  const a=await window.aieyra.builtinRole({action:'read',builtin:'eyra'}),p=a.prompts.find(p=>p.id==='self');
  const r=await window.aieyra.builtinRole({action:'save',builtin:'eyra',prompt_directory:a.prompt_directory,prompts:[{id:p.id,text:p.text+' 第二个修改者',version:p.version}]});
  if(!r.ok)throw Error(r.error);
 });
 await click('#save-prompt');await wait(()=>!document.querySelector('#prompt-conflict').hidden);
 if(!await view(()=>document.querySelector('#prompt-conflict details').open))await click('#prompt-conflict summary');
 await wait(()=>document.querySelector('#prompt-latest').innerText.includes('第二个修改者'));
 await click('#prompt-rebase');assert.equal(await view(()=>document.querySelector('#prompt-editor').value),draft);
 await click('#save-prompt');await wait(()=>document.getElementById('prompt-status').textContent.includes('已保存'));
 add('Eyra section conflict and rebase',{draftRetained:true});
};
