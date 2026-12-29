import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {currentSnapshot,reviewDigest,reviewList} from './cultivation-review.mjs';
import {assessQuality} from './node-quality.mjs';
import {parentPort,workerData} from 'node:worker_threads';
import {recordWorkspace,scanWorkspace} from './live-workspace.mjs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {liveSession,screenShot,watchLive,describeReload} from './live.mjs';
import {collectDaily,dailyReference} from './daily-probe.mjs';
import {dailyApplies,dailySummary,noDaily,safeDaily} from './daily-evidence.mjs';
import {snapshotFile,dataDir,profileDir} from './desktop-status.mjs';
import {coordinatedReplay,recordReplay} from './link-queue.mjs';
import {replayScope,changeNotice,finishReplay,publishOrphanedCollected} from './link-publication.mjs';
import {changedFiles} from './workspace-impact.mjs';
import {readLinkSummary,linkFacts} from './link-status.mjs';
import {readSystemErrorPage} from './system-error-records.mjs';
import {desktopShortcut,diskBuild,hash,launchStatus,resourceStatus,sameBuild,samePath,validBuild} from './launch-status.mjs';
import {debug,desktop,osRoot,project,projectFiles,rel,root,sameSources,sha,simulator,sourceIdentity} from './project-sources.mjs';
import {observationVersion,verifyEvidence,snapshotEvidence} from './evidence.mjs';
import {queryConsensus} from './knowledge-links.mjs';
import {moduleRecord} from './module-ledger.mjs';
import {snapshotSchema} from './snapshot.mjs';
import {collectFileStaticRefs,linkAssetFile,linkWeb,resolveStaticReference,verifyEditionIntegrity} from '../Core/tools/stage-edition.mjs';
import editionApi from '../../核心/OS/Client/Desktop/host/edition.cjs';
import faults from './replay-cases.cjs';
import {HUB_ZONES,zoneOfNode} from './zones.mjs';
import {buildCodeCity} from './code-city.mjs';
import {cityIndex} from './city-index.mjs';
import {workspaceBindings,projectAtlas,topologyMarkdown} from './project-atlas.mjs';
import {buildSubsystemCatalog,planSmartVerification} from './subsystem-index.mjs';
import {analyzeBlindSpots,diagnoseRuntimeHealth} from './runtime-health.mjs';

const {buildModuleMatcher,listEditions,loadRegistry,resolveEdition}=editionApi;
const editionsDir=()=>project('中枢/Core/editions');
const moduleMatcher=()=>buildModuleMatcher(editionsDir());

const exeName='Aieyra OS.exe';
const hubFile=fileURLToPath(import.meta.url);
const runsDir=()=>path.join(dataDir(),'runs');
const reading=file=>fs.readFileSync(file,'utf8');
const json=file=>JSON.parse(reading(file));
const idPattern=/^[a-z][a-z0-9.-]*$/;
const javascript=/\.[cm]?js$/i;
const UNSAFE_OUTPUT_PREFIX=/^(?:[\\/]{2}|[\\/]\?\?(?:[\\/]|$))/;

// Match the graphical launcher. An inherited demo or workdir could select
// another project's conversation. Windows environment names ignore case.
export function homeResetEnvironment(source=process.env){
 const env={};
 for(const [key,value] of Object.entries(source)){
  if(!['AIEYRA_ROOT','AIEYRA_WORKDIR','AIEYRA_FOREGROUND_DEMO'].includes(key.toUpperCase()))env[key]=value;
 }
 env.AIEYRA_ROOT=project(osRoot);
 return env;
}

export function assertOrdinaryOutputPath(target,label='输出路径'){
 if(typeof target!=='string'||!target.trim()||/[\x00-\x1f\x7f]/.test(target)||UNSAFE_OUTPUT_PREFIX.test(target)||target.replaceAll('\\','/').split('/').includes('..')){
  throw Error(`${label}无效或包含越界/设备前缀`);
 }
 const resolved=path.resolve(target);
 const dir=path.dirname(resolved);
 const ancestors=[];
 for(let cur=dir;;cur=path.dirname(cur)){
  ancestors.push(cur);
  if(path.dirname(cur)===cur)break;
 }
 for(let i=ancestors.length-1;i>=0;i--){
  const st=fs.lstatSync(ancestors[i],{bigint:true,throwIfNoEntry:false});
  if(!st)break;
  if(st.isSymbolicLink()||!st.isDirectory())throw Error(`${label}父目录不能经过符号链接`);
 }
 const leaf=fs.lstatSync(resolved,{bigint:true,throwIfNoEntry:false});
 if(leaf&&(leaf.isSymbolicLink()||!leaf.isFile()||leaf.nlink>1n))throw Error(`${label}不能指向符号链接、硬链接或非常规文件`);
 return resolved;
}

export function writeAtomicOrdinaryFile(target,content){
 const resolved=assertOrdinaryOutputPath(target,'输出文件');
 const dir=path.dirname(resolved);
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const dirStat=fs.lstatSync(dir,{bigint:true});
 if(dirStat.isSymbolicLink()||!dirStat.isDirectory())throw Error('输出目录不能经过符号链接');
 const tmp=`${resolved}.${randomUUID()}.tmp`;
 let fd=null;
 try{
  fd=fs.openSync(tmp,'wx',0o600);
  fs.writeFileSync(fd,content);
  fs.fsyncSync(fd);
  fs.closeSync(fd);fd=null;
  const leaf=fs.lstatSync(resolved,{bigint:true,throwIfNoEntry:false});
  if(leaf&&(leaf.isSymbolicLink()||!leaf.isFile()||leaf.nlink>1n))throw Error('输出文件不能指向符号链接、硬链接或非常规文件');
  fs.renameSync(tmp,resolved);
 }finally{
  if(fd!==null)try{fs.closeSync(fd);}catch{}
  try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}
 }
 return resolved;
}

export function isSafeKbSpecDoc(kbRoot,resolvedDoc){
 if(!resolvedDoc)return false;
 try{
  const st=fs.lstatSync(resolvedDoc,{bigint:true});
  if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)return false;
  const realRel=path.relative(fs.realpathSync(kbRoot),fs.realpathSync(resolvedDoc));
  return !!realRel&&!realRel.startsWith('..')&&!path.isAbsolute(realRel);
 }catch{return false;}
}
const goInputs=['GoFiles','CgoFiles','CFiles','CXXFiles','MFiles','HFiles','FFiles','SFiles','SwigFiles','SwigCXXFiles','SysoFiles','EmbedFiles'];
const nodeRef=(file,line)=>({file,line,url:pathToFileURL(project(file)).href});
const split=value=>value?value.split(/\s*,\s*/).filter(Boolean):[];

export function findNodes(graph,value){
 const query=(value||'').toLowerCase(),matchModule=moduleMatcher();
 return Object.values(graph.nodes).filter(n=>{
  const own=matchModule(n);
  return [n.id,n.label,n.target,n.source.file,own.module||'',own.moduleTitle||'',...own.editions].some(s=>s.toLowerCase().includes(query));
 }).map(n=>({...n,...matchModule(n)}));
}

// These probes send their import() expressions to the desktop renderer via
// wire.evaluate, view or a serialized entry function. The host's require()
// calls remain relative to the original CJS module.
const rendererProbes=new Set(['contact-lab','foundation','neural-energy','neural-load','reading','reading-history',
 'reading-scales','reading-attachments'].map(name=>'中枢/AIDEBUG/'+name+'.cjs'));

function graphReference(file,ref,lookup){
 // The local gateway is instantiated by Electron's host outside wire.evaluate.
 const hostImport=file==='中枢/AIDEBUG/foundation.cjs'&&ref.raw.startsWith('../Agent/');
 const base=ref.kind==='dynamic'&&!hostImport&&rendererProbes.has(file)?desktop+'/ui/index.html':file;
 const result=resolveStaticReference(base,ref,lookup);
 if(!result)return null;
 if(base!==file)result.base=base;
 // Resolve relative package directories using Node's CJS rules, without
 // loading any code or admitting a path outside the current checkout.
 if(ref.kind==='require'&&!result.available&&!result.to.startsWith('../')&&result.to!=='..'&&
    lookup.hasFile(result.to+'/package.json')){
  try{
   const entry=rel(createRequire(project(file)).resolve(ref.raw));
   if(entry.startsWith(result.to+'/')&&lookup.hasFile(entry))return {to:entry,available:true};
  }catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
 }
 return result;
}

let graphCache=null;
function statSig(file){
 try{
  const st=fs.statSync(file);
  return st.isFile()?`${st.mtimeMs}:${st.size}`:'dir';
 }catch{return 'missing';}
}
function cloneGraph(graph){
 const copy=structuredClone(graph);
 copy.nodes=Object.assign(Object.create(null),copy.nodes);
 copy.checks=Object.assign(Object.create(null),copy.checks);
 return copy;
}
function graphFingerprint(files,routeFile,extraPaths=[]){
 const parts=new Array(files.length+1+extraPaths.length);
 for(let i=0;i<files.length;i++)parts[i]=files[i]+'|'+statSig(files[i]);
 parts[files.length]=routeFile+'|'+statSig(routeFile);
 for(let i=0;i<extraPaths.length;i++)parts[files.length+1+i]=extraPaths[i]+'|'+statSig(extraPaths[i]);
 return parts.join('\n');
}

