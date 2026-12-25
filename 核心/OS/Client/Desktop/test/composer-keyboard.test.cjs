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
