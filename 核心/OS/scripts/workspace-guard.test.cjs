'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {createWorkspaceProgram}=require('../Program/workspace/desktop.cjs');
const data=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const id=createHash('sha256').update(data).digest('hex');
function gate(){
 let release;
 const ready=new Promise(r=>{release=r;});
 return {ready,release};
}
async function lab(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'canvas-guard-'));
 const run=gate(),status=gate(),sent=gate(),checking=gate();
 const requests=[],receipts=new Map(),state={};
 const img={id,path:path.join(root,id+'.png')};
 const model={profile_id:'p',model_id:'synthetic',config_revision:'valid'};
 await fs.writeFile(img.path,data);
 const imageCall=async q=>{
   if(q.action==='models')return {owner:{actor_id:'artist-default',session_id:'s',project_id:q.project_id,region_id:'artist-default'},
     access:{revision:2,enabled:true},models:[{ready:true,edit:true,...model}]};
   requests.push(q.action);
   if(q.action==='create'){
     const r={batch_id:q.request_id,state:'prepared',canvas:{session_id:q.session_id,project_id:q.project_id,
        actor_id:q.actor_id,region_id:q.region_id,target_artifact_id:q.target_artifact_id,coord_ref:q.coord_ref,
        model_binding:{...q.model_binding},source_artifact_id:q.source_artifact_id,source_version_id:q.source_version_id}};
     receipts.set(q.request_id,r);
     if(state.badBinding)r.canvas.model_binding.model_id='different';
     if(state.missing)delete r.canvas[state.missing];
     return r;
   }
   const saved=receipts.get(q.batch_id);
   if(q.action==='run'){
     sent.release();await run.ready;
     if(state.lostBinding)delete saved.canvas.model_binding;
     if(state.uncertain)return {...saved,state:'unknown',submitted:1,remote_unknown:true};
     return {...saved,state:'completed',submitted:1,completed:1,images:[img],usage:[{kind:'image_gen'}]};
   }
   if(q.action==='status'||q.action==='cancel'){
     checking.release();await status.ready;
     return {...saved,state:'unknown',submitted:1,remote_unknown:true};
   }
   if(q.action==='recover'){
     return {...saved,state:'completed',submitted:1,completed:1,images:[img],usage:[{kind:'image_gen'}]};
   }
   throw Error('unexpected action');
 };
 const open=()=>createWorkspaceProgram({dataRoot:root,generatedRoot:root,downloads:root,imageCall,decodeImage:data=>({data,width:1,height:1})});
 const desk=open(),{current:projectId}=await desk.invoke('open');
 const asset=await desk.invoke('import',{projectId,bytes:data,name:'source.png'});
 const ref={projectId,placementId:'pl-sample',artifactId:'art-sample',versionId:'v1',file:asset.file,coordAtSend:'-A-2',regionId:'artist-default',worldXY:[-80,-500]};
 const scene={canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},model,reference:ref,folders:[],
   placements:[{...ref,x:-80,y:-500,activeVersionId:'v1',coordRef:'-A-2'}],artifacts:{'art-sample':{artifactId:'art-sample',versions:[{versionId:'v1',...asset}]}}};
 await desk.invoke('save',{projectId,scene,revision:0});
 const p={projectId,id:'canvas-'+'a'.repeat(32),artifactId:ref.artifactId,placementId:ref.placementId,position:{x:-80,y:-500},coord:'-A-2',reference:ref,prompt:'test',model};
 const arrange=(letter='b',prompt='test')=>desk.arrange(projectId,{id:'canvas-'+letter.repeat(32),prompt,version:'v1',
    artifact:ref.artifactId,placement:ref.placementId,coord:p.coord,revision:2},new AbortController().signal);
 t.after(async()=>{
   run.release();status.release();
   for(let n=0;n<160&&desk.activity().active;n++)await new Promise(r=>setTimeout(r,12));
   await desk.close();await fs.rm(root,{recursive:true,force:true});
 });
 return {root,desk,p,arrange,run,status,checking,sent,requests,open,state,receipts};
}
test('a canvas click and agent redraw arriving together acquire one paid intent, even under different ids',async t=>{
 const {desk,p,arrange,run,requests,sent}=await lab(t);
 const click=desk.invoke('submit',p),chat=arrange();
 const actions=Promise.allSettled([click,chat]);
 await sent.ready;
 // Leave the winning dispatch open until the other request has responded.
 await Promise.race([click,chat]).catch(()=>{});
 run.release();
 const results=await actions;
 assert.equal(requests.filter(a=>a==='run').length,1);
 assert.equal(requests.filter(a=>a==='create').length,1);
 assert.equal(results.filter(v=>v.status==='fulfilled').length,1);
 assert.match(results.find(v=>v.status==='rejected').reason.message,/待处理|核对|相同/);
});
test('the same request cannot quietly change the referenced placement or original coordinate',async t=>{
 const {desk,p,run,requests}=await lab(t);run.release();
 await desk.invoke('submit',p);
 for(const change of [{coord:'A1'},{placementId:'other'},{reference:{...p.reference,file:'another.png'}}])
   await assert.rejects(desk.invoke('submit',{...p,...change}),/其他工作|不一致/);
 assert.equal(requests.filter(a=>a==='run').length,1);
});
test('the model on a preparation receipt must match before any paid dispatch',async t=>{
 const {desk,p,state,run,requests}=await lab(t);
 state.badBinding=true;run.release();
 const r=await desk.invoke('submit',p).catch(e=>({error:e.message}));
 assert(!requests.includes('run'));
 assert.match(r.error,/模型|回执/);
});
test('the public Link activity retains negative coordinates and identifies redrawing',async t=>{
 const {desk,p,run,sent}=await lab(t);
 const task=desk.invoke('submit',p);
 await sent.ready;
 const busy=desk.activity();
 run.release();await task;
 assert.deepEqual(busy.areas,[{coord:'-A-2',state:'重绘中'}]);
 assert.deepEqual(desk.activity(),{active:false,running:0,areas:[]});
});
test('a new id cannot pay again after an unknown result unless the user explicitly chooses the old order',async t=>{
 const {desk,p,state,run,requests,open}=await lab(t);
 state.uncertain=true;run.release();
 assert.equal((await desk.invoke('submit',p)).state,'unknown');
 const restarted=open();
 const second={...p,id:'canvas-new-id'};
 await assert.rejects(restarted.invoke('submit',second),/核对/);
 await assert.rejects(restarted.invoke('submit',{...second,reissueOf:'canvas-unrelated'}),/核对/);
 assert.equal(requests.filter(a=>a==='run').length,1);
 state.uncertain=false;
 const result=await restarted.invoke('submit',{...second,reissueOf:p.id});
 assert.equal(result.state,'completed');
 assert.equal(requests.filter(a=>a==='run').length,2);
});
test('a late reply to status must not erase a recovered result or its usage',async t=>{
 const {desk,p,run,state,open,requests,status,checking}=await lab(t);
 state.uncertain=true;run.release();
 await desk.invoke('submit',p);
 const r=open();
 const query=r.invoke('status',p);
 await checking.ready;
 const recover=await r.invoke('recover',p);
 assert.equal(recover.state,'completed');
 status.release();
 await query;
 const entry=(await open().invoke('open')).jobs[0];
 assert.equal(entry.state,'completed');
 assert.equal(entry.output.sha256,id);
 assert.equal(entry.usage.length,1);
 assert.equal(requests.filter(a=>a==='run').length,1);
});
test('missing identity on any image receipt blocks dispatch, or freezes a dispatched order without repeating it',async t=>{
 const {desk,p,requests,state,run}=await lab(t);run.release();
 for(const field of ['actor_id','region_id','source_artifact_id','source_version_id','model_binding','coord_ref']){
  state.missing=field;
  const r=await desk.invoke('submit',{...p,id:'canvas-'+field});
  assert.equal(r.state,'failed',field);
  assert.match(r.error,/回执/);
 }
 assert(!requests.includes('run'));
 state.missing=null;state.lostBinding=true;
 const result=await desk.invoke('submit',p);
 assert.equal(result.state,'unknown');assert(!result.output);
 await assert.rejects(desk.invoke('submit',{...p,id:'canvas-another'}),/核对/);
 assert.equal(requests.filter(a=>a==='run').length,1);
});
test('a foreign status for an in-flight order cannot make a reopened project unreadable',async t=>{
 const {desk,p,receipts,run,open,sent,status,requests}=await lab(t);
 const pending=desk.invoke('submit',p);
 await sent.ready;
 const canvas=receipts.get(p.id).canvas,session=canvas.session_id;canvas.session_id='other';
 status.release();
 const restarted=open();
 try{
  const result=await restarted.invoke('open',{projectId:p.projectId});
  assert.equal(result.scene.placements.length,1);assert.equal(result.jobs.length,1);
  assert.equal(result.jobs[0].state,'unknown');assert.match(result.jobs[0].error,/回执/);
  assert(!result.jobs[0].output);
  await assert.rejects(restarted.invoke('submit',{...p,id:'canvas-new'}),/核对/);
  assert.equal(requests.filter(x=>x==='run').length,1);
 }finally{canvas.session_id=session;run.release();await pending;await restarted.close();}
});
test('an explicit second order cannot be repeated after restart, even if its id sorts before the original',async t=>{
 const {desk,p,requests,state,run,open}=await lab(t);run.release();
 state.uncertain=true;
 await desk.invoke('submit',p);
 state.uncertain=false;
 await desk.invoke('submit',{...p,reissueOf:p.id,id:'canvas-000'});
 const reopened=open();
 await assert.rejects(reopened.invoke('submit',{...p,reissueOf:p.id,id:'canvas-again'}),/已重新发起/);
 assert.equal(requests.filter(a=>a==='run').length,2);
});

