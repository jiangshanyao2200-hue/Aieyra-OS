'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const cfg=require('../../Client/Desktop/src/config.cjs');
const pool=require('../../Client/Desktop/src/model-pool.cjs');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');

const simple='把今天的项目说明写入 note.txt，内容是“开始记账”。';
const simpleDone='说明已经写好了。';
const problem='结账时含税金额算错了。请找出原因，修正并复验。';
const investigate='@Vaya 请在 price.ps1 复现 100 元加 8% 税的结果，告诉我原因。';
const diagnosis='@Cota 实测结果是 8，price.ps1 只返回税额，遗漏了本金。';
const review='@Vaya 我已经补上本金，请用原例和零税率各核对一次。';
const verified='@Cota 两个金额已分别读回 108 和 100。';
const done='含税金额已修好。100 元按 8% 税率结账是 108 元，零税率是 100 元。';
const initial='function Get-Total($amount, $rate) {\n    return $amount * $rate\n}\n';
const corrected=initial.replace('$amount * $rate','$amount * (1 + $rate)');
const tool=(id,name,args)=>({role:'assistant',content:null,tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const reply=content=>({role:'assistant',content});
const terminal=(id,cmd)=>tool(id,'terminal',{action:'exec',shell:'powershell',login:false,cmd});

module.exports=async function({home,extensions,moduleRuntime,core,config,folder,report,save}){
 const directory=path.join(path.dirname(config),'Project');
 const price=path.join(directory,'price.ps1');
 fs.mkdirSync(directory,{recursive:true});
 fs.writeFileSync(price,initial,{flag:'wx'});
 const requests=[],visible=[],unhandled=[];
 Object.assign(report,{modelSource:'scripted loopback HTTP',requests,visible});
 let page;
 async function stage(call,role){
  if(call==='verify'){
   const window=extensions.window('coding').owner;
   window.setMinimumSize(440,480);window.setContentSize(496,700);
   await waitFor('narrow Coding page',async()=>{
    const cssWidth=await evaluate(page,()=>innerWidth);
    report.narrow={contentWidth:window.getContentSize()[0],cssWidth,zoom:page.getZoomFactor()};save();
    return cssWidth<=625;
   },5000);
   await evaluate(page,()=>document.querySelector('.chat-layer-fold').click());
   await waitFor('folded Coding',()=>evaluate(page,()=>document.body.dataset.chatExpanded==='false'&&document.body.dataset.chatTransition==='idle'));
  }
  const row=await waitFor('visible '+role+' operation '+call,()=>evaluate(page,({call,role})=>{
   const pane=[...document.querySelectorAll('#stage .projection-pane')].find(node=>node.dataset.call?.endsWith(':'+call)&&node.checkVisibility());
   const header=pane?.querySelector('.stage-head');
   const ring=header?.querySelector('.role-ring');
   if(!ring||!header.innerText.includes(role))return null;
   const box=pane.getBoundingClientRect(),input=document.querySelector('#bottom-bar').getBoundingClientRect();
   const folded=document.body.dataset.chatExpanded==='false',mini=document.querySelector('.chat-layer-mini').getBoundingClientRect();
   return {call,receipt:pane.dataset.call,role,kind:pane.dataset.kind,ring:ring.dataset.role,heading:header.innerText,
    width:box.width,height:box.height,windowWidth:innerWidth,ringWidth:ring.getBoundingClientRect().width,folded,
    gap:folded?Math.max(mini.top-box.bottom,box.top-mini.bottom,mini.left-box.right,box.left-mini.right):input.top-box.bottom};
  },{call,role}),9500);
  assert.equal(row.ring,role==='Vaya'?'project':'execution');
  assert(row.width>100&&row.height>40&&row.ringWidth<=32&&row.gap>=0,JSON.stringify(row));
  visible.push(row);save();
  const shot=await page.capturePage(undefined,{stayAwake:true});
  fs.writeFileSync(path.join(folder,call+'.png'),shot.toPNG());
  if(row.folded)await evaluate(page,()=>document.querySelector('.chat-layer-avatar').click());
 }
 async function respond(body){
  const actor=body.model,messages=body.messages,latestUser=messages.findLast(m=>m.role==='user'&&!String(m.content).startsWith('[Aieyra runtime context]'));
  const latest=JSON.stringify(latestUser?.content||'');
  const ids=messages.filter(m=>m.role==='tool').map(m=>m.tool_call_id);
  const last=messages.findLast(m=>!String(m.content).startsWith('[Aieyra runtime context]')),tools=body.tools?.map(t=>t.function.name)||[];
  const systems=JSON.stringify(messages.filter(m=>m.role==='system'));
  const facts={actor,ids,tools,rolePrompt:systems.includes(actor==='Vaya'?'调查':'开发'),lastUser:latest.slice(0,750)};
  requests.push(facts);save();
  assert(['Cota','Vaya'].includes(actor),actor);
  assert(facts.rolePrompt,'missing role instructions for '+actor);
  assert(tools.includes('group')&&tools.includes('terminal'),'missing member tools');
  const receipt=id=>messages.findLast(m=>m.role==='tool'&&m.tool_call_id===id);
  const currentReceipt=id=>last.role==='tool'&&last.tool_call_id===id;
  if(actor==='Cota'){
   assert(tools.includes('apply_patch'));
   assert(!ids.includes('locate')&&!ids.includes('verify'),'Vaya private tool receipts crossed sessions');
   if(currentReceipt('note')){
    assert.equal(fs.readFileSync(path.join(directory,'note.txt'),'utf8').trim(),'开始记账');
    await stage('note','Cota');return reply(simpleDone);
   }
   if(currentReceipt('repair')){
    assert.equal(fs.readFileSync(price,'utf8').replaceAll('\r\n','\n').trimEnd(),corrected.trimEnd());
    await stage('repair','Cota');return reply(review);
   }
   if(latest.includes(verified)){assert(receipt('repair'));return reply(done);}
   if(latest.includes(diagnosis))return tool('repair','apply_patch',{patch:'*** Begin Patch\n*** Update File: price.ps1\n@@\n-    return $amount * $rate\n+    return $amount * (1 + $rate)\n*** End Patch'});
   if(latest.includes(problem))return reply(investigate);
   if(latest.includes(simple))return tool('note','apply_patch',{patch:'*** Begin Patch\n*** Add File: note.txt\n+开始记账\n*** End Patch'});
  }else{
   assert(!ids.includes('repair')&&!ids.includes('note'),'Cota private tool receipts crossed sessions');
   if(currentReceipt('locate')){
    assert.match(JSON.stringify(last.content),/before=8\b/);
    await stage('locate','Vaya');return reply(diagnosis);
   }
   if(currentReceipt('verify')){
    assert.match(JSON.stringify(last.content),/after=108,100\b/);
    assert(receipt('locate'),'investigation history missing from review');
    await stage('verify','Vaya');return reply(verified);
   }
   if(latest.includes(review))return terminal('verify','. .\\price.ps1\n"after={0},{1}" -f (Get-Total 100 0.08),(Get-Total 100 0)');
   if(latest.includes(investigate))return terminal('locate','. .\\price.ps1\n"before={0}" -f (Get-Total 100 0.08)');
  }
  throw Error('Unexpected input for '+actor+': '+latest.slice(-350)+' / '+ids.join(','));
 }
 const server=http.createServer(async(req,res)=>{
  try{
   assert.equal(req.url,'/v1/chat/completions');
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const body=JSON.parse(Buffer.concat(chunks).toString('utf8')),message=await respond(body);
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({id:'coding-'+requests.length,object:'chat.completion',model:body.model,
    choices:[{index:0,message,finish_reason:message.tool_calls?'tool_calls':'stop'}],usage:{prompt_tokens:256,completion_tokens:40,total_tokens:296}}));
  }catch(e){
   unhandled.push(e.message);
   if(page)report.failureState=await evaluate(page,async()=>({url:location.href,body:{...document.body.dataset},
    stage:document.getElementById('stage')?.outerHTML.slice(0,2200),chat:document.getElementById('chat')?.innerText.slice(-400),
    operations:(await window.aieyraApp.invoke({action:'terminal'})).items?.map(({call_id,member,state,generation})=>({call_id,member,state,generation}))})).catch(()=>null);
   save();res.writeHead(400).end(JSON.stringify({error:{message:e.message}}));
  }
 });
 const conversation=async args=>{
  const value=await core('workspace.conversation',args);
  if(value.ok===false)throw Error(value.error);return value;
 };
 async function send(text){
  await waitFor('expanded Coding input',()=>evaluate(page,()=>{
   if(document.body.dataset.chatTransition!=='idle')return false;
   if(document.body.dataset.chatExpanded!=='true'){document.querySelector('.chat-layer-avatar')?.click();return false;}
   return document.getElementById('message')?.checkVisibility()&&!document.getElementById('send')?.disabled;
  }));
  await evaluate(page,text=>{
   const input=document.getElementById('message');input.focus();input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('send').click();
  },text);
 }
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  configureModel(config,server.address().port);
  const loaded=cfg.load(config),s=pool.migrate(loaded.settings);
  for(const [role,key] of [['Cota','execution_profile'],['Vaya','vision_profile']]){
   const id='coding-'+role.toLowerCase();
   s.api_profiles.push({...s.api_profiles[0],id,model:role,name:role});s[key]=id;
  }
  cfg.save(config,pool.synchronize(s),loaded.version);
  await waitFor('dock',()=>evaluate(home,()=>document.getElementById('dock-coding')?.onclick!=null));
  await evaluate(home,()=>document.getElementById('dock-coding').click());
  page=await waitFor('Coding page created',()=>extensions.contents('coding'));
  await extensions.ready('coding');page.setBackgroundThrottling(false);
  await waitFor('Coding composer',()=>evaluate(page,()=>document.getElementById('message')?.checkVisibility()&&!document.getElementById('message').disabled));
  await conversation({action:'coding_project',operation:'open',root:directory,expected_revision:0});
  const {binding}=await conversation({action:'program',program:'coding'});
  assert.equal(binding.project.root,directory);
  assert.deepEqual(binding.members.map(m=>m.role),['cota','vaya','aria']);
  assert.equal(new Set(binding.members.map(m=>m.session_id)).size,3);
  assert.equal(requests.length,0,'opening Coding called a model');
  report.members=binding.members.map(({role,session_id,model_id})=>({role,session_id,model_id}));
  async function waitForReply(message){
   return waitFor('group delivery '+message,async()=>{
    if(unhandled.length)throw Error(unhandled[0]);
    const g=await conversation({action:'group',id:binding.scope_id});
    return g.messages.some(m=>m.text===message)&&g;
   },60000);
  }
  await send(simple);await waitForReply(simpleDone);
  assert(requests.every(r=>r.actor==='Cota'));
  report.soloRequests=requests.length;
  await require('./coding-portrait.cjs')(page,report,save);
  const {pointClick}=require('../program-navigation.cjs');
  const {captureWindow}=require('../window-contrast.cjs');
  const dock='#dock-coding',view=extensions.window('coding'),owner=view.owner;
  const draft=report.portrait.restored.draft;
  const readDraft=()=>evaluate(page,()=>document.querySelector('#message').value);
  const waitAttached=()=>waitFor('Coding attached and visible',()=>
   extensions.window('coding')===view&&!view.host&&view.view.getVisible());
  for(let pass=0;pass<3;pass++){
   await pointClick(home,'#dock-home');
   await waitFor('Coding hidden while on Home',()=>!view.view.getVisible());
   await pointClick(home,dock);await waitAttached();
   assert.equal(await readDraft(),draft);
  }
  await moduleRuntime.action({module:'coding',action:'detach'});
  const detached=view.host;assert(detached&&!detached.isDestroyed());
  assert.equal(extensions.contents('coding'),page);assert.equal(await readDraft(),draft);
  await pointClick(home,dock);await waitAttached();
  assert(detached.isDestroyed());assert.equal(extensions.contents('coding'),page);assert.equal(await readDraft(),draft);
  const originalSize=owner.getContentSize(),originalMinimum=owner.getMinimumSize();
  try{
   owner.setMinimumSize(440,480);
   for(const [name,width] of [['wide',1180],['narrow',620]]){
    owner.setContentSize(width,720);
    await waitFor(name+' Coding viewport',()=>Math.abs(view.view.getBounds().width-owner.getContentSize()[0])<3);
    await evaluate(page,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await captureWindow(owner,path.join(folder,`coding-return-${name}.png`));
   }
  }finally{owner.setContentSize(...originalSize);owner.setMinimumSize(...originalMinimum);}
  report.draftNavigation={switches:3,detached:true,reattached:true,sameRenderer:true,draftPreserved:true};save();
  await send(problem);const group=await waitForReply(done);
  const exchange=group.messages.filter(m=>[problem,investigate,diagnosis,review,verified,done].includes(m.text));
  assert.deepEqual(exchange.map(m=>m.text),[problem,investigate,diagnosis,review,verified,done]);
  assert.deepEqual(exchange.map(m=>m.name),['你','Cota','Vaya','Cota','Vaya','Cota']);
  report.exchange=exchange.map(({name,text,seq})=>({name,text,seq}));
  const final=await waitFor('rendered handoff and finished stage',()=>evaluate(page,done=>{
   const chat=document.getElementById('chat'),stage=document.getElementById('stage');
   return chat.innerText.includes(done)&&stage.hidden&&{text:chat.innerText,stage:stage.dataset.motionState};
  },done));
  assert(!final.text.includes('after=108,100'),'terminal output appeared twice');
  report.chat=final;save();
  fs.writeFileSync(path.join(folder,'coding-chat.png'),(await page.capturePage(undefined,{stayAwake:true})).toPNG());
 }finally{
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  report.fixtureErrors=unhandled;save();
 }
};
