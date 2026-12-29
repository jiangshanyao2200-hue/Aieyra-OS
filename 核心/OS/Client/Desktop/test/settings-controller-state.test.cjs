'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

test('personal settings leave memory preferences to Core',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../ui/index.html'),'utf8');
 const controller=fs.readFileSync(path.join(__dirname,'../../../Program/settings/settings-controller.mjs'),'utf8');
 assert.doesNotMatch(ui,/memory-(enabled|budget|preferences)|永久记忆|表层记忆/);
 assert.doesNotMatch(controller,/setupMemoryPreferences|onboarding_preferences|memory[.](visibility|close)/);
});

test('background sources stay below the preview and outside the profile heading',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../ui/index.html'),'utf8');
 const area=html.slice(html.indexOf('class="background-area"'),html.indexOf('class="background-controls"'));
 const source=area.indexOf('class="background-source"'),image=area.indexOf('id="background-preview"');
 assert.ok(source>0&&image>source);
 for(const id of ['choose','custom','random','clear','random-time']){
  const marker='id="background-'+id+'"';
  assert.ok(area.indexOf(marker)>image,marker);
  assert.equal(html.split(marker).length,2);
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
