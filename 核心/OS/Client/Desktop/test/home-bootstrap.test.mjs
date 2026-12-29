import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {TaskView} from '../ui/task-view.mjs';
import {SendQueue} from '../ui/send-queue.mjs';
import {createDraftPersistence} from '../ui/draft-persistence.mjs';
import {createReadFailureTracker} from '../ui/failure-notice.mjs';

// Run Home's poll, restore, task selection and persistence together without a window.
const source=readFileSync(new URL('../../../Program/os/app.mjs',import.meta.url),'utf8');
function section(start,end){
  const from=source.indexOf(start),to=source.indexOf(end,from);
  assert.ok(from>=0&&to>from,start);
  return source.slice(from,to);
}
const code=[
  section('  const recoveredChecks=', '  const recoveredSends='),
  section('  function check(result)','  function removePending('),
  section('  function accept(next,mark)','  api.onSelectTask'),
  section('  async function poll()', '  // AI-NODE: eyra.send'),
  section('  async function initializeHome(', "  checkpoint('dock')"),
  '({poll,saveDraft,switchTask,confirmRecovered})',
].join('\n');

function renderer(storage=new Map()){
  const noop=()=>{},saved=[],selected=[],notices=[];
  const message={disabled:true,value:''},node={hidden:true,dataset:{},classList:{toggle:noop,add:noop}};
  const draft={value:'keep',pastes:'',attachments:[{name:'a.txt'}],outbox:[
    {session_id:'old',request_id:'unknown',text:'waiting',delivery:'pending'},
  ]};
  const snapshot={session_id:'home',version:1,revision:1,cursor:0,roles:[],messages:[]};
  const initial={snapshot,composer_draft:{token:'fixture',draft}};
  let ready=0,files=[];
  const api={
    bootstrap:async()=>initial,updateReady:async()=>{ready++},
    snapshot:async({task_id})=>{selected.push(task_id);return {...snapshot,session_id:task_id}},
  };
  const state={
    api,bootstrap:Promise.resolve({ok:false,error:'first read unavailable'}),taskView:new TaskView(),
    polling:false,closed:false,readsPaused:false,pollTimer:0,readEpoch:0,disconnected:false,
    snapshotReadFailure:createReadFailureTracker('home',()=>1),setTimeout:noop,clearTimeout:noop,
    snapshot:null,cursor:0,pendingTask:'',sending:false,composing:false,switchingTask:false,primaryDraftSession:'',
    durableDraft:createDraftPersistence(async body=>{saved.push(body.draft)}),outbox:new Map(),
    sessionStorage:{get length(){return storage.size},key:i=>[...storage.keys()][i],
      getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    document:{body:{dataset:{}}},$:id=>id==='message'?message:node,checkpoint:noop,
    paste:{restore:value=>{message.value=value},save:()=>''},
    attachments:{restore:s=>{files=JSON.parse(s)},save:()=>JSON.stringify(files),values:()=>files},
    console:{error:noop},notice:text=>notices.push(text),companion:{initialize:noop},
    WorkspacePresentation:class{ingest(){}},SendQueue,history:{reset:noop,update:noop},
    asks:{prepare:noop,update:noop},subconscious:{update:noop},themeSounds:{observe:noop},
    activeStates:new Set(),navigation:{},hubTelemetry:null,performance:{getEntriesByName:()=>[{}]},
    desktop:{update:noop},sendRecovery:{paint:noop},recoveredSends:{paint:noop},
    applyTheme:noop,toggleComposer:noop,syncAttachmentReferences:noop,awaitingComposer:'',
    paintAnchors:noop,paintTasks:noop,paintScene:noop,paintPanel:noop,
  };
  const home=runInNewContext(code,state);
  const flush=async()=>{home.saveDraft();await state.durableDraft.drain()};
  return {...home,flush,api,state,initial,message,storage,saved,selected,notices,ready:()=>ready};
}

test('Home retries the full first read before accepting input or flushing a draft',async()=>{
  const h=renderer();
  await h.poll();
  assert.equal(h.message.disabled,true);
  await h.flush();
  assert.equal(h.saved.length,0);
  assert.deepEqual(h.selected,[]);
  await h.poll();
  assert.equal(h.state.taskView.id,'home');
  assert.equal(h.ready(),1);
  assert.equal(h.message.disabled,false);
  assert.equal(h.message.value,'keep');
  assert.equal(h.state.outbox.get('old')[0].request_id,'unknown');
  h.message.value+=' editing';
  await h.flush();
  assert.deepEqual(h.saved,[{...h.initial.composer_draft.draft,value:'keep editing'}]);
  await h.poll();
  assert.deepEqual(h.selected,['home']);
  assert.equal(h.ready(),1);
  assert.equal(h.message.value,'keep editing');
});

test('a paused or superseded bootstrap cannot authorize a close write or start a second read',async()=>{
  const h=renderer();
  await h.poll();
  let release,reads=0;
  h.api.bootstrap=()=>{reads++;return new Promise(resolve=>{release=resolve})};
  const pending=h.poll();
  await h.poll();
  assert.equal(reads,1);
  h.state.readsPaused=true;
  h.state.readEpoch++;
  release(h.initial);
  await pending;
  await h.flush();
  assert.equal(h.ready(),0);
  assert.equal(h.state.primaryDraftSession,'');
  assert.equal(h.saved.length,0);
  assert.equal(h.storage.has('draft:home'),false);
});

test('reconnect keeps newer window text and opens a requested task only after restoring Home',async()=>{
  const h=renderer();
  h.storage.set('draft:home','newer');
  await h.poll();
  await h.switchTask('child');
  assert.deepEqual(h.selected,[]);
  await h.poll();
  assert.equal(h.ready(),1);
  assert.deepEqual(h.selected,['child']);
  assert.equal(h.state.taskView.id,'child');
  assert.equal(h.storage.get('draft:home'),'newer');
  assert.equal(h.state.primaryDraftSession,'home');
  await h.flush();
  assert.equal(h.saved.at(-1).value,'newer');
  assert.equal(h.saved.at(-1).outbox[0].request_id,'unknown');
});

test('a slow host readiness acknowledgement does not block the first task refresh',async()=>{
  const h=renderer();
  let release;
  h.state.bootstrap=Promise.resolve(h.initial);
  h.api.updateReady=()=>new Promise(resolve=>{release=resolve});
  const opening=h.poll();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.message.disabled,false);
  await h.poll();
  release();
  await opening;
  assert.deepEqual(h.selected,['home']);
});

