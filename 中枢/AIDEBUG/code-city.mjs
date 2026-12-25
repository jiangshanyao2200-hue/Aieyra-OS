// AI-CHAIN: hub.engine -> hub.map | Index source banks, real file dependencies and registered components for the motherboard. | center | center.neural
import fs from 'node:fs';
import path from 'node:path';
import {project,projectFiles,rel,sha} from './project-sources.mjs';
import {zoneOfNode} from './zones.mjs';
import {entryPaths} from './project-atlas.mjs';

// Ordered by specificity. Keep very small modules and style sheets. A shared
// entry point can be only one line, and still be the thing a maintainer needs.
const districts=[
 ['core','核心服务','runtime.core','#efa85f',['Core']],
 ['desktop','桌面宿主','runtime.shell','#6ab6ff',['Client/Desktop']],
 ['workspace','工作区','runtime.shell','#84ceff',['Program/workspace']],
 ['link','Link','runtime.shell','#64deca',['Program/official/link']],
 ['browser','浏览器','runtime.shell','#68d6e8',['Program/official/browser']],
 ['home','首页与联系人','runtime.chat','#60dbba',['Program/os','Program/contacts']],
 ['settings','设置','runtime.settings','#b1de84',['Program/settings']],
 ['programs','程序装配','runtime.shell','#819de9',['Program']],
 ['api','模型协议','runtime.core','#efba80',['API','Config']],
 ['tool','工具与契约','runtime.core','#efa079',['Tool','Agent','Contracts','InternalLink']],
 ['theme','主题与光圈','dev.library','#5cd6df',['Theme','Halo']],
 ['shared','共用界面','dev.library','#63e0db',['中枢/UI']],
 ['assembly','启动与装配','runtime.core','#e8b471',['中枢/Core']],
 ['aidebug','诊断工具','dev.aidebug','#b89bf9',['中枢/AIDEBUG','中枢/Agent']],
].map(([id,label,hubZone,color,dirs])=>({id,label,hubZone,color,
 roots:dirs.map(dir=>(dir.startsWith('中枢/')?dir:'核心/OS/'+dir)+'/')}));
const excluded=/\/(?:vendor|test|tests|__pycache__|runtime-bundle|assets|fonts|media)\/|\/test_[^/]*\.py$|(?:_test\.go|[.-]test\.[cm]?js|replays\.cjs|neural-check\.cjs|neural-load\.cjs)$/i;
const source=/\.(?:go|[cm]?js|css|html|py)$/i;

