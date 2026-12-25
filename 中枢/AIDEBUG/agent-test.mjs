// AI-CHAIN: hub.engine -> hub.agent-bridge | 在同一隔离桌面串行核对真实工具、画面和原会话答复
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import {inflateSync} from 'node:zlib';
import storage from '../../核心/OS/Contracts/storage/paths.cjs';
import {randomUUID,createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {openProgramDriver} from '../Agent/program-driver.mjs';
import {programAgentInventory} from './program-agent-inventory.mjs';
import {prepareOffice} from './agent-office.mjs';
import {readSystemErrorPage} from './system-error-records.mjs';
import {sourceIdentity,sameSources} from './project-sources.mjs';
import {diskBuild} from './launch-status.mjs';
import {dataDir} from './desktop-status.mjs';
import {publishAgentSummary} from './agent-evidence.mjs';
import {seedAgentCanvas} from './agent-canvas-fixture.mjs';
import {reference,authorized,boardVisible,reviewProgramProof} from './agent-proof.mjs';
import {writeObservation,observationTask,resultCount,observedResult} from './agent-observation.mjs';

const fixtureText='AIDEBUG\n';
const fixtureSHA=createHash('sha256').update(fixtureText).digest('hex');
const projectProbe=['project_map',{action:'find',query:'aidebug-probe.txt'},
 r=>r?.files?.['aidebug-probe.txt']?.sha256===fixtureSHA];
const probes={
 center:['center_map_query',{action:'find',query:'hub.agent-bridge'},r=>r?.data?.result?.some(n=>n.id==='hub.agent-bridge')],
 link:['link_query',{action:'roster'},r=>Number.isInteger(r?.total)&&Array.isArray(r.stations)],
 center_lab:['center_diff_evidence',{current_run:'latest'},r=>r?.data?.tool_ok===true],
 workstation:['work_computer',{action:'projects'},r=>r?.ok===true&&Array.isArray(r.cached)],
 workspace:projectProbe,
 executor:projectProbe,
 browser:['browser',{action:'tabs'},r=>Array.isArray(r?.tabs)||Array.isArray(r?.data?.tabs)],
 operations:['operations_canvas',{action:'read'},r=>Array.isArray(r?.data?.board?.projects)],
 settings:['work_computer',{action:'projects'},r=>r?.ok===true&&Array.isArray(r.cached)],
 core:['glob_files',{pattern:'*'},r=>r?.ok===true&&Number.isInteger(r.total)]
};

const choices={
 link:{roster:['link_query',{action:'roster'},probes.link[2]],
       pulse:['link_query',{action:'pulse'},r=>Number.isInteger(r?.stations)&&Number.isInteger(r.pending)]},
 center:{bridge:probes.center,provider:['center_map_query',{action:'find',query:'core.provider'},
       r=>r?.data?.result?.some(n=>n.id==='core.provider')]}
};
export function peerTool(id,choice){
 if(!Object.hasOwn(choices,id)||!Object.hasOwn(choices[id],choice))throw Error('观察席选择不在本轮范围内');
 return choices[id][choice];
}
export function acceptsTool(id,result,choice){
 const recipe=choice?peerTool(id,choice):probes[id];
 const data=result?.data;
 return !!recipe&&result?.name===recipe[0]&&data!=null&&[data,data.data].every(v=>v==null||
  v.ok!==false&&v.tool_ok!==false&&!v.error&&!v.stale&&
  !['failed','rejected','cancelled','interrupted','timeout','expired'].includes(v.state))&&recipe[2](data)===true;
}

// Electron can return a valid, entirely transparent PNG before the first paint.
// Compare the scanlines to a solid image in the PNG's own filter format.
// The first pixel of row zero is unfiltered for all five predictors.
export function frameHasContent(png){
 const invalid=()=>{throw Error('画面不完整');};
 if(!Buffer.isBuffer(png)||png.length<45||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
    png.toString('ascii',12,16)!=='IHDR'||png.readUInt32BE(8)!==13||png[24]!==8||png[28]!==0)invalid();
 const w=png.readUInt32BE(16),h=png.readUInt32BE(20),bpp=({2:3,6:4})[png[25]];
 if(!w||!h||!bpp||w*h>16777216)invalid();
 const stride=w*bpp,blocks=[];
 let end=false;
 for(let i=33;i+12<=png.length;){
  const n=png.readUInt32BE(i),tag=png.toString('ascii',i+4,i+8);
  if(i+n+12>png.length)invalid();
  if(tag==='IDAT')blocks.push(png.subarray(i+8,i+8+n));
  if(tag==='IEND'){end=true;break;}
  i+=n+12;
 }
 if(!end||!blocks.length)invalid();
 const size=h*(stride+1);
 const raw=inflateSync(Buffer.concat(blocks),{maxOutputLength:size});
 if(raw.length!==size)invalid();
 const pixel=raw.subarray(1,bpp+1),half=pixel.map(n=>Math.ceil(n/2));
 const solid=Buffer.alloc(stride,pixel),zero=Buffer.alloc(stride);
 const sub=Buffer.alloc(stride),average=Buffer.alloc(stride,half),left=Buffer.alloc(stride);
 pixel.copy(sub);pixel.copy(average);half.copy(left);
 const first=[solid,sub,solid,average,sub],rest=[solid,sub,zero,left,zero];
 let varied=false;
 for(let i=0;i<size;i+=stride+1){
  const expected=(i?rest:first)[raw[i]];
  if(!expected)invalid();
  if(!varied&&!raw.subarray(i+1,i+1+stride).equals(expected))varied=true;
 }
 return varied;
}

// Serve the fixture before the first browser view mounts. Never reuse the
// ordinary browser profile or depend on an Internet start page.
const tabTitle='Navi · 本地标签页';
const assignedTitle='Navi · 工作标签页';
export function assignedTabMatches(tabs,target,url){
 return !!target&&tabs?.length===1&&tabs[0]?.tab_id===target&&tabs[0].url===url&&
  tabs[0].title===assignedTitle&&tabs[0].active===true&&tabs[0].loading===false&&!tabs[0].error;
}
async function localTab({profileDir,scratch}){
 if(path.dirname(profileDir)!==scratch||!/^aieyra-agent-sandbox-/.test(path.basename(scratch))||
    !/^aieyra-foreground-\d+$/.test(path.basename(profileDir))||fs.lstatSync(profileDir).isSymbolicLink()||
    !fs.lstatSync(path.join(profileDir,'.agent-bound')).isFile())throw Error('需要隔离浏览器');
 const root=storage.root(profileDir,'browser'),relative=path.relative(profileDir,root);
 if(!relative||relative.startsWith('..')||path.isAbsolute(relative))throw Error('浏览器目录无效');
 let dir=profileDir;
 for(const part of relative.split(path.sep)){
  dir=path.join(dir,part);
  if(!fs.existsSync(dir))fs.mkdirSync(dir);
  if(!fs.lstatSync(dir).isDirectory())throw Error('浏览器目录无效');
 }
 const page='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>'+tabTitle+'</title>'+
  '<style>*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;font:clamp(15px,2vw,23px)/1.6 system-ui;color:#f4f9fc;background:radial-gradient(ellipse at 85% 3%,#205257,transparent 62%),#101b30}main{width:min(80vw,850px)}small{color:#8ee6d3;letter-spacing:.08em}h1{font-size:clamp(34px,6vw,90px);line-height:1.3;margin:.35em 0}p{margin:0;color:#c2d1df}</style>'+
  '<main><small>Aieyra OS　/　Navi</small><h1>本地标签页</h1><p>这个页面只在本次联测中打开，供 Navi 核对标签。</p></main></html>';
 const assigned=page.replace(tabTitle,assignedTitle).replace('<h1>本地标签页','<h1>工作标签页')
  .replace('这个页面只在本次联测中打开，供 Navi 核对标签。','Navi 的独立工作区 · 本地联测').replace('#205257','#404d89');
 let served=false,visited=false;
 const server=createServer((req,res)=>{
  if(req.method!=='GET'||!['/','/navi'].includes(req.url))return res.writeHead(404).end();
  const work=req.url==='/navi';
  if(work)visited=true;else served=true;
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
   'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'"}).end(work?assigned:page);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const homepage='http://127.0.0.1:'+server.address().port+'/';
 const close=()=>{server.close();server.closeAllConnections();};
 try{
  fs.writeFileSync(path.join(root,'preferences.json'),JSON.stringify({version:1,homepage,search_engine:'auto',new_tab:'homepage'}),{flag:'wx'});
  return {served:()=>served,visited:()=>visited,close,url:homepage+'navi'};
 }catch(error){close();throw error;}
}

async function picture(dir,key,frame,driver,tab){
 const start=performance.now();
 let png,retries=0;
 while(true){
  png=await driver.capture();
  if((key!=='browser'||tab?.served())&&frameHasContent(png))break;
  if(performance.now()-start>=4500)throw Error('程序画面仍为空白');
  retries++;
  await delay(100);
 }
 const name=key+'-'+frame+'.png';
 fs.writeFileSync(path.join(dir,name),png,{flag:'wx'});
 return {name,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex'),
  retries,waitMs:Math.round(performance.now()-start)};
}

// Keep typed diagnostics only. A role locates the time interval, not the
// cause: a background renderer can still be finishing an earlier request.
export function errorTimeline(entries,observations){
 const rows=observations.filter(r=>Number.isFinite(r.startedAt));
 const field=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(v)?v:'unknown';
 return (Array.isArray(entries)?entries:[]).slice(-100).map(e=>{
  const at=Date.parse(e?.at);
  const step=rows.findLast(r=>r.startedAt<=at);
  return {at:Number.isFinite(at)?new Date(at).toISOString():null,during:step?field(step.id):'startup',
   kind:field(e?.kind),level:field(e?.level),...(e?.kind==='ipc.error'?{method:field(e.method)}:{})};
 });
}
async function inspect(driver,observations=[]){
 const {core,desktop}=driver;
 const journal=await desktop.uiAct({action:'console_errors',surface:'all',limit:100});
 const system=await readSystemErrorPage((action,params)=>core.call(action,params));
 return {journal:journal.stats?.total??null,byKind:journal.stats?.byKind??{},system:system.counts,
  errors:errorTimeline(journal.errors,observations)};
}

async function checkRole(driver,role,dir,proof,respond,watch,update,canvas,tab){
 const id=role.id;
 let stage='open',busy=false,sampling=false;
 const start=Date.now();
 try{
  if(id==='center'){
   await driver.desktop.uiAct({action:'frames_begin'});
   sampling=true;
  }
  const opened=await driver.open(id);
  proof.open=true;
  proof.module=opened.module;
  proof.scope=opened.scope;
  proof.sessionId=opened.sessionId;
  proof.sessionRef=reference(proof.run,opened.sessionId);
  stage='before';
  if(opened.module){
   await delay(340);
   proof.before=await picture(dir,id,stage,driver,tab);
   if(sampling){
    proof.performance=(await driver.desktop.uiAct({action:'frames_end'})).sample;
    sampling=false;
   }
   update();
   if(watch)await delay(1000);
  }
  stage='read';
  const task=id==='iris'?'只执行一次画布重命名，将容器 '+canvas.args.targets[0]+' 重命名为 '+canvas.args.value+'。':
   id==='browser'?'请在独立工作区打开本机测试页并核对该标签，不访问外部网站。':
   id==='executor'?'只读检查隔离项目地图中的 aidebug-probe.txt。':observationTask(id);
  const turn=await driver.begin(task);
  busy=true;proof.read=true;
  proof.requestRef=reference(proof.run,turn.requestId);
  proof.turnId=turn.turnId;proof.generation=turn.generation;
  proof.authorized=authorized(id,turn.tools);
  proof.firstMs=turn.firstMs;proof.offered=turn.tools.length;
  if(opened.module){
   stage='working';
   if(watch)await delay(600);
   proof.working=await picture(dir,id,stage,driver,tab);
   update();
  }
  let recipe=probes[id];
  if(respond){
   // A peer may choose exactly one public operation offered by this role.
   // Arguments are local constants. Mail cannot supply a command, URL or path.
   stage='peer';
   if(!turn.tools.includes(recipe[0]))throw Error('未获授权');
   const choice=await respond(id);
   recipe=peerTool(id,choice);
   proof.choice=choice;
   update();
  }
  stage='tool';
  if(!proof.authorized)throw Error('未获授权');
  let data,canvasResult;
  if(id==='iris'){
   proof.tool='iris_canvas';
   const start=Date.now();
   canvasResult=await driver.finishCanvas(canvas);
   busy=false;
   const {issuedOn,callId,receipt,numbers}=canvasResult;
   Object.assign(proof,{issuedOn,callId,receipt,numbers,toolOK:true,toolMs:Date.now()-start});
  }
  if(recipe){
   stage='tool';
   const [tool,args]=recipe;
   proof.tool=tool;
   if(!turn.tools.includes(tool))throw Error('未获授权');
   // A human tab belongs to a different partition. The home and Navi lists
   // can both be empty. Open one local tab as Navi, then re-read that exact tab.
   let target;
   if(id==='browser'){
    const opened=await driver.use(tool,{action:'open',url:tab.url});
    const page=opened.data?.data??opened.data;
    target=page?.tab_id;
    proof.navigation={issuedOn:opened.issuedOn,callId:opened.callId,receiptId:opened.receiptId,
     receiptTurnId:opened.receiptTurnId,ms:opened.ms,served:tab.visited(),title:page?.title===assignedTitle};
    if(opened.issuedOn!==turn.turnId||!opened.callId||opened.callId!==opened.receiptId||
       !opened.receiptTurnId||!target||!tab.visited()||page?.title!==assignedTitle||
       opened.data?.ok===false||page?.ok===false||page?.error)throw Error('工作标签页未打开');
    proof.turnId=opened.receiptTurnId;
   }
   const result=await driver.use(tool,args);
   const {issuedOn,callId,receiptId,receiptTurnId}=result;
   Object.assign(proof,{issuedOn,callId,receiptId,receiptTurnId});
   proof.toolMs=result.ms;
   proof.toolOK=acceptsTool(id,result,proof.choice);
   if(!proof.toolOK)throw Error('工具回执没有通过该程序的内容检查');
   data=result.data;
   proof.count=resultCount(id,data);
   if(id==='browser'){
    proof.tabCountMatched=tab.visited()&&proof.count===1;
    if(!proof.tabCountMatched)throw Error('标签数量不一致');
    proof.localTabMatched=assignedTabMatches(data.tabs??data.data?.tabs,target,tab.url);
    if(!proof.localTabMatched)throw Error('本地标签页不匹配');
   }
   if(id==='center'){
    const selected=await driver.desktop.uiAct({action:'hub_select',nodeId:args.query});
    if(selected.selected!==args.query)throw Error('目标节点未显示');
    proof.selected=true;
   }
   update();
   if(watch)await delay(1200);
  }
  let message=observedResult(proof)||(recipe?'已核对程序状态。':'画布对话可用。');
  if(respond){
   stage='peer';
   message=await respond(id,data,proof.choice);
   proof.peerAcknowledged=true;
   update();
  }
  stage='confirmed';
  const result=canvasResult||await driver.finish(message+' 联测编号 '+randomUUID().slice(0,12));
  busy=false;
  proof.response=true;proof.confirmedSessionId=result.confirmedSessionId;
  proof.ackId=result.ackId;
  if(result.delegation){
   const {parentId,...route}=result.delegation;
   proof.delegation={...route,parentRef:reference(proof.run,parentId)};
  }
  proof.confirmedRef=reference(proof.run,result.confirmedSessionId);
  if(['core','iris'].includes(id))proof.visibleResult=result.visibleReply===true;
  proof.confirmed=result.sameSession&&result.state==='completed';
  if(opened.module){
   stage='after';
   await delay(310);
   proof.after=await picture(dir,id,stage,driver,tab);
   proof.changed=proof.before.sha256!==proof.after.sha256;
   if(id==='browser'&&!proof.changed)throw Error('工作标签页画面未变化');
   if(id==='center'){
    const view=await driver.desktop.programCheck({module:'hub',operation:'surface',action:'inspect'});
    proof.visibleResult=boardVisible(view,recipe[1].query,proof.build);
    if(!proof.visibleResult)throw Error('详情卡未显示');
   }
   if(watch)await delay(1650);
  }
  proof.ok=proof.confirmed&&!!opened.module;
  if(!opened.module)proof.failed='surface';
 }catch(error){
  proof.failed=stage;
  proof.ok=false;
  if(busy)try{await driver.finish('本项检查未通过。');}catch{}
  // Limit logs to checkpoint names and stable, non-content diagnostics.
  const known=/^隔离 Link [a-z]+ [a-zA-Z0-9_]+$|^等待两个观察席超时$|^未获授权$|^工具回执没有通过该程序的内容检查$|^回信工位、编号或内容不符$|^观察席未签收原信$|^工具回执与请求不匹配$/;
  if(known.test(error.message)||['画布身份或权限不一致','画布编号未送达','画布工具未在当前项目显示结果',
   '网关未确认当前请求','目标节点未显示','详情卡未显示','标签数量不一致','本地标签页不匹配','程序画面仍为空白','画面不完整',
   '工作标签页未打开','工作标签页画面未变化','等待程序确认回复超时','等待界面确认回复超时','程序请求缺少本轮标记，停止投递',
   '委派主会话不一致','主角色委派标记不一致','程序委派未匹配目标','委派输入代次不一致','等待程序委派超时',
   '副手结果与原任务不一致','主角色未确认委派回执','委派工具拒绝了请求','副手输入与委派不一致','副手回执与委派不一致',
   '项目观察者未取得派发权限','主角色回收结果时绑定已变化','等待副手回执超时'].includes(error.message))
   proof.reason=error.message;
 }finally{
  if(sampling)try{await driver.desktop.uiAct({action:'frames_end'});}catch{}
  proof.ms=Date.now()-start;
 }
}

export async function agentTest({exe,output,peers=false,isJson=false,watch=false}){
 const disk=diskBuild(exe),source=sourceIdentity();
 if(disk.state!=='pass'||disk.build.runtime!==source.runtime)throw Error('当前构建与源码不符，请先合批构建');
 const dir=output||path.join(dataDir(),'agent-tests',new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8));
 fs.mkdirSync(path.dirname(dir),{recursive:true});
 fs.mkdirSync(dir);
 const observations=[],start=Date.now();
 const report={schema:'aieyra.agent-test/1',run:randomUUID(),build:disk.build.build_id,sources:source,
  mode:peers?'peers':'local',watch,started:new Date(start).toISOString(),passed:false};
 const update=()=>writeObservation(dir,report,observations);
 update();
 if(!isJson)console.error('本机观察页 '+path.join(dir,'观察.html'));
 let driver,tab,stage='startup';
 try{
  driver=await openProgramDriver({exe,visible:watch});
  const {desktop,core}=driver;
  const identity=await desktop.identity();
  if(identity.build?.build_id!==report.build)throw Error('核心不是本轮构建');
  report.startupMs=Date.now()-start;
  report.before=await inspect(driver);
  stage='browser';
  if(driver.agents.some(a=>a.id==='browser'&&a.registered))tab=await localTab(driver);
  // The inventory probe has its own fixture. General driver clients supply
  // their own project and must never acquire a synthetic file on open.
  fs.writeFileSync(path.join(driver.profileDir,'Project','aidebug-probe.txt'),fixtureText,{flag:'wx'});
  stage='canvas';
  const canvas=driver.agents.some(a=>a.id==='iris'&&a.registered)?await seedAgentCanvas(driver):null;
  stage='office';
  report.officeStartup={};
  const office=await prepareOffice(driver,report.officeStartup);
  let actors;
  if(peers){
   console.error('观察席可以加入 '+driver.scratch);
   actors=await office.wait();
  }
  const respond=async(id,data,choice)=>{
   if(!data){
    const ask=id==='link'?'Lino 已就绪。请选择 link_query 的只读操作，只回复 roster（名单）或 pulse（概况）。':
     'Nova 已就绪。请选择 center_map_query 的检索目标，只回复 bridge（接入节点）或 provider（请求节点）。';
    console.error('等待观察席选择 '+id);
    return office.discuss(actors,id,ask);
   }
   const text=id==='link'?
    '你选择的 '+choice+' 已由 Lino 执行，读到 '+(data.total??data.stations)+' 席。请独立核查三方连接及状态，简短回信。':
    'Nova 已按你的选择打开 '+peerTool(id,choice)[1].query+'。请核查当前节点、程序数量、运行状态和告警，简短回信。';
   console.error('正在核对 '+id);
   return office.discuss(actors,id,text);
  };
  stage='programs';
  const roles=[...driver.agents,{id:'core'}];
  const order=['link','center','center_lab','core','workstation','executor','workspace','iris','settings','browser','operations'];
  const rank=id=>order.includes(id)?order.indexOf(id):order.length;
  for(const role of roles.sort((a,b)=>rank(a.id)-rank(b.id))){
   const proof={id:role.id,build:report.build,run:report.run,startedAt:Date.now()};
   observations.push(proof);
   await checkRole(driver,role,dir,proof,peers&&['center','link'].includes(role.id)?respond:null,watch,update,canvas,tab);
   update();
   if(!isJson)console.error(role.id+' '+(proof.ok?'通过':'未通过 '+proof.failed)+' '+proof.ms+' ms');
   if(proof.failed==='peer')break;
  }
  stage='coverage';
  const inventory=await programAgentInventory({core,desktop,observations});
  const {bound,...coverage}=inventory.summary;
  report.coverage={...coverage,unscopedBindings:bound};
  report.protocol=driver.audit();
  report.registry=inventory.agents.map(({id,source,module,registered,configured,linkState,grants})=>({
   id,source,module,registered,configured,linkState,grantCount:grants?.length??null
  }));
  report.gaps=inventory.gaps;
  report.companions=inventory.companions.map(({id,covered,missing})=>({id,covered,missing}));
  report.issues=inventory.issues;
  report.proof=reviewProgramProof({build:report.build,run:report.run,expected:[...inventory.agents,...inventory.companions].map(r=>r.id),rows:observations});
  report.after=await inspect(driver,observations);
  report.passed=report.proof.passed&&inventory.summary.covered===inventory.summary.total&&!inventory.issues.length&&
   !report.protocol.pending&&!report.protocol.failed&&
   report.protocol.comparisons===observations.filter(o=>o.toolOK&&o.receipt!=='canvas-commit').length+
    observations.filter(o=>o.id==='browser'&&o.localTabMatched).length+
    observations.reduce((count,o)=>count+(o.delegation?(o.id==='executor'?4:3):0),0)&&
   report.protocol.stable===report.protocol.comparisons&&
   report.protocol.turns===observations.length+report.protocol.comparisons&&
   report.companions.length===1&&report.companions[0].id==='core'&&report.companions[0].covered&&
   observations.length===roles.length&&observations.every(o=>o.ok)&&
   report.after.system?.count===0&&report.after.journal===0&&
   (!peers||observations.filter(o=>o.peerAcknowledged&&o.choice&&o.toolOK).length===2);
 }catch(error){
  report.failed=stage;
  if(!isJson)console.error('未完成 '+stage+' '+(error.message||'').split('\n')[0].slice(0,135));
 }finally{
  try{await driver?.close();}catch{report.passed=false;report.failed='close';}
  tab?.close();
  const end=diskBuild(exe);
  report.stable=end.binarySHA===disk.binarySHA&&end.receiptSHA===disk.receiptSHA&&sameSources(sourceIdentity(),source);
  if(!report.stable)report.passed=false;
  report.elapsedMs=Date.now()-start;
  report.results=observations.map(({sessionId,confirmedSessionId,...proof})=>proof);
  fs.writeFileSync(path.join(dir,'agent-test.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  update();
  if(!output)await publishAgentSummary(path.dirname(dir),report);
  if(isJson)console.log(JSON.stringify({...report,dir}));
  else console.log((report.passed?'联测通过':'联测未通过')+' · '+dir);
  if(!report.passed)process.exitCode=1;
 }
 return report;
}