test('a confirmed old send stays retired when Home reloads offline in the same window',async()=>{
  const h=renderer(),requests=[];
  const [waiting]=h.initial.composer_draft.draft.outbox;
  const received={...waiting,request_id:'accepted',text:'already received'};
  h.initial.composer_draft.draft.outbox.push(received);
  h.api.sendReceipt=async p=>{
    requests.push(p.request_id);
    return {request_id:p.request_id,accepted:p.request_id===received.request_id&&p.message===received.text};
  };
  await h.poll();
  await h.poll();
  await new Promise(resolve=>setImmediate(resolve));
  h.message.value+=' editing';
  await h.flush();
  assert.deepEqual(requests,['unknown','accepted']);
  assert.deepEqual(h.saved.at(-1).outbox,[waiting]);

  const next=renderer(h.storage);
  next.initial.composer_draft.draft=h.saved.at(-1);
  next.state.bootstrap=Promise.resolve(next.initial);
  next.api.sendReceipt=async p=>{requests.push(p.request_id);throw Error('offline')};
  await next.poll();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(next.message.value,'keep editing');
  next.message.value+=' again';
  await next.flush();
  assert.deepEqual(next.saved.at(-1).outbox,[waiting]);
  assert.deepEqual(requests,['unknown','accepted','unknown']);
});

test('a delayed receipt cannot remove a replacement with the same request ID',async()=>{
  const h=renderer();
  await h.poll();
  await h.poll();
  const [entry]=h.state.outbox.get('old');
  let release;
  h.api.sendReceipt=()=>new Promise(resolve=>{release=resolve});
  const check=h.confirmRecovered(entry);
  const newer={...entry,text:'replacement'};
  h.state.outbox.set('old',[newer]);
  h.storage.set('send-attempt:old',JSON.stringify([newer]));
  release({request_id:entry.request_id,accepted:true});
  assert.equal(await check,false);
  await h.flush();
  assert.deepEqual(h.saved.at(-1).outbox,[newer]);
  assert.deepEqual(JSON.parse(h.storage.get('send-attempt:old')),[newer]);
});

test('a failed window write preserves the last pending row until a successful check',async()=>{
  const h=renderer();
  await h.poll();
  await h.poll();
  const [entry]=h.state.outbox.get('old');
  h.api.sendReceipt=async()=>({request_id:entry.request_id,accepted:true});
  const write=h.state.sessionStorage.setItem;
  h.state.sessionStorage.setItem=()=>{throw Error('storage unavailable')};
  await assert.rejects(h.confirmRecovered(entry),/storage unavailable/);
  assert.equal(h.state.outbox.get('old')[0],entry);
  assert.equal(h.saved.length,0);
  h.state.sessionStorage.setItem=write;
  assert.equal(await h.confirmRecovered(entry),true);
  assert.deepEqual(h.saved.at(-1).outbox,[]);
  assert.equal(h.storage.get('send-attempt:old'),'[]');
});
