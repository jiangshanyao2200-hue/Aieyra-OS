'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {BrowserWindow}=require('electron');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {pointClick,openProgramIcon}=require('../program-navigation.cjs');

module.exports=async function({home,extensions,browser,folder,report,save}){
 const owner=BrowserWindow.fromWebContents(home)||BrowserWindow.getAllWindows().find(w=>w.contentView.children.some(c=>c.webContents===home));
 const until=(wc,label,fn,arg)=>waitFor(label,()=>evaluate(wc,fn,arg),16000);
 const phase=name=>{report.phase=name;save();};
 const start=performance.now();
 let available=false,hits=0,surface=home;
 const site=http.createServer((req,res)=>{
  if(req.url!=='/preview'){res.writeHead(404).end();return;}
  hits++;
  if(!available){req.socket.destroy();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end('<!doctype html><title>本机预览</title><h1>预览已恢复</h1>');
 });
 async function capture(wc,name){
  const image=await wc.capturePage(undefined,{stayAwake:true});assert(!image.isEmpty());
  const shot=name+'.png';fs.writeFileSync(path.join(folder,shot),image.toPNG());return shot;
 }
 async function record(step,wc,values){
  report.actions.push({step,elapsedMs:Math.round(performance.now()-start),...values,shot:await capture(wc,step)});save();
 }
 async function openBrowser(){
  await pointClick(home,'#browser-bubble');
  return waitFor('浏览器实际在前台',()=>browser.captureTarget()?.surface&&browser.captureTarget(),12000);
 }
 async function openCenter(){
  await pointClick(home,'#dock-center');await waitFor('中枢页面可用',()=>extensions.window('center')?.view.getVisible(),12000);
  await extensions.ready('center');surface=extensions.contents('center');return surface;
 }
 try{
  await new Promise((resolve,reject)=>{site.once('error',reject);site.listen(0,'127.0.0.1',resolve);});
  const url='http://127.0.0.1:'+site.address().port+'/preview';
  owner.show();owner.focus();owner.setMinimumSize(440,480);owner.setSize(1180,750);
  phase('浏览器地址栏打开本机页面');
  const target=await openBrowser(),shell=surface=target.surface;
  await openProgramIcon(target.icon,true);await pointClick(shell,'#address-toggle');
  await until(shell,'地址栏获得焦点',()=>document.activeElement?.id==='address');shell.insertText(url);
  await until(shell,'网址输入完整',u=>document.getElementById('address').value===u,url);
  shell.sendInputEvent({type:'keyDown',keyCode:'Return'});shell.sendInputEvent({type:'char',keyCode:'\r'});shell.sendInputEvent({type:'keyUp',keyCode:'Return'});
  const error=await until(shell,'用户能看到失败页面',()=>document.querySelector('#retry-page')?.checkVisibility()&&document.getElementById('page-placeholder').innerText);
  const group=browser.status().groups.find(g=>g.owner==='program/browser'&&g.faults===1);
  assert(group&&hits>0,'未观察到该本机标签页失败');
  assert(group.active_tab_id,'缺少可与重新加载核对的标签编号');
  await record('browser-failed',shell,{text:error,tab:group.active_tab_id,hits});
  phase('在中枢查看同一浏览器故障');
  const center=await openCenter();await openProgramIcon(center,true);await pointClick(center,'.center-pages [data-page="overview"]');
  await pointClick(center,'#overview-source summary');await pointClick(center,'#center-log-toggle');
  const active=await until(center,'真实浏览器故障列入当前异常',()=>{
   const row=[...document.querySelectorAll('#center-incident-items li')].find(n=>n.querySelector('strong')?.innerText==='浏览器');
   const since=row?.querySelector('time')?.dateTime,detail=row?.querySelector('p')?.innerText;
   return since&&detail?.includes('1 个异常标签')&&{since,detail};
  });
  await record('center-active',center,active);
  phase('回到同一标签页并点重新加载');
  const returned=await openBrowser();surface=returned.surface;
  assert.equal(browser.status().groups.find(g=>g.id===group.id)?.active_tab_id,group.active_tab_id);
  // Give the two UI timestamps distinct seconds even on a fast desktop.
  const wait=Math.max(0,Date.parse(active.since)+1200-Date.now());if(wait)await new Promise(r=>setTimeout(r,wait));
  available=true;await pointClick(surface,'#retry-page');
  const page=await waitFor('同网址显示真实正文',async()=>{
   const wc=browser.captureTarget()?.contents;
   return wc?.getURL()===url&&await evaluate(wc,()=>document.querySelector('h1')?.textContent==='预览已恢复')&&wc;
  },14000);
  assert.equal(browser.status().groups.find(g=>g.id===group.id)?.faults,0);
  await record('browser-restored',page,{title:await evaluate(page,()=>document.title),tab:group.active_tab_id,hits});
  phase('回中枢核对已恢复');
  await openCenter();
  const existing=await evaluate(center,()=>document.getElementById('center-incidents').checkVisibility());
  if(!existing){
   await openProgramIcon(center,true);await pointClick(center,'.center-pages [data-page="overview"]');
   if(!await evaluate(center,()=>document.getElementById('overview-source').open))await pointClick(center,'#overview-source summary');
   await pointClick(center,'#center-log-toggle');
  }
  await pointClick(center,'details.log-extra:has(#center-resolved-items) > summary');
  const closed=await until(center,'真实恢复一次且当前异常消失',()=>{
   const browserRows=[...document.querySelectorAll('#center-resolved-items li')].filter(n=>n.querySelector('strong')?.innerText.includes('浏览器'));
   const current=[...document.querySelectorAll('#center-incident-items strong')].some(n=>n.innerText==='浏览器');
   if(current||browserRows.length!==1)return null;
   const row=browserRows[0],time=row.querySelector('time');
   return {text:row.innerText,detail:row.querySelector('p')?.innerText,time:time?.innerText,resolvedAt:time?.dateTime};
  });
  assert(Date.parse(closed.resolvedAt)>=Date.parse(active.since));
  const state=await evaluate(center,async()=>await window.aieyraApp.invoke({action:'health'}));
  const recovered=state.situation.resolvedIncidents.filter(i=>i.id==='browser');
  assert.equal(recovered.length,1);assert.equal(recovered[0].since,active.since);assert.equal(recovered[0].resolvedAt,closed.resolvedAt);
  report.incident={since:active.since,resolvedAt:closed.resolvedAt,tab:group.active_tab_id};
  await record('center-restored',center,closed);
  const timeFormat=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
  const clockShowsBoth=[active.since,closed.resolvedAt].every(value=>closed.text.includes(timeFormat.format(new Date(value))));
  const showsDuration=/\d+(?:\.\d+)?\s*(?:毫秒|秒)/u.test(closed.text);
  if(!clockShowsBoth&&!showsDuration)report.failures.push('恢复区不能从显示时间或时长分辨这次短暂故障');
  if(closed.detail===active.detail)report.failures.push('恢复说明与当前异常原文完全相同，未说明这是当时的状态');
  assert.deepEqual(report.failures,[]);
 }catch(error){
  report.failureContext={hits,faults:browser.status().faults,shot:await capture(surface,'stopped').catch(()=>null)};
  throw error;
 }finally{
  site.closeAllConnections();if(site.listening)await new Promise(resolve=>site.close(resolve));
 }
};
