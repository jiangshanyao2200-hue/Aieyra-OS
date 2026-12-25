'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');

test('model pickers share current connection operations and keep the save destination local',async()=>{
 const {modelPickerActions}=await import('../ui/pool-ui.mjs');
 const calls=[],saved=[],models=[{id:'other',connection_id:'second',model:'shared'}];
 const ctx={call:async x=>{calls.push(x);return {ok:true};},view:()=>({models}),save:id=>saved.push(id)};
 const account=modelPickerActions(ctx,'aieyra-status'),providers=modelPickerActions(ctx,'providers-status');
 const source={id:'first'},item={id:'shared',kind:'chat',pool_id:'old'};
 assert.equal((await account.test(source,item)).ok,true);
 await providers.add(source,item);
 models.push({id:'current',connection_id:source.id,model:item.id});
 await providers.remove(source,item);
 models.pop();await account.remove(source,item);
 assert.deepEqual(calls,[
  {op:'test',connection_id:'first',model:'shared',kind:'chat',profile_id:'old'},
  {op:'add',connection_id:'first',model:'shared',kind:'chat'},
  {op:'remove',id:'current'},
 ]);
 account.onSave();providers.onSave();
 assert.deepEqual(saved,['aieyra-status','providers-status']);
});

function snapshot(){
 const role={id:'agent2',role:'matrix',state:'completed',generation:2,model_change:'gpt-5.4'};
 const input={id:'input-2',agent_id:role.id,from:'user',to:'matrix',generation:2,state:'completed',text:'接手'};
 const output={agent_id:role.id,generation:2,turn_id:input.id,body_id:'body2',phase:'settled',text:'交接后的回执'};
 return {core_epoch:'epoch',session_id:'s',roles:[role],live:{matrix:output},messages:[input]};
}

test('the settled body carries its confirmed turn boundary before the durable reply joins the column',async()=>{
 const {EyraState}=await import('../ui/eyra-state.mjs');
 const s=snapshot(),state=new EyraState();
 const first=state.project(s);
 assert.equal(first.preview?.text,s.live.matrix.text);
 assert.equal(first.active,false);
 assert.equal(first.receiptChange,'gpt-5.4');
 s.messages.push({id:'reply-2',agent_id:'agent2',from:'matrix',to:'user',generation:2,state:'completed',
  turn_id:'input-2',text:s.live.matrix.text,model_change:'gpt-5.4'});
 const archive=state.project(s);
 assert.equal(archive.preview?.kind,'final');
 assert(!archive.receiptChange,'the archive owns its own single marker');
});

test('a pending menu choice, stale body, stopped reply or new submission never claims a model switch',async()=>{
 const {EyraState}=await import('../ui/eyra-state.mjs');
 for(const change of [
   s=>{delete s.roles[0].model_change;s.roles[0].request_model='gpt-5.4';},
   s=>s.roles[0].state='cancelled',s=>s.roles[0].state='running',
   s=>s.roles[0].state='failed',s=>s.live.matrix.generation=1,
   s=>s.live.matrix.agent_id='other',s=>s.live.matrix.turn_id='other',
   s=>{delete s.live.matrix.generation;},s=>{delete s.live.matrix.agent_id;},
   s=>{delete s.live.matrix.turn_id;},s=>{delete s.live.matrix.text;},s=>s.messages.length=0,
   s=>s.live.matrix.phase='error',s=>s.live.matrix.phase='thinking',
   s=>s.messages[0].agent_id='older',s=>s.messages[0].generation=1,
   s=>s.messages.push({...s.messages[0],id:'input-3',state:'queued'}),
   s=>s.live.matrix.new_body=true,
 ]){
   const state=new EyraState(),s=snapshot();
   change(s);assert(!state.project(s).receiptChange,String(change));
 }
 const s=snapshot(),state=new EyraState();
 state.project(s);
 assert(!state.project(s,{disconnected:true}).receiptChange);
 assert(!state.project(s,{pending:[{from:'user',id:'next'}]}).receiptChange);
});
