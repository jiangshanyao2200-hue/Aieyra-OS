'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createContactsRoom}=require('../host/contacts-room.cjs');

test('private, group and co-creation windows share the saved reader layout and only center the initial preset',async()=>{
 const {contactChatLayout,normalizeChatLayout,chatMargins}=await import('../ui/chat-layout.mjs');
 const preset=require('../../../Theme/official/default/profile.json').profile;
 const stock=Object.freeze({...preset.chatLayout});
 for(const p of [undefined,{}, {chatLayout:{top:32}}, {version:'missing',chatLayout:stock}]){
  const layout=normalizeChatLayout(contactChatLayout(p));
  assert.equal(layout.position,50);
  assert.deepEqual(chatMargins(800,1370,layout.position),{left:285,right:285});
 }
 for(const position of [0,20,25,50,76.25,100]){
  const saved=Object.freeze({position,maxWidth:620,textSize:18.5,top:44,eyraName:22,eyraTextGap:14});
  const profile=Object.freeze({chatLayout:saved});
  assert.equal(contactChatLayout(profile),saved);
  const layout=normalizeChatLayout(contactChatLayout(profile));
  assert.equal(layout.position,position);
  for(const k of Object.keys(saved))assert.equal(layout[k],saved[k]);
  assert.deepEqual(chatMargins(layout.maxWidth,460,position),{left:0,right:0});
 }
 assert.deepEqual(stock,preset.chatLayout);
});

function fixture(){
 let notify,seat=1,delivery=async()=>({ok:true}),read=null;
 const network=[];
 const call=createContactsRoom({
  subscribe(fn){notify=fn;},
  status:()=>({signedIn:!!seat}),
  async growth(payload){
   network.push(payload);
   if(payload.action==='room'){
    if(read)return read;
    return seat?{ok:true,seat,messages:[],unchanged:!!payload.last}:{ok:false,state:'signedOut'};
   }
   if(payload.action==='discuss')return delivery();
   return {ok:true};
  }
 });
 return {
  call,network,change(value){seat=value;notify(!!seat);},
  deliver(fn){delivery=fn;},read(value){read=value;},
  async room(){return (await call({action:'room',last:40})).draft;},
  save:(draft,text)=>call({action:'draft_save',seat,text,revision:draft.revision}),
  send:draft=>call({action:'discuss',seat,revision:draft.revision,content:draft.text.trim()})
 };
}

test('the quick room and its window share local text even when the message list is unchanged',async()=>{
 const f=fixture(),initial=await f.room();
 const saved=await f.save(initial,'还没发出去的内容');
 assert.deepEqual(await f.room(),saved.draft);
 assert.deepEqual(f.network.map(p=>p.action),['room','room']);
 const conflict=await f.save(initial,'迟到的修改');
 assert.equal(conflict.code,'ROOM_DRAFT_CONFLICT');
 assert.deepEqual(conflict.draft,saved.draft);
 assert.equal((await f.send(initial)).ok,false);
 assert.equal((await f.room()).text,saved.draft.text);
 assert.equal((await f.save(saved.draft,'x'.repeat(1801))).ok,false);
 assert.equal((await f.call({action:'draft_save',seat:2,revision:saved.draft.revision,text:'错位'})).ok,false);
});

test('a claimed edit sends once across windows, then late writes cannot restore it',async()=>{
 const f=fixture(),{draft}=await f.save(await f.room(),'  一条消息  ');
 let finish;
 f.deliver(()=>new Promise(resolve=>{finish=resolve;}));
 const pending=f.send(draft);
 assert.equal((await f.room()).sending,true);
 assert.equal((await f.send(draft)).ok,false);
 assert.equal((await f.save(draft,'同时输入')).ok,false);
 const sent=f.network.filter(p=>p.action==='discuss');
 assert.equal(sent.length,1);
 assert.equal(sent[0].content,'一条消息');
 assert.deepEqual(Object.keys(sent[0]).sort(),['action','content','request','seat']);
 finish({ok:true});
 const delivered=await pending;
 assert.equal(delivered.draft.text,'');
 assert.equal(delivered.draft.sending,false);
 assert.equal((await f.save(draft,'旧草稿')).ok,false);
 assert.deepEqual(await f.room(),delivered.draft);
});

