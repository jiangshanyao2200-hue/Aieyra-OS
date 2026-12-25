import test from 'node:test';
import assert from 'node:assert/strict';
import {isCompactionOperation, programOperations, groupOperations, normalizeState, classifyToolKind} from '../UI/chat-tool-stream.mjs';

const call=(id,more={})=>({call_id:id,generation:7,member:'navi',tool:'browser',action:'scroll',state:'completed',tool_round_id:'r',...more});
const project=(receipts,program='browser')=>programOperations({receipts,generation:7,program});

test('program receipts use common rows, one per call, without passing private input or output',()=>{
 for(const program of ['browser','settings','link','center','operations','workspace','executor']){
  const receipts=[call('one',{state:'running'}),call('one',{preview:{result:{status:'interrupted',text:'SECRET'}},output:'SECRET',brief:'SECRET',input:{text:'SECRET'}}),
   call('two',{action:'load_tool'}),call('three',{hidden:true}),call('four',{generation:6}),call('five',{tool:'compact'}),call('six',{tool:'toolbox'})];
  const rows=project(receipts,program);
  assert.equal(rows.length,1,program);
  assert.equal(rows[0].state,'interrupted');
  assert.equal(rows[0].brief,'滚动网页');
  assert.equal(classifyToolKind(rows[0]),'web');
  assert.doesNotMatch(JSON.stringify(rows),/SECRET/);
 }
 const [settings]=project([call('s',{tool:'settings',action:'restore',data:{key:'SECRET'}})],'settings');
 assert.equal(settings.brief,'还原设置');
 assert.equal(classifyToolKind(settings),'settings');
 const diagnostic=call('d',{tool:'center_doctor',preview:{counts:{critical:1}}});
 assert.deepEqual(project([diagnostic],'center')[0].preview,diagnostic.preview);
});

test('same kind, owner, generation and round batch together without a three-item truncation',()=>{
 const calls=Array.from({length:72},(_,i)=>call('op-'+i));
 const [batch]=groupOperations(project(calls));
 assert.equal(batch.ops.length,72);
 for(const boundary of [{member:'other'},{generation:8},{tool_round_id:'r2'},{tool:'read_file'},{tool:'update_plan'},{tool:'ask_user'}]){
  const parts=groupOperations([call('1'),call('2',boundary),call('3')]);
  assert.deepEqual(parts.map(row=>row.type),['single','single','single']);
 }
 for(const tool of ['ask_user','update_plan']){
  assert.equal(groupOperations([call('a',{tool}),call('b',{tool})]).length,2);
 }
 assert.equal(groupOperations([call('x',{tool_round_id:''}),call('y',{tool_round_id:''})]).length,2);
});

test('Navi actions have safe labels without leaking browser arguments',()=>{
 const actions=['inspect','point','double_click','key','crop','network_start','network_status','network_stop','wait_for','activate','handoff'];
 const ops=project(actions.map(action=>call(action,{action,preview:{url:'SECRET'},input:{value:'SECRET'}})));
 assert.equal(new Set(ops.map(op=>op.brief)).size,actions.length);
 assert.doesNotMatch(JSON.stringify(ops),/SECRET|操作网页/);
});

test('failure, interrupted and nonzero exit survive a successful transport',()=>{
 for(const overrides of [{state:'interrupted'},{state:'cancelled'},{state:'rejected'},{exit_code:7},{command_ok:false},{preview:{tool_ok:true,exit_code:1}},{preview:{tool_ok:false}}]){
  const raw=call('failed',overrides);
  const [row]=project([raw]);
  assert.equal(normalizeState(raw.state,raw),'failed');
  assert.equal(normalizeState(row.state,row),'failed');
 }
 assert.equal(normalizeState('completed',{preview:{tool_ok:true,status:'critical'}}),'done');
});

test('home and program tools hide the same compact operations, including historical call IDs',()=>{
  for(const item of [{tool:'compact'},{tool:'Memory',action:'Compact'},{call_id:'compaction:old'}]){
    assert.equal(isCompactionOperation(item),true);
    assert.deepEqual(project([call('compaction:old',item)]),[]);
  }
  for(const item of [{tool:'memory',action:'read'},{tool:'write',id:'not-compaction:1'},null]){
    assert.equal(isCompactionOperation(item),false);
  }
});
