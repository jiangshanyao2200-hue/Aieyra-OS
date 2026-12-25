'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
module.exports=async function({view,wait,click,record,pane,folder,form}){
 const pool=()=>view(()=>window.aieyra.onboard({action:'pool',op:'view'}));
 const start=await pool(),model=start.models.find(m=>m.model==='qwen3.8-flash');
 assert(model?.thinking?.values.length);assert(model.parameters.some(p=>p.key==='reasoning_budget'));
 async function role(selector,id){
  await wait(s=>document.querySelector(s+' + .glass-select')?.disabled===false,selector);
  await click(selector+' + .glass-select');
  const index=await view(([s,id])=>Array.from(document.querySelector(s).options).findIndex(o=>o.value===id),[selector,id]);
  assert(index>=0);
  const option='.glass-select-list.shown [role=option][data-index="'+index+'"]';
  await wait(s=>document.querySelector(s)?.checkVisibility(),option);
  await click(option);
  await wait(([s,v])=>document.querySelector(s)?.value===v&&!document.querySelector(s).disabled,[selector,id]);
 }
 await role('#link-matrix',model.id);
 for(const selector of ['#link-image-default','#link-video-default'])await role(selector,model.id);
 for(const [i,id] of ['matrix','image','video'].entries()){
  const toggle='#links-body .role-box:nth-child('+(i+1)+') .template-toggle',slot='#link-template-'+id;
  await click(toggle);await wait(s=>document.querySelector(s+' + .glass-select')?.checkVisibility(),slot);
  const geometry=await view(([toggle,slot])=>{
   const row=document.querySelector(toggle).closest('.model-role-controls'),button=document.querySelector(slot+' + .glass-select'),b=button.getBoundingClientRect(),r=row.getBoundingClientRect();
   return {width:b.width,overflow:b.right-r.right,inside:b.left>=r.left-1};
  },[toggle,slot]);assert(geometry.width>28&&geometry.overflow<2&&geometry.inside,JSON.stringify(geometry));
  await click(toggle);await wait(s=>!document.querySelector(s),slot);
 }
 record('three parameter switches open and close their selectors',{});
 let roles=(await pool()).roles;
 assert.equal(roles.matrix_profile,model.id);assert.deepEqual(roles.image_profiles,[model.id]);assert.equal(roles.video_profile,model.id);
 record('configured conversation, image and video selectors',{id:model.id,roles});
 for(const selector of ['#link-image-default','#link-video-default'])await role(selector,'');
 roles=(await pool()).roles;assert.deepEqual(roles.image_profiles,[]);assert.equal(roles.video_profile,'');
 const fieldValue=(key,value)=>wait(async({id,key,value})=>{
  const r=await window.aieyra.onboard({action:'pool',op:'view'}),m=r.models.find(m=>m.id===id);
  const f=[m.thinking,...m.parameters].find(f=>f?.key===key);
  return String(f?.value??'')===String(value)&&!document.querySelector('#link-matrix').disabled;
 },{id:model.id,key,value});
 const groups=await view(()=>[...document.querySelectorAll('#links-body [role=radiogroup]')].map(g=>({label:g.getAttribute('aria-label'),options:[...g.children].map(b=>b.textContent)})));
 const segments=[model.thinking,...model.parameters.filter(p=>['boolean','enum'].includes(p.type))];
 assert.equal(segments.length,groups.length);
 for(const [i,field] of segments.entries()){
  const values=['',...field.values],label=groups[i].label;
  assert.equal(values.length,groups[i].options.length);
  for(const idx of [...values.keys()].slice(1).concat(0)){
   await click('[role=radiogroup][aria-label="'+label+'"] button:nth-child('+(idx+1)+')');
   await fieldValue(field.key,values[idx]);
  }
 }
 record('available model parameter segments and defaults',{model:model.model,groups});
 const budget='.param-budget',exact=budget+' input[type=number]',slider=budget+' input[type=range]';
 const write=(s,v)=>view(([s,v])=>{const n=document.querySelector(s);n.value=String(v);n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));},[s,v]);
 await write(slider,1024);await fieldValue('reasoning_budget',1024);
 await write(exact,2048);await fieldValue('reasoning_budget',2048);
 await click(budget+' .param-reset');await fieldValue('reasoning_budget','');
 const ctx='input[data-param=compact_at_tokens]';
 const presets=await view(()=>[...document.querySelectorAll('.context-presets button')].map(n=>n.dataset.preset));
 assert(presets.includes('recommended')&&presets.includes('custom'));
 const contextValue=(key,value)=>wait(async({id,key,value})=>{
  const r=await window.aieyra.onboard({action:'pool',op:'view'});return r.models.find(m=>m.id===id)[key]===value;
 },{id:model.id,key,value});
 for(const preset of presets){await click('[data-preset="'+preset+'"]');await contextValue('compact_preset',preset);}
 await write(ctx,720);
 await view(s=>{document.querySelector(s).dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));},ctx);
 const {COMPACT_MIN}=await import('../../Client/Desktop/ui/model-context.mjs');
 await contextValue('compact_at_tokens',COMPACT_MIN);
 await view(s=>{document.querySelector(s).dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));},ctx);
 const expected=COMPACT_MIN+1000;await contextValue('compact_at_tokens',expected);
 await click('[data-save="links-status"]');await wait(()=>document.querySelector('[data-save="links-status"]').dataset.saved==='true');
 const ready=new Promise(resolve=>pane.once('did-finish-load',resolve));pane.reload();await ready;
 await wait(()=>document.getElementById('status-anchor')?.dataset.ready==='true');
 await click('#connection-tab');await wait(n=>document.querySelector('.context-slider .range-number')?.value===String(n/1000),expected);
 const loaded=await pool(),rehydrated=loaded.models.find(m=>m.id===model.id);
 assert.equal(rehydrated.compact_preset,'custom');assert.equal(rehydrated.compact_at_tokens,expected);assert.equal(rehydrated.parameters.find(f=>f.key==='reasoning_budget').value,'');
 const shot=form+'-model-parameters.png',image=await pane.capturePage(undefined,{stayAwake:true});
 assert(!image.isEmpty());fs.writeFileSync(path.join(folder,shot),image.toPNG());
 record('numeric budget, reset, context presets/keyboard and reload',{model:model.model,presets,compact:rehydrated.compact_at_tokens,budget:rehydrated.parameters.find(f=>f.key==='reasoning_budget').value,shot});
};
