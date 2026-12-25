'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
module.exports=async function({view,select,waitFor,report,save,pane,folder,form}){
 await select('appearance');
 const match=fn=>waitFor('appearance state',()=>view(fn),5000);
 await match(()=>document.querySelectorAll('#look-tabs button').length===4);
 const expected={};
 for(const tab of ['text','status','people','layout']){
  const result=await view(async tab=>{
   const root=document.querySelector('#look-fields');document.querySelector('#look-tab-'+tab).click();
   const pause=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   await pause();
   function set(n,value,event='input'){n.value=value;n.dispatchEvent(new Event(event,{bubbles:true}));}
   const entries=[],fieldValues={};let colorPanel=null;
   for(const row of root.querySelectorAll('[data-look-field]')){
    const key=row.dataset.lookField,range=row.querySelector('[type=range]');
    if(range){
     const precise=row.querySelector('[type=number]');
     if(row.querySelector('.range-recommended'))throw Error('Unexpected preset '+key);
     const original=Number(range.value),min=Number(range.min),max=Number(range.max);
     const next=original<max?(original+max)/2:(min+max)/2;
     set(range,next);const dragged=Number(range.value);
     set(precise,(min+dragged)/2);precise.dispatchEvent(new Event('change',{bubbles:true}));
     if(Number(precise.value)!==Number(range.value))throw Error('Precision did not commit '+key);
     entries.push({key,original,dragged,precise:Number(precise.value)});fieldValues[key]=range.value;
    }
    const color=row.querySelector('button.glass-color');if(color){
     color.click();const hex=document.querySelector('input[aria-label="十六进制颜色"]');
     if(!hex)throw Error('Missing color editor');
     const dialog=hex.parentElement.closest('[role=dialog]')||hex.parentElement;
     const channels=[...dialog.querySelectorAll('input[type=range]')],presets=[...dialog.querySelectorAll('.glass-color-presets button')];
     for(const channel of channels)set(channel,Number(channel.max)/2);
     for(const swatch of presets){swatch.click();if(swatch.getAttribute('aria-pressed')!=='true')throw Error('Swatch feedback');}
     set(hex,'#x');if(hex.getAttribute('aria-invalid')!=='true')throw Error('Invalid hex missed');
     set(hex,'#aabbcc');colorPanel={channels:channels.length,presets:presets.length,hex:hex.value};color.click();
     if(color.getAttribute('aria-expanded')!=='false')throw Error('Color picker did not close');
     entries.push({key,...colorPanel});fieldValues[key]='#aabbcc';
    }
   }
   for(const s of root.querySelectorAll('select')){
    const name=s.dataset.motionSetting||s.closest('[data-look-field]')?.dataset.lookField;
    const trigger=s.parentElement.querySelector('button.glass-select');if(!trigger)throw Error('No visual selector '+name);
    trigger.click();const list=document.getElementById(trigger.getAttribute('aria-controls'));
    const options=[...list.querySelectorAll('[role=option]')];
    const selectable=options.find(n=>n.getAttribute('aria-selected')!=='true'&&n.getAttribute('aria-disabled')!=='true');
    if(!selectable)throw Error('No alternate choice for '+name);
    const before=s.value;selectable.click();if(s.value===before)throw Error('Unchanged selector '+name);
    entries.push({key:name,options:options.length,selected:s.value});fieldValues[name]=s.value;
   }
   return {entries,fieldValues};
  },tab);
  Object.assign(expected,result.fieldValues);report.actions.push({form,tab,controls:result.entries});save();
  const png=await pane.capturePage(undefined,{stayAwake:true});fs.writeFileSync(path.join(folder,form+'-'+tab+'-edited.png'),png.toPNG());
 }
 await view(()=>document.getElementById('look-save').click());await match(()=>document.getElementById('look-status').textContent.includes('已保存'));
 const loaded=new Promise(resolve=>pane.once('did-finish-load',resolve));pane.reload();await loaded;
 await match(()=>document.getElementById('status-anchor')?.dataset.ready==='true');await select('appearance');
 const observed=await view(async()=>{
  const found={};for(const tab of ['text','status','people','layout']){
   document.getElementById('look-tab-'+tab).click();await new Promise(r=>requestAnimationFrame(r));
   for(const row of document.querySelectorAll('#look-fields [data-look-field]')){
    const n=row.querySelector('input[type=range],select'),color=row.querySelector('button.glass-color');
    if(n||color)found[row.dataset.lookField]=n?n.value:color.style.getPropertyValue('--swatch');
   }
   for(const s of document.querySelectorAll('#look-fields [data-motion-setting]'))found[s.dataset.motionSetting]=s.value;
  }return found;
 });
 assert.deepEqual(observed,expected);
 await view(()=>{document.getElementById('look-reset').click();document.getElementById('look-save').click();});
 await match(()=>document.getElementById('look-status').textContent.includes('已保存'));
 report.actions.push({form,control:'appearance reload, all values and restore defaults',observed});save();
};
