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
  style:{setProperty(k,v){this[k]=v;}},
  classList:{add(){},remove(){},toggle(){}},
  isConnected:true,
  setAttribute(){},removeAttribute(k){delete this[k];},
  append(...ns){for(const n of ns){if(n){n.parentNode=this;this.children.push(n);}}},
  insertBefore(n){if(n){n.parentNode=this;this.children.push(n);}},
  replaceChildren(...ns){this.children=[];this.append(...ns);},
  remove(){this.isConnected=false;},
  cloneNode(){return mkEl(tag);},
  addEventListener(){},querySelectorAll(){return [];},contains(){return false;},
  getBoundingClientRect:()=>({width:400,height:300}),
  get offsetWidth(){return 400;},
 });
 doc.createElement=mkEl;
 doc.createElementNS=(_,t)=>mkEl(t);
 const make=(t,c,txt)=>{const n=mkEl(t);if(c)n.className=c;if(txt!=null)n.textContent=txt;return n;};
 return {doc,mkEl,make,timers};
}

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
