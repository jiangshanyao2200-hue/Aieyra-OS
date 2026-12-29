// AI-CHAIN: hub.library -> hub.map | 只读分区。目录只有名称和来源，正文仍按文档的有界通道按需读取。
export function materialNodes(catalogs){
 const entries=new Map();
 const fn=catalogs.functions,lib=catalogs.lib;
 // Keep stable document IDs across older host snapshots and the two new domains.
 for(const d of [...(catalogs.kb?.docs||[]),...(lib?.docs||[]),...(fn?.docs||[])]){
  const functional=d.rel.startsWith('功能素材库/'),shelf=functional||d.rel.startsWith('素材库/');
  entries.set(d.rel,{id:d.id||'kb:'+d.rel,label:d.title,zone:functional?'dev.functions':shelf?'dev.library':'dev.knowledge',
   summary:d.rel,docPath:d.rel,kind:'kb-doc',material:functional?'功能文档':shelf?'基建索引':'',materialKeys:shelf?[d.title,...(functional?['功能基建素材库']:[])]:[]});
 }
 const labels={ui:'界面素材',motion:'动效素材',logic:'功能模块',review:'复核清单',overview:'基建索引'};
 for(const d of [...(lib?.chapters||[]),...(fn?.chapters||[])]){
  if(!Object.hasOwn(labels,d.kind)||!/^素材库\/元件\/档案\/[^/:\\]+\.md$/.test(d.rel))continue;
  entries.set(d.rel,{id:'kb:'+d.rel,label:d.title,zone:d.kind==='logic'?'dev.functions':'dev.library',summary:d.rel,docPath:d.rel,
   kind:'kb-doc',material:labels[d.kind],materialKeys:d.keys||[]});
 }
 for(const item of [...(fn?.templates||lib?.templates||[]),...(fn?.roles||[]),...(fn?.tools||[])]){
  const d=entries.get(item.guide);
  if(d?.zone==='dev.functions')d.materialKeys.push(item.id,item.name,...(item.exports||[]));
 }
 for(const card of fn?.cards||[])if(card.kind==='function-card'&&card.zone==='dev.functions'&&card.card)entries.set(card.id,card);
 return entries.values();
}

// Only the selected item needs these reference paths. Neither the layout's
// spring weights nor the running program's traffic counts include them.
export function materialLinks(nodes,buildings){
 const links=[],seen=new Set(),byId=new Set(nodes.map(n=>n.id));
 function add(from,to,kind){
  const key=from+'>'+to;
  if(from===to||seen.has(key)||![from,to].every(id=>byId.has(id)||buildings.has(id)))return;
  seen.add(key);links.push({from,to,kind});
 }
 for(const {id,card,kind,sources} of nodes){
  if(kind==='motion-sample')for(const path of sources)add(id,'code:'+path,'source');
  if(kind!=='function-card'||!card)continue;
  add(id,'code:'+card.source,'source');
  if(card.type==='template'){
   for(const call of card.example?.calls||[])add('code:'+call.file,id,'caller');
  }else if(card.type==='role'){
   for(const tool of card.tools)add(id,'fn-card:tool:'+tool.id,'declared');
   if(card.example)add(id,'fn-card:template:'+card.example.id,'example');
  }else if(card.type==='tool'&&card.example){
   add(id,'fn-card:template:'+card.example.id,'implementation');
  }
 }
 return links;
}

export function shelfReadout(id,catalogs,node){
 const lib=catalogs.lib,fn=catalogs.functions;
 if(id==='dev.functions'&&fn)return [(fn.templates||[]).length+' 个模板 · '+(fn.roles||[]).length+' 个角色 · '+(fn.tools||[]).length+' 个工具包','调用步骤、权限与验证方法'];
 if(id==='dev.library'&&lib)return [(lib.components||[]).length+' 个元件 · '+catalogs.motion.length+' 个动效样件','控件状态、实际样件与实现来源'];
 if(node?.kind==='motion-sample')return [node.context,node.timing];
 if(node?.kind==='function-card')return [node.summary,node.card.type==='template'?node.card.example.input+' → '+node.card.example.output:node.card.group+' · '+node.card.id];
 if(node?.material)return [node.material,node.docPath];
 return null;
}

