'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

function makeMemoryFixture(onboardImpl){
 const toggle={disabled:false,textContent:'',attrs:new Map(),setAttribute(k,v){this.attrs.set(k,String(v));},onclick:null};
 const budget={
  disabled:false,value:'600',options:[{value:'600'},{value:'1200'}],
  querySelector(){return null;},
  append(o){this.options.push(o);},
  onchange:null,
 };
 const status={textContent:''};
 const doc={
  getElementById(id){return {'memory-enabled':toggle,'memory-budget':budget,'memory-state':status}[id];},
  createElement(){return {dataset:{},value:'',textContent:'',remove(){}};},
 };
 return {doc,toggle,budget,status,api:{onboard:onboardImpl}};
}

test('memory-preferences resyncs when visibility toggles back during an in-flight save',async()=>{
 const {setupMemoryPreferences}=await import('../../../Program/settings/memory-preferences.mjs');
 const calls=[];
 let resolveSave;
 const f=makeMemoryFixture(req=>{
  calls.push(req);
  if(calls.length===1)return Promise.resolve({ok:true,version:'v1',settings:{memory_enabled:true,memory_surface_tokens:600}});
  if(req.patch)return new Promise(r=>{resolveSave=r;});
  return Promise.resolve({ok:true,version:'v3',settings:{memory_enabled:true,memory_surface_tokens:1200}});
 });
 const ctrl=setupMemoryPreferences(f.api,f.doc);
 ctrl.visibility(true);
 await new Promise(r=>setImmediate(r));
 assert.equal(calls.length,1);

 const savePromise=f.toggle.onclick();
 f.ctrlHide=ctrl.visibility(false);
 ctrl.visibility(true);
 resolveSave({ok:true,version:'v2',settings:{memory_enabled:false,memory_surface_tokens:600}});
 await savePromise;
 await new Promise(r=>setImmediate(r));

 assert.equal(calls.length,3,'returning to visible while saving must queue a resync after save completes');
 assert.equal(f.budget.value,'1200');
 assert.equal(f.toggle.textContent,'已开启');
 ctrl.close();
});

test('memory-preferences failed patch recovery keeps epoch isolation and reverts controls when hidden',async()=>{
 const {setupMemoryPreferences}=await import('../../../Program/settings/memory-preferences.mjs');

 // Case 1: Stale recovery reload does NOT overwrite a newer successful visibility reload status.
 {
  let step=0,resolveRecovery;
  const f=makeMemoryFixture(()=>{
   step++;
   if(step===1)return Promise.resolve({ok:true,version:'v1',settings:{memory_enabled:true,memory_surface_tokens:600}});
   if(step===2)return Promise.resolve({ok:false,code:'version_conflict'});
   if(step===3)return new Promise(r=>{resolveRecovery=r;});
   return Promise.resolve({ok:true,version:'v3',settings:{memory_enabled:true,memory_surface_tokens:1200}});
  });
  const ctrl=setupMemoryPreferences(f.api,f.doc);
  ctrl.visibility(true);
  await new Promise(r=>setImmediate(r));
  const failSave=f.toggle.onclick();
  await new Promise(r=>setImmediate(r));
  ctrl.visibility(false);
  ctrl.visibility(true);
  await new Promise(r=>setImmediate(r));
  assert.equal(f.budget.value,'1200');
  const freshStatus=f.status.textContent;
  resolveRecovery({ok:true,version:'v2',settings:{memory_enabled:true,memory_surface_tokens:600}});
  await failSave;
  assert.equal(f.status.textContent,freshStatus,'stale recovery reload must not clobber newer epoch status');
  assert.equal(f.budget.value,'1200');
  ctrl.close();
 }

 // Case 2 (counterexample): Uninterrupted failed patch reloads latest values and reports conflict message.
 {
  let step=0;
  const f=makeMemoryFixture(()=>{
   step++;
   if(step===1)return Promise.resolve({ok:true,version:'v1',settings:{memory_enabled:true,memory_surface_tokens:600}});
   if(step===2)return Promise.resolve({ok:false,code:'version_conflict'});
   return Promise.resolve({ok:true,version:'v2',settings:{memory_enabled:true,memory_surface_tokens:1200}});
  });
  const ctrl=setupMemoryPreferences(f.api,f.doc);
  ctrl.visibility(true);
  await new Promise(r=>setImmediate(r));
  f.budget.value='1200';
  await f.budget.onchange();
  assert.equal(f.budget.value,'1200');
  assert.equal(f.status.textContent,'设置已变化，请核对当前值后重试。');
  ctrl.close();
 }

 // Case 3: Tab hides before failed patch settles -> reverts select to snapshot instead of staying stuck on failed value.
 {
  let resolvePatch;
  let calls=0;
  const f=makeMemoryFixture(req=>{
   calls++;
   if(calls===1)return Promise.resolve({ok:true,version:'v1',settings:{memory_enabled:true,memory_surface_tokens:600}});
   if(req.patch)return new Promise(r=>{resolvePatch=r;});
   return Promise.resolve({ok:true,version:'v2',settings:{memory_enabled:true,memory_surface_tokens:600}});
  });
  const ctrl=setupMemoryPreferences(f.api,f.doc);
  ctrl.visibility(true);
  await new Promise(r=>setImmediate(r));
  f.budget.value='1200';
  const patchPromise=f.budget.onchange();
  ctrl.visibility(false);
  resolvePatch({ok:false,code:'version_conflict'});
  await patchPromise;
  assert.equal(f.budget.value,'600','failed patch while hidden reverts budget control to last confirmed snapshot');
  ctrl.close();
 }
});

