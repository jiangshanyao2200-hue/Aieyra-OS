
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHubOptions,qualityObservation} from './hub.mjs';
import {assessQuality} from './node-quality.mjs';

const now=2000000,node='os.home',build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),runtime_digest:'c'.repeat(64),built_at:new Date(50000).toISOString()};
const data={build,resources:{state:'match'},rows:['disk','core','runtime'].map(n=>({id:'map.'+n+'-build',status:'pass'}))};
const input={node,kind:'input',at:now,status:'steady',rising:true,raw:'PRIVATE'};
const failed={node,kind:'navigation',result:'hidden',status:'alert',at:now-1};
const sample=(extra={})=>({online:true,build,report:{schema:'aieyra.hub.sense/1',at:now,state:'alert',signals:[input],outcomes:[failed],...extra}});

test('a real operation break enters the supply queue once without certifying the node',async()=>{
 const op={scenario:'link.station',observed:['report','assignment'],failed:'rendered',
  startedAt:now-50,at:now-5,node:'os.home',label:'PRIVATE',user:'PRIVATE'};
 const report=sample({signals:[],outcomes:[],operations:[op,{...op,at:now-6}]});
 const observation=await qualityObservation(data,{...report,hostStartedAt:now-100},now);
 assert.equal(observation.state,'current');
 assert.equal(observation.signals.length,1);
 const [signal]=observation.signals;
 assert.equal(signal.node,'link.canvas');
 assert.equal(signal.at,op.at);
 assert.equal(signal.status,'alert');
 assert.match(signal.label,/报工/);
 assert.doesNotMatch(JSON.stringify(observation),/PRIVATE|os\.home/);
 const q=assessQuality({nodes:[{id:'link.canvas',checks:['link.team']}]},[],{signals:observation.signals,time:now});
 assert.equal(q.nodes['link.canvas'].priority,3);
 assert.equal(q.nodes['link.canvas'].measured,0);
 for(const invalid of [{failed:undefined},{failed:'visible'},{startedAt:now-60000},{observed:['assignment']}])
  assert.deepEqual((await qualityObservation(data,sample({signals:[],outcomes:[],operations:[{...op,...invalid}]}),now)).signals,[]);
 assert.deepEqual((await qualityObservation(data,{...report,hostStartedAt:now-25},now)).signals,[]);
 assert.deepEqual((await qualityObservation(data,report,now+60000)).signals,[]);
 assert.deepEqual((await qualityObservation({...data,resources:{state:'mismatch'}},report,now)).signals,[]);
});

test('turn rejection and unreadable original remain distinct urgent work, pending steps do not score',async()=>{
 const row={startedAt:now-20,at:now-1};
 const operations=[
  {...row,scenario:'eyra.turn',observed:['input'],failed:'accepted'},
  {...row,scenario:'workspace.delivery',observed:['receipt','canvas'],failed:'original'},
  {...row,scenario:'link.station',observed:['report']},
 ];
 const view=await qualityObservation(data,sample({signals:[],outcomes:[],operations}),now);
 assert.deepEqual(view.signals.map(s=>s.node).sort(),['os.home','workspace.canvas']);
});
test('live quality is explicit and cannot probe in isolated mode',()=>{
 assert.ok(parseHubOptions('quality',['--json','--live',node]).live);
 assert.ok(!parseHubOptions('quality',['--json']).live);
 assert.throws(()=>parseHubOptions('audit',['--live']));
 assert.throws(()=>parseHubOptions('quality',['--isolated','--live']));
});
test('current operation failures and rising observations direct review without granting evidence',async()=>{
 const observation=await qualityObservation(data,sample(),now);
 assert.equal(observation.state,'current');
 assert.deepEqual(observation.signals.map(s=>s.status),['watch','alert']);
 assert.doesNotMatch(JSON.stringify(observation),/PRIVATE/);
 const q=assessQuality({nodes:[{id:node,checks:['one']}]},[],{signals:observation.signals,time:now});
 assert.equal(q.nodes[node].priority,3);
 assert.equal(q.nodes[node].measured,0);
 assert.equal(q.nodes[node].grade,'—');
});
test('offline, old, paused, unknown, future and mismatched observations cannot steer assignments',async()=>{
 const cases=[
  [data,{online:false},'offline'],
  [data,{...sample(),build:{...build,build_id:'d'.repeat(32)}},'mismatch'],
  [{...data,resources:{state:'mismatch'}},sample(),'mismatch'],
  [{...data,rows:[data.rows[0],data.rows[2]]},sample(),'mismatch'],
  [data,sample({at:now-900000}),'unavailable'],
  [data,sample({state:'paused'}),'paused'],
  [data,sample({state:'stale'}),'stale'],
  [data,sample({signals:[{...input,at:now+1},{...input,kind:'PRIVATE'}],
   outcomes:[{...failed,status:'stale'},{...failed,kind:'PRIVATE'}]}),'waiting'],
 ];
 for(const [source,live,expected] of cases){
  const view=await qualityObservation(source,live,now);
  assert.equal(view.state,expected);
  assert.deepEqual(view.signals,[]);
 }
});
test('a newer successful operation retires the previous failure and malformed rows stay out',async()=>{
 const view=await qualityObservation(data,sample({signals:[null,{...input,at:now-900000},{...input,status:'PRIVATE'}],
  outcomes:[failed,{...failed,at:now,status:'ok',result:'ok'},null]}),now);
 assert.deepEqual(view.signals,[]);
 assert.equal(view.state,'waiting');
});

test('multiple findings on the same node remain separate observations and cannot count as proof',async()=>{
 const head={...input,unit:'ms',status:'alert',rising:false,value:228};
 const extra={...head,kind:'busy',status:'watch',value:208,at:now-5};
 const frame={...head,kind:'frame',status:'steady',value:21,rising:true,at:now-10};
 const report=sample({signals:[head],additionalSignals:[frame,extra,extra,{...extra,node:'hub.map'}],outcomes:[]});
 const view=await qualityObservation(data,report,now);
 assert.deepEqual(view.signals.map(s=>[s.kind,s.status]),[['input','alert'],['busy','watch'],['frame','watch']]);
 assert.doesNotMatch(JSON.stringify(view),/PRIVATE|raw|value/);
 const q=assessQuality({nodes:[{id:node,checks:['one']}]},[],{signals:view.signals,time:now});
 assert.equal(q.nodes[node].measured,0);
 assert.equal(q.nodes[node].grade,'—');
 assert.equal((await qualityObservation(data,{...report,hostStartedAt:now-3},now)).signals.length,1);
 assert.equal((await qualityObservation(data,{...report,build:{...build,build_id:'d'.repeat(32)}},now)).signals.length,0);
});