function extractDeclarations(repoPath,text){
 const out=new Set();
 if(repoPath.endsWith('.go')){
  for(const m of text.matchAll(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)|^type\s+([A-Za-z_]\w*)/gm)){
   const name=m[1]||m[2];
   if(name)out.add(name);
  }
 }else if(repoPath.endsWith('.py')){
  for(const m of text.matchAll(/^(?:async\s+)?(?:def|class)\s+([A-Za-z_]\w*)/gm))out.add(m[1]);
 }else if(repoPath.endsWith('.css')){
  for(const m of text.matchAll(/^([.#][a-zA-Z][\w-]{2,})\s*[{,]/gm))out.add(m[1]);
 }else{
  for(const m of text.matchAll(/^(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm))out.add(m[1]);
 }
 return [...out];
}

const moduleExts=['','.mjs','.cjs','.js','.json','/index.mjs','/index.cjs','/index.js'];
function resolveRepoPath(baseDir,raw,hasFile){
 if(!raw||typeof raw!=='string'||raw.startsWith('http:')||raw.startsWith('https:')||raw.startsWith('data:'))return null;
 const clean=raw.split(/[?#]/,1)[0].replaceAll('\\','/');
 if(!clean)return null;
 const joined=path.posix.normalize(baseDir?path.posix.join(baseDir,clean):clean);
 if(joined==='..'||joined.startsWith('../')||path.posix.isAbsolute(joined))return null;
 for(const ext of moduleExts){
  const candidate=joined+ext;
  if(hasFile(candidate))return candidate;
 }
 return null;
}

function literalBranches(expr){
 const s=expr.trim();
 if(!s)return [];
 if((s[0]==="'"||s[0]==='"')&&s.at(-1)===s[0]&&s.slice(1,-1).indexOf(s[0])<0)return [s.slice(1,-1)];
 let depth=0,q=-1,colon=-1,quote='';
 for(let i=0;i<s.length;i++){
  const ch=s[i];
  if(quote){if(ch==='\\')i++;else if(ch===quote)quote='';continue;}
  if(ch==="'"||ch==='"'){quote=ch;continue;}
  if(ch==='('||ch==='['||ch==='{')depth++;
  else if(ch===')'||ch===']'||ch==='}')depth--;
  else if(!depth){
   if(ch==='?'&&q<0)q=i;
   else if(ch===':'&&q>=0){colon=i;break;}
  }
 }
 if(q>0&&colon>q){
  const out=[...literalBranches(s.slice(q+1,colon)),...literalBranches(s.slice(colon+1))];
  return out.slice(0,6);
 }
 return [];
}

function splitCallArgs(raw){
 const args=[];
 let depth=0,start=0,quote='';
 for(let i=0;i<raw.length;i++){
  const ch=raw[i];
  if(quote){if(ch==='\\')i++;else if(ch===quote)quote='';continue;}
  if(ch==="'"||ch==='"'){quote=ch;continue;}
  if(ch==='('||ch==='['||ch==='{')depth++;
  else if(ch===')'||ch===']'||ch==='}'){
   if(depth===0){args.push(raw.slice(start,i));return args;}
   depth--;
  }else if(ch===','&&depth===0){
   args.push(raw.slice(start,i));start=i+1;
  }
 }
 return null;
}

function lineAt(text,index){
 let line=1;
 for(let i=0;i<index&&i<text.length;i++)if(text.charCodeAt(i)===10)line++;
 return line;
}

function scanHostPathCalls(file,text,allSet,emit,preloadNames=[]){
 const dir=path.posix.dirname(file);
 const callRe=/\b(?:path|require\(\s*['"](?:node:)?path['"]\s*\))\s*\.\s*(?:join|resolve)\s*\(\s*__dirname\s*,/g;
 for(const m of text.matchAll(callRe)){
  const args=splitCallArgs(text.slice(m.index+m[0].length));
  if(!args?.length)continue;
  let combos=[''];
  for(const arg of args){
   const opts=literalBranches(arg);
   if(!opts.length){combos=[];break;}
   const next=[];
   for(const prefix of combos)for(const opt of opts)if(next.length<8)next.push(prefix?prefix+'/'+opt:opt);
   combos=next;
  }
  if(!combos.length)continue;
  const line=lineAt(text,m.index);
  for(const relSeg of combos){
   const resolved=resolveRepoPath(dir,relSeg,allSet);
   if(resolved)emit(file,resolved,line,'host');
  }
 }
 // Match local helper wrappers like: const page = name => pathToFileURL(path.join(__dirname, '../ui', name)).href
 const helperRe=/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*=>[^\n;]*?\bjoin\(\s*__dirname\s*,\s*(['"])([^'"]+)\3\s*,\s*\2\s*\)/g;
 for(const m of text.matchAll(helperRe)){
  const [,fn,, ,baseSeg]=m;
  const invokeRe=new RegExp('\\b'+fn+'\\(\\s*([\'"])([^\'"]+)\\1\\s*\\)','g');
  for(const c of text.matchAll(invokeRe)){
   const resolved=resolveRepoPath(dir,baseSeg+'/'+c[2],allSet);
   if(resolved)emit(file,resolved,lineAt(text,c.index),'host');
  }
 }
 // Match preloadDir: __dirname passed into shared browser/window runtimes that join(preloadDir, '<script>').
 const preloadPass=text.match(/\bpreloadDir\s*:\s*__dirname\b/);
 if(preloadPass&&preloadNames.length){
  const line=lineAt(text,preloadPass.index);
  for(const name of preloadNames){
   const resolved=resolveRepoPath(dir,name,allSet);
   if(resolved)emit(file,resolved,line,'preload');
  }
 }
 // Match resources.cjs Config/*.json lookups.
 if(file.endsWith('/resources.cjs')){
  for(const m of text.matchAll(/\bread\(\s*(['"])([^'"/\\]+\.json)\1/g)){
   const resolved=resolveRepoPath('核心/OS/Config',m[2],allSet);
   if(resolved)emit(file,resolved,lineAt(text,m.index),'config');
  }
 }else if(text.includes('resources.cjs')){
  for(const m of text.matchAll(/resources\.cjs['"]\s*\)\s*\.\s*read\(\s*(['"])([^'"/\\]+\.json)\1/g)){
   const resolved=resolveRepoPath('核心/OS/Config',m[2],allSet);
   if(resolved)emit(file,resolved,lineAt(text,m.index),'config');
  }
 }
 // Match project(...) / osRoot+'...' literal JSON/script references in diagnostic & host modules.
 for(const m of text.matchAll(/\bproject\(\s*(?:osRoot\s*\+\s*)?(['"])([^'"]+\.(?:json|mjs|cjs|js|ps1))\1\s*\)/g)){
  const prefix=m[0].includes('osRoot')?'核心/OS':'';
  const resolved=resolveRepoPath(prefix,m[2].replace(/^\/+/,''),allSet);
  if(resolved)emit(file,resolved,lineAt(text,m.index),'host');
 }
}

function scanPythonRefs(file,text,allSet,emit){
 const dir=path.posix.dirname(file);
 const roots=[dir];
 const prodIdx=file.indexOf('/product/');
 if(prodIdx>0){
  const prodBase=file.slice(0,prodIdx+'/product'.length);
  for(const sub of ['runtime','office/service'])if(!roots.includes(prodBase+'/'+sub))roots.push(prodBase+'/'+sub);
 }
  const resolvePy=(modPath,baseRoots)=>{
  const relMod=modPath.replaceAll('.','/');
  for(const r of baseRoots){
   for(const cand of [r+'/'+relMod+'.py',r+'/'+relMod+'/__init__.py']){
    const norm=path.posix.normalize(cand);
    if(allSet(norm))return norm;
   }
  }
  return null;
 };
 let lineNo=0;
 for(const rawLine of text.split(/\r?\n/)){
  lineNo++;
  const s=rawLine.trim();
  if(!s||s.startsWith('#'))continue;
  const fromMatch=s.match(/^from\s+(\.+|[A-Za-z_][\w.]*|\.+[A-Za-z_][\w.]*)\s+import\s+([^\n#]+)/);
  if(fromMatch){
   const [,spec,namesRaw]=fromMatch;
   const dots=spec.match(/^\.+/)?.[0].length||0;
   const rest=spec.slice(dots);
   let baseRoots=roots;
   if(dots>0){
    let anchor=dir;
    for(let i=1;i<dots;i++)anchor=path.posix.dirname(anchor);
    baseRoots=[anchor];
   }
   if(rest){
    const modTarget=resolvePy(rest,baseRoots);
    if(modTarget)emit(file,modTarget,lineNo,'python');
   }
   for(const part of namesRaw.split(',')){
    const sym=part.trim().split(/\s+as\s+/)[0].trim();
    if(!sym||sym==='*'||sym.startsWith('('))continue;
    const subSpec=rest?rest+'.'+sym:sym;
    const subTarget=resolvePy(subSpec,baseRoots);
    if(subTarget)emit(file,subTarget,lineNo,'python');
   }
   continue;
  }
  const impMatch=s.match(/^import\s+([A-Za-z_][\w.]*(?:\s*,\s*[A-Za-z_][\w.]*)*)/);
  if(impMatch){
   for(const part of impMatch[1].split(',')){
    const sym=part.trim().split(/\s+as\s+/)[0].trim();
    const target=resolvePy(sym,roots);
    if(target)emit(file,target,lineNo,'python');
   }
  }
  const rootJoin=s.match(/\bROOT(?:\.parents\[(\d+)\]|(\.parent))?\s*((?:\/\s*['"][^'"]+['"]\s*)+)/);
  if(rootJoin){
   const up=rootJoin[1]!==undefined?Number(rootJoin[1])+1:(rootJoin[2]?1:0);
   let base=dir;
   for(let i=0;i<up;i++)base=path.posix.dirname(base);
   const segs=[...rootJoin[3].matchAll(/['"]([^'"]+)['"]/g)].map(x=>x[1]);
   const resolved=resolveRepoPath(base,segs.join('/'),allSet);
   if(resolved)emit(file,resolved,lineNo,'python');
  }
  if(prodIdx>0){
   const prodBase=file.slice(0,prodIdx+'/product'.length);
   const prodJoin=s.match(/\bproduct_root\s*\/\s*(['"])([^'"]+)\1/);
   if(prodJoin){
    for(const prefix of [prodBase+'/office',prodBase]){
     for(const suffix of ['.py','/__init__.py','/bridge.py']){
      const cand=path.posix.normalize(prefix+'/'+prodJoin[2]+suffix);
      if(allSet(cand)){emit(file,cand,lineNo,'python');break;}
     }
    }
   }
  }
 }
}

function scanGoResourceRefs(file,text,allSet,allList,emit){
 const dir=path.posix.dirname(file);
 let lineNo=0;
 for(const rawLine of text.split(/\r?\n/)){
  lineNo++;
  const embed=rawLine.match(/^\s*\/\/go:embed\s+(.+)$/);
  if(embed){
   for(const pat of embed[1].trim().split(/\s+/)){
    if(!pat)continue;
    if(pat.includes('*')){
     const star=pat.indexOf('*');
     const prefix=path.posix.normalize(path.posix.join(dir,pat.slice(0,star)));
     const suffix=pat.slice(star+1);
     for(const f of allList){
      if(f.startsWith(prefix)&&f.endsWith(suffix)&&!f.slice(prefix.length,f.length-suffix.length).includes('/'))
       emit(file,f,lineNo,'embed');
     }
    }else{
     const target=path.posix.normalize(path.posix.join(dir,pat));
     if(allSet(target))emit(file,target,lineNo,'embed');
    }
   }
   continue;
  }
  if(text.includes('configResource(')){
   for(const m of rawLine.matchAll(/"([^"/\\]+\.json)"/g)){
    const target='核心/OS/Config/'+m[1];
    if(allSet(target))emit(file,target,lineNo,'config');
   }
  }else for(const m of rawLine.matchAll(/\bconfigResource\(\s*"([^"]+)"\s*\)/g)){
   const target='核心/OS/Config/'+m[1];
   if(allSet(target))emit(file,target,lineNo,'config');
  }
  for(const m of rawLine.matchAll(/"([A-Za-z0-9_./-]+\.(?:json|txt|pem|cjs|mjs|ico|png))"/g)){
   const target=resolveRepoPath(dir,m[1],allSet);
   if(target)emit(file,target,lineNo,'resource');
  }
 }
}

function readJsonOptional(relFile){
 try{return JSON.parse(fs.readFileSync(project(relFile),'utf8'));}catch{return null;}
}

// Resolve once, using the same binding graph as hub.mjs impact. Go's
// package relationships never identify a particular file as the callee.
export function buildCodeCity({graph,go}){
 const files=new Map(),texts=new Map();
 const entries=entryPaths(graph);
 const checks=new Map();
 const attach=(file,ids)=>{
  if(!file||!ids?.length)return;
  if(!checks.has(file))checks.set(file,new Set());
  for(const id of ids)if(graph.checks?.[id])checks.get(file).add(id);
 };
 for(const node of Object.values(graph.nodes)){
  attach(node.source.file,node.checks);
  attach(node.target,node.checks);
 }
 for(const edge of graph.edges||[])attach(edge.source?.file,edge.checks);
 const rawProjectFiles=projectFiles();
 const allList=rawProjectFiles.map(rel);
 const allSet=new Set(allList);
 const diskCheckCache=new Map();
 const hasRepoFile=candidate=>{
  if(!candidate||typeof candidate!=='string'||candidate.startsWith('..')||path.posix.isAbsolute(candidate))return false;
  if(allSet.has(candidate))return true;
  if(diskCheckCache.has(candidate))return diskCheckCache.get(candidate);
  const ok=!!fs.statSync(project(candidate),{throwIfNoEntry:false})?.isFile();
  diskCheckCache.set(candidate,ok);
  if(ok)allSet.add(candidate);
  return ok;
 };
 for(let i=0;i<rawProjectFiles.length;i++){
  const full=rawProjectFiles[i],file=allList[i];
  if(!source.test(file)||excluded.test(file))continue;
  const district=districts.find(d=>d.roots.some(root=>file.startsWith(root)));
  if(!district)continue;
  const text=fs.readFileSync(full,'utf8'),decls=extractDeclarations(file,text);
  texts.set(file,text);
  const lines=text?text.split(/\r?\n/).length-Number(text.endsWith('\n')):0;
  files.set(file,{id:'code:'+file,path:file,name:path.posix.basename(file),block:district.id,
   ext:path.posix.extname(file).slice(1),lines,symbols:decls.length,decls:decls.slice(0,12),
   ...(decls.length>12?{otherDecls:decls.slice(12)}:{}),
   digest:sha(text),imports:[],consumers:[],nodes:[],entries:entries.get(file)||[],checks:[...checks.get(file)||[]].sort()});
 }
 for(const node of Object.values(graph.nodes)){
  const item=files.get(node.target)||files.get(node.source.file);
  if(item)item.nodes.push(node.id);
 }
 const edges=[],links=new Map(),resourceLinks=[],resourceSeen=new Set();
 const addCityEdge=(from,to,ref)=>{
  const a=files.get(from),b=files.get(to);
  if(!a||!b||a===b||a.ext==='go')return false;
  const key=from+'>'+to;
  let edge=links.get(key);
  if(!edge){
   a.imports.push(to);b.consumers.push(from);
   edge={from:a.id,to:b.id,cross:a.block!==b.block,refs:[]};
   links.set(key,edge);edges.push(edge);
  }
  if(!edge.refs.some(r=>r.kind===ref.kind&&r.line===ref.line))edge.refs.push(ref);
  return true;
 };
 const recordBinding=(from,to,line=1,kind='resource',names=[])=>{
  if(!from||!to||from===to||!hasRepoFile(from)||!hasRepoFile(to))return;
  if(addCityEdge(from,to,{kind,line,names}))return;
  const key=from+'>'+to;
  if(resourceSeen.has(key))return;
  resourceSeen.add(key);
  resourceLinks.push({from,to,kind,line});
 };
 for(const {from,to,available,kind,names,line} of graph.imports){
  if(!available||from===to)continue;
  if(!addCityEdge(from,to,{kind,line,names}))recordBinding(from,to,line,kind,names);
 }
 // Scan static host loads, Python intra-package imports, Go embedded/config assets, and manifests.
 const preloadNamesSet=new Set(),preloadConsumers=[];
 for(const [file,text] of texts){
  if(!/\.[cm]?js$/i.test(file)||!text.includes('preloadDir'))continue;
  for(const m of text.matchAll(/\b(?:join|resolve)\(\s*preloadDir\s*,\s*(['"])([^'"]+\.[cm]?js)\1\s*\)/g)){
   preloadNamesSet.add(m[2]);
   preloadConsumers.push({file,name:m[2],line:lineAt(text,m.index)});
  }
 }
 const preloadNames=[...preloadNamesSet],preloadDirs=new Set();
 for(const [file,text] of texts){
  if(file.endsWith('.go'))scanGoResourceRefs(file,text,hasRepoFile,allList,recordBinding);
  else if(file.endsWith('.py'))scanPythonRefs(file,text,hasRepoFile,recordBinding);
  else if(/\.[cm]?js$/i.test(file)&&(text.includes('__dirname')||text.includes('project(')||text.includes('resources.cjs')||file.endsWith('/resources.cjs'))){
   if(/\bpreloadDir\s*:\s*__dirname\b/.test(text))preloadDirs.add(path.posix.dirname(file));
   scanHostPathCalls(file,text,hasRepoFile,recordBinding,preloadNames);
  }
 }
 for(const dir of preloadDirs)for(const {file,name,line} of preloadConsumers){
  const resolved=resolveRepoPath(dir,name,hasRepoFile);
  if(resolved)recordBinding(file,resolved,line,'preload');
 }
 // Scan excluded diagnostic/replay/build scripts & auxiliary Python tests so they link to their real runners.
 for(let i=0;i<rawProjectFiles.length;i++){
  const file=allList[i];
  if(texts.has(file)||file.includes('/vendor/')||file.includes('/node_modules/')||file.includes('/product/runtime/'))continue;
  if(/\.[cm]?js$/i.test(file)&&!/[.-]test\.[cm]?js$/i.test(file)){
   const text=fs.readFileSync(rawProjectFiles[i],'utf8');
   const dir=path.posix.dirname(file);
   for(const m of text.matchAll(/(?:\brequire|\bimport)\(\s*(['"])(\.[^'"]+)\1\s*\)|^\s*import\s+(?:[^'"]+\s+from\s+)?(['"])(\.[^'"]+)\2/gm)){
    const raw=m[2]||m[4];
    const resolved=resolveRepoPath(dir,raw,hasRepoFile);
    if(resolved)recordBinding(file,resolved,lineAt(text,m.index),'require');
   }
   if(text.includes('__dirname'))scanHostPathCalls(file,text,hasRepoFile,recordBinding);
  }else if(file.endsWith('.py')&&(file.startsWith('中枢/AIDEBUG/')||file.startsWith('核心/OS/AIDEBUG/'))){
   const text=fs.readFileSync(rawProjectFiles[i],'utf8');
   scanPythonRefs(file,text,hasRepoFile,recordBinding);
   if(file.startsWith('中枢/AIDEBUG/local/')&&file!=='中枢/AIDEBUG/local/cli.py'&&hasRepoFile('中枢/AIDEBUG/local/cli.py'))
    recordBinding('中枢/AIDEBUG/local/cli.py',file,1,'python');
   if(file.startsWith('核心/OS/AIDEBUG/')&&hasRepoFile('中枢/AIDEBUG/replays.cjs'))
    recordBinding('中枢/AIDEBUG/replays.cjs',file,1,'fixture');
  }else if(file.endsWith('.ps1')){
   const text=fs.readFileSync(rawProjectFiles[i],'utf8');
   const dir=path.posix.dirname(file);
   for(const m of text.matchAll(/Join-Path\s+\$(?:PSScriptRoot|root|project)\s+(['"])([^'"]+)\1/g)){
    const base=m[0].includes('$PSScriptRoot')?dir:'';
    const resolved=resolveRepoPath(base,m[2],hasRepoFile);
    if(resolved)recordBinding(file,resolved,lineAt(text,m.index),'build');
   }
   if(file==='中枢/Core/build.ps1'&&hasRepoFile('中枢/Core/cmd/aieyra-os/main.go')){
    recordBinding('中枢/Core/cmd/aieyra-os/main.go',file,1,'build-entry');
    if(hasRepoFile('核心/OS/Client/Desktop/assets/link.ico'))
     recordBinding(file,'核心/OS/Client/Desktop/assets/link.ico',1,'icon');
    if(hasRepoFile('核心/OS/Client/Desktop/tools/check.cjs'))
     recordBinding(file,'核心/OS/Client/Desktop/tools/check.cjs',1,'build-check');
   }
  }
 }
 // Bridge isolated desktop fixture runners (Desktop/test/*-electron.cjs & AIDEBUG/settings-controls/*.cjs) to replays.cjs when present.
 if(hasRepoFile('中枢/AIDEBUG/replays.cjs')){
  for(const file of allList){
   if((/^核心\/OS\/AIDEBUG\/(?:settings-controls\/[^/]+|ui-probe\/session|desktop-wire|appearance-review|settings-clearance)\.cjs$/.test(file)||
       /^核心\/OS\/Client\/Desktop\/test\/[^/]+-electron\.cjs$/.test(file)||
       /^中枢\/AIDEBUG\/(?:neural-(?:load|energy|branch-check)|browser-hints|partners-artist|studio-recovery|foundation)\.cjs$/.test(file)))
    recordBinding('中枢/AIDEBUG/replays.cjs',file,1,'fixture');
  }
 }
 // Structured JSON manifests & configuration catalogs.
 if(hasRepoFile('核心/OS/Config/提示词索引.json')){
  const idx=readJsonOptional('核心/OS/Config/提示词索引.json');
  for(const row of idx?.resources||[]){
   if(typeof row?.path==='string'){
    const target=path.posix.normalize('核心/OS/'+row.path);
    if(hasRepoFile(target))recordBinding('核心/OS/Config/提示词索引.json',target,1,'prompt-index');
   }
  }
  if(hasRepoFile('核心/OS/Agent/program/catalog.json')){
   const roles=readJsonOptional('核心/OS/Agent/program/catalog.json');
   if(Array.isArray(roles))recordBinding('核心/OS/Config/提示词索引.json','核心/OS/Agent/program/catalog.json',1,'prompt-catalog');
  }
 }
 if(hasRepoFile('核心/OS/Client/Desktop/assets/programs/identity.json')){
  const idMap=readJsonOptional('核心/OS/Client/Desktop/assets/programs/identity.json');
  if(idMap&&typeof idMap==='object'){
   for(const [id,info] of Object.entries(idMap)){
    const icon='核心/OS/Client/Desktop/assets/programs/'+(info?.icon||id)+'.ico';
    if(hasRepoFile(icon))recordBinding('核心/OS/Client/Desktop/assets/programs/identity.json',icon,1,'icon');
   }
  }
 }
 for(const file of allList){
  if(file.endsWith('/media.json')){
   const media=readJsonOptional(file);
   const dir=path.posix.dirname(file);
   for(const item of media?.items||[]){
    if(typeof item?.file==='string'){
     const target=resolveRepoPath(dir,item.file,hasRepoFile);
     if(target)recordBinding(file,target,1,'media');
    }
   }
  }else if(file.endsWith('/package.json')){
   const pkg=readJsonOptional(file);
   const dir=path.posix.dirname(file);
   const hostEntry=hasRepoFile(dir+'/host/main.cjs')?dir+'/host/main.cjs':
    (typeof pkg?.main==='string'?resolveRepoPath(dir,pkg.main,hasRepoFile):null);
   if(hostEntry){
    recordBinding(hostEntry,file,1,'package');
    const checkTool=dir+'/tools/check.cjs';
    if(hasRepoFile(checkTool))recordBinding(hostEntry,checkTool,1,'tooling');
   }
  }else if(file.endsWith('/os-assets.json')){
   const routes=readJsonOptional(file);
   const dir=path.posix.dirname(file);
   if(routes&&typeof routes==='object'){
    const webEntry=dir+'/product/office/web/index.html';
    if(hasRepoFile(webEntry))recordBinding(webEntry,file,1,'asset-routes');
    for(const mapped of Object.values(routes)){
     if(typeof mapped==='string'&&hasRepoFile(mapped))recordBinding(file,mapped,1,'asset-route');
    }
   }
  }else if(file.endsWith('/manifest.json')){
   const manifest=readJsonOptional(file);
   const dir=path.posix.dirname(file);
   const progRel=manifest?.entrypoints?.program;
   const agentRel=manifest?.entrypoints?.agent;
   if(typeof progRel==='string'){
    const progFile=resolveRepoPath(dir,progRel,hasRepoFile);
    if(progFile){
     const prog=readJsonOptional(progFile);
     const entryFile=typeof prog?.desktop?.entry==='string'?resolveRepoPath(dir,prog.desktop.entry,hasRepoFile):null;
     if(entryFile){
      recordBinding(entryFile,progFile,1,'program');
      recordBinding(entryFile,file,1,'manifest');
     }
     const tab=prog?.desktop?.navigation?.tab;
     if(typeof tab==='string'&&tab){
      for(const [uiFile,uiText] of texts){
       const uiNodes=files.get(uiFile)?.nodes;
       if(uiFile.startsWith('核心/OS/Client/Desktop/ui/')&&uiNodes?.length===1&&
          (uiText.includes("'"+tab+"'")||uiText.includes('"'+tab+'"'))){
        recordBinding(uiFile,file,1,'program-host');
        if(entryFile)recordBinding(uiFile,entryFile,1,'program-host');
       }
      }
     }
    }
   }
   if(typeof agentRel==='string'){
    const agentFile=resolveRepoPath(dir,agentRel,hasRepoFile);
    if(agentFile)recordBinding(agentFile,file,1,'manifest');
   }
   for(const presRel of [manifest?.presentation?.desktop?.entry,manifest?.presentation?.cli?.entry]){
    if(typeof presRel==='string'){
     const presFile=resolveRepoPath(dir,presRel,hasRepoFile);
     if(presFile&&files.has(presFile))recordBinding(presFile,file,1,'manifest');
    }
   }
   if(manifest?.files&&typeof manifest.files==='object'){
    for(const relMember of Object.keys(manifest.files)){
     const member=resolveRepoPath(dir,relMember,hasRepoFile);
     if(!member||member===file)continue;
     recordBinding(file,member,1,'manifest-file');
     if(files.has(member)&&(member.endsWith('.go')||files.get(member).nodes.length>0))
      recordBinding(member,file,1,'manifest');
    }
   }
  }
 }
 // Link edition recipes, UI registry, Contract mirrors, Link desktop shell, and CLI facades to their actual owners.
 if(hasRepoFile('核心/OS/Client/Desktop/host/edition.cjs')){
  for(const f of ['中枢/Core/editions/research.json','中枢/Core/editions/modules.json','核心/OS/Client/Desktop/host/edition.json'])
   if(hasRepoFile(f))recordBinding('核心/OS/Client/Desktop/host/edition.cjs',f,1,'edition');
 }
 if(hasRepoFile('中枢/AIDEBUG/知识库/素材库/registry.json')&&hasRepoFile('中枢/AIDEBUG/code-city.mjs')){
  recordBinding('中枢/AIDEBUG/code-city.mjs','中枢/AIDEBUG/知识库/素材库/registry.json',112,'registry');
 }
 if(hasRepoFile('核心/OS/Contracts/official-services.mjs')&&hasRepoFile('核心/OS/Contracts/official-services.json')){
  recordBinding('核心/OS/Contracts/official-services.json','核心/OS/Contracts/official-services.mjs',1,'mirror');
 }
 if(hasRepoFile('核心/OS/Contracts/source-history.json')&&hasRepoFile('中枢/AIDEBUG/contract-audit.mjs')){
  recordBinding('中枢/AIDEBUG/contract-audit.mjs','核心/OS/Contracts/source-history.json',1,'contract');
 }
 if(hasRepoFile('核心/OS/Program/official/link/product/desktop/link.cjs')){
  if(hasRepoFile('核心/OS/Client/Desktop/host/main.cjs'))
   recordBinding('核心/OS/Client/Desktop/host/main.cjs','核心/OS/Program/official/link/product/desktop/link.cjs',308,'link-desktop');
  for(const icon of ['icon.ico','icon.png','link-mark.ico','link-mark.png']){
   const f='核心/OS/Program/official/link/product/desktop/'+icon;
   if(hasRepoFile(f))recordBinding('核心/OS/Program/official/link/product/desktop/link.cjs',f,1,'icon');
  }
 }
 if(hasRepoFile('中枢/Agent/cli.mjs')&&hasRepoFile('中枢/Agent/ecosystem.mjs')){
  recordBinding('中枢/Agent/ecosystem.mjs','中枢/Agent/cli.mjs',1,'cli-entry');
  if(hasRepoFile('中枢/Agent/center-eval-cases.json'))
   recordBinding('中枢/Agent/ecosystem.mjs','中枢/Agent/center-eval-cases.json',1,'eval-cases');
 }

 const rawGoPackages=go.packages?.length?go.packages:(go.error?(readJsonOptional('中枢/AIDEBUG/code-city.json')?.goPackages||[]).map(p=>({...p,compiledGo:p.files||[]})):[]);
 const goPackages=[];
 const goDirs=new Map();
 for(const [file,item] of files){
  if(item.ext!=='go')continue;
  const d=path.posix.dirname(file);
  if(!goDirs.has(d))goDirs.set(d,[]);
  goDirs.get(d).push(file);
 }
 const local=new Set(rawGoPackages.filter(p=>p.compiledGo?.some(f=>files.has(f))).map(p=>p.id));
 for(const p of rawGoPackages){
  const existing=p.compiledGo.filter(f=>files.has(f));
  if(!existing.length)continue;
  const pkgDirs=new Set(existing.map(f=>path.posix.dirname(f)));
  const memberSet=new Set(existing);
  if(pkgDirs.size===1){
   const [onlyDir]=pkgDirs;
   for(const sibling of goDirs.get(onlyDir)||[]){
    if(!/^\/\/go:build\s+ignore\b/m.test(texts.get(sibling)||''))memberSet.add(sibling);
   }
  }
  const members=[...memberSet].sort();
  for(const member of members)files.get(member).package=p.id;
  goPackages.push({id:p.id,files:members,imports:p.imports.filter(id=>local.has(id))});
 }
 for(const modFile of allList){
  if(!modFile.endsWith('/go.mod')&&modFile!=='go.mod')continue;
  const modDir=path.posix.dirname(modFile);
  const prefix=modDir==='.'?'':modDir+'/';
  const ownerGo=goPackages.flatMap(p=>p.files).find(f=>f.startsWith(prefix)&&files.get(f)?.nodes.length)
   ||goPackages.flatMap(p=>p.files).find(f=>f.startsWith(prefix));
  if(ownerGo){
   recordBinding(ownerGo,modFile,1,'gomod');
   const sumFile=prefix+'go.sum';
   if(hasRepoFile(sumFile))recordBinding(ownerGo,sumFile,1,'gosum');
  }
 }
 const buildings=[...files.values()];
 for(const b of buildings){
  b.totalImports=b.imports.length;b.totalConsumers=b.consumers.length;
  b.degree=b.totalImports+b.totalConsumers;
 }
 const blocks=[];
 for(const {roots,...block} of districts){
  const list=buildings.filter(b=>b.block===block.id);
  if(!list.length)continue;
  blocks.push({...block,totalFiles:list.length,shownFiles:list.length,
   totalLines:list.reduce((sum,b)=>sum+b.lines,0)});
 }
 const registry=JSON.parse(fs.readFileSync(project('中枢/AIDEBUG/知识库/素材库/registry.json'),'utf8'));
 const components=registry.components.map(c=>{
  const impl=files.get(c.source);
  const named=impl?.consumers.filter(file=>links.get(file+'>'+c.source).refs.some(ref=>
   ref.names?.some(symbol=>c.exports.includes(symbol))))||[];
  const registered=[...new Set(c.consumers||[])];
  const entries=[...new Set(named.flatMap(file=>files.get(file).entries))];
  return {id:'lib:comp:'+c.id,key:c.id,name:c.name,source:c.source,category:c.category,
   exports:c.exports,named,registered,entries,missing:[c.source,...registered].filter(f=>!files.has(f))};
 });
 const bridges=buildings.flatMap(b=>b.nodes.map(id=>({from:b.id,to:id,hubZone:zoneOfNode(id)})));
 return {
  schema:2,name:'Aieyra Code City',totalFiles:files.size,
  totalLines:buildings.reduce((n,b)=>n+b.lines,0),
  components,bridges,goPackages,goAvailable:!go.error,workspaceRPC:graph.workspaceRPC||[],
  resourceLinks,
  shownBuildings:buildings.length,
  totalEdges:edges.length,
  blocks,
  buildings,
  edges,
 };
}
