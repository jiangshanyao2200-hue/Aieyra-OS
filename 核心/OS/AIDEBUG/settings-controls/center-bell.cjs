'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomBytes}=require('node:crypto');
const {BrowserWindow}=require('electron');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {pointClick,openApp,openProgramIcon}=require('../program-navigation.cjs');

async function geometry(wc,selector){
 return evaluate(wc,async s=>{
  const node=document.querySelector(s),range=document.createRange(),frames=[],start=performance.now();
  range.selectNodeContents(node);
  do{
   await new Promise(requestAnimationFrame);
   const lines=[...range.getClientRects()].filter(r=>r.width&&r.height);
   frames.push({ms:Math.round(performance.now()-start),x:Math.round(range.getBoundingClientRect().x),lines:lines.length,
    inside:lines.length>0&&lines.every(r=>r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1),
    hit:lines.length>0&&lines.every(r=>node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))});
  }while(performance.now()-start<360);
  return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1,...frames.at(-1),frames};
 },selector);
}

module.exports=async function({home,extensions,core,folder,report,save}){
 const start=performance.now(),id=randomBytes(16).toString('hex');
 const headline='画布预览当时未能打开',tail='已保留原图与草稿。',original=headline+'\n\n隔离复验 '+id.slice(0,8)+'：'+tail;
 const bell='[data-notice-id="'+id+'"]',row='#error-record-list [data-id="'+id+'"]';
 const owner=BrowserWindow.fromWebContents(home)||BrowserWindow.getAllWindows().find(w=>w.contentView.children.some(c=>c.webContents===home));
 const until=(wc,label,fn,arg)=>waitFor(label,()=>evaluate(wc,fn,arg),18000);
 const phase=name=>{report.phase=name;save();};
 const record=(step,data)=>{report.actions.push({step,elapsedMs:Math.round(performance.now()-start),...data});save();};
 async function capture(wc,name){
  const shot=await wc.capturePage(undefined,{stayAwake:true});assert(!shot.isEmpty(),name);
  const file=name+'.png';fs.writeFileSync(path.join(folder,file),shot.toPNG());return file;
 }
 async function resize(width){
  owner.setMinimumSize(440,480);owner.setSize(width,750);
  await until(home,'窗口到位',wide=>(innerWidth>700)===wide,width>700);
 }
 function escape(wc){wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});}
 let surface=home;
 try{
  owner.show();owner.focus();await resize(1180);
  const snapshot=await core('workspace.snapshot',{include_activity:false});
  assert.equal(snapshot.ready,false,'此场景需要无模型的隔离配置');
  assert(!snapshot.roles?.some(r=>r.state==='failed'||r.error),'初始配置中已有独立执行故障');
  phase('写入隔离的系统记录');
  const saved=await core('workspace.notice',{id,text:original,error:true});
  assert.equal(saved?.document?.id,id,saved?.error);report.noticeId=id;
  await until(home,'铃铛呈现这条记录',s=>document.querySelector(s)&&document.getElementById('system-bubble')?.checkVisibility(),bell);
  await pointClick(home,'#system-bubble');
  for(const width of [1180,460]){
   phase('首页铃铛 '+width);await resize(width);
   await until(home,'铃铛原文',({bell,tail})=>document.querySelector(bell+' .system-content')?.innerText.includes(tail),{bell,tail});
   const text=await evaluate(home,s=>document.querySelector(s).innerText,bell+' .system-content');
   const bounds=await geometry(home,bell+' .system-content');
   record('bell',{windowDip:width,text,...bounds,shot:await capture(home,'bell-'+width)});
   assert.equal(text.replace(/\s+/g,' '),original.replace(/\s+/g,' '));
   if(!bounds.inside||!bounds.hit||bounds.overflow)report.failures.push('铃铛 '+width+' 原文超出可见区域');
  }
  escape(home);
  await until(home,'收起回到铃铛',()=>document.getElementById('system-popover').hidden&&document.activeElement?.id==='system-bubble');
  record('bell-return',{focus:'system-bubble'});await resize(1180);
  phase('从 OS 打开中枢');
  await openApp(home,'center');await extensions.ready('center');const page=surface=extensions.contents('center');
  await until(page,'中枢可操作',()=>document.querySelector('.program-icon-button')?.checkVisibility());
  await openProgramIcon(page,true);await pointClick(page,'.center-pages [data-page="overview"]');
  for(const width of [1180,460]){
   phase('中枢历史 '+width);await resize(width);
   await until(page,'视图标题与宽度',({headline,wide})=>(innerWidth>700)===wide&&document.getElementById('alarm-headline')?.innerText===headline,{headline,wide:width>700});
   const overview=await evaluate(page,()=>({heading:document.getElementById('center-alarm-title').innerText,count:document.getElementById('center-error-count').innerText,
    tone:document.getElementById('center-error-count').dataset.tone,situation:document.querySelector('.center-situation').dataset.tone,message:document.getElementById('center-situation-message').innerText}));
   record('overview',{windowDip:width,...overview,shot:await capture(page,'overview-'+width)});
   if(overview.situation==='attention'&&overview.message.includes('模型'))report.failures.push('中枢概览把未配置模型当作当前故障');
   await pointClick(page,'#open-error-records');
   await until(page,'原文展开且保留编号',s=>document.querySelector(s)?.open&&document.activeElement===document.querySelector(s+' summary'),row);
   const sections=await evaluate(page,s=>({text:document.querySelector(s+' pre').innerText,unread:document.querySelector(s).dataset.read==='false',
    active:document.getElementById('center-incident-items').innerText,activeNames:[...document.querySelectorAll('#center-incident-items strong')].map(n=>n.innerText),
    history:document.getElementById('error-record-title').innerText,
    recovery:document.getElementById('center-resolved-items')?.closest('details')?.querySelector('summary')?.textContent}),row);
   const bounds=await geometry(page,row+' pre');
   record('center-history',{windowDip:width,...sections,...bounds,shot:await capture(page,'center-history-'+width)});
   if(sections.activeNames.includes('Core'))report.failures.push('未配置模型时 Core 被列为当前故障');
   if(!overview.heading.includes('历史')||overview.tone==='attention')report.failures.push('中枢 '+width+' 未区分当前与历史告警');
   assert.equal(sections.text,original);assert(sections.unread);assert(!sections.active.includes(headline));
   assert.match(sections.history,/历史/);assert.match(sections.recovery||'',/恢复/);
   if(!bounds.inside||!bounds.hit||bounds.overflow)report.failures.push('中枢 '+width+' 原文超出可见区域');
   await pointClick(page,'#error-refresh');
   await until(page,'刷新结束且原文仍然展开',s=>!document.getElementById('error-refresh').disabled&&document.querySelector(s)?.open,row);
   escape(page);await until(page,'返回打开原文的位置',()=>document.getElementById('center-overview').checkVisibility()&&document.activeElement?.id==='open-error-records');
   record('center-return',{width,focus:'open-error-records'});
   phase('神经页读取执行服务 '+width);
   await pointClick(page,'.center-pages [data-page="neural"]');
   await pointClick(page,'#center-neurons button[data-neuron="core"]');
   const neural=await until(page,'点中的执行服务节点',()=>{
    if(!document.getElementById('center-selection').checkVisibility()||document.getElementById('center-active-name').innerText!=='执行服务')return null;
    const state=document.getElementById('center-active-state');
    return {tone:state.dataset.tone,label:state.innerText,detail:document.getElementById('center-active-detail').innerText};
   });
   record('neural-core',{windowDip:width,...neural,shot:await capture(page,'neural-'+width)});
   if(neural.tone!=='idle'||!neural.detail.includes('未配置模型'))report.failures.push('神经节点未区分模型待配置和执行故障');
   escape(page);await until(page,'收起后仍在执行服务节点',()=>document.getElementById('field-details').hidden&&document.activeElement?.dataset.neuron==='core');
   await pointClick(page,'.center-pages [data-page="overview"]');
  }
  phase('铃铛标为已读后重新打开同一原文');await resize(1180);surface=home;
  await pointClick(home,'#dock-home');await until(home,'首页在前台',()=>document.body.dataset.view==='home');
  await pointClick(home,'#system-bubble');
  await until(home,'标记已读可用',s=>document.querySelector(s+' .system-content')?.checkVisibility()&&[...document.querySelectorAll(s+' button')].some(b=>b.textContent==='标为已读'&&!b.disabled),bell);
  await evaluate(home,()=>{document.addEventListener('click',e=>{window.__bellClick={tag:e.target.tagName,label:e.target.closest('button')?.innerText,point:[e.clientX,e.clientY]};},{capture:true,once:true});});
  await pointClick(home,bell+' .system-actions button','标为已读');
  await until(home,'铃铛条目已读',s=>document.querySelector(s+' .system-read-status')?.textContent==='已读',bell);
  await openApp(home,'center');await extensions.ready('center');surface=page;
  await openProgramIcon(page,true);await pointClick(page,'.center-pages [data-page="overview"]');
  if(!await evaluate(page,()=>document.getElementById('overview-source').open))await pointClick(page,'#overview-source summary');
  await pointClick(page,'#center-log-toggle');
  await until(page,'已读原文仍可找回',s=>document.querySelector(s)?.dataset.read==='true',row);
  if(!await evaluate(page,s=>document.querySelector(s).open,row))await pointClick(page,row+' summary');
  const readback=await evaluate(page,s=>document.querySelector(s+' pre').innerText,row);
  assert.equal(readback,original);record('history-after-reading',{text:readback,shot:await capture(page,'history-after-reading')});
  assert.deepEqual(report.failures,[]);
 }catch(error){
  const records=await core('workspace.system_error_records',{limit:6}).catch(()=>null);
  report.failureContext={records:records?.items?.map(({id,read,text})=>({id,read,text})),home:await evaluate(home,s=>({
   click:window.__bellClick,view:document.body.dataset.view,focus:document.activeElement?.outerHTML.slice(0,180),
   bell:document.getElementById('system-bubble').title,visible:document.getElementById('system-popover').checkVisibility(),
   actions:[...document.querySelectorAll(s+' button')].map(n=>({name:n.textContent,disabled:n.disabled,visible:n.checkVisibility()}))
  }),bell),shot:await capture(surface,'stopped').catch(()=>null)};
  throw error;
 }
};
