import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {diskBuild,hash,resourceStatus} from './launch-status.mjs';
import {desktop,osRoot,project,root,sameSources,sourceIdentity} from './project-sources.mjs';
import {dailyReference} from './daily-probe.mjs';
import faults from './replay-cases.cjs';

const coreAssembly=project('中枢/Core'),coreBusiness=project(osRoot+'/Core');
const desktopCheck=project(desktop+'/tools/check.cjs');
const debugTest=name=>project('中枢/AIDEBUG/'+name+'.test.mjs');
const goArgs=args=>[args[0],'-mod=readonly','-p=1',...args.slice(1)];

export function suiteSteps(plan,{hubFile,exe,folder,runs,tag}){
 const node=process.execPath;
 const step=(id,command,args,cwd=root,evidence=null,timeout=600000)=>({id,command,args,cwd,evidence,timeout});
 const steps=[];
 if(plan.mode==='full'||plan.mode==='desktop'){
  steps.push(
   step('aidebug',node,['--test',debugTest('coverage'),debugTest('provenance'),debugTest('verification'),debugTest('deepseek-usage'),
    ...['observation-audit','daily-evidence','daily-origin','daily-display','daily-agent','daily-conversation',
     'operation-evidence','link-station-proof','workspace-operation','quality-observation'].map(debugTest)]),
   step('desktop-syntax',node,[desktopCheck,'syntax'],project(desktop)),
   step('desktop-selftest',node,[desktopCheck,'test',path.join(folder,'desktop-tests.json')],project(desktop),path.join(folder,'desktop-tests.json')),
  );
 }
 if(plan.mode==='full'){
  steps.push(
   step('assembly-vet','go',goArgs(['vet','./...']),coreAssembly),
   step('core-vet','go',goArgs(['vet','./...']),coreBusiness),
   step('assembly-tests','go',goArgs(['test','-json','-count=1','./...']),coreAssembly),
  );
 }
 for(const scene of plan.scenes){
  const dir=path.join(runs,tag+'-'+scene);
  const args=[hubFile,'replay',scene,'--isolated','--exe',exe,'--out',dir];
  steps.push(step('replay-'+scene,node,args,root,dir,540000));
 }
 if(plan.mode!=='repair')for(const scene of plan.scenes)for(const fault of Object.keys(faults[scene]??{})){
  const dir=path.join(runs,tag+'-'+scene+'-'+fault);
  steps.push(step('fault-'+scene+'-'+fault,node,[hubFile,'replay',scene,'--isolated','--exe',exe,'--out',dir,'--fault',fault],root,dir,540000));
 }
 if(plan.goFilter){
  const args=plan.goFilter==='.'?['./...']:['-run',plan.goFilter,'.'];
  // The full business suite is serial on Windows. Give the Go deadline time
  // to report the actual failing test before the outer runner expires.
  const full=plan.mode==='full';
  steps.push(step('core-tests','go',goArgs(['test','-json','-count=1',...(full?['-timeout','30m']:[]),...args]),coreBusiness,null,full?1920000:840000));
 }
 return steps;
}

export function executeSuite({steps,folder,disk,sources,finishIdentity,plan,spawn=spawnSync,progress=()=>{}}){
 const file=path.join(folder,'suite.json');
 const report={schema:'aieyra.hub.suite/1',startedAt:new Date().toISOString(),disk,sources,steps:[],state:'running'};
 const save=()=>{
  const temp=file+'.tmp';
  fs.writeFileSync(temp,JSON.stringify(report,null,2),{flag:'wx'});
  try{fs.renameSync(temp,file);}
  finally{fs.rmSync(temp,{force:true});}
 };
 save();
 for(const step of steps){
  const log=path.join(folder,step.id+'.log');
  const row={id:step.id,command:step.command,args:step.args,cwd:step.cwd,log,evidence:step.evidence,startedAt:new Date().toISOString(),state:'running'};
  report.steps.push(row);save();
  progress(row);
  let obtained=false;
  try{
   const fd=fs.openSync(log,'wx');
   obtained=true;
   try{
    const result=spawn(step.command,step.args,{cwd:step.cwd,windowsHide:true,stdio:['ignore',fd,fd],timeout:step.timeout});
    row.exit=result.status;
    row.signal=result.signal??null;
    row.state=result.error||result.status===null?'blocked':result.status===0?'pass':'fail';
    if(result.error)row.detail=result.error.message;
   }finally{fs.closeSync(fd);}
  }catch(error){row.state='blocked';row.detail=error.message;}
  if(obtained)row.logSHA256=hash(log);
  row.finishedAt=new Date().toISOString();
  save();progress(row);
 }
 let end;
 try{end=finishIdentity();}
 catch(error){report.identityError=error.message;}
 const stable=!!end&&sameSources(sources,end.sources)&&disk.binarySHA===end.disk.binarySHA&&disk.receiptSHA===end.disk.receiptSHA;
 const buildResources=resourceStatus(disk.build??{},sources.runtime,disk);
 report.release={state:disk.state,resources:buildResources};
 report.stable=stable;
 if(plan)report.daily=dailyReference({buildId:disk.build?.build_id,runtime:sources.runtime,nodes:plan.nodes,
  scene:plan.mode,stable:stable&&disk.state==='pass'&&buildResources.state==='match'});
 report.state=!stable?'expired':report.steps.some(row=>row.state==='fail')||disk.state==='fail'||buildResources.state==='mismatch'?'fail':
  report.steps.some(row=>row.state==='blocked')||disk.state!=='pass'||buildResources.state!=='match'?'blocked':report.steps.length?'pass':'unknown';
 report.finishedAt=new Date().toISOString();save();
 return {file,report};
}

export function acceptanceSuite(plan,{hubFile,exe,output,base,runs,progress}){
 fs.mkdirSync(base,{recursive:true});fs.mkdirSync(runs,{recursive:true});
 if(output){
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.mkdirSync(output);
 }
 const folder=output||fs.mkdtempSync(path.join(base,'suite-'));
 const tag='suite-'+randomUUID();
 const steps=suiteSteps(plan,{hubFile,exe,folder,runs,tag});
 const disk=diskBuild(exe),sources=sourceIdentity();
 return executeSuite({steps,folder,disk,sources,plan,finishIdentity:()=>({disk:diskBuild(exe),sources:sourceIdentity()}),progress});
}
