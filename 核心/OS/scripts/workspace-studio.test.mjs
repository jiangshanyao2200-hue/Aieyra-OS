import test from 'node:test';
import assert from 'node:assert/strict';
import {imageCapability,duplicateOrder,retrySource,usageNote} from '../Program/workspace/studio-status.mjs';
import {receiptWindow} from '../Program/workspace/receipt-log.mjs';

test('image usage distinguishes missing, zero, pending and counted receipts without inferring money',()=>{
  assert.equal(usageNote({submitted:0}),'');
  assert.match(usageNote({submitted:1,usage:[{}]}),/未提供/);
  const r={source_id:'one',usage_reported:true,input_tokens:0,output_tokens:0};
  assert.match(usageNote({usage:[r]}),/为 0.*账单/);
  assert.match(usageNote({usage:[r],accountingPending:true}),/待补记/);
  r.input_tokens=7;r.output_tokens=14;
  assert.match(usageNote({usage:[r,r]}),/输入 7 +输出 14/);
});

test('opening a long image thread only creates the latest page and older pages retain their first visible id',()=>{
  const rows=Array.from({length:1000},(_,i)=>({id:'canvas-'+i}));
  const recent=receiptWindow(rows);
  assert.equal(recent.visible.length,24);
  const history=receiptWindow(rows,recent.visible[0].id,true);
  assert.equal(history.visible.length,48);
  rows.push({id:'canvas-new'});
  assert.equal(receiptWindow(rows,history.visible[0].id).visible[0],history.visible[0]);
  assert.equal(receiptWindow(rows).visible.length,24);
  assert.equal(receiptWindow(rows,'canvas-4',true).start,0);
});

const model={profile_id:'p',model_id:'m',config_revision:'rev',edit:true,ready:true};
const ref={file:'file',artifactId:'art',versionId:'v1'};
const job={id:'canvas-former',model,projectId:'project',state:'completed',reference:ref,prompt:'change',output:{sha256:'b'.repeat(64)}};
test('an untested image connection never borrows a verified edit from another profile, key, project, model or plain generation',()=>{
  const scene={projectId:'project',jobs:[job]};
  assert.equal(imageCapability(model,scene).kind,'used');
  for(const prop of ['model_id','profile_id','config_revision'])
    assert.equal(imageCapability({...model,[prop]:'x'},scene).kind,'unverified');
  for(const patch of [{projectId:'other'},{reference:null},{output:null},{state:'unknown'}])
    assert.equal(imageCapability(model,{...scene,jobs:[{...job,...patch}]}).kind,'unverified');
  assert.equal(imageCapability({...model,edit:false},scene).kind,'generate');
  assert.equal(imageCapability({...model,ready:false},scene).kind,'unavailable');
});
test('hiding an unknown job never unlocks the normal send key and each explicit reissue belongs to just one prior job',()=>{
  const old={...job,state:'unknown',output:null};
  const scene={jobs:[old],ignored:{[old.id]:true}};
  assert.equal(duplicateOrder(scene,old.prompt,old.reference),old);
  assert.equal(retrySource(scene,old.id),old);
  const newer={...job,state:'running',id:'canvas-later',reissueOf:old.id};
  scene.jobs.push(newer);
  assert.equal(duplicateOrder(scene,old.prompt,old.reference),newer);
  assert.throws(()=>retrySource(scene,old.id),/状态/);
  newer.state='completed';
  assert(!duplicateOrder(scene,old.prompt,old.reference));
});

test('a pending receipt at the head of 10,000 orders can be revealed and paged both ways within three pages',()=>{
 const jobs=Array.from({length:10000},(_,i)=>({id:'job-'+i}));
 const early=receiptWindow(jobs,'job-4');
 assert.equal(early.visible[0],jobs[4]);
 assert.equal(early.visible.length,72);
 assert.equal(early.later,9924);
 const next=receiptWindow(jobs,early.visible[0].id,false,true);
 assert.equal(next.visible.length,72);
 assert.equal(next.visible[0],jobs[28]);
 assert.equal(next.visible[47],early.visible[71]);
 const previous=receiptWindow(jobs,next.visible[0].id,true);
 assert.deepEqual(early,previous);
 const ids=new Set();
 let page=receiptWindow(jobs,'job-0');
 for(let i=0;i<jobs.length&&page;i++){
   assert(page.visible.length<=72);
   page.visible.forEach(row=>ids.add(row.id));
   const last=page;
   page=page.later?receiptWindow(jobs,page.visible[0].id,false,true):null;
   if(page)assert(page.start>last.start);
 }
 assert.equal(ids.size,jobs.length);
 assert.equal(receiptWindow(jobs,'missing').visible.length,24);
 assert.equal(receiptWindow(jobs,'job-9999').later,0);
});
