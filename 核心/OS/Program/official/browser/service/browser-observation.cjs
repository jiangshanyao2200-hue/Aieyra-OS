'use strict';
// Per-task performance receipts for one page. Do not retain URLs, headers,
// bodies, query strings, debug identifiers, credentials or other frames.
const crypto=require('node:crypto');
const kinds=new Set(['Document','Fetch','XHR','Image','Media','Stylesheet','Script','Font','Other']);
const methods=new Set(['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS']);
const errors=new Set(['ERR_TIMED_OUT','ERR_ABORTED','ERR_CONNECTION_REFUSED','ERR_CONNECTION_RESET','ERR_NAME_NOT_RESOLVED','ERR_FAILED','ERR_BLOCKED_BY_CLIENT']);
function createTimeline({origin,frame,task,now=Date.now}){
 if(!task||!frame||!/^https?:\/\//.test(origin))throw Error('A fresh main page is required');
 const start=now(),expires=start+60000,key=crypto.randomBytes(24);
 const pending=new Map(),rows=[];
 let counter=0,dropped=0,ended=false;
 function stop(){ended=true;pending.clear();key.fill(0);}
 const live=()=>!ended&&now()<expires;
 function finish(row,ts,state){
  row.state=state;
  if(Number.isFinite(ts)&&Number.isFinite(row.begin))row.duration_ms=Math.max(0,Math.round((ts-row.begin)*1000));
 }
 function event(type,p){
  if(!live()||!p?.requestId)return;
  const id=p.requestId,ts=p.timestamp;
  if(type==='Network.requestWillBeSent'){
   const prior=pending.get(id);
   if(prior){finish(prior,ts,'redirect');pending.delete(id);}
   if(p.frameId!==frame||!kinds.has(p.type)||!Number.isFinite(ts)||!p.request||typeof p.request.url!=='string')return;
   let u;try{u=new URL(p.request.url);}catch{return;}
   if(u.origin!==origin)return;
   // Equal route IDs correlate repeated loads within this observation only.
   const route=crypto.createHmac('sha256',key).update(u.pathname).digest('hex').slice(0,10);
   const row={index:++counter,route,at_ms:Math.max(0,now()-start),begin:ts,kind:p.type,
    method:methods.has(p.request.method)?p.request.method:'other',state:'pending'};
   if(rows.length===80){
    const old=rows.shift();dropped++;
    for(const [request,record] of pending)if(record===old)pending.delete(request);
   }
   pending.set(id,row);rows.push(row);return;
  }
  const row=pending.get(id);if(!row)return;
  if(type==='Network.requestServedFromCache')row.cached=true;
  if(type==='Network.responseReceived'){
   const r=p.response||{};
   if(Number.isInteger(r.status))row.status=r.status;
   row.format=/\bjson\b/i.test(r.mimeType)?'json':/html/i.test(r.mimeType)?'html':
    /^image\//.test(r.mimeType)?'image':/^text\//.test(r.mimeType)?'text':'other';
   row.cached=!!(row.cached||r.fromDiskCache||r.fromPrefetchCache);
   row.service_worker=!!r.fromServiceWorker;
  }
  if(type==='Network.loadingFinished'||type==='Network.loadingFailed'){
   if(type==='Network.loadingFailed'){
    const name=String(p.errorText||'').replace(/^net::/,'');
    row.failure=errors.has(name)?name:'other';
    finish(row,ts,p.canceled?'cancelled':'failed');
   }else{
    row.bytes=Math.max(0,Math.round(p.encodedDataLength||0));
    finish(row,ts,row.status>=400?'http_error':'finished');
   }
   pending.delete(id);
  }
 }
 // Summarize only retained evidence since the most recent main-document
 // request. Pending requests may fail after a consumer has advanced its cursor.
 // Never infer that a missing document event means navigation succeeded.
 function diagnostics(){
  const last=rows.findLastIndex(r=>r.kind==='Document');
  const current=rows.slice(Math.max(0,last));
  const data=current.filter(r=>r.kind==='Fetch'||r.kind==='XHR');
  const failures=data.filter(r=>r.status>=400||r.state==='failed'||r.state==='http_error');
  const evidence=r=>r?{index:r.index,state:r.state,...(r.status!==undefined?{status:r.status}:{}),
   ...(r.failure?{failure:r.failure}:{})}:null;
  return {scope:last<0?'retained_without_document':'since_last_document',
   document:evidence(last<0?null:rows[last]),dropped_before_window:dropped>0,
   data:{observed:data.length,errors:failures.length,pending:data.filter(r=>r.state==='pending').length,
    last_error:evidence(failures.at(-1))}};
 }
 function read(after=0,limit=20,filter='all'){
  if(!Number.isSafeInteger(after)||after<0||!Number.isSafeInteger(limit)||limit<1||limit>40||!['all','data','errors'].includes(filter))
   throw Error('Invalid observation range');
  const match=r=>filter==='all'||(filter==='data'?['Fetch','XHR'].includes(r.kind):r.status>=400||['failed','http_error'].includes(r.state));
  const selected=rows.filter(r=>r.index>after&&match(r));
  const events=selected.slice(0,limit).map(({begin,...row})=>row);
  return {active:live(),expires,scope:'same_origin_main_frame',started:start,dropped,unobserved_before_start:true,
   seen:counter,pending:pending.size,has_more:selected.length>limit,cursor:events.at(-1)?.index??after,events,
   diagnostics:diagnostics()};
 }
 return {event,read,stop,live,task,origin,frame};
}
// Runs inside the isolated world. One bounded walk for layout, labels and
// structure. The caller can request a specific target via its last handle.
function describe(a){
 const clean=v=>String(v||'').replace(/\s+/g,' ').trim().slice(0,140);
 const show=e=>e?.isConnected&&e.getClientRects().length&&!e.closest('[hidden],[inert],[aria-hidden=true]')&&getComputedStyle(e).visibility==='visible';
 const box=e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)};};
 const label=e=>clean(e.getAttribute('aria-label')||e.caption?.innerText||e.title||e.placeholder||'');
 const editableOrForm=e=>Boolean(e?.isContentEditable||e?.closest?.('[contenteditable]')||e?.matches?.('input,textarea,select,[contenteditable]')||e?.querySelector?.('input,textarea,select,[contenteditable]'));
 const viewport={width:innerWidth,height:innerHeight,scroll_x:scrollX,scroll_y:scrollY,
  page_height:document.scrollingElement?.scrollHeight||0};
 const selected=a.element_id!==undefined;
 const root=selected?globalThis.__aieyraValidate(Number(a.element_id),a.revision):document;
 const result={viewport,headings:[],landmarks:[],tables:[],messages:[],frames:[],graphics:[],forms:[],truncated:false};
 if(selected){
  const r=box(root);
  result.target={tag:root.localName,name:label(root),box:r,focused:root.matches(':focus'),
   in_view:r.x<innerWidth&&r.y<innerHeight&&r.x+r.width>0&&r.y+r.height>0,center_hit:globalThis.__aieyraHit(root,r.x+r.width/2,r.y+r.height/2),scroll_top:root.scrollTop,
   scroll_height:root.scrollHeight,scroll_width:root.scrollWidth};
  if(!editableOrForm(root))
   result.target.text=clean(root.innerText);
 }
 const roots=[root];let budget=2400;
 for(let i=0;i<roots.length;i++){
  const walk=document.createTreeWalker(roots[i],NodeFilter.SHOW_ELEMENT);
  for(let el=walk.nextNode();el;el=walk.nextNode()){
   if(--budget<0){result.truncated=true;return result;}
   if(el.shadowRoot&&show(el)){if(roots.length<256)roots.push(el.shadowRoot);else result.truncated=true;}
   if(!el.matches('h1,h2,h3,h4,main,nav,aside,section[aria-label],article,form,table,iframe,canvas,svg[aria-label],img[alt],[role]'))continue;
   const tag=el.getAttribute('role')||el.localName;
   const key=/^(h[1-4]|heading)$/.test(tag)?'headings':
    /^(grid|table)$/.test(tag)?'tables':/^(status|alert|dialog)$/.test(tag)?'messages':
    /^(main|nav|navigation|article|aside|section|region)$/.test(tag)?'landmarks':tag==='iframe'?'frames':
    /^(canvas|img|svg)$/.test(tag)?'graphics':tag==='form'?'forms':'';
   if(!key||!show(el))continue;
   const list=result[key];if(list.length>=12){result.truncated=true;continue;}
   const item={role:tag,name:label(el)||clean(el.alt),box:box(el)};
   if((key==='headings'||key==='messages')&&!editableOrForm(el))item.name||=clean(el.innerText);
   if(key==='tables'){
    item.columns=[...el.querySelectorAll('thead th,[role=columnheader]')].slice(0,12).map(c=>clean(c.innerText));
    item.reported=Number(el.getAttribute('aria-rowcount'))||null;
    item.rendered=el.querySelectorAll('tbody>tr,[role=row]').length;
    item.indexed=!!el.querySelector('[aria-rowindex]');
   }
   if(key==='forms')item.controls=el.querySelectorAll('input,button,textarea,select').length;
   list.push(item);
  }
 }
 return result;
}
module.exports={createTimeline,describe};
