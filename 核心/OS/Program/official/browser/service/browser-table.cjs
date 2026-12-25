'use strict';
// Serialized into the existing isolated main-frame world. Only this fixed
// function runs there. Page labels are data, never selectors or executable code.
async function tableStep(a){
 const bad=error=>({error});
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
 const valid=()=>grant&&grant.table===table&&table.isConnected&&grant.revision===a.revision&&
  location.origin===a.origin&&globalThis.__aieyraRevision===a.revision;
 if(!valid())return bad('stale_document');
 if(a.op==='restore'){
  table.scrollTo({top:grant.original,behavior:'instant'});delete globalThis.__aieyraTable;return {restored:true};
 }
 const rows=()=>[...table.querySelectorAll('tbody > tr,[role=row]')].filter(r=>visible(r)&&!r.querySelector('th,[role=columnheader]'));
 const ids=()=>rows().map(r=>r.getAttribute('aria-rowindex')).join(',');
 if(a.op==='next'){
  if(ids()!==a.previous)return bad('range_changed');
  // Wait on actual row replacement. The callback never issues another input.
  return new Promise(resolve=>{
   let done=false;
   const finish=changed=>{if(done)return;done=true;observer.disconnect();clearTimeout(timer);resolve(valid()?{changed}:bad('stale_document'));};
   const observer=new MutationObserver(()=>{if(!valid()||ids()!==a.previous)finish(true);});
   observer.observe(table,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-rowindex']});
   const timer=setTimeout(()=>finish(ids()!==a.previous),750);
   if(a.first)table.scrollTo({top:0,behavior:'instant'});
   else table.scrollBy({top:table.clientHeight,left:0,behavior:'instant'});
  });
 }
 if(a.op!=='read')return bad('unknown_step');
 const headers=[...table.querySelectorAll('thead th,[role=columnheader]')].map(e=>e.innerText.trim());
 const indices=a.columns.map(name=>headers.indexOf(name));
 if(indices.some(i=>i<0||headers.lastIndexOf(headers[i])!==i))return bad('missing_or_ambiguous_column');
 const items=rows();
 if(items.length>500)return bad('row_limit');
 const result=[];
 for(const row of items){
  const cells=[...row.querySelectorAll(':scope > td,:scope > [role=gridcell],:scope > [role=cell]')];
  const values=[];
  for(const i of indices){
   const cell=cells[i];
   if(!visible(cell)||cell.querySelector('input,textarea,select,[contenteditable]')||cell.isContentEditable)return bad('unreadable_cell');
   const text=cell.innerText.trim();
   if(text.length>240)return bad('cell_limit');
   values.push(text);
  }
  result.push({id:Number(row.getAttribute('aria-rowindex'))||null,cells:values});
 }
 const count=table.getAttribute('aria-rowcount');
 return {original:grant.original,range:ids(),bottom:table.scrollTop+table.clientHeight>=table.scrollHeight-1,
  total:count===null||count==='-1'?null:Number(count),rows:result};
}
module.exports={tableStep};
