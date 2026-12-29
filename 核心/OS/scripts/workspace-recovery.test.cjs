'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {createHash,randomUUID}=require('node:crypto');
const {createWorkspaceProgram}=require('../Program/workspace/desktop.cjs');
const raw=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const digest=createHash('sha256').update(raw).digest('hex');
async function setup(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-recovery '));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const image={id:digest,path:path.join(dir,digest+'.png')};
 await fs.writeFile(image.path,raw);
 const model={model_id:'image-test',profile_id:'profile',config_revision:'v1'};
 const events=[],received=[],state={diskFull:false,lost:false,ready:true,allowed:true,prepared:false};
 let batch;
 const service=async p=>{
   received.push(p.action);
   if(p.action==='models')return {owner:{actor_id:'artist-default',region_id:'artist-default',project_id:p.project_id,session_id:'example'},
      access:{enabled:state.allowed},models:[{...model,ready:state.ready,edit:true}]};
   if(p.action==='create'){
     batch={batch_id:p.request_id,canvas:{project_id:p.project_id,session_id:p.session_id,target_artifact_id:p.target_artifact_id,
       actor_id:p.actor_id,region_id:p.region_id,model_binding:p.model_binding,coord_ref:p.coord_ref,
       source_artifact_id:p.source_artifact_id,source_version_id:p.source_version_id},state:'prepared'};
     return batch;
   }
   if(p.action==='run'){
     if(state.lost){if(!state.prepared)batch={...batch,state:'unknown',remote_unknown:true,submitted:1};throw Error('no response');}
     return batch={...batch,state:'completed',submitted:1,completed:1,images:[image]};
   }
   assert.equal(p.action,'status');
   return batch;
 };
 const open=()=>createWorkspaceProgram({dataRoot:dir,generatedRoot:dir,downloads:dir,imageCall:service,notify:x=>events.push(x.job),
   chooseExport:async()=>state.destination,
   decodeImage(data){if(state.diskFull)throw Object.assign(Error('ENOSPC'),{code:'ENOSPC'});return {width:1,height:1,data};}});
 const program=open(),{current:projectId}=await program.invoke('open');
 const request={projectId,id:'canvas-'+randomUUID(),model,prompt:'test',artifactId:'art-1',placementId:'pl-1',position:{x:55,y:21},coord:'A1'};
 return {program,open,request,received,state,events,dir};
}
test('failed placement can export only its own cached bytes and never resubmits',async t=>{
 const {program,open,request,received,state,dir}=await setup(t);
 state.diskFull=true;
 const failed=await program.invoke('submit',request);
 assert.equal(failed.savable,true);
 const before=received.slice(),next=open();
 const job={projectId:request.projectId,id:failed.id,path:dir,directory:dir,replace:true};
 assert.deepEqual(await next.invoke('rescue',job),{cancelled:true});
 state.destination=path.join(dir,'另一块盘');
 const copy=await next.invoke('rescue',job),copy2=await next.invoke('rescue',job);
 assert.equal(path.dirname(copy.path),state.destination);
 assert.deepEqual(await fs.readFile(copy.path),raw);assert(copy2.renamed);
 const {current}=await next.invoke('open',{create:true,name:'另一个画布'});
 await assert.rejects(next.invoke('rescue',job),/画布/);
 await assert.rejects(next.invoke('rescue',{...job,projectId:current}),/原回执/);
 await next.invoke('open',{projectId:job.projectId});
 await fs.writeFile(path.join(dir,digest+'.png'),Buffer.from('damaged'));
 await assert.rejects(next.invoke('rescue',job),/校验/);
 assert.deepEqual(received,before);
});
test('viewer overwrite is opt-in, keeps a verified prior copy and never follows an IPC directory',async t=>{
 const {program,request,state,dir}=await setup(t);
 const projectId=request.projectId;
 const asset=await program.invoke('import',{projectId,bytes:raw,name:'封面.png'});
 const ref={projectId,file:asset.file,name:asset.name,versionId:'v1',replace:true,directory:dir};
 const target=await program.invoke('export',ref);
 const previous=Buffer.concat([raw,Buffer.from('original')]);
 await fs.writeFile(target.path,previous);
 const duplicate=await program.invoke('export',ref);
 assert(duplicate.renamed);
 assert.deepEqual(await fs.readFile(target.path),previous);
 const changed=await program.invoke('export_as',ref);
 assert.equal(changed.path,target.path);
 assert.deepEqual(await fs.readFile(path.join(path.dirname(target.path),changed.retained)),previous);
 assert.deepEqual(await fs.readFile(target.path),raw);
 assert.equal((await program.invoke('export_as',ref)).unchanged,true);
 state.destination=path.join(dir,'临时');
 const other=await program.invoke('export_as',{...ref,replace:false});
 assert.equal(path.dirname(other.path),state.destination);
 await fs.writeFile(target.path,Buffer.from('unrelated file'));
 await assert.rejects(program.invoke('export_as',ref),/图片/);
 assert.equal(await fs.readFile(target.path,'utf8'),'unrelated file');
});
test('local save failure recovers the original without another provider or Core request',async t=>{
 const {program,open,request,received,state,events}=await setup(t);
 state.diskFull=true;
 const failed=await program.invoke('submit',request);
 assert.equal(failed.state,'persistence_failed');assert(!failed.output);
 assert(!events.some(j=>j.cachedImage||j.owner||j.signature));
 const next=open();const original=(await next.invoke('open')).jobs.at(-1);
 assert.equal(original.state,'persistence_failed');
 const before=received.slice();
 state.diskFull=false;state.allowed=false;
 const success=await next.invoke('recover',request);
 assert.equal(success.output.sha256,digest);
 assert.deepEqual(received,before);
 assert.equal((await open().invoke('submit',request)).output.sha256,digest);
 assert.deepEqual(received,before);
});
test('unknown result is still unknown after restart, repeated submission and lookup never send a second order',async t=>{
 const {program,open,request,received,state}=await setup(t);
 state.lost=true;
 const lost=await program.invoke('submit',request);
 assert.equal(lost.state,'unknown');assert.equal(lost.submitted,1);
 const restarted=open();
 assert.equal((await restarted.invoke('open')).jobs[0].state,'unknown');
 await restarted.invoke('submit',request);
 assert.equal((await restarted.invoke('status',request)).state,'unknown');
 assert.equal(received.filter(a=>a==='run').length,1);
 assert.equal(received.filter(a=>a==='create').length,1);
});
test('revocation, stale routes and cross-project references fail before enqueue',async t=>{
 const {program,request,received,state}=await setup(t);
 state.allowed=false;await assert.rejects(program.invoke('submit',request),/暂停/);
 state.allowed=true;
 await assert.rejects(program.invoke('submit',{...request,model:{...request.model,config_revision:'old'}}),/连接/);
 await assert.rejects(program.invoke('submit',{...request,reference:{projectId:'proj-other'}}),/别的项目/);
 assert(!received.includes('create'));assert(!received.includes('run'));
});
test('interrupted before transmission does not become an active job after restart',async t=>{
 const {program,request,open,received,state}=await setup(t);
 state.lost=state.prepared=true;
 const live=await program.invoke('submit',request);
 assert.equal(live.state,'interrupted','interrupted before transmission must settle to interrupted in live session');
 const current=await open().invoke('open');
 assert.equal(current.jobs[0].state,'interrupted');
 assert.equal(received.filter(a=>a==='run').length,1);
});

