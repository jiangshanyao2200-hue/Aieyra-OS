'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {once}=require('node:events');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {configuredModel,bindModel,createStreamAudit}=require('../gemini-home.cjs');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const gateway=require('../../Contracts/official-services.json').gateway;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Only the isolated desktop knows this process's loopback token. The stored
// gateway credential stays in memory and only travels to its configured origin.
async function connect(config,report,save){
 const selected=configuredModel(process.env.AIEYRA_DEMO_SOURCE_CONFIG,'');
 const stream=selected.profile.parameters?.stream!==false;
 const token=randomUUID(),endpoint=selected.protocol==='responses'?'/responses':'/chat/completions';
 report.model=selected.profile.model;report.protocol=selected.protocol;report.stream=stream;report.timeoutSeconds=selected.timeoutSeconds;report.requests=[];
 const server=http.createServer(async(req,res)=>{
  try{
   if(req.method!=='POST'||req.url!=='/v1'+endpoint||req.headers.authorization!=='Bearer '+token){
    res.writeHead(403).end();return;
   }
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const bytes=Buffer.concat(chunks),body=JSON.parse(bytes),messages=body.input||body.messages;
   assert.equal(body.model,selected.profile.model);assert.equal(body.stream===true,stream);
   const fixed=JSON.stringify(messages.filter(m=>m.role==='system'||m.role==='developer'))+String(body.instructions||'');
   const row={tools:body.tools?.map(t=>t.name||t.function?.name),cota:fixed.includes('你是 Cota'),vaya:fixed.includes('你是Vaya'),
    roleEvidence:fixed.includes('独立复验')||fixed.includes('独立验证'),started:new Date().toISOString()};
   report.requests.push(row);save();
   const controller=new AbortController();
   res.on('close',()=>{if(!res.writableFinished)controller.abort();});
   const response=await fetch(gateway+endpoint,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+selected.key,'Content-Type':'application/json'},
    body:bytes,signal:AbortSignal.any([controller.signal,AbortSignal.timeout((selected.timeoutSeconds+5)*1000)])});
   row.status=response.status;
   if(stream&&response.ok){
    assert.match(response.headers.get('content-type')||'',/^text\/event-stream/i);
    const elapsed=()=>Date.now()-Date.parse(row.started),audit=createStreamAudit(selected.protocol==='responses',elapsed);
    res.writeHead(200,{'Content-Type':'text/event-stream'});res.flushHeaders();
    for await(const chunk of response.body){
     if(row.firstBytesMs===undefined){row.firstBytesMs=elapsed();save();}
     audit.push(chunk);
     if(!res.write(chunk))await once(res,'drain',{signal:controller.signal});
    }
    const result=audit.finish();row.providerId=result.id;row.calls=result.calls;
    row.inputTokens=result.usage?.input_tokens??result.usage?.prompt_tokens;row.outputTokens=result.usage?.output_tokens??result.usage?.completion_tokens;
    row.completedMs=elapsed();save();res.end();return;
   }
   const data=Buffer.from(await response.arrayBuffer());
   if(response.ok){
    const result=JSON.parse(data),output=result.output||result.choices?.[0]?.message?.tool_calls||[];
    row.providerId=result.id;row.calls=output.filter(item=>item.type==='function_call'||item.type==='function').map(item=>item.name||item.function?.name);
    row.inputTokens=result.usage?.input_tokens??result.usage?.prompt_tokens;row.outputTokens=result.usage?.output_tokens??result.usage?.completion_tokens;
   }
   save();res.writeHead(response.status,{'Content-Type':'application/json'}).end(data);
  }catch(error){report.transportError=String(error.cause?.code||error.name);save();if(!res.destroyed){if(res.headersSent)res.destroy();else res.writeHead(502).end();}}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 try{bindModel(config,'http://127.0.0.1:'+server.address().port+'/v1',token,selected,{stream,timeoutSeconds:selected.timeoutSeconds});}
 catch(error){server.close();throw error;}
 return async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));};
}
async function send(page,text){
 await waitFor('visible input',()=>evaluate(page,()=>document.getElementById('message')?.checkVisibility()&&!document.getElementById('message').disabled));
 await evaluate(page,value=>{const field=document.getElementById('message');field.focus();field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},text);
 await waitFor('ready to send',()=>evaluate(page,()=>!document.getElementById('send').disabled));
 await evaluate(page,()=>document.getElementById('send').click());
}
// Each model/tool round has its own connection budget. Stop a stalled
// exercise, while allowing a task with fresh receipts to reach delivery.
async function waitForWork(label,report,read){
 let progress='',lastChange=Date.now();
 return waitFor(label,async()=>{
  const last=report.requests.at(-1);
  const signature=[report.requests.length,last?.firstBytesMs,last?.completedMs,last?.providerId,report.exchange?.length].join('/');
  if(signature!==progress){lastChange=Date.now();progress=signature;}
  if(Date.now()-lastChange>(report.timeoutSeconds+30)*1000)throw Error('No progress waiting for '+label);
  return read();
 },25*60*1000);
}
async function eyraWeb({home,core,browser,moduleRuntime,folder,report,save,project}){
 const directory=path.join(project,'Desktop'),file=path.join(directory,'today.html');
 fs.mkdirSync(directory,{recursive:true});
 const instructions=[
  '请直接在当前工作目录的 Desktop 文件夹创建 today.html，这是我本次测试用的桌面。做一张离线可打开的阅读清单，网页标题和主标题均为“今晚读什么”，有一个“读完了”按钮，点击后页面显示“已读”。做好后在聊天里交给我预览。',
  '请在原来的 Desktop/today.html 上修改，把网页标题和主标题都改成“周末书单”，保留刚才的按钮和效果，改好后把它交给我打开。'
 ];
 report.turns=[];
 for(let turn=0;turn<instructions.length;turn++){
  await moduleRuntime.action({module:'home',action:'open'});
  await waitFor('home chat ready',()=>evaluate(home,()=>{
   if(document.body.dataset.view!=='home'){document.getElementById('dock-home')?.click();return false;}
   if(document.body.dataset.chatExpanded!=='true'){
    const row=document.querySelector('#home-inbox [data-key="eyra"]');
    if(row?.checkVisibility())row.click();else if(document.querySelector('.chat-layer-avatar')?.checkVisibility())document.querySelector('.chat-layer-avatar').click();
    return false;
   }
   return document.body.dataset.chatTransition==='idle'&&document.getElementById('status-anchor')?.dataset.ready==='true'&&document.getElementById('message')?.checkVisibility();
  }));
  const input=instructions[turn],title=turn?'周末书单':'今晚读什么',begin=report.requests.length;
  await send(home,input);
  await waitFor('Eyra user message received',async()=>{
   const snap=await core('workspace.snapshot',{});
   const received=snap.messages?.find(m=>m.from==='user'&&m.text===input);
   if(received){report.actions.push({turn:turn+1,userMessage:received.id,session:snap.session_id});save();}
   return received;
  },12000);
  const answer=await waitForWork('Eyra completion',report,async()=>{
   const snap=await core('workspace.snapshot',{}),user=snap.messages?.find(m=>m.from==='user'&&m.text===input);
   if(!user)return null;
   const matrix=snap.roles?.find(r=>r.role==='matrix');
   if(['failed','interrupted','timed_out','cancelled'].includes(matrix?.state))throw Error('Eyra turn '+matrix.state+': '+(matrix.error||matrix.failure?.title||''));
   return snap.messages?.find(m=>m.from==='matrix'&&m.turn_id===user.id&&m.state==='completed');
  });
  const artifact=answer.artifacts?.find(a=>a.path.replaceAll('\\','/')==='Desktop/today.html');
  assert(artifact,'response has no previewable HTML artifact');
  const bytes=fs.readFileSync(file),hash=createHash('sha256').update(bytes).digest('hex');
  assert(bytes.toString('utf8').includes(title));
  if(turn)assert.notEqual(hash,report.turns[0].sha256);
  const chip=await waitFor('HTML chip in this reply',()=>evaluate(home,id=>{
   const entry=[...document.querySelectorAll('.chat-entry')].find(n=>n.dataset.id===id||n.dataset.snapshotId===id);
   const chip=(entry||document.querySelector('#conversation')).querySelectorAll('.artifact-chip[data-kind="html"] .artifact-open');
   const button=[...chip].findLast(b=>b.checkVisibility()&&b.innerText.includes('today.html'));
   if(!button)return null;button.click();return button.innerText;
  },answer.id));
  report.actions.push({turn:turn+1,chip,bytes:bytes.length,sha256:hash});save();
  const page=await waitFor('artifact browser tab',async()=>{
   const error=await evaluate(home,()=>document.querySelector('.artifact-chip.missing')?.dataset.tip);
   if(error)throw Error('打开聊天产物：'+error);
   const target=browser.captureTarget()?.contents;return target?.getURL().includes('.artifact.aieyra.invalid/today.html')&&target;
  });
  // An already-open artifact tab may retain the old document after a new delivery.
  const rendered=await waitFor('newly delivered page title',()=>evaluate(page,title=>{
   const heading=document.querySelector('h1'),button=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('读完了'));
   if(document.title!==title||heading?.innerText!==title||!button?.checkVisibility())return null;
   button.click();return {title:document.title,heading:heading.innerText,read:document.body.innerText.includes('已读')};
  },title),7000);
  assert(rendered.read);assert(report.requests.length>begin);
  report.turns.push({answer:answer.text,artifact,chip,sha256:hash,bytes:bytes.length,rendered,requests:report.requests.length-begin});
  fs.writeFileSync(path.join(folder,'eyra-web-'+(turn+1)+'.png'),(await page.capturePage(undefined,{stayAwake:true})).toPNG());save();
 }
}
async function coding({home,extensions,core,project,folder,report,save}){
 const source=path.join(project,'reading.ps1'),wrong='function Get-Remaining($total, $read) {\n  return $total + $read\n}\n';
 fs.writeFileSync(source,wrong,{flag:'wx'});
 const check=async args=>{const result=await core('workspace.conversation',args);if(result.ok===false)throw Error(result.error);return result;};
 await evaluate(home,()=>document.getElementById('dock-coding').click());
 const page=await waitFor('Coding page',()=>extensions.contents('coding'));await extensions.ready('coding');
 await waitFor('bound input',()=>evaluate(page,()=>!!document.getElementById('message')&&!document.getElementById('message').disabled&&!!document.getElementById('send')));
 const {binding}=await check({action:'program',program:'coding'});
 await check({action:'coding_project',operation:'open',root:project,expected_revision:0});
 await waitFor('expanded input',()=>evaluate(page,()=>{
  if(document.body.dataset.chatTransition!=='idle')return false;
  if(document.body.dataset.chatExpanded==='false'){document.querySelector('.chat-layer-avatar')?.click();return false;}
  return document.querySelector('#message')?.checkVisibility();
 }));
 const input='reading.ps1 算剩余本数时把读完的也加进去了。我有 9 本，已读 4 本，应该剩 5 本。请 Cota 和 Vaya 一起处理，一位先定位，另一位修改，再请定位的人独立复核原例和零本已读的情况。用当前目录完成，最后告诉我结果。';
 await send(page,input);
 report.members=binding.members.map(({role,session_id})=>({role,session_id}));
 const complete=await waitForWork('Cota handoff after Vaya review',report,async()=>{
  const g=await check({action:'group',id:binding.scope_id});
  const rows=g.messages.filter(m=>m.kind!=='brief'&&m.from!=='system');
  const changes=rows.map(({name,text,seq})=>({name,text,seq}));
  if(report.exchange?.length!==changes.length){report.exchange=changes;save();}
  const failed=g.members.find(m=>['failed','interrupted','timed_out','cancelled','persistence_failed'].includes(m.state));
  if(failed)throw Error([failed.name,failed.state,failed.error||failed.failure?.title].filter(Boolean).join(' '));
  const last=rows.at(-1);
  return rows.filter(m=>m.name==='Vaya').length>=2&&last?.name==='Cota'&&!last.mentions?.length&&g.members.every(m=>m.state==='idle')&&g;
 });
 const ops=await evaluate(page,()=>window.aieyraApp.invoke({action:'terminal'}));
 report.operations=ops.items.map(({member,tool,action,state,generation,command,call_id,started_at})=>({member,tool,action,state,generation,command,call_id,started_at}));
 assert.equal(new Set(report.members.map(m=>m.session_id)).size,2);
 const repair=ops.items.findIndex(r=>r.member==='cota'&&r.tool==='apply_patch'&&r.state==='completed');
 assert(repair>=0,'Cota must apply the repair');
 // Multiple group handoffs can belong to one running generation. Use the
 // merged chronology and original process outputs, as the Coding UI does.
 const evidence=[];
 for(const [index,item] of ops.items.entries()){
  if(item.member!=='vaya'||!['terminal','exec_command','read_shell_output','write_stdin'].includes(item.tool)||item.state!=='completed')continue;
  const result=await check({action:'group_terminal_read',group_id:binding.scope_id,member_id:binding.members.find(m=>m.role==='vaya').session_id,
   call_id:item.call_id,receipt_generation:item.generation,offset:0});
  if(result.result?.exit_code===0)evidence.push({before:index<repair,call:item.call_id,output:result.result.output||result.result.terminal_output||''});
 }
 report.vayaEvidence=evidence;save();
 assert(evidence.some(r=>r.before&&(/\$total\s*\+\s*\$read/i.test(r.output)||/\b13\b/.test(r.output))),'Vaya must locate the original fault');
 const reviewed=evidence.filter(r=>!r.before).map(r=>r.output).join('\n');
 assert.match(reviewed,/\b5\b/,'Vaya must run the original case after the repair');
 assert.match(reviewed,/\b9\b/,'Vaya must run the unread case after the repair');
 const actual=fs.readFileSync(source,'utf8');assert.notEqual(actual,wrong);
 const {execFileSync}=require('node:child_process');
 const values=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','. .\\reading.ps1; Get-Remaining 9 4; Get-Remaining 9 0'],{cwd:project,encoding:'utf8',windowsHide:true}).trim().split(/\s+/);
 assert.deepEqual(values,['5','9']);report.readback=values;report.completedSeq=complete.seq;
 await delay(450);fs.writeFileSync(path.join(folder,'coding-gateway.png'),(await page.capturePage()).toPNG());save();
}
module.exports=async function(context){
 const {report,config,save}=context;
 const project=path.join(path.dirname(config),'Project');fs.mkdirSync(project,{recursive:true});
 const close=await connect(config,report,save);
 try{await (report.part==='eyra-web'?eyraWeb:coding)({...context,project});}
 catch(error){
  const snap=await context.core('workspace.snapshot',{}).catch(()=>({}));
  report.homeFailure={ready:snap.ready,status:snap.status,session:snap.session_id,messages:snap.messages?.map(m=>({from:m.from,state:m.state,turn:m.turn_id})),
   browser:context.browser.status(),screen:await evaluate(context.home,()=>({view:document.body.dataset.view,ready:document.getElementById('status-anchor')?.dataset.ready,
    draft:document.getElementById('message')?.value.length,dialogs:[...document.querySelectorAll('dialog[open]')].map(n=>n.id),
    notice:document.querySelector('.send-recovery:not([hidden]),#toast:not([hidden])')?.innerText})).catch(()=>null)};
  save();throw error;
 }
 finally{await close();}
};
