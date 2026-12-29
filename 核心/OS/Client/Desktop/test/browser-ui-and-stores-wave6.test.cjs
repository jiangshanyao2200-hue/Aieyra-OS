'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createBrowserPasswords}=require('../../../Program/official/browser/service/browser-passwords.cjs');
const {createBrowserPreferences}=require('../../../Program/official/browser/service/browser-preferences.cjs');
const {createLibrary}=require('../../../Program/official/browser/service/browser-library.cjs');
const {atomicWriteJson}=require('../host/json-storage.cjs');

const uiDir=path.join(__dirname,'../../../Program/official/browser/ui');
const toolbarSrc=fs.readFileSync(path.join(uiDir,'browser-toolbar.js'),'utf8');
const navSrc=fs.readFileSync(path.join(uiDir,'browser-navigation.js'),'utf8');
const panelsSrc=fs.readFileSync(path.join(uiDir,'browser-panels.js'),'utf8');
const shellSrc=fs.readFileSync(path.join(uiDir,'browser-shell.js'),'utf8');

function shellHarness(){
 const nodes=new Map(),listeners=new Map(),docListeners=new Map(),winListeners=new Map();
 const layouts=[],commands=[],animations=[];
 let timerSeq=0;
 const timers=new Map();
 let onStateCb=null,docHidden=false;

 function makeClassList(){
  const set=new Set();
  return {
   add(...xs){for(const x of xs)set.add(x);},
   remove(...xs){for(const x of xs)set.delete(x);},
   contains:x=>set.has(x),
   toggle(x,force){if(force===undefined){if(set.has(x))set.delete(x);else set.add(x);}else if(force)set.add(x);else set.delete(x);return set.has(x);}
  };
 }

 function makeNode(tag='div',id=''){
  const attrs=new Map(),ownListeners=new Map(),styles=new Map();
  const n={
   tag,id,hidden:false,inert:false,disabled:false,open:false,value:'',textContent:'',title:'',
   dataset:{},children:[],tabIndex:0,clientWidth:800,offsetWidth:120,offsetHeight:44,scrollTop:0,
   classList:makeClassList(),
   style:{
    setProperty(k,v){styles.set(k,String(v));},
    getPropertyValue(k){return styles.get(k)||'';},
    removeProperty(k){styles.delete(k);}
   },
   addEventListener(type,fn){if(!ownListeners.has(type))ownListeners.set(type,[]);ownListeners.get(type).push(fn);},
   removeEventListener(type,fn){const arr=ownListeners.get(type);if(arr)ownListeners.set(type,arr.filter(x=>x!==fn));},
   setAttribute(k,v){attrs.set(k,String(v));},
   getAttribute(k){return attrs.has(k)?attrs.get(k):null;},
   removeAttribute(k){attrs.delete(k);},
   hasAttribute(k){return attrs.has(k);},
   toggleAttribute(k,force){const on=force===undefined?!attrs.has(k):!!force;if(on)attrs.set(k,'');else attrs.delete(k);return on;},
   append(...xs){for(const x of xs){x.parentElement=this;this.children.push(x);}},
   prepend(x){x.parentElement=this;this.children.unshift(x);},
   replaceChildren(...xs){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...xs);},
   remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
   contains(target){return target===this||this.children.some(c=>c.contains?.(target));},
   querySelector(sel){
    if(sel==='.tab-icon')return this.children.find(c=>c.classList?.contains('tab-icon'))||null;
    if(sel==='.tab-label')return this.children.find(c=>c.classList?.contains('tab-label'))||null;
    return this.children[0]||null;
   },
   querySelectorAll(){return [];},
   closest(){return null;},
   focus(){},select(){},showModal(){this.open=true;},close(){this.open=false;},
   getBoundingClientRect(){return {top:0,left:0,right:200,bottom:this.id==='chrome'?44:0,width:200,height:this.id==='chrome'?44:0};},
   getClientRects(){return [{width:100,height:30}];},
   getAnimations(){return [];},
   animate(keyframes,opts){
    const anim={
     node:this,keyframes,opts,cancelled:false,finished:false,onfinish:null,
     cancel(){this.cancelled=true;}
    };
    animations.push(anim);
    return anim;
   }
  };
  return n;
 }

 const get=id=>{
  if(!nodes.has(id))nodes.set(id,makeNode('div',id));
  return nodes.get(id);
 };
 // Pre-populate key structural elements expected by browser-shell.js.
 for(const id of [
  'chrome','downloads','browser-tabs-bar','tabs','tab-stack','tab-stack-count','new-tab',
  'address-track','navigate','address-toggle','address','address-go','find-bar','find-query',
  'find-count','find-previous','find-next','find-close','browser-panel','panel-content',
  'panel-title','panel-back','panel-close','menu-shade','browser-menu','bookmarks-button',
  'back','forward','reload','bookmark','notice','page-placeholder','retry-page',
  'panel-backdrop','dialog','dialog-title','dialog-message','dialog-input','dialog-cancel','dialog-accept'
 ])get(id);
 get('browser-panel').hidden=true;
 get('menu-shade').hidden=true;
 get('address-track').hidden=true;
 get('find-bar').hidden=true;
 get('downloads').hidden=true;
 get('tabs').parentElement=get('browser-tabs-bar');
 const navBar=makeNode('nav','browser-navigation');
 const track=makeNode('div','browser-bar-track');

 const body=makeNode('body','body');
 const docEl=makeNode('html','html');
 const doc={
  documentElement:docEl,
  body,
  activeElement:null,
  get hidden(){return docHidden;},
  set hidden(v){docHidden=!!v;},
  hasFocus:()=>!docHidden,
  getElementById:get,
  createElement:tag=>makeNode(tag),
  createElementNS:(_ns,tag)=>makeNode(tag),
  querySelector(sel){
   if(sel==='.browser-navigation')return navBar;
   if(sel==='.browser-bar-track')return track;
   return null;
  },
  addEventListener(type,fn){if(!docListeners.has(type))docListeners.set(type,[]);docListeners.get(type).push(fn);},
  removeEventListener(type,fn){const a=docListeners.get(type);if(a)docListeners.set(type,a.filter(x=>x!==fn));}
 };

 const win={
  location:{search:'?embedded=1'},
  innerWidth:1280,
  addEventListener(type,fn){if(!winListeners.has(type))winListeners.set(type,[]);winListeners.get(type).push(fn);},
  removeEventListener(type,fn){const a=winListeners.get(type);if(a)winListeners.set(type,a.filter(x=>x!==fn));},
  aieyraBrowser:{
   command:a=>commands.push(a),
   layout:v=>layouts.push(structuredClone(v)),
   onState:cb=>{onStateCb=cb;},
   onShortcut(){},
   onAccess(){},
   onBackdrop(){},
   onReferenceNotice(){},
   backdropPainted(){}
  },
  aieyraBrowserTitlebar:{listen(){},focusIcon(){}},
  aieyraBrowserActivity:{listen(){}}
 };

 const ctx={
  window:win,
  document:doc,
  navigator:{clipboard:{async writeText(){}}},
  location:win.location,
  innerWidth:1280,
  URL,URLSearchParams,
  matchMedia:()=>({matches:false}),
  getComputedStyle:()=>({opacity:'1',transform:'none',columnGap:'0px'}),
  ResizeObserver:class{observe(){}disconnect(){}},
  requestAnimationFrame:()=>1,
  cancelAnimationFrame(){},
  setTimeout(fn,ms){const id=++timerSeq;timers.set(id,{fn,ms});return id;},
  clearTimeout(id){timers.delete(id);}
 };
 ctx.globalThis=ctx;
 vm.createContext(ctx);
 vm.runInContext(toolbarSrc,ctx);
 win.aieyraBrowserToolbar=ctx.aieyraBrowserToolbar;
 vm.runInContext(navSrc,ctx);
 vm.runInContext(panelsSrc,ctx);
 vm.runInContext(shellSrc,ctx);

 return {
  get,layouts,commands,animations,timers,
  setDocHidden(v){docHidden=!!v;for(const fn of docListeners.get('visibilitychange')||[])fn();},
  pushState(s){onStateCb(s);},
  runTimers(maxMs=1000){
   const due=[...timers.entries()].filter(([,t])=>t.ms<=maxMs);
   for(const [id,t] of due){if(!timers.has(id))continue;timers.delete(id);t.fn();}
  }
 };
}

