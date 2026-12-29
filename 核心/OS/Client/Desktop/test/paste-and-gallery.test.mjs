import assert from 'node:assert/strict';
import test from 'node:test';
import {MESSAGE_BYTES,PasteDraft,pasteEditorText,setupPasteBlocks} from '../ui/paste-blocks.mjs';
import {parseDraggedImageIds} from '../ui/image-gallery.mjs';

test('PasteDraft.restore enforces UTF-8 byte limits, caps block count, and rejects corrupt/null metadata cleanly',()=>{
 const draft=new PasteDraft();

 // 30,000 Chinese characters = 30,000 UTF-16 code units (< 65536) but 90,000 UTF-8 bytes (> 64 KiB).
 const hugeCJK='汉'.repeat(30000);
 const cjkMeta=JSON.stringify({version:1,value:'plain',blocks:[['⟦粘贴 1 · 1 行⟧',hugeCJK]]});
 assert.throws(()=>draft.restore('plain',cjkMeta),/粘贴草稿不完整/);

 // Null / primitive / malformed JSON must throw clean PasteDraft error (never raw TypeError).
 for(const bad of ['null','123','[]','{bad',JSON.stringify({version:2,value:'',blocks:[]})]){
  assert.throws(()=>draft.restore('',bad),/粘贴草稿不完整/);
 }

 // More than 256 unreferenced blocks must be rejected.
 const manyBlocks=Array.from({length:257},(_,i)=>[`⟦粘贴 ${i+1} · 1 行⟧`,'x']);
 assert.throws(()=>draft.restore('ok',JSON.stringify({version:1,value:'ok',blocks:manyBlocks})),/粘贴草稿不完整/);

 // Valid pack -> serialize -> restore -> expand round-trip succeeds and preserves CRLF edits.
 const multiLine='line1\r\nline2\r\nline3\r\nline4\r\nline5';
 const token=draft.pack(multiLine);
 assert.match(token,/^⟦粘贴 1 · 5 行⟧$/);
 const serialized=draft.serialize(token);
 const restored=new PasteDraft();
 restored.restore(token,serialized);
 assert.equal(restored.expand(token),multiLine);
 assert.equal(pasteEditorText('a\r\nb\r\nc','a\nX\nc'),'a\r\nX\r\nc');
 assert.ok(MESSAGE_BYTES===64*1024);
});

test('setupPasteBlocks.dispose disconnects ResizeObserver, cancels pending animation frames, and detaches listeners/DOM',()=>{
 const observers=new Set();
 const rafs=new Set();
 let nextId=1;

 class FakeEl{
  constructor(tag){
   this.tagName=tag.toUpperCase();
   this.children=[];
   this.parentElement=null;
   this.dataset={};
   this.attrs=new Map();
   this.listeners=new Map();
   this.style={};
   this.hidden=false;
   this.value='';
   this.clientWidth=300;
   this.clientHeight=40;
   this.scrollTop=0;
   this.selectionStart=0;
   this.selectionEnd=0;
  }
  get childElementCount(){return this.children.length;}
  prepend(...nodes){for(const n of [...nodes].reverse()){n.parentElement=this;this.children.unshift(n);}}
  before(...nodes){if(!this.parentElement)return;const i=this.parentElement.children.indexOf(this);for(let k=0;k<nodes.length;k++){nodes[k].parentElement=this.parentElement;this.parentElement.children.splice(i+k,0,nodes[k]);}}
  replaceChildren(...nodes){this.children=[];for(const n of nodes){n.parentElement=this;this.children.push(n);}}
  remove(){if(!this.parentElement)return;this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}
  setAttribute(k,v){this.attrs.set(k,String(v));}
  addEventListener(t,fn){if(!this.listeners.has(t))this.listeners.set(t,[]);this.listeners.get(t).push(fn);}
  removeEventListener(t,fn){this.listeners.set(t,(this.listeners.get(t)||[]).filter(x=>x!==fn));}
  setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}
 }

 class FakeRO{
  constructor(){observers.add(this);}
  observe(){}
  disconnect(){observers.delete(this);}
 }

 const prevDoc=globalThis.document,prevRO=globalThis.ResizeObserver,prevRAF=globalThis.requestAnimationFrame,prevCAF=globalThis.cancelAnimationFrame;
 globalThis.document={createElement:tag=>new FakeEl(tag),createTextNode:t=>({text:t})};
 globalThis.ResizeObserver=FakeRO;
 globalThis.requestAnimationFrame=()=>{const id=nextId++;rafs.add(id);return id;};
 globalThis.cancelAnimationFrame=id=>{rafs.delete(id);};

 try{
  const parent=new FakeEl('div');
  const input=new FakeEl('textarea');
  input.parentElement=parent;
  parent.children.push(input);
  const ctl=setupPasteBlocks(input,{onChange(){},onError(){}});
  assert.equal(observers.size,1);
  assert.equal(parent.children.length,3,'review + ink + input');
  ctl.restore('hello','');
  assert.equal(rafs.size,1);
  ctl.dispose();
  assert.equal(observers.size,0,'dispose must disconnect ResizeObserver');
  assert.equal(rafs.size,0,'dispose must cancel pending rAF');
  assert.equal(parent.children.length,1,'dispose must remove review and ink DOM nodes');
  for(const [,list] of input.listeners){
   assert.equal(list.length,0,'dispose must remove all input listeners');
  }
 }finally{
  globalThis.document=prevDoc;
  globalThis.ResizeObserver=prevRO;
  globalThis.requestAnimationFrame=prevRAF;
  globalThis.cancelAnimationFrame=prevCAF;
 }
});

test('parseDraggedImageIds safely filters valid IDs and never throws on hostile or malformed drag payloads',()=>{
 assert.deepEqual(parseDraggedImageIds('["img-1","img-2"]'),['img-1','img-2']);
 assert.deepEqual(parseDraggedImageIds('["ok","",42,null,{"a":1},"img-3"]'),['ok','img-3']);
 for(const bad of ['',null,undefined,'{broken','null','123','{}','"scalar"']){
  assert.deepEqual(parseDraggedImageIds(bad),[]);
 }
 const big=JSON.stringify(Array.from({length:700},(_,i)=>`id-${i}`));
 assert.equal(parseDraggedImageIds(big).length,500,'must cap dragged ID batch size');
});
