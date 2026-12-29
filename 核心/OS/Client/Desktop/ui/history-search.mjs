// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ICON; stamp; highlight; createHistorySearch
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/history-search.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {el} from './views.mjs';
import {roleIdentity} from '../../../../../中枢/UI/role-identity.mjs';
import {historySpeaker} from './history-groups.mjs';

// 历史搜索：在当前会话的完整历史里查显示作者与正文，最新的在上；
// 输入即搜（防抖），Enter 立刻搜，Esc 或再次点按钮收起并回到原来的历史位置。
const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const stamp=at=>{const d=new Date(at);return Number.isNaN(+d)?'':d.toLocaleString([],{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});};

export function matchingAuthors(profile,query){
 const needle=query.trim().toLowerCase();
 const roles=['user','matrix','conversation','project','execution','subconscious'];
 return needle?roles.filter(role=>(role==='user'?(profile.name||'你'):roleIdentity(profile,role).name).toLowerCase().includes(needle)):[];
}

export function highlight(node,text,query,{maxLength=400,maxMarks=32}={}){
 node.replaceChildren();
 const raw=String(text||''),needle=String(query||'').toLowerCase();
 let source=raw;
 if(maxLength>0&&source.length>maxLength){
  const lowerRaw=source.toLowerCase();
  const first=needle?lowerRaw.indexOf(needle):-1;
  const start=first>Math.floor(maxLength/3)?Math.max(0,first-Math.floor(maxLength/3)):0;
  const end=Math.min(source.length,start+maxLength);
  source=(start>0?'…':'')+source.slice(start,end)+(end<raw.length?'…':'');
 }
 const lower=source.toLowerCase();let at=0,marks=0;
 if(needle)for(let i=lower.indexOf(needle);i>=0&&marks<maxMarks;i=lower.indexOf(needle,at)){
  if(i>at)node.append(source.slice(at,i));
  node.append(el('mark',source.slice(i,i+needle.length)));
  at=i+needle.length;marks++;
 }
 if(at<source.length)node.append(source.slice(at));
}

// AI-NODE: eyra.search | 历史搜索 | export function createHistorySearch | eyra.history
export function createHistorySearch({fetch,scope,getProfile=()=>({}),locate,onActive=()=>{},onPage=()=>{}}){
 const bar=el('div',undefined,'hx-search'),toggle=el('button',undefined,'ui-round-control hx-search-toggle'),input=el('input',undefined,'hx-search-input ui-outline');
 const results=el('section',undefined,'hx-results'),status=el('p',undefined,'hx-results-status'),list=el('div',undefined,'hx-results-list');
 toggle.dataset.aidebug='history.search';toggle.type='button';toggle.innerHTML=ICON;toggle.setAttribute('aria-label','搜索历史消息');toggle.dataset.tip='搜索历史消息';toggle.setAttribute('aria-expanded','false');
 input.type='search';input.placeholder='搜索历史消息';input.setAttribute('aria-label','搜索历史消息');input.maxLength=200;input.tabIndex=-1;
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 bar.append(input,toggle);results.append(status,list);results.hidden=true;bar.dataset.open='false';
 let open=false,query='',page=1,pages=1,timer=0,ticket=0,busy=false;
 const active=()=>open&&!!query;
 function setOpen(next){
  if(next===open)return;open=next;bar.dataset.open=String(open);toggle.setAttribute('aria-expanded',String(open));input.tabIndex=open?0:-1;
  if(open){input.focus({preventScroll:true});input.select();}
  else{clearTimeout(timer);ticket++;input.value='';query='';page=pages=1;busy=false;list.replaceChildren();results.hidden=true;onActive(false);}
 }
 function row(entry){
  const speaker=historySpeaker(entry),user=speaker==='user',identity=user?null:roleIdentity(getProfile(),speaker);
  const profile=getProfile()||{},name=user?(profile.name||'你'):identity?.name||'Eyra';
  const node=el('button',undefined,'hx-hit '+(user?'user':'eyra')),head=el('span',undefined,'hx-hit-head'),text=el('span',undefined,'hx-hit-text');
  // AI-CHAIN: eyra.search -> ui.halo | 检索命中的作者身份
  const content=el('span',undefined,'hx-hit-body'),accent=el('span',undefined,'hx-hit-accent');
  const time=el('time',stamp(entry.at));time.dateTime=entry.at||'';
  node.type='button';node.dataset.aidebug='history.result';node.dataset.historyId=entry.id;node.title='定位原消息';accent.setAttribute('aria-hidden','true');
  const author=el('strong');highlight(author,name,query);
  const meta=el('span',undefined,'hx-hit-author');meta.append(accent,author);
  head.append(meta,time);highlight(text,String(entry.text||''),query);content.append(head,text);node.append(content);
  node.onclick=async()=>{
   const mine=++ticket;clearTimeout(timer);const current=()=>mine===ticket&&open;
   try{await locate(entry,current);}
   catch(error){if(current()){status.textContent=error.message;status.hidden=false;}}
  };
  return node;
 }
 async function run(requested=1){
  const q=input.value.trim();clearTimeout(timer);const mine=++ticket;
  if(!q){query='';busy=false;results.hidden=true;list.replaceChildren();onActive(false);return;}
  query=q;const {task_id,segment}=scope();busy=true;
  results.hidden=false;onActive(true);onPage(page,pages,true);status.textContent='正在搜索…';status.hidden=false;
  try{
   const result=await fetch({task_id,segment,all_history:true,query:q,match_authors:matchingAuthors(getProfile()||{},q),page:requested});
   if(mine!==ticket||!open)return;
   if(result?.reset)throw Error('历史已更新，请重新搜索。');
   page=result.page||1;pages=result.pages||1;
   const hits=(result.entries||[]).filter(e=>e.kind==='message').reverse();
   list.replaceChildren(...hits.map(row));
   status.textContent=result.warning||(result.indexing?'正在搜索…':hits.length?'':'没有找到相关消息');status.hidden=!status.textContent;
   if(result.indexing&&!result.warning)timer=setTimeout(()=>{if(mine===ticket&&open)void run(requested);},350);
   if(results.closest('#panel-content'))results.closest('#panel-content').scrollTop=0;
  }catch(error){if(mine===ticket&&open){list.replaceChildren();status.textContent=error.message||'搜索没有完成';status.hidden=false;}}
  finally{if(mine===ticket){busy=false;onPage(page,pages,false);}}
 }
 toggle.onclick=()=>setOpen(!open);
 input.addEventListener('input',()=>{ticket++;clearTimeout(timer);timer=setTimeout(()=>void run(),300);});
 input.addEventListener('keydown',event=>{
  if(event.isComposing||event.keyCode===229)return;
  if(event.key==='Enter'){event.preventDefault();void run();}
  else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);toggle.focus({preventScroll:true});}
 });

 return {bar,results,go:page=>run(page),get active(){return active();},close(){setOpen(false);},reset(){if(open){ticket++;list.replaceChildren();results.hidden=true;page=pages=1;if(input.value.trim())void run();}}};
}
