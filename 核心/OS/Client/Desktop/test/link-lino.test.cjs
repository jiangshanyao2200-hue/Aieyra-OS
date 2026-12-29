// AI-CHAIN: link.canvas -> desktop.ipc | Lino desktop boundary | link | link.entry
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createProgramServiceAuthority}=require('../host/program-service-authority.cjs');
const {createDesktopTools}=require('../host/desktop-tools.cjs');
const seat='ext-seat-test',revision='a'.repeat(64);
const native={id:'lino',state:'running'};
const row={program:'link',tool_grants:['link','toolbox'],program_session:native,sessions:[{id:'extra',state:'running'}]};
const operation=args=>({action:'lino_office',arguments:args});
const retirement={action:'retire',seat,revision,summary:'复查移动端字号。'};
const office={origin:'http://127.0.0.1:17871',available:true,office_id:'b'.repeat(32)};
function fixture(t){
 const state={row,office,decision:0,requests:[],dialogs:[],review:{seat,station:'测试',revision,open_tasks:0,scopes:[],
  counts:{messages:1,tasks:0,plans:0,quotes:0,documents:0,checkpoints:0,memories:0,agreements:0}}};
 t.mock.method(globalThis,'fetch',async(url,opt)=>{
  assert.equal(opt.redirect,'error');
  if(url===office.origin+'/api/session')return Response.json({csrf:'private'});
  assert.equal(url,office.origin+'/api/lino');
  assert.equal(opt.headers['X-Control-CSRF'],'private');
  const args=JSON.parse(opt.body);
  state.requests.push(args.action);
  const data={pulse:{stations:3,claims:2,issues:1,pending:0},review:state.review,retire:{archived:true,seat},
   recall:{items:[{kind:'review',fact:'提要',stations:1,evidence:2,raw:'private'}]},
   roster:{total:1,stations:[{name:'在线',seat:'ext-seat-live',reviewable:false,raw:'private'}],
    recycle_bin:{total:1,stations:[{name:'待整理',seat,reviewable:true,raw:'private'}]}}};
  return Response.json({ok:true,office_id:office.office_id,...data[args.action],raw:'private'});
 });
 const desktop=createDesktopTools({sessionId:'home',readOffice:async()=>state.office,
  authorizeSession:createProgramServiceAuthority(async()=>[state.row]),
  confirmRetirement:async opts=>{state.dialogs.push(opts);state.onConfirm?.();return {response:state.decision};}});
 state.call=(args,id='lino',signal)=>desktop.call(operation(args),id,signal);
 state.step=args=>desktop.call({...operation(args),progress:true},'lino');
 return state;
}
test('only running native Lino can use local office',async t=>{
 const f=fixture(t);
 for(const id of ['extra','home','other'])await assert.rejects(f.call({action:'pulse'},id),{code:'SESSION_CONFLICT'});
 for(const change of [{program:'other'},{tool_grants:[]},{deleted:true},{program_session:{...native,state:'idle'}}]){
  f.row={...row,...change};await assert.rejects(f.call({action:'pulse'}),{code:'SESSION_CONFLICT'});
 }
 f.row=row;
 for(const args of [{action:'send'},{...retirement,confirmed:true},{action:'review',seat:'team-link'},{action:'recall',query:'x'.repeat(81)}])
  await assert.rejects(f.call(args),{code:'INVALID_REQUEST'});
 f.office={...office,origin:'https://example.invalid'};
 await assert.rejects(f.call({action:'pulse'}),{code:'HOST_NOT_READY'});
 assert.deepEqual(f.requests,[]);
});
test('short results omit transport fields and history',async t=>{
 const f=fixture(t);
 for(const action of ['pulse','roster','recall','review']){
  const result=await f.call(action==='review'?{action,seat}:{action});
  if(action==='roster'){
   assert.deepEqual(result.stations.map(s=>s.seat),['ext-seat-live']);
   assert.deepEqual(result.recycle_bin,{total:1,stations:[{name:'待整理',seat,reviewable:true}]});
  }
  assert.doesNotMatch(JSON.stringify(result),/private|office_id|csrf|raw/);
 }
 assert.deepEqual(f.requests,['pulse','roster','recall','review']);
});
test('development progress accepts only a host step and never tool payloads',async t=>{
 const f=fixture(t);
 const step={action:'progress',id:'123456789abc',tool:'verify',phase:'done'};
 await assert.rejects(f.call(step),{code:'INVALID_REQUEST'});
 for(const change of [{id:'test'},{tool:'retire'},{phase:'approved'},{params:'private'}])
  await assert.rejects(f.step({...step,...change}),{code:'INVALID_REQUEST'});
 assert.deepEqual(await f.step(step),{ok:true});
 assert.deepEqual(f.requests,['progress']);
});
test('retirement requires current revision, explicit desktop choice and fresh binding',async t=>{
 const f=fixture(t);
 await assert.rejects(f.call({...retirement,revision:'c'.repeat(64)}),{code:'LINK_CHANGED'});
 f.review.scopes=[14];
 await assert.rejects(f.call(retirement),{code:'LINK_CHANGED'});
 f.review.scopes=[];
 assert.equal(f.dialogs.length,0);
 await assert.rejects(f.call(retirement),{code:'CANCELLED'});
 assert.equal(f.dialogs[0].defaultId,0);
 f.decision=1;
 f.onConfirm=()=>{f.row={...row,deleted:true};};
 await assert.rejects(f.call(retirement),{code:'LINK_CHANGED'});
 f.row=row;
 const ctrl=new AbortController();
 f.onConfirm=()=>ctrl.abort();
 await assert.rejects(f.call(retirement,'lino',ctrl.signal),{code:'CANCELLED'});
 f.onConfirm=null;
 assert.deepEqual(await f.call(retirement),{archived:true,seat});
 assert.equal(f.requests.filter(x=>x==='retire').length,1);
});
test('Link actions use a dedicated receipt without changing delivery tools',async()=>{
 const {projectionKind,projectionLabel}=await import('../../../Tool/presentation/projection.mjs');
 const item=action=>({tool:'toolbox',input_preview:JSON.stringify({action:'call',name:'link',arguments:{action}})});
 assert.equal(projectionKind(item('retire')),'link');
 assert.equal(projectionLabel(item('pulse')),'Link 协作');
 assert.equal(projectionKind({tool:'link_query',input_preview:'{"action":"pulse"}'}),'link');
 assert.equal(projectionKind({tool:'verify',input_preview:'{}'}),'link');
 assert.notEqual(projectionKind(item('send')),'link');
});