for(const mode of ['cancel_persists_first','persist_fail_first']){
 test(`concurrent cancel and persistence_failed never strand paid cachedImage (${mode})`,async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),`studio-race-${mode}-`));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const image={id:digest,path:path.join(dir,digest+'.png')};
  await fs.writeFile(image.path,raw);
  const model={model_id:'image-test',profile_id:'profile',config_revision:'v1'};
  let batch,releaseRun,releaseCancel,runEntered,cancelEntered;
  const runWait=new Promise(r=>{runEntered=r;});
  const cancelWait=new Promise(r=>{cancelEntered=r;});
  let diskFull=true;
  const service=async p=>{
   if(p.action==='models')return {owner:{actor_id:'artist-default',region_id:'artist-default',project_id:p.project_id,session_id:'example'},
    access:{enabled:true,revision:1},models:[{...model,ready:true,edit:true}]};
   if(p.action==='create'){
    batch={batch_id:p.request_id,canvas:{project_id:p.project_id,session_id:p.session_id,target_artifact_id:p.target_artifact_id,
     actor_id:p.actor_id,region_id:p.region_id,model_binding:p.model_binding,coord_ref:p.coord_ref,
     source_artifact_id:p.source_artifact_id,source_version_id:p.source_version_id},state:'prepared'};
    return batch;
   }
   if(p.action==='run'){
    runEntered();
    await new Promise(r=>{releaseRun=r;});
    return {...batch,state:'completed',submitted:1,completed:1,images:[image]};
   }
   if(p.action==='cancel'){
    cancelEntered();
    await new Promise(r=>{releaseCancel=r;});
    return {...batch,state:'cancelled',submitted:1,completed:0,cancel_requested:true,images:[]};
   }
   return batch;
  };
  const open=()=>createWorkspaceProgram({dataRoot:dir,generatedRoot:dir,downloads:dir,imageCall:service,
   chooseExport:async()=>path.join(dir,'rescued'),
   decodeImage(data){
    if(diskFull)throw Object.assign(Error('ENOSPC'),{code:'ENOSPC'});
    return {width:1,height:1,data};
   }});
  const program=open();
  const {current:projectId}=await program.invoke('open');
  const req={projectId,id:'canvas-'+randomUUID(),model,prompt:'paid image race',artifactId:'art-1',placementId:'pl-1',position:{x:55,y:21},coord:'A1'};

  const submitP=program.invoke('submit',req);
  await runWait;
  const cancelP=program.invoke('cancel',req);
  await cancelWait;

  if(mode==='cancel_persists_first'){
   // Cancel resolves & writes state:'cancelled' before run completes & fails local persistence.
   releaseCancel();
   await cancelP;
   releaseRun();
   await submitP;
  }else{
   // Run completes & fails persistence FIRST (writing persistence_failed + cachedImage),
   // then the already-in-flight cancel reply resolves with state:'cancelled'.
   releaseRun();
   await submitP;
   releaseCancel();
   await cancelP;
  }

  const reopened=open();
  const listed=(await reopened.invoke('open')).jobs.find(j=>j.id===req.id);
  assert.equal(listed?.state,'persistence_failed',`${mode}: expected persistence_failed on disk, got ${listed?.state}`);
  assert.equal(listed?.savable,true,`${mode}: expected savable=true`);
  const rescued=await reopened.invoke('rescue',{projectId,id:req.id});
  assert.deepEqual(await fs.readFile(rescued.path),raw,`${mode}: rescue bytes mismatch`);
  diskFull=false;
  const recovered=await reopened.invoke('recover',req);
  assert.equal(recovered.output?.sha256,digest,`${mode}: recover must import paid image`);
 });
}

