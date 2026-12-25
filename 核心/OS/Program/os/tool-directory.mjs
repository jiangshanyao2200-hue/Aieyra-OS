// AI-CHAIN: os.matrix-library -> core.rpc | Apply switches at the host and keep open capabilities in place on live updates. | workspace | workspace.library
import {buildToolSteps} from './tool-steps.mjs';

export function toolMatches(row,input){
 const query=input.trim().toLowerCase();
 return !query||[row.id,row.group,row.purpose,...(row.assigned||[]),...(row.active||[])].some(t=>t?.toLowerCase().includes(query));
}

// Department entries are a read-only index. The switches underneath apply
// to shared tools only, and can never grant another program's private tools.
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

export function showDirectory({right,node,button,say,read,valid}){
 const doc=right.ownerDocument,win=doc.defaultView,items=new Map(),groups=new Map();
 let pending=false,refreshing=false,report,invalidated=false;
 const search=node('input','lib-filter');
 search.type='search';search.autocomplete='off';
 search.placeholder='搜索工具、用途或成员';search.setAttribute('aria-label',search.placeholder);
 const refresh=button('刷新',()=>void sync());
 const head=node('div','lib-search-row');head.append(search,refresh);
 const grid=node('section','lib-directory');grid.setAttribute('aria-label','公共工具');
 const status=node('small','lib-summary','正在从宿主读取');status.setAttribute('role','status');
 const warning=node('small','lib-warning');warning.hidden=true;
 const departments=node('section','lib-departments');
 departments.setAttribute('aria-label','部门工具');
 let departmentStamp;
 right.replaceChildren(head,status,warning,departments,grid);
 function showDepartments(rows){
  const stamp=JSON.stringify(rows);
  if(departmentStamp===stamp)return;
  departmentStamp=stamp;
  const fragment=doc.createDocumentFragment();
  for(const {id,name,duty,tools,hits} of rows){
   const chip=node('div','lib-department');
   chip.dataset.department=id;
   const total=node('small','',String(tools?.length||0));
   total.setAttribute('aria-label',total.textContent+' 项专用工具');
   chip.append(node('b','',name),total,node('span','',duty));
   if(hits.length)chip.append(node('code','',hits.join(' · ')));
   fragment.append(chip);
  }
  departments.hidden=!rows.length;
  departments.replaceChildren(fragment);
 }
 const live=()=>valid()&&grid.isConnected;
 function showMatches(){
  if(!live()||!report)return;
  let count=0,enabled=0;
  const shown=new Set(),unlock=search.value;
  for(const {article,row} of items.values()){
   const hide=!toolMatches(row,unlock);
   if(article.hidden!==hide)article.hidden=hide;
   if(hide)continue;
   count++;if(row.enabled)enabled++;
   shown.add(row.group);
  }
  for(const [name,title] of groups)title.hidden=!shown.has(name);
  const matches=departmentMatches(report.programs,unlock);
  showDepartments(matches);
  const line=[matches.length&&matches.length+' 位专业成员',count&&('公共工具 '+enabled+' / '+count+' 已开启')].filter(Boolean).join('　·　')||'没有匹配的工具';
  if(status.textContent!==line)status.textContent=line;
 }
 function mount(row){
  if(!groups.has(row.group)){
   const h=node('h3','',row.group);
   const list=node('div','lib-group');
   list.append(h);groups.set(row.group,list);grid.append(list);
  }
  const article=node('article','lib-capability'),card=node('details'),title=node('summary');
  article.dataset.capability=row.id;
  const purpose=node('small'),toggle=button('',()=>void change(row.id),'lib-toggle');
  title.append(node('b','',row.id),purpose);
  toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',row.id);
  toggle.append(node('i'),node('span'));
  card.append(title);article.append(card,toggle);groups.get(row.group).append(article);
  const entry={article,card,toggle,purpose,row};
  items.set(row.id,entry);
  return entry;
 }
 function populate(entry,row){
  const stamp=JSON.stringify(row);
  if(stamp===entry.stamp)return;
  const {article,card,toggle,purpose}=entry;
  const focused=[...card.querySelectorAll('.lib-steps li')].indexOf(doc.activeElement);
  entry.row=row;entry.stamp=stamp;
  article.dataset.enabled=String(row.enabled);
  article.toggleAttribute('data-blocked',!!row.blockedBy?.length);
  purpose.textContent=row.purpose;
  toggle.setAttribute('aria-checked',String(row.enabled));
  toggle.lastChild.textContent=row.enabled?'已开启':'已关闭';
  const people=new Set([...(row.assigned||[]),...(row.active||[])]);
  const chips=node('div','lib-assigned');
  for(const name of people){
   const person=node('span','',name),used=row.active?.includes(name);
   if(used)person.dataset.present=row.allowed?.includes(name)?'admitted':'active';
   chips.append(person);
  }
  if(!people.size)chips.append(node('small','','按角色和当前项目分配'));
  while(card.childNodes.length>1)card.lastChild.remove();
  card.append(chips,...buildToolSteps(doc,node,row));
  if(focused>=0)card.querySelectorAll('.lib-steps li')[focused]?.focus({preventScroll:true});
 }
 function update(value){
  if(!live()||report&&value.revision<report.revision)return;
  const top=right.scrollTop;
  // Catalog order may interleave groups. Build each heading only once.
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
  if(pending||refreshing){invalidated=true;return;}
  refreshing=true;invalidated=false;
  try{update(await read({action:'tool_directory'}));}
  catch(e){if(live())status.textContent=e.message;}
  finally{refreshing=false;if(invalidated&&!pending&&live())void sync();}
 }
 async function change(id){
  if(pending||!live()||!report)return;
  const {row,toggle}=items.get(id);
  pending=true;toggle.setAttribute('aria-busy','true');
  try{
   const value=await read({action:'tool_switch',name:id,enabled:!row.enabled,revision:report.revision});
   win.dispatchEvent(new CustomEvent('os-tool-policy-changed',{detail:{source:'library',epoch:value.epoch}}));
   update(value);
  }catch(e){if(live()){say(e.message);invalidated=true;}}
  finally{
   pending=false;toggle.removeAttribute('aria-busy');
   if(invalidated&&live())void sync();
  }
 }
 grid.addEventListener('os-tool-epoch',e=>void sync(e.detail));
 search.oninput=showMatches;
 return sync();
}
