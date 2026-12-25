// AI-CHAIN: hub.engine -> hub.map | Same source census for the physical atlas and the existing board. | center | center.neural
import fs from 'node:fs';
import path from 'node:path';
import {root,osRoot,debug,projectFiles,rel,sourceIdentity} from './project-sources.mjs';
import {collectFileStaticRefs,resolveStaticReference} from '../Core/tools/stage-edition.mjs';
import {zoneOfNode} from './zones.mjs';

export const dispatcher=osRoot+'/Core/workspace_host.go';
export const catalogue=osRoot+'/Core/workspace_observe.go';

// Render the knowledge article from the same declarations as the board. An
// explicit export lets a desk review the diff before publishing the article.
export function topologyMarkdown(graph){
 const nodes=Object.values(graph.nodes).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const links=new Map(nodes.map(n=>[n.id,{in:0,out:0,peers:new Set()}]));
 for(const e of graph.edges){
  const a=links.get(e.from),b=links.get(e.to);
  if(!a||!b)throw Error('拓扑端点缺失 '+e.from+' → '+e.to);
  a.out++;b.in++;a.peers.add(e.to);b.peers.add(e.from);
 }
 const seen=new Set(links.has('core.launch')?['core.launch']:[]);
 for(const key of seen)for(const next of links.get(key).peers)seen.add(next);
 const lines=['# 拓扑节点与区域映射清单','',
  '静态图收录 '+nodes.length+' 个节点和 '+graph.edges.length+' 条登记边。从 core.launch 忽略方向可达 '+seen.size+' 个节点。入出度按登记记录计数。检查编号用于定位，实际结果以同一构建的回放收据为准。','',
  '在工程根目录运行 `node 中枢/AIDEBUG/hub.mjs atlas --topology` 重新导出本页。用 `atlas --json` 查文件和入口，`trace` 查节点，`impact` 反查影响，`smart-verify` 生成验证计划。','',
  '| 区域 | AI-NODE | 职责 | 声明位置 | 入 / 出 |','|---|---|---|---|---|'];
 const addRow=fields=>lines.push('| '+fields.map(x=>String(x).replaceAll('|','\\|').replace(/\s*\n\s*/g,' ')).join(' | ')+' |');
 const location=ref=>'`'+ref.file+'#L'+ref.line+'`';
 for(const n of nodes){
  const link=links.get(n.id);
  addRow([zoneOfNode(n.id),n.id,n.label,location(n.source),link.in+' / '+link.out]);
 }
 lines.push('','## 逐边回查','','同一对端点可以承载多条不同绑定。未标明检查的静态连接需要单独追踪。','',
  '| 起点 | 终点 | 绑定 | 声明位置 | 登记检查 |','|---|---|---|---|---|');
 for(const e of graph.edges)addRow([e.from,e.to,e.binding,location(e.source),e.checks.join('、')||'—']);
 return lines.join('\n')+'\n';
}
const code=/\.(?:go|[cm]?js|py|ps1|cs|cmd|html|css|sh)$/i;
const testFile=/(?:\/(?:test|tests|testdata|fixtures)\/|\/test_[^/]+\.py$|_test\.(?:go|py)$|[.-]test\.[cm]?js$)/i;
const probeFile=file=>file.startsWith(debug+'/')||/^中枢\/AIDEBUG\/[^/]+\.cjs$/.test(file);
const add=(map,key,value)=>{
 if(!map.has(key))map.set(key,[]);
 map.get(key).push(value);
};
const sorted=set=>[...set].sort();

