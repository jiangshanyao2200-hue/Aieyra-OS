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
  for(const [query,y,reason] of [['',1600,'complete'],['',690,'complete'],['?delay',0,'complete'],['?late-values',0,'complete'],['?unknown',0,'unknown_total'],['?no-id',0,'no_stable_row_id']]){
   await wc.loadURL(origin+'/ledger'+query);
   if(query==='?late-values')await evaluate(wc,()=>{
    // New IDs are visible before a second task repaints numeric cells.
    const grid=document.querySelector('[role=grid]');
    grid.addEventListener('scroll',()=>{
     if(!grid.scrollTop)return;
     const amount=grid.querySelector('[role=row]').lastElementChild;
     const value=amount.textContent;
     amount.textContent=String(Number(value)-20);
     setTimeout(()=>{amount.textContent=value;},70);
    });
   });
   if(query==='?delay')await evaluate(wc,()=>{
    // During restoration the row IDs arrive before the values.
    const grid=document.querySelector('[role=grid]');
    grid.addEventListener('scroll',()=>{
     if(grid.scrollTop!==0)return;
     const amount=grid.querySelector('[role=row]').lastElementChild;
     amount.textContent='loading';
     setTimeout(()=>{amount.textContent='1';},80);
    });
   });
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
   assert.equal(r.restored,true);
   assert.equal(await at(),true,'restore must include the recycled row values '+JSON.stringify({query,y,trace}));
   if(reason==='complete'){
    const again=await collect(code,adapter,()=>{});
    assert.equal(again.coverage,'complete');
    assert.equal(again.restored,true);
    assert.deepEqual(again.tools,r.tools);
    assert.equal(await at(),true);
   }else assert(r.tools.every(tool=>!tool.results.length));
   samples.push([query,y,r.reason,r.rows_read]);
  }
  const columns=['金额'],tableCode={...code,columns,tools:code.tools.slice(0,1)};
  const tableAdapter=step=>run('('+tableStep.toString()+')('+JSON.stringify({...step,origin,revision:'r',table:'账目',columns})+')');
  async function ledger({head=0,keys=[1,2],total=2,cells='<td>客户</td><td>月份</td>',amount='',header=''}={}){
   await evaluate(wc,html=>{document.body.innerHTML=html;},
    '<table aria-label="账目" aria-rowcount="'+total+'">'+
    '<thead><tr'+(head?' aria-rowindex="'+head+'"':'')+'><th '+header+'>客户</th><th>月份</th><th id="amount">金额</th><th id="count">笔数</th></tr></thead>'+
    '<tbody>'+keys.map((k,i)=>'<tr aria-rowindex="'+k+'">'+cells+'<td '+amount+'>'+(i?2300:1200)+'</td><td>'+(i?8:7)+'</td></tr>').join('')+'</tbody></table>');
   await read({role:'table',name:'账目'});
   return collect(tableCode,tableAdapter,()=>{});
  }
  for(const setup of [{},{head:1,keys:[2,3],total:3},{amount:'aria-colindex="3"'},{amount:'headers="amount"'}]){
   const r=await ledger(setup);
   assert.equal(r.coverage,'complete');assert.equal(r.total_reported,2);
   assert.equal(r.tools[0].results[0].total,'3500');
  }
  const missing=await ledger({head:1,keys:[2,4],total:4});
  assert.deepEqual(missing.missing_ranges,[[2,2]]);assert.deepEqual(missing.tools[0].results,[]);
  for(const setup of [{cells:'<td colspan="2">合计</td>'},{cells:'<td>错列</td>'},
   {cells:'<td rowspan="2">客户</td><td>月份</td>'},{header:'aria-colspan="2"'},
   {amount:'aria-colindex="4"'},{amount:'aria-rowspan="0"'},{amount:'headers="count"'},
   {amount:'headers="unknown"'},{amount:'headers="amount count"'},{amount:'aria-labelledby="count"'},
   {header:'id="amount"',amount:'headers="amount"'}])
   await assert.rejects(ledger(setup),/ambiguous_column_layout/);
  for(const keys of [[1,1,2],[2,1],['1.0',2]])await assert.rejects(ledger({keys}),/ambiguous_row_index/);
  await assert.rejects(ledger({head:2}),/ambiguous_header_index/);
  await assert.rejects(ledger({total:''}),/invalid_or_changed_total/);
  await ledger();
  await tableAdapter({op:'read',start:true});
  await evaluate(wc,()=>{document.querySelector('td:nth-child(3)').textContent='0';});
  assert.equal((await tableAdapter({op:'restore'})).error,'restore_unconfirmed');
  assert.equal((await tableAdapter({op:'read'})).error,'stale_document');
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
  const missingButton=await read({...target,name:'查看记录 1000'});assert.equal(missingButton.total,0);
  const shadow=await read({...target,name:'内层按钮'});assert.equal(shadow.total,1);
  const full=await read({text_limit:16000});assert(full.text.length>1000);
  console.log(JSON.stringify({samples,cold,hot:{count:series.length,median:pct('ms',.5),p95:pct('ms',.95),roundtrip95:pct('roundtrip',.95)},changed}));
 }finally{win.destroy();server.closeAllConnections();server.close();}
}).then(()=>app.exit(0),e=>{console.error(e);app.exit(1);});
