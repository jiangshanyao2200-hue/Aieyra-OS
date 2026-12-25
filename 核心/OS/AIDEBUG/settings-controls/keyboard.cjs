'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
module.exports=async function({view,select,waitFor,report,save,pane,folder,form}){
 const wait=(fn,arg)=>waitFor('settings keyboard '+fn.toString().slice(0,80),()=>view(fn,arg),5000);
 const focusTrigger=()=>view(()=>{const btn=document.querySelector('#provider-preset + .glass-select');btn.scrollIntoView({block:'center'});btn.focus();});
 const snapshot=()=>view(()=>{
  const n=document.activeElement;
  return {tag:n.tagName,id:n.id,cls:n.className,label:n.getAttribute('aria-label')||'',text:n.tagName==='BUTTON'?n.textContent.trim().slice(0,60):''};
 });
 const close=()=>view(()=>{const t=document.querySelector('#provider-preset + .glass-select');if(t.getAttribute('aria-expanded')==='true')t.click();});
 const codes={Tab:9,ArrowRight:39,ArrowDown:40,ArrowUp:38,Enter:13,Escape:27};
 async function key(key,shift=false){
  const payload={key,code:key,windowsVirtualKeyCode:codes[key],modifiers:shift?8:0};
  await pane.debugger.sendCommand('Input.dispatchKeyEvent',{...payload,type:'rawKeyDown'});
  await pane.debugger.sendCommand('Input.dispatchKeyEvent',{...payload,type:'keyUp'});
 }
 const open=async()=>{await focusTrigger();await key('ArrowDown');await wait(()=>!!document.querySelector('.glass-select-list.shown')&&document.activeElement.closest('.glass-select-list'));};
 const active=()=>view(()=>document.getElementById(document.activeElement.getAttribute('aria-activedescendant'))?.textContent);
 await select('providers');await wait(()=>!!document.querySelector('#provider-preset + .glass-select'));
 pane.debugger.attach('1.3');
 try{
  for(const reduced of [false,true]){
   await pane.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]});
   const tests=[];
   for(const shift of [false,true]){
    await close();await focusTrigger();await key('Tab',shift);const expected=await snapshot();
    await open();await key('Tab',shift);const actual=await snapshot();
    const stayedOpen=await view(()=>document.querySelector('#provider-preset + .glass-select').getAttribute('aria-expanded')==='true');
    const passed=!stayedOpen&&JSON.stringify(actual)===JSON.stringify(expected);
    tests.push({key:shift?'Shift+Tab':'Tab',expected,actual,stayedOpen,passed});
   }
   await close();await open();const first=await active();await key('ArrowDown');const next=await active();await key('ArrowUp');const back=await active();
   assert(first&&next&&first!==next&&back===first);await key('Escape');
   const returned=await view(()=>document.activeElement===document.querySelector('#provider-preset + .glass-select'));
   assert(returned);
   const shot=form+(reduced?'-reduced':'-standard')+'-focus.png',img=await pane.capturePage(undefined,{stayAwake:true});assert(!img.isEmpty());fs.writeFileSync(path.join(folder,shot),img.toPNG());
   report.actions.push({form,control:'native Tab, Shift+Tab, arrows and Escape',result:{reduced,tests,first,next,back,returned,shot}});save();
   if(report.part==='keyboard')assert(tests.every(t=>t.passed),JSON.stringify(tests));
  }
  if(report.part==='keyboard'){
   await select('prompts');
   await view(()=>{const t=document.querySelector('#fixed-tab');t.click();t.focus();});
   for(const id of ['task-tab','safety-tab','fixed-tab']){
    await key('ArrowRight');
    await wait(id=>document.activeElement.id===id&&document.activeElement.getAttribute('aria-selected')==='true',id);
   }
   await wait(()=>!document.getElementById('prompt-editor').disabled);
   await key('Tab');assert.equal(await view(()=>document.activeElement.id),'prompt-editor');
   report.actions.push({form,control:'three-section keyboard navigation',result:{entered:true}});save();
  }
 }finally{await pane.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]});pane.debugger.detach();}
};
