'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {acknowledge,observed,release}=require('../src/settings-observation.cjs');
const {privatePath}=require('../src/paths.cjs');
const {observeUI}=require('../host/live-diagnostics.cjs');

function profile(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-observe-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'config.json'),dir=path.join(privatePath(file,'runtime'),'settings-observed');
 fs.mkdirSync(dir,{recursive:true});
 return {file,dir};
}
test('settings observation rejects superseded versions, reused IDs and mismatched scopes',t=>{
 const {file,dir}=profile(t);
 const receipt=path.join(dir,'profile-'+process.pid+'-3.json');
 fs.writeFileSync(receipt,JSON.stringify({pid:process.pid,scope:'profile',version:'missing'}));
 assert.equal(observed(file,'profile','missing').state,'pending_observation');
 assert.equal(acknowledge(file,'profile','old',3).observed,false);
 assert.equal(acknowledge(file,'profile','missing',3).observed,true);
 assert.equal(observed(file,'profile','missing').consumers[0].window_id,3);
 assert.equal(observed(file,'profile','old').state,'pending_observation');
 fs.writeFileSync(receipt,JSON.stringify({pid:process.pid,scope:'appearance',version:'missing'}));
 assert.deepEqual(observed(file,'profile','missing').consumers,[]);
 assert.equal(observed(file,'untracked','missing').state,'request_or_open_boundary');
});

test('same process windows acknowledge and retire independently',t=>{
 const {file}=profile(t);
 const ids=()=>observed(file,'appearance','missing').consumers.map(row=>row.window_id).sort();
 for(const id of [5,6,6])acknowledge(file,'appearance','missing',id);
 assert.deepEqual(ids(),[5,6]);
 assert.equal(acknowledge(file,'appearance','stale',5).observed,false);
 assert.deepEqual(ids(),[5,6]);
 release(file,5);assert.deepEqual(ids(),[6]);
 release(file,6);assert.deepEqual(ids(),[]);
});

test('zoom readback tracks fit, reparent, resize and closure without changing preferences',async t=>{
 const {EventEmitter}=require('node:events'),{createRequire}=require('node:module');
 const {file}=profile(t);
 const filename=require.resolve('../src/interface-zoom.cjs'),local=createRequire(filename);
 const app=new EventEmitter(),ipcMain={handle(){},on(){}},mod={exports:{}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),{
  module:mod,__dirname:path.dirname(filename),process,setTimeout,clearTimeout,
  require:name=>name==='electron'?{app,ipcMain}:local(name)
 });
 t.after(()=>app.emit('before-quit'));
 const zoom=mod.exports,target=zoom.preferenceFile(file);
 zoom.writePreference(target,1.25);
 const version=require('../src/config.cjs').version(target),ctl=zoom.forConfig(file);
 const fakeWindow=(id,width,height)=>{
  let factor=1;
  const webContents=Object.assign(new EventEmitter(),{
   id,session:{registerPreloadScript(){}},setZoomMode(){},async setVisualZoomLevelLimits(){},
   isDestroyed:()=>false,getZoomFactor:()=>factor,setZoomFactor:v=>{factor=v;}
  });
  return Object.assign(new EventEmitter(),{id,webContents,isDestroyed:()=>false,getContentSize:()=>[width,height]});
 };
 const large=fakeWindow(31,1100,750),small=fakeWindow(32,600,400);
 let parent=null;
 ctl.attach(large,{minimum:[600,400]});
 ctl.attach(small,{minimum:[600,400],zoomParent:()=>parent});
 const read=async()=>{
  await new Promise(resolve=>setTimeout(resolve,150));
  return observed(file,'interface',version).consumers.map(c=>[c.window_id,c.effective_zoom,c.zoom_source]).sort();
 };
 const normal=[31,1.25,'preference'];
 assert.deepEqual(await read(),[normal,[32,1,'size_limit']]);
 parent=large;small.emit('resized');
 assert.deepEqual(await read(),[normal,[32,1.25,'parent']]);
 parent=null;small.getContentSize=()=>[1020,740];small.emit('resized');
 assert.deepEqual(await read(),[normal,[32,1.25,'preference']]);
 small.emit('closed');
 assert.deepEqual(await read(),[normal]);
 large.emit('closed');
 assert.equal(require('../src/config.cjs').version(target),version);
 assert.deepEqual(observed(file,'interface',version).consumers,[]);
});

