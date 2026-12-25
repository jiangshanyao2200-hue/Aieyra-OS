'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {programWallpaper,mergeWalls,checkPins}=require('../host/program-wallpaper.cjs');
const {programFor,resolveWallpaper,wallpaperCorner}=require('../../../../../中枢/UI/program-wallpaper.mjs');
test('zero overrides survive a second channel, a global change and removal of one channel',()=>{
 const p={backgroundBlur:5.25,backgroundOpacity:.13};
 p.programBackgrounds=mergeWalls({},{hub:{blur:0},link:{veil:.5}});
 p.programBackgrounds=mergeWalls(p.programBackgrounds,{hub:{veil:0}});
 p.backgroundOpacity=.23;
 assert.deepEqual(resolveWallpaper(p,'hub'),{blur:0,veil:0});
 assert.deepEqual(resolveWallpaper(p,'settings'),{blur:5.25,veil:.23});
 p.programBackgrounds=mergeWalls(p.programBackgrounds,{hub:{veil:null}});
 assert.deepEqual(resolveWallpaper(p,'hub'),{blur:0,veil:.23});
 assert.deepEqual(mergeWalls(p.programBackgrounds,{hub:null}),{link:{veil:.5}});
});
test('invalid keys and pins are rejected before saving',()=>{
 for(const v of [{unknown:{blur:2}},{hub:{veil:1.01}},{hub:{blur:NaN}},{link:{blur:40}},{link:{veil:false}},{home:{token:1}},JSON.parse('{"__proto__":{"veil":1}}')])assert.throws(()=>mergeWalls({},v));
 for(const v of [['avatar'],['name','backgroundBlur'],['backgroundOpacity','backgroundOpacity'],['api_key'],null])assert.throws(()=>checkPins(v));
 assert.deepEqual(checkPins(['chatLayout.eyraTextGap','chatBlur']),['chatLayout.eyraTextGap','chatBlur']);
});
test('preview is transient, commit re-reads live profile, cancel and equal edits never write',()=>{
 let n=0,p={programBackgrounds:{},version:'current',initialized:false},event;
 const store={read(){return p;},save(v,version,options){n++;assert.equal(version,'current');assert.equal(options.initialize,false);return p=v;}};
 const run=(action,value)=>programWallpaper(store,{program:'workspace',key:'blur',value,action},e=>event=e);
 run('preview',3.5);assert.equal(n,0);assert.equal(event.action,'preview');
 p.programBackgrounds.home={veil:0};p.name='existing';
 run('set',0);run('set',0);run('cancel');assert.equal(n,1);
 assert.deepEqual(p.programBackgrounds,{home:{veil:0},workspace:{blur:0}});
 assert.equal(p.name,'existing');assert.equal(p.initialized,false);
 assert(!Object.hasOwn(run('read'),'name'));run('set',null);assert.equal(n,2);
});
test('program routes separate the home, settings, workspaces, detached pages and browser',()=>{
 for(const [view,id] of [['home','home'],['hub-view','hub'],['link-module-view','link'],['workspace-module-view','workspace'],['operations-module-view','operations'],['settings-view','settings'],['browser-view','browser']])assert.equal(programFor({view}),id);
 assert.equal(programFor({module:'link'}),'link');
 assert.equal(programFor({module:'browser'}),'browser');
});
test('Sera validates pins and wallpaper overrides using the real versioned profile store',async t=>{
 const fs=require('node:fs'),os=require('node:os');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-checked-wall-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'config.json');
 const {createSera}=require('../src/sera.cjs');
 const call=createSera({file,redact:v=>v});
 const scope='profile',fields=['settingsCanvas','programBackgrounds'];
 const initial=await call({scope,action:'inspect',fields});
 assert(initial.ok,initial.error);
 const patch={settingsCanvas:['backgroundBlur','chatLayout.eyraTextGap'],programBackgrounds:{settings:{veil:0},link:{blur:5}}};
 const apply=(change,expected_version)=>call({action:'apply',scope,expected_version,patch:change});
 const r=await apply(patch,initial.version);
 assert(r.ok,r.error);
 const again=await call({scope,action:'verify',fields,expected_version:r.version});
 assert(again.version_matches);assert.deepEqual(again.settings,patch);
 assert(!(await apply({settingsCanvas:['api_key']},r.version)).ok);
 assert(!(await apply({settingsCanvas:[]},initial.version)).ok);
 const current=require('../host/profile.cjs').createProfileStore(file).read();
 assert(!current.initialized);assert.deepEqual(current.settingsCanvas,patch.settingsCanvas);
 assert.deepEqual(current.programBackgrounds,patch.programBackgrounds);
 const back=await call({scope,action:'restore',expected_version:r.version,recovery_id:r.recovery_id});
 assert(back.ok,back.error);
 const restored=await call({scope,action:'inspect',fields});
 assert.deepEqual(restored.settings,initial.settings);
});
test('the rail clears native hit pixels relative to the page, even for zoomed views',()=>{
 const {corner}=require('../host/program-wallpaper.cjs');
 let bounds={x:24,y:436,width:191,height:190};
 const sender={isDestroyed:()=>false,getZoomFactor:()=>1.25};
 const page={webContents:sender,getBounds:()=>({x:24,y:26,width:750,height:600})};
 const overlay={webContents:{isDestroyed:()=>false,getURL:()=> 'file:///ui/folded-overlay.html'},
  getBounds:()=>bounds,getVisible:()=>true};
 const children=[page,overlay],host={contentView:{children},getContentSize:()=>[774,626]};
 const check=(right,bottom=14)=>assert.deepEqual(corner({host},sender),{ok:true,right,bottom});
 check(14);
 bounds.x=568;check(14,160);
 bounds.x=24;bounds.y=80;check(14);
 bounds.y=436;bounds.width=710;check(14,160);
 children.reverse();check(14);
});

