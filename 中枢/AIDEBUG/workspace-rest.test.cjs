'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const vm=require('node:vm');
const workspaceRest=require('./workspace-rest.cjs');

function renderer({request=false,change=false,replace=false,error=false}={}){
 let now=0,observer,closed=false;
 const world={style:{transform:'scale(1)'},querySelectorAll:()=>[],getAnimations:()=>[]};
 const root={isConnected:true,querySelector:()=>replace&&now>60000?{}:world,checkVisibility:()=>false,getAnimations:()=>[]};
 const raf=()=>0;
 const win={requestAnimationFrame:raf};
 const ctx=vm.createContext({window:win,performance:{now:()=>now},document:{getElementById:()=>root},
  MutationObserver:class{constructor(cb){observer=cb;}observe(){}takeRecords(){return [];}disconnect(){closed=true;}},
  setTimeout: (done,ms)=>{
   const first=now===0;
   now+=Math.floor(ms/2);
   if(first||request)vm.runInContext('window.requestAnimationFrame(()=>{})',ctx,{filename:'C:/private/demo/runtime-immune.mjs'});
   if(first||change)observer([{}]);
   if(!first&&error)throw Error('interrupted');
   now+=Math.ceil(ms/2);done();
  }
 });
 return {
  view:(fn,mode)=>vm.runInContext('('+fn.toString()+')('+JSON.stringify(mode)+')',ctx),
  released:()=>assert(closed&&win.requestAnimationFrame===raf),
 };
}

test('the exit transition and a full quiet minute are sampled and reported separately',async()=>{
 const r=renderer(),v=await workspaceRest(r.view,'hidden');
 assert.equal(v.settling.all,1);assert.equal(v.settling.changes,1);
 assert.equal(v.changes,0);assert.equal(v.all,0);assert(v.ms>=60000);
 assert.match(JSON.stringify(v),/runtime-immune.mjs/);assert(!JSON.stringify(v).includes('private'));
 r.released();
});

test('late telemetry, hidden writes, replaced worlds and interrupted reads cannot silently pass',async()=>{
 for(const key of ['request','change','replace','error']){
  const r=renderer({[key]:true});
  await assert.rejects(workspaceRest(r.view,'hidden'),key==='error'?/interrupted/:assert.AssertionError);
  r.released();
 }
});