test('genuine cancel without a generated image still settles to cancelled and cannot rescue',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-cancel-clean-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const model={model_id:'image-test',profile_id:'profile',config_revision:'v1'};
 let batch,releaseRun,runEntered;
 const runWait=new Promise(r=>{runEntered=r;});
 const service=async p=>{
  if(p.action==='models')return {owner:{actor_id:'artist-default',region_id:'artist-default',project_id:p.project_id,session_id:'example'},
   access:{enabled:true,revision:1},models:[{...model,ready:true,edit:true}]};
  if(p.action==='create'){
   batch={batch_id:p.request_id,canvas:{project_id:p.project_id,session_id:p.session_id,target_artifact_id:p.target_artifact_id,
    actor_id:p.actor_id,region_id:p.region_id,model_binding:p.model_binding,coord_ref:p.coord_ref,
    source_artifact_id:p.source_artifact_id,source_version_id:p.source_version_id},state:'prepared'};
   return batch;
  }
  if(p.action==='run'){
   runEntered();
   await new Promise(r=>{releaseRun=r;});
   return {...batch,state:'running',submitted:1,completed:0,images:[]};
  }
  if(p.action==='cancel'){
   return {...batch,state:'cancelled',submitted:1,completed:0,cancel_requested:true,images:[]};
  }
  return batch;
 };
 const open=()=>createWorkspaceProgram({dataRoot:dir,generatedRoot:dir,downloads:dir,imageCall:service,
  chooseExport:async()=>path.join(dir,'rescued'),
  decodeImage:data=>({width:1,height:1,data})});
 const program=open();
 const {current:projectId}=await program.invoke('open');
 const req={projectId,id:'canvas-'+randomUUID(),model,prompt:'cancel me',artifactId:'art-1',placementId:'pl-1',position:{x:55,y:21},coord:'A1'};
 const submitP=program.invoke('submit',req);
 await runWait;
 await program.invoke('cancel',req);
 releaseRun();
 await submitP;
 const listed=(await open().invoke('open')).jobs.find(j=>j.id===req.id);
 assert.equal(listed?.state,'cancelled');
 assert.equal(listed?.savable,undefined);
 await assert.rejects(open().invoke('rescue',{projectId,id:req.id}),/原回执/);
});

