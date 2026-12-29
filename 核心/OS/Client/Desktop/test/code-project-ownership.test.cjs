'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const vm=require('node:vm');
const host=path.resolve(__dirname,'../host');
const indexModule=require(path.join(host,'project-index.cjs'));
const deferred=()=>Promise.withResolvers();

async function setup(t) {
  // Only this temporary tree is passed to the real shared index. No desktop,
  // Core, original project data, dialogs or user profiles are loaded.
  const base=require('node:os').tmpdir();
  const tmp=await fs.mkdtemp(path.join(base,'code-project-'));
  t.after(async()=>{assert.equal(path.dirname(tmp),path.resolve(base));await fs.rm(tmp,{recursive:true,force:true});});
  const root=path.join(tmp,'workspace');
  await fs.mkdir(root);
  const index=indexModule.projectIndex(root);
  const a=(await index.open({create:true,name:'A'})).id;
  const b=(await index.open({create:true,name:'B'})).id;
  const choose=(projectId,load)=>index.open({projectId},load);
  await choose(a);
  const handlers={},calls=[],sender={},dialog={};
  const env={
    enabled:true,
    navigate:async p=>({connected:true,project:p.project_id,stamp:'stamp1'}),
    dialog,choose,calls,a,b,index,root,handlers
  };
  const src=await fs.readFile(path.join(host,'main.cjs'),'utf8');
  const start=src.indexOf("    expose('codeProject',");
  const end=src.indexOf("    expose('workspaceCanvas',",start);
  assert(start>0&&end>start);
  const scope={
    expose:(key,handler)=>{handlers[key]=handler;},
    require:key=>{
      if(key==='./project-index.cjs')return indexModule;
      if(key==='./code-documents.cjs')return require('../host/code-documents.cjs');
      if(key==='../src/paths.cjs')return {privatePath:()=>tmp};
      throw Error('Unexpected import '+key);
    },
    config:{},path,win:{},homeContents:sender,offscreen:false,process:{env:{}},dialog,
    programEvidence:env.evidence=require('../host/program-evidence.cjs').createProgramEvidence(),
    edition:{can:()=>true},canvasWindows:{authorize:(name,s)=>{
      if(!env.enabled||name!=='code'||s!==sender)throw Error('程序窗口已切换');
    }},
    core:async(name,p)=>{
      assert.equal(name,'workspace.project_navigation');
      calls.push(p);
      return env.navigate(p);
    }
  };
  vm.runInNewContext(src.slice(start,end),scope,{filename:'main.cjs (only Code registration)'});
  env.map=(p={})=>handlers.codeMap({id:a,...p});
  return env;
}

test('board response from a previous A cannot land after A → B → A',async t=>{
  const f=await setup(t),ready=deferred(),release=deferred();
  f.navigate=()=>{ready.resolve();return release.promise;};
  const result=f.map();
  await ready.promise;
  await f.choose(f.b); await f.choose(f.a);
  release.resolve({stamp:'old',connected:true});
  await assert.rejects(result,/切换/);
});

test('old picker is discarded before attach when switching away and back',async t=>{
  const f=await setup(t),ready=deferred(),release=deferred();
  f.dialog.showOpenDialog=()=>{ready.resolve();return release.promise;};
  const result=f.map({action:'attach'});
  await ready.promise;
  await f.choose(f.b); await f.choose(f.a);
  release.resolve({filePaths:[f.root]});
  await assert.rejects(result,/切换/);
  assert.equal(f.calls.length,0);
});

test('a pending Iris selection serializes list and prevents old board dispatch',async t=>{
  const f=await setup(t),ready=deferred(),release=deferred();
  const switching=f.choose(f.b,async()=>{ready.resolve();await release.promise;});
  await ready.promise;
  const board=f.map().then(()=>true,()=>false),list=f.handlers.codeProject({action:'list'});
  await new Promise(r=>setTimeout(r,40));
  release.resolve();await switching;
  assert.equal((await list).value.current,f.b);
  assert.equal(await board,false);
  assert.equal(f.calls.length,0);
});

test('a retired window cannot commit a delayed directory choice',async t=>{
  const f=await setup(t);
  f.dialog.showOpenDialog=async()=>{f.enabled=false;return {filePaths:[f.root]};};
  await assert.rejects(f.map({action:'attach'}),/窗口已切换/);
  assert.equal(f.calls.length,0);
});

