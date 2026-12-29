import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {assessChain,chainFiles,compareChains,primarySurfaces,rendererKeys} from '../../../../中枢/AIDEBUG/launch-status.mjs';
import {captureDispatch,mountedPreload} from '../../../../中枢/AIDEBUG/desktop-status.mjs';
import {verifyObservedFrames} from '../../../../中枢/Agent/eyra-observer.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const binary=sha('binary'),runtime=sha('runtime'),assets=Object.fromEntries(Object.keys(chainFiles).map(k=>[k,sha(k)]));
const build={build_id:'1'.repeat(32),built_at:'2026-12-01T12:00:00Z',runtime,runtime_digest:runtime,source_digest:sha('source')};
const disk={state:'pass',binarySHA:binary,build};
const check=instance=>assessChain({disk,assets,runtime,instance,isolated:true});
function fixture(){
 const candidate={build,binary,assets:{...assets},isolated:true,entryLoaded:true,preload:assets.preload,
  ipc:{complete:true,unchanged:true,digest:sha('registered')}};
 const daily={...structuredClone(candidate),isolated:false,observed:{}};
 const results={};
 for(const name of primarySurfaces){
  daily.observed[name]=true;
  results[name]={request:true,returned:true,displayed:true,viaPreload:true,unchanged:true,screenshot:sha(name),
   scripts:Object.fromEntries(rendererKeys[name].map(k=>[k,assets[k]]))};
 }
 return {candidate,daily,results,candidateCheck:check(candidate),
  dailyCheck:assessChain({disk,assets,runtime,instance:daily,isolated:false}),stable:true,foreground:true,shortcut:true};
}

test('a complete two-sided observation needs both identities and all six actual pages',()=>{
 assert.equal(primarySurfaces.length,6);
 assert.equal(compareChains(fixture()).passed,true);
 for(const key of ['foreground','shortcut','stable']){
  const gate=compareChains({...fixture(),[key]:false});
  assert.equal(gate.passed,false);
  assert.equal(gate.isolated,key!=='stable');
 }
 for(const key of primarySurfaces){
  const input=fixture();
  delete input.daily.observed[key];
  const gate=compareChains(input);
  assert.deepEqual(gate.dailyMissing,[key]);
  assert.ok(gate.isolated&&!gate.passed);
  for(const field of ['request','returned','displayed','viaPreload','unchanged','screenshot']){
   const row=fixture();delete row.results[key][field];
   assert.deepEqual(compareChains(row).missing,[key]);
  }
  for(const id of rendererKeys[key]){
   const row=fixture();row.results[key].scripts[id]=sha('different loaded source');
   assert.equal(compareChains(row).isolated,false);
  }
 }
});

test('entry, preload, profile, resources, process and IPC drift block a matching receipt',()=>{
 for(const key of Object.keys(chainFiles)){
  const {candidate}=fixture();candidate.assets[key]=sha('other');
  assert.ok(check(candidate).issues.includes('asset.'+key));
 }
 const {candidate}=fixture();
 for(const changed of [{isolated:false},{binary:sha('other')},{build:null},{entryLoaded:false},{preload:null},
  {ipc:{...candidate.ipc,complete:false}},{ipc:{...candidate.ipc,unchanged:false}}])
  assert.equal(check({...candidate,...changed}).passed,false);
 const pair=fixture();
 pair.daily.ipc.digest=sha('other');pair.daily.binary=sha('other');
 assert.deepEqual(compareChains(pair).differences,['different-binary','different-ipc']);
});

test('the frame preload wins over preferences and a missing preload is never inferred',()=>{
 const wc={_getPreloadScript:()=>({type:'frame',filePath:'mounted'}),getLastWebPreferences:()=>({preload:'configured'})};
 assert.equal(mountedPreload(wc),'mounted');
 assert.equal(mountedPreload({}),null);
 assert.equal(mountedPreload({getLastWebPreferences:wc.getLastWebPreferences}),'configured');
 assert.equal(mountedPreload({...wc,_getPreloadScript:()=>({type:'service-worker'})}),null);
});

test('same-source handler replacement and missing channels are detected independently',()=>{
 const f=()=>()=>true;
 const handlers=new Map(['snapshot','codeProject','codeMap','hub','growthRoom','settingsUpdates'].map(id=>[id,f()]));
 const ipcMain={_invokeHandlers:new Map([...Array.from(handlers.keys(),k=>'workspace:'+k),
   'link:os-seats','link:growth','extension:invoke'].map(id=>[id,f()]))};
 const read=captureDispatch(handlers,ipcMain),first=read();
 assert.ok(first.complete&&first.unchanged);
 handlers.set('snapshot',f());
 assert.equal(read().digest,first.digest);
 assert.equal(read().unchanged,false);
 ipcMain._invokeHandlers.delete('link:os-seats');
 assert.equal(read().complete,false);
});

test('observer rejects missing or exchanged frames, partial run and mismatched binary',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'parity-check-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.mkdirSync(path.join(dir,'captures'));
 const {results}=fixture(),files={};
 const obs={passed:true,exitCode:0,part:'ui-probe',binarySHA256:binary,files,
  report:{loadedSources:{[chainFiles.entry]:assets.entry,[chainFiles.home]:assets.home},parity:{phase:'complete',results}}};
 const file=k=>path.join(dir,'captures','parity-'+k+'.png');
 for(const k of primarySurfaces){
  const bytes=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),Buffer.alloc(3200),Buffer.from(k)]);
  files['parity-'+k+'.png']=results[k].screenshot=sha(bytes);
  fs.writeFileSync(file(k),bytes);
 }
 const read=()=>verifyObservedFrames(dir,obs,binary,assets);
 assert.ok(read().passed);
 fs.copyFileSync(file('code'),file('hub'));fs.unlinkSync(file('link'));
 assert.deepEqual(read().issues.sort(),['frame.hub','frame.link']);
 obs.binarySHA256=sha('different');obs.report.parity.phase='code';
 assert.ok(read().issues.includes('invalid-probe-exit-or-binary')&&read().issues.includes('incomplete-run'));
});
