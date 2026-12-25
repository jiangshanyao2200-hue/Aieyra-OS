'use strict';
// One shell lives for the lifetime of its browser group, including detach and dock.
(function(root){
 const idleMs=600000;
 // Blink can report a 44px edge as 44.0000038 at 150% zoom. Snap only
 // floating-point noise, keeping genuine partial pixels covered in motion.
 const chromeInset=edge=>Math.max(0,Math.ceil(edge-0.0001));
 function createToolbarIdle({fold,protectedNow,now=Date.now,schedule=setTimeout,cancel=clearTimeout}){
  let deadline=null,timer=null,generation=0;
  function close(){
   generation++;
   if(timer!==null)cancel(timer);
   timer=null;deadline=null;
  }
  function check(){
   if(deadline===null)return;
   const remaining=deadline-now();
   if(remaining>0){
    if(timer===null){
     const own=++generation;
     timer=schedule(()=>{if(own!==generation)return;timer=null;check();},remaining);
    }
    return;
   }
   // The end of an edit/drag or a visibility change calls check again.
   if(protectedNow())return;
   close();fold();
  }
  function activity(at=now()){
   if(deadline===null||!Number.isFinite(at))return;
   deadline=Math.max(deadline,Math.min(at,now())+idleMs);
   if(timer===null)check();
  }
  return {open(){close();deadline=now()+idleMs;check();},activity,check,close};
 }
 if(typeof module!=='undefined')module.exports={createToolbarIdle,chromeInset};
 else root.aieyraBrowserToolbar={createToolbarIdle,chromeInset};
})(globalThis);
