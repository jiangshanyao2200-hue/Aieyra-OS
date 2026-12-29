'use strict';
// Web contents are native siblings of this shell. Only the rail, gutters
// and headers belong to the DOM. There is no second copy of the web page.
globalThis.paintBrowserOverview=(()=>{
 const root=document.getElementById('browser-overview'),strip=root.querySelector('.overview-strip');
 const rail=strip.parentNode,summary=root.querySelector('.overview-summary'),toggle=root.querySelector('.overview-focus');
 const chips=new Map(),headers=new Map();
 let previous='',lastActive='';
 function box(el,r,z){
  for(const [k,v] of [['left',r.x],['top',r.y],['width',r.width],['height',r.height]])el.style[k]=(v/z)+'px';
 }
 function row(map,parent,id,kind,command){
  let node=map.get(id);if(node)return node;
  node=document.createElement('button');node.type='button';node.className=kind;node.dataset.tabId=id;
  node.append(document.createElement('b'),document.createElement('span'),document.createElement('small'));
  node.onclick=()=>command({action:'activate',tab_id:id});
  parent.append(node);map.set(id,node);
  return node;
 }
 function trim(map,ids){
  for(const [id,node] of map)if(!ids.has(id)){node.remove();map.delete(id);}
 }
 strip.addEventListener('wheel',e=>{
  if(!e.deltaY||e.ctrlKey||strip.scrollWidth<=strip.clientWidth)return;
  strip.scrollLeft+=e.deltaY;e.preventDefault();
 },{passive:false});
 function label(tab,english){
  const title=tab.title?.replace(/[\r\n\u202a-\u202e\u2066-\u2069]+/g,' ').trim();
  if(title&&title!==tab.url)return title.slice(0,120);
  try{const host=new URL(tab.url).hostname;if(host)return host;}catch{}
  return english?'Loading':'正在加载';
 }
 function status(t,en){
  if(t.dialog)return en?'Dialog':'等待确认';
  if(t.error||t.action?.state==='failed')return en?'Paused':'已暂停';
  if(t.loading)return en?'Loading':'加载中';
  const a=t.action;
  if(!a)return en?'Ready':'就绪';
  return a.state==='running'?a.label+'…':a.label;
 }
 return (s,command)=>{
  const board=s.overview;
  if(!board){
   if(previous){trim(chips,new Set());trim(headers,new Set());previous=lastActive='';toggle.onclick=null;}
   root.hidden=true;return;
  }
  const {cells,ids,stats,focus,zoom:z}=board,en=s.language==='en-US';
  const tabs=new Map(s.tabs.map(t=>[t.tab_id,t])),active=s.tabs.find(t=>t.active)?.tab_id;
  const key=JSON.stringify([board,en,active,ids.map(id=>{const t=tabs.get(id);return [t.title,t.url,t.loading,!!t.error,!!t.dialog,t.action];})]);
  if(previous===key)return;
  previous=key;root.hidden=false;
  const w=board.rail.width/z-board.inset/z;
  root.classList.toggle('compact',w<520);
  root.classList.toggle('tiny',w<254);
  root.setAttribute('aria-label',en?'Agent tabs':'Agent 标签页');
  box(rail,board.rail,z);rail.style.paddingLeft=(board.inset/z+8)+'px';
  const count=stats.live+'/'+stats.total;
  const guarded=stats.pressure!=='normal';
  const prefix=guarded?(en?'Memory saver ':'内存保护 '):(en?'Live ':'实时 ');
  summary.firstElementChild.textContent=(w<340?'':prefix)+count;
  const mem=stats.working_set_mib;
  summary.lastElementChild.textContent=mem?mem+' MiB':'';
  summary.dataset.pressure=stats.pressure;
  const warn=guarded?(en?'Memory saver · ':'内存保护 · '):'';
  summary.title=warn+(en?stats.background+' in background':stats.background+' 页在后台')+
   (mem?(en?' · Page renderers ≈ ':' · 网页渲染进程约 ')+mem+' MiB':'');
  toggle.lastElementChild.textContent=focus?(en?'Split':'分屏'):(en?'Focus':'聚焦');
  toggle.title=focus?(en?'Resume automatic layout':'恢复自动分屏'):(en?'Follow the active tab only':'只跟随当前操作页');
  toggle.setAttribute('aria-label',toggle.title);toggle.setAttribute('aria-pressed',String(focus));
  toggle.onclick=()=>command({action:'overview',focus:!focus,tab_id:active});
  trim(chips,new Set(ids));trim(headers,new Set(cells.filter(c=>c.head).map(c=>c.id)));
  ids.forEach((id,i)=>{
   const t=tabs.get(id),selected=id===active,cell=cells.find(c=>c.id===id);
   const title=label(t,en),step=status(t,en),run=t.action?.state==='running'||t.loading;
   const hint=(en?'Take over · ':'接手 · ')+title+' · '+step+(Number.isFinite(t.action?.ms)?' · '+t.action.ms+' ms':'');
   const chip=row(chips,strip,id,'overview-chip',command);
   const head=cell?.head?row(headers,root,id,'overview-head',command):null;
   if(head)box(head,cell.head,z);
   for(const el of head?[chip,head]:[chip]){
    el.setAttribute('aria-current',String(selected));el.setAttribute('aria-label',hint);el.title=hint;
    el.classList.toggle('running',run);el.classList.toggle('live',!!cell);
    el.classList.toggle('failed',!!t.error||t.action?.state==='failed');
    el.children[0].textContent=String(i+1).padStart(2,'0');
    el.children[1].textContent=title;el.children[2].textContent=step;
   }
  });
  if(active!==lastActive){
   lastActive=active;
   const el=chips.get(active);
   if(el)strip.scrollLeft=el.offsetLeft-(strip.clientWidth-el.offsetWidth)/2;
  }
 };
})();
