import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {project} from './project-sources.mjs';
import editionApi from '../../核心/OS/Client/Desktop/host/edition.cjs';

const {loadRegistry,buildModuleMatcher}=editionApi;
const editionsDir=project('中枢/Core/editions');
const registry=loadRegistry(editionsDir);
const ledger=registry.ledger||{};
const matchNodeModule=buildModuleMatcher(editionsDir);

export const knowledgeDir='中枢/AIDEBUG/知识库/';
const commonDesign=knowledgeDir+'00-中枢双区与OS体验全面进化蓝图.md';
const linkPlan='03-无限画布基建与Link融合执行计划.md';
const specDir='共识/模块/';
const agreements=ledger.agreements||{};
const prefixGroup=ledger.prefixGroup||{};
const exactGroup=ledger.exactGroup||{};
const planAnchors=ledger.planAnchors||{};
const planFiles=ledger.planFiles||{};
const designs=Object.fromEntries(
 Object.entries(ledger.designs||{}).map(([key,file])=>[key,file.startsWith('文档/')?file:knowledgeDir+file])
);

const MAX_REF_BYTES=512*1024;
function assertSafeRelDoc(relPath){
 if(typeof relPath!=='string'||!relPath||relPath.includes('\0')||relPath.includes('\\')||/^[a-z]:|^\/\//i.test(relPath)||path.isAbsolute(relPath))throw Error('文档路径非法');
 const parts=relPath.split('/');
 if(parts.some(p=>!p||p==='.'||p==='..'))throw Error('文档路径不允许越界');
 return relPath;
}
function resolveSafeReferencePath(file){
 const safeRel=assertSafeRelDoc(file);
 const full=project(safeRel);
 const allowedRoots=[project(knowledgeDir),project('文档')].map(p=>{try{return fs.realpathSync(p);}catch{return path.resolve(p);}});
 const allowedSingle=new Set([project('AGENTS.md')].map(p=>{try{return fs.realpathSync(p);}catch{return path.resolve(p);}}));
 const lst=fs.lstatSync(full,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.size>BigInt(MAX_REF_BYTES))throw Error('文档路径不可为符号链接或超大文件');
 const real=fs.realpathSync(full);
 const inAllowed=allowedSingle.has(real)||allowedRoots.some(root=>{
  const r=path.relative(root,real);
  return r&&!r.startsWith('..')&&!path.isAbsolute(r);
 });
 if(!inAllowed)throw Error('文档路径越界，已拦截');
 return {full,lst};
}
function readReferenceBounded(file){
 const {full,lst}=resolveSafeReferencePath(file);
 const fd=fs.openSync(full,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.dev!==lst.dev||fst.ino!==lst.ino||fst.size>BigInt(MAX_REF_BYTES))throw Error('文档路径异常或超过上限');
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,MAX_REF_BYTES+1));
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,MAX_REF_BYTES+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_REF_BYTES)throw Error('文档体积超过上限');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total).toString('utf8');
 }finally{fs.closeSync(fd);}
}

export function defaultDocForNode(id=''){
 if(id.startsWith('kb:'))return assertSafeRelDoc(id.slice(3));
 const group=exactGroup[id]||prefixGroup[id.split('.')[0]];
 if(id==='os.root'||id==='hub.knowledge')return '00-项目蓝图共识与认知总纲.md';
 if(id==='domain.dev')return '00-开发区总纲.md';
 if(id==='domain.runtime')return '00-运行区总纲.md';
 if(group==='link'&&!agreements.link)return linkPlan;
 if(id==='hub.functions'||id==='dev.functions')return '功能素材库/功能基建索引.md';
 if(group==='library'||id==='dev.library')return '素材库/UI基建索引.md';
 const guide=agreements[group]||(group==='matrix'?agreements.core:group==='executor'?agreements.eyra:null);
 return guide?specDir+guide:'INDEX.md';
}

function references(id){
 const group=exactGroup[id]||prefixGroup[id.split('.')[0]],primary=defaultDocForNode(id);
 const refs=[
  {kind:'agreement',label:'模块协约',file:knowledgeDir+primary},
  {kind:'agreement',label:'工程协约',file:'AGENTS.md'},
 ];
 if(!group)return refs;
 refs.push({kind:'design',label:designs[group]?'设计依据':'系统设计',file:designs[group]||commonDesign});
 if(planFiles[group]){
  refs.push({kind:'plan',label:'路线图',file:knowledgeDir+planFiles[group],heading:planAnchors[group]});
 }
 return refs;
}

function readReference(ref){
 const body=readReferenceBounded(ref.file),lines=body.split(/\r?\n/);
 if(!ref.heading)return {title:lines.find(line=>/^# /.test(line))?.slice(2)||ref.label,line:1,content:body};
 const start=lines.findIndex(line=>/^#{1,6} /.test(line)&&line.replace(/^#+ /,'').startsWith(ref.heading));
 if(start<0)throw Error('文档中的目标章节已变化');
 const level=lines[start].match(/^#+/)[0].length;
 const section=new RegExp('^#{1,'+level+'} ');
 const stop=lines.findIndex((line,index)=>index>start&&section.test(line));
 return {title:lines[start].slice(level+1),line:start+1,content:lines.slice(start,stop<0?undefined:stop).join('\n')};
}
export function moduleDocument(id,index){
 const ref=references(id)[index];
 if(!ref)throw Error('未登记该模块文档');
 return {...ref,...readReference(ref)};
}
export function moduleDocuments(id){
 return references(id).map((ref,index)=>{
  const url=pathToFileURL(project(ref.file)).href;
  try{const {line,title}=readReference(ref);return {...ref,index,line,title,url,state:'available'};}
  catch(error){return {...ref,index,url,state:'unknown',detail:error.code==='ENOENT'?'文档缺失':error.message};}
 });
}
export function moduleRecord(snapshot,id){
 const network=snapshot.network,node=network.nodes.find(node=>node.id===id);
 if(!node)return null;
 const rows=snapshot.checkRows??{},documents=moduleDocuments(id);
 const checks=(node.checkIds||[]).map(check=>rows[check]??{id:check,state:'unknown',source:'registered',detail:'等待当前构建的收据'});
 const dependencies=network.edges.filter(edge=>edge.from===id||edge.to===id).map(edge=>({...edge,direction:edge.from===id?'out':'in'}));
 const scenes=[...new Set([...checks.map(check=>check.scene),...dependencies.flatMap(edge=>edge.scenes||[])].filter(Boolean))];
 const gaps=[];
 if(!checks.length)gaps.push('没有直接登记的检查');
 if(!dependencies.length)gaps.push('没有登记的依赖关系');
 if(!documents.some(doc=>doc.kind==='plan'&&doc.state==='available'))gaps.push('没有可读的模块路线图');
 const ownership=matchNodeModule(node);
 const launch=['core.launch','desktop.main','ui.entry','workspace.entry','workspace.canvas','hub.entry'].includes(id)?snapshot.launch??null:null;
 return {node,module:node.module||ownership.module,moduleTitle:node.moduleTitle||ownership.moduleTitle,editions:node.editions||ownership.editions,checks,dependencies,documents,gaps,scenes,launch,buildId:snapshot.buildId,
  snapshot:snapshot.snapshot??{state:'pass',checkedAt:snapshot.checkedAt}};
}
