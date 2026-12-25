// One vocabulary for desktop navigation and the developer's city command.
// A registry claim, a named import and a reachable entry are separate facts.
const norm=value=>String(value||'').trim().replaceAll('\\','/').toLowerCase();
const add=(map,id,value)=>{
 if(!map.has(id))map.set(id,[]);
 map.get(id).push(value);
};
const unique=items=>[...new Set(items)];
const lineSuffix=/(?::|#l?)([1-9]\d{0,5})$/i;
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
  row.keys=[id,title,...keywords].map(norm);
  row.text=[...row.keys,norm(hint)].join(' ');
  byId.set(id,row);rows.push(row);
 }
 const components=new Set((city?.components||[]).map(c=>c.id));
 for(const n of nodes){
  if(components.has(n.id))continue;
  const state=n.issues||['fail','broken'].includes(n.state)?'异常':n.state==='expired'?'待复验':n.state==='blocked'?'受阻':'';
  record(n.id,n.label,n.region?'城区':'节点',state||n.moduleTitle||n.zone,[n.target,n.entry?.file,...(n.checkIds||[])],n);
 }
 for(const c of city?.components||[]){
  record(c.id,c.name,'元件',c.key,[c.key,c.source,...c.exports],c);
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
  const search=(targetQ,targetTokens)=>{
   const ranked=[];
   for(const row of rows){
    if(!targetTokens.every(token=>row.text.includes(token)))continue;
    const [id,title,...keywords]=row.keys;
    const rank=id===targetQ||title===targetQ||row.data?.key===targetQ||norm(row.data?.path)===targetQ?0:
     norm(row.data?.path)?.endsWith('/'+targetQ)?1:title.startsWith(targetQ)?1:title.includes(targetQ)?2:
     keywords.includes(targetQ)?3:row.type==='元件'?4:5;
    ranked.push({row,rank});
   }
   return ranked.sort((a,b)=>a.rank-b.rank||a.row.title.length-b.row.title.length).slice(0,limit).map(x=>x.row);
  };
  const direct=search(q,tokens);
  if(direct.length||!parsed)return direct;
  return search(parsed.base,parsed.base.split(/\s+/)).filter(row=>row.type==='源码');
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
  if(parsed&&(norm(path)===parsed.base||norm(path).endsWith('/'+parsed.base)||norm(item.name)===parsed.base)){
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
 return {rows,find,byId,bySource,usedIn,incoming,outgoing,published,packages,describe,rpcLine};
}
