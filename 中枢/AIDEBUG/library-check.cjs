'use strict';
// AI-CHAIN: hub.library -> hub.library-preview | The shell shows examples in place and never captures input. | center | center.library
const assert=require('node:assert/strict');
module.exports=async function checkShellLibrary({phase,node,call,click,view,wait,reset,picture,waitFor}){
 phase('四种共用外壳直接展示，样件不抢焦点');
 const results=[];
 for(const id of ['box.spatial-domain','box.os-window','box.agent-conversation','box.agent-sidebar']){
  const item=node('lib:comp:'+id)+' .hub-node-ring';
  await wait(item);await call({op:'click',selector:item,ms:420});
  const state=await waitFor('只读外壳 '+id,()=>view(id=>{
   const card=document.getElementById('hub-node-card'),p=document.getElementById('hub-doc-view');
   const sample=p.querySelector('.hub-scene [data-component][inert]');
   if(sample?.dataset.component!==id||!sample.checkVisibility()||!p.querySelector('.hub-reading[data-loaded=true]'))return false;
   return {id,focused:sample.contains(document.activeElement),height:sample.offsetHeight,overflow:p.scrollWidth-p.clientWidth,
    controls:[...p.querySelectorAll('button,textarea,input,details,[aria-expanded],a[href]')].filter(n=>!n.closest('[inert]')).length,
    text:p.querySelector('.hub-reading').textContent.length,enabled:!card.inert};
  },id),5500);
  assert(state.enabled&&!state.focused&&!state.controls&&state.height>20&&state.text>12&&state.overflow<=2,JSON.stringify(state));
  results.push({...state,shot:await picture()});
  await click('#hub-back-fab');await reset();
  assert(await view(()=>!document.querySelector('#hub-doc-view [data-component]')||document.getElementById('hub-node-card').hidden));
 }
 return results;
};
