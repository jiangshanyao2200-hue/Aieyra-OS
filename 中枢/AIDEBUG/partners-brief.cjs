'use strict';
// Real home controls, both members, both tool names and the durable Link service.
// Only the chat replies are synthetic. A receipt can never start the next turn.
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
module.exports=(answerTool,model)=>{
 const brief={action:'send',to:'Vera',brief:'请核对封面坐标',task_id:'task-18',reference:'-B-2#3·v1',request_id:'brief-18'};
 const prompts=['H18投递简报','H19核对收件','H20查询完成'];
 const replies=['简报已送达，等待签收','坐标已由 Vera 核对','已查询原简报，任务已完成'];
 const batches=[
  [brief,brief],
  [{action:'inbox',state:'delivered'},{action:'finish',result:'坐标和版本相符'}],
  [{action:'status'}]
 ];
 const received=[[],[],[]],counts=[0,0,0],failed=[];
 let delivery='';
 const final=(id,text)=>({id,model,choices:[{index:0,message:{role:'assistant',content:text},finish_reason:'stop'}],usage:{prompt_tokens:20,completion_tokens:5,total_tokens:25}});
 function answer(messages,tools){
  const history=JSON.stringify(messages),step=prompts.findLastIndex(tag=>history.includes(tag));
  if(step<0)return;
  if(step===1&&tools.some(t=>(t.function?.name||t.name)==='delegate_task')){
   const receipt=id=>messages.find(m=>m.role==='tool'&&m.tool_call_id===id)?.content;
   const assigned=receipt('brief-assign');
   if(!assigned)return answerTool('brief-assign','delegate_task',{action:'program_send',program:'workstation',request_id:'h19-check',reason:'检查同一收件箱',message:prompts[1]});
   const generation=JSON.parse(assigned).data?.generation;
   if(!generation){failed.push({step,reason:assigned.slice(0,160)});return final('no-agent','未派发');}
   const result=receipt('brief-result');
   if(!result)return answerTool('brief-result','delegate_task',{action:'program_result',program:'workstation',generation,timeout_ms:16000});
   if(!result.includes(replies[1]))failed.push({step,reason:result.slice(0,160)});
   return final('brief-verified',replies[1]);
  }
  const count=counts[step]++,payload=batches[step][Math.floor(count/2)],tag='brief-'+step+'-';
  const name=step===1?'toolbox':'use_toolbox';
  try{
   assert(tools.some(t=>(t.function?.name||t.name)===name),'没有声明 '+name);
   assert.equal(tools.some(t=>(t.function?.name||t.name)==='delegate_task'),step!==1);
   if(count>0){
    const row=messages.find(m=>m.role==='tool'&&m.tool_call_id===tag+count);
    assert(row,'缺失工具回执 '+tag+count);
    const receipt=JSON.parse(row.content);
    assert.equal(receipt.ok,true,receipt.error?.message||'Link 工具拒绝操作');
    if(count%2===0){
     const data=receipt.data;
     const isList=step===1&&count===2;
     if(isList){assert(Array.isArray(data));assert.equal(data.length,1);}
     const record=isList?data[0]:data;
     assert.match(record.delivery_id,/^[a-f0-9]{32}$/);
     delivery=delivery||record.delivery_id;
     assert.equal(record.delivery_id,delivery);
     for(const [k,v] of Object.entries({from:'Eyra',to:'Vera',task_id:brief.task_id,reference:brief.reference,request_id:brief.request_id,brief:brief.brief}))assert.equal(record[k],v);
     const completed=step===2||step===1&&!isList;
     assert.equal(record.state,completed?'completed':'delivered');
     assert.equal(record.result,completed?batches[1][1].result:undefined);
     assert.equal(!!record.completed_at,completed);
     received[step].push(record);
    }else assert.equal(receipt.data.name,'link');
   }
   if(!payload)return final(tag+'end',replies[step]);
   const args={...payload};
   if(['finish','status'].includes(args.action))args.delivery_id=delivery;
   return answerTool(tag+(count+1),name,count%2===0?{action:'open',name:'link'}:{action:'call',name:'link',arguments:args});
  }catch(e){
   failed.push({step,count,message:String(e.message).slice(0,260)});
   return final(tag+'fail','简报核验未通过');
  }
 }
 async function replay({phase,home,cmd,click,picture}){
  const shots=[];
  for(const [step,text] of prompts.entries()){
   phase(['Eyra 连续两次投递同一份 Link 简报','Vera 读取唯一待处理项并签收','Eyra 用原编号查询完成状态'][step]);
   assert(await wire.evaluate(home,()=>!document.querySelector('.partner-route')));
   await click('#message:not(:disabled)');
   await cmd({op:'type',selector:'#message',text});
   await click('#send');
   await wire.waitFor('本轮简报回执',()=>failed.length||wire.evaluate(home,t=>document.querySelector('#conversation')?.innerText.includes(t)&&!document.querySelector('#conversation [data-stop-run]'),replies[step]),28000);
   assert.deepEqual(failed,[]);
   assert.deepEqual(counts,[5,5,3].map((n,i)=>i<=step?n:0));
   shots.push(await picture('home'));
  }
  assert.deepEqual(received[0][0],received[0][1]);
  assert.deepEqual(received[0][0],received[1][0]);
  assert.deepEqual(received[1][1],received[2][0]);
  return {requests:counts,states:received.flat().map(r=>r.state),distinct:new Set(received.flat().map(r=>r.delivery_id)).size,shots};
 }
 return {answer,replay};
};
