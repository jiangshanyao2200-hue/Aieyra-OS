'use strict';
const assert=require('node:assert/strict');
module.exports=async function({view,select,waitFor,report,save,form}){
 const input=(id,value)=>view(([id,value])=>{
  const n=document.getElementById(id);if(n.disabled)throw Error('Disabled '+id);n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));
 },[id,value]);
 const click=selector=>view(s=>{const n=document.querySelector(s);if(!n||n.disabled||!n.checkVisibility())throw Error('Unavailable '+s);n.click();},selector);
 const until=(fn,arg)=>waitFor(fn.name||'settings feedback',()=>view(fn,arg),5500);
 const row=(control,result)=>{report.actions.push({form,control,result});save();};
 async function section(name,fn){
  try{await select(name);await fn();}catch(error){report.failures.push({form,section:name,error:String(error.stack||error)});save();}
 }
 await section('profile',async()=>{
  const label='测试-'+form;await input('display-name',label);await input('eyra-display-name','Eyra '+form);
  const colors=await view(()=>[...document.querySelectorAll('#user-ring-colors button')].map(n=>n.dataset.color));
  for(const color of colors){
   await click('#user-ring-colors [data-color="'+color+'"]');
   const state=await view(()=>document.querySelector('#user-ring-colors [aria-pressed=true]').dataset.color);
   assert.equal(state,color);
  }
  for(const [id,num] of [['background-blur',6.25],['background-opacity',21.75],['chat-blur',4.25],['chat-opacity',32.75]])await input(id,num);
  await click('#save-profile');
  await until(async label=>(await window.aieyra.profile()).profile.name===label,label);
  const stored=await view(async()=>{
   const p=(await window.aieyra.profile()).profile;
   return {name:p.name,eyraName:p.eyraName,color:p.userRingColor,backgroundBlur:p.backgroundBlur,backgroundOpacity:p.backgroundOpacity,chatBlur:p.chatBlur,chatOpacity:p.chatOpacity};
  });
  assert.deepEqual(stored,{name:label,eyraName:'Eyra '+form,color:colors.at(-1),backgroundBlur:6.25,backgroundOpacity:.2175,chatBlur:4.25,chatOpacity:.3275});
  row('personal names, five ring colors, background and chat sliders, save',stored);
 });
 await section('requests',async()=>{
  for(const source of ['local','official','local']){
   await click('#request-sources [data-source='+source+']');
   for(const days of ['7','0','3']){
    await click('#request-range [data-days="'+days+'"]');
    await until(([source,days])=>document.querySelector('#request-sources [aria-selected=true]').dataset.source===source&&document.querySelector('#request-range [aria-selected=true]').dataset.days===days,[source,days]);
   }
  }
  await click('#request-reload');await until(()=>document.getElementById('request-pages').dataset.pending!=='true');
  const result=await view(()=>({prev:document.getElementById('request-prev').disabled,next:document.getElementById('request-next').disabled,empty:document.getElementById('request-empty').innerText,rows:document.querySelectorAll('#request-rows tr').length}));
  assert(result.prev&&result.next&&result.rows===0);row('request sources, periods, refresh and empty pagination',result);
 });
 for(const [page,id] of [['aieyra','aieyra-status'],['providers','providers-status'],['connection','links-status']]){
  await section(page,async()=>{
   await until(()=>!!document.querySelector('#links-body button'));
   if(page!=='connection'){
    await click('[data-clear-source="'+(page==='aieyra'?'aieyra':'provider')+'"]');
    await until(id=>document.getElementById(id).textContent.includes('已为空'),id);
   }
   const sel='[data-save="'+id+'"]';await click(sel);
   await until(s=>document.querySelector(s).dataset.saved==='true',sel);
   const savedAt=Date.now();await until(s=>!document.querySelector(s).dataset.saved,sel);
   row(page+' save confirmation and return to idle',{elapsedMs:Date.now()-savedAt});
  });
 }
 await section('prompts',async()=>{
  const labels=await view(()=>Array.from(document.querySelectorAll('#prompt-modes button'),el=>el.textContent.trim()));
  assert.deepEqual(labels,['人格','工作','安全']);
  for(const [tab,p] of [['fixed',''],['task','task-'],['safety','safety-']]){
   await click('#'+tab+'-tab');await until(id=>!document.getElementById(id).disabled,p+'prompt-editor');
   const original=await view(id=>document.getElementById(id).value,p+'prompt-editor'),text='AIDEBUG '+form+' '+tab;
   await input(p+'prompt-editor',text);await click('#save-'+p+'prompt');
   await until(id=>document.getElementById(id).textContent.includes('已保存'),p+'prompt-status');
   await click('#undo-'+p+'prompt');
   assert.equal(await view(id=>document.getElementById(id).value,p+'prompt-editor'),original);
   await click('#save-'+p+'prompt');
   await until(id=>document.getElementById(id).textContent.includes('已保存'),p+'prompt-status');
   row('Eyra '+tab+' save and restore',{originalRestored:true});
  }
 });
};