const baseState=(over={})=>({
 control:'human',language:'zh-CN',visible:true,embedded:true,mergedTitlebar:true,
 url:'https://example.test/',title:'Example',canGoBack:false,canGoForward:false,
 loading:false,loadError:false,error:'',bookmarks:[],downloads:[],profiles:[],profile:'default',
 tabs:[{tab_id:'t1',group_id:'g1',active:true,title:'Example',url:'https://example.test/'}],
 ...over
});

test('browser-shell present() settles immediately when browser hides while panel is open instead of freezing panelOverlay',()=>{
 const h=shellHarness();
 h.pushState(baseState({visible:true}));
 // Open browser menu panel -> overlay becomes true.
 h.get('browser-menu').onclick();
 assert.equal(h.layouts.at(-1).overlay,true,'opening panel must raise overlay');
 assert.equal(h.get('browser-panel').hidden,false);

 // Browser hides (user switches away / minimizes) while panel is open.
 // Chromium stops firing WAAPI onfinish for hidden surfaces.
 h.pushState(baseState({visible:false}));
 assert.equal(h.get('browser-panel').hidden,true,'panel must hide synchronously when surface is hidden');
 assert.equal(h.layouts.at(-1).overlay,false,'panelOverlay must release instead of freezing true forever');

 // Returning to visible browser must keep overlay false.
 h.pushState(baseState({visible:true}));
 assert.equal(h.layouts.at(-1).overlay,false);
});