test('truncated receipts recover only verified local bytes, even if the primary is missing, with no extra dispatch',async t=>{
 const {root,p,run,desk,requests,open}=await lab(t);
 run.release();
 const result=await desk.invoke('submit',p);
 const original=path.join(root,'projects',p.projectId,'orders',p.id+'.json');
 const intact=await fs.readFile(original,'utf8');
 for(const damage of ['{',null,JSON.stringify({...JSON.parse(intact),prompt:'unexpected change'})]){
   if(damage===null)await fs.unlink(original);
   else await fs.writeFile(original,damage);
   const next=open();
   const current=await next.invoke('open',{projectId:p.projectId});
   assert.equal(current.jobs.length,1);
   const [job]=current.jobs;
   assert.equal(job.state,'completed');assert.equal(job.output.sha256,result.output.sha256);
   assert.equal(job.prompt,p.prompt);assert.equal(job.restored,true);
   assert.equal(await fs.readFile(original,'utf8'),intact);
   assert(!job.orderSeal&&!job.owner&&!job.cachedImage);
   const replay=await next.invoke('submit',p);
   assert.equal(replay.output.sha256,result.output.sha256);
   assert.deepEqual(requests,['create','run']);
   await next.close();
 }
 const files=await fs.readdir(path.dirname(original));
 assert.equal(files.filter(f=>f.includes('.damaged-')).length,2);
});
test('unreadable, foreign and future receipts never replace, resubmit or disclose contents, other jobs and artwork remain available',async t=>{
 const {root,p,run,desk,requests,open}=await lab(t);
 run.release();
 await desk.invoke('submit',p);
 const other=await desk.invoke('submit',{...p,id:'canvas-unrelated',prompt:'local peer'});
 const original=path.join(root,'projects',p.projectId,'orders',p.id+'.json');
 const raw=await fs.readFile(original,'utf8'),doc=JSON.parse(raw);
 for(const change of [{projectId:'another'},{owner:{...doc.owner,region_id:'other'}},{orderSeal:{version:9}},null]){
   const broken=change?JSON.stringify({...doc,...change,prompt:'hidden sentinel'}):'null';
   await fs.writeFile(original,broken);
   if(!change)await fs.writeFile(original+'.safe','{');
   const next=open();
   const found=await next.invoke('open',{projectId:p.projectId});
   assert.equal(found.scene.placements.length,1);
   assert.equal(found.jobs.length,2);
   assert.equal(found.jobs.find(j=>j.id===other.id).output.sha256,other.output.sha256);
   const row=found.jobs.find(j=>j.id===p.id);
   assert.equal(row.state,'unknown');
   assert.equal(row.recordUnavailable,true);
   assert(!JSON.stringify(found).includes('hidden sentinel'));
   for(const action of ['submit','cancel','status','recover'])
     await assert.rejects(next.invoke(action,p),/记录|归属|新版/);
   await assert.rejects(next.invoke('submit',{...p,id:'canvas-different'}),/记录|核对/);
   assert.equal(await fs.readFile(original,'utf8'),broken);
   assert.deepEqual(requests,['create','run','create','run']);
   await next.close();
 }
 await fs.writeFile(original,raw);
 const healthy=open();
 const found=await healthy.invoke('open',{projectId:p.projectId});
 assert.equal(found.jobs.length,2);
 assert(!found.jobs.some(j=>j.recordUnavailable));
 await healthy.close();
});
test('legacy order records without a seal still read, delayed cancels cannot turn an uncertain receipt into a running job',async t=>{
 const {root,p,run,status,desk,requests,open,state}=await lab(t);
 run.release();status.release();state.uncertain=true;
 await desk.invoke('submit',p);
 const file=path.join(root,'projects',p.projectId,'orders',p.id+'.json');
 const record=JSON.parse(await fs.readFile(file,'utf8'));
 delete record.orderSeal;
 await fs.writeFile(file,JSON.stringify(record));
 await fs.rm(file+'.safe',{force:true});
 const next=open();
 const after=await next.invoke('open',{projectId:p.projectId});
 assert.equal(after.jobs[0].state,'unknown');
 assert.equal((await next.invoke('cancel',p)).state,'unknown');
 await assert.rejects(next.invoke('submit',{...p,id:'canvas-second'}),/核对/);
 assert.deepEqual(requests,['create','run']);
 await next.close();
});
