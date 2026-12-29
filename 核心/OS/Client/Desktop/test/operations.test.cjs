'use strict';
// AI-CHAIN: operations.entry -> operations.canvas | Pure widget outputs and aggregate-only samples. | operations | operations.canvas
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
let ops;
before(async()=>{ops=await import('../../../Program/operations/operations-data.mjs');});

test('operations preserves missing and zero values for both probe and business metrics',()=>{
 assert.equal(ops.fmt(undefined),'—');
 assert.equal(ops.fmt(0),'0');
 const business={groups:[{requests:3,failures:2,buckets:[1,2,0,0,0,0,0,0]},{requests:4,failures:0,buckets:[0,2,2,0,0,0,0,0]}]};
 assert.equal(ops.metrics({source:'requests'},{}).value,undefined);
 assert.equal(ops.metrics({source:'requests'},{},business).value,7);
 assert.equal(ops.metrics({source:'errors'},{},business).value,2);
 assert.deepEqual(ops.metrics({source:'requests'},{},business).series,[1,4,2,0,0,0,0,0]);
 assert.equal(ops.metrics({source:'memory'},{sample:{memory:0}}).value,0);
 assert.equal(ops.metrics({source:'memory'},{},business).value,undefined);
});
test('operations projects a single manual server reading without connection details',()=>{
 const at=Date.now(),sample=ops.serverSample({at,mem_used_pct:65.1,cpu:0,disk_used_pct:101,host:'ignored',extra:'ignored'});
 assert.deepEqual(sample,{at,cpu:0,memory:65.1,disk:null});
 assert.throws(()=>ops.serverSample({at:0,cpu:22}));
 assert.throws(()=>ops.serverSample({at,cpu:'invalid',mem_used_pct:-1,disk_used_pct:NaN}));
 const brief=ops.brief({name:'南山店',server:'opaque-id',sample,widgets:[{kind:'metric',title:'扫码',value:15,unit:'次'}]},null,0);
 assert.match(brief,/南山店.*运营简报/);assert.match(brief,/内存 65.1%/);assert.match(brief,/扫码 · 15次/);
 assert.doesNotMatch(brief,/opaque-id|ignored|undefined|NaN/);
});
test('operations validates chart series and handles signed and zero-only values',()=>{
 assert.deepEqual(ops.parseNumbers(' 1，3.1, -5   0 '),[1,3.1,-5,0]);
 for(const raw of ['','nan','Infinity','1e20',Array(121).fill('1').join(',')])assert.throws(()=>ops.parseNumbers(raw));
 for(const series of [[0],[0,0,0],[-1,-2],[1,2],[-6,3]]){
  const points=ops.chartGeometry(series);
  for(const [i,p] of points.entries()){
   assert(p.x>=0&&p.x<=360&&p.zero>=4&&p.zero<=84&&p.y>=4&&p.y<=84);
   assert.equal(Math.sign(p.zero-p.y),Math.sign(series[i]));
  }
 }
});
test('operations scopes copied summaries and never represents incomplete margins as income',()=>{
 const group={cost:.26,rate:.4,base:1};
 assert.equal(ops.pct(ops.margin(group,15)),'25.25%');
 assert.equal(ops.pct(ops.margin({...group,cost:null},0)),'待核对');
 assert.equal(ops.margin({...group,base:0},0),null);
 const summary=ops.brief({name:'门店',widgets:[{kind:'list',title:'门店准备',labels:['拣货','装箱']}]},{groups:[group]},0);
 assert.match(summary,/拣货、装箱/);assert.doesNotMatch(summary,/New API/);
});
test('operations fit uses project coordinates and leaves the bottom controls accessible',()=>{
 for(const view of [{w:1280,h:720},{w:420,h:590}]){
  const b={x:-1100,y:120,w:2100,h:760};
  const {scale,x,y}=ops.fitFrame(b,view,true);
  assert(x+scale*b.x>=20&&y+scale*b.y>=18);
  assert((b.x+b.w)*scale+x<=view.w-20&&(b.y+b.h)*scale+y<=view.h-65);
 }
});

