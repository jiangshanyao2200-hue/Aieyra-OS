import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createOperationJournal,safeOperation,safeOperations,operationFlow} from '../../核心/OS/Client/Desktop/ui/operation-evidence.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import live from '../../核心/OS/Client/Desktop/host/live-diagnostics.cjs';
import office from '../../核心/OS/Client/Desktop/host/link-office-status.cjs';
import {traceTasks} from './task-trace.mjs';
import {forAgent} from './situation.mjs';
import {buildNodeDirectReadout} from './insights.mjs';
import {assuranceSignals} from './assurance.mjs';

const root=new URL('../../核心/OS/',import.meta.url);
const graph={nodes:{'link.canvas':{},'os.home':{},'workspace.canvas':{}},edges:[]};
const buildId='a'.repeat(32);
const eyra=['input','accepted','completed','userVisible','replyVisible'];
const station=['report','assignment','rendered','visible'];
const record=(scenario,observed,at,extra)=>({scenario,observed,startedAt:at-100,at,...extra});
const trace=(report,options={},now=report.at)=>traceTasks({graph,buildId,now,
 sense:{...report,online:true,identityMatch:true,build:buildId,...options}});
const web=source=>({isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
 getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
 executeJavaScript:script=>runInNewContext(script,{window:{[Symbol.for('aieyra.runtime.immune')]:{baseline:{snapshot:()=>source}}}})});

test('two turns at exactly the same time cannot complete each other',()=>{
 let time=Date.now();
 const journal=createOperationJournal(()=>time),first=journal.begin('eyra.turn'),second=journal.begin('eyra.turn');
 first.observe('input');first.observe('accepted');first.observe('completed');first.close();
 second.observe('input');second.observe('accepted');second.observe('userVisible');
 second.observe('replyVisible');first.observe('userVisible');first.observe('replyVisible');
 const rows=journal.snapshot();
 assert.deepEqual(rows.map(r=>r.observed),[['input','accepted','userVisible'],['input','accepted','completed']]);
 assert(rows.every(r=>operationFlow(r,time).state==='unknown'));
 second.observe('completed');second.observe('replyVisible');second.fail('accepted');
 assert.equal(operationFlow(journal.snapshot()[0],time).state,'observed');
 rows[1].observed.push('userVisible');
 assert.equal(journal.snapshot()[1].observed.length,3);
 time+=900000;
 assert.deepEqual(journal.snapshot(),[]);
});

test('invalid facts, dependencies, ages, failure labels and oversized projections are rejected',()=>{
 const now=Date.now(),sample=record('link.station',station,now);
 for(const change of [{scenario:'toString'},{observed:['report','assignment','visible']},
  {observed:['report','report']},{observed:['report','secret']},{observed:[]},
  {observed:['report'],failed:'visible'},{failed:'rendered'},{startedAt:now-60000},{at:now+1}]){
  assert.equal(safeOperation({...sample,...change},now),null);
 }
 assert.deepEqual(safeOperation({...sample,title:'secret',id:'secret',state:'failed'},now),sample);
 assert.deepEqual(safeOperations(Array(9).fill(sample),now),[]);
 assert.equal(operationFlow(sample,now,now-50),null);
});

test('journal is bounded, volatile and disabled/cleared handles cannot survive reset or pause',()=>{
 let store=null;
 const win={addEventListener(){},removeEventListener(){},localStorage:{getItem:()=>store,setItem:(_,x)=>{store=x;}}};
 const m=createHealthMonitor(win);
 for(let i=0;i<12;i++)m.beginOperation('eyra.turn').observe('input');
 assert.equal(m.snapshot().operations.length,6);
 assert.equal(store,null);
 for(const clear of [()=>m.reset(),()=>m.setEnabled(false),()=>m.close()]){
  const old=m.beginOperation('eyra.turn');old.observe('input');clear();old.observe('accepted');
  assert.deepEqual(m.snapshot().operations,[]);
  assert(!store?.includes('eyra.turn'));
  if(!m.enabled)assert.equal(m.beginOperation('eyra.turn'),undefined);
  m.setEnabled(true);
 }
});