for(const terminal of ['unknown','failed']){
 test(`late concurrent cancel reply never overwrites terminal ${terminal} order into stuck cancelling`,async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),`studio-cancel-${terminal}-`));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const model={model_id:'image-test',profile_id:'profile',config_revision:'v1'};
  let batch,releaseRun,releaseCancel,runEntered,cancelEntered;
  const runWait=new Promise(r=>{runEntered=r;});
  const cancelWait=new Promise(r=>{cancelEntered=r;});
  const service=async p=>{
   if(p.action==='models')return {owner:{actor_id:'artist-default',region_id:'artist-default',project_id:p.project_id,session_id:'example'},
    access:{enabled:true,revision:1},models:[{...model,ready:true,edit:true}]};
   if(p.action==='create'){
    batch={batch_id:p.request_id,canvas:{project_id:p.project_id,session_id:p.session_id,target_artifact_id:p.target_artifact_id,
     actor_id:p.actor_id,region_id:p.region_id,model_binding:p.model_binding,coord_ref:p.coord_ref,
     source_artifact_id:p.source_artifact_id,source_version_id:p.source_version_id},state:'prepared'};
    return batch;
   }
   if(p.action==='run'){
    runEntered();
    await new Promise(r=>{releaseRun=r;});
    if(terminal==='unknown')return {...batch,state:'unknown',remote_unknown:true,submitted:1,completed:0,images:[]};
    return {...batch,state:'failed',submitted:1,completed:0,failed:[{message:'provider failed'}],images:[]};
   }
   if(p.action==='cancel'){
    cancelEntered();
    await new Promise(r=>{releaseCancel=r;});
    return {...batch,state:'running',submitted:1,completed:0,cancel_requested:true,images:[]};
   }
   return batch;
  };
  const open=()=>createWorkspaceProgram({dataRoot:dir,generatedRoot:dir,downloads:dir,imageCall:service,
   decodeImage:data=>({width:1,height:1,data})});
  const program=open();
  const {current:projectId}=await program.invoke('open');
  const req={projectId,id:'canvas-'+randomUUID(),model,prompt:'late cancel race',artifactId:'art-1',placementId:'pl-1',position:{x:10,y:10},coord:'A1'};
  const submitP=program.invoke('submit',req);
  await runWait;
  const cancelP=program.invoke('cancel',req);
  await cancelWait;
  releaseRun();
  const submitted=await submitP;
  assert.equal(submitted.state,terminal);
  releaseCancel();
  const lateCancel=await cancelP;
  assert.equal(lateCancel.state,terminal,`late cancel must not overwrite ${terminal} into ${lateCancel.state}`);
  const listed=(await open().invoke('open')).jobs.find(j=>j.id===req.id);
  assert.equal(listed?.state,terminal);
 });
}