test('a retired window cannot receive the previous board',async t=>{
  const f=await setup(t);
  f.navigate=async()=>{f.enabled=false;return {connected:true};};
  await assert.rejects(f.map(),/窗口已切换/);
});

test('status for a previous owner cannot open the confirmation dialog',async t=>{
  const f=await setup(t);
  let shown=0;
  f.navigate=async()=>{await f.choose(f.b);return {connected:true,name:'A',read_content:false};};
  f.dialog.showMessageBox=async()=>{shown++;return {response:1};};
  await assert.rejects(f.map({action:'allow_content'}),/切换/);
  assert.equal(shown,0);
  assert.deepEqual(f.calls.map(p=>p.action),['status']);
});

test('same-project reopen or a failed switch does not invalidate valid replies',async t=>{
  const f=await setup(t);
  f.navigate=async p=>{
    await f.choose(f.a);
    await assert.rejects(f.choose(f.b,async()=>{throw Error('snapshot missing');}),/snapshot missing/);
    return {connected:true,project:p.project_id};
  };
  assert.equal((await f.map()).project,f.a);
  assert.equal((await f.index.catalog()).current,f.a);
});

test('bounded cursor and continuation flag are forwarded unchanged to Core',async t=>{
  const f=await setup(t);
  await f.map({cursor:'s'.repeat(120)});
  assert.equal(f.calls[0].cursor.length,96);
  await f.map({more:true,cursor:'stamp1'});
  assert.equal(f.calls[1].operation,'continue');
  assert.equal(f.calls[1].cursor,'stamp1');
});


test('an independent profile switching does not affect the active grant',async t=>{
  const a=await setup(t),b=await setup(t);
  a.navigate=async()=>{await b.choose(b.b);return {unchanged:true};};
  assert.equal((await a.map()).unchanged,true);
  assert.equal((await a.index.catalog()).current,a.a);
});

test('Iris reads inside the snapshot callback do not block themselves',async t=>{
  const f=await setup(t);
  const result=await f.choose(f.b,async(dir,id)=>{
    assert.equal((await f.index.catalog()).current,f.a);
    return {scene:{test:id},revision:17};
  });
  assert.equal(result.current,f.b);
  assert.equal(result.revision,17);
  assert.equal(result.scene.test,f.b);
  assert.equal((await f.index.project(f.a,true)),path.join(f.root,'projects',f.a));
});

test('concurrent boards keep their own results and no result is cached',async t=>{
  const f=await setup(t),ready=deferred(),finish=deferred();
  f.navigate=async p=>{
    if(p.cursor==='old'){ready.resolve();await finish.promise;}
    return {stamp:p.cursor};
  };
  const slow=f.map({cursor:'old'});
  await ready.promise;
  const fast=await f.map({cursor:'new'});
  finish.resolve();
  assert.equal(fast.stamp,'new');
  assert.equal((await slow).stamp,'old');
  await f.map({cursor:'old'});
  assert.equal(f.calls.length,3);
});

test('cancellation and Core failure release observers and the writer queue',async t=>{
  const f=await setup(t);
  f.dialog.showOpenDialog=async()=>({canceled:true});
  assert.equal((await f.map({action:'attach'})).cancelled,true);
  f.navigate=async()=>{throw Error('Core busy');};
  await assert.rejects(f.map(),/Core busy/);
  await f.choose(f.b);
  assert.equal((await f.handlers.codeProject({action:'list'})).value.current,f.b);
});

test('a clean permission update and a scan each have one authoritative owner',async t=>{
  const f=await setup(t);
  f.navigate=async p=>p.action==='status'?{connected:true,name:'A',binding:'grant-A'}:{connected:true};
  f.dialog.showMessageBox=async()=>({response:1});
  await f.map({action:'allow_content'});
  await f.map({action:'scan'});
  assert.deepEqual(f.calls.map(p=>p.action),['status','allow_content','scan']);
  assert.equal(f.calls[1].binding,'grant-A');
  assert(f.calls.every(p=>p.project_id===f.a));
});


