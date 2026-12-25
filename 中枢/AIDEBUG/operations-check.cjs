'use strict';
// AI-CHAIN: operations.entry -> operations.canvas | Project zoom, channel details and a local Orin turn. | operations | operations.canvas
const assert=require('node:assert/strict');
const http=require('node:http');
const {randomUUID}=require('node:crypto');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function modelTurn({core,config,wire,probe,picture}){
 const {webContents}=require('electron');
 const command=q=>probe.command(q);
 const overlay=expanded=>wire.waitFor('Orin chat '+expanded,async()=>{
  const s=(await command({op:'surfaces'})).find(s=>s.page==='folded-overlay'&&s.visible&&s.opacity>0);
  if(!s)return null;
  const wc=webContents.fromId(s.id);
  return await wire.evaluate(wc,expanded=>{
   const d=document.body.dataset;
   const trigger=document.querySelector(expanded?'.chat-layer-fold':'.chat-layer-avatar');
   return d.programPage==='operations'&&d.programExpanded===String(expanded)&&d.chatTransition==='idle'&&
    d.portalPresented==='true'&&d.frameReady==='true'&&trigger?.checkVisibility({opacityProperty:true});
  },expanded)&&wc;
 },8000);
 const click=(selector,wc)=>command({op:'click',selector,ms:350,...wc&&{surface:wc.id}});
 const steps=[];
 let failure,finished=false,tools,southID;
 const reply=body=>{
  tools??=body.tools.map(t=>(t.function||t).name);
  for(const k of ['operations_canvas','work_computer','apply_patch','terminal'])assert.ok(tools.includes(k),'Orin missing '+k+' in '+tools.join(','));
  const last=body.messages.at(-1);
  const call=arg=>{
   steps.push(arg.action);
   return {content:null,tool_calls:[{id:'orin_'+steps.length,type:'function',function:{name:'operations_canvas',arguments:JSON.stringify(arg)}}]};
  };
  if(steps.length===0)return call({action:'read'});
  assert.equal(last.role,'tool');
  const result=JSON.parse(last.content);
  if(steps.length===7){
   assert.equal(result.data.rows[0][1],'11');
   finished=true;
   return {content:'已为南山店添加今日客流，326 人，目标 400 人。库存管理区块已保存，鲜奶入库一件，现有 11 件。'};
  }
  const board=result.data?.board;
  assert(board,'canvas read failed '+String(JSON.stringify(result)).slice(0,350));
  if(steps.length<=2){
   // The initial read and add_project return the full board, without private server fields.
   assert(board.projects.length>=1);
   assert.equal(board.projects[0].server,undefined);
   assert(!board.projects[0].sample?.cpu);
  }else{
   // A read or mutation with project_id only echoes the requested project.
   assert.deepEqual(board.projects.map(p=>p.id),[southID]);
  }
  const revision=board.revision;
  if(steps.length===1)return call({action:'add_project',name:'南山店',revision});
  const p=board.projects.find(p=>p.name==='南山店');
  assert(p);
  southID??=p.id;
  if(steps.length===2)return call({action:'add_widget',project_id:p.id,revision,
   spec:{kind:'metric',title:'今日客流',value:326,goal:400,unit:'人',accent:'mint'}});
  if(steps.length===3)return call({action:'read',project_id:p.id});
  // Only the targeted read returns values. Mutation receipts intentionally
  // carry compact widget references, including after adding the stock view.
  const metric=p.widgets.find(w=>w.title==='今日客流');
  assert.equal(metric?.kind,'metric');
  if(steps.length===4)assert.equal(metric.value,326);
  else assert.equal(metric.value,undefined);
  if(steps.length===4)return call({action:'add_widget',project_id:p.id,revision,spec:{kind:'module',title:'库存管理',wide:true,
   module:{columns:['商品','库存'],rows:[['鲜奶','10'],['咖啡','25']],
    html:'<div class="row"><b>在库合计</b><b class="number">{{sum:库存}}</b></div><div class="row line" data-each="rows"><strong>{{商品}}</strong><span class="chip">{{库存}}</span><button data-action="inc">入库一件</button></div>',
    actions:[{id:'inc',op:'add',field:'库存',value:'1',label:'入库一件'}]}}});
  const stock=p.widgets.find(w=>w.title==='库存管理');assert(stock);
  if(steps.length===5)return call({action:'run_action',project_id:p.id,widget_id:stock.id,revision,action_id:'inc',row:0});
  if(steps.length===6)return call({action:'read_rows',project_id:p.id,widget_id:stock.id});
  assert.fail('unexpected Orin action');
 };
 const server=http.createServer(async(req,res)=>{
  let answer;
  try{const chunks=[];for await(const c of req)chunks.push(c);answer=reply(JSON.parse(Buffer.concat(chunks)));}
  catch(e){failure=e;answer={content:'本地测试已中断'};}
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:randomUUID(),model:'orin-lab',
   choices:[{index:0,message:{role:'assistant',...answer},finish_reason:answer.tool_calls?'tool_calls':'stop'}],
   usage:{prompt_tokens:32,completion_tokens:12,total_tokens:44}}));
 });
 const rpc=async args=>{const r=await core('workspace.conversation',args);if(r?.ok===false)throw Error(r.error);return r;};
 try{
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  await click('#dock-home');
  wire.configureModel(config,server.address().port,{models:['orin-lab']});
  await click('#dock-operations');
  const folded=await overlay(false);
  await click('.chat-layer-avatar',folded);
  const chat=await overlay(true);
  const input={selector:'#message:not(:disabled)',surface:chat.id};
  await command({op:'wait',...input,ms:7000});
  const session=await rpc({action:'program',program:'operations'});
  assert.equal(session.contact.name,'Orin');assert.equal(steps.length,0);
  await command({op:'click',...input});
  await command({op:'type',...input,text:'给南山店新建运营区域，用指标显示今日客流 326 人，目标 400 人。再写一个互动库存区块，鲜奶 10 件，咖啡 25 件，给鲜奶入库一件并核对。'});
  await click('#send',chat);
  const id=await wire.waitFor('Orin session',async()=>(await rpc({action:'program',program:'operations'})).session?.id,5000);
  await wire.waitFor('Orin local turn',async()=>{
   if(failure)throw failure;
   const state=await rpc({action:'snapshot',id});
   if(state.agent?.state==='failed')throw Error(state.agent.error||'Orin failed');
   return finished&&state.agent?.state==='completed';
  },24000);
  assert.equal((await rpc({action:'program_open',program:'operations'})).session.id,id);
  await wire.waitFor('Orin display',()=>wire.evaluate(chat,()=>document.querySelector('.program-messages')?.innerText.includes('已为南山店添加今日客流')),6000);
  const chatShot=await picture(chat.id);
  await click('.chat-layer-fold',chat);await overlay(false);
  return {steps,tools,sameSession:true,chatShot};
 }finally{server.closeAllConnections();server.close();}
}

