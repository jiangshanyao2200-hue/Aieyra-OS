// AI-CHAIN: hub.engine -> hub.agent-bridge | 在同一隔离桌面串行核对真实工具、画面和原会话答复
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {frameHasContent} from './frame-content.mjs';
import storage from '../../核心/OS/Contracts/storage/paths.cjs';
import {randomUUID,createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {openProgramDriver,until} from '../Agent/program-driver.mjs';
import {programAgentInventory} from './program-agent-inventory.mjs';
import {prepareOffice} from './agent-office.mjs';
import {readSystemErrorPage} from './system-error-records.mjs';
import {sourceIdentity,sameSources,root,project} from './project-sources.mjs';
import {diskBuild,chainAssets,assessChain,compareChains,primarySurfaces} from './launch-status.mjs';
import {observeDailyChain} from '../Agent/eyra-live.mjs';
import {verifyObservedFrames} from '../Agent/eyra-observer.mjs';
import {dailyReference} from './daily-probe.mjs';
import {dataDir} from './desktop-status.mjs';
import {publishAgentSummary} from './agent-evidence.mjs';
import {seedAgentCanvas} from './agent-canvas-fixture.mjs';
import {reference,authorized,boardVisible,linkSeatVisible,reviewProgramProof} from './agent-proof.mjs';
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

export {frameHasContent};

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
 let seatOwner;
 // Office refresh and tool delivery run on different clocks. Verify the
 // rendered label on both sides of capture, retaining no raw window ID.
 async function captureStep(step){
  if(id!=='link')return picture(dir,id,step,driver,tab);
  const read=()=>driver.desktop.programCheck({module:'link',operation:'surface',action:'inspect'});
  const since=performance.now();
  const shown=await until(async()=>{
   const view=await read();
   if(seatOwner!==undefined&&view.contents_id!==seatOwner)throw Error('Link 工位页面已变化');
   return linkSeatVisible(view,step,proof.build,seatOwner)&&view;
  },'Link 工位显示未同步',10000);
  seatOwner=shown.contents_id;
  const seatWaitMs=Math.round(performance.now()-since);
  const image=await picture(dir,id,step,driver,tab);
  if(!linkSeatVisible(await read(),step,proof.build,seatOwner))throw Error('Link 工位页面已变化');
  (proof.seatStates??={})[step]=shown.state;
  return {...image,seatWaitMs};
 }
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
   proof.before=await captureStep(stage);
   if(sampling){
    proof.performance=(await driver.desktop.uiAct({action:'frames_end'})).sample;
    sampling=false;
   }
   update();
   if(watch)await delay(1000);
  }
  stage='read';
  const task=id==='iris'?'只执行一次画布重命名，将容器 '+canvas.args.targets[0]+' 重命名为 '+canvas.args.value+'。':
   observationTask(id);
  const turn=await driver.begin(task);
  busy=true;proof.read=true;
  proof.requestRef=reference(proof.run,turn.requestId);
  proof.turnId=turn.turnId;proof.generation=turn.generation;
  proof.authorized=authorized(id,turn.tools);
  proof.firstMs=turn.firstMs;proof.offered=turn.tools.length;
  if(opened.module){
   stage='working';
   if(watch)await delay(600);
   proof.working=await captureStep(stage);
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
    if(respond){
     // Capture the selected node before asking a human to verify it.
     // The final inventory and error scan run independently after all turns.
     const {core,desktop}=driver;
     const inventory=await programAgentInventory({core,desktop});
     const status=await inspect(driver);
     await delay(310);
     const view=await desktop.programCheck({module:'hub',operation:'surface',action:'inspect'});
     if(!boardVisible(view,args.query,proof.build))throw Error('详情卡未显示');
     proof.selection=await picture(dir,id,'selection',driver,tab);
     proof.snapshot={registered:inventory.summary.registered,total:inventory.summary.total,
      system:status.system?.count??null,journal:status.journal};
    }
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
   if(id==='workstation')proof.visibleResult=route.owner==='core'&&route.parentReplyVisible===true;
  }
  proof.confirmedRef=reference(proof.run,result.confirmedSessionId);
  if(['core','iris'].includes(id))proof.visibleResult=result.visibleReply===true;
  proof.confirmed=result.sameSession&&result.state==='completed';
  if(opened.module){
   stage='after';
   if(id!=='link')await delay(310);
   proof.after=await captureStep(stage);
   if(id==='link')proof.visibleResult=true;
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
   '工作标签页未打开','工作标签页画面未变化','Link 工位页面已变化','Link 工位显示未同步',
   '等待程序确认回复超时','等待界面确认回复超时','程序请求缺少本轮标记，停止投递',
   '委派主会话不一致','主角色委派标记不一致','程序委派未匹配目标','委派输入代次不一致','等待程序委派超时',
   '副手结果与原任务不一致','主角色未确认委派回执','委派工具拒绝了请求','副手输入与委派不一致','副手回执与委派不一致',
   '项目观察者未取得派发权限','主角色回收结果时绑定已变化','等待副手回执超时'].includes(error.message))
   proof.reason=error.message;
 }finally{
  if(sampling)try{await driver.desktop.uiAct({action:'frames_end'});}catch{}
  proof.ms=Date.now()-start;
 }
}

