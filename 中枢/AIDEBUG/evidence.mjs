import fs from 'node:fs';
import path from 'node:path';
import {hash,digestPattern,sameBuild,validBuild} from './launch-status.mjs';
import {rel,project} from './project-sources.mjs';

export const observationVersion='aieyra.hub.evidence/1';
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
const checkStates=new Set(['pass','fail','blocked','na']);

const regularFile=file=>{try{const st=fs.lstatSync(file);return st.isFile()&&!st.isSymbolicLink();}catch{return false;}};
const regularDir=dir=>{try{const st=fs.lstatSync(dir);return st.isDirectory()&&!st.isSymbolicLink();}catch{return false;}};

// AI-SPEC: audit.replay-provenance | 实窗收据与 EXE、资产、源码和采集文件同批才可判为通过 | 知识库/共识/模块/M08-中枢双区与AIDEBUG治理.md
function readSealed(file,current,disk,resources){
 const observation=path.basename(file)==='observation.json'?file:path.join(file,'observation.json');
 const dir=path.dirname(observation),identityFile=path.join(dir,'identity.json'),traceFile=path.join(dir,'trace.jsonl');
 if(!regularFile(observation)||!regularFile(identityFile)||!regularFile(traceFile))
  throw Error('回放收据未封存或包含非普通文件：'+observation);
 const meta=json(identityFile),data=json(observation);
 if(meta?.schema!==observationVersion||meta.receiptSHA!==hash(observation))throw Error('回放收据未封存或已变更：'+observation);
 if(data?.traceSHA256!==hash(traceFile))throw Error('场景命令日志已变更：'+dir);
 if(!validBuild(meta.build)||!digestPattern.test(meta.binarySHA??'')||!digestPattern.test(meta.runtime??'')||!digestPattern.test(meta.scenario??'')||
    typeof meta.frozen!=='boolean'||!Number.isFinite(Date.parse(meta.finished))||typeof meta.scene!=='string'||
    data.part!=='ui-probe'||typeof data.passed!=='boolean'||!record(data.report)||!record(data.files))
  throw Error('回放身份或报告格式不完整：'+dir);
 if(data.binarySHA256!==meta.binarySHA||meta.build.runtime_digest&&meta.build.runtime_digest!==meta.runtime&&meta.frozen)
  throw Error('回放记录与封存的 EXE 或资源身份冲突：'+dir);
 const replays=data.report.replays??[];
 if(!Array.isArray(replays)||replays.length>1||data.passed&&!replays.length)throw Error('回放事务数量与报告不符：'+dir);
 for(const run of replays){
  if(run?.scene!==meta.scene||(run.fault??null)!==(meta.fault??null)||!Array.isArray(run.checks))throw Error('回放场景或故障点身份冲突：'+dir);
  const ids=new Set();
  for(const row of run.checks){
   if(typeof row?.id!=='string'||!row.id.startsWith(meta.scene+'.')||ids.has(row.id)||!checkStates.has(row.status))
    throw Error('回放存在重复、异属或无效的检查记录：'+dir);
   ids.add(row.id);
  }
  const first=run.checks.find(row=>row.status==='fail'||row.status==='blocked');
  if(run.firstBreak&&run.firstBreak!==first?.id||data.passed&&first)throw Error('回放断点或总体结果与检查冲突：'+dir);
 }
 const reasons=[];
 if(meta.binarySHA!==disk.binarySHA)reasons.push('EXE 已变化');
 if(!disk.build||!sameBuild(meta.build,disk.build))reasons.push('回放构建身份与磁盘发布收据不一致');
 if(!resources.expected||meta.runtime!==resources.expected)reasons.push('回放未对应磁盘构建发布的资源');
 if(!meta.frozen)reasons.push('回放期间 EXE 或源码发生变化');
 if(meta.runtime!==current.runtime)reasons.push('运行资源已变化');
 if(meta.scenario!==current.scenario)reasons.push('回放源码已变化');
 const actualFiles=data.report.loadedSources??{};
 if(!record(actualFiles))throw Error('实际资源清单格式不完整：'+dir);
 if(!Object.keys(actualFiles).some(file=>file.endsWith('/Client/Desktop/ui/index.html')))reasons.push('没有实际桌面页面记录');
 if(!reasons.length)for(const [name,digest] of Object.entries(actualFiles)){
  const badName=typeof name!=='string'||!name||name.includes('\0')||name.includes('\\')||/^[a-z]:|^\/\//i.test(name)||path.isAbsolute(name)||name==='..'||name.startsWith('../')||name.split('/').includes('..');
  const full=badName?'':project(name);
  if(badName||rel(full)!==name||!regularFile(full)||hash(full)!==digest){reasons.push('实际加载文件变化：'+name);break;}
 }
 return {dir,data,meta,reasons};
}

function verifyCaptures(proof){
 const {dir,data}=proof;
 const entries=Object.entries(data.files);
 const capturesDir=path.join(dir,'captures');
 if(entries.length&&!regularDir(capturesDir))throw Error('采集文件缺失或已变更：'+capturesDir);
 for(const [name,digest] of entries){
  const capture=path.join(capturesDir,name);
  if(name==='.'||name==='..'||path.basename(name)!==name||!regularFile(capture)||hash(capture)!==digest)throw Error('采集文件缺失或已变更：'+capture);
 }
 return proof;
}

export function verifyEvidence(file,current,disk,resources){
 return verifyCaptures(readSealed(file,current,disk,resources));
}

// Only for the automatic post-replay snapshot. Validate all receipts and
// traces, every potentially current capture, and the newest expired sample
// for each scene/fault. An older expired capture cannot supply any result.
// Audit and manual checks still rehash the entire archive.
export function snapshotEvidence(paths,current,disk,resources){
 const evidence=[],evidenceErrors=[],fallback=new Map();
 let archived=0;
 const recordError=(file,error)=>evidenceErrors.push({file,message:error.message});
 for(const file of paths)try{
  const proof=readSealed(path.resolve(file),current,disk,resources);
  if(!proof.reasons.length){evidence.push(verifyCaptures(proof));continue;}
  const {scene,fault,finished}=proof.meta,key=JSON.stringify([scene,fault||null]);
  const previous=fallback.get(key);
  if(previous)archived++;
  if(!previous||Date.parse(previous.meta.finished)<=Date.parse(finished))fallback.set(key,proof);
 }catch(error){recordError(file,error);}
 for(const proof of fallback.values())try{evidence.push(verifyCaptures(proof));}
 catch(error){recordError(proof.dir,error);}
 return {evidence,evidenceErrors,archived};
}