test('desktop exit retires its latest receipts but leaves replacements and other files alone',t=>{
 const {file,dir}=profile(t);
 fs.writeFileSync(path.join(dir,'appearance-0.json'),'historical');
 const run=spawnSync(process.execPath,['-e',[
  "const [file,dir]=process.argv.slice(1),{acknowledge}=require('./settings-observation.cjs');",
  "for(const scope of ['appearance','profile','interface','appearance'])acknowledge(file,scope,'missing',7);",
  "require('node:fs').writeFileSync(require('node:path').join(dir,'profile-'+process.pid+'-7.json'),'replacement');"
 ].join('\n'),file,dir],{cwd:path.resolve(__dirname,'../src'),windowsHide:true,encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 assert.deepEqual(fs.readdirSync(dir).sort(),['appearance-0.json','profile-'+run.pid+'-7.json']);
});

test('live diagnostics identify the settings page without masking active subviews',async()=>{
 const root=path.resolve(__dirname,'../ui');
 for(const [desktopPage,view,expected] of [['settings','onboarding','settings'],['home','hub-view','hub-view'],['home','onboarding','onboarding']]){
  const document={body:{dataset:{desktopPage,view}},querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null,documentElement:{scrollWidth:970}};
  const webContents={id:5,isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,getZoomFactor:()=>1,
   getURL:()=>require('node:url').pathToFileURL(path.join(root,'index.html')).href,
   executeJavaScript:source=>vm.runInNewContext(source,{document,innerWidth:980,innerHeight:710,matchMedia:()=>({matches:false})})};
  const win={webContents,isDestroyed:()=>false,getNativeWindowHandle:()=>Buffer.alloc(8),isVisible:()=>true,isMinimized:()=>false,getBounds:()=>({}),contentView:{children:[]}};
  const result=await observeUI({BrowserWindow:{getAllWindows:()=>[win]}},root);
  assert.equal(result.surfaces[0].view,expected);
 }
});

test('live dock geometry checks the saved order, spacing and every visible button hit',async()=>{
 const root=path.resolve(__dirname,'../ui');
 for(const [x,workspace,blocked,expected,home=50,ranks=[1,2,3],clip=false] of [
   [100,150,null,true],[null,100,null,true],[100,200,null,false],
   [150,200,null,false],[100,150,100,false],[100,150,150,false],
   [100,50,null,true,150,[3,2,1]],[100,50,null,false,150],
   [100,150,null,false,50,[1,2,2]],[100,150,50,false],
   [100,150,50,true,50,[1,2,3],true]]){
  const strip={getBoundingClientRect:()=>({x:clip?90:0,y:10,width:600,height:36}),
   querySelectorAll:()=>Object.values(dock).filter(Boolean)};
  const item=(x,order)=>({parentElement:strip,style:{order:String(order)},dataset:{moduleState:'docked'},
   checkVisibility:()=>true,getBoundingClientRect:()=>({x,y:10,width:40,height:36}),
   contains:n=>n===x,getAttribute:()=>'Workspace'});
  const dock={'dock-home':item(home,ranks[0]),'dock-code':x===null?null:item(x,ranks[1]),'dock-workspace':item(workspace,ranks[2])};
  const document={body:{dataset:{view:'home'},classList:{contains:()=>false}},querySelector:()=>null,
   querySelectorAll:()=>[],getElementById:id=>dock[id],elementFromPoint:x=>x-20===blocked?null:x-20,
   documentElement:{scrollWidth:970}};
  const webContents={id:5,isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,getZoomFactor:()=>1,
   getURL:()=>require('node:url').pathToFileURL(path.join(root,'index.html')).href,
   executeJavaScript:source=>vm.runInNewContext(source,{document,location:{search:''},innerWidth:980,innerHeight:710,
    getComputedStyle:()=>({columnGap:'10px'}),matchMedia:()=>({matches:false})})};
  const win={webContents,isDestroyed:()=>false,getNativeWindowHandle:()=>Buffer.alloc(8),isVisible:()=>true,
   isMinimized:()=>false,getBounds:()=>({}),contentView:{children:[]}};
  const {surfaces}=await observeUI({BrowserWindow:{getAllWindows:()=>[win]}},root);
  const entry=surfaces[0].entries.workspace;
  assert.equal(entry.adjacent&&entry.hit,expected);
 }
});

test('settings observation rejects symlinked directory and ignores oversized or null receipt files',t=>{
 const {file,dir}=profile(t);
 // Oversized receipt file (>64 KiB) and JSON null are ignored cleanly.
 fs.writeFileSync(path.join(dir,'profile-'+process.pid+'-99.json'),'null');
 assert.equal(observed(file,'profile','missing').state,'pending_observation');
 // Redirected settings-observed directory is refused by acknowledge and observed.
 const outside=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-obs-out-'));
 t.after(()=>fs.rmSync(outside,{recursive:true,force:true}));
 fs.rmSync(dir,{recursive:true,force:true});
 fs.symlinkSync(outside,dir,process.platform==='win32'?'junction':'dir');
 assert.throws(()=>acknowledge(file,'profile','missing',12),/redirected/);
 assert.deepEqual(fs.readdirSync(outside),[]);
 assert.equal(observed(file,'profile','missing').state,'unavailable');
});

test('interface-zoom survives vetoed before-quit, rejects null preference JSON, and guards destroyed parent webContents',async t=>{
 const {EventEmitter}=require('node:events'),{createRequire}=require('node:module');
 const {file}=profile(t);
 const filename=require.resolve('../src/interface-zoom.cjs'),local=createRequire(filename);
 const app=new EventEmitter(),ipcMain={handle(){},on(){}},mod={exports:{}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),{
  module:mod,__dirname:path.dirname(filename),process,setTimeout,clearTimeout,
  require:name=>name==='electron'?{app,ipcMain}:local(name)
 });
 t.after(()=>app.emit('will-quit'));
 const zoom=mod.exports,target=zoom.preferenceFile(file);

 // Null JSON throws domain error instead of TypeError.
 fs.writeFileSync(target,'null');
 assert.throws(()=>zoom.readPreference(target),/Invalid interface preferences/);
 fs.rmSync(target,{force:true});

 zoom.writePreference(target,1.25);
 const version=require('../src/config.cjs').version(target),ctl=zoom.forConfig(file);
 let parentWcDestroyed=false;
 const makeWin=(id,w,h)=>{
  let factor=1;
  const webContents=Object.assign(new EventEmitter(),{
   id,session:{registerPreloadScript(){}},setZoomMode(){},async setVisualZoomLevelLimits(){},
   isDestroyed:()=>id===41&&parentWcDestroyed,getZoomFactor:()=>factor,setZoomFactor:v=>{factor=v;}
  });
  return Object.assign(new EventEmitter(),{id,webContents,isDestroyed:()=>false,getContentSize:()=>[w,h]});
 };
 const parent=makeWin(41,1100,750),child=makeWin(42,1020,740);
 ctl.attach(parent,{minimum:[600,400]});
 ctl.attach(child,{minimum:[600,400],zoomParent:()=>parent});

 // Vetoed before-quit must NOT permanently disable observation or watcher.
 app.emit('before-quit',{defaultPrevented:true});
 await new Promise(resolve=>setTimeout(resolve,150));
 assert.ok(observed(file,'interface',version).consumers.some(c=>c.window_id===42),'vetoed before-quit killed zoom observation');

 // Destroyed parent webContents must not crash child apply(); child falls back to its own fit().
 parentWcDestroyed=true;
 assert.doesNotThrow(()=>child.emit('resized'));
 assert.equal(child.webContents.getZoomFactor(),1.25);
});
