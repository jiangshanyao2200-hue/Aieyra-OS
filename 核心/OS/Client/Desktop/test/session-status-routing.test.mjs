import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {setupSessionStatus} from '../ui/session-status.mjs';

function toolbar(t){
 const doc=new EventTarget(),calls=[],notices=[],changes=[];
 const element=()=>Object.assign(new EventTarget(),{
  ownerDocument:doc,dataset:{},classList:{add(){}},append(){},remove(){},setAttribute(){},
 });
 const model=element(),code=element(),iris=element(),indicators=element();
 indicators.hidden=false;let focus;
 code.dataset.projectId='project-one';
 doc.defaultView=Object.assign(new EventTarget(),{CustomEvent,clearTimeout});
 doc.body=element();
 doc.createElement=element;
 doc.getElementById=id=>({'session-indicators':indicators,'model-display':model,'code-module-view':code,'workspace-module-view':iris})[id];
 const navigation={current:'',is(id){return this.current===id;}};
 function navigate(id,key=id){
  navigation.current=id;
  if(id==='conversation-view')doc.body.dataset.conversationId=key.slice('conversation:'.length);
  doc.dispatchEvent(new CustomEvent('workspace-view-change',{detail:{id,key}}));
  // The groups page updates the body only after navigation has published the new key.
  if(id==='group-view')doc.body.dataset.groupId=key.slice('group:'.length);
 }
 const api={onSessionFocus(fn){focus=fn;},async conversation(p){
  calls.push(p);
  if(p.action==='session_usage')return {sessions:[{id:p.id,title:p.id,roles:[]}]};
  if(p.action==='models')return {ok:false,error:'模型列表读取失败'};
  if(p.program!=='workspace')return {ok:false,error:'此版本未启用该程序'};
  return {configured:true,contact:{id:'mira',model_id:'model'},session:{id:'mira-session'}};
 }};
 const status=setupSessionStatus(api,navigation,{doc,home:()=>({session_id:'home-session'}),
  changed:value=>changes.push(value),notice:text=>notices.push(text)});
 t.after(()=>status.close());
 function project(){
  navigate('code-module-view');
  doc.dispatchEvent(new CustomEvent('aieyra:program-agent',{detail:{
   program:'workspace',configured:true,contact:{id:'mira'},session:{id:'mira-session'},
  }}));
 }
 return {api,calls,changes,notices,model,navigate,project,status,iris,doc,indicators,focus};
}

test('leaving Code for a group uses the new group for usage and the model menu',async t=>{
 const {calls,changes,model,navigate,notices,project,status}=toolbar(t);
 project();
 await setImmediate();
 assert.deepEqual(calls[0],{action:'program',program:'workspace',project_id:'project-one'});
 calls.length=0;
 for(const id of ['group-one','group-two']){
  navigate('group-view','group:'+id);
  await setImmediate();
  await status.refresh();
  assert.deepEqual(calls.at(-1),{action:'session_usage',id});
  assert.equal(changes.at(-1).kind,'group');
  assert.equal(changes.at(-1).id,id);
 }
 assert.deepEqual(notices,[]);
 model.onclick({stopPropagation(){}});
 await setImmediate();
 assert.deepEqual(calls.at(-1),{action:'session_usage',id:'group-two'});
 assert.ok(!calls.some(p=>p.program));
 assert.deepEqual(notices,['模型列表读取失败']);
});

test('history drops the previous program projection and private chat retains its own usage',async t=>{
 const {calls,changes,navigate,notices,project,status}=toolbar(t);
 project();
 await setImmediate();
 calls.length=0;
 navigate('panel');
 await setImmediate();
 await status.refresh();
 assert.deepEqual(calls.at(-1),{action:'session_usage',id:'home-session'});
 assert.equal(changes.at(-1).kind,'home');
 navigate('conversation-view','conversation:private-room');
 await setImmediate();
 assert.deepEqual(calls.at(-1),{action:'session_usage',id:'private-room'});
 assert.equal(changes.at(-1).kind,'conversation');
 assert.deepEqual(notices,[]);
});

