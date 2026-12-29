import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createProfileStore} from '../host/profile.cjs';
import {applySidebarChatLayout,normalizeChatLayout,normalizeSidebarChatLayout,SIDEBAR_CHAT_LAYOUT} from '../ui/chat-layout.mjs';
import assert from 'node:assert/strict';
import {normalizeModelQuery} from '../ui/model-filter.mjs';
import {sessionModelChoices} from '../ui/model-ui.mjs';
import {sidebarLayout} from '../../../../../中枢/UI/agent-sidebar.mjs';

test('workspace and session choices use the same enabled profile IDs and labels',()=>{
 const models=[{id:'chat-1',name:'deepseek-v4-pro'},{id:'chat-1',name:'duplicate'},{id:'chat-2',model:'m2'},{id:'image',kind:'image'},{id:'disabled'}];
 const pool=[{id:'disabled',enabled:false}];
 const list=sessionModelChoices(models,{pool,inheritLabel:'使用角色默认模型',active:'chat-2'});
 assert.deepEqual(list.map(m=>[m.model.id,m.label,m.selected]),[['','使用角色默认模型',false],['chat-1','DeepSeek V4 Pro',false],['chat-2','m2',true]]);
 assert.equal(sessionModelChoices(models,{pool,inheritLabel:'默认'})[0].selected,true);
 assert.equal(sessionModelChoices(models,{pool,active:'gone'}).some(m=>m.selected),false);
});
test('the sidebar and the remaining canvas always share a seam at fractional zoom',()=>{
 for(let i=0;i<=4000;i++){
  const {pane,work}=sidebarLayout(i+.45);
  assert.equal(pane+work,i);
  assert.ok(work>=0&&pane>=0);
  if(i>=960)assert.equal(pane,Math.round(i/3));
  if(i>=560)assert.ok(pane>=320&&work>=240);
 }
});

test('sidebar typography has its own defaults and writes the shared chat and author variables locally',()=>{
 const ordinary=normalizeChatLayout({eyraAvatar:178,userAvatar:165,textSize:39});
 const local=normalizeSidebarChatLayout({eyraAvatar:1,userAvatar:390,maxWidth:1900});
 assert.deepEqual([local.eyraAvatar,local.userAvatar,local.textSize],[24,64,14]);
 assert.equal(local.maxWidth,undefined);
 assert.equal(ordinary.eyraAvatar,178);
 const vars=new Map(),style={setProperty:(k,v)=>vars.set(k,v)};
 const result=applySidebarChatLayout(style,{textSize:16.75,userAvatar:33,eyraAvatar:35,lineHeight:1.7},320);
 assert.equal(result.left+result.right,0);
 for(const f of SIDEBAR_CHAT_LAYOUT)assert.ok(vars.has(f.css),f.key);
 for(const key of ['--os-assistant-size','--os-user-size','--chat-text'])assert.equal(vars.get(key),'16.75px');
 assert.equal(vars.get('--os-assistant-line'),'1.7');
 assert.equal(vars.get('--eyra-avatar'),'50px');assert.equal(vars.get('--user-avatar'),'33px');
 assert(!vars.has('--chat-veil')&&!vars.has('--chat-blur'));
});
test('old profiles, partial sidebar edits and normal chat settings round-trip independently',t=>{
 const root=mkdtempSync(join(tmpdir(),'agent-sidebar-profile-'));
 t.after(()=>rmSync(root,{force:true,recursive:true}));
 const store=createProfileStore(join(root,'config.json'));
 const current=store.read();
 assert.deepEqual(current.sidebarChatLayout,{});
 const initial=store.update({chatLayout:{textSize:21,eyraAvatar:150},chatOpacity:0},current.version);
 const first=store.update({sidebarChatLayout:{eyraAvatar:28,textSize:14.5}},initial.version);
 const second=store.update({sidebarChatLayout:{userAvatar:31}},first.version);
 assert.deepEqual(second.chatLayout,initial.chatLayout);
 assert.equal(second.chatOpacity,0);
 const fresh=createProfileStore(join(root,'config.json')).read();
 assert.deepEqual(fresh.sidebarChatLayout,{eyraAvatar:28,textSize:14.5,userAvatar:31});
 assert.throws(()=>store.validatePatch({sidebarChatLayout:{textSize:43}}));
 assert.throws(()=>store.validatePatch({sidebarChatLayout:{maxWidth:600}}));
 assert.throws(()=>store.validatePatch({chatLayout:{eyraAvatar:28}}));
 assert.throws(()=>store.update({sidebarChatLayout:{gap:10}},first.version));
 assert.deepEqual(store.read(),fresh);
});

test('manual width keeps the seam, leaves usable canvas space, and restores the default on reset',()=>{
 assert.deepEqual(sidebarLayout(1180.8,512),{pane:512,work:668});
 assert.deepEqual(sidebarLayout(1180.8,null),{pane:393,work:787});
 assert.deepEqual(sidebarLayout(1180.8,NaN),{pane:393,work:787});
 assert.deepEqual(sidebarLayout(800,824),{pane:560,work:240});
 assert.deepEqual(sidebarLayout(1420,824),{pane:824,work:596});
 for(const width of [0,240,268,506,568,968.4,1400,2400]){
  for(const saved of [0,270.6,555,1738,99999]){
   const {pane,work}=sidebarLayout(width,saved);
   assert.equal(pane+work,Math.floor(width));
   assert.ok(pane>=Math.min(268,width)&&work>=0);
   if(width>=508)assert.ok(work>=240);
  }
 }
});

test('model search ignores spacing and separators without dropping significant letters',()=>{
 assert.equal(normalizeModelQuery('DeepSeek V4 Flash'),normalizeModelQuery('deep-seek.v4_flash'));
 assert.notEqual(normalizeModelQuery('gpt-image-s'),normalizeModelQuery('gpt-image'));
});
