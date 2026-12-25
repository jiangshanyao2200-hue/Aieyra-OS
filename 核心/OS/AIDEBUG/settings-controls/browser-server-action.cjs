'use strict';
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');
const nav=require('../program-navigation.cjs');

module.exports=async function({home,extensions,moduleRuntime,browser,core,config,folder,report,save}){
 const message='我确认登记本机样例，同时查看协作工位和服务器列表。';
 const name='Link 本机样例',seed='保留我写的文字',prefix='帮我添加一台服务器：';
 const observed=[];
 let sample='',finish;
 const fixture=http.createServer(async(req,res)=>{
  if(req.method==='GET'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<title>Navi 本机网页</title><p>本机页面</p>');return;}
  try{
   const chunks=[];for await(const b of req)chunks.push(b);
   const {messages,tools}=JSON.parse(Buffer.concat(chunks));
   const send=reply=>res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:'navi-fixture',choices:[{index:0,message:reply,finish_reason:reply.tool_calls?'tool_calls':'stop'}]}));
   if(!JSON.stringify(messages).includes(message))return send({role:'assistant',content:'就绪'});
   assert.equal(tools.filter(t=>t.function?.name==='toolbox').length,1);
   const steps=[
    ['office-open','office','open'],['stations','office','call',{action:'registry'}],
    ['servers-open','servers','open'],['add','servers','call',{action:'add',confirmed:true,name,host:'127.0.0.1',port:1,user:'fixture'}],
    ['list','servers','call',{action:'list'}]
   ];
   for(const [id,section,action,args] of steps){
    const previous=messages.find(m=>m.role==='tool'&&m.tool_call_id===id);
    if(!previous)return send({role:'assistant',content:null,tool_calls:[{id,type:'function',function:{name:'toolbox',arguments:JSON.stringify({name:'link',section,action,arguments:args})}}]});
    const receipt=JSON.parse(previous.content);
    assert(receipt.ok,JSON.stringify(receipt));
    if(id==='stations')assert(receipt.data.stations.some(s=>s.id==='core'));
    if(id==='add'){sample=receipt.data.server.id;assert(sample);}
    if(id==='list')assert.equal(receipt.data.servers.filter(s=>s.name===name&&s.id===sample).length,1);
    if(!observed.includes(id))observed.push(id);
   }
   finish=()=>send({role:'assistant',content:'本机样例已登记。'});
  }catch(error){report.wireError=error.message;save();res.writeHead(500).end();}
 });
 const call=async p=>{const r=await core('workspace.conversation',p);assert.notEqual(r?.ok,false,r?.error);return r;};
 const draft=async(id,patch)=>evaluate(home,async({id,patch})=>{
  const load=()=>window.aieyra.conversation({action:'draft_shared_load',id});
  const before=await load();
  if(patch!==undefined){const r=await window.aieyra.conversation({action:'draft_shared_save',id,revision:before.revision,draft:{...before.draft,value:patch}});if(r?.ok===false)throw Error(r.error);}
  return (await load()).draft.value;
 },{id,patch});
 try{
  await new Promise(resolve=>fixture.listen(0,'127.0.0.1',resolve));
  configureModel(config,fixture.address().port);
  const parent=await call({action:'program_open',program:'link'}),session=parent.session.id;
  assert.equal(parent.contact.name,'Link');assert.equal((await call({action:'program_open',program:'servers'})).session.id,session);
  assert.notEqual((await call({action:'program_open',program:'browser'})).session.id,session);
  await draft(session,seed);
  await nav.openApp(home,'link');
  const office=await waitFor('协作工位',()=>extensions.contents('link'));await extensions.ready('link');
  await nav.openSection(office,'servers');
  const page=await waitFor('服务器页面',()=>extensions.contents('servers'));await extensions.ready('servers');
  await nav.pointClick(page,'#ask-add');
  await waitFor('嵌入页把草稿交给 Link',async()=>await draft(session)===seed+'\n'+prefix);
  assert(await evaluate(home,()=>document.body.dataset.view.startsWith('servers-')));
  await moduleRuntime.action({module:'servers',action:'detach'});
  const shell=await waitFor('独立窗口绑定 Link',async()=>{
   const s=extensions.window('servers')?.host?.webContents;
   return s&&!s.isDestroyed()&&await evaluate(s,()=>!!document.querySelector('.module-mark')?.onclick)&&s;
  });
  await draft(session,seed+'（独立窗口）');
  await waitFor('独立窗口读取最新草稿',async()=>await evaluate(shell,()=>document.body.dataset.programPage==='servers'));
  await nav.pointClick(page,'#ask-add');
  try{await waitFor('独立页把草稿交给 Link',async()=>await draft(session)===seed+'（独立窗口）\n'+prefix);}
  catch(err){report.draftFailure={saved:await draft(session),shell:await evaluate(shell,()=>({page:document.body.dataset.programPage,notice:document.querySelector('#notice')?.textContent})),state:moduleRuntime.state().modules.servers};throw err;}
  await call({action:'send',id:session,message,request_id:'link-read-and-add'});
  await waitFor('Link 的工具结果出现在服务器页',async()=>{
   if(report.wireError)throw Error(report.wireError);
   return finish&&await evaluate(page,n=>[...document.querySelectorAll('#rows .sv-row strong')].filter(x=>x.checkVisibility()&&x.textContent===n).length===1,name);
  },60000);
  fs.writeFileSync(path.join(folder,'link-servers.png'),(await page.capturePage(undefined,{stayAwake:true})).toPNG());
  assert.equal((await call({action:'snapshot',id:session})).agent.state,'running');finish();
  await waitFor('Link 完成',async()=>(await call({action:'snapshot',id:session})).agent.state==='completed');
  report.actions.push({member:'Link',pages:['link','servers'],sharedSession:session,tools:observed,server:sample,visibleDuringWork:true,attachedDraft:true,detachedDraft:true});save();
 }finally{fixture.closeAllConnections();await new Promise(resolve=>fixture.close(resolve));}
};
