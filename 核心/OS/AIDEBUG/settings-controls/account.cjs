'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {BrowserWindow}=require('electron');
const {evaluate}=require('../desktop-wire.cjs');
const {account}=require('../../Contracts/official-services.json');
module.exports=async function({view,select,waitFor,report,save,pane,folder,form,officialAccount}){
 await select('aieyra');
 const session=officialAccount.browserSession(),pending=new Set();
 session.webRequest.onBeforeRequest({urls:[account+'/sign-in*']},(_,resume)=>pending.add(resume));
 try{
  await view(()=>document.getElementById('aieyra-login').click());
  const shell=await waitFor('real login titlebar',()=>BrowserWindow.getAllWindows().find(w=>w.getTitle().includes('登录')&&w.webContents.getURL().endsWith('/window-shell.html')));
  await waitFor('close while remote page pending',()=>pending.size&&evaluate(shell.webContents,()=>!!document.querySelector('#close')?.onclick));
  await evaluate(shell.webContents,()=>document.querySelector('#close').click());
  await waitFor('portal destroyed',()=>shell.isDestroyed());
  report.actions.push({form,control:'native account window open and titlebar close',remoteNavigationHeld:true});save();
 }finally{for(const resume of pending)resume({cancel:true});session.webRequest.onBeforeRequest(null);}
 const state=await view(async()=>{
  const {setupAccount}=await import(new URL('./account.mjs',location.href).href);
  const signed={ok:true,signedIn:true,user:{id:'001',name:'设置演示',group:'本地样本',quota:1500000,usedQuota:250000,requestCount:12},tokens:[
   {id:'11',name:'可用样本',usable:true},{id:'12',name:'已停用样本',usable:false,unavailableReason:'云端已停用'}],keyMasks:{'11':'•••• 0011'}};
  const out={ok:true,signedIn:false,user:null,tokens:[]},calls=[];
  const api={account:async p=>{calls.push(p.action);return p.action==='logout'?out:signed;}};
  const pool={models:[],connections:[{id:'local-fixture',source:'aieyra',account_id:'001',token_id:'11',enabled:true}]};
  const ctx={view:()=>pool,accountChanged(){},async call(p){
   calls.push(p.op);
   if(p.op==='key_enabled')pool.connections[0].enabled=p.enabled;
   return pool;
  }};
  const page=setupAccount(api,r=>r,ctx);page.initialize(signed);
  const until=async fn=>{for(let i=0;i<70;i++){if(fn())return;await new Promise(r=>setTimeout(r,40));}throw Error('Account fixture feedback timed out');};
  const keys=document.getElementById('aieyra-keys');
  const available=()=>keys.querySelector('[data-key-id="account:11"] .key-switch');
  const inactive=()=>keys.querySelector('[data-key-id="account:12"] .key-switch');
  await until(()=>available()&&!available().disabled&&inactive()?.disabled);
  const metrics=['balance','used','requests'].map(id=>document.getElementById('aieyra-'+id).textContent);
  document.getElementById('aieyra-sync').click();await until(()=>document.getElementById('aieyra-status').textContent.includes('同步')&&!document.getElementById('aieyra-sync').disabled);
  available().click();await until(()=>available().getAttribute('aria-checked')==='false');
  available().click();await until(()=>available().getAttribute('aria-checked')==='true');
  return {calls,metrics,unavailableDisabled:inactive().disabled};
 });
 assert(state.calls.includes('sync')&&state.calls.includes('key_enabled'));assert.deepEqual(state.metrics,['3.00','0.50','12']);
 const shot=await pane.capturePage(undefined,{stayAwake:true});fs.writeFileSync(path.join(folder,form+'-local-account.png'),shot.toPNG());
 await view(()=>document.getElementById('aieyra-logout').click());
 await waitFor('signed out',()=>view(()=>document.getElementById('aieyra-account').dataset.signedIn==='false'&&document.getElementById('aieyra-login').checkVisibility()));
 report.actions.push({form,control:'signed-in UI fixture: sync, enabled/disabled keys, logout',...state});save();
 const loaded=new Promise(resolve=>pane.once('did-finish-load',resolve));pane.reload();await loaded;
 await waitFor('restored actual account bridge',()=>view(()=>document.getElementById('status-anchor')?.dataset.ready==='true'));
};