// Several roles share one screen. Use the module the driver actually opened,
// never an agent name, project, session or the full list of planned programs.
const moduleNodes=new Map([
 ['home','os.home'],['code','code.canvas'],['workspace','workspace.canvas'],['hub','hub.map'],
 ['link','link.canvas'],['settings','settings.main'],['browser','browser.surface'],['operations','operations.canvas'],
]);
export function agentDailyNodes(results){
 return [...new Set(results.filter(r=>r.open===true).map(r=>moduleNodes.get(r.module)).filter(Boolean))];
}

// Separate profile for the deterministic model gateway. It drives the actual
// tool loop and never contributes a daily or production-provider observation.
async function verifyCodeFlow(exe,dir,instance){
 const proof={passed:false,mode:'isolated',model:'controlled',phase:'launch'};
 let driver;
 try{
  driver=await openProgramDriver({exe,timeoutSeconds:180});
  const root=fs.realpathSync(path.join(driver.profileDir,'Project'));
  const rel=path.relative(fs.realpathSync(driver.scratch),root);
  if(!rel||rel.startsWith('..')||path.isAbsolute(rel))throw Error('scratch');
  const file='aidebug-flow.mjs',target=path.join(root,file);
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  const before='export const units = 640;\n',after=before.replace('640','672');
  fs.writeFileSync(target,before,{flag:'wx'});
  const read=async()=>{
   const id=await driver.desktop.identity(),chain=id.chain;
   if(!chain?.isolated||id.build?.build_id!==instance.build.build_id||id.core?.sha256!==instance.binary||
      !chain.ipc?.unchanged||!chain.ipc?.complete||chain.ipc.digest!==instance.ipc.digest||
      chain.preload!==instance.preload||!chain.entryLoaded)throw Error('host');
   return chain.code;
  };
  let project_id;
  for(const role of ['executor','workspace']){
   const edit=role==='executor';
   proof.phase=role+'.open';
   const opened=await driver.open(role);
   const dom=await driver.desktop.uiAct({action:'read_dom'});
   if(opened.module!=='code'||dom.embedded!=='code'||!dom.projectId||project_id&&project_id!==dom.projectId)throw Error('route');
   project_id=dom.projectId;
   await read();
   proof.phase=role+'.tool';
   const turn=await driver.begin(edit?'仅将隔离项目 aidebug-flow.mjs 中的 640 改为 672。':'复核隔离项目 aidebug-flow.mjs 的版本并记录核验依据。');
   let prev=turn.turnId;
   const tool=async(name,args)=>{
    if(!turn.tools.includes(name))throw Error('permission');
    const row=await driver.use(name,args);
    if(!prev||prev!==row.issuedOn||!row.callId||row.callId!==row.receiptId||!row.receiptTurnId||row.data?.error)throw Error('receipt');
    prev=row.receiptTurnId;
    return row.data;
   };
   if(edit){
    const result=await tool('edit_file',{path:target,old_string:'640',new_string:'672'});
    if(!result.ok||digest(fs.readFileSync(target))!==digest(after))throw Error('edit');
   }else{
    const task={path:file,sha256:digest(after)};
    if(!(await tool('project_map',{action:'verify',...task})).verified)throw Error('verify');
    await tool('project_map',{action:'note',...task,conclusion:'核对文件版本，当前值为 672。'});
   }
   proof.phase=role+'.return';
   const reply=await driver.finish(edit?'隔离项目已改为 672。':'已核对当前文件版本与记录。');
   if(!reply.sameSession||reply.ackId!==prev||reply.state!=='completed')throw Error('return');
   const board=await driver.core.call('workspace.project_navigation',{action:'board',project_id});
   if(!board.steps?.some(s=>s.role===role&&s.path===file&&(edit?s.action==='edit_file'&&
     s.before===digest(before)&&s.after===digest(after):s.action==='note')))throw Error('board');
   proof.phase=role+'.render';
   const view=await until(async()=>{
    const v=proof[role]=await read();
    return v?.mapped&&v.readOnly&&v.actors&&v.feed&&v.edits>0&&(edit||v.checks>0)&&v;
   },'code flow',16000);
   const png=await driver.capture();
   if(!frameHasContent(png))throw Error('frame');
   fs.writeFileSync(path.join(dir,'code-'+role+'.png'),png,{flag:'wx'});
   Object.assign(view,{screenshot:digest(png),sameSession:true,verified:true});
  }
  proof.phase='complete';
  proof.passed=true;
 }catch(error){
  proof.issue=['scratch','host','route','permission','receipt','edit','verify','return','board','frame','code flow'].includes(error.message)?error.message:'driver';
 }finally{try{await driver?.close()}catch{proof.passed=false;proof.issue='close'}}
 return proof;
}

