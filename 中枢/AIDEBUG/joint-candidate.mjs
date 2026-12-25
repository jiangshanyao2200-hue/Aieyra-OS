// AI-CHAIN: hub.engine -> link.sharing | 固定工位提交与联合构建输入，合并期间不读工位活动目录 | link | link.sharing
import fs from 'node:fs';
import path from 'node:path';
import {sha,sourceIdentity,root} from './project-sources.mjs';
import {diskBuild,hash,digestPattern} from './launch-status.mjs';
import {dependencyIndex,impactOf,changedFiles} from './workspace-impact.mjs';

const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const fail=message=>{throw Error(message);};
const id=name=>typeof name==='string'&&/^[a-z0-9][a-z0-9_-]{0,55}$/.test(name)?name:fail('需要有效的工位或批次编号');
const trees=['核心','中枢','程序'];
const roots=['AGENTS.md','AIDEBUG.cmd','Start-Aieyra-Link.cmd','Start-Aieyra-OS.cmd','package.json'];
const ignored=new Set(['.git','.cache','__pycache__']);
const generated=new Set(['中枢/AIDEBUG/code-city.json','中枢/AIDEBUG/network.json']);
// Keep reference texts separate from the build digest. Only reviewed project
// paths are copied. Editing an article cannot silently add a file to a handoff.
export const references=Object.freeze([
 '文档/AIDEBUG与共用UI执行日志.md',
 '文档/程序Agent双向联测与用户观察计划.md',
 '文档/Aieyra-OS-0.2.97-Matrix项目切换与验收-2026-12-13.md',
 '文档/Aieyra-OS-0.3.2-验收与使用-2026-12-13.md',
 '文档/Aieyra-OS-0.3.3-验收与使用-2026-12-13.md',
 '文档/Aieyra-OS-0.3.4-验收与使用-2026-12-13.md',
 '文档/Aieyra-OS-GPT与Gemini后端全面适配执行计划-2026-12-14.md',
 '文档/Aieyra-OS-Navi浏览器能力与隔离开发计划-2026-12-15.md',
 '文档/Aieyra-OS-Orin运营画布与协作.md',
 '文档/Aieyra-OS-Snow-Sera与设置更新及UI基建.md',
 '文档/Aieyra-OS-丝滑去抖动-极致缓存命中与执行者工作台架构计划-2026-12-10.md',
 '文档/Aieyra-OS-全局长任务总计划与原始需求-2026-12-15.md',
 '文档/Aieyra-OS-单一版本与Matrix工作电脑执行蓝图-2026-12-12.md',
 '文档/Aieyra-OS-程序Agent双模式与工具箱设计.md',
 '文档/Aieyra-OS-系统窗口与Workspace智能无限画布执行蓝图-2026-12-13.md',
 '文档/Aieyra-OS-设置与调参逐项核对表-2026-12-15.md',
 '文档/Aieyra-OS-设置全链路与AIDEBUG调参方案-2026-12-15.md',
 '文档/Aieyra-OS-设计补充-基于0.6.md',
 '文档/Link实时收发与全局交接验收.md',
 '文档/Matrix-Eyra-第一阶段执行计划-1221.md',
 '文档/Workspace-Iris-工具与图片上下文-1221.md',
 '文档/中枢生长-隔离验收.md',
 '文档/中枢观测与单屏体验-1221.md',
 '文档/工程审查/2026-12-21-Link与全局交接/公共交互与工位.md',
 '文档/工程审查/2026-12-21-Link与全局交接/学习评估.md',
 '文档/工程审查/2026-12-21-Link与全局交接/异常感知.md',
 '文档/工程审查/2026-12-21-Link与全局交接/程序联测.md',
 '文档/工程审查/2026-12-21-Workspace复审/验收.md',
 '文档/Workspace编程协作进阶实验与设计-2026-12-15.md',
 '文档/Workspace编程长任务协作与项目记忆设计-2026-12-15.md',
 '文档/Workspace观察者调研工具-实施与验收.md',
 '文档/Workspace角色工具与协作现状-2026-12-15.md',
 '文档/中枢Agent与外部API双向接入强化方案-2026-12-14.md',
 '文档/中枢Agent驾驶舱联调指南.md',
 '文档/中枢全局升级与Agent智能生态改造执行计划-2026-12-15.md',
 '文档/中枢漏检盲区排查与实时日志观测强化报告-2026-12-15.md',
 '文档/共创系统与增量更新实施方案.md',
 '文档/动态壁纸与本地缓存-2026-12-15.md',
 '文档/基建计划.md',
 '文档/工程审查/03-中枢工程地图.md',
 '文档/工程审查/05-二次统一与性能.md',
 '文档/工程审查/06-审查实施与验收.md',
 '文档/工程审查/2026-12-25-共创接手/运行中开发.md',
 '文档/聊天排版与工作状态全局排查-2026-12-15.md',
]);
const skip=s=>ignored.has(s)||s.endsWith('.pyc');
const canonical=key=>key.normalize('NFC').toLowerCase();
function validate(key){
 if(typeof key!=='string'||!(roots.includes(key)||trees.some(d=>key.startsWith(d+'/')))||
    key.split('/').some(s=>!s||s==='.'||s==='..'||skip(s)||/[. ]$|[\\:*?"<>|\x00-\x1f]/.test(s)))fail('路径超出候选源码范围');
 return key;
}
function regular(file,dir=false){
 const s=fs.lstatSync(file);
 if(s.isSymbolicLink()||!(dir?s.isDirectory():s.isFile()))fail('候选只接收普通文件及目录 '+file);
}
function access(base,key){
 if(!references.includes(key))validate(key);
 const parts=key.split('/');
 let file=base;
 regular(file,true);
 for(let i=0;i<parts.length;i++){
  file=path.join(file,parts[i]);
  try{regular(file,i<parts.length-1);}catch(e){if(e.code==='ENOENT')return null;throw e;}
 }
 return file;
}
function reserve(folder){
 fs.mkdirSync(path.dirname(folder),{recursive:true});
 fs.mkdirSync(folder);
 return folder;
}
function copy(from,to,key,expected){
 const file=access(from,key);
 if(!file)fail('缺少文件 '+key);
 const output=path.join(to,key);
 fs.mkdirSync(path.dirname(output),{recursive:true});
 fs.copyFileSync(file,output,fs.constants.COPYFILE_EXCL);
 const actual=hash(output);
 if(expected&&actual!==expected)fail('文件摘要不符 '+key);
 return actual;
}
function inventory(folder,withGraphs=false){
 regular(folder,true);
 const result={},keys=new Set();
 function visit(key){
  if(!withGraphs&&generated.has(key))return;
  const file=path.join(folder,key);
  const stat=fs.lstatSync(file);
  if(stat.isDirectory()){
   regular(file,true);
   for(const name of fs.readdirSync(file).sort())if(!skip(name))visit(key+'/'+name);
  }else{
   regular(file);
   validate(key);
   if(keys.has(canonical(key)))fail('文件名大小写或编码冲突 '+key);
   keys.add(canonical(key));
   result[key]=hash(file);
  }
 }
 for(const key of [...trees,...roots])if(fs.existsSync(path.join(folder,key)))visit(key);
 return result;
}
const fingerprint=files=>sha(JSON.stringify(Object.entries(files).sort(([a],[b])=>a<b?-1:a>b?1:0)));
function baseline(store){
 const data=read(path.join(store,'baseline.json'));
 if(data.digest!==fingerprint(data.files))fail('基线清单已变化');
 if(data.references&&data.referenceDigest!==fingerprint(data.references))fail('路线图清单已变化');
 return data;
}
function checkout(store,folder,files,sources=new Map(),documents={}){
 const base=path.join(store,'base');
 for(const [key,value] of Object.entries(files))copy(sources.get(key)||base,folder,validate(key),value);
 for(const [key,value] of Object.entries(documents)){
  if(!references.includes(key))fail('未知的工程路线图');
  copy(base,folder,key,value);
 }
}
export function init(store,source=root){
 const src=fs.realpathSync.native(source);
 const target=path.resolve(store);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 const relative=path.relative(src,fs.realpathSync.native(path.dirname(target)));
 if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))fail('工作目录须在源码目录外');
 const exe=path.join(src,'Aieyra OS.exe'),disk=diskBuild(exe);
 if(disk.state!=='pass')fail(disk.detail);
 const before=inventory(src,true);
 const output=reserve(path.join(reserve(target),'base'));
 for(const [key,value] of Object.entries(before))copy(src,output,key,value);
 if(sourceIdentity(undefined,output).runtime!==disk.build.runtime_digest||
    diskBuild(exe).receiptSHA!==disk.receiptSHA||changedFiles(before,inventory(src,true)).length)
  fail('基线与发布收据不一致或复制期间源码变化');
 const docs={};
 for(const key of references){
  const file=access(src,key);
  if(file)docs[key]=copy(src,output,key,hash(file));
 }
 const data={build:disk.build.build_id,binary:disk.binarySHA,digest:fingerprint(before),
             references:docs,referenceDigest:fingerprint(docs),missingReferences:references.filter(k=>!docs[k])};
 write(path.join(target,'baseline.json'),{...data,files:before});
 return {...data,count:Object.keys(before).length};
}
export function openDesk(store,name){
 const base=baseline(store);
 const home=reserve(path.join(store,'desks',id(name)));
 const directory=reserve(path.join(home,'workspace'));
 checkout(store,directory,base.files,new Map(),base.references);
 write(path.join(home,'origin.json'),{digest:base.digest});
 return {directory,build:base.build};
}
function strings(list){
 if(!Array.isArray(list)||list.some(v=>typeof v!=='string'||!v.trim()))fail('文件、依赖和复验项须为非空字符串数组');
 return [...new Set(list)].sort();
}
function seal(dir,doc){
 const file=path.join(dir,sha(JSON.stringify(doc))+'.json');
 write(file,doc);
 return file;
}
function unseal(file,kind){
 regular(file);
 const doc=read(file);
 if(doc.kind!==kind||path.basename(file)!==sha(JSON.stringify(doc))+'.json')fail('候选或变更记录已变化');
 return doc;
}
export function freeze(store,desk,job,spec){
 const home=path.join(store,'desks',id(desk)),base=baseline(store);
 if(read(path.join(home,'origin.json')).digest!==base.digest)fail('工作区基线已变更');
 const keys=strings(spec.files),needs=strings(spec.needs||[]),checks=strings(spec.checks);
 if(!keys.length||!checks.length||!spec.proof?.trim()||needs.some(v=>!digestPattern.test(v)))fail('需要提交文件、验证依据和有效依赖');
 const dir=reserve(path.join(store,'jobs',id(job)));
 const out=reserve(path.join(dir,'files')),work=path.join(home,'workspace');
 const changes=[];
 for(const key of keys){
  validate(key);
  if(generated.has(key))fail('生成的图谱由构建重算');
  const input=access(work,key),before=base.files[key]??null;
  const after=input?copy(work,out,key,hash(input)):null;
  if(before===after)fail('所选文件没有改动 '+key);
  changes.push({key,before,after});
 }
 for(const {key,after} of changes){
  const file=access(work,key);
  if((file?hash(file):null)!==after)fail('冻结期间发生修改 '+key);
 }
 const file=seal(dir,{kind:'change',job,desk,base:base.digest,checks,needs,proof:spec.proof,changes});
 return {file,id:path.basename(file,'.json'),count:changes.length};
}
function submitted(paths){
 const rows=new Map();
 for(const file of paths){
  const doc=unseal(file,'change'),key=path.basename(file,'.json');
  rows.set(key,{...doc,id:key,files:path.join(path.dirname(file),'files')});
 }
 if(!rows.size)fail('缺少提交');
 for(const r of rows.values())for(const need of r.needs)if(!rows.has(need))fail('缺少依赖 '+r.job+' '+need);
 return rows;
}
// Retry an individual job with every exact prerequisite, never a newer draft.
export function split(paths){
 const rows=submitted(paths);
 return [...rows.values()].map(row=>{
  const ids=new Set([row.id]);
  for(const item of ids)for(const key of rows.get(item).needs)ids.add(key);
  return {job:row.job,files:paths.filter(file=>ids.has(path.basename(file,'.json')))};
 });
}
function review(store,changes,checks){
 const base=path.join(store,'base','中枢/AIDEBUG');
 const network=read(path.join(base,'network.json')),city=read(path.join(base,'code-city.json'));
 const impact=impactOf({changes,index:dependencyIndex(city,network),network});
 // A check can also belong to a node shared by several different scenes.
 const related=network.edges.filter(e=>e.checks?.some(c=>impact.checks.includes(c))).flatMap(e=>e.scenes||[]);
 return {scenes:strings([...checks,...impact.scenes,...related]),checks:impact.checks,unmapped:impact.gaps.unmapped};
}
export function merge(store,name,paths){
 const base=baseline(store),rows=submitted(paths),files={...base.files},sources=new Map();
 const names=new Map(Object.keys(files).map(k=>[canonical(k),k])),edits=new Map(),conflicts=[];
 for(const row of rows.values())for(const {key,before,after} of row.changes){
  validate(key);
  if(generated.has(key)||[before,after].some(v=>v!==null&&!digestPattern.test(v)))fail('变更清单无效');
  const match=names.get(canonical(key)),prior=edits.get(key),current=files[key]??null;
  if((match&&match!==key)||(prior&&prior.after!==after)||(current!==before&&current!==after)){
   conflicts.push({file:key,job:row.job,against:prior?.job||'baseline'});
   continue;
  }
  names.set(canonical(key),key);
  edits.set(key,{job:row.job,after});
  if(after===null)delete files[key];
  else{
   const input=access(row.files,key);
   if(!input||hash(input)!==after)fail('提交内容已改变 '+key);
   files[key]=after;sources.set(key,row.files);
  }
 }
 if(conflicts.length)return {ok:false,conflicts};
 const changes=changedFiles(base.files,files);
 const checks=review(store,changes,[...rows.values()].flatMap(row=>row.checks));
 const dir=reserve(path.join(store,'batches',id(name)));
 const directory=reserve(path.join(dir,'workspace'));
 checkout(store,directory,files,sources,base.references);
 for(const key of generated)delete files[key];
 const jobs=[...rows.values()].map(({id,job,desk,base,proof})=>({id,job,desk,base,proof}));
 const file=seal(dir,{kind:'candidate',build:base.build,base:base.digest,jobs,checks,files,references:base.references||{}});
 return {ok:true,directory,file,changes:changes.length,jobs:jobs.map(r=>r.job),
         missingReferences:references.filter(k=>!base.references?.[k]),...checks};
}
export function verify(file,directory=root){
 const doc=unseal(file,'candidate'),diff=changedFiles(doc.files,inventory(directory));
 const referenceChanges=references.filter(k=>{
  const input=access(directory,k);
  return !input||hash(input)!==doc.references?.[k];
 });
 return {ok:!diff.length,changed:diff.length,files:diff.slice(0,32),referenceChanges,id:path.basename(file,'.json')};
}
export function candidate([op,first,second,third,fourth,...rest]){
 if(op==='init'&&first&&!third)return init(first,second);
 if(op==='open'&&second&&!third)return openDesk(first,second);
 if(op==='freeze'&&fourth&&!rest.length)return freeze(first,second,third,read(fourth));
 if(op==='merge'&&third)return merge(first,second,[third,...(fourth?[fourth]:[]),...rest]);
 if(op==='split'&&first)return split([first,second,third,fourth,...rest].filter(Boolean));
 if(op==='verify'&&first&&!third)return verify(first,second);
 fail('请使用 candidate init、open、freeze、merge、split 或 verify。详见中枢/AIDEBUG/联合候选.md');
}
