'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const cfg=require('../src/config.cjs'),{createSelfSettings}=require('../src/self-settings.cjs');
function setup(t,runtime){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-settings-'));
 const file=path.join(dir,'config.json');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const svc=createSelfSettings({file,runtime,save:(v,e)=>cfg.save(file,v,e),redact:()=>({})});
 return async(scope,action,p={})=>{
  const result=await svc.call(action,{scope,...p});
  assert.equal(result.ok,true,result.error);
  return result;
 };
}
test('runtime preview, commit and restore agree on shipped fields without touching the installed resource',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'snow-resource-'));
 const file=path.join(root,'Config','运行参数.json');
 fs.mkdirSync(path.dirname(file));
 fs.copyFileSync(path.resolve(__dirname,'../../../Config/运行参数.json'),file);
 const before=JSON.parse(fs.readFileSync(file));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const store=require('../src/settings-runtime.cjs').createRuntimeStore(root);
 assert.equal(path.resolve(store.file),file);
 const call=setup(t,store);
 for(const patch of [{desktop_extensions:{titlebar_height:56}},{startup_reopen:{window_seconds:325}}]){
  const {version}=await call('runtime','inspect');
  const input={patch,expected_version:version};
  const preview=await call('runtime','validate',input);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),before);
  const saved=await call('runtime','apply',input);
  assert.deepEqual(saved.settings,preview.settings);
  assert.deepEqual(saved.settings.release_stage,before.release_stage);
  await call('runtime','restore',{expected_version:saved.version,recovery_id:saved.recovery_id});
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),before);
 }
 const {merge}=require('../src/settings-runtime.cjs');
 assert.throws(()=>merge({...before,release_stage:{...before.release_stage,unknown:true}},{}),/release_stage\.unknown/);
 assert.throws(()=>merge(before,{desktop_extensions:{titlebar_height:999}}),/titlebar_height/);
});
test('settings service changes a profile without completing first run',async t=>{
 const call=setup(t),before=await call('profile','inspect');
 assert.equal(before.settings.initialized,false);
 const saved=await call('profile','apply',{patch:{chatOpacity:.35},expected_version:before.version});
 assert.equal(saved.settings.initialized,false);
 const restored=await call('profile','restore',{expected_version:saved.version,recovery_id:saved.recovery_id});
 assert.deepEqual(restored.settings,before.settings);
});
test('team booleans and tool lists preserve false, empty arrays and inherited defaults',async t=>{
 const call=setup(t);
 const {fields}=await call('config','schema',{limit:100});
 assert.equal(fields.vision_tools.type,'array');assert.equal(fields.execution_enabled.type,'boolean');
 const {version}=await call('config','inspect');
 const patch={vision_enabled:false,execution_enabled:true,vision_tools:[],execution_tools:[]};
 const saved=await call('config','apply',{patch,expected_version:version});
 const clear=Object.fromEntries(Object.keys(patch).map(k=>[k,null]));
 const restored=await call('config','apply',{patch:clear,expected_version:saved.version});
 assert.ok(restored.changed);
});
