// AI-CHAIN: os.matrix-library -> core.rpc | Read-only visual Toolbox observer unified under Eyra 母体 scheduling. | workspace | workspace.library
import {buildToolSteps} from './tool-steps.mjs';

const SVG_NS='http://www.w3.org/2000/svg';
const ICON_PATHS={
 file:['M4.5 2.2h4.8l2.7 2.7v8.9a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1V3.2a1 1 0 0 1 1-1Z','M9 2.4V5h2.7'],
 terminal:['M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z','M4.6 6.6 6.8 8 4.6 9.4','M8.2 9.4h3'],
 globe:['M8 2.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6Z','M2.4 8h11.2','M8 2.2c1.8 1.6 2.5 3.6 2.5 5.8S9.8 12.2 8 13.8C6.2 12.2 5.5 10.2 5.5 8S6.2 3.8 8 2.2Z'],
 media:['M2.5 4h11a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z','M5.5 7.2a1 1 0 1 0 0-.01','M3.5 11.5l3-2.8 2.2 2 2-1.8 2 2.6'],
 link:['M6.5 9.5l3-3','M5.3 6.7l-1.4 1.4a2.3 2.3 0 0 0 3.2 3.2l1.4-1.4','M10.7 9.3l1.4-1.4a2.3 2.3 0 0 0-3.2-3.2L7.5 6.1'],
 search:['M7.2 2.8a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8Z','M10.6 10.6 13.4 13.4'],
 cube:['M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z','M2.5 5 8 8l5.5-3','M8 8v6'],
 spark:['M8 2.2c.6 2.8 2.9 5.2 5.8 5.8-2.9.6-5.2 2.9-5.8 5.8-.6-2.9-2.9-5.2-5.8-5.8 2.9-.6 5.2-2.9 5.8-5.8Z'],
 refresh:['M13 7.5a5 5 0 1 0-1.2 3.8','M13 3.5v4h-4'],
 agent:['M8 3.2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z','M3.5 13.2c.6-2.2 2.3-3.4 4.5-3.4s3.9 1.2 4.5 3.4'],
 grid:['M2.6 2.6h4.6v4.6H2.6Z','M8.8 2.6h4.6v4.6H8.8Z','M2.6 8.8h4.6v4.6H2.6Z','M8.8 8.8h4.6v4.6H8.8Z'],
};
function svgIcon(doc,name,cls='lib-ico'){
 const s=doc.createElementNS(SVG_NS,'svg');
 s.setAttribute('viewBox','0 0 16 16');s.setAttribute('aria-hidden','true');s.setAttribute('class',cls);
 for(const d of (ICON_PATHS[name]||ICON_PATHS.cube)){
  const p=doc.createElementNS(SVG_NS,'path');p.setAttribute('d',d);s.append(p);
 }
 return s;
}
function pickToolIcon(id='',group=''){
 const s=(id+' '+group).toLowerCase();
 if(/file|read|write|edit|dir|path|doc|code/.test(s))return 'file';
 if(/term|shell|computer|cmd|exec|run|bash/.test(s))return 'terminal';
 if(/web|browser|http|url|fetch|net/.test(s))return 'globe';
 if(/img|image|photo|video|media|gallery|camera|audio/.test(s))return 'media';
 if(/link|chat|contact|office|msg|collab/.test(s))return 'link';
 if(/search|find|grep|query/.test(s))return 'search';
 if(/eyra|tool|box|spark|ai|plan/.test(s))return 'spark';
 return 'cube';
}

export function toolMatches(row,input){
 const query=input.trim().toLowerCase();
 return !query||[row.id,row.group,row.purpose,...(row.assigned||[]),...(row.active||[])].some(t=>t?.toLowerCase().includes(query));
}

