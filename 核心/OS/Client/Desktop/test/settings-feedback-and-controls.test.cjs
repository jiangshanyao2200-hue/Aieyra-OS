'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

test('settings.css preserves save-result colors and aria-busy cursor on disabled buttons',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../ui/settings.css'),'utf8');
 assert.match(css,/body #onboarding button:disabled:not\(\[aria-busy=true\]\)\s*\{\s*cursor:not-allowed;\s*\}/);
 assert.match(css,/body #onboarding button\[aria-busy=true\]\s*\{\s*cursor:progress;\s*\}/);
 assert.match(css,/:is\(\.settings-actions button:not\(\.quiet,\.text-button\),\.primary-pill,\.picker-save,\.picker-toggle\[data-added=true\],\.picker-check\[aria-checked=true\]\):not\(\[data-saved=true\],\[data-saved=false\]\)/);
 assert.match(css,/:is\(\.settings-actions button:not\(\.quiet,\.text-button\),\.primary-pill,\.picker-save,\.picker-toggle\[data-added=true\],\.picker-check\[aria-checked=true\]\):not\(\[data-saved=true\],\[data-saved=false\]\):hover:not\(:disabled\)/);
});

test('settings-extension.css preserves aria-invalid error border and shadow on inputs and glass-select',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../ui/settings-extension.css'),'utf8');
 assert.match(css,/\.glass-select:not\(\.role-box \.glass-select\):not\(:hover\):not\(:focus-visible\):not\(\[aria-expanded=true\]\):not\(\[aria-invalid=true\]\)/);
 assert.match(css,/\[aria-invalid=true\][^{]*\{[^}]*border-color:var\(--ui-error\)/);
 assert.match(css,/body\.settings-extension #onboarding #provider-add-area :is\(\.glass-select,input:not\(\.glass-select-native\)\)\[aria-invalid=true\]/);
 assert.match(css,/body\.settings-extension #onboarding \.role-box \.glass-select\[aria-invalid=true\]/);
});

test('page-dialog ignores Escape during IME composition and cancels on normal Escape',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../ui/page-dialog.mjs'),'utf8');
 const elements=new Map();
 const mk=()=>({hidden:false,textContent:'',value:'',type:'',setAttribute(){},focus(){},select(){}});
 for(const id of ['message','ok','cancel','form','value'])elements.set(id,mk());
 const listeners=[];
 const doc={title:'',getElementById:id=>elements.get(id)};
 const sandbox={
  document:doc,
  location:{hash:'#'+encodeURIComponent(JSON.stringify({kind:'prompt',message:'请输入',value:''}))},
  addEventListener:(type,fn)=>listeners.push({type,fn}),
 };
 vm.runInNewContext(src,sandbox);
 const keyHandler=listeners.find(l=>l.type==='keydown')?.fn;
 assert.ok(keyHandler);
 keyHandler({key:'Escape',isComposing:true,keyCode:27});
 assert.equal(doc.title,'','IME composing Escape must not cancel prompt');
 keyHandler({key:'Escape',isComposing:false,keyCode:229});
 assert.equal(doc.title,'','IME keyCode 229 must not cancel prompt');
 keyHandler({key:'Escape',isComposing:false,keyCode:27});
 assert.equal(doc.title,'aieyra:cancel','normal Escape cancels prompt');
});

test('hoverGlide uses ownerDocument defaultView rAF realm and drops pending refresh after close',async()=>{
 const {hoverGlide}=await import('../ui/glide.mjs');
 const scheduled=new Map();
 const canceled=[];
 let nextId=10;
 const doc={
  activeElement:null,
  body:{classList:{contains:()=>true}},
  defaultView:{
   matchMedia:()=>({matches:true}),
   requestAnimationFrame(fn){const id=++nextId;scheduled.set(id,fn);return id;},
   cancelAnimationFrame(id){canceled.push(id);scheduled.delete(id);},
  },
  createElement(tag){
   return {
    tagName:tag.toUpperCase(),className:'',dataset:{},style:{},parentNode:null,
    setAttribute(){},getBoundingClientRect(){return {};},remove(){this.parentNode=null;},
   };
  },
 };
 const item={
  isConnected:true,offsetLeft:12,offsetTop:24,offsetWidth:80,offsetHeight:32,
  matches:sel=>sel===':hover',
  closest:sel=>sel==='button'?item:null,
 };
 const listeners=[];
 const container={
  ownerDocument:doc,children:[],
  prepend(node){node.parentNode=this;this.children.unshift(node);},
  contains:n=>n===item||n===container,
  matches:()=>false,
  querySelectorAll:()=>[item],
  addEventListener(t,fn){listeners.push({t,fn});},
  removeEventListener(t,fn){const i=listeners.findIndex(l=>l.t===t&&l.fn===fn);if(i>=0)listeners.splice(i,1);},
 };
 const glide=hoverGlide(container,'button');
 glide.refresh();
 assert.equal(scheduled.size,1,'refresh must schedule on doc.defaultView.requestAnimationFrame');
 const [firstId,firstCb]=[...scheduled.entries()][0];
 scheduled.delete(firstId);
 firstCb();
 assert.equal(container.children[0].dataset.show,'true');
 assert.equal(container.children[0].style.translate,'12px 24px');

 // Pending refresh is canceled and ignored if close() runs before the frame fires.
 glide.refresh();
 assert.equal(scheduled.size,1);
 const [secondId,secondCb]=[...scheduled.entries()][0];
 glide.close();
 assert.ok(canceled.includes(secondId));
 assert.equal(listeners.length,0);
 assert.doesNotThrow(()=>secondCb());
 assert.equal(container.children[0].parentNode,null);
});