// Only compare the two static declarations used by TestDesktopWorkspaceCatalog.
// Host capabilities can further restrict this list. A literal occurrence in a
// third file is a navigation aid, never proof of a request or a permission.
export function workspaceBindings(){
 const routes=new Map(),literals=new Map(),problems=[];
 function declare(name,kind,file,line){
  if(!routes.has(name))routes.set(name,{name});
  const route=routes.get(name);
  if(route[kind])problems.push({file,line,message:'工作区接口重复登记 '+name+' ('+kind+')'});
  else route[kind]={file,line};
 }
 function scan(file,text){
  if(!code.test(file)||testFile.test(file)||probeFile(file)||file.includes('/vendor/')||file.endsWith('.min.mjs'))return;
  const host=file===dispatcher,document=file===catalogue;
  if(!host&&!document&&!text.includes('workspace.'))return;
  const seen=new Set();
  let line=0,inCall=false,dispatchIndent='';
  for(const raw of text.split('\n')){
   line++;
   const s=raw.trimStart();
   if(!s||/^(?:\/\/|\/\*|\*|#)/.test(s))continue;
   if(host){
    // The terminal's nested switch rejects desktop-only requests before
    // Workspace.Call dispatches. It cannot satisfy a missing handler.
    if(s.startsWith('func ')){
     inCall=/^func \(\w+ \*Workspace\) Call\(/.test(s);dispatchIndent='';
    }
    if(!inCall)continue;
    const indent=raw.slice(0,raw.length-s.length);
    if(/^switch action\s*\{/.test(s)&&/^(?:\t| {4})$/.test(indent))dispatchIndent=indent;
    if(s.startsWith('}')&&indent===dispatchIndent)dispatchIndent='';
    if(!dispatchIndent||indent!==dispatchIndent||!s.startsWith('case '))continue;
    for(const m of s.split(':',1)[0].matchAll(/"(workspace\.[a-z0-9_]+)"/g))declare(m[1],'dispatch',file,line);
    continue;
   }
   if(document){
    const match=s.match(/^add\("([a-z0-9_ ]+)"/);
    if(match)for(const name of match[1].trim().split(/\s+/))declare('workspace.'+name,'catalog',file,line);
    continue;
   }
   for(const m of s.matchAll(/(['"])(workspace\.[a-z0-9_]+)\1/g)){
    if(seen.has(m[2]))continue;
    seen.add(m[2]);add(literals,m[2],{file,line});
   }
  }
 }
 function finish(){
  const rows=sorted(routes.keys()).map(name=>{
   const row=routes.get(name);
   if(!row.catalog||!row.dispatch)problems.push({...(row.catalog||row.dispatch),
    message:name+' 缺少'+(row.catalog?'分发':'目录登记')});
   return {...row,mentions:(literals.get(name)||[]).sort((a,b)=>a.file.localeCompare(b.file))};
  });
  if(!rows.length)problems.push({file:dispatcher,line:1,message:'未解析到工作区接口，请核对分发和登记语法'});
  return {rows,problems};
 }
 return {scan,finish};
}

// Only the CLI traverses the complete working directory. Never follow a
// junction outside the checkout, execute a package, or open personal data.
export function physicalFiles(base=root){
 const rows=[],skipped=[];
 function walk(folder,prefix){
  const entries=fs.readdirSync(folder,{withFileTypes:true});
  for(const entry of entries){
   const name=prefix+entry.name,full=path.join(folder,entry.name);
   if((!prefix&&entry.name==='数据')||entry.isSymbolicLink()||['.git','.cache','__pycache__'].includes(entry.name)||
      /^(?:\.env(?:\.|$)|credentials?\.|secrets?\.|\.npmrc$)/i.test(entry.name)){
    skipped.push({folder:prefix,kind:entry.isSymbolicLink()?'link':'private-or-cache'});continue;
   }
   if(entry.isDirectory())walk(full,name+'/');
   else if(entry.isFile())rows.push({path:name,bytes:fs.statSync(full).size});
  }
 }
 walk(base,'');
 rows.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 return {rows,skipped};
}

// Navigation stays inside the real package. Never derive a source path from
// a basename, especially when a host module and a renderer share a name.
export function sourceArea(file){
 const core=file.match(/^核心\/OS\/Core\/([^/]+)\.go$/);
 if(core){
  const family=core[1].replace(/_test$/,'').split('_')[0];
  return 'Core/'+family;
 }
 const desktop=file.match(/^核心\/OS\/Client\/Desktop\/(ui|host|src)\/([^/]+)/);
 if(desktop)return 'Desktop/'+desktop[1]+'/'+desktop[2].split(/[.-]/)[0];
 return '';
}

export function fileRole(file){
 if(file.startsWith('宣传片/'))return '宣传片工程';
 if(/\/(?:node_modules|vendor|依赖)\/|\/product\/runtime\/.+\.(?:zip|pyd|dll|exe|_pth)$/i.test(file))return '外部依赖';
 if(/^中枢\/AIDEBUG\/(?:network|code-city)\.json$/.test(file))return '生成地图';
 if(/^Aieyra (?:OS|Link)\.exe(?:\.build\.json)?$/i.test(file))return '交付产物';
 if(/-AIDEBUG-\d+\.exe(?:\.build\.json)?$/i.test(file))return '独立候选';
 if(testFile.test(file))return '测试及夹具';
 if(probeFile(file))return '实窗探针与回放';
 if(/^(?:程序\/|中枢\/库\/|核心\/OS\/(?:SDK\/examples|Theme\/examples)\/)/.test(file))return '样件与独立库';
 if(/\.(?:md|rst)$/i.test(file))return '文档';
 if(/\.go$/i.test(file))return 'Go 源码';
 if(code.test(file))return '实现与脚本';
 if(/\.(?:json|go\.sum|go\.mod|sum|mod|toml|ya?ml)$/i.test(file))return '配置与契约';
 return '资源及其他';
}

// Follow authored links even through an asset that is not a rendered building.
export function entryPaths(graph){
 const out=new Map(),entries=new Map();
 for(const r of graph.imports)if(r.available)add(out,r.from,r.to);
 for(const start of graph.liveRoots){
  const seen=new Set([start]);
  for(const file of seen){
   add(entries,file,start);
   for(const next of out.get(file)||[])seen.add(next);
  }
 }
 return entries;
}

function testReferences(files,all){
 const tests=new Map(),notes=[];
 const lookup={linkRoutes:{},hasFile:file=>all.has(file),hasDirectory:()=>false};
 for(const full of files){
  const file=rel(full);
  if(!testFile.test(file)||!/\.[cm]?js$/i.test(file))continue;
  const refs=collectFileStaticRefs(file,fs.readFileSync(full,'utf8'),{includeDynamic:true,includeConditional:true,
    onSyntaxError:e=>notes.push({file,line:e.loc?.line||1})});
  for(const ref of refs){
   const dest=resolveStaticReference(file,ref,lookup);
   if(dest?.available&&all.has(dest.to))add(tests,dest.to,{file,line:ref.line});
  }
 }
 return {tests,notes};
}

export function projectAtlas({graph,city,query='',moduleOf=()=>null}){
 const {rows,skipped}=physicalFiles();
 const all=new Set(rows.map(r=>r.path)),active=entryPaths(graph),indexed=new Map(city.buildings.map(b=>[b.path,b]));
 const files=projectFiles(),source=new Set(files.map(rel)),inventory=Object.create(null);
 const identity=sourceIdentity(inventory);
 const {tests,notes}=testReferences(files,all);
 const imports=new Map(),consumers=new Map(),routes=new Map(),checks=new Map(),go=new Map();
 const directoryRefs=graph.directoryRefs||[],unresolvedOutsideEntries=[];
 let fileReferences=0;
 for(const r of graph.imports){
  if(!r.available){
   if(!active.has(r.from))unresolvedOutsideEntries.push(r);
   continue;
  }
  fileReferences++;
  const ref={line:r.line,kind:r.kind,layer:r.layer,...(r.base?{base:r.base}:{})};
  add(imports,r.from,{file:r.to,...ref});
  add(consumers,r.to,{file:r.from,...ref});
 }
 for(const dir of directoryRefs)if(!dir.available&&!active.has(dir.from))unresolvedOutsideEntries.push(dir);
 for(const route of graph.workspaceRPC||[]){
  for(const ref of [route.dispatch,route.catalog,...route.mentions])if(ref)add(routes,ref.file,route.name);
 }
 for(const c of Object.values(graph.checks))add(checks,c.source.file,c.id);
 for(const pkg of city.goPackages)for(const member of pkg.files)go.set(member,pkg.id);
 const count=Object.create(null),owners=Object.create(null),matches=[],q=query.trim().toLowerCase().replaceAll('\\','/').split(/\s+/);
 let bytes=0;
 for(const row of rows){
  const file=row.path,role=fileRole(file),building=indexed.get(file);
  const owner=moduleOf(file)||building?.block||file.split('/').slice(0,-1).slice(0,2).join('/')||'根目录';
  bytes+=row.bytes;count[role]=(count[role]||0)+1;owners[owner]=(owners[owner]||0)+1;
  const rpc=routes.get(file)||[],covered=[...new Set([...(building?.checks||[]),...(checks.get(file)||[])])];
  const area=sourceArea(file);
  const terms=[file,role,area,owner,building?.block,...rpc,...covered,...(building?.decls||[]),...(building?.otherDecls||[])].join(' ').toLowerCase();
  if(!q.every(k=>terms.includes(k)))continue;
  matches.push({...row,role,area,owner,block:building?.block,source:source.has(file),board:!!building,
   package:go.get(file),sourceSHA256:inventory[file],entries:active.get(file)||[],
   imports:imports.get(file)||[],consumers:consumers.get(file)||[],testImports:tests.get(file)||[],
   nodes:building?.nodes||[],checks:covered,rpc});
 }
 const names=new Set(matches.flatMap(r=>r.rpc));
 return {schema:'aieyra.atlas/1',files:rows.length,bytes,count,owners,skipped,identity,board:city.totalFiles,
  sources:source.size,entryCount:graph.liveRoots.length,reachable:active.size,goAvailable:city.goAvailable,
  packages:city.goPackages.length,checks:Object.keys(graph.checks).length,
  fileReferences,directoryRefs,unresolvedOutsideEntries,
  unresolved:graph.unresolved.map(({from,to,line})=>({from,to,line})),testParseNotes:notes,
  rpc:(graph.workspaceRPC||[]).filter(r=>!query||names.has(r.name)),problems:graph.problems.map(({file,line,message})=>({file,line,message})),
  matched:matches.length,rows:matches};
}
