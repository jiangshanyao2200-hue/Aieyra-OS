import test from 'node:test';
import assert from 'node:assert/strict';
import {createScene,addImage,reference,sceneHistory,makeFolder} from '../Program/workspace/scene.mjs';
import {commitCut,createTransfer,droppedNames} from '../Program/workspace/transfer.mjs';

function source(){
 const s=createScene('proj-test');
 const cards=[0,1].map(i=>addImage(s,{name:'封面 '+i,file:'demo.png'},{x:10+i*210,y:15}));
 const ids=cards.map(c=>c.placementId);
 const f=makeFolder(s,ids,'原件');
 s.selected=ids;
 s.jobs.push({id:'fixture-runtime-only'});
 const clip={sequence:37,cut:true,refs:cards.map(p=>reference(s,p))};
 const target={domain:'',at:{x:730,y:560}};
 return {s,f,ids,clip,target,history:sceneHistory(s)};
}
test('cut keeps the visible originals and their folder until the durable file commit, then undoes in one step',async()=>{
 const {s,clip,target,history}=source();
 const before=structuredClone(s);
 let release,saved;
 const gate=new Promise(resolve=>{release=resolve;});
 const op=commitCut(s,history,clip,target,async(staged,sequence)=>{
  assert.equal(sequence,37);assert.deepEqual(staged.jobs,[]);
  saved=staged;await gate;
 },()=>true);
 assert.deepEqual(s,before);
 assert.equal(saved.folders.length,0);
 release();
 const placed=await op;
 assert.deepEqual(placed,s.selected);
 assert.deepEqual(s.placements,saved.placements);
 assert(history.undo());assert.deepEqual(s,before);
 assert(history.redo());assert.deepEqual(s.placements,saved.placements);
});
test('failed cut never consumes another undo entry and Escape during the write restores the old scene',async()=>{
 const {s,f,clip,target,history}=source();
 history.edit(()=>f.name='edited');
 const before=structuredClone(s);
 await assert.rejects(commitCut(s,history,clip,target,async()=>{throw Error('ENOSPC');},()=>true),/ENOSPC/);
 assert.deepEqual(s,before);
 let valid=true;
 const writes=[];
 const result=await commitCut(s,history,clip,target,async row=>{writes.push(row);valid=false;},()=>valid);
 assert.deepEqual(result,[]);
 assert.deepEqual(writes[1],{...before,jobs:[]});assert.deepEqual(s,before);
 history.undo();assert.equal(f.name,'原件');
});
test('Escape while CF_HDROP is being prepared cannot re-arm the cut when the host responds',async()=>{
 const {s,ids}=source();
 let complete;
 const result=new Promise(resolve=>{complete=resolve;});
 const t=createTransfer({scene:s,viewport:{dataset:{},addEventListener(){}},gallery:{selection(){}},
   request:async()=>result,active:()=>true,run:cb=>cb,tell(){}});
 try{
  const copying=t.copy(true);
  assert(t.clearCut());
  complete({sequence:3});await copying;
  assert(!t.pending(ids[0]));assert.equal(s.folders.length,1);
 }finally{t.reset();}
});

test('Native drops retain exact same-name basenames and never expose the source folders',()=>{
 const files=[{name:'封面 样张.png'},{name:'封面 样张 (1).png'},{name:'剪贴板.png'}];
 const native=['C:\\临时 🐚\\封面 样张.png','D:/新目录/封面 样张.png',''];
 let n=0;
 const labels=droppedNames({pathsForFiles(input){++n;assert.equal(input,files);return native;}},files);
 assert.equal(n,1);
 assert.deepEqual(labels,['封面 样张.png','封面 样张.png','剪贴板.png']);
 assert(!JSON.stringify(labels).includes('新目录'));
 // Never guess based on the suffix or on a misaligned array.
 for(const api of [{},{pathsForFiles:()=>[native[0]]},{pathsForFiles(){throw Error('no desktop');}}]){
  assert.deepEqual(droppedNames(api,files),files.map(f=>f.name));
 }
 assert.deepEqual(droppedNames({},[{name:'C:/user/synthetic.png'}]),['synthetic.png']);
});

test('paste uses the new clipboard on the first press and never moves an obsolete cut',async()=>{
 for(const cut of [false,true]){
  const {s,target,ids,history}=source();
  const original=structuredClone(s.placements);
  let pastes=0;
  const t=createTransfer({scene:s,viewport:{dataset:{},addEventListener(){},focus(){}},gallery:{selection(){}},
   request:async(op,p)=>{
    if(op==='copy')return {sequence:31};
    assert.equal(op,'clipboard');
    if(p?.sequenceOnly)return {sequence:32};
    pastes++;return {sequence:32,items:[{name:'新截图',file:'external.png'}]};
   },change:f=>history.edit(f),mark(){},redraw(){},active:()=>true,run:cb=>cb,tell(){}});
  try{
   await t.copy(cut);await t.paste(target);
   assert.equal(pastes,1);assert(!t.pending(ids[0]));
   assert.deepEqual(s.placements.slice(0,2),original);
   assert.equal(s.placements.length,3);assert.equal(s.folders.length,1);
   assert(history.undo());assert.deepEqual(s.placements,original);
  }finally{t.reset();}
 }
});
test('a paste that returns after cancellation cannot place anything',async()=>{
 const {s,target,history}=source();
 let resolve;
 const result=new Promise(r=>{resolve=r;});
 const t=createTransfer({scene:s,viewport:{dataset:{},addEventListener(){},focus(){}},gallery:{selection(){}},
  request:()=>result,active:()=>true,run:cb=>cb,tell(){},change:f=>history.edit(f),mark(){},redraw(){}});
 const paste=t.paste(target);
 t.reset();resolve({sequence:9,items:[{name:'新截图',file:'external.png'}]});await paste;
 assert.equal(s.placements.length,2);
});

import {imageDrops} from '../Program/workspace/transfer.mjs';
test('one directory stays one container across paged reads and nested folders, mixed loose files stay separate',async()=>{
  const file=name=>({name,isFile:true,file:ok=>ok({name})});
  const dir=(name,...pages)=>({name,isDirectory:true,createReader:()=>({readEntries:cb=>cb(pages.shift()||[])})});
  const entries=[dir('天空',[file('10.png'),file('1.txt')],[file('2.PNG'),dir('海滩',[file('1.webp')])]),file('3.jpeg'),file('5.jpg')];
  const files=entries.map(({name})=>({name})),items=entries.map(entry=>({kind:'file',webkitGetAsEntry:()=>entry}));
  const groups=await imageDrops({items,files});
  assert.equal(groups[0].name,'天空');assert.deepEqual(groups[0].files.map(f=>f.name),['2.PNG','10.png','1.webp']);
  assert.deepEqual(groups[1].files,files.slice(1));
  assert.deepEqual(await imageDrops({files:files.slice(1)}),[{files:files.slice(1)}]);
});
