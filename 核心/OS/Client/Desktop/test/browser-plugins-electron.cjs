'use strict';
// Local Electron renderer. Exercise the same fixed isolated-world functions
// that Navi uses, with no dependency on a remote model or an existing profile.
const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const assert=require('node:assert/strict');
const {fixture,program}=require('../../../AIDEBUG/settings-controls/navi-page.cjs');
const {observe}=require('../../../Program/official/browser/service/browser-semantics.cjs');
const {tableStep}=require('../../../Program/official/browser/service/browser-table.cjs');
const {collect}=require('../../../Program/official/browser/service/browser-plugins.cjs');
const {evaluate,waitFor}=require('../../../AIDEBUG/desktop-wire.cjs');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'navi-grid-')));
app.whenReady().then(async()=>{
 const server=http.createServer((req,res)=>res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(fixture));
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const origin='http://127.0.0.1:'+server.address().port,code=JSON.parse(program(origin));
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},({url},done)=>done({cancel:new URL(url).origin!==origin}));
 const win=new BrowserWindow({show:false,width:900,height:760,webPreferences:{sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}});
 const wc=win.webContents;
 const run=script=>wc.executeJavaScriptInIsolatedWorld(104,[{code:script}]);
 const read=opts=>run('('+observe.toString()+')('+JSON.stringify({revision:'r',offset:0,limit:10,text_offset:0,text_limit:0,...opts})+')');
 const adapter=step=>run('('+tableStep.toString()+')('+JSON.stringify({...step,origin,revision:'r',table:code.table,columns:code.columns})+')');
 try{
  const samples=[];
  for(const [query,y,reason] of [['',1600,'complete'],['',690,'complete'],['?unknown',0,'unknown_total'],['?no-id',0,'no_stable_row_id']]){
   await wc.loadURL(origin+'/ledger'+query);
   await evaluate(wc,y=>{document.querySelector('[role=grid]').scrollTop=y;},y);
   const at=()=>evaluate(wc,y=>{
    const grid=document.querySelector('[role=grid]');
    return grid.scrollTop===y&&Number(grid.querySelector('[role=row]').lastElementChild.innerText)===Math.floor(y/20)+1;
   },y);
   await waitFor('initial range',at,2500);
   assert.equal((await read({role:'grid',name:'账目'})).total,1);
   const trace=[];
   const r=await collect(code,async step=>{const data=await adapter(step);trace.push([step.op,step.first,data?.range,data?.changed,await evaluate(wc,()=>document.querySelector('[role=grid]').scrollTop)]);return data;},()=>{});
   if(r.reason!==reason)console.error(y,trace);
   assert.equal(r.reason,reason);assert.equal(r.coverage,reason==='complete'?'complete':'partial');
   if(reason==='complete'){assert.equal(r.rows_read,100);assert.equal(r.tools[0].results[0].total,'5050');}
   await waitFor('restored scroll offset and DOM',at,2500);
   samples.push([query,y,r.reason,r.rows_read]);
  }
  await evaluate(wc,()=>{
   const list=document.createElement('main');
   for(let i=1;i<=1000;i++){
    const row=document.createElement('div'),btn=document.createElement('button');
    btn.textContent='查看记录 '+i;row.append('编号 '+i+' · 本地合成的列表项 ',btn);list.append(row);
   }
   const host=document.createElement('div');
   host.attachShadow({mode:'open'}).innerHTML='<button aria-label="内层按钮">打开</button>';
   document.body.replaceChildren(list,host);
  });
  const target={role:'button',name:'查看记录 1000',exact:true};
  const timed=async()=>{
   const start=performance.now(),r=await run('(()=>{const t=performance.now(),result=('+observe.toString()+')('+JSON.stringify({...target,revision:'r',offset:0,limit:5,text_offset:0,text_limit:0})+');return {result,ms:performance.now()-t,heap:performance.memory?.usedJSHeapSize};})()');
   assert.equal(r.result.elements[0].name,target.name);assert.equal(r.result.total,1);
   assert.equal(r.result.text_omitted,true);assert.equal(r.result.text,'');
   const bytes=Buffer.byteLength(JSON.stringify(r.result));assert(bytes<2048);
   return {bytes,ms:r.ms,roundtrip:performance.now()-start,heap:r.heap};
  };
  const cold=await timed(),series=[];
  for(let i=0;i<30;i++)series.push(await timed());
  const pct=(k,n)=>Number(series.map(x=>x[k]).sort((a,b)=>a-b)[Math.ceil(n*series.length)-1].toFixed(2));
  await evaluate(wc,()=>{document.querySelector('main').lastChild.lastChild.textContent='已更新';});
  assert.equal(await run("(()=>{try{globalThis.__aieyraValidate(0,'r');return false;}catch(e){return e.message.includes('stale_snapshot');}})()"),true);
  target.name='已更新';const changed=await timed();
  const missing=await read({...target,name:'查看记录 1000'});assert.equal(missing.total,0);
  const shadow=await read({...target,name:'内层按钮'});assert.equal(shadow.total,1);
  const full=await read({text_limit:16000});assert(full.text.length>1000);
  console.log(JSON.stringify({samples,cold,hot:{count:series.length,median:pct('ms',.5),p95:pct('ms',.95),roundtrip95:pct('roundtrip',.95)},changed}));
 }finally{win.destroy();server.closeAllConnections();server.close();}
}).then(()=>app.exit(0),e=>{console.error(e);app.exit(1);});