module.exports=async function testOperations(scope){
 const {wire,home,handlers,picture,size}=scope;
 const run=(fn,arg)=>wire.evaluate(home,fn,arg);
 const visible=(selector,text='')=>run(([q,t])=>[...document.querySelectorAll(q)].some(n=>n.checkVisibility()&&n.textContent.includes(t)),[selector,text]);
 const wait=(q,t)=>wire.waitFor(q+' '+(t||''),async()=>{
  const error=await run(()=>document.querySelector('.ops-msg:not([hidden])')?.textContent);
  if(error)throw Error(error);
  return visible(q,t);
 },5500);
 const click=async(q,t='')=>{
  await wait(q,t);
  await run(([q,t])=>[...document.querySelectorAll(q)].find(n=>n.checkVisibility()&&n.textContent.includes(t)).click(),[q,t]);await pause(115);
 };
 const shots={};
 const photo=async name=>{await pause(440);shots[name]=await picture();};
 try{
  const ids=await run(()=>[...document.querySelectorAll('.ops-frame')].map(n=>n.dataset.project));
  assert(!await run(()=>!!document.querySelector('.ops-add,.ops-pick,.ops-empty button,.ops-start button,.ops-zoom .canvas-actions,.ops-frame [data-handle=project]')));
  await photo('before');
  const dragStart=await run(()=>{
   const h=document.querySelector('.ops-project-head').getBoundingClientRect();
   return {x:Math.round(h.left+50),y:Math.round(h.top+h.height/2)};
  });
  const board=async()=>run(async()=>{const r=await window.aieyra.operationsSnapshot({action:'canvas',request:{action:'read'}});return r.board;});
  const before=(await board()).projects[0].x;
  await scope.probe.command({op:'drag',selector:'.ops-frame[data-project="new-api"] .ops-project-head',...dragStart,to:{x:dragStart.x+21,y:dragStart.y+21},ms:260});
  const after=(await board()).projects[0].x;
  assert.equal(before,after,'拖动不应改写运营项目');
  await click('.ops-zoom .canvas-fit');
  const agent=await modelTurn(scope);
  const persisted=await board();
  assert.equal(persisted.projects[0].x,after);
  assert(persisted.projects.some(p=>p.name==='南山店'&&p.widgets.some(w=>w.title==='库存管理')));
  await wait('.ops-grid [data-kind=metric]','326');
  await click('.ops-zoom [aria-label="适应画布"]');
  await photo('agent');
  assert.equal(await run(()=>document.querySelectorAll('.ops-frame').length),ids.length+1);
  const south='.ops-frame[aria-label="南山店"]';
  await wait(south+' .ops-html','鲜奶');
  await wait(south+' .opv-chip','11');
  assert(!await run(()=>!!document.querySelector('.ops-frame .ops-html button,.ops-frame .ops-module-foot .ops-inline,.ops-frame [data-handle=widget]')));
  const project='.ops-frame[data-project="new-api"]',title=project+' .ops-project-head strong';
  const measure=()=>run(([project,south])=>{
   const node=document.querySelector(project),other=document.querySelector(south);
   const box=n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
   return {world:document.querySelector('.ops-world').style.transform,selected:node.hasAttribute('data-canvas-focus'),
    expanded:node.dataset.expanded,project:box(node),other:box(other)};
  },[project,south]);
  const press=()=>scope.probe.command({op:'click',selector:title,ms:100});
  const wheel=(selector,dy)=>scope.probe.command({op:'scroll',selector,dy,ms:260});
  const original=await measure();
  await press();await wheel(title,-96);
  const local=await measure();
  assert(local.selected&&local.expanded==='true'&&local.project[2]>original.project[2],JSON.stringify({original,local}));
  assert.equal(local.world,original.world);
  assert.deepEqual(local.project.slice(0,2),original.project.slice(0,2));
  assert.deepEqual(local.other,original.other,'项目聚焦不得移动相邻项目');
  await photo('projectZoom');
  await press();await wheel(project+' .ops-project-actions [aria-label="刷新本机快照"]',96);
  const global=await measure();
  assert(!global.selected&&global.world!==local.world&&global.expanded==='true',JSON.stringify(global));
  await click('.ops-zoom .canvas-fit');await pause(220);
  const reset=await measure();
  assert.deepEqual(reset,original);
  assert.equal((await board()).revision,persisted.revision,'查看项目不应产生业务写入');
  await click('#dock-home');await click('#dock-operations');await wait(south+' .opv-chip','11');
  await size.set(640);await click('.ops-zoom .canvas-fit');await photo('narrow');
  assert(await run(()=>{
   const q=s=>document.querySelector(s).getBoundingClientRect();
   const r=q('.ops-zoom'),v=q('.ops-viewport'),p=q('.ops-frame[aria-label="南山店"]');
   return p.left>=v.left-1&&p.right<=v.right+1&&r.right<=v.right&&r.left>v.left&&Math.abs(r.bottom-v.bottom)<36;
  }));
  return {agent,manual:false,drag:[before,after],zoom:{original,local,global,reset},shots};
 }finally{size.restore();}
};
