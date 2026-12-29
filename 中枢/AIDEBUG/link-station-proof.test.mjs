import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStationProof} from '../../核心/OS/Program/official/link/product/office/web/station-proof.mjs';
import {stationMap} from '../../核心/OS/Program/official/link/product/office/web/station-map.mjs';

const at=1_820_000_000_000;
const all=['report','assignment','rendered','visible'];
function data(count=1){
 const seats=[],tasks=[];
 for(let i=0;i<count;i++){
  const id='seat-private-'+i,actor='actor-private-'+i,native='private-native-'+i;
  const task='private-ticket-'+i,when=at-1_000;
  tasks.push({id:task,owner:actor,status:'doing',project:'os',updated:when-10,title:'private title',write_paths:['private/file']});
  seats.push({id,actor_id:actor,project:'os',membership_state:'active',connected:true,name:'private name',
   station_binding:{native_session_id:native,version:1},work_report_current:true,
   channel:{receive_mode:'manual'},presence:{source:'station_channel',state:'running',at:when/1000},
   runtime:{native_session_id:native,seat_id:id,bound:true,session_state:'connected',lease_until:at+180_000,
    state:'running',last_reported_state:'running',runtime_reported_at:new Date(when).toISOString(),
    work_report:{task,at:when/1000,summary:'private report'}}});
 }
 return {seats,tasks,governance:[],projects:[{id:'os'}]};
}

function page(snapshot=data()){
 let clock=at+20,seq=0,reads=0;
 const frames=new Map(),nodes=new Map(),labels=[];
 const {seats:desks}=stationMap(snapshot,true,at,true,false,false,false,true);
 for(const [i,desk] of desks.entries()){
  const label={textContent:'工作中',visible:true,x:30+i*90,checkVisibility(){return this.visible;},
   getBoundingClientRect(){
    reads++;return {left:this.x,right:this.x+60,width:60,top:20,bottom:40,height:20};
   }};
  labels.push(label);
  nodes.set(desk.id,{isConnected:true,__data__:desk,dataset:{state:'working',actor:desk.actor_id,seat:desk.id},
   querySelector:q=>q==='.seat-state-label'?label:null,closest:()=>null,contains:n=>n===label});
 }
 const win={innerWidth:940,innerHeight:560,document:{elementFromPoint:x=>labels.find(l=>x===l.x+30)},
  requestAnimationFrame:f=>{frames.set(++seq,f);return seq;},cancelAnimationFrame:id=>frames.delete(id)};
 const ctx={snapshot,desks,nodes,visible:true,online:true,demo:false,stable:true,
  surface:{getBoundingClientRect:()=>({left:0,top:0,right:920,bottom:540})}};
 const proof=createStationProof(()=>ctx,win,()=>clock);
 proof.accept(at);
 return {proof,ctx,labels,nodes:[...nodes.values()],win,frames,advance:ms=>{clock+=ms;},reads:()=>reads,
  paint:()=>{for(const [id,f] of frames){frames.delete(id);f();}}};
}

test('the current native report, active assignment and one real fixed-role desk form an anonymous result',()=>{
 const snapshot=data();
 snapshot.permanent_stations=[{id:'core',actor:snapshot.seats[0].actor_id}];
 const {proof,nodes}=page(snapshot);
 assert.equal(nodes[0].dataset.seat,'fixed:core');
 const sample=proof.read();
 assert.deepEqual(sample,{scenario:'link.station',startedAt:at,at:at+20,observed:all});
 assert.ok(Object.isFrozen(sample)&&Object.isFrozen(sample.observed));
 assert.doesNotMatch(JSON.stringify(sample),/private|actor|seat-|native|ticket|title|file/);
});

test('a lease, ETA or task alone cannot stand in for a current paired report and matching binding',()=>{
 for(const change of [
  s=>delete s.station_binding,s=>s.runtime.native_session_id='other',s=>s.runtime.seat_id='other',
  s=>s.binding_invalid=true,s=>s.runtime.binding_version=2,s=>s.runtime.bound=false,
  s=>s.runtime.session_state='revoked',s=>s.runtime.lease_until=at,s=>s.work_report_current=false,
  s=>s.presence.state='deferred',s=>s.runtime.work_report.summary=' ',s=>delete s.runtime.work_report,
  s=>s.runtime.runtime_reported_at=at,s=>s.runtime.task_activity={at},
  s=>s.runtime.work_report.at=at+1,s=>{
    s.runtime.work_report.at=at-181000;s.runtime.runtime_reported_at=at-181000;
    s.runtime.work_report.expected_until=at+90000;
  },
 ]){
  const snapshot=data();change(snapshot.seats[0]);
  assert.equal(page(snapshot).proof.read(),null,String(change));
 }
});

