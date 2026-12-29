'use strict';
// Real embedded navigation, views and input. Only the test pages and the
// decision to call a tool are local fixtures.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {BrowserWindow,app,nativeImage}=require('electron');
const {waitFor,evaluate}=require('../desktop-wire.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function site(n){
 const title=['海岸观测站','航线时刻表','山地气象记录','城市步道图'][n%4];
 const color=['#026a78','#4b4c89','#93522c','#306258'][n%4];
 return '<!doctype html><meta charset="utf-8"><title>'+title+' · '+(n+1)+'</title><style>*{box-sizing:border-box}body{margin:0;font:15px system-ui;color:#14273d;background:#f4f6fa}header{padding:24px;color:white;background:'+color+'}h1{margin:7px 0;font-size:24px}small{letter-spacing:2px;font-weight:600}main{padding:20px}button,input{font:inherit;border:1px solid #c8d0de;border-radius:6px;padding:9px 14px}button{background:'+color+';border:0;color:white}input{width:45%}li{list-style:none;padding:15px 0;border-bottom:1px solid #ced6de}b{float:right;color:'+color+'}</style><header><small>FIELD NOTES &nbsp; / &nbsp; '+String(n+1).padStart(2,'0')+'</small><h1>'+title+'</h1></header><main><input aria-label="站点"><button onclick="this.innerText=123">查询</button>'+Array.from({length:18},(_,i)=>'<li><b>'+(20+i+n)+' °C</b>'+['松湾','青屿','新桥','西岭'][i%4]+' &nbsp; '+String(i+5).padStart(2,'0')+':00</li>').join('')+'</main>';
}
module.exports=async function({home,browser,folder,report,save,config}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const server=http.createServer((req,res)=>res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(site(Number(req.url.slice(1))||0)));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/',owner=BrowserWindow.fromWebContents(home);
 const task='isolated-multiview',session='program/browser';
 const run=async args=>{const value=await browser.execute(session,args,undefined,true,task);assert.equal(value.ok,true,value.error);return value;};
 const page=n=>run({action:'open',url:base+n,disposition:'new_tab'});
 const log=(control,result)=>{report.actions.push({control,result});save();};
 const collect=(node,all=[])=>{if(node.webContents?.getURL().startsWith(base))all.push(node);for(const c of node.children||[])collect(c,all);return all;};
 function collectContainer(node,shell){
  if(node.children?.some(child=>child.webContents===shell))return node;
  for(const c of node.children||[]){const found=collectContainer(c,shell);if(found)return found;}
 }
 const visible=()=>collect(owner.contentView).filter(v=>v.getVisible());
 const capture=async name=>{
  await delay(260);
  const shell=browser.captureTarget().surface;
  const image=await shell.capturePage(undefined,{stayAwake:true});
  fs.writeFileSync(path.join(folder,name+'-shell.png'),image.toPNG());
  // Window.capturePage excludes sibling WebContentsViews. Stitch native
  // pixel buffers at their measured coordinates in the isolated test only.
  const {width,height}=image.getSize(),pixels=image.toBitmap();
  const shellBounds=browser.captureTarget().groupBounds||shell.getOwnerBrowserWindow()?.getContentBounds();
  const group=collectContainer(owner.contentView,shell);
  const scale=width/(group?.getBounds()||shellBounds).width;
  for(const child of group.children){
   if(!child.webContents||child.webContents===shell||!child.getVisible())continue;
   const rect=child.getBounds(),view=await child.webContents.capturePage(undefined,{stayAwake:true});
   if(view.isEmpty())continue;
   const bytes=view.toBitmap(),size=view.getSize(),left=Math.round(rect.x*scale),top=Math.round(rect.y*scale);
   const count=Math.min(size.width,width-left);
   for(let i=0;i<size.height&&top+i<height;i++){
    const dst=4*((top+i)*width+left),src=4*i*size.width;
    for(let j=0;j<count*4;j+=4)if(bytes[src+j+3])bytes.copy(pixels,dst+j,src+j,src+j+4);
   }
  }
  fs.writeFileSync(path.join(folder,name+'.png'),nativeImage.createFromBitmap(pixels,{width,height}).toPNG());
 };
 try{
  const storage=require('../../Client/Desktop/src/paths.cjs').privatePath(config,'browser');
  fs.mkdirSync(storage,{recursive:true});
  fs.writeFileSync(path.join(storage,'preferences.json'),JSON.stringify({version:1,homepage:base+'99',search_engine:'auto',new_tab:'homepage'}),{flag:'wx'});
  await evaluate(home,()=>document.getElementById('browser-bubble').click());
  await waitFor('browser group',()=>browser.status().groups.find(g=>g.owner===session),12000);
  await waitFor('local homepage',()=>browser.captureTarget()?.contents?.getURL()===base+'99',8000);
  const ids=[],times=[];
  for(let i=0;i<4;i++){
   const start=performance.now(),r=await page(i);
   times.push(Math.round(performance.now()-start));ids.push(r.tab_id);
   await waitFor('Navi page '+i,()=>browser.captureTarget()?.contents?.getURL()===base+i,6000);
   if(i===1)await capture('two');
  }
  const all=await run({action:'tabs'});
  const target=browser.captureTarget(),shell=target.surface;
  await capture('four');
  const boxes=visible().map(v=>v.getBounds());
  log('four open tabs',{tabs:all.tabs.length,live:boxes.length,boxes,times,registered:collect(owner.contentView).length});
  assert.equal(all.tabs.length,4);
  assert.equal(boxes.length,4,'Every visible pane must be an original page, not the last tab alone');
  const ui=(fn,arg)=>evaluate(shell,fn,arg);
  const screen=()=>browser.status().groups.find(g=>g.owner===session);
  const pageByIndex=n=>collect(owner.contentView).find(v=>v.webContents.getURL()===base+n)?.webContents;
  const chip=await ui(()=>{
   const el=document.querySelector('.overview-chip'),rect=el.getBoundingClientRect();
   return !!document.elementFromPoint(rect.x+10,rect.y+6)?.closest('.overview-chip');
  });
  assert.equal(chip,true);
  const find=await run({action:'find',name:'查询',role:'button',tab_id:ids[1]});
  assert.equal(find.elements.length,1);
  const click=await run({action:'click',tab_id:ids[1],revision:find.revision,element_id:find.elements[0].id,result:'compact'});
  await waitFor('click on intended document',()=>evaluate(pageByIndex(1),()=>document.querySelector('button').innerText==='123'));
  for(const n of [0,2,3])assert.equal(await evaluate(pageByIndex(n),()=>document.querySelector('button').innerText),'查询');
  assert.equal(screen().active_tab_id,ids[1]);
  await waitFor('step label',()=>ui(()=>document.querySelector('.overview-head[aria-current=true] small')?.textContent.includes('点击')));
  await capture('click');
  const totals=await run({action:'snapshot',tab_id:ids[1]});
  log('targeted tool and compact response',{findBytes:Buffer.byteLength(JSON.stringify(find)),clickBytes:Buffer.byteLength(JSON.stringify(click)),snapshotBytes:Buffer.byteLength(JSON.stringify(totals)),...screen().overview});
  const toggle=()=>ui(()=>document.querySelector('.overview-focus').click());
  await toggle();await waitFor('focus',()=>visible().length===1);
  assert.equal(screen().control,'agent');
  await toggle();await waitFor('automatic layout',()=>visible().length===4);
  const baseline=collect(owner.contentView).map(v=>v.webContents.id);
  for(let i=4;i<14;i++){
   const extra=await page(i);ids.push(extra.tab_id);
   assert.ok(visible().length<=(i>=11?2:4));
  }
  await waitFor('14 visible tab buttons',()=>ui(()=>document.querySelectorAll('.overview-chip').length===14));
  assert.equal(visible().length,2);assert.equal(collect(owner.contentView).length,14);
  assert.deepEqual(collect(owner.contentView).map(v=>v.webContents.id).filter(id=>baseline.includes(id)).sort(),baseline.sort());
  const started=performance.now();
  for(let k=0;k<8;k++)await run({action:'find',role:'button',tab_id:ids[k],name:k===1?'123':'查询'});
  const ms=Math.round(performance.now()-started);
  assert.equal(visible().length,2);
  assert.equal(await evaluate(pageByIndex(1),()=>document.querySelector('button').innerText),'123');
  await capture('many');
  const pids=new Set(collect(owner.contentView).map(v=>v.webContents.getOSProcessId()));
  const workingSet=app.getAppMetrics().filter(m=>pids.has(m.pid)).reduce((v,m)=>v+m.memory.workingSetSize,0);
  log('14 pages and eight directed reads',{ms,renderer_mib:Math.round(workingSet/1024),...screen().overview});
  const burst=performance.now();
  const reads=await Promise.all(ids.slice(0,8).map(tab_id=>run({action:'find',tab_id,role:'button'})));
  assert.deepEqual(reads.map(r=>r.tab_id),ids.slice(0,8));
  log('eight concurrent calls',{ms:Math.round(performance.now()-burst),targets:reads.length});
  // Simulate scarcity only inside the isolated host. Keep the real page
  // renderers, the existing account boundary and the normal admission path.
  const os=require('node:os'),original=os.freemem;
  try{
   os.freemem=()=>150*1024*1024;
   await run({action:'find',tab_id:ids[0],role:'button'});
   assert.equal(visible().length,1);
   const refused=await browser.execute(session,{action:'open',url:base+'19',disposition:'new_tab'},undefined,true,task);
   assert.equal(refused.ok,false);assert.match(refused.error,/内存|memory/i);
   assert.equal(collect(owner.contentView).length,14);
   log('simulated low memory keeps existing pages',{refused:!refused.ok,...screen().overview});
  }finally{os.freemem=original;}
  await run({action:'find',tab_id:ids[0],role:'button'});
  assert.equal(visible().length,2);
  await ui(id=>Array.from(document.querySelectorAll('.overview-chip')).find(el=>el.dataset.tabId===id).click(),ids[1]);
  await waitFor('handover on previous tab',()=>screen().control==='human'&&screen().active_tab_id===ids[1]&&visible().length===1);
  assert.equal(await evaluate(pageByIndex(1),()=>document.querySelector('button').innerText),'123');
  const blocked=await browser.execute(session,{action:'find',tab_id:ids[0],name:'查询'},undefined,true,task);
  assert.equal(blocked.ok,false);
  assert.equal(screen().active_tab_id,ids[1]);
  log('human controls one original tab',{tabs:screen().count,live:visible().length,blocked:!blocked.ok});
 }finally{server.closeAllConnections();server.close();}
};