test('renderer, Link document and Workspace read-back converge in live sense and the node readout',async()=>{
 const at=Date.now()-200;
 const input=record('eyra.turn',eyra,at,{id:'PRIVATE'});
 const seat=record('link.station',station.slice(0,2),at,{failed:'rendered',path:'PRIVATE'});
 const source={enabled:true,rows:[],operations:[input,seat],outcomes:[{node:'os.home',at,kind:'conversation',origin:'foreground-input',result:'ok'}]};
 const orders=async()=>({projectId:'PRIVATE',jobs:[{id:'canvas-private',started:at-100,changed:at,state:'completed'}],
  delivery:{id:'canvas-private',changed:at,stage:'saved',iris:true}});
 const read=()=>live.observeSense(web(source),fileURLToPath(root),orders,async()=>seat);
 const report=await read(),result=trace(report);
 assert.equal(report.state,'alert');
 assert.equal(result.flows.length,3);
 assert.equal(result.flows[0].firstBreak.label,'画布工位状态');
 assert.equal(result.flows.find(f=>f.nodeId==='workspace.canvas').steps.at(-1).state,'unknown');
 assert.equal(result.flows.find(f=>f.nodeId==='os.home').state,'observed');
 assert.equal(assuranceSignals({trace:result,trends:{alerts:[]}})[0].category,'task_break');
 const node=buildNodeDirectReadout({node:'link.canvas',senseState:source,activity:{link:{operation:seat}}});
 assert.equal(node.status,'alert');assert.equal(node.summary,result.flows[0].summary);
 assert(!JSON.stringify({report,result,node}).toLowerCase().includes('private'));
 assert.equal(forAgent(source).operations.length,1);
 for(const change of [{identityMatch:false},{online:false},{build:'b'.repeat(32)}])
  assert.deepEqual(trace(report,change).flows,[]);
 source.enabled=false;
 const paused=await read();
 assert(!paused.operations);assert.equal(paused.state,'paused');
});

test('old results cannot fill a new turn and an incomplete operation creates no incident',()=>{
 const now=Date.now();
 const report=forAgent({enabled:true,rows:[],operations:[record('eyra.turn',['input'],now),
   record('eyra.turn',eyra,now-10)]},now);
 const result=trace(report);
 assert.equal(result.flows[0].state,'unknown');
 assert.equal(result.flows[0].firstBreak,null);
 assert.equal(result.findings.length,0);
 assert.equal(trace(report,{hostStartedAt:now}).flows.length,0);
 assert.equal(trace(report,{},now+900000).flows.length,0);
});

test('only a matched office runtime can attach proof and passive reads never launch a probe',async()=>{
 const now=Date.now(),origin='http://127.0.0.1:17936',runtime='b'.repeat(32);
 let probes=0,reads=0,actual=runtime;
 const proof=record('link.station',station,now);
 const page={isDestroyed:()=>false,getURL:()=>origin+'/',executeJavaScript:async script=>{
  reads++;
  return runInNewContext(script,{document:{documentElement:{dataset:{linkReady:'true',release:'v'}},
    querySelector:()=>({dataset:{runtimeId:actual}})},window:{[Symbol.for('aieyra.link.station-proof')]:()=>({...proof,secret:'PRIVATE'})}});
 }};
 const read=office.createLinkOfficeStatus({productRoot:fileURLToPath(new URL('Program/official/link/',root)),
  electron:process.execPath,now:()=>now,workspacePage:()=>page,run:async()=>{
   probes++;return {stdout:JSON.stringify({origin,service:'aieyra-together-link',pid:1,runtime_id:runtime,office_id:'c'.repeat(32),release:'v'})};
  }});
 const cached=()=>read(false,{station:true,cachedOnly:true});
 assert.equal(await cached(),null);assert.equal(probes,0);
 const live=await read(false,{station:true});
 assert.deepEqual(live.operation,proof);assert.equal(reads,1);
 assert.deepEqual((await cached()).operation,proof);
 actual='d'.repeat(32);assert.equal((await cached()).operation,undefined);
 assert.equal(probes,1);
});