test('look.matchesAppearanceBase handles malformed or failed conflict reads without throwing',async()=>{
 const {matchesAppearanceBase}=await import('../../../Program/settings/look.mjs');
 const assistant={
  font_latin:'Inter',font_cjk:'Noto',color:'#fff',weight:400,letter_spacing:0,paragraph_spacing:8,
  stroke_width:0,shadow_blur:0,stroke_color:'#000',shadow_color:'#000',
 };
 const settings={
  spread_animation:'clear',work_animation:'pulse',name_animation:'none',inner_animation:'quiet',
  first_line_indent:false,thinking_animation:'mist',status_animation:'fade',
  regions:{identity:{color:'#fff'},assistant,status:{color:'#aaa'}},
 };
 const read={version:'v1',settings};
 const baseline={
  motion:{spread_animation:'clear',work_animation:'pulse',name_animation:'none',inner_animation:'quiet'},
  text:{stroke_color:'#000',shadow_color:'#000',...assistant},
  indent:false,status:{color:'#aaa'},thinkingAnimation:'mist',statusAnimation:'fade',
 };

 assert.equal(matchesAppearanceBase(null,read,baseline),false);
 assert.equal(matchesAppearanceBase({ok:false,settings},read,baseline),false);
 assert.equal(matchesAppearanceBase({ok:true,settings:{}},read,baseline),false);
 assert.equal(matchesAppearanceBase({ok:true,settings:{regions:{}}},read,baseline),false);
 assert.equal(matchesAppearanceBase({ok:true,version:'v2',settings},read,baseline),true,'matching appearance base permits retry');
 const changed=structuredClone(settings);
 changed.regions.identity.color='#123456';
 assert.equal(matchesAppearanceBase({ok:true,version:'v2',settings:changed},read,baseline),false,'concurrent identity color edit remains a conflict');
});

test('setupProfileSettings and setupSettingsController clean up document listeners and handlers on close',async()=>{
 const {setupProfileSettings}=await import('../../../Program/settings/settings-controller.mjs');
 const inputListeners=new Map();
 const mkInput=id=>({
  id,value:'',disabled:false,
  addEventListener(t,fn){inputListeners.set(id+':'+t,(inputListeners.get(id+':'+t)||0)+1);},
  removeEventListener(t,fn){inputListeners.set(id+':'+t,(inputListeners.get(id+':'+t)||0)-1);},
 });
 const els={
  'display-name':mkInput('display-name'),
  'eyra-display-name':mkInput('eyra-display-name'),
  'save-profile':{disabled:false,onclick:null},
  'profile-status':{textContent:''},
 };
 const doc={body:{style:{setProperty(){},removeProperty(){}}},getElementById:id=>els[id]};
 const personal=setupProfileSettings({},{doc,media:{load(){}},mediaValue:()=>({})});
 assert.equal(inputListeners.get('display-name:input'),1);
 assert.equal(inputListeners.get('eyra-display-name:input'),1);
 assert.equal(typeof els['save-profile'].onclick,'function');
 personal.close();
 assert.equal(inputListeners.get('display-name:input'),0);
 assert.equal(inputListeners.get('eyra-display-name:input'),0);
 assert.equal(els['save-profile'].onclick,null);

 // Verify setupSettingsController stores and removes its capture listeners and closes sub-controllers.
 const src=fs.readFileSync(path.join(__dirname,'../../../Program/settings/settings-controller.mjs'),'utf8');
 assert.match(src,/doc\.removeEventListener\('keydown',onKeyDown,true\)/);
 assert.match(src,/doc\.removeEventListener\('pointerdown',onPointerDown,true\)/);
 assert.match(src,/personal\.close\?\.\(\);connection\.close\?\.\(\);requests\.close\?\.\(\);/);
});
