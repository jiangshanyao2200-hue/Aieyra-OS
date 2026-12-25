'use strict';
const assert=require('node:assert/strict');

// Sent via wire.evaluate in an isolated renderer. Keep both periods so a
// click's 1 s health sample and the portrait's last transition are visible.
// After they settle, require a separate full minute without a new burst.
async function watchWorkspaceRest(mode){
 const root=document.getElementById('workspace-module-view'),world=root.querySelector('.workspace-world');
 const target=mode==='hidden'?world:root,at=world.style.transform;
 const raf=window.requestAnimationFrame;
 const period=()=>({work:0,all:0,changes:0,origins:{},start:performance.now()});
 let current=period();
 const record=rows=>{current.changes+=rows.length;};
 const obs=new MutationObserver(record);
 const finish=()=>{
  record(obs.takeRecords());
  const {start,...facts}=current;
  return {...facts,ms:performance.now()-start,
   animations:target.getAnimations({subtree:true}).filter(a=>a.playState==='running').length};
 };
 const after=ms=>new Promise(done=>setTimeout(done,ms));
 obs.observe(target,{subtree:true,childList:true,attributes:true,characterData:true});
 try{
  window.requestAnimationFrame=function(fn){
   // Keep only source file names and positions, never local paths or page text.
   const stack=new Error().stack||'',elapsed=performance.now()-current.start;
   const key=stack.split('\n').slice(2).map(s=>s.match(/([\w-]+\.m?js:\d+)/)?.[1]).filter(Boolean).slice(0,3).join(' > ')||'native';
   const row=current.origins[key]??={count:0,bins:[0,0,0,0,0,0],lastMs:0};
   row.count++;row.bins[Math.min(5,Math.floor(elapsed/10000))]++;row.lastMs=Math.round(elapsed);
   current.all++;if(/Program\/workspace|infinite-canvas|spatial-domain/i.test(stack))current.work++;
   return raf.call(this,fn);
  };
  await after(8250);
  const settling=finish();
  current=period();
  await after(60050);
  return {...finish(),settling,at,images:world.querySelectorAll('img[src]').length,
   hidden:!root.checkVisibility({checkOpacity:true}),sameWorld:root.isConnected&&world===root.querySelector('.workspace-world')&&at===world.style.transform};
 }finally{window.requestAnimationFrame=raf;obs.disconnect();}
}

async function workspaceRest(view,mode){
 assert(['folded','hidden'].includes(mode));
 const sample=await view(watchWorkspaceRest,mode);
 assert(sample.ms>=60000&&sample.settling.ms>=8000&&sample.sameWorld,JSON.stringify(sample));
 assert(sample.settling.work===0&&sample.work===0&&sample.animations===0,JSON.stringify(sample));
 assert(!Object.keys(sample.origins).some(key=>key.includes('runtime-immune.mjs:')),JSON.stringify(sample));
 if(mode==='hidden')assert(sample.hidden&&sample.images===0&&sample.changes===0,JSON.stringify(sample));
 return sample;
}
module.exports=workspaceRest;