test('the home avatar leaves the entire slider clear, including after dragging or zooming',()=>{
 const anchor={right:14,bottom:14},avatar={left:575,top:674.09,right:735,bottom:833};
 assert.deepEqual(wallpaperCorner(anchor,avatar,753,849),{right:14,bottom:183});
 assert.deepEqual(wallpaperCorner(anchor,{...avatar,left:16,right:178},753,849),anchor);
 assert.deepEqual(wallpaperCorner(anchor,{...avatar,top:50,bottom:210},753,849),anchor);
 const native={right:199,bottom:14};
 assert.deepEqual(wallpaperCorner(native,avatar,753,849),native);
 assert.deepEqual(wallpaperCorner(anchor,null,753,849),anchor);
});

test('corner tools respect card input and resize targets while keeping an outer-edge path',()=>{
 const {wantsCornerTools}=require('../../../../../中枢/UI/program-wallpaper.mjs');
 const target=selector=>({closest:s=>s.split(',').includes(selector)?{}:null});
 const at=(node,x=86,y=37,inside=false)=>wantsCornerTools(node,x,y,202,68,inside);
 // Actual offset of Save in the 1180x722 window, plus its approach through the form.
 for(const path of ['.os-float','form','button','textarea','[data-edge]']){
  assert.equal(at(target(path)),false,path);
  assert.equal(at(target(path),166,47),false,path);
 }
 assert.equal(at(target('canvas')),true);
 assert.equal(at(target('.os-float'),7,7),true);
 assert.equal(at(target('.os-float'),13,13,true),true);
 assert.equal(at(target('.os-float'),230,25,true),false);
 assert.equal(at(target('canvas'),8,76),false);
 assert.equal(wantsCornerTools(target('canvas'),167,32,100,68,false),false);
 assert.equal(wantsCornerTools(target('canvas'),167,192,202,237,false),true);
 // Extra project controls extend past the five standard canvas buttons.
 assert.equal(wantsCornerTools(target('canvas'),243,50,280,68,false),true);
 assert.equal(wantsCornerTools(target('canvas'),243,50,202,68,false),false);
 const outside={closest(){assert.fail('outside corner should not search ancestors')}};
 assert.equal(at(outside,586,37),false);
});

