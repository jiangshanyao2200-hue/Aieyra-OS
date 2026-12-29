import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {setupSessionStatus} from '../ui/session-status.mjs';

function toolbar(t){
 const doc=new EventTarget(),calls=[],notices=[],changes=[];
 const element=tag=>Object.assign(new EventTarget(),{
  tag,ownerDocument:doc,dataset:{},classList:{add(){}},children:[],attrs:{},
  setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},
  append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
  querySelectorAll(tag){return this.children.filter(n=>n.tag===tag);},
  querySelector(tag){return this.querySelectorAll(tag)[0];},close(){},remove(){},
  getBoundingClientRect(){return {left:120,bottom:48,width:200,toJSON:()=>({})};},
 });
 const model=element(),code=element(),iris=element(),indicators=element();
 indicators.hidden=false;let focus;
 code.dataset.projectId='project-one';
 doc.defaultView=Object.assign(new EventTarget(),{CustomEvent,setTimeout,clearTimeout,innerWidth:960,innerHeight:640});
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

test('the shared picker follows the visible program after Iris and the public room',async t=>{
 const {api,calls,notices,navigate,model,indicators,changes}=toolbar(t);
 api.conversation=async p=>{
  calls.push(p);
  if(p.action==='models')return {ok:false,error:'模型列表读取失败'};
  if(p.action==='session_usage')return {sessions:[{id:p.id}]};
  return {configured:true,contact:{id:p.program,model_id:'model'},session:{id:p.program+'-session'}};
 };
 const routes=[
  ['hub-view','center'],['browser-view','browser'],['settings-view','settings'],
  ['control-view','link'],['link-view','link'],['link-module-view','link'],
  ['code-module-view','workspace'],['center-module-view','center'],
  ['operations-module-view','operations'],['servers-module-view','servers'],
 ];
 for(const [page,program] of routes){
  navigate('workspace-module-view');
  navigate('growth-room-view');
  assert.equal(indicators.hidden,true);
  navigate(page);
  await setImmediate();
  assert.equal(indicators.hidden,false,page);
  assert.equal(model.hidden,false,page);
  assert.equal(model.disabled,false,page);
  assert.equal(changes.at(-1).program,program,page);
  calls.length=0;notices.length=0;
  model.onclick({stopPropagation(){}});
  await setImmediate();
  assert.deepEqual(calls,[{action:'models'},{action:'program_open',program,
   ...(program==='workspace'?{project_id:'project-one'}:{})}],page);
  assert.deepEqual(notices,['模型列表读取失败'],page);
 }
});

test('Nova selection writes the active Hub session revision and rejects a late native reply after navigation',async t=>{
 const {api,calls,changes,model,notices,navigate,doc}=toolbar(t);
 const session={id:'nova-session',revision:5,model_id:'one',model_override:true};
 api.conversation=async p=>{
  calls.push(p);
  if(p.action==='models')return [{id:'one',name:'Alpha'},{id:'two',name:'Beta'}];
  if(p.action==='session_usage')return {sessions:[{id:p.id}]};
  if(p.action==='session_model'){
   session.model_id=p.model_id;session.revision++;
   return {ok:true};
  }
  if(p.program!=='center')throw Error('Wrong program owner');
  return {configured:true,contact:{id:'nova',model_id:'one'},session:{...session}};
 };
 const menus=[],dismissals=[];let reply;
 api.sessionModelMenu=async request=>{
  if(request.action==='dismiss'){dismissals.push(request.request_id);return;}
  menus.push(request);
  return new Promise(resolve=>{reply=label=>resolve({id:request.items.find(x=>x.label===label).id});});
 };
 const click=async()=>{model.onclick({stopPropagation(){}});await setImmediate();};
 navigate('hub-view');
 await setImmediate();await click();
 assert.deepEqual(notices,[]);
 assert.equal(menus[0].items.find(x=>x.selected)?.label,'Alpha');
 reply('Beta');await setImmediate();
 const writes=()=>calls.filter(p=>p.action==='session_model');
 assert.deepEqual(writes(),[{action:'session_model',id:'nova-session',model_id:'two',revision:5}]);
 assert.equal(changes.at(-1).model_id,'two');
 const handoff=doc.body.children.find(n=>n.className==='session-handoff');
 assert.equal(handoff.hidden,false);
 await click();
 assert.equal(handoff.hidden,true);
 assert.equal(menus[1].items.find(x=>x.selected)?.label,'Beta');
 navigate('conversation-view','conversation:private');
 reply('Alpha');await setImmediate();
 assert.deepEqual(dismissals,[menus[1].request_id]);
 assert.equal(writes().length,1);
 assert.equal(changes.at(-1).id,'private');
 assert.deepEqual(notices,[]);
});

