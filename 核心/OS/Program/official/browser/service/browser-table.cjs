'use strict';
// Serialized into the existing isolated main-frame world. Only this fixed
// function runs there. Page labels are data, never selectors or executable code.
async function tableStep(a){
 const bad=error=>({error});
 if(!a||typeof a!=='object'||typeof a.table!=='string')return bad('invalid_args');
 const visible=e=>e?.isConnected&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden],[inert],[aria-hidden=true]');
 const matches=[...document.querySelectorAll('table,[role=grid],[role=table]')].filter(e=>
  visible(e)&&(e.getAttribute('aria-label')||e.caption?.innerText||'').trim()===a.table);
 if(matches.length!==1)return bad('expected_one_visible_table');
 const table=matches[0];
 if(a.op==='read'&&a.start){
  if(location.origin!==a.origin||globalThis.__aieyraRevision!==a.revision)return bad('stale_document');
  globalThis.__aieyraTable={table,revision:a.revision,original:table.scrollTop};
 }
 const grant=globalThis.__aieyraTable;
 const valid=()=>grant&&globalThis.__aieyraTable===grant&&grant.table===table&&table.isConnected&&grant.revision===a.revision&&
  location.origin===a.origin&&globalThis.__aieyraRevision===a.revision;
 if(!valid())return bad('stale_document');
 const rows=()=>[...table.querySelectorAll('tbody > tr,[role=row]')].filter(r=>visible(r)&&!r.closest('thead,tfoot')&&!r.querySelector('[role=columnheader]'));
 const ids=()=>rows().map(r=>r.getAttribute('aria-rowindex')).join(',');
 if(a.op!=='read'&&a.op!=='restore'&&a.op!=='next')return bad('unknown_step');
 if(!Array.isArray(a.columns)||!a.columns.length||a.columns.length>32)return bad('missing_or_ambiguous_column');
 // The physical cell at index n must describe logical column n in every row.
 // A later column (including a different number) can otherwise shift into it.
 const ordinal=(el,attr,n)=>!el.hasAttribute(attr)||el.getAttribute(attr).trim()===String(n);
 const flat=(row,cells,width)=>row&&ordinal(row,'aria-colindex',1)&&cells.length===width&&
  (row===table||row.children.length===cells.length)&&cells.every((cell,i)=>
   cell.parentElement===row&&ordinal(cell,'aria-colindex',i+1)&&
   ['colspan','rowspan','aria-colspan','aria-rowspan'].every(attr=>ordinal(cell,attr,1)));
 function read(){
  if(table.getAttribute('aria-busy')==='true')return bad('table_busy');
  const head=[...table.querySelectorAll('thead th,[role=columnheader]')];
  const header=head[0]?.parentElement;
  if(!head.length)return bad('missing_or_ambiguous_column');
  if(table.querySelector('table,[role=grid],[role=table]')||!flat(header,head,head.length)||
     !ordinal(table,'aria-colcount',head.length))return bad('ambiguous_column_layout');
  // An explicit header at ARIA row 1 is part of aria-rowcount. Grids with
  // unnumbered column labels retain their data-only row numbering.
  const offset=header!==table&&header.hasAttribute('aria-rowindex')?1:0;
  if(offset&&!ordinal(header,'aria-rowindex',1))return bad('ambiguous_header_index');
  const headers=head.map(e=>e.innerText.trim());
  const layout=JSON.stringify([headers,offset]);
  if(grant.layout!==undefined&&grant.layout!==layout)return bad('column_layout_changed');
  const indices=a.columns.map(name=>headers.indexOf(name));
  if(indices.some(i=>i<0||headers.lastIndexOf(headers[i])!==i))return bad('missing_or_ambiguous_column');
  const headIds=new Map();
  for(const cell of head)if(cell.id){
   if(headIds.has(cell.id))return bad('ambiguous_column_layout');
   headIds.set(cell.id,cell);
  }
  const items=rows();
  if(items.length>500)return bad('row_limit');
  const result=[];
  let previousId=0;
  for(const row of items){
   const cells=[...row.querySelectorAll(':scope > td,:scope > th[scope=row],:scope > [role=rowheader],:scope > [role=gridcell],:scope > [role=cell]')];
   if(!flat(row,cells,head.length))return bad('ambiguous_column_layout');
   const key=row.getAttribute('aria-rowindex')?.trim();
   const id=key?Number(key)-offset:null;
   if(key&&(!/^[1-9][0-9]*$/.test(key)||!Number.isSafeInteger(Number(key))||id<=previousId))
    return bad('ambiguous_row_index');
   if(id!==null)previousId=id;
   const values=[];
   for(const i of indices){
    const cell=cells[i];
    // The cell count alone cannot prove that the browser associates a
    // numeric value with this column. Support a single explicit header.
    if(cell.hasAttribute('headers')){
     const ref=cell.getAttribute('headers').trim();
     if(!ref||/\s/.test(ref)||headIds.get(ref)!==head[i]||document.getElementById(ref)!==head[i])
      return bad('ambiguous_column_layout');
    }
    if(cell.getAttribute('aria-labelledby')?.split(/\s+/).some(ref=>headIds.has(ref)&&headIds.get(ref)!==head[i]))
     return bad('ambiguous_column_layout');
    if(!cell||!visible(cell)||cell.querySelector('input,textarea,select,[contenteditable]')||cell.isContentEditable)return bad('unreadable_cell');
    const text=cell.innerText.trim();
    if(text.length>240)return bad('cell_limit');
    values.push(text);
   }
   result.push({id,cells:values});
  }
  const count=table.getAttribute('aria-rowcount')?.trim()??null;
  if(count!==null&&count!=='-1'&&!/^(0|[1-9][0-9]*)$/.test(count))return bad('invalid_or_changed_total');
  grant.layout=layout;
  return {original:grant.original,range:ids(),bottom:table.scrollTop+table.clientHeight>=table.scrollHeight-1,
   total:count===null||count==='-1'?null:Number(count)-offset,rows:result};
 }
 const signature=page=>JSON.stringify([page.total,page.rows]);
 if(a.op==='next'){
  const before=read();
  if(before.error)return before;
  if(before.range!==a.previous||signature(before)!==grant.page)return bad('range_changed');
  // Recycled grids can assign new IDs before they paint new amounts.
  // Wait for a quiet interval, then compare the granted cells again in
  // the next read. Never issue further input from an async callback.
  return new Promise(resolve=>{
   let done=false,pending;
   const finish=result=>{
    if(done)return;
    done=true;observer.disconnect();clearTimeout(timer);clearTimeout(pending);
    resolve(valid()?result:bad('stale_document'));
   };
   const changed=()=>{
    clearTimeout(pending);
    if(!valid())return finish(bad('stale_document'));
    if(table.getAttribute('aria-busy')==='true'||ids()===a.previous)return;
    pending=setTimeout(()=>{
     if(!valid())return finish(bad('stale_document'));
     const page=read();
     if(page.error)return finish(page);
     if(page.range===a.previous)return finish(bad('range_changed'));
     grant.pending=signature(page);
     finish({changed:true});
    },100);
   };
   const observer=new MutationObserver(changed);
   observer.observe(table,{subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['aria-rowindex','aria-busy','aria-rowcount','aria-colindex','headers','aria-labelledby']});
   const timer=setTimeout(()=>finish(ids()===a.previous?{changed:false}:bad('range_unsettled')),1200);
   if(a.first)table.scrollTo({top:0,behavior:'instant'});
   else table.scrollBy({top:table.clientHeight,left:0,behavior:'instant'});
  });
 }
 if(a.op==='read'){
  const page=read();
  if(!page.error){
   grant.page=signature(page);
   if(grant.pending!==undefined&&grant.page!==grant.pending)return bad('range_changed');
   delete grant.pending;
  }
  if(a.start){
   if(page.error)delete globalThis.__aieyraTable;
   else grant.initial=grant.page;
  }
  return page;
 }
 // A synchronous scrollTop change does not mean the recycled rows have been
 // repainted. Confirm both row identity and the granted values before returning.
 // Only the initiating call scrolls. Observers never retry or issue input.
 return new Promise(resolve=>{
  let done=false,pending=null;
  const finish=result=>{
   if(done)return;
   done=true;observer.disconnect();clearTimeout(timer);clearTimeout(pending);
   if(globalThis.__aieyraTable===grant)delete globalThis.__aieyraTable;
   resolve(result);
  };
  const check=()=>{
   if(!valid())return finish(bad('stale_document'));
   if(table.scrollTop!==grant.original)return;
   const page=read();
   if(!page.error&&signature(page)===grant.initial)finish({restored:true});
  };
  // A microtask can run between the grid's scroll listeners. Check again
  // from a later task, coalescing mutations from a single paint.
  const schedule=()=>{
   if(pending===null)pending=setTimeout(()=>{pending=null;check();},0);
  };
  const observer=new MutationObserver(schedule);
  observer.observe(table,{subtree:true,childList:true,characterData:true,attributes:true,
   attributeFilter:['aria-rowindex','aria-busy','aria-rowcount']});
  const timer=setTimeout(()=>{check();if(!done)finish(bad('restore_unconfirmed'));},1000);
  if(table.scrollTop!==grant.original){
   table.scrollTo({top:grant.original,behavior:'instant'});
   schedule();
  }else check();
 });
}
module.exports={tableStep};
