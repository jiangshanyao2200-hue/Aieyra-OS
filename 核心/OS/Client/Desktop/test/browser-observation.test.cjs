'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createTimeline}=require('../../../Program/official/browser/service/browser-observation.cjs');
const origin='https://test.invalid';
function setup(){
 let time=0;
 const t=createTimeline({origin,frame:'main',task:'task',now:()=>time});
 const send=(requestId,url=origin+'/private?value=redacted',frameId='main',type='Fetch')=>t.event('Network.requestWillBeSent',{
  frameId,type,requestId,timestamp:0,request:{url,method:'GET',headers:{hidden:'redacted'},postData:'redacted'}
 });
 const reply=(requestId,status)=>t.event('Network.responseReceived',{requestId,response:{status,mimeType:'application/json',headers:{hidden:'redacted'}}});
 const finish=requestId=>t.event('Network.loadingFinished',{requestId,timestamp:.01,encodedDataLength:50});
 return {t,send,reply,finish,tick:()=>{time=60001;}};
}
test('timeline groups routes per task and never returns addresses, identifiers, headers or bodies',()=>{
 const {t,send,reply,finish}=setup();
 send('secret-id');reply('secret-id',200);finish('secret-id');
 send('2',origin+'/private?value=2');send('3','https://another.invalid/private');send('4',undefined,'child');
 const row=t.read();
 assert.equal(row.seen,2);assert.equal(row.events[0].duration_ms,10);
 assert.equal(row.events[0].route,row.events[1].route);
 assert.doesNotMatch(JSON.stringify(row),/secret-id|private|redacted|test.invalid|hidden/);
 const b=setup();b.send('1');assert.notEqual(b.t.read().events[0].route,row.events[0].route);
});
test('a same-origin reload is a document event, separate from data requests',()=>{
 const {t,send,reply,finish}=setup();
 send('main-doc',undefined,'main','Document');reply('main-doc',200);finish('main-doc');
 send('iframe-doc',undefined,'child','Document');
 send('other','https://other.invalid/private','main','Document');
 assert.deepEqual(t.read().events.map(e=>[e.kind,e.status]),[['Document',200]]);
 assert.deepEqual(t.read(0,10,'data').events,[]);
 assert.doesNotMatch(JSON.stringify(t.read()),/private|redacted|main-doc|invalid/);
});
test('HTTP failures stay visible after a response body is cancelled',()=>{
 const {t,send,reply}=setup();send('one');reply('one',404);
 const errors=()=>t.read(0,10,'errors').events;
 assert.equal(errors()[0].status,404);
 t.event('Network.loadingFailed',{requestId:'one',timestamp:.02,canceled:true,errorText:'untrusted site detail'});
 assert.equal(errors()[0].status,404);assert.equal(errors()[0].failure,'other');
 assert.throws(()=>t.read(0,0,'all'));assert.throws(()=>t.read(-1,1,'all'));
});
test('redirects, ring capacity, cursor, stop and expiration are explicit',()=>{
 const {t,send,tick}=setup();send('red');send('red','https://other.invalid');
 assert.equal(t.read().events[0].state,'redirect');
 for(let i=1;i<=90;i++)send(String(i));
 const first=t.read(0,3,'data');assert.equal(first.dropped,11);assert.equal(first.pending,80);
 assert.equal(t.read(first.cursor,1).events[0].index,first.cursor+1);
 tick();send('late');assert(!t.live());assert.equal(t.read().seen,91);
 t.stop();assert.equal(t.read().pending,0);
});
test('diagnostics distinguish a navigation failure from data errors even behind the cursor',()=>{
 const {t,send,reply,finish}=setup();
 send('hidden-data');reply('hidden-data',503);finish('hidden-data');
 assert.equal(t.read().diagnostics.document,null);
 send('failed-navigation',undefined,'main','Document');
 const cursor=t.read().cursor;
 t.event('Network.loadingFailed',{requestId:'failed-navigation',timestamp:.2,errorText:'net::ERR_NAME_NOT_RESOLVED'});
 const report=t.read(cursor,1,'errors');
 assert.equal(report.events.length,0);
 assert.deepEqual(report.diagnostics.document,{index:2,state:'failed',failure:'ERR_NAME_NOT_RESOLVED'});
 assert.equal(report.diagnostics.data.errors,0);
 send('retry',undefined,'main','Document');reply('retry',200);finish('retry');
 send('other','https://other.invalid/hidden','main','Fetch');
 send('pending');send('broken');reply('broken',429);finish('broken');
 const d=t.read(0,1).diagnostics;
 assert.deepEqual(d.document,{index:3,state:'finished',status:200});
 assert.deepEqual(d.data,{observed:2,errors:1,pending:1,last_error:{index:5,state:'http_error',status:429}});
 assert.doesNotMatch(JSON.stringify(d),/redacted|invalid|hidden|broken|private|ERR_NAME/);
 for(let i=0;i<80;i++)send('new-'+i);
 const later=t.read().diagnostics;
 assert.equal(later.document,null);assert.equal(later.dropped_before_window,true);
 assert.equal(later.data.errors,0);assert.equal(later.scope,'retained_without_document');
});
