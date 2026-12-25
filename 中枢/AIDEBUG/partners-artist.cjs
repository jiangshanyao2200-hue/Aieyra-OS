'use strict';
// Isolated RPC and native views, deterministic chat replies, no image provider.
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
module.exports=(answerTool,model)=>{
 let index=0;
 const receipts=[];
 function answer(messages,tools){
  const names=(tools||[]).map(d=>d.function?.name||d.name);
  assert(names.includes('toolbox')&&!names.includes('members'));
  if(index){
   const row=messages.find(m=>m.role==='tool'&&m.tool_call_id==='mira-'+index);
   receipts.push(/toolbox_denied|Code 仅处理编程和项目任务/.test(String(row?.content||'')));
  }
  if(index===2)return {id:'mira-end',model,choices:[{index:0,message:{role:'assistant',content:'绘图请前往 Workspace 找 Iris。'},finish_reason:'stop'}],usage:{prompt_tokens:21,completion_tokens:9,total_tokens:30}};
  const args=index?{action:'call',name:'members',arguments:{action:'create',request_id:'p17-artist',name:'墨青',domain:'image',prompt_text:'深蓝海面'}}:{action:'open',name:'members'};
  return answerTool('mira-'+(++index),'toolbox',args);
 }
 async function replay({phase,id,ui,click,cmd,home,picture,project_id}){
  const view=(fn,...args)=>wire.evaluate(home,fn,...args),chat=fn=>wire.evaluate(ui,fn);
  const wait=(name,fn,ms=7500)=>wire.waitFor(name,()=>view(fn),ms);
  assert(await view(()=>!document.querySelector('.ws-projects,.ws-plan,.ws-to-artist,.ws-coord')));
  phase('Code 没有创建专家的能力，旧工具请求同样拒绝');
  assert(await chat(()=>!document.querySelector('.partner-route')));
  const input={surface:id,selector:'#message:not(:disabled)'};
  await cmd({op:'click',...input});await cmd({op:'type',...input,text:'P17绘图专家'});await click('#send',id);
  await wire.waitFor('Mira 引导至 Workspace',()=>chat(()=>document.querySelector('.program-messages')?.innerText.includes('绘图请前往 Workspace 找 Iris。')),10000);
  assert.deepEqual(receipts,[true,true]);
  assert(await chat(()=>!document.querySelector('.chat-member-cards button[data-member-id=artist-default]')));
  phase('独立绘图入口关联既有项目，切回后恢复草稿');
  await click('#dock-workspace');
  await wait('Iris 入口可用',()=>document.querySelector('.ws-artist')?.dataset.phase==='collapsed');
  await click('.ws-artist');
  await wait('独立画布接收输入',()=>document.querySelector('.ws-artist')?.dataset.phase==='expanded'&&
   document.activeElement===document.querySelector('.ws-artist-text')&&!!document.querySelector('.ws-agent-model:enabled'));
  const surfaces=await cmd({op:'surfaces'});
  const overlay=surfaces.find(s=>s.id===id);
  assert(!overlay?.visible&&!overlay?.focused);
  const state=()=>view(()=>({
   project:document.querySelector('#workspace-module-view').dataset.projectId,
   alias:document.querySelector('.ws-mini .chat-layer-name')?.textContent,
   text:document.querySelector('.ws-artist-text')?.value,
   turns:document.querySelectorAll('.ws-log .ws-receipt').length,
   manual:!!document.querySelector('.ws-mode,.ws-workflow')
  }));
  const initial={project:project_id,alias:'Iris',text:'',turns:0,manual:false};
  assert.deepEqual(await state(),initial);
  const inputText='请保留近景';
  await click('.ws-artist-text');await cmd({op:'type',selector:'.ws-artist-text',text:inputText});
  await click('#dock-code');
  await wait('回到编程视口',()=>document.body.dataset.view==='code-module-view'&&document.querySelector('#workspace-module-view').hidden);
  assert(await chat(()=>!document.querySelector('.program-messages')?.innerText.includes('请保留近景')));
  await click('#dock-workspace');
  await wait('绘图草稿恢复',()=>document.querySelector('.ws-artist-text')?.value==='请保留近景');
  const returned=await state();assert.deepEqual(returned,{...initial,text:inputText});
  return {restored:await picture('home'),refused:receipts.length,returned};
 }
 return {answer,replay};
};