test('a late Code binding cannot take over the group selected during its read',async t=>{
 const {api,calls,changes,navigate,notices,project,status}=toolbar(t);
 const read=api.conversation;
 let release;
 const pending=new Promise(resolve=>{release=resolve;});
 api.conversation=p=>p.action==='program'?pending:read(p);
 project();
 navigate('group-view','group:current');
 release({ok:false,error:'此版本未启用该程序'});
 await setImmediate();
 await status.refresh();
 assert.deepEqual(calls.at(-1),{action:'session_usage',id:'current'});
 assert.equal(changes.at(-1).id,'current');
 assert.deepEqual(notices,[]);
});

test('a disabled program still reports the error returned by Core',async t=>{
 const {calls,navigate,notices}=toolbar(t);
 navigate('disabled-module-view');
 await setImmediate();
 assert.deepEqual(calls,[{action:'program',program:'disabled'}]);
 assert.deepEqual(notices,['此版本未启用该程序']);
});

test('Iris only accepts the owner of its current project, even if a previous read finishes late',async t=>{
 const {api,changes,doc,iris,navigate,notices}=toolbar(t);
 const reads=new Map();
 api.workspaceCanvas=({action,projectId})=>{
  assert.equal(action,'models');
  return new Promise(resolve=>reads.set(projectId,resolve));
 };
 const owner=id=>({ok:true,value:{owner:{project_id:id,actor_id:'artist-default',session_id:'iris-'+id}}});
 iris.dataset.projectId='first';
 navigate('workspace-module-view');
 assert.equal(changes.at(-1).program,'iris');
 assert.equal(changes.at(-1).usage_scope,undefined);
 iris.dataset.projectId='second';
 doc.dispatchEvent(new Event('workspace-project-change'));
 reads.get('second')(owner('second'));
 await setImmediate();
 reads.get('first')(owner('first'));
 await setImmediate();
 assert.equal(changes.at(-1).usage_scope,'iris-second');
 assert.deepEqual(notices,[]);
 delete iris.dataset.projectId;
 doc.dispatchEvent(new Event('workspace-project-change'));
 assert.equal(changes.at(-1).usage_scope,undefined);
});

test('resuming during an Iris owner read retries the interrupted project once',async t=>{
 const {api,changes,iris,navigate,status}=toolbar(t);
 const reads=[];
 api.workspaceCanvas=()=>new Promise(resolve=>reads.push(session_id=>resolve({ok:true,value:{
  owner:{project_id:'canvas',actor_id:'artist-default',session_id},
 }})));
 iris.dataset.projectId='canvas';
 navigate('workspace-module-view');
 status.suspend();status.resume();
 assert.equal(reads.length,2);
 reads[1]('current');
 reads[0]('interrupted');
 await setImmediate();
 assert.equal(changes.at(-1).usage_scope,'current');
 status.suspend();status.resume();
 assert.equal(reads.length,2);
});

test('contacts and public chat drop the previous ledger until a real group or home takes focus',async t=>{
 const {calls,navigate,notices,model,status,indicators,focus}=toolbar(t);
 navigate('conversation-view','conversation:user-one');
 await setImmediate();
 assert.equal(calls.at(-1).id,'user-one');
 calls.length=0;
 for(const view of ['growth-room-view','contacts-view','contacts-module-view']){
  navigate(view);status.update();await status.refresh();
  model.onclick({stopPropagation(){}});
  assert.equal(indicators.hidden,true);
 }
 assert.deepEqual(calls,[]);
 focus({kind:'group',id:'team'});
 await setImmediate();
 assert.equal(indicators.hidden,false);
 assert.deepEqual(calls,[{action:'session_usage',id:'team'}]);
 for(const kind of ['growth','contacts']){
  focus({kind});await status.refresh();
  assert.equal(indicators.hidden,true);
  assert.equal(calls.length,1);
 }
 navigate('');focus({kind:'group',id:'late'});await setImmediate();
 assert.equal(indicators.hidden,false);
 assert.deepEqual(calls.at(-1),{action:'session_usage',id:'home-session'});
 assert.deepEqual(notices,[]);
});

test('a previous group response cannot restore personal controls in public chat',async t=>{
 const {api,changes,navigate,notices,status,indicators}=toolbar(t);
 let release;
 api.conversation=()=>new Promise(resolve=>{release=resolve;});
 navigate('group-view','group:old');
 const count=changes.length;
 navigate('growth-room-view');
 release({ok:false,error:'old group'});
 await setImmediate();status.update();
 assert.equal(changes.length,count);
 assert.equal(indicators.hidden,true);
 assert.deepEqual(notices,[]);
});
