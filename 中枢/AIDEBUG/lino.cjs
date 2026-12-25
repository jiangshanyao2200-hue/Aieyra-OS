'use strict';
// AI-CHAIN: link.canvas -> desktop.ipc | Lino, via the same isolated program shell as Sera. | link | link.lino, link.search, link.development
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {configureModel,evaluate,waitFor}=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');

module.exports=async function({home,extensions,core,config,folder,report,save,embedded=false}){
 assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO);
 assert.equal(process.env.AIEYRA_LINO_SEARCH_REPLAY,'1');
 const model='lino-local',marker=randomUUID().slice(0,8);
 const expected=['apply_patch','grep_search','link_query','read_file','terminal','toolbox','verify','view_image'];
 const rpc=async p=>{const r=await core('workspace.conversation',p);if(r?.ok===false)throw Error(r.error);return r;};
 const session=()=>rpc({action:'program_open',program:'link'});
 const capture=async(wc,name)=>fs.writeFileSync(path.join(folder,name+'.png'),(await wc.capturePage(undefined,{stayAwake:true})).toPNG());
 const phase=value=>{report.phase=value;save();};
 let id,steps,pending,done,problem,turn=0,pulses=0;
 const step=(name,args,accept)=>({name,args,accept,id:'link_'+randomUUID().replaceAll('-','')});
 const pulse=()=>step('link_query',{action:'pulse'},r=>{
   for(const k of ['stations','claims','issues','pending'])assert(Number.isInteger(r[k]),'缺少工位计数 '+k);
   assert(!r.office_id&&!r.origin);pulses++;
 });
 function respond({messages,tools}){
   if(!steps||!messages?.some(m=>m.role==='user'&&JSON.stringify(m.content).includes(marker)))return {content:'隔离回放'};
   const names=tools.map(d=>d.function?.name||d.name);
   assert.deepEqual(names,expected);
   assert(!JSON.stringify(messages).includes('section: core_link_catalog'));
   report.tools=names;report.requests=(report.requests||0)+1;
   if(turn===3)assert(messages.some(m=>m.role==='assistant'&&JSON.stringify(m.content??'').includes('上次查询已完成')),'原会话历史丢失');
   if(pending){
     const receipt=messages.findLast(m=>m.role==='tool'&&m.tool_call_id===pending.id);
     assert(receipt,'缺少 '+pending.name+' 的原回执');
     const value=JSON.parse(receipt.content);
     assert(value.ok!==false&&!value.error,pending.name+' '+(value.error?.message||value.state));
     pending.accept(value);
     report.actions.push({turn,tool:pending.name,ok:true});
     pending=null;save();
   }
   if(!steps.length){done=true;return {content:['','上次查询已完成','仅验证了隔离候选','已重新查询未决项'][turn]};}
   pending=steps.shift();
   phase('Lino · '+pending.name);
   return {content:null,tool_calls:[{id:pending.id,type:'function',function:{name:pending.name,arguments:JSON.stringify(pending.args)}}]};
 }
 const server=http.createServer(async(req,res)=>{
   if(req.method!=='POST'||req.url!=='/v1/chat/completions'){res.writeHead(404).end();return;}
   let reply;
   try{
     const chunks=[];for await(const b of req)chunks.push(b);
     reply=respond(JSON.parse(Buffer.concat(chunks)));
   }catch(e){problem=e;reply={content:'停止检查'};}
   res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:randomUUID(),model,
    choices:[{index:0,message:{role:'assistant',...reply},finish_reason:reply.tool_calls?'tool_calls':'stop'}]}));
 });
 async function send(text,queue){
   turn++;steps=queue;pending=null;done=false;
   phase(text);
   await rpc({action:'send',id,message:marker+' '+text,request_id:randomUUID()});
   await waitFor(text,async()=>{
     if(problem)throw problem;
     const r=await rpc({action:'snapshot',id});
     if(r.agent?.state==='failed')throw Error('Lino '+r.agent.error);
     return done&&r.agent?.state==='completed';
   },65000);
   steps=null;
   assert.equal((await session()).session?.id,id);
 }
 try{
   await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
   configureModel(config,server.address().port,{models:[model]});
   phase('内嵌 Link 和临时办公室');
   if(!embedded){
     await waitFor('首页',()=>evaluate(home,()=>document.getElementById('dock-link')?.checkVisibility()),10000);
     await evaluate(home,()=>document.getElementById('dock-link').click());
   }
   const pane=await waitFor('内嵌 Link',()=>extensions.contents('link'),38000);
   await extensions.ready('link');
   await waitFor('画布就绪',()=>evaluate(pane,()=>!!document.querySelector('.seat[data-program=link]')),18000);
   const origin=new URL(pane.getURL());
   assert.equal(origin.hostname,'127.0.0.1');assert(!['17932','17935','17936'].includes(origin.port));
   const first=await session();id=first.session?.id;
   assert(id&&first.contact.name==='Lino','未绑定 Lino');
   const desks=()=>evaluate(pane,()=>[...document.querySelectorAll('.seat[data-program]')].map(n=>n.dataset.program).sort());
   const before=await desks();assert(before.includes('link'));
   await evaluate(pane,()=>{
     window.__linoProbe=[];
     const seen=new MutationObserver(()=>{
       const tag=document.querySelector('.lino-feedback text:not(:empty)')?.textContent;
       if(tag&&window.__linoProbe.at(-1)!==tag)window.__linoProbe.push(tag);
     });
     seen.observe(document.body,{childList:true,subtree:true});
   });
   await send('看工位状态',[pulse()]);
   await send('在历史练习副本里修复并验证搜索问题',[
     step('grep_search',{query:'if(scroll)'},r=>assert(r.matches.some(m=>m.text.includes('void 0')))),
     step('read_file',{path:'station-search.mjs',start_line:23,end_line:32},r=>assert(r.content.includes('if(scroll)void 0;'))),
     step('apply_patch',{patch:"*** Begin Patch\n*** Update File: station-search.mjs\n@@\n-    if(scroll)void 0;\n+    if(scroll)target.scrollIntoView({block:'nearest'});\n*** End Patch"},r=>assert.equal(r.state,'applied')),
     step('verify',{check:'link.search'},r=>{
       assert.equal(r.state,'verified_preview');assert.equal(r.base_visible,false);assert.equal(r.candidate_visible,true);
       assert.notEqual(r.baseline,r.candidate);report.proof=r;
     })
   ]);
   // The canvas coalesces steps on its three-second office refresh. Observe
   // verification before the next question can replace the latest label.
   phase('核对验收步骤');
   await waitFor('验收回执到达画布',()=>evaluate(pane,()=>window.__linoProbe?.includes('Lino · 验收 ✓')),11500);
   await capture(pane,'lino-verified');
   await send('刚才有哪些未决项',[pulse()]);
   assert.equal(pulses,2);
   assert.deepEqual(await desks(),before);
   report.feedback=await waitFor('追问回执到达画布',()=>evaluate(pane,()=>{
     const seen=window.__linoProbe||[];
     const verified=seen.indexOf('Lino · 验收 ✓');
     return verified>=0&&seen.lastIndexOf('Lino · 态势 ✓')>verified?seen:null;
   }),11500);
   await waitFor('清理反馈',()=>evaluate(pane,()=>!document.querySelector('.lino-feedback')),7000);
   // The search repair above is confined to the maintenance fixture. Verify
   // the actual host stayed on the same seats and exposes only the public feed.
   phase('维护预览隔离，原工位与只读项目动态仍可操作');
   assert(await evaluate(pane,()=>{
     if(document.querySelector('#find-station,#station-search,#station-query'))return false;
     const seat=document.querySelector('.seat[data-program=link]');
     const open=document.querySelector('.zoom-tools .link-corner-actions #open-share');
     if(!seat||!open||open.hidden||open.disabled)return false;
     seat.focus({preventScroll:true});
     if(document.activeElement!==seat)return false;
     if(!document.querySelector('#station-board:popover-open'))open.click();
     return true;
   }),'维护预览不能在原画布复活搜索或破坏键盘定位');
   await waitFor('公开动态可查',()=>evaluate(pane,()=>{
     const board=document.querySelector('#station-board:popover-open');
     if(!board||board.querySelector('textarea,input,form,[contenteditable=true],#share-issue,#share-compose,#share-send'))return false;
     const list=board.querySelector('#share-list');
     if(!list?.querySelector('.feed-row,.feed-empty'))return false;
     list.focus({preventScroll:true});
     return document.activeElement===list&&list.scrollWidth<=list.clientWidth+1;
   }),7500);
   await capture(pane,'lino-project-feed');
   await evaluate(pane,()=>document.getElementById('station-board').hidePopover());
   assert.deepEqual(await desks(),before);
   report.publicFeed=true;
   report.sameSession=true;report.desks=before.length;report.queries=pulses;phase('完成');
 }finally{server.closeAllConnections();server.close();}
};
