'use strict';
// AI-CHAIN: hub.agent-bridge -> desktop.ipc | Native input and the production preload on a fresh private desktop.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {webContents,ipcMain}=require('electron');
const wire=require('../desktop-wire.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');

// Read scripts already compiled by the isolated renderer. A second disk read
// or a fresh HTTP request cannot establish which bytes Chromium executed.
async function rendererProof(wc,files,keys){
 const debug=wc.debugger,owned=!debug.isAttached(),found=new Map();
 const receive=(_e,method,info)=>{
  if(method!=='Debugger.scriptParsed'||!info.url)return;
  let url;
  try{url=new URL(info.url)}catch{return}
  if(!['file:','http:'].includes(url.protocol)||url.origin!==new URL(wc.getURL()).origin)return;
  for(const key of keys)if(decodeURIComponent(url.pathname).endsWith('/'+path.basename(files[key])))
   found.set(key,info.scriptId);
 };
 if(owned)debug.attach('1.3');
 debug.on('message',receive);
 try{
  await debug.sendCommand('Debugger.enable');
  const digests={};
  for(const key of keys){
   const scriptId=found.get(key);
   digests[key]=scriptId?sha((await debug.sendCommand('Debugger.getScriptSource',{scriptId})).scriptSource):null;
  }
  return digests;
 }finally{
  debug.off('message',receive);
  if(owned)debug.detach();
  else await debug.sendCommand('Debugger.disable');
 }
}