test('browser-shell present() has bounded timeout fallback when visible WAAPI onfinish is dropped, and cancels stale timers on reversal',()=>{
 const h=shellHarness();
 h.pushState(baseState({visible:true}));
 // Open address bar -> overlay true.
 h.get('address-toggle').onclick();
 assert.equal(h.get('address-track').hidden,false);
 assert.equal(h.layouts.at(-1).overlay,true);

 // Close address bar while visible, and never fire WAAPI onfinish (simulating Chromium dropped finish).
 h.get('address-toggle').onclick();
 assert.equal(h.get('address-track').hidden,false,'mid-close animation before fallback');
 // Bounded fallback timer must settle the close and release overlay.
 h.runTimers(500);
 assert.equal(h.get('address-track').hidden,true,'fallback timer must finish close when WAAPI onfinish is dropped');
 assert.equal(h.layouts.at(-1).overlay,false,'overlay must release via fallback timer');

 // Counterexample (reversal): start closing panel, immediately reopen before fallback fires,
 // then advance timers -> stale close timer must NOT hide the reopened panel!
 h.get('browser-menu').onclick();
 assert.equal(h.get('browser-panel').hidden,false);
 h.get('panel-close').onclick(); // starts close animation + fallback timer
 h.get('browser-menu').onclick(); // immediate reversal back to open!
 h.runTimers(500);
 assert.equal(h.get('browser-panel').hidden,false,'reversal must cancel old close timer so reopened panel stays visible');
 assert.equal(h.layouts.at(-1).overlay,true,'reopened panel must keep overlay true');

 // Counterexample (mid-animation document hide): start closing panel while visible,
 // then document becomes hidden before onfinish or fallback -> settles immediately.
 h.get('panel-close').onclick();
 assert.equal(h.get('browser-panel').hidden,false,'still animating close before document hides');
 h.setDocHidden(true);
 assert.equal(h.get('browser-panel').hidden,true,'visibilitychange(hidden) must settle in-flight close transition');
 assert.equal(h.layouts.at(-1).overlay,false,'overlay must release when document becomes hidden mid-animation');
});

test('browser-passwords retries transient Windows EBUSY read locks while preserving fail-closed behavior on corrupt store',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-bpass-w6-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const safeStorage={
  isEncryptionAvailable:()=>true,
  encryptString:v=>Buffer.from(Buffer.from(v).toString('base64')),
  decryptString:v=>Buffer.from(v.toString(),'base64').toString()
 };
 const writer=createBrowserPasswords(dir,safeStorage,atomicWriteJson);
 assert.equal(writer.save('default','https://example.test/login',{username:'alice',password:'pw123'}),true);
 const target=path.join(dir,'passwords','default.json');

 // Fresh reader hits 2 transient EBUSY errors before succeeding.
 const reader=createBrowserPasswords(dir,safeStorage,atomicWriteJson);
 const origOpen=fs.openSync;
 let attempts=0;
 fs.openSync=function(p,...rest){
  if(p===target&&++attempts<3)throw Object.assign(Error('busy'),{code:'EBUSY'});
  return origOpen.call(this,p,...rest);
 };
 t.after(()=>{fs.openSync=origOpen;});

 const st=reader.status('default','https://example.test/login');
 assert.equal(attempts,3);
 assert.equal(st.available,true,'transient EBUSY must recover instead of marking password storage unavailable');
 assert.equal(st.saved,true);
 assert.deepEqual(reader.get('default','https://example.test/login'),{username:'alice',password:'pw123'});

 // Counterexample: corrupt store remains fail-closed without overwriting.
 fs.openSync=origOpen;
 fs.writeFileSync(target,'{corrupt');
 const badReader=createBrowserPasswords(dir,safeStorage,atomicWriteJson);
 assert.equal(badReader.status('default','https://example.test/login').available,false);
 assert.equal(fs.readFileSync(target,'utf8'),'{corrupt');
});

