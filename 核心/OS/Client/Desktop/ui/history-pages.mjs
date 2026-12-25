// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: HistoryPages; historyNavigation
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/history-pages.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setControlIcon} from './interaction.mjs';
import {bindPageNumbers,PAGE_WINDOW} from '../../../../../中枢/UI/pagination.mjs';

// Bounded read-only pages, scoped to the original session. No execution here.
// AI-NODE: eyra.pages | 历史分段 | export class HistoryPages | pages.history, eyra.history
export class HistoryPages {
  constructor(fetch,{limit=30,max=240}={}){this.fetch=fetch;this.limit=limit;this.max=max;this.version=0;this.scope='';this.opened=false;this.page=1;this.pages=1;this.rows=[];this.busy=false;this.loaded=false;this.before='';this.hasMore=false;this.indexing=false;this.warning='';this.error='';this.trimmed=false;}
  reset({core_epoch='',session_id,history_segment=''}){
    const scope=JSON.stringify([core_epoch,session_id,history_segment]);if(scope===this.scope)return false;
    this.version++;Object.assign(this,{scope,task:session_id,segment:history_segment,page:1,pages:1,rows:[],busy:false,loaded:false,before:'',hasMore:false,indexing:false,error:'',warning:'',trimmed:false,paged:false});return true;
  }
  close(){this.opened=false;this.version++;this.busy=false;}
  async numbered(page=this.page,locate,current=()=>true){
    if(!this.opened)return false;
    const version=++this.version;this.busy=true;this.error='';this.advanced=false;
    try{
      const result=await this.fetch({task_id:this.task,segment:this.segment,all_history:true,page,...(locate?{locate_id:locate}:{})});
      if(version!==this.version||!this.opened||!current())return false;
      if(result.reset)throw Error('历史段已变化，请重新打开记录。');
      if(locate&&!result.located)throw Error(result.indexing?'记录正在整理，请稍后重试。':'原消息暂不可定位，请重新搜索。');
      Object.assign(this,{page:result.page||1,pages:result.pages||1,rows:result.entries||[],indexing:!!result.indexing,advanced:!!result.index_advanced,warning:result.warning||'',loaded:true,paged:result.page>1});
      return true;
    }catch(error){if(version===this.version)this.error=error.message;return false;}
    finally{if(version===this.version)this.busy=false;}
  }
  async load(mode='latest'){
    if(!this.opened||this.busy||mode==='older'&&(this.indexing||!this.hasMore||!this.before))return false;
    const version=this.version,cursor=mode==='older'?this.before:'';
    this.busy=true;this.error='';
    try{
      const result=await this.fetch({task_id:this.task,segment:this.segment,all_history:true,before:cursor,limit:this.limit});
      if(version!==this.version||!this.opened)return false;
      if(result.reset)throw Error('历史段已变化，请重新打开记录。');
      const replacing=mode==='reset'||mode==='latest'&&this.indexing&&!this.paged;
      const incoming=result.entries||[],merged=new Map((replacing?[]:this.rows).map(r=>[r.id,r]));
      for(const row of incoming)merged.set(row.id,row);
      let rows=[...merged.values()].sort((a,b)=>a.sort_key&&b.sort_key?a.sort_key.localeCompare(b.sort_key):Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
      if(rows.length>this.max){this.trimmed=true;rows=mode==='older'?rows.slice(0,this.max):rows.slice(-this.max);}
      this.rows=rows;this.indexing=!!result.indexing;this.warning=result.warning||'';this.loaded=true;
      if(mode==='reset'){this.paged=false;this.trimmed=false;}
      if(mode==='older')this.paged=true;
      if(mode==='older'||replacing||!this.paged&&this.rows.length<=this.limit){this.before=result.before||'';this.hasMore=!!result.has_more;}
      else if(mode==='latest'&&rows.length===this.max){this.before=rows[0]?.sort_key||this.before;this.hasMore=true;}
      return true;
    }catch(e){if(version===this.version&&this.opened)this.error=e.message;return false;}
    finally{if(version===this.version)this.busy=false;}
  }
}

export function historyNavigation(doc,select){
 const nav=doc.createElement('nav'),toggle=doc.createElement('button'),strip=doc.createElement('div'),numbersBox=doc.createElement('span');
 nav.className='hx-pagination ui-pages';nav.setAttribute('aria-label','历史页码');
 toggle.dataset.aidebug='history.pager';toggle.type='button';toggle.className='hx-page-toggle ui-round-control';toggle.setAttribute('aria-expanded','false');
 strip.className='hx-page-strip';strip.hidden=true;
 numbersBox.className='ui-page-numbers';
 const prev=doc.createElement('button'),next=doc.createElement('button');
 prev.type='button';next.type='button';
 setControlIcon(prev,'prev','上一组页码');setControlIcon(next,'next','下一组页码');
 strip.append(prev,numbersBox,next);nav.append(strip,toggle);
 let page=1,pages=1,busy=false,windowPage=1;
 const close=(focus=false)=>{strip.hidden=true;toggle.setAttribute('aria-expanded','false');if(focus)toggle.focus({preventScroll:true});};
 // AI-CHAIN: eyra.pages -> lib.pagination | 共用数字按钮与焦点 | pages | pages.history
 const pager=bindPageNumbers(numbersBox,n=>{close(true);if(n!==page)select(n);});
 const shift=delta=>{windowPage=Math.max(1,Math.min(pages,windowPage+delta));paintStrip();numbersBox.firstElementChild?.focus({preventScroll:true});};
 prev.onclick=()=>shift(-PAGE_WINDOW);next.onclick=()=>shift(PAGE_WINDOW);
 function paintStrip(){
  const numbers=pager.paint({page,count:pages,center:windowPage,busy});
  prev.disabled=busy||numbers[0]<=1;next.disabled=busy||numbers.at(-1)>=pages;
 }
 toggle.onclick=()=>{if(!strip.hidden)return close();windowPage=page;paintStrip();strip.hidden=false;toggle.setAttribute('aria-expanded','true');};
 nav.onkeydown=e=>{if(e.key==='Escape'&&!strip.hidden){e.preventDefault();e.stopPropagation();close(true);}};
 nav.onfocusout=e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))close();};
 return {element:nav,close,paint(nextPage,total,waiting){
  const changed=nextPage!==page||total!==pages||busy!==waiting;
  page=nextPage||1;pages=Math.max(1,total||1);busy=!!waiting;toggle.textContent=String(page);toggle.setAttribute('aria-label','页码，第 '+page+' 页，共 '+pages+' 页');
  if(changed&&!strip.hidden){windowPage=Math.min(windowPage,pages);paintStrip();}
 }};
}