const fileName=path=>path?.split('/').at(-1)||'';
export function appendCoverage(parent,add,library,motion=[]){
 if(!library)return;
 const fn=library.domain==='dev.functions',s=library.stats;
 const section=add(parent,'section','','hub-material-report');
 section.dataset.shelf=fn?'function':'ui';
 const title=(text,total)=>{
  const header=add(section,'h3',text);
  if(total!=null)add(header,'small',String(total));
 };
 const line=(row,label,hint)=>{
  const item=add(row,'div','','hub-shelf-row');
  add(item,'strong',label);
  if(hint)add(item,'span',hint);
  return item;
 };
 const records=(text,items)=>{if(items?.length){title(text,items.length);add(section,'p',items.map(x=>x.name).join('　/　'),'hub-shelf-names')}};
 const items=(fn?library.templates:library.components)||[];
 const examples=new Map((library.cards||[]).filter(n=>n.card.type==='template').map(n=>[n.card.id,n.card.example]));
 const summary=fn?items.length+' 个功能模板 · '+library.roles.length+' 份角色定义 · '+library.tools.length+' 个工具包':
  items.length+' 个元件样件 · '+motion.length+' 个动效样件';
 add(section,'p',summary,'hub-shelf-total');
 if(fn){
  records('Agent',library.roles);
  records('工具包',library.tools);
 }else if(motion.length){
  title('动效样件',motion.length);
  const grid=add(section,'div','','hub-shelf-motion');
  for(const m of motion){
   const row=line(grid,m.label,m.timing);
   row.title=m.context;
  }
 }
 const groups=new Map((library.categories||[]).map(c=>[c.id,{name:c.label,list:[]}]));
 for(const item of items){
  if(!groups.has(item.category))groups.set(item.category,{name:item.category||'其他',list:[]});
  groups.get(item.category).list.push(item);
 }
 for(const {name,list} of groups.values()){
  if(!list.length)continue;
  title(name,list.length);
  const grid=add(section,'div','',fn?'hub-shelf-templates':'hub-shelf-components');
  for(const item of list){
   const ex=examples.get(item.id);
   const row=line(grid,item.name,fn?(ex?ex.input+' → '+ex.output:item.id):fileName(item.source));
   if(!fn){
    const sample=add(row,'div','','hub-shelf-demo hub-readout-demo');
    sample.dataset.sample=item.id;
    sample.inert=true;
   }
  }
 }
 title('源码归档');
 if(!s){add(section,'p','本次未读取到源码索引。');return;}
 if(fn){
  if(Number.isFinite(s.totals.logic))add(section,'p',s.totals.logic+' 条实现记录。按模块名和文件名检索调用位置。');
 }else{
  add(section,'p',s.visual+' 份界面、资源与动效来源，原登记未列入 '+s.unlisted+' 份。');
  add(section,'p',s.totals.ui+' 条界面记录 · '+s.totals.motion+' 条动效记录 · '+s.totals.review+' 条静态复核线索。逐项实测结果另计。');
 }
}

// A single scroll surface. Instantiate only examples near the visible
// rows, and release their timers, observers and event listeners on exit.
export function mountShelfSamples(doc,root,mount){
 const mounted=new Map();
 function release(el){
  mounted.get(el)?.();mounted.delete(el);el.replaceChildren();
 }
 const observer=new doc.defaultView.IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting){release(target);continue;}
   if(!root.contains(target)||mounted.has(target)||closed)continue;
   const {view,cleanup}=mount(doc,target.dataset.sample,{glance:true});
   mounted.set(target,cleanup);target.append(view);
  }
 },{root,rootMargin:'96px 0px'});
 let closed=false;
 for(const el of root.querySelectorAll('[data-sample]'))observer.observe(el);
 return ()=>{closed=true;observer.disconnect();for(const el of mounted.keys())release(el)};
}
