// One vocabulary for desktop navigation and the developer's city command.
// A registry claim, a named import and a reachable entry are separate facts.
import {recentId,selectTopic,topicScore} from './knowledge-context.mjs';
const norm=value=>String(value||'').trim().replaceAll('\\','/').toLowerCase();
const add=(map,id,value)=>{
 if(!map.has(id))map.set(id,[]);
 map.get(id).push(value);
};
const unique=items=>[...new Set(items)];
const lineSuffix=/(?::|#l?)([1-9]\d{0,5})$/i;
// Keep partial symbol search, but only from a word or identifier boundary.
// "Eyra" isn't every Aieyra path, "UI" isn't build, and "read" isn't thread.
function termMatch(row,token){
 if(!/^[a-z][a-z0-9]*$/.test(token))return row.text.includes(token);
 for(let i=row.text.indexOf(token);i>=0;i=row.text.indexOf(token,i+1)){
  if(!i||!/[a-z0-9]/.test(row.text[i-1]))return true;
 }
 return row.camel?.some(part=>part.startsWith(token))||false;
}
const pathMatch=(file,base)=>norm(file.path)===base||norm(file.path).endsWith('/'+base)||norm(file.name)===base;
const materialTypes=new Set(['元件','角色','工具包','功能模板','动效样件','功能文档']);
function splitLineQuery(raw){
 const trimmed=String(raw||'').trim();
 const match=trimmed.match(lineSuffix);
 if(!match)return null;
 const base=norm(trimmed.slice(0,match.index));
 return base?{base,line:Number(match[1])}:null;
}
export function cityIndex(city,nodes=[]){
 const rows=[],byId=new Map(),bySource=new Map(),usedIn=new Map(),incoming=new Map(),outgoing=new Map(),resourceConsumers=new Map();
 const blocks=new Map(city?.blocks.map(b=>[b.id,b]));
 const packages=new Map(city?.goPackages?.map(p=>[p.id,p]));
 const published=new Map(),rpcByFile=new Map();
 for(const route of city?.workspaceRPC||[]){
  const files=new Set([route.dispatch,route.catalog,...route.mentions].filter(Boolean).map(ref=>ref.file));
  for(const file of files)add(rpcByFile,file,route);
 }
 for(const bridge of city?.bridges||[])published.set(bridge.to,bridge.from);
 function record(id,title,type,hint,keywords=[],data=null){
  const row={id,title,type,hint,data};
  const fields=[id,title,...keywords];
  row.keys=fields.map(norm);
  row.text=[...row.keys,norm(hint)].join(' ');
  const camel=[];
  for(const value of [...fields,hint]){
   if(typeof value!=='string')continue;
   for(const m of value.matchAll(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/g)){
    camel.push(value.slice(m.index).split(/[^A-Za-z0-9]/,1)[0].toLowerCase());
   }
  }
  if(camel.length)row.camel=[...new Set(camel)];
  byId.set(id,row);rows.push(row);
 }
 const components=new Set((city?.components||[]).map(c=>c.id));
 const samples=new Map(nodes.filter(n=>n.component).map(n=>[n.id,n]));
 const uiKeys=n=>['UI','UI 基建素材库','元件','界面','控件',n?.categoryLabel,...(n?.component?.states||[]),
  ...(n?.component?.exports||[]),n?.component?.category,n?.component?.source,n?.component?.id];
 for(const n of nodes){
  if(components.has(n.id))continue;
  const state=n.issues||['fail','broken'].includes(n.state)?'异常':n.state==='expired'?'待复验':n.state==='blocked'?'受阻':'';
  const scope=n.zone==='dev.functions'?'功能':n.zone==='dev.library'?'UI':'';
  const info=n.card?.group||n.timing||n.docPath;
  record(n.id,n.label,n.region?'城区':n.material||'节点',state||info||n.moduleTitle||n.zone,
   [scope,n.target,n.entry?.file,...(n.checkIds||[]),...(n.component?uiKeys(n):[]),
    ...(n.material?[n.material,n.docPath,...(n.materialKeys||[])]:[]),...(n.card?[n.summary,n.card.example?.input,n.card.example?.output]:[])],n);
 }
 for(const c of city?.components||[]){
  record(c.id,c.name,'元件',samples.get(c.id)?.categoryLabel||c.key,[c.key,c.source,...c.exports,...uiKeys(samples.get(c.id))],c);
  add(bySource,c.source,c);
  for(const path of unique([...c.named,...c.registered]))add(usedIn,path,c);
 }
 for(const b of city?.buildings||[]){
  const routes=rpcByFile.get(b.path)||[];
  record(b.id,b.name,'源码',b.path,[b.path,b.package,blocks.get(b.block)?.label,...b.decls,...(b.otherDecls||[]),
   ...(b.checks||[]),...routes.map(r=>r.name)],b);
 }
 for(const e of city?.edges||[]){
  add(incoming,e.to,e);add(outgoing,e.from,e);
 }
 for(const link of city?.resourceLinks||[])add(resourceConsumers,link.to,link.from);
 function find(query,limit=12){
  const parsed=splitLineQuery(query);
  const q=norm(query),tokens=q.split(/\s+/);
  if(!q)return rows.filter(row=>row.type==='城区').slice(0,limit);
  if(parsed){
   const files=rows.filter(row=>row.type==='源码'&&pathMatch(row.data,parsed.base));
   if(files.length)return files.slice(0,limit);
  }
  const type=tokens.find(token=>materialTypes.has(token));
  const topic=index.topics?.length&&q.length>=2?selectTopic(index.topics,q):null;
  const relevant=topic&&topicScore(topic,q)>=2?new Set([recentId,...topic.targets]):null;
  const ranked=[];
  for(const row of rows){
    if(type&&row.type!==type)continue;
    if(!relevant?.has(row.id)&&!tokens.every(token=>termMatch(row,token)))continue;
    const [id,title,...keywords]=row.keys;
    const card=row.data?.card;
    const rank=card&&(norm(card.id)===q||card.type==='tool'&&(title===q||card.aliases?.some(alias=>norm(alias)===q)))?-2:
     id===q||title===q||norm(row.data?.key)===q||norm(row.data?.path)===q?-1:
     norm(row.data?.path).endsWith('/'+q)||tokens.includes(title)?0:
     (card||row.data?.kind==='motion-sample')&&keywords.includes(q)?1:
     title.startsWith(q)?2:title.includes(q)?3:keywords.includes(q)?4:row.type==='元件'?5:6;
    const priority=relevant?.has(id)?(id===recentId?1:4):6;
    ranked.push({row,rank:Math.min(priority,rank)});
  }
  return ranked.sort((a,b)=>a.rank-b.rank||a.row.title.length-b.row.title.length).slice(0,limit).map(x=>x.row);
 }
 // Resolve exact RPC names or explicit file:line / file#Lline locators only.
 // A substring or a text hit in another file cannot move the source preview.
 function rpcLine(id,query){
  const item=byId.get(id)?.data;
  const path=item?.path;
  if(!path)return;
  const route=rpcByFile.get(path)?.find(r=>r.name===norm(query));
  if(route)return [route.dispatch,route.catalog,...route.mentions].find(r=>r?.file===path)?.line;
  const parsed=splitLineQuery(query);
  if(parsed&&pathMatch(item,parsed.base)){
   return Math.min(item.lines||parsed.line,parsed.line);
  }
 }
 function inferOwners(startPath){
  if(!startPath)return [];
  const boundary=new Set([startPath]),found=new Set();
  for(const cur of boundary){
   const b=byId.get('code:'+cur)?.data;
   if(b?.nodes?.length){for(const n of b.nodes)found.add(n);continue;}
   for(const edge of incoming.get('code:'+cur)||[]){
    const next=edge.from.slice(5);
    if(next)boundary.add(next);
   }
   for(const next of resourceConsumers.get(cur)||[])boundary.add(next);
  }
  return [...found].sort();
 }
 function describe(id){
  const row=byId.get(id);
  if(!row)return null;
  const {data,type,title}=row;
  const path=published.get(id)?.slice(5)||data.path||data.entry?.file||data.source;
  const file=byId.get('code:'+path)?.data;
  const owners=file?.nodes?.length?file.nodes:(type==='源码'?inferOwners(path):[]);
  const facts={id,title,type,path,owners,checks:data.checkIds||data.checks||[]};
  if(type==='元件')return {...facts,exports:data.exports,named:data.named,registered:data.registered,
   entries:data.entries,missing:data.missing,refs:(incoming.get('code:'+path)||[]).filter(e=>data.named.includes(e.from.slice(5)))
    .map(e=>({from:e.from.slice(5),lines:e.refs.filter(r=>r.names?.some(n=>data.exports.includes(n))).map(r=>r.line)}))};
  if(!file)return facts;
  return {...facts,lines:file.lines,imports:file.imports,consumers:file.consumers,entries:file.entries,rpc:rpcByFile.get(path)||[],
   package:packages.get(file.package),provides:bySource.get(path)?.map(c=>c.key)||[],
   uses:usedIn.get(path)?.map(c=>c.key)||[],refs:outgoing.get(file.id)||[]};
 }
 const index={rows,find,byId,bySource,usedIn,incoming,outgoing,published,packages,describe,rpcLine};
 return index;
}
