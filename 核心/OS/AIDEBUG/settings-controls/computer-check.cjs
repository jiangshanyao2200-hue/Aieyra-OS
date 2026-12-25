'use strict';
// Use only the explicit PID from computer_window.py. No keyboard, mouse,
// foreground calls or interaction with another window are part of this check.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const pid=Number(process.env.AIEYRA_COMPUTER_LAB_PID),dir=process.env.AIEYRA_COMPUTER_LAB_FOLDER;
async function verify(){
 assert(Number.isSafeInteger(pid)&&pid>0&&pid===process.ppid);
 assert(dir&&path.resolve(dir)===process.cwd()&&path.basename(dir).startsWith('native-'));
 const config=path.join(dir,'config.json');
 fs.writeFileSync(config,'{}',{flag:'wx'});
 const service=require('../../Client/Desktop/src/service.cjs').createService(config);
 const call=(args,owner='native-check')=>service.call('agent:computer',{session_id:owner,arguments:args});
 const ok=async args=>{
  const row=await call(args);
  assert.equal(row.ok,true,args.action+' '+(row.error||''));
  return row;
 };
 const report={};
 try{
  const list=await ok({action:'list',pid});
  assert(list.windows.every(w=>w.pid===pid));
  const original=list.windows.find(w=>w.title==='Aieyra test / 0');
  assert(original&&!original.window_state.foreground);
  const {window_id,presentation}=await ok({action:'attach',pid,handle:original.handle,path:original.path,started:original.started});
  assert.equal(presentation,'display');
  const own=action=>({action,window_id});
  const seen=await ok(own('observe'));
  const capture=fs.readFileSync(seen.path);
  assert.equal(capture.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(seen.width,capture.readUInt32BE(16));
  assert.equal(seen.height,capture.readUInt32BE(20));
  report.frame={width:seen.width,height:seen.height,sha256:crypto.createHash('sha256').update(capture).digest('hex')};
  fs.copyFileSync(seen.path,path.join(dir,'window.png'),fs.constants.COPYFILE_EXCL);
  assert(!JSON.stringify(seen).includes('fixture-password'));
  assert(seen.elements.some(e=>e.password&&!e.text));
  const findEdit=r=>r.elements.find(e=>e.type==='ControlType.Edit'&&!e.password);
  report.tree=seen.elements.map(e=>({role:e.type,masked:e.password,kind:e.native_class,length:e.text?.length,
   box:!!e.screenshot_bounds,patterns:e.patterns}));
  fs.writeFileSync(path.join(dir,'tree.json'),JSON.stringify(report.tree,null,2),{flag:'wx'});
  const field=findEdit(seen);
  assert(field&&field.text==='alpha'&&field.screenshot_bounds);
  report.controls=seen.elements.length;
  report.masked=true;
  assert.match((await call(own('inspect'),'unrelated')).error,/Unknown window/);
  const input={...own('set_value'),element_id:field.id,revision:seen.revision,value:'画布 A1'};
  assert.match((await call(input)).error,/display_only/);
  await ok({...own('presentation'),presentation:'interactive'});
  assert.match((await call(input)).error,/stale_snapshot/);
  const current=await ok(own('inspect'));
  const authorized={...input,element_id:findEdit(current).id,revision:current.revision};
  await ok(authorized);
  assert.match((await call(authorized)).error,/stale_snapshot/);
  const after=await ok(own('inspect'));
  assert.equal(findEdit(after).text,input.value);
  const button=after.elements.find(e=>e.type==='ControlType.Button'&&e.name==='Apply');
  assert(button&&button.id);
  await ok({...own('click'),element_id:button.id,revision:after.revision});
  const result=await ok(own('inspect'));
  assert.equal(result.identity.title,'Aieyra test / 1');
  await ok(own('detach'));
  assert.match((await call(own('inspect'))).error,/Unknown window/);
  Object.assign(report,{isolatedOwner:true,displayOnly:true,previousRevisionRejected:true,replayRejected:true,detached:true});
  fs.writeFileSync(path.join(dir,'actions.json'),JSON.stringify(report,null,2),{flag:'wx'});
 }finally{service.close();}
}
if(require.main===module)verify().catch(err=>{console.error(err);process.exitCode=1;});
