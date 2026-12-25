'use strict';
const {setTimeout:delay}=require('node:timers/promises');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
// Exercise the OS renderer at different effective pixel ratios. The source
// list is immutable so every skipped row can be checked against full layout.
module.exports=async function historyScales(home,phase){
 const zoom=home.getZoomFactor(),physical=await wire.evaluate(home,()=>devicePixelRatio)/zoom;
 const results=[];
 try{
  for(const target of [1,1.25,1.5,2]){
   phase('混合历史高度与显示比例 '+Math.round(target*100)+'%');
   home.setZoomFactor(target/physical);
   await wire.waitFor('阅读区像素密度',()=>wire.evaluate(home,t=>Math.abs(devicePixelRatio-t)<.02,target),4500);
   await delay(300);
   const data=await wire.evaluate(home,async()=>{
    const {setupChatColumn}=await import('./chat-column.mjs');
    const root=document.createElement('section'),messages=document.createElement('div');
    root.style.cssText='position:fixed;inset:75px 36px 20px;overflow:auto;overflow-anchor:none;scroll-behavior:auto;display:block;visibility:visible;z-index:3000;color:white;background:#16232b';
    root.id='aidebug-history-mixed';messages.className='chat-messages';
    const style=document.createElement('style');
    style.textContent='#aidebug-history-mixed .chat-entry{display:flex;flex:none;padding:7.75px 14px 8.1px;margin:9.2px 0}#aidebug-history-mixed .chat-main{flex:auto;min-width:0}#aidebug-history-mixed .chat-text p{margin:3.25px 0;line-height:23.7px}';
    root.append(messages,style);document.body.append(root);
    const column=setupChatColumn(messages,{getProfile:()=>({name:'样本'})});
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    try{
     const entries=Array.from({length:348},(_,i)=>({id:'chunk-'+i,text:'第 '+i+' 条。'+('历史回复可能有多行文字。'.repeat(1+i%17)),from:'eyra',
      identity:{name:i%2?'Vera':'Eyra',role:i%2?'vera':'matrix',ring:'pulse'}}));
     column.paint(entries,{motion:false});await frame();await frame();await frame();
     root.scrollTop=root.scrollHeight;await frame();await frame();
     const sizes=()=>Array.from(messages.children,n=>n.getBoundingClientRect().height);
     const measured=messages.querySelectorAll('[data-chat-measured]').length,retained=root.scrollHeight,kept=sizes();
     style.textContent+='#aidebug-history-mixed [data-chat-measured]{content-visibility:visible!important}';
     const full=root.scrollHeight,exact=sizes();
     const error=exact.map((n,i)=>+(n-kept[i]).toFixed(4));
     return {dpr:devicePixelRatio,measured,retained,full,drift:Math.abs(full-retained),
      changed:error.filter(d=>Math.abs(d)>.001).length,peak:Math.max(...error.map(Math.abs))};
    }finally{column.close();root.remove();}
   });
   results.push(data);
  }
 }finally{home.setZoomFactor(zoom);await delay(280);}
 if(results.some(x=>x.measured<260||x.drift>2||x.peak>.1))throw Error('历史滚动范围不一致 '+JSON.stringify(results));
 return results;
};
