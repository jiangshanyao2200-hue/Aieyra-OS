'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('program fold resets on relaunch while home and position persist',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {createChatLayerPreferences}=require('../host/chat-layer-preferences.cjs');
 const file=path.join(dir,'prefs.json'),key='program:settings:one',position={x:0.3,y:0.8};
 const first=createChatLayerPreferences(file);
 first.call({key:'home:one',open:true});
 assert.equal(first.call({key,position,open:true}).open,true);
 const next=createChatLayerPreferences(file);
 assert.deepEqual(next.call({key}),{ok:true,position,open:false});
 assert.equal(next.call({key:'home:one'}).open,true);
 assert.equal(next.call({key:'home:two'}).open,null);
});