module.exports=async function parity({home,handlers,probe,report,save,folder,config,core}){
 const root=path.resolve(__dirname,'../../../..'),scratch=fs.realpathSync(process.env.TEMP);
 assert.equal(path.resolve(process.env.AIEYRA_FOREGROUND_DEMO||'.'),path.resolve(config));
 assert(/^aieyra-ui-session-/.test(path.basename(scratch))&&fs.realpathSync(config).startsWith(scratch+path.sep));
 const load=name=>import(pathToFileURL(path.join(root,'中枢/AIDEBUG',name)).href);
 const {captureDispatch,isolatedChain,mountedPreload}=await load('desktop-status.mjs');
 const {chainFiles,samePath,rendererKeys}=await load('launch-status.mjs');
 const dispatch=captureDispatch(handlers,ipcMain);
 const result=report.parity={mode:'isolated',results:{},phase:'identity'};
 const call=q=>probe.command(q);
 const click=async(selector,surface)=>assert((await call({op:'click',selector,surface,ms:320,frames:false})).receipt.verified);
 const read=(wc,fn,arg)=>wire.bounded('parity '+result.phase,()=>wire.evaluate(wc,fn,arg),10000);
 const phase=name=>{result.phase=name;save();};
 const ready=async(selector,surface)=>call({op:'wait',surface,selector,ms:20000});
 const pick=async surface=>webContents.fromId((await call({op:'wait-surface',surface,ms:36000})).id);
 const shot=async(name,wc=home)=>{
  const png=(await wc.capturePage()).toPNG();
  assert(png.length>3000,'empty capture '+name);
  fs.writeFileSync(path.join(folder,'parity-'+name+'.png'),png,{flag:'wx'});
  return sha(png);
 };
 const record=async(name,wc,values,preload='preload')=>{
  const file=mountedPreload(wc);
  const viaPreload=samePath(file,path.join(root,chainFiles[preload]))&&sha(fs.readFileSync(file))===result.instance.assets[preload];
  const scripts=await rendererProof(wc,chainFiles,rendererKeys[name]);
  const unchanged=dispatch().unchanged;
  result.results[name]={...values,viaPreload,unchanged,scripts,screenshot:await shot(name,wc)};
  save();
  assert(values.request&&values.returned&&values.displayed&&unchanged&&viaPreload,'unconfirmed chain '+name);
 };
 try{
  const rev=await read(home,async()=> (await window.aieyra.hub({action:'revision',launchWitness:true})).data);
  assert(rev?.isolated&&rev.build?.build_id&&rev.binary,'missing isolated host identity');
  const instance=isolatedChain(home);
  assert.equal(instance.build.build_id,rev.build.build_id);
  result.instance={...instance,binary:rev.binary};
  phase('eyra');
  await ready('#dock-home');
  const inner=await read(home,async()=>{
   const snap=await window.aieyra.snapshot({});
   return {session:snap.session_id,epoch:snap.core_epoch,
    visible:document.querySelector('#dock-home')?.getAttribute('aria-current')==='page',
    entry:[...document.scripts].some(n=>n.src.endsWith('/host/entry.mjs'))};
  });
  const snap=await core('workspace.snapshot',{});
  await record('eyra',home,{request:!!inner.session,returned:inner.session===snap.session_id&&
    !!inner.epoch&&inner.epoch===snap.core_epoch,displayed:inner.visible&&inner.entry});

  phase('contacts');
  await click('#dock-sessions');await click('#sd-tab-people');
  await ready('#home-inbox');
  const contacts=await read(home,async()=>{
   const draft=await window.aieyra.growthRoom({action:'draft_session'});
   const drawer=document.querySelector('#home-inbox');
   return {request:typeof draft?.draftSession==='string',returned:draft?.ok===true,
     displayed:drawer?.checkVisibility()&&drawer.innerText.includes('Navi')};
  });
  await record('contacts',home,contacts);
  await click('#dock-sessions');

  phase('settings');
  await click('#api-bubble');
  const settings=await pick('settings');
  await click('#updates-tab','settings');await ready('#release-version','settings');
  const status=await wire.waitFor('settings version',()=>read(settings,async()=>{
   const row=await window.aieyra.settingsUpdates({action:'status'});
   const text=id=>document.getElementById(id).textContent.trim();
   return text('release-version')===row.currentVersion&&{request:true,returned:!!row.currentVersion,
    displayed:text('release-phase')==='本地构建'&&text('release-account')==='未登录'&&
     document.getElementById('update-check').disabled&&document.getElementById('update-rollback').disabled};
  }),9000);
  await record('settings',settings,status,'extension');
  await call({op:'key',key:'Escape',surface:'settings',ms:260,frames:false});
  await call({op:'wait-surface',surface:'settings',visible:false});

  phase('code');
  await click('#dock-code');await ready('#code-module-view .code-viewport');
  const project=await read(home,async()=> (await window.aieyra.codeProject({action:'list'})).value.current);
  assert(/^proj-/.test(project));
  const readBoard=()=>read(home,async id=>{
   const reply=await window.aieyra.codeMap({id,action:'board'});
   const view=document.getElementById('code-module-view');
   const graph=view.querySelector('.map-network');
   const seats=['workspace','executor'].map(role=>graph?.querySelector('.map-step[data-author="'+role+'"]'));
   const hasPair=seats.every(seat=>{
    const face=seat?.querySelector('.map-agent-avatar'),name=seat?.querySelector('.map-who b');
    return seat?.checkVisibility()&&name?.checkVisibility()&&!!name.textContent.trim()&&
     face?.checkVisibility()&&face.complete&&face.naturalWidth>0;
   });
   // The detached and embedded Code views share the read-only standby map.
   // Check its actual indicator and title. The old connect button was removed.
   const title=graph?.querySelector('.map-project .map-name h2');
   const standby=graph?.dataset.standby==='true'&&!graph.querySelector('.map-connect')&&
     !!graph.querySelector('.map-project .map-link-mark svg')?.checkVisibility()&&
     !!title?.checkVisibility()&&!!title.textContent.trim();
   const drawn=graph?.querySelectorAll('.map-file').length??0;
   return {connected:reply.connected,files:reply.files,readOnly:!view.querySelector('.code-world [role=button],.code-world button'),
    hasPair,standby,drawn,mapped:view.dataset.viewMode==='map'&&view.hasAttribute('data-mapped')&&
     !!graph?.checkVisibility()&&!standby,feed:!!view.querySelector('.flow-feed')};
  },project);
  const before=await wire.waitFor('unlinked Coding seats',async()=>{
   const r=await readBoard();return r.standby&&r.hasPair&&r;
  },9000);
  assert(!before.connected&&!before.mapped&&before.drawn===0&&before.readOnly,'fresh workspace must show only the standby pair');
  await shot('code-empty');
  const sample=fs.mkdtempSync(path.join(scratch,'parity-project-'));
  fs.writeFileSync(path.join(sample,'sample.mjs'),'export const value = 1;\n');
  fs.writeFileSync(path.join(sample,'index.mjs'),"import {value} from './sample.mjs';\nexport default value;\n");
  await core('workspace.project_navigation',{action:'attach',project_id:project,root:sample});
  const board=await core('workspace.project_navigation',{action:'board',project_id:project});
  const mapped=await wire.waitFor('real project map',async()=>{
   const r=await readBoard();return r.connected&&r.mapped&&r.hasPair&&r.drawn===2&&r;
  },14000);
  await record('code',home,{request:true,returned:!!board.connected&&mapped.connected&&mapped.files===board.files,
    displayed:mapped.readOnly&&mapped.mapped&&mapped.feed,files:board.files,standbyPair:before.hasPair,drawn:mapped.drawn});

  phase('hub');
  await click('#dock-hub');await ready('#hub-view [data-node="hub.growth"] .hg-caption');
  const hub=await read(home,async()=>{
   const status=await window.aieyra.hub({action:'revision'});
   const node=document.querySelector('#hub-view [data-node="hub.growth"] .hg-caption');
   return {request:!!status?.ok,returned:Number.isInteger(status.data?.revision),displayed:node.checkVisibility()&&!!node.textContent.trim()};
  });
  await record('hub',home,hub);

  phase('link');
  await click('#dock-link');
  const link=await pick('link');
  assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(new URL(link.getURL()).origin));
  await ready('#fit','link');
  const team=await core('workspace.snapshot',{view:'internal_link'});
  const roster=await wire.waitFor('shared roster',()=>read(link,async()=>{
   const ids=(await window.linkDesktop.osSeats()).map(s=>s.id);
   const caption=document.querySelector('#activity');
   const scripts=[...document.scripts].some(s=>s.src&&new URL(s.src).pathname.endsWith('/link.mjs'));
   const seats=document.querySelectorAll('.seat[data-program]').length;
   return seats===8&&{ids,seats,caption:caption?.getAttribute('role')==='status',scripts};
  }),15000);
  const expected=['core',...team.programs.map(s=>s.program)].sort();
  await record('link',link,{request:roster.ids.length>0,returned:JSON.stringify(roster.ids.sort())===JSON.stringify(expected),
    displayed:roster.caption&&roster.scripts&&roster.seats===8,seats:roster.seats,caption:roster.caption},'linkPreload');
  result.instance.ipc=isolatedChain(home).ipc;
  assert(result.instance.ipc.complete&&result.instance.ipc.unchanged,'incomplete or changed IPC registry');
  phase('complete');
  return {surfaces:Object.keys(result.results)};
 }catch(error){
  await shot('failure',home).catch(()=>{});
  throw error;
 }
};
