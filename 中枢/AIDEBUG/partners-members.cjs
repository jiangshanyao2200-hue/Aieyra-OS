'use strict';
// AI-CHAIN: contacts.editor -> contacts.session | Verify member cards and grants on a new model. | partners | partners.members
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {webContents}=require('electron');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');

module.exports=function memberReplay({config,model,answerTool}){
 assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO);
 const target='members-next';
 const fixtures=[
  {name:'构图顾问',toolsMode:'none',request_id:'h14-create',prompt:'H18讨论构图',reply:'构图建议已准备'},
  {name:'资料校对',toolsMode:'custom',tools:['read_file'],request_id:'h14-reader',prompt:'H19核对资料',reply:'已读取指定资料'}
 ];
 const planned=[0,0,1],proof=randomUUID(),file=config+'.member-'+randomUUID()+'.txt';
 const receipts=[],requests=[];
 let step=0,problems=[];
 function create(messages,tools){
  if(!tools?.some(t=>(t.function?.name||t.name)==='toolbox'))return false;
  const i=step++,seq=Math.floor(i/2),name='members',tag='vera-'+i;
  if(i>0&&i%2===0){
   const row=messages.find(m=>m.tool_call_id==='vera-'+(i-1)&&m.role==='tool');
   if(!row?.content?.includes('created_by'))problems.push(i);
   else receipts.push(i);
  }
  if(seq>=planned.length)return true;
  if(i%2===0)return answerTool(tag,'toolbox',{action:'open',name});
  const {prompt,reply,...member}=fixtures[planned[seq]];
  return answerTool(tag,'toolbox',{action:'call',name,arguments:{action:'create',...member}});
 }
 function respond({messages,tools,model:sender}){
  const i=fixtures.findIndex(f=>messages.some(m=>m.role==='user'&&JSON.stringify(m.content).includes(f.prompt)));
  if(i<0)return;
  const names=(tools||[]).map(t=>t.function?.name||t.name);
  const receipt=messages.find(m=>m.role==='tool'&&m.tool_call_id==='h19-read');
  requests.push({i,model:sender,tools:names,receipt:!!receipt?.content?.includes(proof)});
  if(i===1&&!receipt&&requests.length===2){
   return {...answerTool('h19-read','read_file',{path:file}),model:target};
  }
  return {id:'contact-'+requests.length,model:target,choices:[{index:0,message:{role:'assistant',content:fixtures[i].reply},finish_reason:'stop'}],usage:{prompt_tokens:24,completion_tokens:9,total_tokens:33}};
 }
 async function replay({phase,rpc,home,cmd,picture}){
  const see=(fn,arg)=>wire.evaluate(home,fn,arg);
  assert.equal(step,7);assert.deepEqual(problems,[]);assert.deepEqual(receipts,[2,4,6]);
  phase('核对 Vera 重试后仅有一位纯聊天顾问与一位只读联系人');
  const records=async()=>{
   const people=await rpc({action:'contacts'});
   return Promise.all(fixtures.map(async f=>{
    const rows=people.filter(row=>row.name===f.name);
    assert.equal(rows.length,1,f.name);
    const saved=await rpc({action:'contact',id:rows[0].id});
    assert.equal(saved.toolsMode,f.toolsMode);
    assert.deepEqual(saved.tools||[],f.tools||[]);
    assert.equal(saved.sessions.length,1);
    return {person:rows[0].id,conversation:saved.sessions[0].id};
   }));
  };
  const original=await records();
  const profile=()=>require('../../核心/OS/Client/Desktop/src/config.cjs').load(config).settings;
  const settings=profile(),primaryKey=settings.matrix_profile,nextKey=settings.api_profiles.find(p=>p.model===target)?.id;
  assert(primaryKey&&nextKey&&primaryKey!==nextKey);
  phase('重开桌面后从通讯录进入原会话，逐人切换模型');
  await wire.bounded('重开桌面',()=>new Promise(resolve=>{home.once('did-finish-load',resolve);home.reload();}),11000);
  await wire.waitFor('通讯录入口复位',()=>see(()=>document.body.dataset.land==='ring'&&document.querySelector('#dock-sessions')?.checkVisibility()&&document.querySelector('#dock-home')?.checkVisibility()),14000);
  assert.deepEqual(await records(),original);
  const shots=[];
  fs.writeFileSync(file,proof,{flag:'wx',encoding:'utf8'});
  try{
   for(const [i,f] of fixtures.entries()){
    const {person,conversation}=original[i];
    const onHome=(selector,ms=390)=>cmd({op:'click',selector,ms});
    if(await see(()=>document.querySelector('#dock-sessions')?.getAttribute('aria-expanded')!=='true'))await onHome('#dock-sessions');
    await onHome('#sd-tab-people');
    const row='#home-inbox [data-key="person:'+person+'"]';
    await wire.waitFor('定位 '+f.name,()=>see(s=>{
     const el=document.querySelector(s);
     if(!el)return false;
     el.scrollIntoView({block:'center',behavior:'instant'});
     return true;
    },row),4500);
    await onHome(row+' .sd-person-talk',470);
    const {id}=await cmd({op:'wait-surface',surface:'conversation:'+conversation,ms:6500});
    const pane=webContents.fromId(id);
    const view=(fn,arg)=>wire.evaluate(pane,fn,arg);
    const invoke=(selector,ms=250)=>cmd({op:'click',surface:id,selector,ms});
    await wire.waitFor('模型菜单准备完成',()=>view(()=>document.querySelector('#conversation-models')?.childElementCount===2),6000);
    phase('从共用顶栏切换 '+f.name+' 的会话模型');
    await wire.waitFor('顶栏已对应当前联系人',()=>see(id=>document.body.dataset.conversationId===id&&document.getElementById('model-display')?.checkVisibility(),conversation),6000);
    await require('./choose-session-model.cjs')(cmd,target);
    await wire.waitFor('仅修改这一会话的模型',async()=>{
     const detail=await rpc({action:'contact',id:person});
     const usage=await rpc({action:'session_usage',id:conversation});
     return detail.sessions.length===1&&usage.sessions?.some(s=>s.id===conversation&&s.model_id===nextKey&&s.model_override);
    },6000);
    assert.equal(profile().matrix_profile,primaryKey);
    for(const [j,other] of original.entries()){
     const usage=await rpc({action:'session_usage',id:other.conversation});
     const active=usage.sessions.find(s=>s.id===other.conversation);
     assert.equal(active.model_id,j<=i?nextKey:primaryKey);
     assert.equal(!!active.model_override,j<=i);
    }
    phase('核实 '+f.name+' 的真实声明与工具回执');
    await invoke('#message');
    await cmd({op:'type',surface:id,selector:'#message',text:f.prompt});
    await invoke('#send');
    await wire.waitFor(f.name+' 结束本轮',()=>view(reply=>document.querySelector('#conversation-messages')?.innerText.includes(reply)&&document.querySelector('#stop')?.hidden, f.reply),12500);
    shots.push(await picture(id));
    await onHome('#dock-sessions',430);
   }
   assert.deepEqual(await records(),original);
   assert.deepEqual(requests,[
    {i:0,model:target,tools:[],receipt:false},
    {i:1,model:target,tools:['read_file'],receipt:false},
    {i:1,model:target,tools:['read_file'],receipt:true}
   ]);
   return {cards:original.length,receipts,requests,shots,reloaded:true};
  }finally{
   if(fs.readFileSync(file,'utf8')===proof)fs.unlinkSync(file);
  }
 }
 return {create,respond,target,replay};
};