test('when no chat model is selectable, inheritance stays available alongside model settings',async t=>{
 const {api,model,navigate,notices}=toolbar(t);
 const menus=[],writes=[];let opened=0;
 let models=[];
 api.openModelSettings=async()=>{opened++;};
 api.sessionModelMenu=async({items})=>{
  menus.push(items.map(i=>i.label));
  return {id:items.find(i=>i.label==='添加模型')?.id};
 };
 api.conversation=async p=>{
  if(p.action==='models')return models;
  if(p.action==='session_usage')return {sessions:[{id:p.id,revision:1,model_override:false,roles:[]}]};
  if(p.action==='session_model')writes.push(p);
  return {configured:true,contact:{id:'nova',model_inherited:true,model_id:'retired'},session:{id:'nova-session',revision:1}};
 };
 const click=async()=>{model.onclick({stopPropagation(){}});await setImmediate();};
 for(const [page,key,inherit] of [
  ['','',''],['hub-view','hub','跟随 Eyra'],
  ['conversation-view','conversation:private','使用角色默认模型'],
  ['group-view','group:team','使用角色默认模型'],
 ]){
  navigate(page,key);
  await setImmediate();await click();
  assert.deepEqual(menus.at(-1),[inherit,'添加模型'].filter(Boolean),page);
  models=[{id:'disabled',enabled:false},{id:'image',kind:'image'},{id:'video',kind:'video'}];
 }
 assert.equal(opened,4);
 models.push({id:'chat',name:'Text'});
 await click();
 assert.deepEqual(menus.at(-1),['使用角色默认模型','Text']);
 assert.equal(opened,4);
 assert.deepEqual(writes,[]);assert.deepEqual(notices,[]);
});

test('a Code model click without a project explains the missing owner and does not borrow a session',async t=>{
 const {doc,calls,notices,navigate,model}=toolbar(t);
 delete doc.getElementById('code-module-view').dataset.projectId;
 navigate('code-module-view');
 model.onclick({stopPropagation(){}});
 await setImmediate();
 assert.deepEqual(calls,[]);
 assert.match(notices[0],/先选择编程项目/);
});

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
 const {api,changes,doc,iris,navigate,notices,model,calls}=toolbar(t);
 const reads=new Map();
 api.workspaceCanvas=({action,projectId})=>{
  assert.equal(action,'iris_usage');
  return new Promise(resolve=>reads.set(projectId,resolve));
 };
 const owner=id=>({ok:true,value:{summary:{samples:2,image:{samples:1}},context:{tokens:123},owner:{project_id:id,actor_id:'artist-default',session_id:'iris-'+id}}});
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
 assert.equal(changes.at(-1).usageSummary.image.samples,1);
 assert.equal(changes.at(-1).context.tokens,123);
 assert.equal(model.hidden,true);assert.equal(model.disabled,true);
 model.onclick({stopPropagation(){}});
 assert.deepEqual(calls,[]);
 assert.deepEqual(notices,[]);
 delete iris.dataset.projectId;
 doc.dispatchEvent(new Event('workspace-project-change'));
 assert.equal(changes.at(-1).usage_scope,undefined);
 assert.equal(changes.at(-1).usageSummary,undefined);
 navigate('conversation-view','conversation:one');
 assert.equal(model.hidden,false);assert.equal(model.disabled,false);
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
 assert.equal(reads.length,3);
 reads[2]('current');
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
 // Host extensions.cjs normalizes contacts directory focus to null; null must also clear group selection & stop polling.
 focus({kind:'group',id:'team-two'});
 await setImmediate();
 assert.equal(indicators.hidden,false);
 assert.deepEqual(calls.at(-1),{action:'session_usage',id:'team-two'});
 const countAfterGroup=calls.length;
 focus(null);
 await status.refresh();
 assert.equal(indicators.hidden,true);
 assert.equal(calls.length,countAfterGroup);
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

test('home menu does not depend on usage or a stalled settings pool',async t=>{
 const {api,calls,notices,model}=toolbar(t);
 api.onboard=()=>new Promise(()=>{});
 model.onclick({stopPropagation(){}});
 await new Promise(r=>setTimeout(r,460));
 assert.deepEqual(calls,[{action:'models'}]);
 assert.deepEqual(notices,['模型列表读取失败']);
});

test('model labels preserve DeepSeek and its version',async()=>{
 const {displayModelName,modelMenuLabel}=await import('../ui/model-ui.mjs');
 for(const raw of ['DeepSeek-V4-Pro','deepseek-v4-pro','deepseek-ai/deepseek_v4_pro','Deep Seek V 4 Pro']){
  assert.equal(displayModelName(raw),'DeepSeek V4 Pro');
  assert.equal(modelMenuLabel(raw),'DeepSeek V4 Pro');
 }
 assert.equal(modelMenuLabel('wire-alpha'),'wire-alpha');
 assert.equal(displayModelName('deepseek-chat'),'DeepSeek Chat');
 assert.equal(displayModelName('gpt-5'),'GPT 5');
});