test('browser-passwords blocks mixed-case aieyra-account aliases and keeps one canonical cache per profile',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-bpass-alias-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const safeStorage={
  isEncryptionAvailable:()=>true,
  encryptString:v=>Buffer.from(Buffer.from(v).toString('base64')),
  decryptString:v=>Buffer.from(v.toString(),'base64').toString()
 };
 const store=createBrowserPasswords(dir,safeStorage,atomicWriteJson);
 const url='https://example.test/login';
 for(const alias of ['aieyra-account','Aieyra-Account','AIEYRA-ACCOUNT']){
  assert.deepEqual(store.status(alias,url),{available:false});
  assert.throws(()=>store.setSaving(alias,true),/unavailable/i);
  assert.equal(store.save(alias,url,{username:'u',password:'p'}),false);
  assert.equal(store.get(alias,url),null);
  assert.throws(()=>store.clear(alias,url),/unavailable/i);
 }
 assert.equal(fs.existsSync(path.join(dir,'passwords','aieyra-account.json')),false);

 assert.equal(store.save('Work',url,{username:'alice',password:'pw1'}),true);
 assert.deepEqual(store.get('work',url),{username:'alice',password:'pw1'});
 store.clear('Work',url);
 assert.equal(store.get('work',url),null,'clearing via uppercase alias must immediately clear lowercase cache');
 store.setSaving('Work',false);
 assert.equal(store.status('work',url).save,false);
 assert.equal(store.save('work',url,{username:'alice',password:'pw2'}),false);
 assert.equal(store.get('Work',url),null);
});

test('browser-preferences retries transient Windows EBUSY at startup instead of permanently disabling preference edits',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-bpref-w6-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const first=createBrowserPreferences(dir,{atomicWriteJson});
 first.update({search_engine:'google',homepage:'https://example.test/'});
 const target=path.join(dir,'preferences.json');

 const origOpen=fs.openSync;
 let attempts=0;
 fs.openSync=function(p,...rest){
  if(p===target&&++attempts<3)throw Object.assign(Error('busy'),{code:'EBUSY'});
  return origOpen.call(this,p,...rest);
 };
 t.after(()=>{fs.openSync=origOpen;});

 const reloaded=createBrowserPreferences(dir,{atomicWriteJson});
 assert.equal(attempts,3);
 assert.equal(reloaded.read().error,undefined,'transient EBUSY at startup must not poison preferences with permanent error');
 assert.equal(reloaded.read().search_engine,'google');
 assert.equal(reloaded.read().homepage,'https://example.test/');
 reloaded.update({search_engine:'bing'});
 assert.equal(reloaded.read().search_engine,'bing');

 // Counterexample: corrupt JSON still preserves original file and reports error.
 fs.openSync=origOpen;
 fs.writeFileSync(target,'{bad-json');
 const corrupt=createBrowserPreferences(dir,{atomicWriteJson});
 assert.ok(corrupt.read().error);
 assert.equal(fs.readFileSync(target,'utf8'),'{bad-json');
});

test('browser-library retries transient Windows EBUSY reads while failing closed on corrupt store',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-blib-w6-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const profile='navi-'+'a'.repeat(24),origin='https://example.test';
 const lib=createLibrary(dir,atomicWriteJson);
 const site=lib.forSite(profile,origin);
 const decl=require('../../../AIDEBUG/settings-controls/navi-page.cjs').program(origin);
 const {compile}=require('../../../Program/official/browser/service/browser-plugins.cjs');
 const compiled=compile(decl,origin);
 site.save(decl,compiled.digest);

 const storeFile=fs.readdirSync(dir).find(n=>n.startsWith('navi-plugins-'));
 const fullPath=path.join(dir,storeFile);
 const origOpen=fs.openSync;
 let attempts=0;
 fs.openSync=function(p,...rest){
  if(p===fullPath&&++attempts<3)throw Object.assign(Error('busy'),{code:'EBUSY'});
  return origOpen.call(this,p,...rest);
 };
 t.after(()=>{fs.openSync=origOpen;});

 const items=site.list();
 assert.equal(attempts,3);
 assert.equal(items.length,1);
 assert.equal(items[0].digest,compiled.digest);

 // Counterexample: corrupt file still fails closed and stays untouched.
 fs.openSync=origOpen;
 fs.writeFileSync(fullPath,'{broken');
 assert.throws(()=>site.list(),/navi_library: unreadable/);
 assert.equal(fs.readFileSync(fullPath,'utf8'),'{broken');
});