export function buildGraph(){
 const auxiliary=['中枢/impact.mjs','核心/eyra.cjs','核心/main.cjs','核心/prepare-runtime.cjs',
  '核心/workspace.cjs',osRoot+'/scripts/neural-load.mjs'].map(project).filter(file=>fs.existsSync(file));
 const files=[...new Set([...projectFiles(),...auxiliary])],listed=new Set(files.map(rel));
 const routeFile=project(linkAssetFile);
 if(graphCache&&graphCache.fp===graphFingerprint(files,routeFile,graphCache.extraPaths)){
  return cloneGraph(graphCache.graph);
 }
 const workspace=workspaceBindings();
 const directoryRefs=[];
 const nodes=Object.create(null),checks=Object.create(null),edges=[],specs=[],imports=[],notes=[],problems=[];
 const specIds=new Set();
 const extraPaths=new Set();
 const linkRoutes=fs.existsSync(routeFile)?json(routeFile):{};
 const lookup={
  linkRoutes,
  hasFile:name=>listed.has(name)||fs.statSync(project(name),{throwIfNoEntry:false})?.isFile(),
  hasDirectory:name=>fs.statSync(project(name),{throwIfNoEntry:false})?.isDirectory(),
 };
 const orphan=(file,line,message)=>problems.push({...nodeRef(file,line),message});
 for(const full of files){
  const file=rel(full);
  const layer=auxiliary.includes(full)?'prototype':file.startsWith('中枢/Core/tools/')?'build':
   file.startsWith('中枢/AIDEBUG/')||file.startsWith('中枢/Agent/')?'diagnostic':'product';
  const parseImports=!file.includes('/vendor/')&&!file.includes('/product/runtime/')&&
   !/\/test[s]?\//.test(file)&&!/[.-]test\.[cm]?js$/.test(file)&&!file.startsWith(debug+'/');
  const code=reading(full);
  workspace.scan(file,code);
  for(const match of code.matchAll(/^[ \t]*(?:\/\/|\/\*|<!--|\*|#)\s*AI-(NODE|CHAIN|CHECK|SPEC):[ \t]*(.+?)(?:\s*(?:\*\/|-->))?\s*$/gm)){
   const [,type,value]=match,[part,description,target,linked]=value.split(/\s+\|\s+/);
   const line=code.slice(0,match.index).split('\n').length,source=nodeRef(file,line);
   if(type==='SPEC'){
    const docRel=String(target||'').replace(/^知识库\//,'').split('#')[0].trim();
    const resolvedDoc=docRel?project('中枢/AIDEBUG/知识库/'+docRel):'';
    if(resolvedDoc)extraPaths.add(resolvedDoc);
    const kbDir=project('中枢/AIDEBUG/知识库');
    const linked=resolvedDoc&&path.relative(kbDir,resolvedDoc);
    const valid=!!(idPattern.test(part)&&description&&linked&&!linked.startsWith('..'+path.sep)&&!path.isAbsolute(linked)&&
     linked.endsWith('.md')&&!specIds.has(part)&&isSafeKbSpecDoc(kbDir,resolvedDoc));
    specIds.add(part);
    specs.push({id:part,rule:description,doc:docRel,valid,source});
    if(!valid)orphan(file,line,'AI-SPEC 路标重复、断链或格式无效：'+part+' → '+(target||'缺失文档'));
    continue;
   }
   if(type==='NODE'){
    if(!idPattern.test(part)||!description||!target||nodes[part]){orphan(file,line,'无效或重复的节点：'+part);continue;}
    nodes[part]={id:part,label:description,target,checks:split(linked),source};
   }else if(type==='CHAIN'){
    const [from,to,...remaining]=part.split(/\s+->\s+/);
    if(!idPattern.test(from)||!idPattern.test(to)||remaining.length||!description){orphan(file,line,'无效的连接：'+part);continue;}
    edges.push({from,to,binding:description,scenes:split(target),checks:split(linked),source,status:'declared'});
   }else{
    if(!idPattern.test(part)||!['chain','function','maintenance','ui','motion','visual'].includes(description)||
     !['blocking','high','medium','low'].includes(target)||checks[part]){orphan(file,line,'无效或重复的检查：'+part);continue;}
    checks[part]={id:part,scene:part.split('.')[0],dimension:description,risk:target,source};
   }
  }
  if(parseImports&&(javascript.test(file)||file.endsWith('.html')||file.endsWith('.css'))){
   const refs=collectFileStaticRefs(file,code,{
    includeDynamic:true,
    includeConditional:true,
    includePreloads:file.startsWith(desktop+'/host/'),
    onSyntaxError:error=>notes.push({file,line:error.loc?.line||1,message:'静态解析未覆盖：'+error.message}),
   });
   for(const ref of refs){
    const result=graphReference(file,ref,lookup);
    if(!result)continue;
    const list=result.directory?directoryRefs:imports;
    list.push({from:file,...result,layer,kind:ref.kind,names:ref.names,line:ref.line});
   }
  }
 }
 for(const [route,file] of Object.entries(linkRoutes)){
  extraPaths.add(project(file));
  if(!route.startsWith('/')||!fs.existsSync(project(file))||!fs.statSync(project(file)).isFile())
   orphan(rel(routeFile),1,'Link 资源映射不存在：'+route+' → '+file);
 }
 const liveRoots=[
  desktop+'/ui/index.html',
  desktop+'/host/main.cjs',
  ...[linkWeb+'index.html'].filter(file=>listed.has(file)),
  ...['conversation.html','extension.html','extension-rail.html','eyra-presence.html','folded-overlay.html','hub-window.html','module-background.html','page-dialog.html','settings-window.html','surface-menu.html','tooltip.html','window-shell.html']
   .map(name=>desktop+'/ui/'+name)
   .filter(file=>listed.has(file)),
 ];
 const out=groupBy(imports,row=>row.from);
 const reachable=new Set(liveRoots),queue=[...liveRoots];
 while(queue.length)for(const edge of out.get(queue.shift())||[])if(edge.available&&!reachable.has(edge.to)){reachable.add(edge.to);queue.push(edge.to);}
 for(const edge of edges){
  if(!nodes[edge.from]||!nodes[edge.to]){
   edge.status='broken';orphan(edge.source.file,edge.source.line,'连接缺少端点：'+edge.from+' → '+edge.to);
  }
  for(const scene of edge.scenes){
   if(!Object.values(checks).some(row=>row.scene===scene))orphan(edge.source.file,edge.source.line,'连接未登记实测场景：'+scene);
  }
  for(const id of edge.checks){
   if(!checks[id]||!edge.scenes.includes(checks[id].scene))orphan(edge.source.file,edge.source.line,'连接指向未登记或不同场景的检查：'+id);
  }
 }
 for(const node of Object.values(nodes))for(const id of node.checks)
  if(!checks[id])orphan(node.source.file,node.source.line,'节点指向不存在的检查：'+id);
 for(const note of notes)if(reachable.has(note.file))orphan(note.file,note.line,'桌面入口依赖无法解析：'+note.message);
 for(const edge of imports)
  if(reachable.has(edge.from)&&edge.to.startsWith(simulator+'/'))orphan(edge.from,edge.line,'研发 OS 不能依赖独立模拟实验室：'+edge.to);
 const unresolved=[...imports,...directoryRefs].filter(edge=>!edge.available&&reachable.has(edge.from));
 const {rows:workspaceRPC,problems:rpcProblems}=workspace.finish();
 for(const {file,line,message} of rpcProblems)orphan(file,line,message);
 const result={schema:'aieyra.hub.map/1',root,nodes,edges,checks,specs,imports,directoryRefs,liveRoots,reachable:[...reachable],unresolved,problems,notes,workspaceRPC};
 const extras=[...extraPaths].sort();
 graphCache={fp:graphFingerprint(files,routeFile,extras),extraPaths:extras,graph:result};
 return cloneGraph(result);
}

function groupBy(rows,key){
 const groups=new Map();
 for(const row of rows){const id=key(row),found=groups.get(id)||[];found.push(row);groups.set(id,found);}
 return groups;
}
export function traverse(graph,start,reverse=false){
 const rows=[],seen=new Set(start),pending=[...start];
 const outgoing=groupBy(graph.edges,edge=>reverse?edge.to:edge.from);
 while(pending.length)for(const edge of outgoing.get(pending.shift())||[]){
  rows.push(edge);
  const id=reverse?edge.from:edge.to;
  if(!seen.has(id)){seen.add(id);pending.push(id);}
 }
 return {ids:[...seen],edges:rows};
}
// AI-SPEC: audit.impact-reachability | 直接调用与实际入口分开统计；未达不等于无人使用 | 知识库/共识/模块/M08-中枢双区与AIDEBUG治理.md
export function staticImpact(graph,file){
 const reverse=groupBy(graph.imports.filter(row=>row.available),row=>row.to);
 const reachable=new Set(graph.reachable),seen=new Set([file]),queue=[file],visited=[];
 while(queue.length)for(const edge of reverse.get(queue.shift())||[]){
  visited.push({...edge,reachable:reachable.has(edge.from),source:nodeRef(edge.from,edge.line)});
  if(!seen.has(edge.from)){seen.add(edge.from);queue.push(edge.from);}
 }
 return {direct:visited.filter(row=>row.to===file),activeEntries:graph.liveRoots.filter(entry=>seen.has(entry)),potential:visited};
}

const goPlatformOf=platform=>platform==='win32'?'windows':platform;
const goArchOf=arch=>({x64:'amd64',ia32:'386',arm64:'arm64'}[arch]||arch);
function parseGoVersion(text){
 const m=String(text||'').match(/(?:^|go)(\d+)\.(\d+)(?:\.(\d+))?/);
 return m?[Number(m[1]),Number(m[2]),Number(m[3]||0)]:null;
}
function compareGoVersion(a,b){
 for(let i=0;i<3;i++)if((a[i]||0)!==(b[i]||0))return (a[i]||0)-(b[i]||0);
 return 0;
}
function readRequiredGoVersion(modFile){
 try{
  const m=fs.readFileSync(modFile,'utf8').match(/^go\s+(\d+\.\d+(?:\.\d+)?)/m);
  return m?parseGoVersion(m[1]):null;
 }catch{return null;}
}
export function goBuildTags(edition='research',dir=editionsDir()){
 try{
  const resolved=resolveEdition(edition,dir);
  const modules=resolved?.modules||[];
  if(Array.isArray(modules)&&!modules.includes('official-programs'))return ['-tags=aieyra_no_official_programs'];
 }catch{}
 return [];
}
export function sanitizeGoError(raw){
 const first=String(raw||'').split(/\r?\n/).map(line=>line.trim()).find(Boolean)||'无法读取 Go 构建输入';
 const redacted=first
  .replace(/[A-Za-z]:[\\/][^\s)"'<>|]+/g,'<local-path>')
  .replace(/\\\\[^\s)"'<>|]+/g,'<local-path>')
  .replace(/\/(?:home|Users|mnt|tmp|var|opt)\/[^\s)"'<>|:]+/g,'<local-path>');
 return redacted.length>220?redacted.slice(0,217)+'...':redacted;
}
export function findHealthyGoToolchain({modCache,platform=process.platform,arch=process.arch,minVersion=null}={}){
 if(!modCache)return null;
 const folder=path.join(modCache,'golang.org');
 if(!fs.existsSync(folder))return null;
 const goOS=goPlatformOf(platform),goArch=goArchOf(arch),bin=goOS==='windows'?'go.exe':'go';
 const min=typeof minVersion==='string'?parseGoVersion(minVersion):minVersion;
 const candidates=[];
 for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
  if(!entry.isDirectory())continue;
  const m=entry.name.match(/^toolchain@v0\.0\.1-go(\d+\.\d+(?:\.\d+)?)\.([^.-]+)-([^.-]+)$/);
  if(!m||m[2]!==goOS||m[3]!==goArch)continue;
  const parsed=parseGoVersion(m[1]);
  if(!parsed||(min&&compareGoVersion(parsed,min)<0))continue;
  const dir=path.join(folder,entry.name);
  if(!fs.existsSync(path.join(dir,'VERSION')))continue;
  if(!fs.existsSync(path.join(dir,'src','bufio')))continue;
  if(!fs.existsSync(path.join(dir,'bin',bin)))continue;
  candidates.push({version:'go'+m[1],parsed,dir,bin:path.join(dir,'bin',bin)});
 }
 candidates.sort((a,b)=>compareGoVersion(a.parsed,b.parsed));
 return candidates[0]||null;
}

export function goMap(options={}){
 const target='./cmd/aieyra-os',cwd=options.cwd||project('中枢/Core');
 const spawn=options.spawn||spawnSync,env=options.env||process.env;
 const platform=options.platform||process.platform,arch=options.arch||process.arch;
 const tags=options.tags??goBuildTags(options.edition||'research');
 const fields=['Dir','ImportPath','Imports','Module',...goInputs];
 const listArgs=['list','-mod=readonly','-trimpath',...tags,'-deps','-json='+fields.join(','),target];
 const baseEnv={...env,GOMAXPROCS:'1',GOFLAGS:'-p=1',GOPROXY:'off'};
 let result=spawn('go',listArgs,{
  cwd,windowsHide:true,encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,
  env:baseEnv
 });
 const brokenToolchain=result.status!==0&&/(?:is not in std|no such tool|cannot find GOROOT|toolchain)/i.test(result.stderr||'');
 const pinnedToolchain=!!(env.GOTOOLCHAIN&&env.GOTOOLCHAIN!=='auto');
 if(brokenToolchain&&!pinnedToolchain){
  let cache=options.modCache||env.GOMODCACHE||'';
  if(!cache){
   const envRes=spawn('go',['env','GOMODCACHE'],{
    cwd,windowsHide:true,encoding:'utf8',timeout:5000,
    env:{...baseEnv,GOTOOLCHAIN:'local'}
   });
   if(envRes.status===0)cache=(envRes.stdout||'').trim();
  }
  const minVersion=options.minVersion??readRequiredGoVersion(path.join(cwd,'go.mod'));
  const fallback=findHealthyGoToolchain({modCache:cache,platform,arch,minVersion});
  if(fallback){
   result=spawn(fallback.bin,listArgs,{
    cwd,windowsHide:true,encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,
    env:{...baseEnv,GOROOT:fallback.dir,GOTOOLCHAIN:'local'}
   });
  }
 }
 if(result.status!==0)return {target,packages:[],error:sanitizeGoError(result.error?.message||result.stderr||'无法读取 Go 构建输入')};
 const rawStdout=String(result.stdout||'').trim();
 if(!rawStdout)return {target,packages:[],error:'Go 构建输入输出为空'};
 const packages=[],inputs=new Set(),inside=file=>file&&rel(file)!==''&&!rel(file).startsWith('../')&&!path.isAbsolute(rel(file));
 for(const item of rawStdout.split(/\r?\n(?=\{)/).map(value=>JSON.parse(value))){
  if(!item.Module||!inside(item.Dir))continue;
  const files=goInputs.flatMap(key=>(item[key]||[]).map(file=>rel(path.join(item.Dir,file))));
  for(const file of files)inputs.add(file);
  for(const mod of [item.Module.GoMod,item.Module.Replace?.GoMod]){
   if(!inside(mod))continue;
   inputs.add(rel(mod));
   const sum=mod.slice(0,-3)+'sum';
   if(fs.existsSync(sum))inputs.add(rel(sum));
  }
  // An embedded .go resource is a build input but not a member of this package.
  const compiledGo=[...(item.GoFiles||[]),...(item.CgoFiles||[])].map(file=>rel(path.join(item.Dir,file)));
  packages.push({id:item.ImportPath,files,compiledGo,imports:item.Imports||[]});
 }
 const entry=packages.at(-1);
 if(!entry?.id.endsWith('/assembly/cmd/aieyra-os'))return {target,packages,error:'未追到中枢 Core 启动包'};
 // 使用 build.ps1 的输入顺序和清单格式，才能与 EXE 内的摘要比较。
 const digest=sha([...inputs].sort().map(file=>hash(project(file)).toUpperCase()+'  '+file).join('\n'));
 return {target,entry:entry.id,inputs:inputs.size,digest,packages};
}

export function readCityGraph(graph=buildGraph()){
 return buildCodeCity({graph,go:goMap()});
}

function compareFinishedTime(a,b){
 const ta=typeof a==='string'?Date.parse(a):NaN;
 const tb=typeof b==='string'?Date.parse(b):NaN;
 if(Number.isFinite(ta)&&Number.isFinite(tb)&&ta!==tb)return ta-tb;
 return String(a||'').localeCompare(String(b||''));
}

function savedEvidence(since=0){
 const folder=runsDir();
 if(!fs.existsSync(folder))return [];
 return fs.readdirSync(folder,{withFileTypes:true}).filter(e=>e.isDirectory())
  .map(e=>path.join(folder,e.name)).filter(dir=>{
   if(!since)return ['identity.json','observation.json'].some(file=>fs.existsSync(path.join(dir,file)));
   const idStat=fs.statSync(path.join(dir,'identity.json'),{throwIfNoEntry:false});
   const obsStat=fs.statSync(path.join(dir,'observation.json'),{throwIfNoEntry:false});
   if(idStat?.mtimeMs>=since||obsStat?.mtimeMs>=since)return true;
   if(obsStat||idStat){
    const dirStat=fs.statSync(dir,{throwIfNoEntry:false});
    if(dirStat?.mtimeMs>=since)return true;
   }
   return false;
  });
}
const buildOf=disk=>disk.build??{build_id:'unknown',version:'',built_at:null,source_digest:null};
function readBuild(exe){
 const info=spawnSync(exe,['-build-info'],{cwd:root,windowsHide:true,encoding:'utf8',timeout:10000});
 if(info.status!==0)throw Error('无法读取研发 EXE 的构建身份：'+(info.error?.message||info.stderr?.trim()||info.status));
 const build=JSON.parse(info.stdout);
 if(!validBuild(build))throw Error('EXE 未写入有效的构建身份');
 return build;
}
import {verification,nextCheck} from './verification.mjs';
const levels={chain:'代码与链路',function:'功能与恢复',maintenance:'可维护性',ui:'界面完整性',motion:'动效与性能',visual:'视觉品质'};
const risksOrder={blocking:0,high:1,medium:2,low:3};
function rate(rows){
 return Object.entries(levels).map(([dimension,label])=>{
  const v=verification(rows.filter(row=>row.dimension===dimension));
  return {dimension,label,applicable:v.total,...v};
 });
}

function readReplays(graph,paths,current,disk,resources,selection){
 const {evidence,evidenceErrors}=selection??{evidence:[],evidenceErrors:[]};
 if(!selection)for(const file of paths)try{evidence.push(verifyEvidence(path.resolve(file),current,disk,resources));}
 catch(error){evidenceErrors.push({file,message:error.message});}
 const runs=evidence.flatMap(({dir,data,meta,reasons})=>{
  const replays=data.report.replays?.length?data.report.replays:meta.scene?[{id:path.basename(dir),scene:meta.scene,fault:meta.fault,checks:[]}]:[];
   const observation=pathToFileURL(path.join(dir,'observation.json')).href,trace=pathToFileURL(path.join(dir,'trace.jsonl')).href;
  return replays.map(replay=>({...replay,dir,reasons,build:meta.build,finished:meta.finished,files:data.files||{},
    observation,trace,probePassed:data.passed&&(!Object.hasOwn(meta,'probeExit')||meta.probeExit===0),
   shutdownError:data.report.shutdown?.error||null,probeError:data.passed&&(!Object.hasOwn(meta,'probeExit')||meta.probeExit===0)?null:JSON.stringify(data.report.error||data.report.failures||'回放未完成')}));
 });
 runs.sort((a,b)=>compareFinishedTime(a.finished,b.finished));
 const last=Object.create(null),faults=Object.create(null);
 for(const run of runs){
  const group=run.fault?faults:last,key=run.fault?run.scene+':'+run.fault:run.scene;
  // A later run of a different candidate cannot supersede current evidence.
  if(!group[key]||group[key].reasons.length||!run.reasons.length)group[key]=run;
 }
 const rows=Object.values(graph.checks).map(check=>{
  const run=last[check.scene],record=run?.checks.find(r=>r.id===check.id);
  const status=!run?'unknown':run.reasons.length?'expired':record?.status==='fail'?'fail':run.shutdownError||!run.firstBreak&&!run.probePassed?'blocked':record?.status||(!run.probePassed?'blocked':'unknown');
  const stops=record?.detail||(run?.firstBreak&&run.firstBreak!==check.id&&!record?'未执行，前序停在 '+run.firstBreak:null);
  const files=new Set();
  function screenshots(value){
   if(typeof value==='string'&&value.endsWith('.png')&&Object.hasOwn(run.files,value))files.add(value);
   else if(value&&typeof value==='object')for(const child of Object.values(value))screenshots(child);
  }
  if(run)screenshots(record?.value);
  return {...check,status,observedState:record?.status,run:run?.id??null,firstBreak:run?.firstBreak??null,
   detail:run?.reasons.join('；')||stops||run?.shutdownError||(!run?.firstBreak?run?.probeError:null)||null,
   captures:[...files].map(name=>({name,url:pathToFileURL(path.join(run.dir,'captures',name)).href})),actions:record?.actions||[],
    basis:run?'isolated-window':'registered',observation:run?.observation??null,trace:run?.trace??null,
    finished:run?.finished??null,result:record?.value??null,
    phase:record?.phase??null,failureSource:record?.source??null,durationMs:record?.durationMs??null};
 });
 return {rows,evidenceErrors,last,faults};
}
function summarize(graph,paths,exe,{go=goMap(),disk=diskBuild(exe),current=sourceIdentity(),selection,editionIntegrity}={}){
 const build=buildOf(disk),resources=resourceStatus(build,current.runtime,disk);
 const {rows,evidenceErrors,last,faults}=readReplays(graph,paths,current,disk,resources,selection);
 const coreMatch=go.digest===build.source_digest;
 const edCheck=editionIntegrity??(()=>{
  try{return verifyEditionIntegrity(root);}
  catch(error){return {ok:false,issues:[error.message],editions:[]};}
 })();
 const staticChecks=[
  {id:'map.disk-build',dimension:'chain',risk:'high',status:disk.state,
   source:nodeRef('中枢/Core/build.ps1',1),detail:disk.detail},
  {id:'map.core-build',dimension:'chain',risk:'high',status:go.skipped?'unknown':go.error||!build.source_digest?'blocked':coreMatch?'pass':'fail',
   source:nodeRef('中枢/Core/build.ps1',1),detail:go.skipped?'只读查询未执行 Go 工具链扫描':go.error||(!build.source_digest?'没有与磁盘 EXE 匹配的构建身份':null)||(coreMatch?go.packages.length+' 个本地 Go 包、'+go.inputs+' 个构建输入与 EXE 一致':'当前 EXE 和中枢 Core 构建输入不一致')},
  {id:'map.runtime-build',dimension:'chain',risk:'high',status:resources.state==='match'?'pass':resources.state==='mismatch'?'fail':'blocked',
   source:nodeRef('中枢/Core/build.ps1',1),detail:resources.detail},
  {id:'map.bindings',dimension:'maintenance',risk:'medium',status:graph.problems.length?'fail':'pass',
   source:nodeRef('中枢/AIDEBUG/hub.mjs',1),detail:graph.problems.length?graph.problems.length+' 条登记有问题':'已登记端点和检查编号一致；不代表未登记的代码已审查'},
  {id:'edition.integrity',dimension:'chain',risk:'high',status:edCheck.skipped?'unknown':edCheck.ok?'pass':'fail',
   source:nodeRef('中枢/Core/editions/modules.json',1),
   detail:edCheck.skipped?'只读查询未重扫版本配方':edCheck.ok
    ?`已核验 ${edCheck.editions.length} 个版本配方（${edCheck.editions.map(e=>`${e.id}:${e.modules}模块`).join('，')}），模块依赖与静态边界完整`
    :edCheck.issues.slice(0,3).join('；')}
 ];
 rows.push(...staticChecks.map(row=>({...row,basis:'static',scene:null,captures:[],actions:[]})));
 return {...aggregate(graph,rows),build,disk,current,go,resources,editionIntegrity:edCheck,evidenceErrors,
  runs:[...Object.values(last),...Object.values(faults)].map(runInfo)};
}
const runInfo=r=>({id:r.id,scene:r.scene,fault:r.fault,reasons:r.reasons,firstBreak:r.firstBreak,build:r.build,finished:r.finished,
 observation:r.observation,trace:r.trace,checks:r.checks.map(v=>({id:v.id,status:v.status,detail:v.detail,actions:v.actions||[]}))});
function aggregate(graph,rows){
 const risks=rows.filter(row=>row.status==='fail'||(row.risk==='blocking'||row.risk==='high')&&!['pass','na'].includes(row.status))
  .sort((a,b)=>(a.status==='fail'?0:1)-(b.status==='fail'?0:1)||risksOrder[a.risk]-risksOrder[b.risk]);
 const nodeRatings=Object.fromEntries(Object.values(graph.nodes).map(node=>[node.id,rate(rows.filter(row=>
   checkIds(node).includes(row.id))).filter(r=>r.applicable)]));
 const byID=Object.fromEntries(rows.map(row=>[row.id,row.status]));
 const edges=graph.edges.map(edge=>{
  const states=edge.checks.map(id=>byID[id]);
  return {...edge,status:edge.status==='broken'?'broken':states.includes('fail')?'fail':
   states.length&&states.every(state=>state==='pass')?'observed':states.includes('expired')?'expired':'declared'};
 });
 return {...graph,edges,rows,ratings:rate(rows),nodeRatings,risks};
}
// Only re-verify completed ordinary runs newer than the published collection.
// Never execute a probe, rating command or Go tool inside the desktop worker.
function recentEvidence(published){
 const since=published.evidenceSince||Date.parse(published.checkedAt);
 return Number.isFinite(since)&&since>0?savedEvidence(since):[];
}
function mergeEvidence(graph,paths,published,current,disk){
 const build=buildOf(disk),resources=resourceStatus(build,current.runtime,disk);
 const {rows,last,evidenceErrors}=readReplays(graph,paths,current,disk,resources);
 const updates=rows.filter(r=>last[r.scene]&&!last[r.scene].reasons.length&&
  (published.checkRows[r.id]?.state==='expired'||!published.checkRows[r.id]?.finished||
   compareFinishedTime(r.finished,published.checkRows[r.id].finished)>0));
 const changed=new Map(updates.map(r=>[r.id,r]));
 const previous=Object.values(published.checkRows).map(row=>changed.get(row.id)||{
  ...row,status:row.state,basis:row.source,source:row.definedAt,
  dimension:row.dimension??graph.checks[row.id]?.dimension,risk:row.risk??graph.checks[row.id]?.risk,
 });
 const refreshed=changed.size?desktopStatus({...aggregate(graph,previous),build,disk,current,resources,
  problems:graph.problems,evidenceErrors:[]}):null;
 return {...published,...refreshed,checkedAt:published.checkedAt,mapIssues:published.mapIssues+evidenceErrors.length,
  incoming:{checks:changed.size,scenes:[...new Set(updates.map(row=>row.scene))],errors:evidenceErrors.length}};
}
export function workingView(options){
 const read=()=>scanWorkspace(options,{buildGraph,networkOf,recentEvidence,mergeEvidence});
 try{return read();}catch(error){
  if(error.code!=='SOURCE_CHANGED')throw error;
  return read();
 }
}
const checkIds=node=>[...node.checks,...(node.id==='core.launch'?['map.disk-build','map.core-build','map.runtime-build']:node.id==='hub.engine'?['map.bindings','edition.integrity']:[])];
const overallState=states=>['fail','blocked','expired'].find(state=>states.includes(state))||
 (states.length&&states.every(state=>state==='pass')?'pass':'unknown');

const readDaily=(exe,live,disk,runtime)=>collectDaily({live,disk,runtime,
 sense:()=>liveSession(exe,project(osRoot),{operation:'sense',expected:live})});
function checkScope(graph,applies){
 return Object.values(graph.nodes).filter(n=>n.checks.some(id=>applies(id,graph.checks[id]))).map(n=>n.id);
}
function compareDaily(data,scene,nodes=Object.keys(data.nodes)){
 return dailyReference({buildId:data.disk?.build?.build_id,runtime:data.current?.runtime,nodes,scene,
  stable:data.disk?.state==='pass'&&data.resources?.state==='match'});
}
const lastCheck=daily=>'上次核对 · '+dailySummary(daily)+'。仅对照同页操作，测试结论独立。';

async function replay(scene,{exe,output,fault,allowNetwork=false,extraEnv={},ticket}){
 const graph=buildGraph();
 if(!allowNetwork&&!Object.values(graph.checks).some(row=>row.scene===scene))throw Error('场景未登记：'+scene);
 const expectation=fault===undefined?null:Object.hasOwn(faults[scene]??{},fault)?faults[scene][fault]:null;
 if(fault!==undefined&&!expectation)throw Error('未知故障样本');
 const disk=diskBuild(exe),binarySHA=disk.binarySHA;
 if(!binarySHA||!allowNetwork&&disk.state!=='pass'&&disk.code!=='receipt-missing')
  throw Error(disk.detail+'，未启动隔离窗口。');
 const filesBefore={},embedded=readBuild(exe),before=sourceIdentity(filesBefore);
 if(!allowNetwork&&(binarySHA!==hash(exe)||disk.build&&!sameBuild(disk.build,embedded)))
  throw Error('磁盘 EXE 与发布收据的构建身份不一致，未启动隔离窗口。');
 const build={...embedded,runtime:embedded.runtime_digest||disk.build?.runtime,resourceBasis:embedded.runtime_digest?'binary':disk.build?.resourceBasis};
 const integrity=resourceStatus(build,before.runtime);
 if(!allowNetwork&&integrity.state!=='match')throw Error(integrity.detail+'；请构建当前候选后再回放，未启动隔离窗口。');
 const observation=ticket?replayScope(graph,scene,build.build_id,before.scenario,filesBefore):null;
 const notice=files=>changeNotice(filesBefore,files,requested=>workingView({exe,snapshotPath:snapshotFile(),requested}),scene);
 const collectSnapshot=async(endDiskNow=null,afterNow=null,filesNow=null)=>{
  const currentFiles=filesNow||{};
  const currentAfter=afterNow||sourceIdentity(currentFiles);
  const currentDisk=endDiskNow||diskBuild(exe);
  if(!(binarySHA===currentDisk.binarySHA&&disk.receiptSHA===currentDisk.receiptSHA&&sameSources(before,currentAfter))){
   return {result:null,stable:false,notice:notice(currentFiles)};
  }
  const result=await statusSnapshot(exe,currentDisk,currentAfter,currentFiles,{publication:true});
  const inventory={},finalSources=sourceIdentity(inventory),end=diskBuild(exe);
  const stable=binarySHA===end.binarySHA&&disk.receiptSHA===end.receiptSHA&&sameSources(before,finalSources);
  return {result,stable,notice:stable?null:notice(inventory)};
 };
 const publishSnapshot=({result})=>{
  const checks=result.snapshot;
  const existing=readOptionalJson(snapshotFile()).value;
  if(existing?.launch?.online){
   const online=existing.launch.online;
   checks.lastLinkLaunch={build:online.build?.build_id,at:online.observedAt||existing.launchObservedAt||existing.checkedAt};
  }else if(existing?.lastLinkLaunch)checks.lastLinkLaunch=existing.lastLinkLaunch;
  if(existing?.buildId===checks.buildId&&existing.launch&&sameSources(existing.sources,checks.sources)){
   checks.launch=existing.launch;
   checks.daily=safeDaily(existing.daily,{buildId:checks.buildId,runtime:checks.sources.runtime});
   checks.launchObservedAt=existing.launchObservedAt||existing.checkedAt;
  }
  checks.collection={state:'pass'};
  writeSnapshot(result.file,result.catalog);
  writeSnapshot(snapshotFile(),{...checks,workspaceIndex:result.workspace});
 };
 if(ticket)recordReplay(ticket,{...observation,phase:'capturing'});
 let finalized=false;
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-replay-')),steps=path.join(temp,'steps.json');
 const folder=output||path.join(runsDir(),new Date().toISOString().replaceAll(':','-')+'-'+scene+(fault?'-'+fault:'')+'-'+path.basename(temp).slice(-6));
 try{
  fs.writeFileSync(steps,JSON.stringify([{op:'replay',scene,...(fault?{fault}:{})}]),{flag:'wx'});
  const proxy='http://127.0.0.1:1';
  const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^(AIEYRA_|ELECTRON_|NODE_OPTIONS)/i.test(key)));
  // Explicit test modes. Use the local pipe or a new private WSL guest with the verified offline image.
  if(!allowNetwork&&!fault&&scene==='center'&&['inventory','idle','energy'].includes(process.env.AIEYRA_AIDEBUG_CENTER))env.AIEYRA_AIDEBUG_CENTER=process.env.AIEYRA_AIDEBUG_CENTER;
  if(!allowNetwork&&scene==='center'&&process.env.AIEYRA_AIDEBUG_SOFTWARE==='1')env.AIEYRA_AIDEBUG_SOFTWARE='1';
  if(!allowNetwork&&scene==='capacity'&&process.env.AIEYRA_AIDEBUG_FRAME_DETAIL==='1')env.AIEYRA_AIDEBUG_FRAME_DETAIL='1';
  // Lino can reproduce a clipped selection only in this demo profile's copy.
  if(!allowNetwork&&!fault&&scene==='link')env.AIEYRA_LINO_SEARCH_REPLAY='1';
  if(!allowNetwork&&!fault&&scene==='workspace'&&['1','debian'].includes(process.env.AIEYRA_AIDEBUG_PC_LIVE))env.AIEYRA_AIDEBUG_PC_LIVE=process.env.AIEYRA_AIDEBUG_PC_LIVE;
  if(allowNetwork){
   Object.assign(env,{AIEYRA_STYLE_RELOAD:'0',PYTHONUTF8:'1'},extraEnv);
  }else{
   Object.assign(env,{AIEYRA_STYLE_RELOAD:'0',PYTHONUTF8:'1',HTTP_PROXY:proxy,HTTPS_PROXY:proxy,ALL_PROXY:proxy,NO_PROXY:'127.0.0.1,localhost'});
  }
  const child=spawnSync('python',['-B',project(debug+'/settings-controls/launch.py'),'--exe',exe,'--part','ui-probe','--steps',steps,'--output',folder],
   {cwd:root,env,stdio:'inherit',windowsHide:true});
  const file=path.join(folder,'observation.json');
  if(child.error)throw child.error;
  if(!fs.existsSync(file))throw Error('没有拿到实际窗口收据：'+folder);
  const filesAfter={},after=sourceIdentity(filesAfter),endDisk=diskBuild(exe);
  const frozen=sameSources(before,after)&&binarySHA===endDisk.binarySHA&&disk.receiptSHA===endDisk.receiptSHA;
  const changes=frozen?[]:changedFiles(filesBefore,filesAfter);
  const changedDuringReplay=changes.slice(0,8).map(row=>row.file);
  if(!frozen){
   const reasons=[...changedDuringReplay];
   if(changes.length>8)reasons.push('另有 '+(changes.length-8)+' 项');
   if(!changes.length&&!sameSources(before,after))reasons.push('生成索引');
   if(binarySHA!==endDisk.binarySHA)reasons.push('程序文件');
   if(disk.receiptSHA!==endDisk.receiptSHA)reasons.push('构建收据');
   console.warn('回放期间发生变化，需复验 · '+reasons.join('、'));
  }
  const daily=dailyReference({buildId:embedded.build_id,runtime:before.runtime,scene,
   nodes:scene==='live-coding'?['code.canvas']:checkScope(graph,(_,row)=>row?.scene===scene),stable:frozen&&integrity.state==='match'});
  fs.writeFileSync(path.join(folder,'identity.json'),JSON.stringify({schema:observationVersion,build:embedded,binarySHA,...before,daily,
   ...(!frozen?{changedDuringReplay,changedFileCount:changes.length}:{}),
   scene,fault:fault||null,frozen,probeExit:child.status,receiptSHA:hash(file),finished:new Date().toISOString()}),{flag:'wx'});
  console.log('AIDEBUG 证据：'+folder);console.log(lastCheck(daily));
  if(allowNetwork){
   const obs=json(file);
   const checks=(obs.report?.replays||[]).flatMap(r=>r.checks||[]);
   for(const c of checks)console.log(`${c.id}: ${c.status}${c.detail?' · '+c.detail:''}`);
   process.exitCode=child.status||(!frozen||!obs.passed||checks.some(c=>c.status!=='pass')?1:0);
   return frozen?undefined:'expired';
  }
  const read=summarize(graph,[folder],exe,{disk:{...disk,build},current:after});
  const rows=read.rows.filter(r=>r.scene===scene),run=read.runs.at(-1);
  if(fault){
   const detected=run?.firstBreak===expectation.check&&run.checks.some(r=>r.id===expectation.check&&r.status==='fail'&&r.detail?.includes(expectation.detail));
   console.log('故障演示：'+(detected?run.firstBreak:'未命中预期断点')+'；不计入正常态势。');
   process.exitCode=detected&&run.reasons.length===0&&!read.evidenceErrors.length?0:1;
  }else{
   for(const row of rows)console.log(row.id+': '+row.status+(row.detail?' · '+row.detail:''));
   process.exitCode=child.status||(!frozen||read.evidenceErrors.length||rows.some(r=>r.status!=='pass'&&r.status!=='na')?1:0);
  }
  if(!frozen){
   if(ticket){recordReplay(ticket,{...observation,...notice(filesAfter),phase:'expired'});finalized=true;}
   return 'expired';
  }
  if(ticket){
   // The last reader keeps the build queue until the snapshot is on disk.
   // Isolated replays never probe or drive the user's live desktop.
   finalized=true;
   const phase=await finishReplay(ticket,observation,()=>collectSnapshot(endDisk,after,filesAfter),publishSnapshot);
   if(phase==='expired'){
    console.warn('回放证据已保留，发布前工程发生变化。用 link --json 查看影响。');
    process.exitCode=1;
    return 'expired';
   }
   console.log(phase==='published'?'Link 已收录同版隔离回放。':'Link 已收录本轮证据，等并行场景完成后一并发布。');
  }
 }catch(error){
  if(ticket&&!finalized){
   try{
    const phase=await publishOrphanedCollected(ticket,observation,()=>collectSnapshot(),publishSnapshot);
    if(phase==='none')recordReplay(ticket,{...observation,phase:'failed'});
   }catch{}
  }
  throw error;
 }finally{
  // The temporary directory can be collected between capture and
  // publication. Remove only our own steps and the empty directory.
  try{fs.unlinkSync(steps);}catch(error){if(error.code!=='ENOENT')throw error;}
  try{fs.rmdirSync(temp);}catch(error){if(!['ENOENT','ENOTEMPTY','EEXIST'].includes(error.code))throw error;}
 }
}

function mapData(data){
 const snippets={},cache=new Map();
 const excerpt=s=>{
  if(!cache.has(s.file))cache.set(s.file,reading(project(s.file)).split(/\r?\n/));
  const lines=cache.get(s.file),start=Math.max(1,s.line-4);
  snippets[s.file+':'+s.line]={start,lines:lines.slice(start-1,s.line+8)};
 };
 const impact=Object.fromEntries(Object.values(data.nodes).map(node=>{
  const {direct,activeEntries}=staticImpact(data,node.source.file);
  for(const row of direct)excerpt(row.source);
  return [node.id,{direct,activeEntries}];
 }));
 for(const row of [...Object.values(data.nodes),...data.edges,...data.rows])excerpt(row.source);
 const {imports,reachable,...visible}=data;
 const matchModule=moduleMatcher();
 const nodes=Object.fromEntries(Object.entries(data.nodes).map(([id,node])=>[id,{...node,...matchModule(node)}]));
 const net=networkOf(data);
 return {...visible,nodes,editions:net.editions,modules:net.modules,impact,snippets};
}

function desktopStatus(data){
 const rows=data.rows,ok=r=>r.status==='pass',pending=r=>!['pass','fail','na'].includes(r.status);
 const matchModule=moduleMatcher();
 const modules=new Map();
 for(const node of Object.values(data.nodes)){
  const ownership=matchModule(node);
  const key=ownership.module||node.id.split('.')[0];
  const group=modules.get(key)||{key,title:ownership.moduleTitle||key,editions:ownership.editions,nodes:0,checks:new Set()};
  group.nodes++;for(const id of checkIds(node))group.checks.add(id);
  modules.set(key,group);
 }
 return {schema:snapshotSchema,buildId:data.build.build_id,build:data.build,sources:data.current,
  release:{binarySHA:data.disk.binarySHA,receiptSHA:data.disk.receiptSHA},
  network:networkOf(data),version:data.build.version,checkedAt:new Date().toISOString(),ratings:data.ratings,resources:data.resources,
  checkRows:Object.fromEntries(rows.map(row=>[row.id,{id:row.id,state:row.status,observedState:row.observedState,dimension:row.dimension,risk:row.risk,source:row.basis,definedAt:row.source,scene:row.scene,
   detail:row.detail?.slice(0,720)??null,observation:row.observation,trace:row.trace,captures:row.captures,finished:row.finished}])),
  passed:rows.filter(ok).length,pending:rows.filter(pending).length,failed:rows.filter(r=>r.status==='fail').length,
  highRisk:data.risks.filter(r=>['blocking','high'].includes(r.risk)).length,
  mapIssues:data.problems.length+data.evidenceErrors.length,links:data.edges.length,observed:data.edges.filter(e=>e.status==='observed').length,
  modules:[...modules.values()].map(({key,title,editions,nodes,checks})=>{
   const owned=rows.filter(r=>checks.has(r.id)&&r.status!=='na'),passed=owned.filter(ok).length;
   const state=overallState(owned.map(row=>row.status));
   return {key,title,editions,nodes,state,passed,total:owned.length};
  })};
}

// AI-NODE: hub.engine | 中枢诊断引擎 | 构建、源码与实窗证据 | center.map, center.readonly, center.module-evidence
// AI-NODE: hub.knowledge | 开发知识库 | 中枢/AIDEBUG/知识库 | center.map, center.wheel, center.reading
// AI-NODE: hub.functions | 功能基建素材库 | 中枢/AIDEBUG/知识库/功能素材库 | center.map, center.wheel
// AI-NODE: hub.library | UI 基建素材库 | 中枢/AIDEBUG/知识库/素材库 | center.map, center.wheel, center.library
// AI-NODE: hub.audit | 质量与死代码审计 | AIDEBUG audit | center.map
// AI-NODE: hub.replays | 隔离回放测试引擎 | 中枢/AIDEBUG/replays.cjs | center.map
// AI-NODE: hub.coverage | 控件覆盖与原窗巡检 | 中枢/AIDEBUG/coverage.mjs | center.map
// AI-NODE: hub.desktop-host | 中枢桌面只读宿主 | 中枢/AIDEBUG/desktop-status.mjs | center.map, center.readonly
// AI-NODE: hub.visualizers | 节点活体可视化引擎 | 中枢/AIDEBUG/visualizers.mjs | center.map
// AI-NODE: hub.library-preview | 基建库实时样件预览 | 中枢/AIDEBUG/library-preview.mjs | center.library
// AI-NODE: hub.live | 在线实窗连接探针 | 中枢/AIDEBUG/live.mjs | center.map
// AI-CHAIN: desktop.ipc -> hub.desktop-host | 主进程转发中枢状态与文档请求 | center | center.map, center.readonly
// AI-CHAIN: hub.desktop-host -> hub.knowledge | 读取与带修订校验写回活态知识库 | center | center.reading, center.readonly
// AI-CHAIN: hub.desktop-host -> hub.functions | 读取功能分区的角色、工具契约和模块目录 | center | center.map
// AI-CHAIN: hub.desktop-host -> hub.library | 读取 UI 基建登记表与元件文档 | center | center.library
// AI-CHAIN: hub.visualizers -> hub.library-preview | 基建元件实时样件挂载与清理 | center | center.library
// AI-CHAIN: hub.engine -> hub.live | 联机实窗巡检与前台画面采集 | center | center.map
// AI-CHAIN: hub.engine -> hub.knowledge | 共识与蓝图索引 | center | center.map
// AI-CHAIN: hub.engine -> hub.library | UI 基建复用审计 | center | center.map
// AI-CHAIN: hub.engine -> hub.audit | 链路评级与死代码审计 | center | center.map
// AI-CHAIN: hub.engine -> hub.replays | 调度多场景隔离回放 | center | center.map
// AI-CHAIN: hub.engine -> hub.coverage | 静态可达控件与原窗覆盖 | center | center.map
// AI-CHAIN: hub.audit -> hub.library | 读元件登记表统计数量与类别
// AI-CHAIN: hub.replays -> ui.entry | 注入隔离窗口实测指令 | center | center.map
// AI-CHAIN: hub.coverage -> ui.entry | 采集真实 DOM 控件几何与焦点 | center | center.map
// AI-CHAIN: hub.library -> ui.halo | 登记共用光圈基建资产 | appearance | appearance.halo
// AI-CHAIN: hub.library -> ui.crop | 登记共用裁切基建资产 | appearance | appearance.crop
// AI-CHAIN: hub.library -> ui.chat-stream | 登记物理聊天流与纯白零线工具涌现基建 | eyra | eyra.chat
// AI-CHAIN: hub.library -> lib.canvas | 登记中枢与 Link 共用无限画布相机 | center, link | center.map, link.focus
// AI-CHAIN: hub.library -> lib.pagination | 登记共用十页滑动窗口分页条 | center, pages | center.library, pages.history
// AI-CHAIN: os.home -> ui.halo | 首页 Eyra 光圈状态与动效实时投影 | eyra, appearance | eyra.chat, appearance.halo
// AI-CHAIN: core.rpc -> os.home | Core 快照流式推送至首页状态机 | eyra | eyra.chat
// AI-CHAIN: desktop.ipc -> contacts.session | 桌面主进程桥接联系人独立会话 | contacts | contacts.session
// AI-CHAIN: eyra.chat-column -> ui.chat-stream | 对话流与工具步骤涌现统一复用 | eyra | eyra.chat, eyra.tools
// AI-CHAIN: runtime.immune -> hub.map | 运行态帧率/内存/异常实时投影 | center, topbar | center.map, topbar.notices
// AI-CHAIN: ui.entry -> runtime.immune | 桌面主渲染帧率与长任务感知 | topbar | topbar.notices
// AI-CHAIN: core.rpc -> runtime.immune | 核心连接中断与错误感知上报 | topbar | topbar.notices
// AI-CHAIN: os.home -> runtime.immune | 首页异常与堆栈安全网捕获 | topbar | topbar.notices
// AI-CHAIN: settings.main -> desktop.ipc | 设置页读写配置与扩展桥接 | appearance, models | appearance.halo, models.controls
// AI-CHAIN: api.models -> desktop.ipc | 模型连接与服务商池持久化 | models, eyra | models.controls, eyra.model
// AI-CHAIN: settings.profile -> desktop.ipc | 个人头像与名称保存 | appearance | appearance.crop
// AI-CHAIN: settings.look -> desktop.ipc | 外观与光圈动效落盘 | appearance | appearance.halo
// AI-CHAIN: contacts.editor -> desktop.ipc | 联系人资料与六效持久化 | contacts | contacts.profile
// AI-CHAIN: contacts.session -> eyra.chat-column | 复用统一聊天列与空会话光圈 | contacts, eyra | contacts.session, eyra.chat
// AI-CHAIN: eyra.chat-column -> ui.halo | 聊天消息流复用统一光圈 | eyra, appearance | eyra.chat, appearance.halo
// AI-CHAIN: eyra.history -> ui.halo | 历史原文复用统一光圈 | eyra, appearance | eyra.history, appearance.halo
// AI-CHAIN: core.rpc -> core.provider | 核心 RPC 调用模型服务商协议编解码 | eyra | eyra.chat
// AI-CHAIN: os.home -> eyra.send | 首页对话发起消息发送与状态刷新 | eyra | eyra.chat
// AI-CHAIN: topbar.notices -> ui.surface-menu | 原生子视图下弹出七色通知面板 | topbar | topbar.notices
// AI-CHAIN: topbar.usage -> core.usage | 当前会话百万级 Token 统计投影 | topbar | topbar.usage.switch
// AI-CHAIN: desktop.ipc -> ui.preview | 顶栏程序原生缩略图帧桥接 | topbar | topbar.previews
function readOptionalJson(file){
 try{return {value:json(file)};}
 catch(error){return {value:null,error:error.code==='ENOENT'?null:'无法读取 '+file+'（'+(error.code||error.name)+'）'};}
}
function currentProbe(file,build,runtime){
 const {value:sample,error}=readOptionalJson(file);
 const base={state:'unknown',source:null,steps:0,reason:null};
 if(error)return {sample:null,status:{...base,state:'fail',reason:error}};
 if(!sample)return {sample:null,status:base};
 if(build.runtime!==runtime||sample.runtime!==runtime||!sameBuild(sample.build,build))
  return {sample:null,status:{...base,state:'expired',reason:'原窗收据的构建或资源不同',file}};
 const report=sample.report;
 if(!Array.isArray(report?.steps)||!['pass','fail','blocked'].includes(report.status))
  return {sample:null,status:{...base,state:'fail',reason:'原窗收据格式不完整',file}};
 return {sample,status:{...base,state:report.status,steps:report.steps.length,source:report.source||sample.source,reason:report.reason||null,file}};
}
async function statusSnapshot(exe,disk,current,inventory,{publication=false}={}){
 const build=buildOf(disk),graph=buildGraph(),since=Date.now();
 const paths=savedEvidence();
 const selection=publication?snapshotEvidence(paths,current,disk,resourceStatus(build,current.runtime,disk)):null;
 const snapshot=desktopStatus(summarize(graph,paths,exe,{disk,current,selection}));
 snapshot.evidenceScope={receipts:paths.length,archivedCapturesDeferred:selection?.archived??0,fullReview:!publication};
 snapshot.evidenceSince=since;
 const workspace=recordWorkspace({snapshot,graph,inventory,snapshotPath:snapshotFile()});
 const {discover,coverageStatus}=await import('./coverage.mjs'),catalog=discover(graph,root),dir=dataDir(),file=path.join(dir,'control-inventory.json'),latest=path.join(dir,'desktop-walk.json');
 const prior=readOptionalJson(file),runtime=snapshot.resources.current,walk=currentProbe(latest,build,runtime);
 const coverage=coverageStatus(catalog,walk.sample,Array.isArray(prior.value?.candidates)?prior.value.candidates:null);
 snapshot.coverage={source:'reachable-source-and-same-instance',candidates:catalog.candidates.length,newCount:coverage.newCount,needsAssertion:coverage.unasserted,reason:prior.error??null};
 snapshot.walk={...walk.status,restored:walk.sample?.report.restored===true,skipped:walk.sample?.report.skipped||[],performance:walk.sample?.report.performance??null};
 snapshot.probes={};
 for(const name of ['contact-lab','hub-profile'])snapshot.probes[name]=currentProbe(path.join(dir,name+'-latest.json'),build,runtime).status;
 return {snapshot,catalog,file,workspace};
}
export function evaluateWorkspaceEvidence({exe=project(exeName),graph=buildGraph(),profile,snapshotPath,includeGo=false,includeEditionIntegrity=false}={}){
 let evidencePaths=[];
 try{evidencePaths=savedEvidence();}catch{evidencePaths=[];}
 const opts={};
 if(!includeGo)opts.go={packages:[],inputs:0,digest:null,skipped:true,error:null};
 if(!includeEditionIntegrity)opts.editionIntegrity={ok:false,skipped:true,issues:[],editions:[]};
 const data=summarize(graph,evidencePaths,exe,opts);
 const network=networkOf(data);
 const buildId=data.disk?.state==='pass'?(data.build?.build_id||null):null;
 const quality=assessQuality(network,data.rows,{buildId});
 const checkRows=Object.fromEntries(data.rows.map(r=>[r.id,{id:r.id,state:r.status,finished:r.finished||null}]));
 // Loose receipts can inform replay scheduling. Only a verified published
 // snapshot plus newer workspace receipts may establish review readiness.
 let file=snapshotPath;
 if(file===undefined){
  file=profile?path.join(profile,'desktop-network.json'):null;
  try{if(profile===undefined||profile&&samePath(profile,profileDir()))file=snapshotFile();}catch{}
 }
 let reviewEvidence=!buildId?{issue:'无法确认磁盘构建'}:currentSnapshot(file,workingView,exe);
 if(!reviewEvidence.issue){
  if(reviewEvidence.build!==buildId)reviewEvidence={issue:'工作区复核进行中'};
  else if(data.resources?.state!=='match')reviewEvidence={issue:'工作区与构建不一致'};
  else if(data.evidenceErrors?.length)reviewEvidence={issue:'有新回执无法核实，请检查回放证据'};
 }
 return {graph,data,network,quality,checkRows,buildId,reviewEvidence};
}

export function networkOf(data){
 const dir=editionsDir();
 const matchModule=buildModuleMatcher(dir);
 const registry=loadRegistry(dir);
 const editionRows=listEditions(dir).map(id=>{
  const r=resolveEdition(id,dir);
  return {
   id:r.id,title:r.title,product:r.product,channel:r.channel||null,
   modules:r.modules,moduleCount:r.modules.length,capabilityCount:r.capabilities.length,
   nodeCount:0,passed:0,total:0,issues:0,score:null,health:'unknown',
  };
 });
 const moduleStats=new Map(registry.modules.map(m=>[m.id,{
  id:m.id,title:m.title,ring:m.ring,capabilities:m.capabilities||[],
  editions:editionRows.filter(e=>e.modules.includes(m.id)).map(e=>e.id),
  nodeCount:0,passed:0,total:0,issues:0,score:null,health:'unknown',
 }]));
 const rowById=new Map((data.rows||[]).map(r=>[r.id,r]));
 const inDeg=new Map(),outDeg=new Map();
 for(const e of data.edges||[]){
  outDeg.set(e.from,(outDeg.get(e.from)||0)+1);
  inDeg.set(e.to,(inDeg.get(e.to)||0)+1);
 }
 const zones=Object.values(HUB_ZONES).map(z=>({...z,nodeCount:0,passed:0,total:0,issues:0,score:null,health:'unknown'}));
 const zoneMap=new Map(zones.map(z=>[z.id,z]));
 const nodes=Object.values(data.nodes).map(n=>{
  const checks=checkIds(n);
  const matched=checks.map(id=>rowById.get(id)).filter(r=>r&&r.status!=='na');
  const states=matched.map(r=>r.status);
  const failedRows=matched.filter(r=>r.status==='fail');
  const expiredRows=matched.filter(r=>r.status==='expired'||r.status==='blocked');
  const passCount=matched.filter(r=>r.status==='pass').length;
  const state=overallState(states);
  const {score}=verification(matched);
  const health=state==='fail'?'异常':state==='blocked'?'受阻':state==='expired'?'待复验':state==='pass'?'健康':'待观测';
  const zoneId=zoneOfNode(n.id),zone=zoneMap.get(zoneId);
  const ownership=matchModule(n);
  const modRow=ownership.module?moduleStats.get(ownership.module):null;
  if(modRow){
   modRow.nodeCount++;modRow.passed+=passCount;modRow.total+=matched.length;modRow.issues+=failedRows.length;
  }
  for(const ed of editionRows){
   if(ownership.module&&ed.modules.includes(ownership.module)){
    ed.nodeCount++;ed.passed+=passCount;ed.total+=matched.length;ed.issues+=failedRows.length;
   }
  }
  const summary=failedRows.length
   ?`${failedRows.length} 项检查未通过：${failedRows[0].detail||failedRows[0].id}`
   :expiredRows.length
    ?`${expiredRows.length} 项证据待复验`
    :matched.length
     ?`${passCount}/${matched.length} 项检查通过`+(state==='unknown'?'，其余待验证':'')
     :`已纳入${zone?.domainLabel||'中枢'}拓扑，等待实窗采样`;
  if(zone){
   zone.nodeCount++;zone.passed+=passCount;zone.total+=matched.length;zone.issues+=failedRows.length;
  }
  return {
   id:n.id,label:n.label,state,entry:n.source,target:n.target,checkIds:checks,
   evidence:{windows:matched.filter(r=>r.status==='pass'&&r.basis==='isolated-window').length,
    static:matched.filter(r=>r.status==='pass'&&r.basis==='static').length,
    pending:matched.filter(r=>r.status!=='pass'&&r.status!=='fail').length,failed:failedRows.length},
   domain:zone?.domain||'runtime',
   zone:zoneId,
   module:ownership.module,
   moduleTitle:ownership.moduleTitle,
   editions:ownership.editions,
   score,health,
   inDegree:inDeg.get(n.id)||0,
   outDegree:outDeg.get(n.id)||0,
   passed:passCount,total:matched.length,issues:failedRows.length,
   summary,
  };
 });
 for(const z of zones){
  z.score=z.total?Math.round(100*z.passed/z.total):null;
  z.health=overallState(nodes.filter(node=>node.zone===z.id&&node.total).map(node=>node.state));
 }
 for(const m of moduleStats.values()){
  m.score=m.total?Math.round(100*m.passed/m.total):null;
  m.health=overallState(nodes.filter(node=>node.module===m.id&&node.total).map(node=>node.state));
 }
 for(const ed of editionRows){
  ed.score=ed.total?Math.round(100*ed.passed/ed.total):null;
  ed.health=overallState(nodes.filter(node=>ed.modules.includes(node.module)&&node.total).map(node=>node.state));
 }
 const edges=(data.edges||[]).map(e=>({from:e.from,to:e.to,state:e.status,binding:e.binding||'',source:e.source,checks:e.checks,scenes:e.scenes}));
 return {zones:zones.filter(z=>z.nodeCount>0),editions:editionRows,modules:[...moduleStats.values()],nodes,edges};
}
function writeAtomicTextSync(file,content){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const temp=`${file}.${process.pid}.${randomUUID().slice(0,8)}.tmp`;
 let fd=null,renamed=false;
 try{
  fd=fs.openSync(temp,'wx');
  fs.writeFileSync(fd,content);
  fs.fsyncSync(fd);
  fs.closeSync(fd);fd=null;
  fs.renameSync(temp,file);renamed=true;
 }finally{
  if(fd!==null){try{fs.closeSync(fd);}catch{}}
  if(!renamed){try{fs.unlinkSync(temp);}catch{}}
 }
}
function writeSnapshot(file,value){
 writeAtomicTextSync(file,JSON.stringify(value));
}
const help=`用法（从研发根执行）
  AIDEBUG.cmd                 当前研发实例 + 登记检查摘要（不开窗口）
  node 中枢/AIDEBUG/hub.mjs live [--json]  只读当前实例、窗口、运行健康和热重载
  node 中枢/AIDEBUG/hub.mjs live --watch [--interval 1000] [--count 3] [--json]
        按毫秒间隔串行采样，只在首次和状态变化时输出。--count 按采样次数停止，省略则持续到 Ctrl+C
        --json 每次一行摘要。离线等待重连，持续观察不遍历日志、不生成验收证据
  AIDEBUG.cmd hot desktop [--json]  交接研发宿主，保留常驻 Link，核实新构建、热重载和办公室
  AIDEBUG.cmd hot link [--json]     仅交接 Link 后台，先隔离预检，复核原工位所在办公室与宿主
  AIDEBUG.cmd launch --json   桌面快捷方式、磁盘发布、联机身份和顶栏 Workspace
  AIDEBUG.cmd module <节点> [--json]  模块入口、依赖、协约、设计、计划与验收证据
  AIDEBUG.cmd context [文件或节点...] --json    只读查看工作区变化、引用方、检查与验证缺口
  AIDEBUG.cmd check --json    Agent 的结构化观察\n  AIDEBUG.cmd coverage [--json]  可达控件及绑定候选、遗漏和新增\n  AIDEBUG.cmd inventory [--json] 当前首页控件\n  AIDEBUG.cmd walk [--json]     原实例导航验收（须已打开研发首页）
  AIDEBUG.cmd hub-profile       在原实例独测中枢切页、停留及顶栏字形，不替代全局回放
  AIDEBUG.cmd contact-lab       在原实例内存分区测试侧栏写入与重开，不显示窗口
  AIDEBUG.cmd sol-response      显式调用一次现有 6.2 Sol 模型测试，可能产生费用
  AIDEBUG.cmd storage --json    配置与各日志归属，不输出值
  AIDEBUG.cmd candidate <操作>   独立工作目录、提交、合并、拆批和核对，见中枢/AIDEBUG/联合候选.md
  AIDEBUG.cmd home-reset [--edition research] [--apply]  离线检查首页，显式 --apply 复位上下文与统计，保留历史
  AIDEBUG.cmd home-reset --edition research --apply --dismiss <已核查的错误ID列表>  仅收起指定的非固定错误
  AIDEBUG.cmd local ingest-walks  导入脱敏测量（不自动标注）
  AIDEBUG.cmd local ingest-receipts  分别导入原窗、联系人隔离和中枢测量（不训练）
  AIDEBUG.cmd local training-status  本地训练状态；local train 显式训练
  AIDEBUG.cmd capture --out <新PNG路径>    仅捕获前台研发窗口区域
  node 中枢/AIDEBUG/hub.mjs find 额度
  node 中枢/AIDEBUG/hub.mjs trace topbar.account
  node 中枢/AIDEBUG/hub.mjs impact ui.halo
  node 中枢/AIDEBUG/hub.mjs test module <模块|区域> [--isolated]
  node 中枢/AIDEBUG/hub.mjs test chain <起点节点> [终点节点] [--isolated]
  AIDEBUG.cmd test full [--isolated] [--out <新验收目录>]
  AIDEBUG.cmd test desktop [--isolated] [--out <新验收目录>]
  node 中枢/AIDEBUG/hub.mjs audit [--json]
  node 中枢/AIDEBUG/hub.mjs growth [--json]  只读核对供养来源、节点进展与复验缺口
  AIDEBUG.cmd observe [--json]  只读汇总全部节点、连线、检查、版本和 Link 工位计数
  node 中枢/AIDEBUG/hub.mjs quality [节点或模块 ID] [--json] [--live]  可按需读取同版当前观测，仅供安排复核
  node 中枢/AIDEBUG/hub.mjs evidence-plan [--json] [--limit N]  按节点收益贪心排序最小隔离回放序列，不伪造证据
  node 中枢/AIDEBUG/hub.mjs verification-coverage [--json]    逐节点实证矩阵与缺口
  node 中枢/AIDEBUG/hub.mjs repair-check <节点 ID 或 check:检查编号 ...|all> [--record | --isolated] [--json]    默认只规划，登记失败或复验需显式选择
  node 中枢/AIDEBUG/hub.mjs heal-plan [--brief] [--json] [--limit N]  --brief 快查现场，省略时核对工程、提报候选和补测建议
  AIDEBUG.cmd review list|digest [--json]  只读核对或分诊本机供给者、候选与缺失依据，review show 编号 查看单项
  node 中枢/AIDEBUG/hub.mjs cultivation --json  从标准输入接收一条注册、自检、用量或候选 JSON
  node 中枢/AIDEBUG/hub.mjs sense [--json]  当前主窗各入口近期观测、学习进度和优先复查项
  node 中枢/AIDEBUG/hub.mjs doctor [--json]
  node 中枢/AIDEBUG/hub.mjs subsystems [--json]
  node 中枢/AIDEBUG/hub.mjs contracts [--json]   核对质量来源、场景、兼容快照和现行装配
  node 中枢/AIDEBUG/hub.mjs smart-verify [文件或节点...] [--json]
  node 中枢/AIDEBUG/hub.mjs edition [research] [--json]
  node 中枢/AIDEBUG/hub.mjs consensus [关键词] [--json]
  node 中枢/AIDEBUG/hub.mjs consensus 接手 [模块编号或名称] [--json]
  node 中枢/AIDEBUG/hub.mjs library [分类|关键词] [--json]
  node 中枢/AIDEBUG/hub.mjs materials [关键词] [--gaps] [--all] [--check 或 --write] [--json]  界面、动效和功能素材
  node 中枢/AIDEBUG/hub.mjs city [节点|元件|源码路径] [--json]  从工作区读取实现、静态引用和入口
  node 中枢/AIDEBUG/hub.mjs atlas [文件|模块|方法|检查] [--json]  全工程清单、接口登记、入口和测试引用
  node 中枢/AIDEBUG/hub.mjs atlas --topology  按当前声明导出知识库的拓扑清单 Markdown
  AIDEBUG.cmd replay popups --isolated    原生浮层首帧、重开与窄窗；不请求模型
  AIDEBUG.cmd replay pages --isolated     历史、请求记录、主题的共用页码；仅用本地样本
  AIDEBUG.cmd link [--json]              只读核对工位状态、项目共享与构建队列
  AIDEBUG.cmd agent-test [peers] --isolated [--watch] [--json] [--out <新证据目录>]
  AIDEBUG.cmd agent-test parity [--isolated --exe <候选> --out <新证据目录>] [--json]
                                       启动时接入全部程序 Agent。peers 由 Link、中枢观察席共同回信
  AIDEBUG.cmd agent-test code --isolated [--watch] 在副本中由 Aria 改文件、Mira 核验并回看地图
  AIDEBUG.cmd agent-test interactive [html [上轮目录]] --isolated (--background [--monitor] | --watch) --out <新目录> [--exe <隔离候选>]
                                       本机外部 Agent 实时接入，使用可见 OS 输入与 Coding 双席回执核验
                                       --watch 在当前桌面显示隔离程序。默认静默，结束后可回看
  AIDEBUG.cmd replay link --isolated      隔离办公室、Lino 同会话查询、搜索副本维修与独立验收
  AIDEBUG.cmd replay workspace --isolated  任务栏、系统多窗、环境、工具和画布入口
  AIDEBUG.cmd replay capacity --isolated   三档画布压力、后台休眠和多窗生命周期。AIEYRA_AIDEBUG_FRAME_DETAIL=1 保留每帧耗时
  AIDEBUG.cmd replay studio --isolated     绘图、重绘、模型交接、导出和重载。仅回环模型
  AIDEBUG.cmd replay partners --isolated   同聊并行、停止、Vera 新建成员
  AIDEBUG.cmd replay handover --isolated  首页跨协议切换、单轮中断、恢复
  AIDEBUG.cmd replay reading --isolated    流式双人聊天、工具展开和历史阅读位置
  AIDEBUG.cmd replay homecold --isolated   1,500 轮当前档案冷开、首键、草稿与历史分页
  AIDEBUG.cmd replay homearchive --isolated  相同历史转入旧版本，仅最近 20 轮在当前档案
  AIDEBUG.cmd replay center --isolated     中枢主板、区域导航、源码追踪与压力样本。设 AIEYRA_AIDEBUG_SOFTWARE=1 验软件合成
      AIEYRA_AIDEBUG_CENTER=inventory 逐项打开正文，idle 各测静置与隐藏 60 秒，energy 归因空闲开销
  node 中枢/AIDEBUG/hub.mjs windows --isolated   独立桌面样窗、Vera 工具回执、Matrix 生命周期、无物理输入模拟
  node 中枢/AIDEBUG/hub.mjs startup --isolated   独立资料冷开、重开、窗口截图、正常退出
  node 中枢/AIDEBUG/hub.mjs replay browser --isolated   角色授权、Navi 写入本地随机表单
  node 中枢/AIDEBUG/hub.mjs replay topbar --isolated [--out <新证据目录>]
  node 中枢/AIDEBUG/hub.mjs status [证据目录 ...] [--json]
  node 中枢/AIDEBUG/hub.mjs graph [证据目录 ...] [--out <新HTML路径>]
  普通诊断不启动产品；浏览程序地图用 graph 显式导出。隔离样本不代表当前窗口。
  --exe <研发根中的候选EXE> 可选，查询不会改写日常中枢快照。
  replay topbar --isolated --fault wrong-usage 和 replay workspace --isolated --fault hidden-workspace 验证已知故障能够被定位。`;

// Keep published evidence independent from optional observations. Only known
// categories and timestamps may influence triage. Never copy a raw UI report.
export async function qualityObservation(data,live,now=Date.now()){
 const empty=state=>({state,signals:[]});
 if(!live?.online)return empty(live?.code&&live.code!=='instance-offline'?'unavailable':'offline');
 if(!sameBuild(live.build,data.build)||data.resources?.state!=='match'||
    !['map.disk-build','map.core-build','map.runtime-build'].every(id=>data.rows.find(r=>r.id===id)?.status==='pass'))return empty('mismatch');
 const report=live.report;
 if(report?.schema!=='aieyra.hub.sense/1'||!Number.isSafeInteger(report.at)||report.at>now||now-report.at>=900000)return empty('unavailable');
 if(['paused','stale','waiting'].includes(report.state))return empty(report.state);
 if(!['alert','watch','rising','learning','steady'].includes(report.state))return empty('unavailable');
 const {agentSignals,shortMetric,outcomeGuide}=await import('./situation.mjs');
 const {safeOutcomes,outcomeFailure,outcomeAge}=await import('../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs');
 const {safeOperations,operationFlow}=await import('../../核心/OS/Client/Desktop/ui/operation-evidence.mjs');
 const {monitoredNode}=await import('../../核心/OS/Client/Desktop/ui/health-model.mjs');
 const signals=[];
 // AI-CHAIN: hub.sensing -> hub.cultivation | 只有同版操作的明确反证可以提高选题优先级 | center | center.sensing, center.cultivation
 // Keep the newest break per scenario. A separate success is not a retest
 // of that attempt. Never give an observation credit as a passed check.
 const seenBreaks=new Set();
 for(const row of safeOperations(report.operations,report.at,live.hostStartedAt||0)){
  const flow=operationFlow(row,now);
  if(flow?.state!=='failed'||!monitoredNode(flow.nodeId)||seenBreaks.has(flow.scenario))continue;
  seenBreaks.add(flow.scenario);
  signals.push({node:flow.nodeId,kind:flow.scenario,at:flow.at,status:'alert',label:flow.summary});
 }
 for(const s of agentSignals(report,now,live.hostStartedAt||0)){
  if(!s||typeof s.node!=='string'||!monitoredNode(s.node)||typeof s.kind!=='string'||!Object.hasOwn(shortMetric,s.kind)||
     !Number.isSafeInteger(s.at)||s.at<=0||s.at>report.at||now-s.at>=outcomeAge||
     !['alert','watch','learning','steady'].includes(s.status))continue;
  signals.push({node:s.node,kind:s.kind,at:s.at,status:s.rising===true&&s.status==='steady'?'watch':s.status,label:shortMetric[s.kind]});
 }
 // Consume the latest result per control, including a later recovery. A saved
 // result from a different window must never become a new incident.
 const outcomes=Array.isArray(report.outcomes)?report.outcomes.slice(0,96).filter(r=>
  typeof r?.node==='string'&&['alert','ok','unknown'].includes(r.status)&&
  (r.status==='alert'?outcomeFailure(r.kind,r.result):r.status===r.result)):[];
 for(const r of safeOutcomes(outcomes,monitoredNode,report.at)){
  if(now-r.at>=outcomeAge||!outcomeFailure(r.kind,r.result))continue;
  signals.push({node:r.node,kind:r.kind,at:r.at,status:'alert',label:outcomeGuide[r.kind]});
 }
 return {state:signals.length?'current':'waiting',signals};
}
async function measuredQuality(data,exe){
 const host=await liveSession(exe,project(osRoot),{lightweight:true});
 let sample;
 const daily=await collectDaily({live:host,disk:data.disk,runtime:data.current.runtime,sense:async()=>{
  sample=await liveSession(exe,project(osRoot),{operation:'sense',expected:host});
  return sample;
 }});
 const {state,signals}=sample?await qualityObservation(data,sample):
  {state:daily.state==='offline'?'offline':daily.state==='mismatch'?'mismatch':'unavailable',signals:[]};
 const quality=assessQuality(networkOf(data),data.rows,{signals,buildId:data.build.build_id});
 return {quality,daily,observation:{state,readings:signals.length}};
}

export function parseHubOptions(command,args){
 const watchOptions={};
 let exe=project(exeName),output,isJson=false,isolated=false,fault,values=[];
 for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==='--json')isJson=true;
  else if(arg==='--isolated')isolated=true;
  else if(command==='quality'&&arg==='--live')watchOptions.live=true;
  else if(command==='repair-check'&&arg==='--record')watchOptions.record=true;
  else if(command==='heal-plan'&&arg==='--brief')watchOptions.brief=true;
  else if(command==='growth'&&arg==='--report')watchOptions.report=true;
  else if((command==='evidence-plan'||command==='heal-plan')&&arg==='--limit'){
   const value=args[++i];
   if(!/^[1-9]\d*$/.test(value)||Number(value)>50)throw Error('--limit 需要 1 至 50 的整数');
   watchOptions.limit=Number(value);
  }
  else if(command==='live'&&['--watch','--count','--interval'].includes(arg)){
   const key=arg.slice(2);
   if(Object.hasOwn(watchOptions,key))throw Error('重复选项：'+arg);
   if(key==='watch')watchOptions.watch=true;
   else{
    const value=args[++i];
    if(!/^[1-9]\d*$/.test(value)||!Number.isSafeInteger(Number(value))||key==='interval'&&Number(value)>2147483647)
     throw Error(arg+' 需要有效的正整数');
    watchOptions[key]=Number(value);
   }
  }
  else if(['--out','--exe','--fault'].includes(arg)){
   const value=args[++i];if(!value||value.startsWith('--'))throw Error('缺少参数：'+arg);
   if(arg==='--out')output=path.resolve(value);
   if(arg==='--fault')fault=value;
   if(arg==='--exe')exe=path.resolve(value);
  }else if(arg.startsWith('--'))throw Error('未知选项：'+arg);
  else values.push(arg);
 }
 if(path.dirname(exe).toLowerCase()!==path.resolve(root).toLowerCase()||path.extname(exe)!=='.exe')throw Error('EXE 必须位于研发根目录');
 const installed=exe.toLowerCase()===project(exeName).toLowerCase();
 if(watchOptions.live&&(isolated||fault||output||!installed))throw Error('quality --live 仅支持当前研发实例');
 if(command==='live'&&!watchOptions.watch&&Object.keys(watchOptions).length)throw Error('--interval 和 --count 需要 live --watch');
 return {command,values,exe,output,isJson,isolated,fault,installed,...watchOptions};
}

async function officeDiagnostics({command,values,exe,output,isJson,isolated,fault,installed,limit,brief,report:fullReport}){
 if(command==='growth'){
  if(values.length||output||isolated||fault||!installed)throw Error('growth 仅支持 --json 与 --report');
  const {openCultivation}=await import('./cultivation-store.mjs');
  const network=readOptionalJson(new URL('./network.json',import.meta.url)).value;
  const store=openCultivation(profileDir(),{network,readOnly:true});
  try{
   const data=store.owner({op:'snapshot',project:'os',view:'growth'});
   const {readAgentGrowth}=await import('./agent-evidence.mjs');
   const disk=diskBuild(project(exeName));
   const buildId=disk.state==='pass'?disk.build?.build_id:null;
   data.programs=await readAgentGrowth(path.join(dataDir(),'agent-tests'),buildId);
   if(fullReport){
    const {planEvidenceRefresh,readLocalRiskRanking}=await import('./evidence-plan.mjs');
     const {buildGrowthStatus,formatGrowthStatus,readLocalGrowthPulse}=await import('./growth-report.mjs');
    const ev=evaluateWorkspaceEvidence({exe});
    const riskRanking=readLocalRiskRanking();
    const reviewReport=reviewList(profileDir(),ev.network,ev.reviewEvidence);
    const evidencePlan=planEvidenceRefresh(ev.network,ev.data.rows,ev.quality,{buildId:ev.buildId,limit:6,riskRanking,reviewReport});
    const status=buildGrowthStatus({
     buildId:ev.buildId||buildId,
     growthFlow:data,
     reviewDigest:reviewDigest(reviewReport),
     localPulse:readLocalGrowthPulse(),
     evidencePlan,
     programs:data.programs,
    });
    if(isJson)console.log(JSON.stringify(status,null,2));
    else console.log(formatGrowthStatus(status));
    return;
   }
   if(isJson)console.log(JSON.stringify(data,null,2));
   else{
    const {fleet:f,sources:s,tasks:t,queue:q,next}=data;
    const tokens=r=>r.receipts?String(r.input+r.output):'暂无';
    console.log('Token 供养  '+f.total+' 个供给者，'+f.active+' 已启用，'+f.pending+' 待核');
    console.log('系统实报 '+tokens(s.metered)+'  估算 '+tokens(s.estimated)+'  外部自报 '+tokens(s.claimed)+'  未计量 '+s.unknown.receipts+' 条');
    const progress=t.completed===null?'旧版账本没有任务明细':'已完成任务 '+t.completed+'  匹配候选 '+t.linked;
    console.log(progress+'  待复核 '+q.pending+'  已验收 '+q.accepted+'  回退 '+q.reverted);
    if(q.unmappedPending)console.log('待核对节点的候选 '+q.unmappedPending);
    console.log([next.node,next.reason].filter(Boolean).join('  '));
    const p=data.programs;
    console.log('程序联测  '+({passed:'同版通过',review:'待复核',stale:'超过 24 小时',missing:'缺少同版证据','other-build':'其他版本'}[p.state]));
    for(const row of p.items)console.log(row.app+' · '+row.name+'  '+row.stage+(row.ms===null?'':'  '+row.ms+' ms'));
    if(p.state==='review'&&!p.items.some(r=>!r.passed))console.log('请复查  '+p.stage);
   }
  }finally{store.close();}
  return;
 }
 if(command==='link'){
  if(values.length||output||isolated||fault||!installed)throw Error('link 仅支持 --json');
  const live=await liveSession(project(exeName),project(osRoot),{lightweight:true}).catch(()=>null);
  const liveBuild=live?.online&&live.state!=='fail'?live.build?.build_id||null:null;
  const data=await readLinkSummary(profileDir(),{liveBuild});
  if(isJson)console.log(JSON.stringify(data,null,2));
  else for(const [label,value] of linkFacts(data))console.log(label+'  '+value);
  return;
 }
 if(command==='evidence-plan'){
  if(values.length||output||isolated||fault)throw Error('evidence-plan 仅支持 --json 与 --limit N');
  const {planEvidenceRefresh,formatEvidencePlan,readLocalRiskRanking}=await import('./evidence-plan.mjs');
  const {data,network,quality,buildId,reviewEvidence}=evaluateWorkspaceEvidence({exe});
  const reviewReport=reviewList(profileDir(),network,reviewEvidence);
  const riskRanking=readLocalRiskRanking();
  const plan=planEvidenceRefresh(network,data.rows,quality,{buildId,limit:limit??12,riskRanking,reviewReport});
  plan.daily=compareDaily(data,'evidence-plan');
  if(!isJson)console.log(lastCheck(plan.daily));
  if(isJson)console.log(JSON.stringify(plan,null,2));
  else console.log(formatEvidencePlan(plan));
  return;
 }
 if(command==='heal-plan'){
  if(values.length||output||isolated||fault)throw Error('heal-plan 支持 --brief、--json 与 --limit N');
  if(brief){
   const {quickHealPlan,formatHealPlan}=await import('./self-heal.mjs');
   const plan=await quickHealPlan({profile:profileDir(),exe,isLive:installed,limit});
   console.log(isJson?JSON.stringify(plan,null,2):formatHealPlan(plan));
   return;
  }
  const dir=profileDir();
  const {planEvidenceRefresh,readLocalRiskRanking}=await import('./evidence-plan.mjs');
  const {readLocalGrowthPulse}=await import('./growth-report.mjs');
  const {readHandoffSignals}=await import('./agent-handoff.mjs');
  const {synthesizeHealPlan,formatHealPlan,diagnosePlanHealth}=await import('./self-heal.mjs');
  const {graph,data,network,quality,buildId,reviewEvidence}=evaluateWorkspaceEvidence({exe});
  const riskRanking=readLocalRiskRanking();
  const localPulse=readLocalGrowthPulse();
  const {sense,link,programs,agenda}=await readHandoffSignals({profile:dir,exe,build:data.build,isLive:installed});
  const doctor=diagnosePlanHealth({profileDir:dir,graph,build:data.build,sense});
  const reviewReport=reviewList(dir,network,reviewEvidence);
  const evidencePlan=planEvidenceRefresh(network,data.rows,quality,{buildId,limit:6,riskRanking,reviewReport});
  const digest=reviewDigest(reviewReport);
  const plan=synthesizeHealPlan({
   evidence:{data,network,quality,profileDir:installed?dir:null},
   doctor,sense,link,agenda,evidencePlan,reviewDigest:digest,localPulse,programs,graph,buildId,workspace:data.resources?.state||'unknown',limit:limit??16,
  });
  plan.daily=compareDaily(data,'heal-plan');
  if(isJson)console.log(JSON.stringify(plan,null,2));
  else console.log(lastCheck(plan.daily)+'\n'+formatHealPlan(plan));
  return;
 }
 if(command==='sense'){
  if(values.length||output||isolated||fault||!installed)throw Error('sense 仅支持 --json');
  const live=await liveSession(project(exeName),project(osRoot),{operation:'sense'});
  const data=live.report?{...live.report,online:true,build:live.build?.build_id}:
    {schema:'aieyra.hub.sense/1',online:!!live.online,state:live.code==='instance-offline'?'offline':'unavailable',code:live.code,reason:live.reason};
  const {agentSignals,senseNotice}=await import('./situation.mjs');
  const notice=senseNotice(data);
  if(notice)data.next=notice.next;
  if(isJson)console.log(JSON.stringify(data));
  else if(!live.report)console.log((data.reason||'当前没有实时观测')+' · '+data.next);
  else{
   console.log('中枢感知  '+(notice?.summary||data.state)+'  '+data.entries+' 个入口  '+data.trained+' / '+data.series+' 条基线  '+data.next);
   if(data.delivery)console.log('项目绘图  '+data.delivery.title+(data.delivery.hint?' · '+data.delivery.hint:''));
   if(data.operations?.length){
    const {safeOperations,operationFlow}=await import('../../核心/OS/Client/Desktop/ui/operation-evidence.mjs');
    for(const row of safeOperations(data.operations,data.at,live.hostStartedAt||0)){
     const flow=operationFlow(row);
     if(flow)console.log('操作链  '+flow.summary);
    }
   }
   for(const r of agentSignals(data,Date.now(),live.hostStartedAt||0))console.log(r.node+'  '+r.kind+'  '+r.value+' '+r.unit+'  '+r.status+(r.rising?'  上升':''));
  }
  return;
 }
 if(command==='doctor'){
  if(values.length||output||isolated||fault)throw Error('doctor 仅支持 --json');
  const dir=profileDir(),graph=buildGraph();
  let consoleErrors=[],coreErrors=[],coreErrorPage;
  try{
   const registry=(await import('../../核心/OS/Client/Desktop/host/modules/registry.cjs')).default;
   const desk=await registry.connect(dir,'os');
   if(desk){
    try{
     let res;
     try{res=await desk.request('ui_act',{action:'console_errors',surface:'all'});}
     catch{res=await desk.request('ui_act',{action:'console_errors',surface:'home'});}
     if(Array.isArray(res?.errors))consoleErrors=res.errors;
    }catch{}finally{desk.close();}
   }
  }catch{}
  try{
   const {discoverCore}=await import('../Agent/shell-client.mjs');
   const core=await discoverCore(dir);
   if(core?.online){
    ({records:coreErrors,counts:coreErrorPage}=await readSystemErrorPage((action,args)=>core.client.call(action,args)));
   }
  }catch{}
  const report=diagnoseRuntimeHealth({profileDir:dir,graph,consoleErrors,coreErrors,coreErrorPage});
  if(isJson)console.log(JSON.stringify(report,null,2));
  else{
   console.log(`=== 中枢运行态健康与漏检盲区体检 [${report.severity.toUpperCase()}] ===`);
   console.log(`摘要：${report.summary}`);
   console.log(`严重事件 ${report.incidents} · 风险预警 ${report.warnings} · 活跃报错 ${report.logs?.activeSystemErrors??0}（未读 ${report.logs?.unreadSystemErrors??0}）· 近7天失败转储 ${report.logs?.recentFailureDumps??0}/${report.logs?.totalFailureDumps??0} · 宿主异常 ${report.logs?.hostErrorCount??0}`);
   if(report.prompts)console.log('提示词索引 '+report.prompts.entries+' 项 · 原文 '+report.prompts.files+' 份 · 程序角色 '+report.prompts.roles+' 个 · 异常 '+report.prompts.issues.length+' 项');
   if(report.topAlerts.length){
    console.log('\n重点告警：');
    for(const a of report.topAlerts)console.log(`  [${a.severity}] (${a.nodeId}) ${a.message}`);
   }
   if(report.config?.available){
    const s=report.config.stats;
    console.log(`\n配置完整性：连接 ${s.enabledConnections}/${s.connections} 启用 · 模型 ${s.enabledProfiles}/${s.profiles} 启用 · 错误 ${s.errorIssues} / 警告 ${s.warningIssues} / 建议 ${s.advisoryIssues}`);
   }
   if(report.blindSpots){
    console.log(`\n已开发区域 0-Check 盲区：成熟区 ${report.blindSpots.matureZeroCheckCount} 个 / 全部 ${report.blindSpots.totalZeroCheck}/${report.blindSpots.totalNodes} 个`);
    for(const z of report.blindSpots.zones.filter(z=>z.mature&&z.uncoveredCount>0)){
     console.log(`  [${z.zone}] 覆盖率 ${z.coveragePct}%（${z.covered}/${z.total}）· 缺口：${z.zeroCheck.map(n=>n.id).join(', ')}`);
    }
   }
  }
  return;
 }
}

// All three entry points consume one read-only scan, including its disk
// receipt. No graph from a second point in time is mixed into the delta.
export function workspaceVerification(targets=[],options={}){
 return workingView({exe:project(exeName),snapshotPath:snapshotFile(),...options,requested:targets,planner:planSmartVerification});
}
async function verificationPlan({command,values,exe,output,isJson,isolated,fault}){
 if(command==='contracts'){
  if(values.length||output||isolated||fault)throw Error('contracts 只支持 --json');
  const {auditContracts}=await import('./contract-audit.mjs');
  const facts=auditContracts();
  if(isJson)console.log(JSON.stringify(facts,null,2));
  else {
   console.log('质量项 '+facts.criteria.length+' · 链文件 '+facts.chains.length+' · 装配路径 '+facts.assembly.length+' · 桌面资源 '+facts.desktop.length);
   for(const issue of facts.issues)console.error(issue);
  }
  if(!facts.ok)process.exitCode=1;
  return;
 }
 if(command==='subsystems'){
  if(values.length||output||isolated||fault)throw Error('subsystems 仅支持 --json');
  const catalog=buildSubsystemCatalog();
  if(isJson)console.log(JSON.stringify(catalog,null,2));
  else{
   console.log(`中枢子系统目录（共 ${catalog.totalFiles} 个文件 / ${catalog.totalKB} KB · 未归类 ${catalog.unclassified.length}）`);
   for(const s of catalog.subsystems){
    console.log(`  [${s.id}] ${s.label} · ${s.fileCount} 文件 (${s.kb} KB)`);
    console.log(`      ${s.purpose}`);
    console.log(`      主入口：${s.entrypoints.join(' · ')}`);
   }
  }
  return;
 }
 if(command==='smart-verify'){
  if(output||isolated||fault)throw Error('smart-verify 仅支持文件路径/节点 ID 以及 --json');
  const requested=values.map(value=>path.isAbsolute(value)?rel(value):value.replaceAll('\\','/').replace(/^\.\//,''));
  const plan=workspaceVerification(requested,{exe});
  const disk=diskBuild(exe);
  plan.daily=dailyReference({buildId:disk.build?.build_id,runtime:sourceIdentity().runtime,nodes:plan.affectedNodes,
   scene:'smart-verify',stable:disk.state==='pass'});
  if(!isJson)console.log(lastCheck(plan.daily));
  if(isJson)console.log(JSON.stringify(plan,null,2));
  else{
   console.log(`中枢精准验证规划 · 目标 ${plan.inputs.length} 项 · 影响节点 ${plan.affectedNodes.length} 个（含邻居 ${plan.impactedNeighbors}）`);
   for(const gap of plan.unmapped)console.log('  未匹配验证：'+gap.file+' · '+gap.reason);
   if(plan.goPackages.length)console.log('  Go 包：'+plan.goPackages.join(', '));
   if(plan.nodeTests.length)console.log('  Node 单测：'+plan.nodeTests.join(', '));
   printReview(plan);
   for(const step of plan.commands)console.log(`  [${step.stage}] (${step.cwd}) ${step.command}`);
  }
  return;
 }
 if(command==='context'){
  if(output||isolated||fault)throw Error('context 只支持文件路径、节点或元件标识以及 --json');
  const context=workingView({exe,snapshotPath:snapshotFile(),requested:values.map(value=>path.isAbsolute(value)?rel(value):value.replaceAll('\\','/').replace(/^\.\//,''))});
  if(isJson)console.log(JSON.stringify(context,null,2));
  else{
   console.log('中枢 · '+context.snapshot.detail+' · '+context.changes.length+' 处工程变更');
   const {files,nodes,checks}=context.coverage;
   console.log('  文件待验 '+files.pending+' · 当前范围 '+files.scope+' · 无映射 '+files.unmapped+' · 节点无直接检查 '+nodes.unchecked);
   console.log('  直接检查 '+JSON.stringify(checks.direct)+' · 关联检查 '+JSON.stringify(checks.related));
   for(const item of context.scope.nodes)console.log(item.id+'  '+item.label+'  '+item.paths.join('、'));
   for(const {file,review} of context.scope.files)if(review){
     const hint=review.scenes.length?' · 可关联复查 '+review.scenes.join('、'):'';
     console.log((review.kind==='removed'?'检查移除项  ':'无直接映射  ')+file+'  '+review.guide+hint);
    }
   printReview(context);
   for(const command of context.suggested)console.log(command);
  }
  return;
 }
}

function printReview({candidate,review}){
 console.log('  '+candidate.detail);
 if(review.first.length)console.log('  优先复核  '+review.first.join('、'));
 if(review.related.length)console.log('  邻接影响  '+review.related.join('、'));
 if(review.hints.length)console.log('  人工核对线索  '+review.hints.join('、'));
 if(candidate.alternate)console.log('  查询的是另一个候选，回放时请明确指定同一份 EXE。');
 if(candidate.state!=='match')console.log('  先查本地代码和已有回执，核实候选后再安排隔离回放。');
}
function editionReport({values,exe,output,isJson}){
 const dir=editionsDir();
 const target=(values[0]||'all').toLowerCase();
 const ids=target==='all'?listEditions(dir):[target];
 if(!ids.length)throw Error('未找到任何版本配方');
 const integrity=verifyEditionIntegrity(root,ids);
 const graph=buildGraph(),matchModule=moduleMatcher();
 const editions=ids.map(id=>{
  const r=resolveEdition(id,dir);
  const nodes=Object.values(graph.nodes).filter(n=>r.modules.includes(matchModule(n).module)).map(n=>n.id);
  return {id:r.id,title:r.title,product:r.product,exe:r.exe,output:r.output,modules:r.modules,capabilities:r.capabilities,nodeCount:nodes.length};
 });
 if(isJson)console.log(JSON.stringify({ok:integrity.ok,issues:integrity.issues,editions},null,2));
 else{
  for(const e of editions)console.log(`版本 ${e.id}（${e.product}）· 输出 ${e.output} · 模块 ${e.modules.length} 个 [${e.modules.join(', ')}] · 能力 ${e.capabilities.length} 项 · 拓扑节点 ${e.nodeCount} 个`);
  if(integrity.issues.length)for(const issue of integrity.issues)console.log('问题 · '+issue);
  else console.log('版本模块边界与依赖校验通过。');
 }
 if(!integrity.ok)process.exitCode=1;
 return;
}

async function observationReport({command,values,exe,output,isJson,isolated,fault,installed}){
 if(command==='sol-response'){
  if(values.length||output||fault||isolated)throw Error('该检查只支持 --json。');
  const live=await liveSession(exe,project(osRoot)),disk=diskBuild(exe),build=buildOf(disk);
  if(live.state!=='pass'||!sameBuild(live.build,build)||build.runtime!==sourceIdentity().runtime)throw Error('实例或资源与当前研发构建不符，未请求。');
  const receipt=await liveSession(exe,project(osRoot),{operation:command,expected:live});
  if(!receipt.report)throw Error('未取得回执。');
  receipt.daily=installed?await readDaily(exe,live,disk,build.runtime):noDaily('unavailable');
  const dir=path.join(dataDir(),'model-checks');
  const file=assertOrdinaryOutputPath(path.join(dir,new Date().toISOString().replaceAll(':','-')+'.json'),'模型核验输出路径');
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.writeFileSync(file,JSON.stringify(receipt),{flag:'wx'});
  console.log(JSON.stringify(receipt.report));if(receipt.report.status!=='pass')process.exitCode=1;return;
 }
 if(['coverage','walk','inventory','hub-profile','contact-lab'].includes(command)){
  if(values.length||isolated||fault||output)throw Error('不支持的覆盖检查参数');
  const {discover,coverageStatus}=await import('./coverage.mjs');
  const folder=dataDir();
  const baseline=path.join(folder,'control-inventory.json'),latest=path.join(folder,'desktop-walk.json');
  const disk=diskBuild(exe),build=buildOf(disk),sources=sourceIdentity(),runtime=sources.runtime;
  if(command==='coverage'){
   const catalog=discover(buildGraph(),root);
   const prior=readOptionalJson(baseline),walk=currentProbe(latest,build,runtime);
   const out=coverageStatus(catalog,walk.sample,Array.isArray(prior.value?.candidates)?prior.value.candidates:null);
   out.probe=walk.status;
   out.daily=dailyReference({buildId:build.build_id,runtime,nodes:Object.keys(buildGraph().nodes),scene:command,stable:disk.state==='pass'});
   if(isJson)console.log(JSON.stringify(out,null,2));
   else console.log('控件/绑定候选 '+out.sources.length+' · 缺少对应断言 '+out.unasserted+' · '+(out.newCount===null?'已建立可比基线':'较上次新增 '+out.newCount)+'。详情：coverage --json');
   if(installed)writeSnapshot(baseline,catalog);
   return;
  }
  const live=await liveSession(exe,project(osRoot));
  if(build.runtime!==runtime)throw Error('可加载资源与构建清单不同；请重建研发版并重新打开，再采集控件操作。');
  if(live.state!=='pass'||!sameBuild(live.build,build))throw Error(live.reason||'在线构建与磁盘收据不同，未操作。');
  const observed=await liveSession(exe,project(osRoot),{operation:command==='walk'?'navigation':command,expected:live});
  if(!observed.report)throw Error(observed.reason||'窗口没有返回检查收据。');observed.runtime=runtime;
  observed.daily=installed?await readDaily(exe,live,disk,runtime):noDaily('unavailable');
  if(!isJson)console.log(dailySummary(observed.daily));
  if(command!=='inventory'){
   const end=diskBuild(exe);
   if(!sameSources(sourceIdentity(),sources)||disk.binarySHA!==end.binarySHA||disk.receiptSHA!==end.receiptSHA)
    throw Error('操作期间源码或磁盘构建发生变化，不能归为本次验收。');
   const dir=path.join(folder,command==='walk'?'walks':command);
   const file=assertOrdinaryOutputPath(path.join(dir,new Date().toISOString().replaceAll(':','-')+'.json'),'观测回执输出路径');
   fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
   observed.scenario=command==='walk'?'walks':command;
   fs.writeFileSync(file,JSON.stringify(observed),{flag:'wx'});
   if(installed)writeSnapshot(command==='walk'?latest:path.join(folder,command+'-latest.json'),observed);
   if(observed.report.status!=='pass')process.exitCode=1;
   console.log(isJson?JSON.stringify(observed,null,2):command+' '+observed.report.status+' · '+observed.report.steps.length+' 步 · '+(observed.report.reason||file));
  }else console.log(isJson?JSON.stringify(observed,null,2):'当前首页可见交互元素 '+observed.report.controls.length+' 个。');
  return;
 }
}

async function inspectDesktop({command,values,exe,output,isJson,isolated,fault,installed,watch,interval,count}){
 if(['check','live','capture','launch'].includes(command)){
  if(values.length||fault||isolated||command!=='capture'&&output)throw Error('不支持的现场检查参数');
  if(command==='capture'){
   if(!output||path.extname(output).toLowerCase()!=='.png')throw Error('截图须用 --out 指定一个新的 PNG 路径。');
   assertOrdinaryOutputPath(output,'截图输出路径');
  }
  if(command==='live'&&watch){
   const last=await watchLive(exe,project(osRoot),{interval,count,isJson});
   if(last&&(!last.online||last.state==='fail'||last.state==='blocked'))process.exitCode=1;
   return;
  }
  const livePromise=liveSession(exe,project(osRoot));
  if(command==='capture'){
   const live=await livePromise;
   if(!live.online)throw Error(live.reason);
   console.log(JSON.stringify(await screenShot(live,output),null,2));return;
  }
  if(command==='live'){
   const live=await livePromise;
   if(isJson)console.log(JSON.stringify({live},null,2));
   else{
    console.log(live.online?`当前研发实例 · PID ${live.pid} · ${live.build?.build_id||'待核对'} · ${live.reason||live.state}`:'现场 · '+live.reason);
    const reload=describeReload(live.identity?.reload);
    if(reload)console.log(reload);
    if(live.online&&live.findings?.length){
     console.log('现场告警：'+live.findings.map(f=>`${f.level} · ${f.page} · ${f.label}`).join('；'));
    }
    if(live.online&&live.runtimeHealth){
     const rh=live.runtimeHealth;
     if(rh.activeSystemErrors||rh.hostErrorCount||rh.configErrors||rh.configWarnings||rh.recentFailureDumps){
      console.log(`运行态体检：活跃报错 ${rh.activeSystemErrors}（未读 ${rh.unreadSystemErrors}）· 宿主异常 ${rh.hostErrorCount} · 配置错误/警告 ${rh.configErrors}/${rh.configWarnings} · 近7天失败转储 ${rh.recentFailureDumps}（详情：node 中枢/AIDEBUG/hub.mjs doctor）`);
     }
    }
   }
   if(!live.online||live.state==='fail'||live.state==='blocked')process.exitCode=1;
   return;
  }
  const inventory={},shortcutPromise=desktopShortcut(project(exeName)),disk=diskBuild(exe),current=sourceIdentity(inventory);
  const [live,shortcut]=await Promise.all([livePromise,shortcutPromise]);
  const launch=launchStatus(shortcut,disk,live,resourceStatus(buildOf(disk),current.runtime,disk));
  const result=command==='check'?await statusSnapshot(exe,disk,current,inventory):null;
  const checks=result?.snapshot;
  const sampled=installed?await readDaily(exe,live,disk,current.runtime):noDaily('unavailable');
  const end=diskBuild(exe);
  const stable=disk.binarySHA===end.binarySHA&&disk.receiptSHA===end.receiptSHA&&sameSources(current,sourceIdentity());
  launch.collection=stable?{state:'pass'}:{state:'expired',detail:'采集过程中磁盘构建或源码发生变化'};
  const daily=stable?sampled:noDaily('unstable');
  if(checks){
   checks.daily=daily;
   checks.launch=launch;
   checks.collection=launch.collection;
   if(installed&&stable){writeSnapshot(result.file,result.catalog);writeSnapshot(snapshotFile(),{...checks,workspaceIndex:result.workspace});}
  }
  if(isJson)console.log(JSON.stringify({live,launch,checks,daily},null,2));
  else{
   console.log('桌面快捷方式 · '+shortcut.detail+(shortcut.target?' · '+shortcut.target:''));
   console.log('磁盘发布 · '+disk.detail+(disk.build?' · '+disk.build.build_id:'')+' · '+launch.resources.detail);
   console.log(live.online?'当前研发实例 · PID '+live.pid+' · '+(live.build?.build_id||'待核对'):'现场 · '+live.reason);
   if(live.online&&live.reason)console.log(live.reason);
   if(launch.online.matchesDisk===false)console.log('磁盘发布与在线实例的构建身份不同。');
   if(launch.online.matchesWorkspace===false)console.log('在线实例的发布资源与当前工作区不同。');
   console.log('Workspace · '+(launch.workspace.state==='pass'?'顶栏入口可见，命中正常':launch.workspace.detail||'现场入口或画布检查失败'));
   console.log(dailySummary(daily));
   if(!stable)console.log(launch.collection.detail);
   if(live.online)for(const s of live.surfaces)console.log('  '+s.page+' · '+(s.visible?'可见':'未显示')+' · '+(s.view||'—')+(s.dialogs?.length?' · 弹窗 '+s.dialogs.join(', '):''));
   if(live.online)console.log('现场：'+(live.findings.length?live.findings.map(f=>f.level+' · '+f.page+' · '+f.label).join('；'):live.surfaces.some(s=>s.visible&&!s.loading&&!s.unavailable)?'已观察的可见页面未见这些异常。':'没有可供检查的可见页面，未作视觉判断。'));
   if(live.online&&live.runtimeHealth){
    const rh=live.runtimeHealth;
    if(rh.activeSystemErrors||rh.hostErrorCount||rh.configErrors||rh.configWarnings||rh.recentFailureDumps){
     console.log(`运行态体检：活跃报错 ${rh.activeSystemErrors}（未读 ${rh.unreadSystemErrors}）· 宿主异常 ${rh.hostErrorCount} · 配置错误/警告 ${rh.configErrors}/${rh.configWarnings} · 近7天失败转储 ${rh.recentFailureDumps}（详情：node 中枢/AIDEBUG/hub.mjs doctor）`);
    }
   }
   if(checks?.mapIssues)console.log('地图或源码异常 '+checks.mapIssues+' 项。运行 AIDEBUG.cmd status 定位文件与行号。');
   if(checks)console.log('原窗操作：'+checks.walk.state+' · '+checks.walk.steps+' 步。交互候选 '+checks.coverage.candidates+'，未有对应断言 '+checks.coverage.needsAssertion+'，'+(checks.coverage.newCount===null?'已建立可比基线':'新增 '+checks.coverage.newCount)+'。');
   if(checks)console.log('联系人隔离检查 '+checks.probes['contact-lab'].state+'；中枢专项 '+checks.probes['hub-profile'].state+'。');
   if(checks)console.log('登记检查：通过 '+checks.passed+'，待复验 '+checks.pending+'，失败 '+checks.failed+'。历史证据不代表当前实屏。');
  }
  if(!stable||[shortcut.state,disk.state,launch.online.state,launch.workspace.state].includes('fail')||launch.resources.state==='mismatch'||
   checks?.failed||checks?.mapIssues||checks?.walk.state==='fail'||Object.values(checks?.probes||{}).some(p=>p.state==='fail'))process.exitCode=1;
  return;
 }
}

async function runIsolated({command,values,exe,output,isolated,fault,installed}){
 if(command==='live-coding'){
  if(!isolated)throw Error('live-coding 真实云端模型验收须显式加 --isolated。');
  const tokensFile=process.env.AIEYRA_LIVE_TOKENS_FILE||'';
  if(!tokensFile||!fs.existsSync(tokensFile))throw Error('请设置环境变量 AIEYRA_LIVE_TOKENS_FILE 指向非管理员测试密钥文件。');
  const extraEnv={AIEYRA_LIVE_TOKENS_FILE:tokensFile};
  if(process.env.AIEYRA_LIVE_MODELS)extraEnv.AIEYRA_LIVE_MODELS=process.env.AIEYRA_LIVE_MODELS;
  await coordinatedReplay('live-coding',()=>replay('live-coding',{exe,output,allowNetwork:true,extraEnv}));
  return;
 }
 if(command==='replay'){
  if(!isolated)throw Error('未启动回放。普通检查请运行 AIDEBUG.cmd。确需隔离样本须显式加 --isolated。');
  await coordinatedReplay(values[0],ticket=>replay(values[0],{exe,output,fault,
   ticket:installed&&!fault&&!output?ticket:undefined}));return;
 }
}

function queryAtlas({command,values,output,isJson,isolated,fault,installed}){
 if(command==='atlas'){
  if(output||isolated||fault||!installed)throw Error('atlas 只支持可选关键词与 --json');
  const graph=buildGraph(),city=readCityGraph(graph),match=moduleMatcher();
  const data=projectAtlas({graph,city,query:values.join(' '),moduleOf:file=>match({source:{file}}).module});
  if(isJson)console.log(JSON.stringify(data,null,2));
  else{
   console.log('工程地图  '+data.files+' 个文件  '+data.board+' 份主板源码  '+data.reachable+' 个静态入口可达文件  '+data.matched+' 个匹配');
   console.log('文件引用 '+data.fileReferences+'  目录引用 '+data.directoryRefs.length+'  未解析引用 '+data.unresolved.length+'  入口外未解析引用 '+data.unresolvedOutsideEntries.length);
   const keyword=values.join(' ').trim().toLowerCase();
   for(const rpc of data.rpc.filter(item=>item.name===keyword)){
    for(const [label,ref] of [['分发',rpc.dispatch],['登记',rpc.catalog],...rpc.mentions.map(r=>['字面引用',r])]){
     if(ref)console.log('  '+label+' '+ref.file+' L'+ref.line);
    }
   }
   if(!values.length)for(const [kind,n] of Object.entries(data.count))console.log('  '+kind+'  '+n);
   else for(const row of data.rows.slice(0,25)){
    console.log('['+row.owner+' · '+row.role+'] '+row.path);
    for(const [label,list] of [['入口',row.entries],['检查',row.checks],['测试引用',row.testImports.map(r=>r.file)],['接口',row.rpc]]){
     if(list.length)console.log('  '+label+' '+list.length+'  '+(list.includes(keyword)?[keyword]:list.slice(0,5)).join('  '));
    }
   }
   if(data.matched>25)console.log('使用 --json 查看全部记录。静态关联不代表已实测。');
   for(const issue of data.problems)console.log(issue.file+' L'+issue.line+' '+issue.message);
  }
  if(data.problems.length||data.unresolved.length)process.exitCode=1;
  return;
 }
 if(command==='city'){
  const graph=buildGraph(),city=readCityGraph(graph);
  const index=cityIndex(city,Object.values(graph.nodes).map(n=>({...n,entry:n.source,source:undefined})));
  const query=values.join(' ').trim();
  const matches=query?index.find(query,Infinity):[];
  const rows=matches.map(row=>index.describe(row.id));
  const summary={files:city.totalFiles,components:city.components.length,links:city.edges.length,
    goAvailable:city.goAvailable,matched:rows.length};
  if(isJson)console.log(JSON.stringify({...summary,rows},null,2));
  else{
   console.log('中枢工程主板 · 工作区  '+summary.files+' 份源码  '+summary.components+' 个元件  '+summary.links+' 条静态引用');
   for(const row of rows.slice(0,12)){
    console.log('['+(row.type==='城区'?'区域':row.type)+'] '+row.title+'  '+row.id+'  '+(row.path||''));
    for(const route of row.rpc||[])if(query&&route.name.includes(query))console.log('  '+route.name+'  分发 L'+(route.dispatch?.line||'?')+'  目录 L'+(route.catalog?.line||'?'));
    for(const [label,items] of [['具名导入',row.named],['登记使用',row.registered],['直接引用方',row.consumers],['静态入口',row.entries],['检查',row.checks],['未入图',row.missing]]){
     if(items?.length)console.log('  '+label+' '+items.length+'  '+items.join('  '));
    }
   }
   if(rows.length>12)console.log('共 '+rows.length+' 条，--json 可查看全部');
   if(query&&!rows.length)console.log('未匹配。可按元件 ID、导出名或文件路径查询。');
  }
  return;
 }
 if(command==='library'){
  const regFile=project('中枢/AIDEBUG/知识库/素材库/registry.json');
  const reg=json(regFile);
  const q=(values.join(' ')||'').trim().toLowerCase();
  const list=reg.components.filter(c=>!q||[c.id,c.name,c.category,c.source,c.reuse_rule,...(c.exports||[]),...(c.consumers||[])].some(s=>String(s).toLowerCase().includes(q)));
  if(isJson)console.log(JSON.stringify({updated_at:reg.updated_at,total:reg.components.length,matched:list.length,components:list},null,2));
  else{
   console.log(`UI 基建素材库（共 ${reg.components.length} 项，匹配 ${list.length} 项 · 更新 ${reg.updated_at}）`);
   for(const c of list){
    console.log(`  [${c.category}] ${c.id} · ${c.name}`);
    console.log(`      源码：${c.source} | 状态：${(c.states||[]).join('/')}`);
    if(c.missing_states?.length)console.log('      状态缺口：'+c.missing_states.join('；'));
    console.log(`      复用：${c.reuse_rule}`);
   }
  }
  return;
 }
 if(command==='consensus'){
  const kbDir=project('中枢/AIDEBUG/知识库');
  const docs=[];
  const walkMd=dir=>{
   if(!fs.existsSync(dir))return;
   for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const full=path.join(dir,e.name);
    if(e.isDirectory())walkMd(full);
    else if(e.isFile()&&e.name.endsWith('.md'))docs.push(rel(full));
   }
  };
  walkMd(kbDir);
  const q=(values.join(' ')||'').trim().toLowerCase();
  const result=queryConsensus(docs,file=>reading(project(file)),q);
  const hits=result.matches;
  if(!isJson&&result.handoff){
   for(const hit of hits)console.log(hit.title+'  ['+hit.file+'#L'+hit.line+']\n'+hit.excerpt+'\n');
   for(const gap of result.handoff.gaps)console.log('待核对 · '+gap);
   if(result.handoff.choices.length)console.log(result.handoff.choices.join(' / '));
   return;
  }
  if(!isJson&&hits.length===1&&hits[0].file.includes('/共识/模块/')&&hits[0].excerpt.startsWith('---')){
   console.log(hits[0].excerpt);return;
  }
  if(isJson)console.log(JSON.stringify(result,null,2));
  else{
   console.log(`开发知识库拓扑（共 ${docs.length} 份活文档，匹配 ${hits.length} 段）`);
   for(const h of hits.slice(0,12))console.log(`- [${h.file}] ${h.title}`);
   if(q&&hits.length)console.log('\n'+hits[0].excerpt);
  }
  return;
 }
}

function auditReport({command,values,exe,isJson,fault}){
 const graph=buildGraph(),data=summarize(graph,savedEvidence(),exe);
 const reg=fs.existsSync(project('中枢/AIDEBUG/知识库/素材库/registry.json'))?json(project('中枢/AIDEBUG/知识库/素材库/registry.json')):{components:[]};
 const net=networkOf(data);
 const reachableSet=new Set(graph.reachable);
 // Source candidates are review aids. Only the rendered surface can tell
 // a metadata chain from a literal name, a parser or a screen reader label.
 const sources=projectFiles().map(rel);
 const uiFiles=sources.filter(f=>(f.startsWith(desktop+'/ui/')||f.startsWith(osRoot+'/Program/official/')||
  f.startsWith(osRoot+'/Theme/')||/^中枢\/AIDEBUG\/map[^/]*\.mjs$/.test(f))&&/\.(?:c?js|mjs|html)$/.test(f)&&
  !/(?:\/vendor\/|\/node_modules\/|\.min\.|\.test\.|\/tests?\/|\/fixtures?\/)/.test(f));
 const chainedLabels=[];
 for(const file of uiFiles)reading(project(file)).split(/\r?\n/).forEach((line,i)=>{
  if(/^\s*(?:\/\/|\/\*|\*|<!--)/.test(line))return;
  const joined=/\.join\(\s*['"] · ['"]\s*\)/.test(line);
  if(joined||/ · .+ · /.test(line))chainedLabels.push({file,line:i+1,reason:joined?'join':'multiple'});
 });
 const desktopSources=sources.filter(f=>f.startsWith(desktop+'/ui/')&&/\.(?:mjs|js|css)$/i.test(f)&&!f.includes('/vendor/')&&!/[.-]test\./.test(f));
 const unreachableUi=desktopSources.filter(f=>!reachableSet.has(f));
 const compatibility=new Set(Object.values(json(project(osRoot+'/Contracts/desktop-current.json')).files).map(record=>record.path));
 const retainedCompatibility=unreachableUi.filter(f=>compatibility.has(f)),candidates=unreachableUi.filter(f=>!compatibility.has(f));
 const applicable=data.rows.filter(row=>row.status!=='na'),passed=applicable.filter(row=>row.status==='pass').length,failed=applicable.filter(row=>row.status==='fail').length;
 const scenes=[...new Set(applicable.map(row=>row.scene).filter(Boolean))].map(scene=>{
  const checks=applicable.filter(row=>row.scene===scene);
  const run=data.runs.find(row=>row.scene===scene&&!row.fault);
  const count=status=>checks.filter(row=>row.status===status).length;
  return {scene,passed:count('pass'),failed:count('fail'),blocked:count('blocked'),expired:count('expired'),unknown:count('unknown'),
   buildId:run?.build?.build_id??null,observation:run?.observation??null,firstBreak:run?.firstBreak??null,
   reasons:run?.reasons??[],measurements:checks.filter(r=>r.status!=='expired'&&Number.isFinite(r.durationMs))
    .map(({id,status,durationMs,phase,failureSource,captures})=>({id,status,durationMs,phase,failureSource,captures}))};
 });
 const summary=verification(applicable);
 const auditReport={
  daily:compareDaily(data,'audit'),buildId:data.build.build_id,
  resources:data.resources,
  editionIntegrity:data.editionIntegrity||{ok:true,issues:[],editions:[]},
  editions:net.editions,
  quality:assessQuality(net,data.rows,{buildId:data.build.build_id}),
  overallScore:summary.score,decidedPassRate:summary.decidedPassRate,next:nextCheck(applicable),
  ratings:data.ratings,
  checks:summary,
  scenes,
  zones:net.zones.map(z=>({id:z.id,domain:z.domainLabel,label:z.label,nodes:z.nodeCount,score:z.score,health:z.health,issues:z.issues})),
  coverage:{
   declarationsWithoutCheck:Object.values(graph.nodes).filter(n=>!n.checks.length).map(n=>n.id),
   nodesWithoutCheck:net.nodes.filter(n=>!n.checkIds.length).map(n=>n.id),
   edgesToReview:data.edges.filter(e=>e.status!=='observed').map(e=>({
    from:e.from,to:e.to,source:{file:e.source.file,line:e.source.line},status:e.status,
    checks:e.checks,scenes:e.scenes,
    reason:e.status==='broken'?'声明端点缺失':!e.checks.length?'静态绑定未登记直接检查':'本版没有该绑定的通过记录',
    verify:e.scenes.length?e.scenes.map(scene=>'node 中枢/AIDEBUG/hub.mjs replay '+scene+' --isolated'):
     ['node 中枢/AIDEBUG/hub.mjs trace '+e.from]
   }))
  },
  chainStability:{totalEdges:data.edges.length,observedEdges:data.edges.filter(e=>e.status==='observed').length,brokenEdges:data.edges.filter(e=>e.status==='broken').length,unresolvedStaticRefs:data.unresolved.length},
  workspaceRPC:{total:graph.workspaceRPC.length,unpaired:graph.workspaceRPC.filter(r=>!r.dispatch||!r.catalog).map(r=>r.name)},
  typography:{files:uiFiles.length,candidates:chainedLabels,verified:false},
  deadCodeCandidates:{count:candidates.length,sample:candidates.slice(0,20),files:candidates,retainedCompatibility},
  uiLibrary:{registeredComponents:reg.components.length,categories:reg.categories?.length||0,uiScore:data.ratings.find(r=>r.dimension==='ui')?.score??null,motionScore:data.ratings.find(r=>r.dimension==='motion')?.score??null,visualScore:data.ratings.find(r=>r.dimension==='visual')?.score??null},
  specs:{total:(graph.specs||[]).length,valid:(graph.specs||[]).filter(s=>s.valid).length,broken:(graph.specs||[]).filter(s=>!s.valid).length},
  blindSpots:analyzeBlindSpots(graph),
  risks:data.risks.length,
  mapIssues:data.problems.length+data.evidenceErrors.length,
 };
 if(!isJson)console.log(lastCheck(auditReport.daily));
 if(isJson)console.log(JSON.stringify(auditReport,null,2));
 else{
  console.log(`=== AIDEBUG 全面质量审计（build=${auditReport.buildId.slice(0,12)}）===`);
  console.log(`登记检查通过率 ${summary.score===null?'待评':summary.score+'%'} · 通过 ${passed}/${summary.total} · 失败 ${failed} · 受阻 ${summary.blocked} · 过期 ${summary.expired} · 未验 ${summary.unknown} · 风险 ${auditReport.risks} · 地图问题 ${auditReport.mapIssues}`);
  console.log(`版本边界：${auditReport.editionIntegrity.ok?'通过':'失败（'+auditReport.editionIntegrity.issues.length+'）'} · `+(auditReport.editions||[]).map(e=>`${e.product}(${e.moduleCount}模块/${e.nodeCount}节点)`).join(' / '));
  const next=auditReport.next;
  if(next){
   console.log('优先检查 '+[next.id,next.phase,next.source,next.reason].filter(Boolean).join(' · ').replace(/\s+/g,' ').slice(0,270));
   console.log('  '+next.command);
  }
  for(const row of scenes)console.log(`  ${row.scene}：通过 ${row.passed} / 失败 ${row.failed} / 受阻 ${row.blocked} / 过期 ${row.expired} / 未验 ${row.unknown}`+(row.firstBreak?' · 首个断点 '+row.firstBreak:''));
  console.log(`链路稳定性：${auditReport.chainStability.observedEdges}/${auditReport.chainStability.totalEdges} 已实窗验证 · 断链 ${auditReport.chainStability.brokenEdges} · 静态待核对 ${auditReport.chainStability.unresolvedStaticRefs}`);
  console.log(`界面文案源文件 ${uiFiles.length} 份，分隔符串接候选 ${chainedLabels.length} 处（静态提示，需看实际渲染）`);
  console.log(`UI 基建素材库：已登记 ${auditReport.uiLibrary.registeredComponents} 个可复用元件（UI ${auditReport.uiLibrary.uiScore??'待评'} / 动效 ${auditReport.uiLibrary.motionScore??'待评'} / 视觉 ${auditReport.uiLibrary.visualScore??'待评'}）`);
  console.log(`AI-SPEC 代码路标：已登记 ${auditReport.specs.total} 条（有效 ${auditReport.specs.valid} / 断链 ${auditReport.specs.broken}）`);
  console.log(`已开发区域 0-Check 盲区：成熟区 ${auditReport.blindSpots.matureZeroCheckCount} 个 / 全部 ${auditReport.blindSpots.totalZeroCheck}/${auditReport.blindSpots.totalNodes} 个（详情：node 中枢/AIDEBUG/hub.mjs doctor）`);
  console.log(`静态未达候选 ${candidates.length} 个；另有 ${retainedCompatibility.length} 个兼容资源保留。静态未达不等于死代码。`);
  for(const z of auditReport.zones)console.log(`  [${z.domain}] ${z.label}：节点 ${z.nodes} · 通过率 ${z.score==null?'待评':z.score+'%'} · 状态 ${z.health}`);
 }
 if(auditReport.checks.failed||auditReport.mapIssues||auditReport.specs.broken||!auditReport.editionIntegrity.ok)process.exitCode=1;
 return;
}

async function verifyRepairs({command,values,exe,output,isJson,isolated,fault,record,installed}){
 if(output||fault||record&&isolated)throw Error('检查不接受输出目录或演示故障，登记与隔离复验需分别执行');
 if(command==='verification-coverage'){
  if(isolated||values.length)throw Error('verification-coverage 只读，支持 --json 和 --exe');
  const {verificationCoverage}=await import('./verification-coverage.mjs');
  const {graph,data,quality,network,buildId}=evaluateWorkspaceEvidence({exe,includeGo:true,includeEditionIntegrity:true});
  const matrix=verificationCoverage({graph,quality,network,rows:data.rows,buildId});
  matrix.daily=compareDaily(data,'verification-coverage');
  if(!isJson)console.log(lastCheck(matrix.daily));
  if(isJson)console.log(JSON.stringify(matrix,null,2));
  else{
   for(const m of matrix.modules)console.log(m.label+' · '+m.nodes+' 个节点 · 已验证 '+m.verified+' · 失败 '+m.failed+' · 部分 '+m.partial+' · 未测 '+m.unmeasured);
   for(const n of matrix.nodes)console.log(n.id+' · '+n.credibility+' · '+(n.next[0]?.guide||'已达当前门槛'));
   const inv=matrix.inventory;
   console.log('仅链路检查 '+inv.edgeOnly+' 项，失败 '+inv.edgeFailures+' 项 · 无归属 '+inv.withoutOwner+' 项，失败 '+inv.unownedFailures+' 项');
   for(const c of matrix.unassignedChecks)console.log(c.id+' · '+c.state+' · '+(c.recheck||c.guide));
  }
  return;
 }
 const {planRepair,assessRepair}=await import('./repair-check.mjs');
 const {recordHistory}=await import('./diagnostic-history.mjs');
 const graph=buildGraph(),before=summarize(graph,record?savedEvidence():[],exe);
 const plan=planRepair(graph,values,before);
 const repairNodes=checkScope(graph,id=>plan.checks.includes(id));
 const profile=installed?profileDir():path.join(dataDir(),'candidate-rechecks');
 let result=plan;
 if(!plan.blockers.length&&record){
  if(before.evidenceErrors.length)result={...plan,state:'blocked',blockers:['receipts']};
  else result={...plan,state:'recorded',history:recordHistory({profileDir:profile,graph,buildId:plan.buildId,
   rows:before.rows.filter(r=>plan.checks.includes(r.id))})};
 }else if(!plan.blockers.length&&isolated){
  const {acceptanceSuite}=await import('./suite.mjs');
  const {file,report}=acceptanceSuite({mode:'repair',scenes:plan.scenes,nodes:repairNodes},{hubFile,exe,
   base:path.join(dataDir(),'acceptance'),runs:runsDir(),progress:s=>console.error(s.id+' · '+s.state)});
  const paths=report.steps.map(s=>s.evidence);
  const after=summarize(buildGraph(),paths,exe);
  result={...assessRepair({plan,before,after,report}),file,daily:report.daily};
  if(result.state!=='blocked'){
   try{
    result.history=recordHistory({profileDir:profile,graph,buildId:plan.buildId,
     rows:after.rows.filter(r=>plan.checks.includes(r.id)),verified:result.verified});
   }catch{result.history={state:'unavailable'};process.exitCode=1;}
  }
 }
 result.daily??=compareDaily(before,'repair',repairNodes);
 if(isJson)console.log(JSON.stringify(result,null,2));
 else{
  console.log(lastCheck(result.daily));
  console.log('登记断言复验 · '+result.state+' · '+plan.scenes.join('、')+' · '+plan.checks.length+' 项');
  if(result.blockers.length)console.log('受阻 · '+result.blockers.join('、'));
  if(result.unmapped.length)console.log('缺少直接实窗绑定 · '+result.unmapped.join('、'));
  if(result.file)console.log('本轮回执 · '+result.file);
  if(result.failed?.length)console.log('失败 · '+result.failed.join('、'));
  if(result.pending?.length)console.log('待确认 · '+result.pending.join('、'));
  if(result.history)console.log('新增记录 · '+(result.history.added??'无法写入'));
  console.log(plan.scope);
 }
 if(['failed','incomplete','blocked'].includes(result.state))process.exitCode=1;
}

async function testPlan({values,exe,output,isJson,isolated,fault}){
 const mode=values[0],graph=buildGraph();
 if(!['module','chain','full','desktop'].includes(mode))throw Error('用法：hub.mjs test <module <模块>|chain <起点> [终点]|full|desktop> [--isolated]');
 if(fault||output&&!isolated||values.length>(mode==='module'?2:mode==='chain'?3:1))throw Error('无效的验收参数');
 const allScenes=[...new Set(Object.values(graph.checks).map(c=>c.scene).filter(Boolean))];
 const plan={mode,scenes:[],nodes:[],edges:[],goFilter:null};
 if(mode==='full'||mode==='desktop'){
  plan.scenes=allScenes;plan.nodes=Object.keys(graph.nodes);plan.edges=graph.edges;
  if(mode==='full')plan.goFilter='.';
 }else if(mode==='module'){
  const target=(values[1]||'').toLowerCase();
  if(!target)throw Error('请指定模块或区域名，例如 home / contacts / settings / hub-dev / core / topbar');
  const matchModule=moduleMatcher();
  const matchedNodes=Object.values(graph.nodes).filter(n=>{
   const own=matchModule(n);
   return n.id.toLowerCase().includes(target)
    ||zoneOfNode(n.id).toLowerCase().includes(target)
    ||n.label.toLowerCase().includes(target)
    ||(own.module||'').toLowerCase()===target
    ||(own.moduleTitle||'').toLowerCase().includes(target);
  });
  if(!matchedNodes.length)throw Error('未匹配到模块节点：'+target);
  plan.nodes=matchedNodes.map(n=>n.id);
  const nodeSet=new Set(plan.nodes);
  plan.edges=graph.edges.filter(e=>nodeSet.has(e.from)||nodeSet.has(e.to));
  const scenes=new Set();
  for(const n of matchedNodes)for(const cid of n.checks)if(graph.checks[cid]?.scene)scenes.add(graph.checks[cid].scene);
  for(const e of plan.edges)for(const s of e.scenes)scenes.add(s);
  plan.scenes=[...scenes];
  if(target.includes('contact'))plan.goFilter='TestContactEffectsPersistAndValidate|TestBuiltinContact|TestConversationContacts';
  else if(target.includes('core'))plan.goFilter='.';
 }else if(mode==='chain'){
  const startId=values[1],endId=values[2];
  if(!startId||!graph.nodes[startId])throw Error('起点节点不存在：'+(startId||'(空)')+'；请先用 find 查询');
  if(endId&&!graph.nodes[endId])throw Error('终点节点不存在：'+endId);
  if(!endId){
   const walked=traverse(graph,[startId],false);
   plan.nodes=walked.ids;plan.edges=walked.edges;
  }else{
   // Shortest/all reachable path edges between startId and endId
   const fwd=traverse(graph,[startId],false),bwd=traverse(graph,[endId],true);
   const inter=new Set(fwd.ids.filter(id=>bwd.ids.includes(id)));
   if(!inter.size)throw Error(`未找到从 ${startId} 到 ${endId} 的有向链路`);
   plan.nodes=[...inter];
   plan.edges=graph.edges.filter(e=>inter.has(e.from)&&inter.has(e.to));
  }
  const scenes=new Set();
  for(const id of plan.nodes)for(const cid of graph.nodes[id].checks)if(graph.checks[cid]?.scene)scenes.add(graph.checks[cid].scene);
  for(const e of plan.edges)for(const s of e.scenes)scenes.add(s);
  plan.scenes=[...scenes];
 }
 if(!isolated){
  const disk=diskBuild(exe);
  plan.daily=dailyReference({buildId:disk.build?.build_id,runtime:sourceIdentity().runtime,scene:plan.mode,nodes:plan.nodes,stable:disk.state==='pass'});
 }
 if(isJson&&!isolated){console.log(JSON.stringify({daily:plan.daily,mode:plan.mode,nodes:plan.nodes,edges:plan.edges.map(e=>`${e.from}->${e.to}`),scenes:plan.scenes,goFilter:plan.goFilter,dryRun:true},null,2));return;}
 if(!isJson)console.log(`AIDEBUG 智能测试计划 [${plan.mode}]：覆盖节点 ${plan.nodes.length} 个、链路 ${plan.edges.length} 条、实窗场景 [${plan.scenes.join(', ')||'无'}]`);
 if(!isolated){console.log(lastCheck(plan.daily));console.log('提示：当前为 dry-run 链路规划，追加 --isolated 将实际执行对应的隔离回放与校验。');return;}
 const {acceptanceSuite}=await import('./suite.mjs');
 const {file,report}=acceptanceSuite(plan,{hubFile,exe,output,base:path.join(dataDir(),'acceptance'),runs:runsDir(),
  progress:row=>console.error(row.id+' · '+row.state)});
 if(isJson)console.log(JSON.stringify({file,...report},null,2));
 else{console.log('验收报告 · '+report.state+' · '+file);console.log(lastCheck(report.daily));}
 if(report.state!=='pass')process.exitCode=1;
 return;
}

async function queryGraph({command,values,exe,output,isJson}){
 const graph=buildGraph(),value=values[0];
 const emit=result=>console.log(JSON.stringify(result,null,2));
 if(command==='find'){
  const matches=findNodes(graph,value);
  if(isJson)emit(matches);
  else for(const n of matches)console.log(`${n.id} · ${n.label} [${n.moduleTitle||n.module||'未分组'} · ${n.editions.join('/')||'未分配'}] · ${n.source.file}:${n.source.line}`);
  if(!matches.length)process.exitCode=1;
 }else if(command==='trace'||command==='impact'){
  const node=graph.nodes[value];if(!node)throw Error('节点不存在。先用 find 查询。');
  const report=summarize(graph,values.length>1?values.slice(1):savedEvidence(),exe);
  const result=traverse(report,[value],command==='impact'),imports=staticImpact(graph,node.source.file);
  const goPackage=report.go.packages.find(item=>(node.source.file.endsWith('.go')?item.compiledGo:item.files).includes(node.source.file));
  const goConsumers=goPackage?report.go.packages.filter(item=>item.imports.includes(goPackage.id)).map(item=>item.id):[];
  if(isJson)emit({node,...result,imports,goPackage,goConsumers});
  else{
   console.log(node.label+' · '+node.source.file+':'+node.source.line);
   for(const e of result.edges)console.log(`  ${e.from} → ${e.to} · ${e.binding} · ${e.source.file}:${e.source.line} · ${e.scenes.join(', ')}`);
   if(command==='impact'){
    for(const row of imports.direct)console.log('  '+(row.reachable?'静态可达':'登记来源未追到入口')+' '+row.from+':'+row.line);
    console.log('  从桌面入口静态追到 '+imports.activeEntries.length+' 个；动态关系以场景实测为准。');
    if(goPackage)console.log('  Go 包 '+goPackage.id+'；直接上游：'+(goConsumers.join(', ')||'无本地引用包'));
   }
  }
 }else if(command==='module'){
  if(values.length!==1||!graph.nodes[value])throw Error('指定一个已登记的节点 ID。先用 find 查询。');
  const data=summarize(graph,savedEvidence(),exe),snapshot=desktopStatus(data);
  if(['core.launch','desktop.main','ui.entry','workspace.entry','workspace.canvas','hub.entry'].includes(value)){
   const [shortcut,live]=await Promise.all([desktopShortcut(project(exeName)),liveSession(exe,project(osRoot))]);
   snapshot.launch=launchStatus(shortcut,data.disk,live,data.resources);
  }
  const record=moduleRecord(snapshot,value);
  record.daily=compareDaily(data,'module',[value]);
  if(!isJson)console.log(lastCheck(record.daily));
  if(isJson)emit(record);
  else{
   console.log(`${record.node.label} · ${record.node.state} · 模块 ${record.moduleTitle||record.module||'未归属'}（${record.editions?.join('/')||'—'}）· ${record.node.entry.file}:${record.node.entry.line} · ${record.node.target}`);
   for(const edge of record.dependencies)console.log(`  ${edge.from} → ${edge.to} · ${edge.state} · ${edge.binding}`);
   for(const doc of record.documents)console.log(`  ${doc.label} · ${doc.file}${doc.line?':'+doc.line:''} · ${doc.detail||doc.title}`);
   for(const check of record.checks)console.log(`  ${check.id} · ${check.state} · ${check.observation||check.definedAt?.file||check.detail}`);
   for(const gap of record.gaps)console.log('  待补 · '+gap);
  }
 }else if(['status','graph','open','desktop-status'].includes(command)){
  const data=summarize(graph,values.length?values:savedEvidence(),exe);
  data.daily=compareDaily(data,'status');
  if(command==='desktop-status')emit({...desktopStatus(data),dailyReference:data.daily});
  else if(command==='graph'||command==='open'){
   const out=command==='open'?path.join(dataDir(),'map.html'):output||path.join(fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-map-')),'AIDEBUG.html');
   const template=reading(project('中枢/AIDEBUG/map.html'));
   const html=template.replace('/* AIDEBUG-CSS */',()=>reading(project('中枢/AIDEBUG/map.css')))
    .replace('<!-- AIDEBUG-DATA -->',()=>JSON.stringify(mapData(data)).replaceAll('<','\\u003c'))
    .replace('/* AIDEBUG-SCRIPT */',()=>reading(project('中枢/AIDEBUG/map-inspector.mjs')).replace(/<\/script/gi,'<\\/script'));
   if(command==='open'){writeAtomicOrdinaryFile(out,html);}
   else{const safeOut=assertOrdinaryOutputPath(out,'地图输出路径');fs.mkdirSync(path.dirname(safeOut),{recursive:true,mode:0o700});fs.writeFileSync(safeOut,html,{flag:'wx'});}
   console.log(out);
  }else if(isJson)emit(data);
  else{
   console.log(lastCheck(data.daily));
   for(const row of data.ratings)console.log(`${row.label}：${row.score??'待评'} · 已判定 ${row.decided}/${row.applicable}`);
   for(const row of data.risks)console.log(`${row.risk} · ${row.id} · ${row.status}${row.detail?' · '+row.detail:''}`);
   for(const problem of data.problems)console.log('地图问题 · '+problem.message+' · '+problem.file+':'+problem.line);
   for(const problem of data.evidenceErrors)console.log('证据无法读取 · '+problem.message);
   if(data.unresolved.length)console.log(`静态引用待核对 ${data.unresolved.length} 条；含可能未启用的分支，不算死代码。`);
  }
 }else throw Error(help);
}

async function main(){
 const [command='check',...args]=process.argv.slice(2);
 if(command==='materials'){
  const {runMaterials}=await import('./material-inventory.mjs');
  return runMaterials(args);
 }
 if(command==='review'){
  const {runReview}=await import('./cultivation-review.mjs');
  return runReview(args,profileDir(),snapshotFile(),workingView);
 }
 if(command==='candidate'){
  const {candidate}=await import('./joint-candidate.mjs');
  const result=candidate(args);
  console.log(JSON.stringify(result));
  if(result.ok===false)process.exitCode=1;
  return;
 }
 if(command==='windows'){
  if(process.platform!=='win32'||args.length!==1||args[0]!=='--isolated')throw Error('仅支持 Windows 上的 windows --isolated');
  console.error('独立输入模拟不启动日用 OS，不具备日用操作证据。');
  const result=spawnSync('python',['-B','-X','utf8',project(debug+'/settings-controls/computer_audit.py'),'--isolated'],{cwd:root,stdio:'inherit',windowsHide:true});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;return;
 }
 if(command==='startup'){
  if(process.platform!=='win32'||args.length!==1||args[0]!=='--isolated')throw Error('仅支持 Windows 上的 startup --isolated');
  const disk=diskBuild(project(exeName)),runtime=sourceIdentity().runtime;
  const result=spawnSync('python',['-B','-X','utf8',project(debug+'/settings-controls/edition_smoke.py')],{cwd:root,stdio:'inherit',windowsHide:true,timeout:420000});
  if(result.error)throw result.error;
  const end=diskBuild(project(exeName));
  console.error('研发版启动 · '+lastCheck(dailyReference({buildId:disk.build?.build_id,runtime,nodes:['os.home'],scene:command,
   stable:disk.state==='pass'&&end.state==='pass'&&disk.binarySHA===end.binarySHA&&disk.receiptSHA===end.receiptSHA&&sourceIdentity().runtime===runtime})));
  process.exitCode=result.status??1;return;
 }
 if(command==='home-reset'){
  const {runGoWithToolchainFallback}=await import('./evidence-plan.mjs');
  const result=runGoWithToolchainFallback(['run','-mod=readonly','./cmd/aidebug-home',...args],{
   cwd:project('中枢/Core'),
   env:homeResetEnvironment(),
   spawn:spawnSync,
   findHealthy:findHealthyGoToolchain,
   readMinVersion:readRequiredGoVersion,
   stdio:'inherit',
  });
  if(result.error)throw result.error;
  process.exitCode=result.status??1;return;
 }
 if(command==='storage'){
  const storage=(await import('../../核心/OS/Contracts/storage/profile.cjs')).default;
  const areas=(await import('../../核心/OS/Contracts/storage/paths.cjs')).default;
  const dir=profileDir(),marker=storage.readMarker(dir);if(marker?.state!=='ready')throw Error('研发资料尚未就绪。');
  const owner=storage.bind(path.join(dir,marker.config)),locations=[{id:'config',owner:'config-service',path:owner.config},{id:'hub-events',owner:'desktop',path:path.join(dir,'center','diagnostics',owner.id)},...areas.describe(dir).map(({id,owner,path})=>({id,owner,path})),{id:'aidebug',owner:'hub',path:dataDir()}];
  if(args.includes('--json'))console.log(JSON.stringify(locations.map(row=>({...row,exists:fs.existsSync(row.path)})),null,2));
  else console.log('研发配置：'+owner.config+'\n日志与收据：'+dataDir()+'\n已有存储归属 '+locations.length+' 项，详见 storage --json。');
  return;
 }
 if(command==='resource-digest'){console.log(sourceIdentity().runtime);return;}
 if(command==='atlas'&&args.includes('--topology')){
  if(args.length!==1)throw Error('atlas --topology 单独使用');
  const graph=buildGraph();
  if(graph.problems.length)throw Error(graph.problems.map(r=>r.file+':'+r.line+' '+r.message).join('\n'));
  process.stdout.write(topologyMarkdown(graph));return;
 }
 if(command==='build-network'){
  const graph=buildGraph();
  if(graph.problems.length)throw Error(graph.problems.map(r=>r.file+':'+r.line+' '+r.message).join('\n'));
  const integrity=verifyEditionIntegrity(root);
  if(!integrity.ok)throw Error(integrity.issues.join('\n'));
  // Keep a bundled topology relocatable. Resolve source URLs in its owning installation.
  const file=project('中枢/AIDEBUG/network.json'),body=JSON.stringify(networkOf(graph),function(key,value){
   if(key==='url'&&this.file&&String(value).startsWith('file:'))return undefined;
   return value;
  })+'\n';
  if(!fs.existsSync(file)||reading(file)!==body)writeAtomicTextSync(file,body);
  const cityFile=project('中枢/AIDEBUG/code-city.json'),cityBody=JSON.stringify(readCityGraph(graph))+'\n';
  if(!fs.existsSync(cityFile)||reading(cityFile)!==cityBody)writeAtomicTextSync(cityFile,cityBody);
  return;
 }
 // AI-CHAIN: hub.engine -> hub.local | local 命令分派本地观测 CLI
 if(command==='local'){const r=spawnSync('python',['-B','-X','utf8',project('中枢/AIDEBUG/local/cli.py'),...args],{cwd:root,windowsHide:true,stdio:'inherit'});if(r.error)throw r.error;process.exitCode=r.status??1;return;}
 if(command==='--help'||command==='help'){console.log(help);return;}
 if(command==='hot'){
  const {handoff,hotTarget}=await import('./live-handoff.mjs');
  const target=hotTarget(args);
  const result=await handoff(target,project(exeName),project(osRoot));
  if(args.includes('--json'))console.log(JSON.stringify(result));
  else console.log('已核对 '+target+' 交接 · 宿主 '+result.previousHost+' → '+result.host+
   ' · Link '+result.previousOffice+' → '+result.office+' · '+result.elapsedMs+' ms');
  return;
 }
 const watch=command==='agent-test'&&args.includes('--watch');
 const background=command==='agent-test'&&args.includes('interactive')&&args.includes('--background');
 const monitor=background&&args.includes('--monitor');
 const options=parseHubOptions(command,args.filter(key=>!(watch&&key==='--watch'||background&&key==='--background'||monitor&&key==='--monitor')));
 if(command==='agent-test'){
  if(options.values[0]==='interactive'){
   if(watch===background||!options.isolated||!options.output||options.isJson||options.fault||
    options.values.length>3||options.values.length>=2&&options.values[1]!=='html')
    throw Error('用法：agent-test interactive [html [上轮目录]] --isolated (--watch | --background [--monitor]) --out <新目录> [--exe <隔离候选>]');
   const {codingSession}=await import('./coding-session.mjs');
   return coordinatedReplay('agent-test.interactive',()=>codingSession({...options,watch,background,monitor,seed:options.values[2],html:options.values[1]==='html'}));
  }
  if(options.values.length===1&&options.values[0]==='parity'){
   if(watch||options.fault||!options.isolated&&(!options.installed||options.output))
    throw Error('只读日用用 agent-test parity，候选须加 --isolated');
   const {testLaunchParity}=await import('./agent-test.mjs');
   return options.isolated?coordinatedReplay('agent-test.parity',()=>testLaunchParity(options)):testLaunchParity(options);
  }
  if(options.values.length===1&&options.values[0]==='code'){
   if(!options.isolated||!options.installed||options.output||options.isJson||options.fault)
    throw Error('用法：agent-test code --isolated');
   return coordinatedReplay('agent-test.code',async()=>{
    const d=diskBuild(options.exe),s=sourceIdentity();
    if(d.state!=='pass'||s.runtime!==d.build.runtime)throw Error('Code 联测需当前构建');
    await import('./code-map-driver.mjs');
    if(!sameSources(sourceIdentity(),s)||diskBuild(options.exe).binarySHA!==d.binarySHA)
     throw Error('联测期间源文件或构建已变更，请重测');
   });
  }
  if(!options.isolated||!options.installed&&!options.output||options.fault||options.values.length>1||
    options.values.length&&options.values[0]!=='peers')throw Error('用法：agent-test [peers] --isolated [--out 新目录] [--json]');
  const {agentTest}=await import('./agent-test.mjs');
  return coordinatedReplay('agent-test',()=>agentTest({...options,watch,peers:options.values[0]==='peers'}));
 }
 if(['repair-check','verification-coverage'].includes(command))return verifyRepairs(options);
 if(['link','doctor','sense','growth','evidence-plan','heal-plan'].includes(command))return officeDiagnostics(options);
 if(['contracts','subsystems','smart-verify','context'].includes(command))return verificationPlan(options);
 if(command==='edition')return editionReport(options);
 if(['sol-response','coverage','walk','inventory','hub-profile','contact-lab'].includes(command))return observationReport(options);
 if(['check','live','capture','launch'].includes(command))return inspectDesktop(options);
 if(options.isolated&&!['replay','test','live-coding'].includes(command))throw Error('--isolated 仅用于隔离回放、live-coding 或 test 执行');
 if(['live-coding','replay'].includes(command))return runIsolated(options);
 if(['atlas','city','library','consensus'].includes(command))return queryAtlas(options);
 if(command==='cultivation'){
  if(options.values.length||options.output||process.stdin.isTTY)throw Error('请通过标准输入提交一条栽培请求');
  const chunks=[];let bytes=0;
  for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>8192)throw Error('请求超过 8 KiB');chunks.push(chunk);}
  let req;try{req=JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/,''));}catch{throw Error('栽培请求 JSON 无效');}
  const {cultivationRequest}=await import('./cultivation-worker.mjs');
  const profile=profileDir();
  const result=await cultivationRequest(profile,req,async()=>{
   const data=summarize(buildGraph(),savedEvidence(),options.exe);
   return (await measuredQuality(data,options.exe)).quality;
  });
  if(req.op==='self'&&req.lookup==='swe-verified'){
   const {lookupVerified}=await import('./cultivation-bench.mjs');
   result.publicReference=await lookupVerified(profile,result);
  }
  console.log(JSON.stringify(result));
  return;
 }
 // AI-CHAIN: hub.engine -> hub.growth | 只读汇总工程证据及当前研发工位计数
 if(command==='observe'){
  if(options.values.length||options.output||options.isolated||options.fault||!options.installed)throw Error('observe 仅支持 --json');
  const {collectObservation,describeObservation}=await import('./observation-audit.mjs');
  const before=sourceIdentity(),ev=evaluateWorkspaceEvidence({exe:options.exe,includeGo:true,includeEditionIntegrity:true});
  const live=await liveSession(options.exe,project(osRoot)).catch(()=>null);
  const link=await readLinkSummary(profileDir(),{liveBuild:live?.online?live.build?.build_id:null}).catch(()=>null);
  const daily=await readDaily(options.exe,live,ev.data.disk,before.runtime);
  const end=diskBuild(options.exe);
  const stable=end.binarySHA===ev.data.disk?.binarySHA&&end.receiptSHA===ev.data.disk?.receiptSHA&&sameSources(before,sourceIdentity());
  const report=collectObservation({...ev,live,link,stable,daily});
  console.log(options.isJson?JSON.stringify(report,null,2):describeObservation(report));
  return;
 }
 if(command==='quality'){
  const graph=buildGraph(),data=summarize(graph,savedEvidence(),options.exe);
  const current=options.live?await measuredQuality(data,options.exe):null;
  const q=current?.quality??assessQuality(networkOf(data),data.rows,{buildId:data.build.build_id});
  const id=options.values[0];
  const value=id?(Object.hasOwn(q.nodes,id)?q.nodes[id]:q.modules.find(x=>x.id===id)):q;
  if(!value)throw Error('节点或模块未登记');
  const nodes=id?(q.nodes[id]?[id]:Object.keys(q.nodes).filter(k=>q.nodes[k].module===id)):Object.keys(q.nodes);
  const daily=current?safeDaily({...current.daily,operations:current.daily.operations.filter(r=>nodes.some(id=>dailyApplies(id,r)))}):
   compareDaily(data,'quality',nodes);
  if(options.isJson||id)console.log(JSON.stringify({...value,...(current?{observation:current.observation}:{}),daily},null,2));
  else{
   console.log(current?dailySummary(daily):lastCheck(daily));
   if(current){
    const states={current:'同版观测',offline:'实例离线',unavailable:'观测不可用',paused:'暂停中',waiting:'等待新样本',stale:'样本过期',mismatch:'工作区、构建或实例未对齐，未采用当前样本'};
    console.log('感知  '+states[current.observation.state]+'  纳入 '+current.observation.readings+' 条');
   }
   console.log('有判定证据 '+q.overview.known+' / '+q.overview.total+' 个节点，可评级 '+q.overview.verified+' 个，证据覆盖 '+q.overview.confidence+'%');
   const {reviewGap}=await import('./cultivation-policy.mjs');
   const attention=q.queue.map(id=>q.nodes[id]).filter(n=>n.priority>0&&n.state!=='na'&&!reviewGap(n));
   if(!attention.length)console.log('暂无新增复核项。缺测与过期记录请查看节点详情。');
   for(const n of attention.slice(0,12))console.log(n.id,n.grade,n.confidence+'%',n.gapReason||'已复核',n.next);
  }
  return;
 }
 if(command==='audit')return auditReport(options);
 if(command==='test')return testPlan(options);
 return queryGraph(options);
}
if(workerData?.kind==='aieyra-workspace')parentPort.postMessage(workingView(workerData));
else if(process.argv[1]&&path.resolve(process.argv[1])===hubFile){
 try{await main();}catch(error){console.error(error.message);process.exitCode=1;}
}
