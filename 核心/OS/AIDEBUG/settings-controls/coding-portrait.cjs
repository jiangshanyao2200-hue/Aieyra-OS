'use strict';
const assert=require('node:assert/strict');
const {evaluate,waitFor}=require('../desktop-wire.cjs');

// Chromium receives the same button sequence as a mouse, including its click count.
// DOM click() has detail zero and would take the keyboard path through the gesture.
module.exports=async function codingPortrait(page,report,save){
 const dev=page.debugger;
 async function center(selector){
  return waitFor('pointer target '+selector,()=>evaluate(page,s=>{
   const node=document.querySelector(s);
   if(!node?.checkVisibility())return false;
   const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   return node.contains(document.elementFromPoint(x,y))&&{x,y};
  },selector));
 }
 async function click(point,count=1){
  await dev.sendCommand('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:count,...point});
  await dev.sendCommand('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:count,...point});
 }
 const folded=()=>waitFor('settled folded avatar',()=>evaluate(page,()=>document.body.dataset.chatExpanded==='false'&&document.body.dataset.chatTransition==='idle'));
 const avatar='.chat-layer-avatar';
 dev.attach();
 try{
  const draft='还有一项待复核';
  await evaluate(page,text=>{
   const input=document.querySelector('#message');input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));
  },draft);
  await click(await center('.chat-layer-fold'));await folded();
  const point=await center(avatar);
  const compact=await evaluate(page,()=>{
   const node=document.querySelector('.chat-layer-avatar .role-ring');
   const diameter=node.getBoundingClientRect().width;
   const configured=parseFloat(getComputedStyle(document.body).getPropertyValue('--eyra-avatar'));
   window.codingAvatarFrame=null;
   document.addEventListener('pointerup',event=>{
    const start=event.timeStamp;
    function frame(){
     if(document.body.dataset.chatExpanded==='true'){
      window.codingAvatarFrame={trusted:event.isTrusted,clickToFrameMs:performance.now()-start};return;
     }
     if(performance.now()-start<2000)requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
   },{capture:true,once:true});
   return {configured,diameter,role:node.dataset.role};
  });
  await click(point);
  const first=await waitFor('first expanded frame after mouse release',()=>evaluate(page,()=>window.codingAvatarFrame),3500);
  report.portrait={...compact,...first};save();
  assert(first.trusted);
  await waitFor('settled expanded chat',()=>evaluate(page,()=>document.body.dataset.chatTransition==='idle'));
  await click(await center('.chat-layer-fold'));await folded();
  const again=await center(avatar);
  await click(again);
  await new Promise(resolve=>setTimeout(resolve,95));
  await click(again,2);
  const history=await waitFor('original member history after physical double-click',()=>evaluate(page,()=>{
   const panel=document.querySelector('#panel');
   return panel?.checkVisibility()&&panel.querySelector('h2').textContent;
  }));
  assert(!await evaluate(page,()=>document.querySelector('#panel').inert));
  await click(await center('#panel [aria-label="返回对话"]'));await folded();
  const restored=await evaluate(page,()=>({draft:document.querySelector('#message').value,focused:document.activeElement?.classList.contains('chat-layer-avatar')}));
  Object.assign(report.portrait,{history,restored});save();
  assert.match(history,/Cota/);assert.equal(restored.draft,draft);assert(restored.focused);
  assert(Math.abs(compact.diameter-compact.configured)<=1,'folded avatar differs from saved size');
  assert(first.clickToFrameMs<180,'pointer release to first expanded frame '+first.clickToFrameMs+' ms');
  const start=await center(avatar),end={x:start.x+65,y:start.y-44};
  await dev.sendCommand('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...start});
  await dev.sendCommand('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,...end});
  await dev.sendCommand('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...end});
  await folded();
  const moved=await center(avatar);
  assert(Math.abs(moved.x-end.x)<=2&&Math.abs(moved.y-end.y)<=2,'drag did not follow mouse');
  report.portrait.drag={x:moved.x-start.x,y:moved.y-start.y};save();
 }finally{dev.detach();}
};