test('a retry from a second window retains the original request id',async()=>{
 const f=fixture(),{draft}=await f.save(await f.room(),'重新确认');
 f.deliver(async()=>{throw Error('连接中断');});
 await assert.rejects(f.send(draft),/连接中断/);
 assert.deepEqual(await f.room(),draft);
 f.deliver(async()=>({ok:true}));
 assert.equal((await f.send(await f.room())).ok,true);
 const requests=f.network.filter(p=>p.action==='discuss').map(p=>p.request);
 assert.equal(requests.length,2);
 assert.ok(requests[0]);
 assert.equal(requests[0],requests[1]);
});

test('logout and sign-in invalidate drafts, old reads and late acknowledgements',async()=>{
 const f=fixture(),{draft}=await f.save(await f.room(),'旧身份');
 let finishRead,finishSend;
 f.read(new Promise(resolve=>{finishRead=resolve;}));
 f.deliver(()=>new Promise(resolve=>{finishSend=resolve;}));
 const pendingRead=f.call({action:'room'}),pendingSend=f.send(draft);
 f.change(0);f.read(null);
 assert.equal((await f.call({action:'room'})).state,'signedOut');
 f.change(2);
 const blank=await f.room();
 assert.equal(blank.text,'');
 const next=await f.save(blank,'新身份');
 finishRead({ok:true,seat:1,messages:[{content:'旧记录'}]});
 finishSend({ok:true});
 assert.equal((await pendingRead).code,'ROOM_CHANGED');
 assert.equal((await pendingSend).code,'ROOM_CHANGED');
 assert.deepEqual(await f.room(),next.draft);
 f.change(1);
 assert.equal((await f.room()).text,'');
 assert.equal((await f.save(draft,'迟到的保存')).ok,false);
});

function renewalRoom(){
 let notify,owner='A',seat=7,fetchRoom,deliver=async()=>({ok:true});
 const posts=[];
 const call=createContactsRoom({
  subscribe(fn){notify=fn;},
  status:()=>({signedIn:!!owner,user:owner?{id:owner}:null}),
  async growth(p){
   if(p.action==='room')return fetchRoom?fetchRoom():{ok:true,seat,messages:[],unchanged:true};
   assert.equal(p.action,'discuss');posts.push(p);return deliver();
  }
 });
 return {
  posts,room:()=>call({action:'room'}),read(fn){fetchRoom=fn;},delivery(fn){deliver=fn;},
  renew(id=owner,s=seat){owner=id;seat=s;notify(!!id);},
  save:(draft,text)=>call({action:'draft_save',revision:draft.revision,seat,text}),
  send:draft=>call({action:'discuss',revision:draft.revision,seat,content:draft.text.trim()})
 };
}

test('same user renewal waits for the same seat before resuming a shared room draft',async()=>{
 const f=renewalRoom(),{draft}=await f.save((await f.room()).draft,'  正在写  ');
 f.renew();f.renew();
 assert.equal((await f.save(draft,'过时')).code,'ROOM_CHANGED');
 assert.equal((await f.send(draft)).code,'ROOM_CHANGED');
 f.read(async()=>{throw Error('暂时离线');});await assert.rejects(f.room(),/暂时离线/);
 f.read(null);
 const recovered=(await f.room()).draft;
 assert.equal(recovered.text,draft.text);assert(recovered.revision>draft.revision);
 assert.deepEqual(Object.keys(recovered).sort(),['revision','sending','text']);
 assert.equal((await f.save(draft,'迟到')).code,'ROOM_DRAFT_CONFLICT');
 assert.deepEqual((await f.room()).draft,recovered);
 assert.equal(f.posts.length,0);
});

test('an uncertain send keeps its request on renewal and only a fresh user action retries it',async()=>{
 const f=renewalRoom(),{draft}=await f.save((await f.room()).draft,'第一条');
 f.delivery(async()=>{throw Error('未确认');});
 await assert.rejects(f.send(draft),/未确认/);
 f.renew();
 const again=(await f.room()).draft;
 assert.equal(again.text,draft.text);assert.equal(f.posts.length,1);
 assert.equal((await f.send(draft)).ok,false);
 f.delivery(async()=>({ok:true}));
 assert.equal((await f.send(again)).ok,true);
 assert.equal(f.posts.length,2);assert(f.posts[0].request);
 assert.equal(f.posts[0].request,f.posts[1].request);
 const next=await f.save((await f.room()).draft,'第二条');
 await f.send(next.draft);
 assert.notEqual(f.posts[1].request,f.posts[2].request);
 assert.equal((await f.room()).draft.text,'');
});