test('mountWallpaper conceals after slider drag releases outside the corner and restores global follow on Delete',async()=>{
 const {mountWallpaper}=require('../../../../../中枢/UI/program-wallpaper.mjs');
 const timers=new Map();let timerId=0,now=100;
 class FakeNode{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;
   this.dataset={};this.attributes=new Map();this._listeners=[];this.hidden=false;this.className='';this.value='0';
   this.style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};
   this.classList={contains:()=>false};
  }
  set innerHTML(_v){
   const keys=new FakeNode('div',this.ownerDocument);keys.className='paper-keys';
   for(const k of ['veil','blur']){const b=new FakeNode('button',this.ownerDocument);b.dataset.wall=k;keys.append(b);}
   const fly=new FakeNode('div',this.ownerDocument);fly.hidden=true;
   const out=new FakeNode('output',this.ownerDocument),inp=new FakeNode('input',this.ownerDocument);
   fly.append(out,inp);
   const note=new FakeNode('span',this.ownerDocument);
   this.children=[keys,fly,note];for(const c of this.children)c.parentNode=this;
  }
  append(...ns){for(const n of ns){n.parentNode=this;this.children.push(n);}}
  prepend(n){n.parentNode=this;this.children.unshift(n);}
  remove(){if(!this.parentNode)return;const i=this.parentNode.children.indexOf(this);if(i>=0)this.parentNode.children.splice(i,1);this.parentNode=null;}
  contains(n){for(let c=n;c;c=c.parentNode)if(c===this)return true;return false;}
  closest(){return null;}
  matches(s){return s===':focus-visible';}
  focus(){this.ownerDocument.activeElement=this;}
  setAttribute(k,v){this.attributes.set(k,String(v));}
  getAttribute(k){return this.attributes.get(k)??null;}
  toggleAttribute(k,v){if(v)this.attributes.set(k,'');else this.attributes.delete(k);}
  addEventListener(type,fn,opts){
   const e={type,fn};this._listeners.push(e);
   opts?.signal?.addEventListener?.('abort',()=>{const i=this._listeners.indexOf(e);if(i>=0)this._listeners.splice(i,1);});
  }
  emit(type,ev={}){for(const l of [...this._listeners])if(l.type===type)l.fn({type,target:this,preventDefault(){},stopPropagation(){},...ev});}
 }
 const doc={
  hidden:false,activeElement:null,
  createElement(t){return new FakeNode(t,doc);},
  getElementById(){return null;},
  querySelector(){return null;},
  addEventListener(t,fn,opts){this.documentElement.addEventListener(t,fn,opts);},
  emit(t,ev={}){this.documentElement.emit(t,ev);},
 };
 doc.documentElement=new FakeNode('html',doc);
 doc.body=new FakeNode('body',doc);doc.body.dataset={view:'hub-view',visible:'true'};
 const win={
  innerWidth:1000,innerHeight:700,AbortController,
  performance:{now:()=>now},
  requestAnimationFrame(fn){fn();return 1;},
  cancelAnimationFrame(){},
  queueMicrotask(fn){fn();},
  setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id;},
  clearTimeout(id){timers.delete(id);},
  MutationObserver:class{observe(){}disconnect(){}},
  ResizeObserver:class{observe(){}disconnect(){}},
  addEventListener(t,fn,opts){doc.documentElement.addEventListener('win:'+t,fn,opts);},
 };
 doc.defaultView=win;
 const calls=[];
 let values={veil:0};
 const api={
  async programWallpaper(q){
   calls.push(q);
   if(q.action==='bounds')return {ok:true,right:14,bottom:14};
   if(q.action==='set'){if(q.value===null)delete values[q.key];else values[q.key]=q.value;}
   return {ok:true,values:{...values},defaults:{blur:6,veil:.2}};
  }
 };
 const projected=[];
 const mounted=mountWallpaper({doc,api,project:v=>projected.push(v)});
 mounted.update({backgroundBlur:6,backgroundOpacity:.2,programBackgrounds:{hub:{veil:0}}});
 const root=doc.body.children[0];
 assert.equal(root.dataset.shown,'true','corner tools appear for 1s upon entering program');
 assert.deepEqual(projected.at(-1),{blur:6,veil:0},'zero veil override remains valid and distinct from global');

 // Advance past initial 1s entry grace, enter corner, open veil slider, drag outside and release pointerup.
 now=1500;
 for(const {fn} of [...timers.values()])fn();timers.clear();
 assert.equal(root.dataset.shown,undefined);

 doc.emit('pointermove',{target:doc.body,clientX:980,clientY:680,buttons:0,pointerType:'mouse'});
 assert.equal(root.dataset.shown,'true');
 const veilBtn=root.children[0].children[0],range=root.children[1].children[1];
 veilBtn.emit('click',{detail:1});
 range.value='35';range.emit('input');
 // Dragging outside with buttons=1 keeps corner open during drag; pointerup outside clears inside and schedules conceal.
 doc.emit('pointermove',{target:doc.body,clientX:200,clientY:200,buttons:1,pointerType:'mouse'});
 doc.emit('pointerup',{target:doc.body,clientX:200,clientY:200,buttons:0,pointerType:'mouse'});
 range.emit('change');
 await Promise.resolve();
 for(const {fn} of [...timers.values()])fn();timers.clear();
 assert.equal(root.dataset.shown,undefined,'releasing slider drag outside corner conceals tools cleanly');

 // Pressing Delete on range restores global follow (null override).
 veilBtn.emit('click',{detail:0});
 range.emit('keydown',{key:'Delete'});
 await Promise.resolve();
 assert.equal(calls.at(-1).action,'set');
 assert.equal(calls.at(-1).value,null);
 assert.deepEqual(projected.at(-1),{blur:6,veil:.2});

 mounted.destroy();
 assert.equal(timers.size,0);
});