test('missing, ambiguous, inactive and newly transferred tasks remain unknown; contradictory active ownership fails',()=>{
 for(const change of [
  s=>s.tasks=[],s=>s.tasks.push({...s.tasks[0]}),s=>s.tasks[0].status='planned',
  s=>s.tasks[0].project='other',s=>delete s.seats[0].runtime.work_report.task,
  s=>Object.assign(s.tasks[0],{updated:at,owner:'new-owner'}),
 ]){
  const snapshot=data();change(snapshot);
  const sample=page(snapshot).proof.read();
  assert.deepEqual(sample.observed,['report']);
  assert.equal(sample.failed,undefined);
 }
 const snapshot=data(),task=snapshot.tasks[0];
 task.assignee=task.owner;delete task.owner;
 assert.deepEqual(page(snapshot).proof.read().observed,all);
 task.owner='another';
 assert.deepEqual(page(snapshot).proof.read(),{scenario:'link.station',startedAt:at,at:at+20,
  observed:['report'],failed:'assignment'});
});

test('an explicit contradiction outranks a gap, which outranks a complete peer; facts never cross desks',()=>{
 const snapshot=data(3);snapshot.tasks[1].status='planned';
 const {proof,labels,nodes}=page(snapshot);
 assert.deepEqual(proof.read().observed,['report']);
 labels[2].textContent='待命';
 assert.deepEqual(proof.read(),{scenario:'link.station',startedAt:at,at:at+20,observed:all.slice(0,2),failed:'rendered'});
 labels[2].textContent='工作中';nodes[2].dataset.state='waiting';
 assert.equal(proof.read().failed,'rendered');
 nodes[2].dataset.actor='another';assert.equal(proof.read().failed,undefined);
});

test('an offscreen or temporarily covered card is unknown; explicit hidden style in view is a contradiction',()=>{
 const {proof,labels,win}=page();
 const unknown=()=>{const r=proof.read();assert.deepEqual(r.observed,all.slice(0,3));assert.equal(r.failed,undefined);};
 labels[0].x=-30;unknown();
 labels[0].x=880;unknown();
 labels[0].x=120;win.document.elementFromPoint=()=>({});unknown();
 labels[0].visible=false;
 assert.equal(proof.read().failed,'visible');
 labels[0].x=1100;unknown();
});

test('waiting, blocked and same-turn native activity use the real public state label',()=>{
 for(const waiting of [true,false]){
  const snapshot=data(),seat=snapshot.seats[0];
  if(waiting)seat.presence.state=seat.runtime.state=seat.runtime.last_reported_state='waiting_user';
  else snapshot.tasks[0].status='blocked';
  const {proof,nodes,labels}=page(snapshot);
  nodes[0].dataset.state='waiting';labels[0].textContent=waiting?'等待确认':'任务受阻';
  assert.deepEqual(proof.read().observed,all);
 }
 const snapshot=data(),seat=snapshot.seats[0];
 seat.presence={source:'native_host',turn_started_at:at-5000,state:'running',at:at-100};
 delete seat.runtime.runtime_reported_at;
 assert.deepEqual(page(snapshot).proof.read().observed,all);
 seat.presence.turn_started_at=at;
 assert.equal(page(snapshot).proof.read(),null);
});

test('one deferred frame is enough; hidden reads preserve the original time and never inspect hidden DOM',()=>{
 const {proof,frames,ctx,paint,advance,reads}=page();
 proof.clear();ctx.stable=false;proof.accept(at);proof.settled();
 assert.equal(frames.size,0);assert.equal(proof.read(),null);
 ctx.stable=true;proof.settled();proof.settled();assert.equal(frames.size,1);
 paint();proof.settled();assert.equal(frames.size,0);assert.equal(reads(),1);
 ctx.visible=false;advance(25000);
 assert.deepEqual(proof.read(),{scenario:'link.station',startedAt:at,at:at+20,observed:all});
 assert.equal(reads(),1);
 advance(35001);assert.equal(proof.read(),null);
});

test('hidden cached proof expires at the report or lease deadline and cannot survive a new response, demo or disconnect',()=>{
 for(const expiry of ['lease','report']){
  const snapshot=data(),r=snapshot.seats[0].runtime;
  if(expiry==='lease')r.lease_until=at+1000;
  else r.runtime_reported_at=r.work_report.at=at-179000;
  const {ctx,proof,paint,advance}=page(snapshot);paint();ctx.visible=false;
  assert.ok(proof.read());advance(1100);assert.equal(proof.read(),null);
 }
 for(const invalidate of [s=>s.proof.accept(at+1),s=>s.ctx.demo=true,s=>s.ctx.online=false,s=>s.proof.clear()]){
  const s=page();s.paint();s.ctx.visible=false;
  invalidate(s);assert.equal(s.proof.read(),null);
  s.ctx.online=true;s.ctx.demo=false;assert.equal(s.proof.read(),null);
 }
 const empty=page();empty.ctx.visible=false;empty.paint();
 assert.equal(empty.proof.read(),null);
});
