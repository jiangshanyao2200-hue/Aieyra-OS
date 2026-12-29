'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

function makeFixture(){
 const timers=new Map();
 let tid=0;
 const doc={
  createTextNode:t=>({textContent:t}),
  defaultView:{
   setInterval(fn){const id=++tid;timers.set(id,fn);return id;},
   clearInterval(id){timers.delete(id);},
   requestAnimationFrame(){return 1;},
   cancelAnimationFrame(){},
   ResizeObserver:class{observe(){}disconnect(){}},
  },
 };
 const mkEl=tag=>({
  tagName:tag.toUpperCase(),nodeType:1,ownerDocument:doc,className:'',dataset:{},hidden:false,children:[],
  get childNodes(){return this.children;},
  style:{setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];},getPropertyValue(k){return this[k]||'';}},
  classList:{add(){},remove(){},toggle(){},contains(){return false;}},
  isConnected:true,
  setAttribute(){},removeAttribute(k){if(k==='style')for(const key of Object.keys(this.style)){if(typeof this.style[key]!=='function')delete this.style[key];}else delete this[k];},
  append(...ns){for(const n of ns){if(n){n.parentNode=this;this.children.push(n);}}},
  insertBefore(n){if(n){n.parentNode=this;this.children.push(n);}},
  replaceChildren(...ns){this.children=[];this.append(...ns);},
  remove(){this.isConnected=false;},
  cloneNode(){return mkEl(tag);},
  addEventListener(){},removeEventListener(){},querySelector(){return null;},insertAdjacentHTML(){},querySelectorAll(){return [];},contains(){return false;},
  getBoundingClientRect:()=>({left:10,top:20,width:400,height:300}),
  get offsetWidth(){return 400;},
 });
 doc.createElement=mkEl;
 doc.createElementNS=(_,t)=>mkEl(t);
 const make=(t,c,txt)=>{const n=mkEl(t);if(c)n.className=c;if(txt!=null)n.textContent=txt;return n;};
 return {doc,mkEl,make,timers};
}

async function recentSurface(t,{reduced=false}={}){
 const {setupToolWorkSurface}=await import('../ui/work-surface.mjs');
 const {doc,mkEl}=makeFixture(),root=mkEl('aside');
 Object.assign(doc,{body:mkEl('body'),addEventListener(){},removeEventListener(){}});
 Object.assign(doc.defaultView,{addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:reduced}),
  getComputedStyle:node=>({opacity:node.opacity||'1',getPropertyValue:()=>''})});
 doc.createElement=tag=>{
  const node=mkEl(tag);
  node.animate=frames=>{
   const {promise,resolve,reject}=Promise.withResolvers();
   return node.motion={frames,finished:promise,cancel(){delete node.opacity;reject(Error('interrupted'));},finish:resolve};
  };
  return node;
 };
 const surface=setupToolWorkSurface(root,{doc,recent:true});
 t.after(()=>surface.close());
 const rows=['a','b','c','d'].map(id=>({id,call_id:id,tool:'web_search',generation:2,state:'completed',revision:1,
  preview:{searches:[{results:[{title:'One'}]},{results:[{title:'Two'},{title:'Three'}]}]}}));
 const show=(count=3)=>surface.update({core_epoch:'ep',scope_id:'test',active:true,operations:rows.slice(0,count)});
 show();
 return {show,pane:root.children[0].children[0]};
}

test('recent search budgets the visible results from every round',async t=>{
 const {pane}=await recentSurface(t);
 assert.equal(pane.style.getPropertyValue('--pane-content-height'),185+3*52+'px');
});

test('a reversed projection exit keeps its measured content height and theme',async t=>{
 const {show,pane}=await recentSurface(t);
 const height=pane.style.getPropertyValue('--pane-content-height');
 pane.style.setProperty('--test-theme','blue');
 show(4);
 assert.equal(pane.dataset.retiring,'true');
 show(3);
 assert.equal(pane.dataset.retiring,undefined);
 assert.equal(pane.style.getPropertyValue('position'),'');
 assert.equal(pane.style.getPropertyValue('--pane-content-height'),height);
 assert.equal(pane.style.getPropertyValue('--test-theme'),'blue');
});

test('a cancelled projection exit cannot complete the next exit',async t=>{
 const {show,pane}=await recentSurface(t);
 show(4);show(3);show(4);
 await Promise.resolve();
 assert.equal(pane.isConnected,true);
 pane.motion.finish();
 await Promise.resolve();
 assert.equal(pane.isConnected,false);
});

