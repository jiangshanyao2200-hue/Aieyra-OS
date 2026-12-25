'use strict';
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {webContents}=require('electron');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');
const navigation=require('../program-navigation.cjs');

// Hold the model response after the real contact tool commits. This proves
// the program reflects the change while Nova is still working.
module.exports=async function({home,extensions,core,config,folder,report,save}){
 const name='晓禾',message='请帮我把晓禾加到联系人里。';
 let finish=null,modelID='';
 const server=http.createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const b of req)chunks.push(b);
   const {messages,tools}=JSON.parse(Buffer.concat(chunks));
   const send=reply=>res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:'contact-action',choices:[{index:0,message:reply,finish_reason:reply.tool_calls?'tool_calls':'stop'}]}));
   if(!JSON.stringify(messages).includes(message))return send({role:'assistant',content:'就绪'});
   if(messages.some(m=>m.role==='tool'&&m.tool_call_id==='create-sample')){
    finish=()=>send({role:'assistant',content:'晓禾已经在你的联系人里。'});return;
   }
   const schema=tools.find(t=>t.function?.name==='toolbox');
   const entries=tools.map(t=>t.function?.name);
   assert(schema?.function.description.includes('center:')&&!entries.includes('agents'),
    '联系人工具目录不符 '+JSON.stringify({entries,sections:schema?.function.description.match(/(?:center|link|system):[^.]+/g)}));
   const received=id=>messages.some(m=>m.role==='tool'&&m.tool_call_id===id);
   const steps=[
    ['open-contacts','contacts','open'],['create-sample','contacts','call',{action:'contact_create',request_id:'create-sample',reason:message,name,model_id:modelID}]
   ];
   const [id,section,action,args]=steps.find(([id])=>!received(id));
   send({role:'assistant',content:null,tool_calls:[{id,type:'function',function:{name:'toolbox',arguments:JSON.stringify({
    action,name:'center',section,arguments:args})}}]});
  }catch(e){report.wireError=e.message;save();res.writeHead(500).end();}
 });
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));configureModel(config,server.address().port);
  modelID=require('../../Client/Desktop/src/config.cjs').load(config).settings.matrix_profile;
  await navigation.openApp(home,'center');
  const page=home;
  async function people(){
   await waitFor('会话抽屉按钮已挂载',()=>evaluate(home,()=>document.querySelector('#dock-sessions')?.checkVisibility()&&document.querySelector('#dock-sessions').hasAttribute('aria-expanded')));
   if(await evaluate(home,()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')!=='true'))await navigation.pointClick(home,'#dock-sessions');
   await navigation.pointClick(home,'#sd-tab-people');
  }
  await people();
  const binding=await core('workspace.conversation',{action:'program_open',program:'contacts'});
  assert.equal(binding.contact.name,'Nova');
  const session=binding.session.id,call=p=>core('workspace.conversation',p);
  const geometry=await waitFor('通讯录列表位于顶栏下方',()=>evaluate(page,()=>{
   const bar=document.querySelector('.session-drawer-head')?.getBoundingClientRect();if(!bar)return false;
   const list=document.querySelector('#home-inbox .sd-list');
   const top=list?.getBoundingClientRect().top;
   return list?.checkVisibility()&&top>=bar.bottom&&{barBottom:bar.bottom,listTop:top};
  }));
  report.contactsLayout=geometry;
  assert.equal((await call({action:'program_open',program:'center'})).session.id,session);
  assert.notEqual((await call({action:'program_open',program:'link'})).session.id,session);
  await call({action:'send',id:session,request_id:'add-from-contacts',message});
  const visible=()=>evaluate(page,name=>[...document.querySelectorAll('.sd-person .sd-name')].filter(n=>n.checkVisibility()&&n.textContent===name).length,name);
  await waitFor('Nova creates a visible contact',async()=>{
   if(report.wireError)throw Error(report.wireError);
   return finish&&await visible()===1;
  },50000);
  const created=(await call({action:'contacts'})).find(c=>c.name===name);
  assert.equal(created.created_by,'program:center');
  const active=await call({action:'snapshot',id:session});
  assert.equal(active.agent?.state,'running');
  const overlays=webContents.getAllWebContents().filter(w=>w.getURL().includes('folded-overlay.html'));
  for(const overlay of overlays){
   const covering=await evaluate(overlay,()=>document.body.dataset.programPage==='contacts'&&!!document.querySelector('#stage:not([hidden]) .stage-pane'));
   assert.equal(covering,false,'program page covered by duplicate tool cards');
  }
  fs.writeFileSync(path.join(folder,'nova-contacts.png'),(await page.capturePage(undefined,{stayAwake:true})).toPNG());
  finish();
  await waitFor('finished contact request',async()=>(await call({action:'history',id:session,page:1})).entries?.some(e=>e.text==='晓禾已经在你的联系人里。'));
  report.phase='重新打开系统抽屉';save();
  const loaded=new Promise(r=>page.once('did-finish-load',r));page.reload();await loaded;await people();
  await waitFor('contact persisted on reopen',async()=>await visible()===1);
  const restored=(await call({action:'contacts'})).filter(c=>c.name===name);assert.deepEqual(restored.map(c=>c.id),[created.id]);
  report.actions.push({program:'center',surface:'home-inbox',sharedSession:session,tools:['center/contacts'],member:binding.contact.name,createdBy:created.created_by,visibleDuringWork:true,reopenedCount:restored.length});save();
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
};
