'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const { createCenterBridge } = require('../host/center-bridge.cjs');
const { createHandlers } = require('../host/module-dock.cjs');
const { createActions,createErrorJournal } = require('../host/cockpit-actions.cjs');
const { assertCurrent } = require('../host/dock-surfaces.cjs');
const { createModuleRuntime } = require('../host/module-runtime.cjs');
const { MODULES } = require('../host/module-catalog.cjs');
const { CAPTURE_BYTES } = require('../host/modules/registry.cjs');

// Evaluate the real capture callback alone, with a synthetic image and renderer.
// Never load Electron, main.cjs, or the actual sandbox runner.
function captureCallback(moduleRuntime,programView) {
 const file=require.resolve('../host/main.cjs');
 const source=fs.readFileSync(file,'utf8');
 const start=source.indexOf('programCapture:async ({module})=>{');
 const stop=source.indexOf('\n      },',start);
 assert.ok(start>=0 && stop>start);
 const callback=source.slice(start+'programCapture:'.length,stop)+'\n}';
 return Function('require','moduleRuntime','runtimeReady','programView','assertCurrent','initial','return ('+callback+');')(
  createRequire(file),moduleRuntime,Promise.resolve(),programView,assertCurrent,{});
}

async function harness(t,image,override={}) {
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vex-desk-'));
 const dir=path.join(tmp,'中枢','Agent');
 const runner=path.join(dir,'sandbox-runner.mjs');
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(runner,'let sb; export function install(s){sb=s} export async function launchIsolatedShell(){return sb}');
 const contents={id:24,isDestroyed:()=>false,capturePage:async()=>image};
 const programView=()=>({surface:contents,contents,docked:true,detached:false});
 const adapters=Object.fromEntries(MODULES.map(({id})=>[id,{
  state:()=>({visible:true,detached:false,web_contents_id:contents.id}),
  open:async()=>{},detach:async()=>{throw Error('模拟分离失败');}
 }]));
 const runtime=createModuleRuntime({adapters,showMain:async()=>{}});
 const uiAct=createActions({isSandbox:true,home:contents,journal:createErrorJournal(),programView,runtimeAction:runtime.action});
 const handlers=createHandlers({runtimeState:runtime.state,runtimeAction:runtime.action,uiAct,isolatedSandbox:true,
  programCapture:captureCallback(runtime,programView)});
 // The registry resolves handler results and rejects thrown errors.
 const request=async (name,p)=>JSON.parse(JSON.stringify(await handlers[name](p)));
 const desktop={online:true,uiAct:p=>request('ui_act',p),moduleAction:p=>request('module_action',p),
   programCapture:module=>request('program_capture',{module}),state:()=>request('state',{}),...override};
 const mod=await import(pathToFileURL(runner).href);
 mod.install({profileDir:tmp,desktop,close:async()=>{}});
 const bridge=createCenterBridge({root:path.join(tmp,'核心','OS'),edition:{can:()=>true},
   coreCall:async()=>[{program:'center_lab',program_session:{id:'vex',state:'running'}}]});
 t.after(async()=>{
  await bridge.close(); runtime.close();
  for(const name of fs.readdirSync(tmp))if(/^capture-\d+\.png$/.test(name))fs.unlinkSync(path.join(tmp,name));
  fs.unlinkSync(runner); fs.rmdirSync(dir); fs.rmdirSync(path.dirname(dir)); fs.rmdirSync(tmp);
 });
 const call=(tool,args)=>bridge.call('_center_lab',{tool,args},'vex');
 const start=await call('sandbox_lifecycle',{action:'start'});
 assert.equal(start.data.desktop_online,true);
 return {tmp,act:(action,params={})=>call('sandbox_interact',{sandbox_id:start.data.sandbox_id,action,params})};
}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0cAAAAASUVORK5CYII=','base64');
const image=(bytes=png)=>({isEmpty:()=>false,getSize:()=>({width:1,height:1}),toPNG:()=>bytes});
test('Vex real dock handlers reject disallowed UI and module actions, and failed detaches',async t=>{
 const {act}=await harness(t,image());
 await assert.rejects(act('ui_act',{action:'console_errors',limit:101}),/limit/);
 await assert.rejects(act('ui_act',{action:'not-an-action'}),/无效/);
 await assert.rejects(act('module_action',{module:'home',action:'detach'}),/首页固定/);
 await assert.rejects(act('module_action',{module:'settings',action:'detach'}),/模拟分离失败/);
 for(const [kind,args] of [['ui_act',{action:'console_errors',surface:'all'}],['module_action',{module:'settings',action:'open'}],['state'],['console_errors']]){
  const r=await act(kind,args);
  assert.equal(r.ok,true);assert.equal(r.data.result.ok,true);
 }
});
test('Vex preserves capture bytes and removes embedded base64',async t=>{
 const {act,tmp}=await harness(t,image());
 const {ok,data}=await act('capture');
 assert.equal(ok,true);assert.equal(data.tool_ok,true);
 assert.equal(data.result.bytes,png.length);assert.equal(Object.hasOwn(data.result,'png'),false);
 assert.equal(path.dirname(data.result.saved_path),tmp);
 assert.deepEqual(fs.readFileSync(data.result.saved_path),png);
});
test('Vex real capture rejects empty native images and oversize resized PNGs',async t=>{
 const empty=await harness(t,{...image(),isEmpty:()=>true});
 await assert.rejects(empty.act('capture'),/没有可用画面/);
 const large=Buffer.alloc(CAPTURE_BYTES+1);
 const oversize=await harness(t,{...image(large),resize:()=>image(large)});
 await assert.rejects(oversize.act('capture'),/超过大小上限/);
});
for(const resized of [false,true])test('Vex must not claim a saved path if '+(resized?'resized':'initial')+' PNG encoding returns zero bytes',async t=>{
 const empty=image(Buffer.alloc(0));
 const {act,tmp}=await harness(t,resized?{...image(Buffer.alloc(CAPTURE_BYTES+1)),resize:()=>empty}:empty);
 const r=await act('capture');
 t.diagnostic(JSON.stringify({ok:r.ok,code:r.code,bytes:r.data?.result.bytes,claimedPath:!!r.data?.result.saved_path,
   fileExists:r.data?.result.saved_path?fs.existsSync(r.data.result.saved_path):false}));
 assert.equal(r.ok,false);assert.equal(r.tool_ok,false);assert.equal(r.code,'SANDBOX_CAPTURE_EMPTY');
 assert.equal(fs.readdirSync(tmp).some(name=>name.endsWith('.png')),false);
});
test('Vex does not report a saved screenshot when a peer omits its PNG',async t=>{
 for(const cap of [null,{ok:true},{ok:true,png:'  '}]) {
  const {act,tmp}=await harness(t,image(),{programCapture:async()=>cap});
  const r=await act('capture');
  assert.equal(r.ok,false);assert.equal(r.tool_ok,false);assert.equal(r.code,'SANDBOX_CAPTURE_EMPTY');
  assert.equal(Object.hasOwn(r,'data'),false);
  assert.equal(fs.readdirSync(tmp).some(name=>name.endsWith('.png')),false);
 }
});
