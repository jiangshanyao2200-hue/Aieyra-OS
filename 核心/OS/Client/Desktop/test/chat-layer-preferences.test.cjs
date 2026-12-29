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

test('program sidebar widths survive reopening independently of folded positions and projects',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sidebar-width-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {createChatLayerPreferences}=require('../host/chat-layer-preferences.cjs');
 const file=path.join(dir,'prefs.json'),key='program:iris:sidebar';
 const first=createChatLayerPreferences(file),position={x:.23,y:.49};
 first.call({key,sidebarWidth:468});
 first.call({key,position});
 first.call({key:'program:iris:iris',position:{x:.4,y:.55}});
 const second=createChatLayerPreferences(file);
 assert.deepEqual(second.call({key}),{ok:true,open:false,position,sidebarWidth:468});
 assert.equal(second.call({key:'program:iris:iris'}).sidebarWidth,undefined);
 for(const sidebarWidth of [-1,0,33.7,Infinity,NaN,'400',{},65536])
  assert.throws(()=>second.call({key,sidebarWidth}));
 assert.throws(()=>second.call({key:'home:one',sidebarWidth:555}));
 assert.equal(second.call({key}).sidebarWidth,468);
 second.call({key,sidebarWidth:null});
 assert.deepEqual(first.call({key}),{ok:true,open:false,position});
});

test('per-agent chat material persists zeroes, independently restores defaults and imports legacy values once',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agent-material-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {createChatLayerPreferences}=require('../host/chat-layer-preferences.cjs');
 const {chatMaterial}=await import('../ui/chat-material.mjs');
 const file=path.join(dir,'prefs.json');
 const a=createChatLayerPreferences(file),b=createChatLayerPreferences(file);
 const key='material:program:center',legacy={blur:9,veil:.18};
 assert.deepEqual(a.call({key,legacy}).values,legacy);
 a.call({key:'home:desktop',open:true,position:{x:.1,y:.8}});
 a.call({key,channel:'veil',value:0});
 b.call({key,channel:'blur',value:0});
 assert.deepEqual(createChatLayerPreferences(file).call({key,legacy}).values,{blur:0,veil:0});
 for(const other of ['material:home','material:program:workspace','material:program:browser','material:contact:abc']){
  assert.deepEqual(a.call({key:other}).values,{});
  b.call({key:other,channel:'veil',value:.4});
 }
 assert.deepEqual(a.call({key:'home:desktop'}),{ok:true,open:true,position:{x:.1,y:.8}});
 assert.deepEqual(a.call({key:'material:home'}).values,{veil:.4});
 assert.deepEqual(a.call({key:'material:contact:other'}).values,{});
 const profile={chatOpacity:.53,chatBlur:11,backgroundOpacity:.1,backgroundBlur:25};
 a.call({key,channel:'veil',value:null});
 assert.deepEqual(chatMaterial(profile,b.call({key,legacy}).values),{veil:.53,blur:0});
 b.call({key,channel:'blur',value:null});
 assert.deepEqual(a.call({key,legacy}).values,{});
 assert.deepEqual(chatMaterial(profile,a.call({key}).values),{veil:.53,blur:11});
});

test('a chat material write cannot change a window state, another field or an unsupported channel',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agent-material-bounds-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {createChatLayerPreferences}=require('../host/chat-layer-preferences.cjs');
 const file=path.join(dir,'prefs.json'),store=createChatLayerPreferences(file),key='material:home';
 for(const args of [{open:true},{position:{x:.1,y:.1}},{sidebarWidth:200},{value:5},{channel:'veil'},
   {key:'material:contact:../a'},{key:'material:program:'},{channel:'blur',value:32.1},
   {channel:'backgroundOpacity',value:1},{channel:'veil',value:-1},{channel:'blur',value:'8'},
   {channel:'veil',value:Infinity},{channel:'veil',value:1.01},{channel:'blur',value:NaN}]){
  assert.throws(()=>store.call({key,...args}));
 }
 assert(!fs.existsSync(file));
});
