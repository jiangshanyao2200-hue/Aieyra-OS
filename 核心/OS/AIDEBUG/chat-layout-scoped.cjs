'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {evaluate,waitFor,configureModel}=require('./desktop-wire.cjs');
const {selectSettings,openEditor,type}=require('./program-receipts.cjs');
const configStore=require('../Client/Desktop/src/config.cjs');

function inspect(){
 const visible=node=>{
  if(!node?.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
  const r=node.getBoundingClientRect();
  return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;
 };
 const text=selector=>[...document.querySelectorAll(selector)].filter(visible).map(n=>n.innerText.trim());
 const work=document.querySelector('.chat-entry[data-work=true]');
 return {body:work?.querySelector('.chat-text')?.innerText,status:work?.querySelector('.chat-work-status')?.innerText,
  workId:work?.dataset.id,rounds:text('.turn-tool-round'),panes:[...document.querySelectorAll('#stage .projection-pane')].filter(visible).map(n=>({call:n.dataset.call,text:n.innerText.slice(0,360)})),
  plan:text('.work-documents summary'),reports:text('.work-documents button'),reader:text('#document-content'),diagnostic:text('#document-status'),
  readonly:!!document.querySelector('#stage.recent-projections .projection-grid[inert]'),
  viewport:[innerWidth,innerHeight],mask:getComputedStyle(document.querySelector('.chat-layer-veil')).maskImage,
  history:text('.chat-entry .chat-text'),draft:document.getElementById('message')?.value};
}

async function run({win,home,extensions,config,core,quit}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const directory=path.dirname(config),report={passed:false,cases:[]},project=path.join(directory,'Project');
 const save=()=>fs.writeFileSync(path.join(directory,'chat-layout-scoped.json'),JSON.stringify(report,null,2));
 let current,wc;
 async function observe(label,condition){
  report.stage=label;save();
  const state=await waitFor(label,async()=>{
   if(report.error)throw Error(report.error);
   report.last=await evaluate(wc,inspect);
   return condition(report.last)&&report.last;
  },9000);
  current.observations.push({label,...state});save();
  return state;
 }
 async function screenshot(name){
  await new Promise(resolve=>setTimeout(resolve,450));
  await evaluate(wc,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  fs.writeFileSync(path.join(directory,name+'.png'),(await wc.capturePage(undefined,{stayAwake:true})).toPNG());
 }
 const server=http.createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const part of req)chunks.push(part);
   const request=JSON.parse(Buffer.concat(chunks));
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
   const send=(delta,finish_reason=null)=>res.write('data: '+JSON.stringify({choices:[{index:0,delta,finish_reason}]})+'\n\n');
   const end=reason=>{send({},reason);res.end('data: [DONE]\n\n');};
   if(!current||!request.messages?.some(m=>m.role==='user'&&JSON.stringify(m.content).includes(current.question))){
    send({role:'assistant',content:'就绪'});end('stop');return;
   }
   const tools=request.tools.map(t=>t.function.name),prior=request.messages.filter(m=>m.role==='tool'&&m.tool_call_id.startsWith('layout_scope_'));
   current.tools=tools;
   const call=(id,name,args)=>{
    assert.ok(tools.includes(name),'tool unavailable in this session: '+name);
    send({tool_calls:[{index:0,id:'layout_scope_'+id,type:'function',function:{name,arguments:JSON.stringify(args)}}]});end('tool_calls');
   };
   if(prior.length){
    const last=prior.at(-1),result=JSON.parse(last.content);
    assert.notEqual(result.ok,false,last.tool_call_id+' '+String(result.error||''));
    current.receipts.push(last.tool_call_id);
   }else{
    send({role:'assistant',content:current.intro});
    current.row=(await observe(current.kind+' first body',s=>s.body?.includes(current.intro))).workId;
   }
   if(current.kind==='settings'){
    if(!prior.length)return call('open','toolbox',{action:'open',name:'settings'});
    if(prior.length===1)return call('inspect','toolbox',{action:'call',name:'settings',arguments:{action:'inspect',scope:'profile'}});
    if(prior.length===2){
     const result=JSON.parse(prior.at(-1).content).data;
     assert.equal(result.scope,'profile');
     assert.equal(typeof result.version,'string');
     return call('rename','toolbox',{action:'call',name:'settings',arguments:{action:'apply',scope:'profile',
      expected_version:result.version,patch:{name:'设置实窗核对'}}});
    }
   }else{
    if(!prior.length)return call('plan','update_plan',{action:'create',objective:'核对联系人会话',acceptance:['核对同一会话'],steps:[{id:'inspect',text:'核对会话文件',status:'in_progress'}]});
    if(prior.length===1){
     await observe('contact plan',s=>s.plan.some(p=>p.includes('核对会话文件'))&&s.status?.includes('核对会话文件'));
     return call('file','apply_patch',{patch:'*** Begin Patch\n*** Add File: contact-layout.txt\n+CONTACT_LAYOUT_OK\n*** End Patch'});
    }
   }
   if(current.kind==='settings'){
    const receipt=JSON.parse(prior.at(-1).content).data;
    assert.equal(receipt.saved,true);
    const settings=extensions.contents('settings');
    current.form=await waitFor('已开启的个人设置显示工具保存的名字',()=>evaluate(settings,()=>{
     const field=document.getElementById('display-name');
     return document.querySelector('#profile-tab[aria-selected="true"]')&&field?.checkVisibility()&&field.value==='设置实窗核对'&&field.value;
    }));
    await observe('settings scoped tool',s=>s.workId===current.row&&s.body?.includes(current.intro)&&s.rounds.length===3&&!s.panes.length&&!s.readonly);
    await screenshot('settings-scoped-tool');
   }else if(prior.length===2){
    await observe('contact scoped tool',s=>s.readonly&&s.workId===current.row&&s.body?.includes(current.intro)&&s.rounds.length&&s.panes.some(p=>p.call.endsWith(':layout_scope_file')));
    await screenshot(current.kind+'-scoped-tool');
    if(current.kind==='contact')return call('report','report',{action:'report',title:'会话核对结果',format:'md',content:'# 会话核对结果\n\nCONTACT_LAYOUT_OK'});
   }else{
    await observe('contact report entry',s=>s.reports.some(t=>t.includes('会话核对结果')));
    await type(wc,'保留联系人草稿');
    await evaluate(wc,()=>document.querySelector('.work-documents button').click());
    await observe('contact report read',s=>s.reader.some(t=>t.includes('CONTACT_LAYOUT_OK')));
    await screenshot('contact-scoped-report');
    await evaluate(wc,()=>document.getElementById('minimize-document').click());
    await observe('contact reader return',s=>s.reader.length===0&&s.draft==='保留联系人草稿');
   }
   send({content:current.answer});end('stop');
  }catch(error){report.error=String(error.message);save();res.end();}
 });
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  configureModel(config,server.address().port,{stream:true});
  for(const kind of ['settings','contact']){
   current={kind,question:'检查会话归属 '+kind,intro:'我先核对当前会话 '+kind,answer:'已完成会话核对 '+kind,observations:[],receipts:[]};
   report.cases.push(current);
   if(kind==='settings'){
    await selectSettings(home);
    const settings=await waitFor('原生设置窗口',()=>extensions.contents('settings'));
    await waitFor('个人设置页签',()=>evaluate(settings,()=>!!document.getElementById('profile-tab')?.onclick));
    await evaluate(settings,()=>document.getElementById('profile-tab').click());
    wc=await openEditor(win);
    current.id=(await core('workspace.conversation',{action:'program_open',program:'settings'})).session.id;
   }else{
    fs.mkdirSync(project,{recursive:true});
    const person=await core('workspace.conversation',{action:'contact_create',request_id:'contact-layout',name:'会话核对员',
     model_id:configStore.load(config).settings.matrix_profile,tools:['update_plan','apply_patch','report'],workdir:project});
    current.id=person.sessions[0].id;
    const opened=await evaluate(home,id=>window.aieyra.conversationOpen({id,detached:true}),current.id);
    assert.equal(opened.placement,'detached');
    wc=await waitFor('detached contact',()=>extensions.contents('conversation:'+current.id));
   }
   await waitFor(kind+' composer',()=>!wc.isLoadingMainFrame()&&evaluate(wc,()=>document.getElementById('message')?.checkVisibility()&&!document.getElementById('message').disabled));
   await type(wc,current.question);
   await waitFor(kind+' send enabled',()=>evaluate(wc,()=>!document.getElementById('send').disabled));
   await evaluate(wc,()=>document.getElementById('send').click());
   await waitFor(kind+' final archive',async()=>{
    if(report.error)throw Error(report.error);
    const snap=await core('workspace.conversation',{action:'snapshot',id:current.id});
    current.archive=snap.messages.filter(m=>m.from!=='user'&&m.text?.includes(current.answer)).map(m=>m.id);
    return current.archive.length===1;
   },35000);
   await observe(kind+' settled',s=>!s.rounds.length&&s.history.some(t=>t.includes(current.answer)));
  }
  assert.notEqual(report.cases[0].id,report.cases[1].id);
  assert.equal(fs.readFileSync(path.join(project,'contact-layout.txt'),'utf8').trim(),'CONTACT_LAYOUT_OK');
  report.passed=true;
 }catch(error){report.error=report.error||error.stack;}
 finally{save();server.closeAllConnections();server.close();await quit();}
}
module.exports={run};
