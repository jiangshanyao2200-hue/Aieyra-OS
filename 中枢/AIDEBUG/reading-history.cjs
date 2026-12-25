'use strict';
// Runs inside a disposable renderer. Exercise the same row after an offscreen
// read, focus, live tool, custom Halo change, and removal of the old history.
module.exports=async function readingHistory(){
 const {setupChatColumn}=await import('./chat-column.mjs');
 const {haloRuntime}=await import('../../../Halo/runtime/desktop.mjs');
 const runtime=haloRuntime(document),initial=runtime.read();
 const root=document.createElement('section'),feed=document.createElement('div');
 const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 root.style.cssText='position:fixed;inset:72px 20px 32px;overflow:auto;overflow-anchor:none;scroll-behavior:auto;z-index:1000;padding:12px;background:#19202b';
 feed.className='chat-messages shared-chat-messages';root.append(feed);document.body.append(root);
 const column=setupChatColumn(feed,{getProfile:()=>({name:'样本'})});
 const history=Array.from({length:280},(_,i)=>({id:'read-'+i,text:'第 '+i+' 条。'+'阅读段落。'.repeat(1+i%15),
   from:'eyra',identity:{name:'Eyra',role:'matrix',ring:'pulse'}}));
 const paint=()=>column.paint(history,{motion:false});
 const custom={id:'local.history',name:'历史样本',version:'1.0.0',digest:'0'.repeat(64),
  definition:{schema:'aieyra.halo/1',layers:[{id:'outside',shape:'ellipse',cx:50,cy:50,rx:46,ry:35}]}};
 try{
  runtime.apply(null);paint();await wait();await wait();
  const item=history[152],row=feed.children[152],button=row.querySelector('button.role-ring');
  const face=button?.querySelector('.role-face'),classic=button?.querySelector('svg.halo');
  const markers=()=>button.querySelectorAll('.halo-tool').length;
  const measured=feed.querySelectorAll('[data-chat-measured]').length;
  if(!classic||!face||!measured||markers()||getComputedStyle(row).contentVisibility!=='auto')throw Error('旧消息未按正文高度暂存');
  button.focus();await wait();
  const r=button.getBoundingClientRect(),clip=root.getBoundingClientRect();
  if(document.activeElement!==button||r.top>=clip.bottom||r.bottom<=clip.top||getComputedStyle(row).contentVisibility==='auto')throw Error('键盘聚焦未恢复历史行');
  runtime.apply(custom);await wait();
  if(button.querySelectorAll('svg.halo-custom').length!==1||classic.isConnected)throw Error('自定义光圈与原图层重叠');
  Object.assign(item,{streaming:true,runId:'check-tool',effect:'terminal',haloState:'tool'});
  paint();await wait();
  if(row.hasAttribute('data-chat-measured')||button.dataset.state!=='tool'||!button.contains(face)||button.querySelectorAll('svg').length!==1)throw Error('工作行冒用了过期布局或身份');
  runtime.apply(null);await wait();
  const layers=markers();
  if(layers!==8||button.querySelector('svg.halo')!==classic||!button.querySelector('.halo-code')||
     !button.querySelector('svg.halo > .halo-tool[data-mark=terminal]'))throw Error('恢复经典头像后缺少工具反馈');
  item.effect='reader';paint();await wait();
  if(markers()!==layers||feed.children[152]!==row||row.querySelector('.role-ring')!==button||document.activeElement!==button)throw Error('工作切换丢失原行或重复装载');
  Object.assign(item,{streaming:false,runId:'',effect:'',haloState:'idle'});
  history.splice(0,152);history.splice(8);paint();await wait();
  if(feed.firstElementChild!==row||row.querySelector('.role-face')!==face||feed.querySelector('[data-chat-measured]'))throw Error('缩回短会话后仍有旧尺寸');
  column.clear();paint();await wait();
  if(feed.children.length!==8||row.isConnected||feed.querySelector('[data-chat-measured]'))throw Error('清空后仍在观察旧行');
  return {measured,layers,iconsAfterReuse:feed.querySelectorAll('.halo-tool').length,focus:true,theme:true,released:true};
 }finally{
  column.close();root.remove();runtime.apply(initial);
 }
};