async function documents(t){
 const f=await setup(t);
 let content=true,stamp='preview-1',writes=0;
 f.navigate=async p=>{
  if(p.action==='status')return {binding:'current',connected:true,read_content:content,name:'测试'};
  if(p.action==='document_preview')return {path:p.path,binding:'current',preview_id:stamp,expires_at:new Date(Date.now()+60000).toISOString()};
  if(p.action==='document_apply'){writes++;return {verified:true,saved:true};}
  throw Error('unexpected request');
 };
 const {binding,selection}=await f.map({action:'document_status'});
 const base={binding,selection,path:'app.ts',version:'v1',buffer_revision:'1',text:'private-source'};
 const preview=await f.map({action:'document_preview',...base,root:'D:/wrong',approved:true});
 const submit=extra=>f.map({action:'document_apply',binding,selection,preview_id:preview.preview_id,request_id:preview.request_id,...extra});
 return {f,submit,base,writes:()=>writes,revoke(){content=false;},drift(){stamp='preview-2';}};
}
test('Code writes only the approved proposal once, links sanitized preview and execution evidence',async t=>{
 const {f,submit,writes}=await documents(t);
 f.dialog.showMessageBox=async()=>({response:0});
 assert.equal((await submit({approved:true})).cancelled,true);
 assert.equal(writes(),0);
 f.dialog.showMessageBox=async()=>({response:1});
 assert.equal((await submit({text:'other',path:'other.ts'})).verified,true);
 const commit=f.calls.find(c=>c.action==='document_apply');
 assert.equal(commit.text,'private-source');assert.equal(commit.path,'app.ts');assert.equal(commit.approved,true);
 assert(!('root' in commit));assert.equal(writes(),1);
 const trail=f.evidence.snapshot(4);
 assert.deepEqual(trail.rows.map(x=>x.phase),['previewed','cancelled','verified']);
 assert.equal(new Set(trail.rows.map(x=>x.trace)).size,1);
 assert.doesNotMatch(JSON.stringify(trail),/private-source|app\.ts|preview-1|current/);
 await assert.rejects(submit(),/失效/);assert.equal(writes(),1);
});
test('Code cannot apply after owner switches away and back before or during confirmation',async t=>{
 for(const during of [false,true]){
  const {f,submit,writes}=await documents(t);
  const swap=async()=>{await f.choose(f.b);await f.choose(f.a);};
  if(!during)await swap();
  f.dialog.showMessageBox=async()=>{if(during)await swap();return {response:1};};
  await assert.rejects(submit(),/切换|变化/);assert.equal(writes(),0);
 }
});
test('Code rejects revoked access, shifted inputs and a second simultaneous save',async t=>{
 const a=await documents(t);a.revoke();await assert.rejects(a.submit(),/授权/);
 const b=await documents(t);b.drift();await assert.rejects(b.submit(),/失效/);
 const c=await documents(t),entered=deferred(),choice=deferred();
 c.f.dialog.showMessageBox=()=>{entered.resolve();return choice.promise;};
 const pending=c.submit();await entered.promise;await assert.rejects(c.submit(),/失效/);
 choice.resolve({response:1});await pending;
 assert.deepEqual([a.writes(),b.writes(),c.writes()],[0,0,1]);
});
test('Code line merge keeps independent edits and never guesses an overlapping change',async()=>{
 const {combineDraft}=await import('../../../Program/code/code-desk.mjs');
 assert.equal(combineDraft('a\nb\n','A\nb\n','a\nB\n'),'A\nB\n');
 assert.equal(combineDraft('a\nb','A\nb','X\nb'),null);
 assert.equal(combineDraft('a','x\na','y\na'),null);
 assert.equal(combineDraft('a\nb','a\nb\nc','A\nb'),'A\nb\nc');
});
test('Code diagnostics parse only supported languages and locate an error without executing source',async()=>{
 const {syntaxProblem}=await import('../../../Program/code/code-desk.mjs');
 assert.deepEqual(await syntaxProblem('script.mjs','throw Error("never run")'),{ok:true});
 assert.equal((await syntaxProblem('bad.js','// 中文\nexport const = 1')).line,2);
 assert.equal((await syntaxProblem('bad.json','{"a":}')).ok,false);
 assert.equal(await syntaxProblem('code.ts','type Name = string'),null);
});