test('renewal during a send keeps the lock until settlement, and invalidates late reads',async()=>{
 const f=renewalRoom(),{draft}=await f.save((await f.room()).draft,'仍在发送');
 let read,done;
 f.read(()=>new Promise(r=>{read=r;}));f.delivery(()=>new Promise(r=>{done=r;}));
 const old=f.room(),pending=f.send(draft);
 f.renew();f.read(null);
 const locked=(await f.room()).draft;
 assert.equal(locked.text,draft.text);assert.equal(locked.sending,true);
 assert.equal((await f.send(locked)).ok,false);
 read({ok:true,seat:7});done({ok:false});
 assert.equal((await old).code,'ROOM_CHANGED');assert.equal((await pending).code,'ROOM_CHANGED');
 const next=(await f.room()).draft;
 assert.equal(next.text,draft.text);assert.equal(next.sending,false);assert.equal(f.posts.length,1);
});

test('a delivered send clears the shared draft even when same-account renewal happened mid-flight',async()=>{
 const f=renewalRoom(),{draft}=await f.save((await f.room()).draft,'已发出的消息');
 let done;
 f.delivery(()=>new Promise(r=>{done=r;}));
 const pending=f.send(draft);
 f.renew();
 done({ok:true});
 assert.equal((await pending).code,'ROOM_CHANGED');
 const after=(await f.room()).draft;
 assert.equal(after.text,'','delivered message must not remain stuck in shared draft after renewal');
 assert.equal(after.sending,false);
 assert.equal(f.posts.length,1);
});

test('sign out, different user, different seat, disabled and invalid membership clear suspended drafts',async()=>{
 for(const kind of ['signedOut','disabled','invalid','switch','seat','logout']){
  const f=renewalRoom(),{draft}=await f.save((await f.room()).draft,'仅本人');
  f.renew();
  if(kind==='switch')f.renew('B',7);
  else if(kind==='seat')f.renew('A',8);
  else if(kind==='logout'){f.renew('');f.renew('A');}
  else{
   f.read(async()=>kind==='invalid'?{ok:true,seat:0}:{ok:false,state:kind});
   await f.room();f.read(null);
  }
  const next=(await f.room()).draft;
  assert.equal(next.text,'',kind);assert(next.revision>draft.revision);
  assert.equal((await f.save(draft,'迟到')).ok,false);
  assert.equal(f.posts.length,0);
 }
});

for(const response of ['other-seat','invalid','disabled','signedOut','same-seat'])test('an old '+response+' read cannot retire a newer room edit',async()=>{
 const f=renewalRoom();
 await f.room();f.renew();
 let resolve;
 f.read(()=>new Promise(done=>{resolve=done;}));
 const stale=f.room();
 f.read(null);
 const latest=await f.room(),saved=await f.save(latest.draft,'较新的已保存输入');
 assert(saved.ok);
 resolve(['disabled','signedOut'].includes(response)?{ok:false,state:response}:
  {ok:true,seat:response==='invalid'?0:response==='same-seat'?7:9,messages:[]});
 const old=await stale;
 assert.equal(!!old.ok,response==='same-seat');
 const current=await f.room();
 assert.deepEqual(current.draft,saved.draft);
 assert.equal(current.draftSession,latest.draftSession);
});
test('a late first read must not revive a room disabled before it had an owner',async()=>{
 const f=renewalRoom();
 let resolve;
 f.read(()=>new Promise(done=>{resolve=done;}));
 const stale=f.room();
 f.read(async()=>({ok:false,state:'disabled'}));
 assert(!(await f.room()).ok);
 resolve({ok:true,seat:7,messages:[]});
 assert.equal((await stale).code,'ROOM_CHANGED');
});
test('only continuous room membership can reclaim a local unsaved editor',async()=>{
 const f=renewalRoom(),start=await f.room(),session=start.draftSession;
 assert.equal(typeof session,'string');assert(session);
 const saved=await f.save(start.draft,'第一份');
 f.renew();f.renew();
 const next=await f.room();
 assert.equal(next.draftSession,session);
 assert(next.draft.revision>saved.draft.revision);
 await f.send(next.draft);
 assert.equal((await f.room()).draftSession,session);
 assert.deepEqual(Object.keys(f.posts[0]).sort(),['action','content','request','seat']);
 for(const change of [()=>f.renew('B',7),()=>f.renew('B',9),()=>{f.renew('');f.renew('B',9);}]){
  const prior=(await f.room()).draftSession;
  change();
  const after=await f.room();
  assert.notEqual(after.draftSession,prior);
 }
});