test('an interrupted projection changes direction at its visible opacity',async t=>{
 const {show,pane}=await recentSurface(t);
 pane.opacity='.72';
 show(4);
 assert.equal(Number(pane.motion.frames[0].opacity),.72);
 pane.opacity='.24';
 show(3);
 assert.equal(Number(pane.motion.frames[0].opacity),.24);
 assert.equal(Number(pane.motion.frames.at(-1).opacity),1);
});

test('reduced motion removes the old projection synchronously',async t=>{
 const {show,pane}=await recentSurface(t,{reduced:true});
 show(4);
 assert.equal(pane.isConnected,false);
 assert.equal(pane.motion,undefined);
});

test('createDigestController renders once on mount, deduplicates unchanged updates and still reconciles real changes',async()=>{
 const {createDigestController,renderDigest}=await import('../ui/tool-digest.mjs');
 const {doc}=makeFixture();
 let renderCalls=0;
 const item={id:'c1',state:'running',tool:'demo',revision:1,preview:{summary:'执行中'}};
 const ctrl=createDigestController(doc,item,{render:(...args)=>{renderCalls++;return renderDigest(...args);}});
 assert.equal(renderCalls,1,'initial mount must render exactly once');
 ctrl.update({...item});
 assert.equal(renderCalls,1,'identical snapshot update must be deduplicated');
 ctrl.update({...item,state:'done',revision:2,preview:{summary:'已完成'}});
 assert.equal(renderCalls,2,'changed snapshot triggers a single reconcile render');
 assert.equal(ctrl.element.dataset.state,'done');
 ctrl.dispose();
 ctrl.update({...item,revision:3});
 assert.equal(renderCalls,2,'disposed controller ignores subsequent updates');
});

test('setupSearchView stops typing intervals when detached and releases DOM/groups on close',async()=>{
 const {setupSearchView}=await import('../../../Tool/base/official/web_search/presentation/desktop.mjs');
 const {doc,mkEl,make,timers}=makeFixture();
 const search=setupSearchView({doc,make,reduced:()=>false,motionAllowed:()=>true,activityOutcome:()=>''});
 const p={node:mkEl('section'),body:mkEl('div'),state:mkEl('span')};
 search.fill(p,[{id:'s1',state:'running',revision:1,targets:['a long search query string']}],'scope-1');
 assert.equal(timers.size,1);
 const textNode=p.groups.get('s1').text;
 textNode.isConnected=false;
 for(const fn of [...timers.values()])fn();
 assert.equal(timers.size,0,'detached typing node must immediately stop its interval');

 // Counterexample: close() cleans groups and DOM while suspend() preserves pane for resume.
 search.fill(p,[{id:'s2',state:'done',revision:2,preview:{searches:[{query:'q',results:[{title:'t',url:'https://example.invalid'}]}],answer:'ok'}}],'scope-1');
 assert.equal(p.groups.size,1);
 search.suspend(p);
 assert.equal(p.groups.size,1,'suspend preserves groups for resume');
 search.close(p);
 assert.equal(p.groups.size,0,'close clears retained search groups');
 assert.equal(p.searchList,null,'close releases searchList DOM reference');
 assert.equal(p.searchScope,undefined);
});

test('setupImageView releases base64 data URLs from view and CSS custom property on close',async()=>{
 const {setupImageView}=await import('../../../Tool/base/official/view_image/presentation/desktop.mjs');
 const {doc,mkEl,make}=makeFixture();
 const img=setupImageView({
  load:async()=>({ok:true,image_id:'img1',mime:'image/png',data:'AAAA'}),
  scopeOf:()=>({task_id:'t1',agent_id:'a1',generation:1}),
  doc,make,activityOutcome:()=>'',
 });
 const p={node:mkEl('section'),body:mkEl('div'),state:mkEl('span')};
 img.fill(p,[{id:'i1',state:'done',revision:1,preview:{image_id:'img1'}}],{core_epoch:1});
 await new Promise(r=>setImmediate(r));
 await new Promise(r=>setImmediate(r));
 assert.equal(p.view.src,'data:image/png;base64,AAAA');
 assert.equal(p.view.lens.style['--src'],'url("data:image/png;base64,AAAA")');
 img.close(p);
 assert.equal(p.view.src,'');
 assert.equal(p.view.img.src,undefined);
 assert.equal(p.view.lens.style['--src'],'none');
});
