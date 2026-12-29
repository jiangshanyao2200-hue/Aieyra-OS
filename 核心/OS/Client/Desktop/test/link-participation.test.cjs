// AI-CHAIN: link.sharing -> link.canvas | 当前会话邀请与答复 | link | link.program-chat
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createDesktopTools}=require('../host/desktop-tools.cjs');
const {createLinkParticipation}=require('../host/link-participation.cjs');
const {createProgramServiceAuthority}=require('../host/program-service-authority.cjs');
function fixture(t){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'lino-session-'));
 t.after(()=>fs.rmSync(profile,{recursive:true,force:true}));
 const office={available:true,office_id:'a'.repeat(32),origin:'http://127.0.0.1:18088'};
 let now=100;
 const session={id:'lino-native',state:'running'};
 const row={program:'link',tool_grants:['link','toolbox'],program_session:session};
 const readOffice=async()=>office, factory=()=>createLinkParticipation({readOffice,profile,now:()=>now});
 const chat=factory(),binding={configured:true,session,contact:row};
 const snap={agent:session,messages:[]};
 const host=createDesktopTools({sessionId:'home',readOffice,linkParticipation:chat,
  authorizeSession:createProgramServiceAuthority(async()=>[row])});
 let num=0;
 return {factory,chat,profile,snap,office,row,binding,id:session.id,advance:()=>{now+=61000;},
  dispatch:(args,id=session.id)=>host.call({action:'lino_office',arguments:args},id),
  send:(message,fields={})=>chat.send({id:session.id,request_id:'q'+(++num),message,...fields}),
  tool:args=>chat.tool(session.id,office.office_id,args),
  activity:()=>chat.rows(office.office_id)};
}
test('Lino reports only to the correctly bound conversation and does not duplicate on refresh',async t=>{
 const {factory,binding,chat,snap,id}=fixture(t);
 await chat.attach({...binding,contact:{...binding.contact,program:'workspace'}});
 assert.equal(chat.project(id,snap),snap);
 await chat.attach(binding);
 assert.equal(chat.project('codex',snap),snap);
 const view=chat.project(id,snap);assert.match(view.messages[0].text,/已接入 Aieyra Link/);
 assert.equal(chat.project(id,view).messages.length,1);assert.equal(snap.messages.length,0);
 const next=factory();await next.attach(binding);
 assert.deepEqual(next.project(id,snap).messages,view.messages);
 chat.clear(id);assert.equal(chat.project(id,snap),snap);
});
test('user and Lino consent separately, only genuine work is projected, withdrawal survives restart',async t=>{
 const {factory,profile,binding,chat,snap,id,send,dispatch,activity,tool,advance}=fixture(t);
 await chat.attach(binding);assert.equal(send('OS 同步官网'),undefined);
 chat.project(id,snap);
 for(const sample of ['可以','都可以按照理解来','例如「OS 同步官网」','怎么同步官网','源码可以分享吗'])assert.equal(send(sample),undefined);
 assert.equal(send('OS 同步官网',{id:'other'}),undefined);
 assert.equal(send('OS 仅本机'),undefined);
 const result=await dispatch({action:'participate',choice:'public'});
 assert.equal(result.participation.state,'pending');
 assert.deepEqual(activity(),[]);
 assert.match(chat.project(id,snap).messages[0].text,/公开开发议程.*源码吗/);
 const answer=send('OS 仅本机',{request_id:'first'});
 await answer();assert.equal(tool({action:'pulse'}).state,'local');
 assert.deepEqual(activity(),[]);
 const working=()=>tool({action:'progress',phase:'start',id:'123',tool:'apply_patch'});
 working();assert.equal(activity()[0].sharing,'local');
 advance();assert.deepEqual(activity(),[]);
 await send('OS 同步官网')();working();assert.equal(activity()[0].sharing,'public');
 assert.equal(activity()[0].activity,'editing');
 await send('撤回共创')();assert.deepEqual(activity(),[]);
 assert.equal(send('OS 仅本机',{request_id:'first'}),undefined);
 const next=factory();await next.attach(binding);
 assert.match(next.project(id,snap).messages[0].text,/不参与/);
 const file=fs.readdirSync(path.join(profile,'lino-participation'))[0];
 assert.doesNotMatch(fs.readFileSync(path.join(profile,'lino-participation',file),'utf8'),/lino-native|同步官网|撤回共创/);
});
test('other programs, agent-supplied user fields, stale offices and ambiguous answers cannot opt in',async t=>{
 const {binding,chat,snap,id,send,dispatch,office,tool}=fixture(t);
 await chat.attach(binding);chat.project(id,snap);
 await assert.rejects(dispatch({action:'participate',choice:'public'},'codex'));
 await assert.rejects(dispatch({action:'participate',choice:'public',user:'public'}));
 await dispatch({action:'participate',choice:'public'});chat.project(id,snap);
 const pending=send('OS 同步官网');
 office.office_id='b'.repeat(32);await pending();await chat.attach(binding);
 assert.equal(tool({action:'pulse'}).user,'pending');
 await dispatch({action:'participate',choice:'public'});chat.project(id,snap);
 await send('其他项目')();await dispatch({action:'participate',choice:'public'});
 assert.equal(tool({action:'pulse'}).state,'other');
 assert.equal(send('同步官网'),undefined);
});
test('only a direct answer to a current OS invitation allows sharing this change',async t=>{
 const {binding,chat,snap,id,send,dispatch,tool,activity}=fixture(t);
 await chat.attach(binding);
 const view=()=>chat.project(id,snap).messages.at(-1).text;
 assert.doesNotMatch(view(),/？/);
 for(const choice of ['other','public']){
  await dispatch({action:'participate',choice});
  if(choice==='other'){assert.doesNotMatch(view(),/？/);assert.equal(send('好'),undefined);}
 }
 assert.match(view(),/源码吗？/);
 await send('都可以按照理解来')();
 assert.doesNotMatch(view(),/？/);
 assert.equal(send('好'),undefined);
 for(const choice of ['other','public'])await dispatch({action:'participate',choice});
 view();await send('愿意！')();
 assert.equal(tool({action:'pulse'}).source_requested,true);
 tool({action:'progress',phase:'start',id:'w',tool:'apply_patch'});
 assert.equal(activity()[0].by_account,true);
 await send('撤回共创')();
 assert.equal(tool({action:'pulse'}).source_requested,false);
 assert.deepEqual(activity(),[]);
});
