// 只读加载生产投影，全部活动使用内存合成记录。
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCodeActivity} from '../ui/program-agent-surface.mjs';
import {codeOperation} from '../ui/code-operation.mjs';
import {programOperations} from '../../../../../中枢/UI/chat-tool-stream.mjs';
const t0=1800000000000;
const id='proj-demo',secret='PRIVATE_TEXT_SAMPLE';
test('unconfigured Coding shows directory portraits without a model or any prior session activity',()=>{
 const project=createCodeActivity(),live=frame({primary:[item('old',0)]});
 const identity={name:'Mira',avatar:'data:image/png;base64,AQ=='};
 const executorIdentity={name:'Aria',avatar:'data:image/png;base64,Ag=='};
 const idle={id,presenceOnly:true,revision:7,identity,executorIdentity};
 assert.ok(project(live).steps.length);
 const detail=project({...live,...idle});
 assert.equal(detail.observerAvatar,identity.avatar);assert.equal(detail.executorAvatar,executorIdentity.avatar);
 assert.deepEqual(detail.steps,[]);assert.equal(detail.working,false);
 assert.equal(detail.turnKey,undefined);assert.equal(detail.writeStamp,'');
 assert.equal(project(idle),undefined);
 assert.equal(project({...idle,executorIdentity:{...executorIdentity,avatar:'file:///secret.png'}}).executorAvatar,'');
 assert.equal(project({...idle,id:'proj-second'}).id,'proj-second');
 assert.ok(project(live).steps.length);
});
function item(call,offset,state='completed',extra={}){
 return {call_id:secret+call,id:'private-'+call,generation:1,tool:'read_file',action:'read',state,
  targets:['C:/Users/'+secret+'/secret.txt'],command:secret,input:secret,brief:secret,title:secret,
  started_at:(t0+offset)*1000,revision:3,...extra};
}
function frame({project=id,revision=1,primary=[],secondary=[],epoch='private-core',peerEpoch=epoch,
  peerProject=project,peerId='private-executor',generation=1,secondaryGeneration=1,
  primaryId='private-Mira',observer='running',executor='running',peerEnabled=true,
  start=t0,peerStart=t0,avatar='',observerPhase='tool',executorPhase='tool'}={}){
 const snapshot={core_epoch:epoch,agent:{id:primaryId,generation,state:observer,submitted_at:new Date(start).toISOString()},
  live:{thought:secret,text:secret},messages:[{from:'user',text:secret}],activity:{items:primary}};
 const peerSnap={core_epoch:peerEpoch,agent:{id:peerId,generation:secondaryGeneration,state:executor,submitted_at:new Date(peerStart).toISOString()},
  live:{thought:secret,text:secret},activity:{items:secondary}};
 const peer=peerEnabled?{scope:{project_id:peerProject},program:'executor',agent:peerSnap.agent,
   snap:peerSnap,identity:{name:'Aria',avatar}}:null;
 const ops=(snap,program)=>programOperations({receipts:snap.activity.items,generation:snap.agent.generation,program});
 return {id:project,revision,snapshot,peer,identity:{name:'Mira',avatar:'file:///private/avatar.png'},
   primaryOps:ops(snapshot,'workspace'),peerOps:ops(peerSnap,'executor'),observerPhase,executorPhase};
}
test('未派工也有双席身份，延迟到达的头像不能带出旧项目活动',()=>{
 const project=createCodeActivity();
 const value=frame({observer:'idle',peerEnabled:false,observerPhase:'idle'});
 const detail=project({...value,executorIdentity:{name:'Aria',avatar:'data:image/png;base64,Ag=='}});
 assert.equal(detail.executorAvatar,'data:image/png;base64,Ag==');
 assert.equal(detail.working,false);
 assert.deepEqual(detail.steps,[]);
 const stale=project({...frame({observer:'idle',peerProject:'proj-other',secondary:[item(0,2)]}),
  executorIdentity:{name:'Aria',avatar:'file:///private/avatar.png'}});
 assert.equal(stale.executorAvatar,'');assert.equal(stale.executor,false);assert.deepEqual(stale.steps,[]);
});
test('Coding 的工具和简报只使用共同标签，未知工具和自填摘要均不外传',()=>{
 assert.deepEqual(codeOperation({tool:'project_map',action:'verify',brief:secret}),
  {tool:'project_map',action:'verify',brief:'验证改动'});
 assert.deepEqual(codeOperation({tool:'core_link',action:'program_send',brief:secret}),
  {tool:'core_link',action:'program_send',brief:'委派执行'});
 assert.deepEqual(codeOperation({tool:'read_file',action:'verify',brief:secret}),
  {tool:'read_file',action:'',brief:'阅读文件'});
 for(const bad of [null,undefined,{tool:'__proto__',action:secret,brief:secret}]){
  assert.deepEqual(codeOperation(bad),{tool:'other',action:'',brief:'工具操作'});
 }
});
test('Mira 和 Aria 同调用号分开归属，按真实毫秒时间交错，事件不含原文、摘要或路径',()=>{
 const project=createCodeActivity();
 const data=frame({primary:[item(1,30,'completed',{tool:'link',action:'dispatch',input_preview:{handoff:secret}}),
  item(2,90,'completed',{tool:'shell-'+secret,action:secret}),item(3,11,'completed',{hidden:true})],
  secondary:[item(1,5,'completed',{tool:'exec_command',exit_code:2,preview:{result:{output:secret}},receipt_version:4}),
   item(2,50,'running',{tool:'edit_file'})]});
 const first=project(data);
 assert.equal(first.working,true);
 assert.equal(first.observerName,'Mira');assert.equal(first.executorName,'Aria');
 assert.deepEqual(first.steps.map(s=>[s.role,s.at-t0,s.state]),[
  ['executor',5,'failed'],['workspace',30,'completed'],['executor',50,'running'],['workspace',90,'completed']]);
 assert.equal(first.steps[0].ok,false);assert.equal(first.steps[0].exitCode,2);
 assert.equal(first.steps[0].receiptVersion,4);
 assert.equal(first.steps[1].receiptVersion,3);assert.equal(first.steps[1].brief,'委派执行');
 assert.equal(first.writeStamp,'');
 assert.equal(first.turnStartedAt,t0+5);
 assert.equal(new Set(first.steps.map(s=>s.id)).size,4);
 assert.doesNotMatch(JSON.stringify(first),/PRIVATE|private|Users|secret\.txt|file:|input_preview|thought|taskTitle|handoff|caller/);
 assert.equal(project(data),undefined);
 assert.equal(project(structuredClone(data)),undefined);
});
test('进度单独变化，Aria 收尾及失败写入，迟到回执不可回退',()=>{
 const project=createCodeActivity();
 const live=elapsed_s=>item(1,13,'running',{tool:'apply_patch',progress:{elapsed_s,worker:secret,phase:'testing',
    wait_hint:secret,tool_count:3,requests:1,current_step:{tool:secret,title:secret}}});
 const first=project(frame({secondary:[live(2)]})),next=project(frame({secondary:[live(8)]}));
 assert.equal(first.steps[0].id,next.steps[0].id);
 assert.equal(next.steps[0].progress.elapsed_s,8);
 assert.doesNotMatch(JSON.stringify(next),/PRIVATE/);
 const done=item(1,13,'completed',{tool:'apply_patch',receipt_version:5,finished_at:t0+100,command_ok:true});
 const final=project(frame({observer:'idle',executor:'idle',secondary:[done,live(2)]}));
 assert.equal(final.turnKey,first.turnKey);
 assert.equal(final.working,false);assert.equal(final.steps.length,1);
 assert.equal(final.steps[0].finishedAt,t0+100);assert.equal(final.steps[0].state,'completed');
 assert.ok(final.writeStamp);
 assert.equal(project(frame({observer:'idle',executor:'idle',secondary:[live(2)]})),undefined);
 const rejected=project(frame({secondary:[{...done,receipt_version:6,command_ok:false}]}));
 assert.equal(rejected.steps[0].state,'failed');assert.equal(rejected.writeStamp,'');
});
test('隔离代次、项目、两侧会话和内核，旧搭档不能跨项目复用，单开独立投影',()=>{
 const project=createCodeActivity();
 const defaults={primary:[item(1,1)],secondary:[item(1,2)]};
 let last=project(frame(defaults));
 for(const options of [{generation:2},{project:'proj-alt'},{primaryId:'other-id'},{epoch:'new-core'},{peerId:'other-peer'},{secondaryGeneration:2},{revision:8}]){
  const changed=project(frame({...defaults,...options}));
  assert.notEqual(changed.turnKey,last.turnKey);
  if(options.generation||options.secondaryGeneration)assert.equal(changed.steps.length,1);
  last=changed;
 }
 for(const options of [{peerProject:'other'},{peerEpoch:'other'},{peerEnabled:false}]){
  const single=createCodeActivity()(frame({...defaults,...options}));
  assert.equal(single.executor,false);assert.deepEqual(single.steps.map(s=>s.role),['workspace']);
 }
 const later=createCodeActivity()(frame({...defaults,executor:'idle',start:t0+9}));
 assert.deepEqual(later.steps.map(s=>s.role),['workspace']);
 const onlyPeer=createCodeActivity()(frame({...defaults,observer:'idle',peerStart:t0+2}));
 assert.deepEqual(onlyPeer.steps.map(s=>s.role),['executor']);
});
test('交错收尾保留另一方较早的工序，单开结束后不带回旧轮或路径头像',()=>{
 for(const miraFirst of [true,false]){
  const project=createCodeActivity();
  const data=frame({primary:[item(1,miraFirst?1:4)],secondary:[item(2,miraFirst?4:1)],
   start:t0+(miraFirst?0:3),peerStart:t0+(miraFirst?3:0),
   observer:miraFirst?'idle':'running',executor:miraFirst?'running':'idle',
   avatar:'data:image/png;base64,../../secret.png'});
  const early=miraFirst?data.snapshot.agent:data.peer.agent;
  early.completed_at=new Date(t0+6).toISOString();
  const initial=project(data);
  assert.equal(initial.steps.length,2);assert.equal(initial.executorAvatar,'');
  const both=structuredClone(data);
  both.snapshot.agent.state=both.peer.agent.state='idle';
  assert.equal(project(both).steps.length,2);
  const solo=structuredClone(both);
  (miraFirst?solo.snapshot.agent:solo.peer.agent).completed_at=new Date(t0+2).toISOString();
  assert.deepEqual(createCodeActivity()(solo).steps.map(s=>s.role),[miraFirst?'executor':'workspace']);
 }
});
test('长命令跨越另一侧大量操作时仍在场，等待用户阶段保持可见',()=>{
 const primary=Array.from({length:70},(_,i)=>item(i,i+10));
 const current=createCodeActivity()(frame({primary,observer:'waiting_user',observerPhase:'waiting_user',
  secondary:[item(1,1,'running',{tool:'exec_command'})]}));
 assert.equal(current.steps.length,32);assert.equal(current.steps[0].role,'executor');
 assert.equal(current.steps[0].state,'running');assert.equal(current.steps[0].tool,'exec_command');
 assert.equal(current.observer,true);assert.equal(current.observerPhase,'waiting_user');
});
test('固定大小，头像同长度变更更新，阻止无关快照触发重绘',()=>{
 const project=createCodeActivity(),primary=Array.from({length:70},(_,i)=>item(i,i+1));
 const a=project(frame({primary,avatar:'data:image/png;base64,AQ=='}));
 assert.equal(a.steps.length,32);
 assert.equal(project(frame({primary,avatar:'data:image/png;base64,AQ=='})),undefined);
 const b=project(frame({primary,avatar:'data:image/png;base64,Ag=='}));
 assert.equal(b.executorAvatar,'data:image/png;base64,Ag==');
 assert.equal(a.turnKey,b.turnKey);
 assert.equal(project(frame({primary,avatar:'data:image/png;base64,Ag=='})),undefined);
});