// Department entries are a read-only visual index of all specialized Agents' tools.
export function departmentMatches(programs,input){
 const text=input.trim().toLowerCase();
 const rows=[];
 for(const program of programs||[]){
  const tools=program.tools||[];
  const hits=text?tools.filter(id=>id.toLowerCase().includes(text)):[];
  const owner=text&&toolMatches({id:program.id,group:program.name,purpose:program.duty},text);
  if(text&&!hits.length&&!owner)continue;
  rows.push({...program,hits:owner?tools:hits});
 }
 return rows;
}

export function showDirectory({right,node,button,read,valid}){
 const doc=right.ownerDocument,items=new Map(),groups=new Map();
 let refreshing=false,report,invalidated=false;

 // Visual observer top strip: compact icon+number pills + search bar + icon refresh.
 const hero=node('div','lib-hero');
 const eyraPill=node('span','lib-eyra-pill');
 eyraPill.append(svgIcon(doc,'spark'),node('span','','Eyra 统一调度'));
 const counts=node('div','lib-counts');
 const deptCount=node('span','lib-count-pill');
 const toolCount=node('span','lib-count-pill');
 counts.append(deptCount,toolCount);
 hero.append(eyraPill,counts);

 const searchWrap=node('div','lib-search-wrap');
 searchWrap.append(svgIcon(doc,'search','lib-search-ico'));
 const search=node('input','lib-filter');
 search.type='search';search.autocomplete='off';
 search.placeholder='搜索工具或 Agent';search.setAttribute('aria-label',search.placeholder);
 searchWrap.append(search);
 const refresh=button('',()=>void sync(),'lib-icon-btn');
 refresh.title='刷新工具库';refresh.setAttribute('aria-label','刷新');
 refresh.append(svgIcon(doc,'refresh'));
 const head=node('div','lib-search-row');head.append(searchWrap,refresh);

 const status=node('small','lib-summary','正在读取…');status.setAttribute('role','status');
 const warning=node('small','lib-warning');warning.hidden=true;
 const departments=node('section','lib-departments');
 departments.setAttribute('aria-label','Agent 专属工具');
 const grid=node('section','lib-directory');grid.setAttribute('aria-label','全局工具库');
 let departmentStamp;
 right.replaceChildren(hero,head,status,warning,departments,grid);

 function showDepartments(rows){
  const stamp=JSON.stringify(rows);
  if(departmentStamp===stamp)return;
  departmentStamp=stamp;
  const fragment=doc.createDocumentFragment();
  for(const {id,name,duty,tools,hits} of rows){
   const chip=node('div','lib-department');
   chip.dataset.department=id;
   const ico=node('span','lib-dept-ico');
   ico.append(svgIcon(doc,pickToolIcon(id,name+' '+duty)));
   const total=node('small','',String(tools?.length||0));
   total.setAttribute('aria-label',total.textContent+' 项专属工具');
   const meta=node('div','lib-dept-meta');
   meta.append(node('b','',name),node('span','',duty));
   chip.append(ico,meta,total);
   if(hits.length)chip.append(node('code','',hits.join(' · ')));
   fragment.append(chip);
  }
  departments.hidden=!rows.length;
  departments.replaceChildren(fragment);
 }
 const live=()=>valid()&&grid.isConnected;
 function showMatches(){
  if(!live()||!report)return;
  let count=0,ready=0;
  const shown=new Set(),unlock=search.value;
  for(const {article,row} of items.values()){
   const hide=!toolMatches(row,unlock);
   if(article.hidden!==hide)article.hidden=hide;
   if(hide)continue;
   count++;if(row.enabled&&!row.blockedBy?.length)ready++;
   shown.add(row.group);
  }
  for(const [name,section] of groups)section.hidden=!shown.has(name);
  const matches=departmentMatches(report.programs,unlock);
  showDepartments(matches);
  deptCount.replaceChildren(svgIcon(doc,'agent'),node('span','',matches.length+' 成员'));
  toolCount.replaceChildren(svgIcon(doc,'grid'),node('span','',count+' 工具'));
  const hasAny=!!(count||matches.length);
  status.hidden=hasAny;
  if(!hasAny&&status.textContent!=='没有匹配的工具')status.textContent='没有匹配的工具';
 }
 function mount(row){
  if(!groups.has(row.group)){
   const h=node('h3','');
   h.append(svgIcon(doc,pickToolIcon('',row.group),'lib-group-ico'),node('span','',row.group));
   const list=node('div','lib-group'),cards=node('div','lib-group-grid');
   list.append(h,cards);groups.set(row.group,list);grid.append(list);
  }
  const article=node('article','lib-capability'),card=node('details'),title=node('summary');
  article.dataset.capability=row.id;
  const icoBox=node('span','lib-cap-ico');
  const icoKind=pickToolIcon(row.id,row.group);
  icoBox.dataset.kind=icoKind;
  icoBox.append(svgIcon(doc,icoKind));
  const copy=node('span','lib-cap-copy'),purpose=node('small');
  copy.append(node('b','',row.id),purpose);
  // Purely observational status dot (Eyra 母体 schedules tools; users never toggle switches).
  const dot=node('span','lib-obs-dot');
  dot.setAttribute('aria-hidden','true');
  title.append(icoBox,copy,dot);
  card.append(title);article.append(card);
  groups.get(row.group).querySelector('.lib-group-grid').append(article);
  const entry={article,card,purpose,dot,row};
  items.set(row.id,entry);
  return entry;
 }
 function populate(entry,row){
  const stamp=JSON.stringify(row);
  if(stamp===entry.stamp)return;
  const {article,card,purpose,dot}=entry;
  const focused=[...card.querySelectorAll('.lib-steps li')].indexOf(doc.activeElement);
  entry.row=row;entry.stamp=stamp;
  const schedulable=!!row.enabled&&!row.blockedBy?.length;
  article.dataset.enabled=String(!!row.enabled);
  article.dataset.state=schedulable?'ready':'paused';
  article.toggleAttribute('data-blocked',!!row.blockedBy?.length);
  purpose.textContent=row.purpose;
  dot.title=schedulable?'Eyra 母体可调度':'Eyra 母体已暂停';
  const people=new Set([...(row.assigned||[]),...(row.active||[])]);
  const chips=node('div','lib-assigned');
  for(const name of people){
   const person=node('span','',name),used=row.active?.includes(name);
   if(used)person.dataset.present=row.allowed?.includes(name)?'admitted':'active';
   chips.append(person);
  }
  if(!people.size)chips.append(node('small','','Eyra 动态分配'));
  while(card.childNodes.length>1)card.lastChild.remove();
  card.append(chips,...buildToolSteps(doc,node,row));
  if(focused>=0)card.querySelectorAll('.lib-steps li')[focused]?.focus({preventScroll:true});
 }
 function update(value){
  if(!live()||report&&value.revision<report.revision)return;
  const top=right.scrollTop;
  report=value;
  const ids=new Set();
  for(const row of report.rows){
   ids.add(row.id);
   populate(items.get(row.id)||mount(row),row);
  }
  for(const [id,entry] of items)if(!ids.has(id)){entry.article.remove();items.delete(id);}
  grid.dataset.epoch=String(report.epoch??'');
  warning.textContent=report.warning||'';warning.hidden=!report.warning;
  showMatches();right.scrollTop=top;
 }
 async function sync(epoch){
  if(!live()||epoch!=null&&epoch===report?.epoch)return;
  if(refreshing){invalidated=true;return;}
  refreshing=true;invalidated=false;
  try{update(await read({action:'tool_directory'}));}
  catch(e){if(live())status.textContent=e.message;}
  finally{refreshing=false;if(invalidated&&live())void sync();}
 }
 grid.addEventListener('os-tool-epoch',e=>void sync(e.detail));
 search.oninput=showMatches;
 return sync();
}