test('mounted operations keeps each project at its own coordinates and sends wheel to the explicit target only',async t=>{
 const {setupOperations}=await import('../../../Program/operations/operations.mjs');
 let resize;
 const doc=new EventTarget(),win=Object.assign(new EventTarget(),{
  ResizeObserver:class{
   constructor(fn){this.fn=fn;}
   observe(node){if(node.className==='ops-viewport')resize=this.fn;}
   disconnect(){}
  },setInterval(){},clearInterval(){},clearTimeout(){},cancelAnimationFrame(){}
 });
 function element(tag){
  const classes=new Set(),attrs=new Map();
  return Object.assign(new EventTarget(),{tag,ownerDocument:doc,children:[],dataset:{},style:{scale:''},
   classList:{add(...values){values.forEach(v=>classes.add(v));},remove(){},contains:k=>k==='reduce-motion'},
   append(...children){for(const n of children){this.children.push(n);n.parentElement=this;}},
   replaceChildren(...children){this.children=[];this.append(...children);},remove(){},focus(){},
   setAttribute(k,v){attrs.set(k,v);},getAttribute:k=>attrs.get(k),removeAttribute(k){attrs.delete(k);},hasAttribute:k=>attrs.has(k),
   contains(n){return this===n||this.children.some(c=>c.contains(n));},
   matches(s){return s===tag||s==='.'+this.className||classes.has(s.slice(1));},
   closest(s){return s.split(',').some(q=>this.matches(q))?this:this.parentElement?.closest(s)||null;},
   querySelector(s){for(const c of this.children){const found=c.matches(s)?c:c.querySelector(s);if(found)return found;}return null;},
   offsetWidth:430,offsetHeight:240,clientWidth:1000,clientHeight:650,getAnimations:()=>[],getBoundingClientRect:()=>({left:0,top:0})
  });
 }
 const root=element('section'),button=element('button');root.id='operations-module-view';button.dataset.programIcon='operations';
 Object.assign(doc,{body:element('body'),defaultView:win,createElement:element,createDocumentFragment:()=>element('fragment'),
  createElementNS:(_,tag)=>element(tag),querySelector:()=>null,getElementById:id=>id===root.id?root:button,elementFromPoint:()=>doc.hit});
 const projects=['new-api','lab'].map((id,i)=>({id,x:90+i*300,y:32,name:id,widgets:[]}));
 const calls=[],view=setupOperations({current:root.id,register(){}},doc,{
  async operationsSnapshot(input){if(input)calls.push(input.request.action);return {ok:true,board:{projects,revision:1}};}
 });
 t.after(()=>view.close());
 await new Promise(resolve=>setImmediate(resolve));
 const viewport=root.querySelector('.ops-viewport'),world=root.querySelector('.ops-world');
 assert(world.children.length,root.querySelector('.ops-error')?.children[0]?.textContent||root.querySelector('.ops-toast')?.textContent);
 const [a,b]=world.children[0].children;
 const title=a.querySelector('strong'),input=element('input');b.append(input);
 function emit(type,target,fields={}){
  doc.hit=target;
  const event=Object.assign(new Event(type,{cancelable:true}),{clientX:108,clientY:95,pointerId:1,button:0,...fields});
  Object.defineProperty(event,'target',{value:target});viewport.dispatchEvent(event);return event.defaultPrevented;
 }
 const click=target=>{emit('pointerdown',target);emit('pointerup',target);emit('click',target,{detail:1});};
 const initial=world.style.transform,selected=()=>a.hasAttribute('data-canvas-focus');
 assert.deepEqual([a.style.translate,b.style.translate],['90px 32px','390px 32px']);
 click(a.querySelector('button'));assert(!selected());
 click(title);assert(selected());assert.equal(a.dataset.expanded,'true');
 assert(emit('wheel',input,{deltaY:-120}));assert(Number(a.style.scale)>1);
 assert.equal(world.style.transform,initial);assert.equal(b.style.scale,'');
 assert.deepEqual([a.style.translate,b.style.translate],['90px 32px','390px 32px']);
 click(title);assert(!selected());assert(emit('wheel',input,{deltaY:120}));
 assert.notEqual(world.style.transform,initial);
 root.querySelector('.canvas-fit').onclick();
 assert.equal(a.style.scale,'');assert.equal(world.style.transform,initial);
 click(title);click(input);assert(!selected());assert(!b.hasAttribute('data-canvas-focus'));
 let reads=0,dimensions=0,tick;
 const rect=viewport.getBoundingClientRect;
 viewport.getBoundingClientRect=()=>{reads++;return rect();};
 Object.defineProperties(viewport,{
  clientWidth:{get(){dimensions++;return 1000;}},
  clientHeight:{get(){dimensions++;return 650;}}
 });
 doc.body.classList.contains=()=>false;
 win.performance={now:()=>0};win.requestAnimationFrame=fn=>{tick=fn;return 1;};
 for(let i=0;i<12;i++)emit('wheel',input,{deltaY:-1,deltaMode:i%2,clientX:108+i});
 assert.deepEqual([reads,dimensions],[1,0]);
 resize([{contentRect:{width:0,height:0}}]);
 emit('wheel',input,{deltaY:-2});
 assert.deepEqual([reads,dimensions],[2,0]);
 tick(150);
 assert.notEqual(world.style.transform,initial);
 emit('wheel',input,{deltaX:.1,deltaMode:2});
 assert.deepEqual([reads,dimensions],[3,1]);
 assert.deepEqual(calls,['read']);
});
