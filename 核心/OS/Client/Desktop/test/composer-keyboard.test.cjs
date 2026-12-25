'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

test('IME composition and newline do not submit on Enter',async t=>{
 const {setupComposerKeys}=await import('../ui/composer-keyboard.mjs');
 const input=new EventTarget();
 let sends=0;
 const stop=setupComposerKeys(input,{send:()=>sends++});
 const press=options=>input.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter',...options}));
 press({ctrlKey:true,isComposing:true});
 press({ctrlKey:true,keyCode:229});
 press({shiftKey:true});
 assert.equal(sends,0);
 assert.equal(press({ctrlKey:true}),false);
 assert.equal(sends,1);
 stop();
 press({metaKey:true});
 assert.equal(sends,1);
});

async function editor(t){
 const {setupComposerKeys}=await import('../ui/composer-keyboard.mjs');
 const input=Object.assign(new EventTarget(),{
  value:'草稿',selectionStart:2,selectionEnd:2,
  setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}
 });
 const sent=[];
 let now=100,composing=false;
 function insert(value){
  const at=input.selectionStart;
  input.value=input.value.slice(0,at)+value+input.value.slice(input.selectionEnd);
  input.setSelectionRange(at+value.length,at+value.length);
  input.dispatchEvent(new Event('input'));
 }
 const stop=setupComposerKeys(input,{clock:()=>now,isComposing:()=>composing,
  send:()=>sent.push(input.value),
  doc:{execCommand(command){assert.equal(command,'delete');insert('');}}
 });
 t.after(stop);
 const enter=(options={},elapsed=60)=>{
  now+=elapsed;
  const event=Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter',...options});
  if(options.handled)event.preventDefault();
  if(input.dispatchEvent(event)&&!event.isComposing&&event.keyCode!==229&&!composing)insert('\n');
 };
 return {input,sent,enter,compose(value){composing=value;}};
}

test('holding Enter across the initial repeat delay does not become a double press',async t=>{
 const {input,sent,enter}=await editor(t);
 enter();enter({repeat:true},550);enter({repeat:true});enter({repeat:true});
 assert.deepEqual(sent,[]);assert.equal(input.value,'草稿\n\n\n\n');
 enter();assert.deepEqual(sent,[]);
 enter();assert.deepEqual(sent,['草稿\n\n\n\n']);
});

for(const modifier of ['ctrlKey','metaKey'])test(modifier+' sends once per deliberate press',async t=>{
 const {input,sent,enter}=await editor(t);
 enter({[modifier]:true});
 for(let i=0;i<3;i++)enter({[modifier]:true,repeat:true});
 assert.deepEqual(sent,['草稿']);assert.equal(input.value,'草稿');
 enter({[modifier]:true});assert.deepEqual(sent,['草稿','草稿']);
});

for(const boundary of ['isComposing','229','host composition','compositionstart','blur','handled']){
 test('a double Enter cannot span '+boundary,async t=>{
  const {input,sent,enter,compose}=await editor(t);
  enter();
  if(boundary==='host composition'){compose(true);enter();compose(false);}
  else if(boundary==='compositionstart'||boundary==='blur')input.dispatchEvent(new Event(boundary));
  else enter(boundary==='229'?{keyCode:229}:{[boundary]:true});
  enter();assert.deepEqual(sent,[]);assert.equal(input.value,'草稿\n\n');
  enter();assert.deepEqual(sent,['草稿\n']);
 });
}

test('cancelling provisional text does not revive the earlier Enter',async t=>{
 const {input,sent,enter}=await editor(t);
 enter();
 for(const text of ['草稿\nni','草稿\n']){
  input.value=text;input.setSelectionRange(text.length,text.length);
  input.dispatchEvent(new Event('input'));
 }
 enter();assert.deepEqual(sent,[]);assert.equal(input.value,'草稿\n\n');
});

test('single, modified and slow Enter keep their newlines until an intentional pair',async t=>{
 const {input,sent,enter}=await editor(t);
 enter();enter({},420);enter({shiftKey:true});enter({altKey:true});enter();
 assert.deepEqual(sent,[]);assert.equal(input.value,'草稿\n\n\n\n\n');
 enter();assert.deepEqual(sent,['草稿\n\n\n\n']);
});

test('moving the caret breaks the Enter pair and keeps both edits',async t=>{
 const {input,sent,enter}=await editor(t);
 enter();input.setSelectionRange(1,1);enter();
 assert.deepEqual(sent,[]);assert.equal(input.value,'草\n稿\n');
});
