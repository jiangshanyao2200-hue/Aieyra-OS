'use strict';
// Same isolated settings-controls harness as Sera. A deterministic local model
// writes two versions through the real conversation, Core and browser bridge.
const assert=require('node:assert/strict'),http=require('node:http'),{randomUUID}=require('node:crypto');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');
const {fixture,program}=require('./navi-page.cjs');
module.exports=async function({home,browser,core,report,config,save,folder}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const rpc=async p=>{const r=await core('workspace.conversation',p);if(r?.ok===false)throw Error(r.error);return r;};
 let url,tab_id,revision,digest,failure,completed=false,firstDigest;
 const invoke=(action,args={})=>{
  report.actions.push({action});report.phase=action;save();
  return {content:null,tool_calls:[{id:'step_'+report.actions.length,type:'function',function:{name:'browser',arguments:JSON.stringify({action,...args})}}]};
 };
 const approve=async(tool='plugin',control=tool+'-approve')=>{
  if(!await evaluate(home,()=>document.querySelector('#browser-view:not([hidden])')?.checkVisibility())){
   await evaluate(home,()=>document.getElementById('browser-bubble').click());
  }
  report.groups=browser.status().groups.map(g=>({visible:g.visible,assigned:g.active_tab_id===tab_id}));save();
  const {surface,icon}=await waitFor('Navi live shell',()=>{const t=browser.captureTarget();return t?.surface&&t.icon&&t;},5000);
  if(await evaluate(surface,()=>document.querySelector('nav').inert))await evaluate(icon,()=>document.querySelector('.program-icon-button').click());
  await waitFor('Navi toolbar',()=>evaluate(surface,()=>!document.querySelector('nav').inert),2000);
  await evaluate(surface,()=>document.getElementById('browser-menu').click());
  const selector='[data-tool="'+control+'"]:enabled';
  await waitFor('trial button',()=>evaluate(surface,s=>!!document.querySelector(s),selector),3000);
  await waitFor('menu presented',()=>evaluate(surface,()=>!document.getElementById('browser-panel').getAnimations().some(a=>a.playState==='running')),2000);
  const image=await surface.capturePage(undefined,{stayAwake:true});
  require('node:fs').writeFileSync(require('node:path').join(folder,'grant-'+report.actions.length+'.png'),image.toPNG());
  await evaluate(surface,s=>document.querySelector(s).click(),selector);
 };
 const measureWidth=async expected=>{
  const wc=browser.captureTarget().surface;
  const value=await waitFor('width '+expected,()=>evaluate(wc,w=>{
   const n=document.querySelector('.address-track');
   if(n.hidden)document.getElementById('address-toggle').click();
   return !n.hidden&&n.offsetWidth===w?n.offsetWidth:false;
  },expected),3500);
  (report.previewWidths??=[]).push(value);save();
  await evaluate(wc,()=>document.getElementById('address-toggle').click());
 };
 const respond=async ({messages,tools})=>{
  const browserTool=tools?.find(t=>(t.function||t).name==='browser');
  const spec=browserTool?.function||browserTool;
  assert(spec?.parameters?.properties?.action?.enum?.includes('plugin_create'),'plugin missing from actual model declaration');
  for(const op of ['plugin_approve','plugin_save','plugin_remove'])assert(!spec.parameters.properties.action.enum.includes(op));
  const last=messages.findLast(m=>m.role==='tool');
  if(!last){
   assert.equal(report.actions.length,0);
   report.tools=tools.map(t=>(t.function||t).name);
   return invoke('open',{url});
  }
  const receipt=JSON.parse(last.content),data=receipt.data;
  assert(receipt.ok,String(receipt.error?.message||'')+' '+String(data?.error||''));
  const previous=report.actions.at(-1).action;
  const n=report.actions.length;
  if(previous==='open'){tab_id=data.tab_id;return invoke('find',{tab_id,role:'grid',name:'账目'});}
  if(previous==='find'){
   assert(data.text_omitted&&!data.text&&!data.tabs&&!data.fingerprint);
   assert.equal(data.elements.length,1);assert.equal(data.elements[0].name,'账目');
   report.findBytes=Buffer.byteLength(JSON.stringify(data));
   return invoke('snapshot',{tab_id});
  }
  if(previous==='snapshot'){
   assert(data.text.includes('原任务待继续'));
   if(n>3){completed=true;return {content:'已核对 100 行，共 5050 分。插件已停用，已恢复原任务。'};}
   revision=data.revision;
  }
  const plugin=(action,value)=>invoke('plugin_'+action,{tab_id,revision,value});
  const source=(action,value)=>invoke('source_'+action,{tab_id,revision,value});
  if(n===3)return source('read');
  if(previous==='source_read'){
   assert.equal(data.allowed,false);assert(data.source.includes('538px'));
   void approve('source').catch(e=>{failure=e;});
   return source('wait',data.digest);
  }
  if(previous==='source_wait'){
   assert(data.approved&&!data.wait_timed_out);
   return source('patch',JSON.stringify({digest:data.digest,old:'538px',new:'640px'}));
  }
  if(previous==='source_patch'){assert(data.after.includes('640px'));return source('diff');}
  if(previous==='source_diff'){assert(data.before.includes('538px'));return source('test',data.digest);}
  if(previous==='source_test'){assert.equal(data.cases.length,4);return source('preview',data.digest);}
  if(previous==='source_preview'){await measureWidth(640);return source('undo',data.digest);}
  if(previous==='source_undo'){await measureWidth(538);return source('release');}
  if(previous==='source_release'){assert(data.released);return plugin('create',program(new URL(url).origin));}
  if(previous==='plugin_create'){
   assert(data.diff.after.includes('sum_minor'));digest=data.draft.digest;
   if(!firstDigest)firstDigest=digest;
   return plugin('read',digest);
  }
  if(previous==='plugin_read'){assert(data.source.includes('navi.monthly'));return plugin('test',digest);}
  if(previous==='plugin_test'){
   assert.equal(data.test.synthetic_rows,100);
   void approve().catch(e=>{failure=e;});
   return plugin('wait',digest);
  }
  if(previous==='plugin_wait'){
   assert(data.approved&&!data.wait_timed_out);
   return plugin('status');
  }
  if(previous==='plugin_status'){assert(data.approved);return plugin('trial',digest);}
  if(previous==='plugin_trial'||previous==='plugin_run'){
   assert.equal(data.rows_read,100);assert.equal(data.coverage,'complete');
   assert.equal(data.tools[0].results[0].total,'5050');assert.equal(data.activated,true);
   assert.deepEqual(data.tools[1].results.map(g=>g.total),['1275','3775']);
   (report.results??=[]).push({version:data.plugin.version,steps:data.steps,rows:data.rows_read,tools:data.tools});save();
   if(previous==='plugin_run'){
    assert.equal(data.plugin.digest,firstDigest);
    await approve('plugin','plugin-save');
    return plugin('list');
   }
   if(data.plugin.version==='1.0.0')return plugin('create',program(new URL(url).origin,'1.1.0'));
   assert.equal(data.tools.length,3);return plugin('rollback',digest);
  }
  if(previous==='plugin_rollback'){assert.equal(data.active.digest,firstDigest);return plugin('run',firstDigest);}
  if(previous==='plugin_list'){
   assert.deepEqual(data.items.map(i=>i.digest),[firstDigest]);
   assert(data.approval_required);
   return plugin('load',firstDigest);
  }
  if(previous==='plugin_load'){
   assert.equal(data.draft.digest,firstDigest);
   assert(!data.verified&&!data.approved);
   report.draftReloaded=true;
   await approve('plugin','plugin-remove-'+firstDigest);
   return plugin('disable');
  }
  if(previous==='plugin_disable'){assert.equal(data.revoked,true);return invoke('snapshot',{tab_id});}
  throw Error('unexpected turn '+n);
 };
 const server=http.createServer(async(req,res)=>{
  if(req.method==='GET'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(fixture);return;}
  let reply;
  try{const chunks=[];for await(const chunk of req)chunks.push(chunk);reply=await respond(JSON.parse(Buffer.concat(chunks)));}
  catch(error){failure=error;report.wireError=error.message.slice(0,350);save();reply={content:'本地验证停止'};}
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:randomUUID(),model:'navi-local',choices:[{index:0,message:{role:'assistant',...reply},finish_reason:reply.tool_calls?'tool_calls':'stop'}],usage:{prompt_tokens:80,completion_tokens:12,total_tokens:92}}));
 });
 try{
  await new Promise((ok,fail)=>{server.on('error',fail);server.listen(0,'127.0.0.1',ok);});
  const port=server.address().port;url='http://127.0.0.1:'+port+'/ledger';
  configureModel(config,port,{models:['navi-local']});
  const {session}=await rpc({action:'program_open',program:'browser'});
  const id=session?.id;assert(id,'missing browser session');
  await rpc({action:'send',id,request_id:randomUUID(),message:'在本地样本里试改搜索宽度，撤销后开发读表插件，核对两版合计，回退并继续原任务。'});
  await waitFor('Navi plugin round trip',async()=>{
   if(failure)throw failure;
   const r=await rpc({action:'snapshot',id});
   if(r.agent?.state==='failed')throw Error(r.agent.error||'conversation failed');
   return completed&&r.agent?.state==='completed';
  },65000);
  assert.equal((await rpc({action:'program_open',program:'browser'})).session.id,id);
  report.sameSession=true;report.phase='完成';save();
 }finally{server.closeAllConnections();server.close();}
};
