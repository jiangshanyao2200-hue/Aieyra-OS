'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {bindSettingsScroll}=require('../../../Program/settings/settings-canvas.mjs');

function fixture(){
 const view=Object.assign(new EventTarget(),{dataset:{}});
 const doc={getElementById(id){assert.equal(id,'view-content');return view;}};
 const close=bindSettingsScroll(doc);
 function native(type,options={}){
  return view.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),options));
 }
 return {view,close,native};
}

test('settings lets wheels, trackpads and selections reach the native scrollports without a focus click',()=>{
 const {native,view,close}=fixture();
 for(const props of [{deltaY:100},{deltaY:-100},{deltaX:11},{deltaY:22,shiftKey:true},{deltaY:1,deltaMode:1}])
  assert(native('wheel',props));
 for(const key of ['+','-','0','Escape','PageDown','End'])assert(native('keydown',{key}));
 for(const type of ['pointerdown','pointermove','pointerup','click','selectstart'])assert(native(type));
 assert.deepEqual(view.dataset,{localZoom:''});
 close();
});

test('settings never changes shell scale on pinch and releases its listener at teardown',()=>{
 const {native,view,close}=fixture();
 for(const mods of [{ctrlKey:true},{metaKey:true}])assert(!native('wheel',mods));
 close();assert.deepEqual(view.dataset,{});assert(native('wheel',{ctrlKey:true}));
});