export async function testLaunchParity({exe,output,isolated,installed,isJson}){
 const dailyExe=project('Aieyra OS.exe'),dailyDisk=diskBuild(dailyExe),before=sourceIdentity(),assets=chainAssets(root);
 const start=await observeDailyChain(),disk=diskBuild(exe);
 const report={schema:'aieyra.launch-parity/1',mode:!isolated?'daily':installed?'isolated':'candidate',
  checkedAt:new Date().toISOString(),runtime:before.runtime,assets,passed:false};
 let evidence,dir;
 if(isolated){
  if(disk.state!=='pass'||disk.build.runtime!==before.runtime)
   throw Error('候选构建或资源与当前工程不符，未启动');
  dir=output||path.join(dataDir(),'agent-tests','parity-'+randomUUID());
  fs.mkdirSync(path.dirname(dir),{recursive:true});
  fs.mkdirSync(dir);
  const steps=path.join(dir,'steps.json'),target=path.join(dir,'window');
  fs.writeFileSync(steps,JSON.stringify([{op:'parity'}]),{flag:'wx'});
  const proxy='http://127.0.0.1:1';
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^(AIEYRA_|ELECTRON_|NODE_OPTIONS)/i.test(k)));
  const child=spawnSync('python',['-B',project('核心/OS/AIDEBUG/settings-controls/launch.py'),
   '--exe',exe,'--part','ui-probe','--steps',steps,'--output',target],{cwd:root,windowsHide:true,timeout:160000,
   env:{...env,AIEYRA_STYLE_RELOAD:'0',PYTHONUTF8:'1',HTTP_PROXY:proxy,HTTPS_PROXY:proxy,ALL_PROXY:proxy,NO_PROXY:'127.0.0.1,localhost'}});
  fs.writeFileSync(path.join(dir,'launch.log'),Buffer.concat([child.stdout||Buffer.alloc(0),child.stderr||Buffer.alloc(0)]));
  try{evidence=JSON.parse(fs.readFileSync(path.join(target,'observation.json'),'utf8'))}catch{evidence={}}
  const inner=evidence.report?.parity,instance=inner?.instance;
  const frames=verifyObservedFrames(target,evidence,disk.binarySHA,assets);
  const check=assessChain({disk,assets,runtime:before.runtime,instance,isolated:true});
  if(!frames.passed)check.issues.push(...frames.issues);
  if(child.status!==0)check.issues.push('launcher-failed');
  if(!check.issues.length){
   report.codeFlow=await verifyCodeFlow(exe,dir,instance);
   if(!report.codeFlow.passed)check.issues.push('code-flow.'+report.codeFlow.phase);
  }
  check.passed=!check.issues.length;
  report.candidate={instance,phase:inner?.phase,results:inner?.results,check,exit:child.status};
 }
 const daily=await observeDailyChain(),end=diskBuild(exe),current=diskBuild(dailyExe);
 const check=assessChain({disk:dailyDisk,assets,runtime:before.runtime,instance:daily.instance,isolated:false});
 const stable=sameSources(before,sourceIdentity())&&disk.binarySHA===end.binarySHA&&disk.receiptSHA===end.receiptSHA;
 if(!daily.valid||daily.pid!==start.pid||daily.startedAt!==start.startedAt||current.receiptSHA!==dailyDisk.receiptSHA||
    current.binarySHA!==dailyDisk.binarySHA||!stable)check.issues.push('daily-instance-or-source-changed');
 if(!daily.reloadReady)check.issues.push('daily-reload-pending');
 if(!daily.foreground||!daily.shortcut)check.issues.push('daily-foreground-or-shortcut');
 if(primarySurfaces.some(k=>daily.instance.observed?.[k]!==true))check.issues.push('daily-pages-unobserved');
 check.passed=!check.issues.length;
 report.daily={...daily,check};
 report.stable=stable;
 if(isolated){
  report.gate=compareChains({daily:daily.instance,candidate:report.candidate.instance,
   dailyCheck:check,candidateCheck:report.candidate.check,stable,results:report.candidate.results,
   foreground:daily.foreground,shortcut:daily.shortcut});
  report.passed=report.gate.passed;
  fs.writeFileSync(path.join(dir,'parity.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 }else report.passed=check.passed;
 if(isJson)console.log(JSON.stringify(report));
 else console.log(JSON.stringify({dir,phase:report.candidate?.phase,candidate:report.candidate?.check,daily:check,gate:report.gate}));
 if(!report.passed)process.exitCode=report.gate?.isolated||!isolated?2:1;
 return report;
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
    'Nova 已按你的选择打开 '+peerTool(id,choice)[1].query+'。请打开本轮观察页的选中画面，核查节点、登记数和告警，简短回信。';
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
  report.daily=dailyReference({buildId:report.build,runtime:source.runtime,stable:report.stable,
   nodes:agentDailyNodes(report.results),scene:'agent-test'});
  fs.writeFileSync(path.join(dir,'agent-test.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  update();
  if(!output)await publishAgentSummary(path.dirname(dir),report);
  if(isJson)console.log(JSON.stringify({...report,dir}));
  else console.log((report.passed?'联测通过':'联测未通过')+' · '+dir);
  if(!report.passed)process.exitCode=1;
 }
 return report;
}
