// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: createProgramDrafts
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/program-drafts.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {randomUUID}=require('node:crypto');

// Only the current registered program page can confirm its own durable drafts.
// This gate runs before page retirement and before the owner's normal shutdown.
function createProgramDrafts({contents,timeoutMs=15000,channel='plugin:event',hold=false,program}){
 let pending=null,held=null;
 function clearListeners(req){
  if(!req?.unbind)return;
  try{req.unbind();}catch{}
  req.unbind=null;
 }
 function resume(request=held){
  if(!request)return;
  if(held===request)held=null;
  if(hold&&contents()===request.wc&&!request.wc.isDestroyed()&&!request.wc.isCrashed?.())request.wc.send(channel,{type:'resume-drafts',id:request.id,...program&&{program}});
 }
 function abort(reason='项目页面已关闭或停止响应，编辑草稿保存尚未确认。'){
  const current=contents();
  if(held&&(!current||held.wc!==current||held.wc.isDestroyed?.()||held.wc.isCrashed?.()))held=null;
  if(!pending)return;
  const req=pending;pending=null;clearTimeout(req.timer);clearListeners(req);
  req.reject(Error(reason));
 }
 function prepare(){
  if(pending)return pending.promise;
  const wc=contents();if(!wc||wc.isDestroyed())return Promise.resolve();
  if(wc.isCrashed?.()){if(held?.wc===wc)held=null;return Promise.reject(Error('项目页面已停止响应，编辑草稿保存尚未确认。'));}
  if(held?.wc===wc)return Promise.resolve();
  held=null;
  const id=randomUUID();let resolve,reject;
  const promise=new Promise((a,b)=>{resolve=a;reject=b;});
  const onGone=()=>{
   if(held?.wc===wc)held=null;
   if(pending?.id!==id)return;
   const req=pending;pending=null;clearTimeout(req.timer);clearListeners(req);
   req.reject(Error('项目页面已停止响应，编辑草稿保存尚未确认。'));
  };
  const timer=setTimeout(()=>{if(pending?.id!==id)return;const request=pending;pending=null;clearListeners(request);reject(Error('编辑草稿保存尚未确认，页面已保留，请重试。'));resume(request);},timeoutMs);
  let unbind=null;
  if(typeof wc.once==='function'&&typeof wc.removeListener==='function'){
   wc.once('destroyed',onGone);
   wc.once('render-process-gone',onGone);
   unbind=()=>{wc.removeListener('destroyed',onGone);wc.removeListener('render-process-gone',onGone);};
  }
  pending={id,wc,promise,resolve,reject,timer,unbind};
  try{wc.send(channel,{type:'prepare-drafts',id,...program&&{program}});}catch(error){clearTimeout(timer);clearListeners(pending);pending=null;reject(error);}
  return promise;
 }
 function acknowledge(wc,p){
  if(!pending||pending.wc!==wc||contents()!==wc||p.id!==pending.id)throw Error('编辑草稿保存回执已过期');
  const own=pending;pending=null;clearTimeout(own.timer);clearListeners(own);
  if(p.ok===true){if(hold)held={wc,id:p.id};own.resolve();}else own.reject(Error('编辑草稿尚未保存，页面已保留。'));
  return {ok:true};
 }
 return {prepare,acknowledge,resume,abort,preparing:wc=>pending?.wc===wc};
}
module.exports={createProgramDrafts};
