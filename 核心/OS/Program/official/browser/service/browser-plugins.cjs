'use strict';
// Declarative, task-local programs only. No filesystem, page scripts or arbitrary entry points.
const {createHash,randomUUID}=require('node:crypto');
const {development}=require('./browser-development.cjs');
const hash=source=>createHash('sha256').update(source).digest('hex');
const fail=reason=>{throw Error('navi_plugin: '+reason);};
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=60&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(s);
const fields=(obj,keys)=>obj&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(obj,k));
function compile(source,origin){
 if(typeof source!=='string'||Buffer.byteLength(source)>8192)fail('invalid_source');
 let code;
 try{code=JSON.parse(source);}catch{fail('invalid_json');}
 if(!fields(code,['schema','id','version','origin','table','columns','maxRows','tools'])||
    code.schema!=='aieyra.browser.plugin/1'||typeof code.id!=='string'||!/^navi\.[a-z][a-z0-9-]{0,47}$/.test(code.id)||
    typeof code.version!=='string'||!/^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/.test(code.version))fail('invalid_manifest');
 if(!origin||code.origin!==origin||!/^https?:\/\//.test(origin))fail('wrong_site');
 if(!label(code.table)||!Array.isArray(code.columns)||!code.columns.length||code.columns.length>8||
    !code.columns.every(label)||new Set(code.columns).size!==code.columns.length||
    !Number.isInteger(code.maxRows)||code.maxRows<1||code.maxRows>500)fail('invalid_read_scope');
 if(!Array.isArray(code.tools)||!code.tools.length||code.tools.length>6)fail('invalid_tools');
 // Each independent reduction is declared by its author and bounded by the same column grant.
 for(const tool of code.tools){
  const filtered=tool&&Object.hasOwn(tool,'where');
  if(!fields(tool,filtered?['op','column','groupBy','where']:['op','column','groupBy'])||!['sum_minor','count'].includes(tool.op)||
    (tool.op==='count'?tool.column!==null:!code.columns.includes(tool.column))||
    (tool.groupBy!==null&&!code.columns.includes(tool.groupBy)))fail('unknown_operation_or_column');
  // Literal equality only, evaluated locally after reading the granted columns.
  // No predicates, selectors or user-supplied code reach the page.
  if(filtered&&(!fields(tool.where,['column','equals'])||!code.columns.includes(tool.where.column)||
     !label(tool.where.equals)))fail('invalid_filter');
 }
 return {code,source,digest:hash(source)};
}
function summarize(code,rows){
 return code.tools.map(({op,column,groupBy,where})=>{
  const groups=new Map();
  let matched=0;
  const filter=where?code.columns.indexOf(where.column):-1;
  for(const row of rows){
   if(where&&row[filter]!==where.equals)continue;
   matched++;
   const key=groupBy===null?null:row[code.columns.indexOf(groupBy)];
   let value=1n;
   if(op==='sum_minor'){
    const text=row[code.columns.indexOf(column)];
    if(!/^-?\d{1,16}$/.test(text))fail('expected_integer_minor_units');
    value=BigInt(text);
   }
   groups.set(key,(groups.get(key)||0n)+value);
  }
  return {op,column,groupBy,...(where?{where,matched_rows:matched}:{}),
   results:Array.from(groups,([group,total])=>({group,total:String(total)}))};
 });
}
function selfTest(code){
 const rows=Array.from({length:100},(_,i)=>code.columns.map(()=>String(i+1)));
 let filtered=0;
 for(const spec of code.tools){
  const [tool]=summarize({...code,tools:[spec]},rows);
  const total=tool.results.reduce((sum,g)=>sum+BigInt(g.total),0n);
  if(!spec.where){
   if(total!==(tool.op==='count'?100n:5050n))fail('fixture_failed');
  }else{
   const expected=rows.filter(row=>row[code.columns.indexOf(spec.where.column)]===spec.where.equals);
   const n=expected.reduce((s,row)=>s+(spec.op==='count'?1n:BigInt(row[code.columns.indexOf(spec.column)])),0n);
   if(tool.matched_rows!==expected.length||total!==n)fail('fixture_failed');
   filtered++;
  }
 }
 return {synthetic_rows:rows.length,tools_checked:code.tools.length,filters_checked:filtered};
}
function ranges(total,seen){
 const missing=[];
 for(let i=1;i<=total;i++)if(!seen.has(i)){
  const start=i;while(i<total&&!seen.has(i+1))i++;
  missing.push([start,i]);
 }
 return missing;
}
// The adapter is the only holder of the actual page. Recheck on *both*
// sides of every await, including the last restore, with no automatic retries.
async function collect(code,adapter,assertCurrent,now=Date.now){
 const end=now()+15000,rows=new Map();
 let total=null,original,previous='',reason='step_limit',unknown=0,steps=0,scrolled=false,restored=false;
 const check=()=>{assertCurrent();if(now()>=end)fail('timeout');};
 const visit=async (op,args={})=>{
  check();if(op==='next')scrolled=true;
  const result=await adapter({op,...args});check();
  if(!result||result.error)fail(result?.error||'page_unavailable');
  return result;
 };
 let primaryErr=null;
 try{
  for(;steps<30;){
   steps++;
   const page=await visit('read',{start:steps===1});
   if(!Array.isArray(page.rows)||page.rows.length>500)fail('row_limit');
   if(original===undefined)original=page.original;
   if(steps===1)total=page.total;
   if(page.total!==total||total!==null&&(!Number.isInteger(total)||total<0||total>100000))fail('invalid_or_changed_total');
   // A grid may open in the middle, including its last viewport. Rewind
   // before accumulating. Keep the user's original offset for restoration.
   if(steps===1&&original>0&&page.rows[0]?.id>1){
    const first=await visit('next',{previous:page.range,first:true});
    if(first.changed)continue;
   }
   const before=rows.size;
   let lastId=0;
   for(const {id,cells} of page.rows){
    if(!Number.isInteger(id)||id<1){unknown++;continue;}
    if(id<=lastId)fail('ambiguous_row_index');
    lastId=id;
    if(total!==null&&id>total)fail('row_outside_range');
    if(!Array.isArray(cells)||cells.length!==code.columns.length||cells.some(c=>typeof c!=='string'||c.length>240))fail('invalid_row');
    if(rows.has(id)&&JSON.stringify(rows.get(id))!==JSON.stringify(cells))fail('row_identity_changed');
    if(!rows.has(id)&&rows.size<code.maxRows)rows.set(id,cells);
   }
   if(unknown){reason='no_stable_row_id';break;}
   if(total!==null&&rows.size===total){reason='complete';break;}
   if(rows.size>=code.maxRows){reason=total===null?'unknown_total':'row_limit';break;}
   if(page.bottom){reason=total===null?'unknown_total':'missing_rows';break;}
   if(rows.size===before||!page.range||page.range===previous){reason='no_progress';break;}
   if(steps>=30)break;
   previous=page.range;
   const advanced=await visit('next',{previous});
   if(!advanced.changed){reason='no_progress';break;}
  }
 }catch(err){
  primaryErr=err;
  throw err;
 }finally{
  // Never write scroll state into a replacement document or after takeover,
  // and never mask a primary collection failure with a secondary restore error.
  if(Number.isFinite(original)){
   if(primaryErr){
    if(now()<end){
     try{assertCurrent();await adapter({op:'restore',original});}catch{}
    }
   }else{
    assertCurrent();
    if(now()<end){
     const receipt=await adapter({op:'restore',original});
     assertCurrent();
     if(!receipt||receipt.error)fail(receipt?.error||'page_unavailable');
     if(receipt.restored!==true)fail('restore_unconfirmed');
     if(now()>=end)fail('timeout');
     restored=true;
    }else if(scrolled)fail('restore_timeout');
   }
  }
 }
 assertCurrent();
 const missing=ranges(total??0,rows);
 const complete=reason==='complete';
 // A partial read must not look like a usable grand total to its caller.
 // Keep the per-tool result slots but expose no aggregate until verified.
 const result={rows_read:rows.size,total_reported:total,coverage:reason==='complete'?'complete':'partial',reason,
  missing_ranges:total===null?null:missing,unidentified_rows:unknown,steps,restored,
  tools:summarize(code,complete?[...rows.values()]:[])};
 if(Buffer.byteLength(JSON.stringify(result))>65536)fail('output_limit');
 return result;
}
const identity=v=>v&&({id:v.code.id,version:v.code.version,digest:v.digest,origin:v.code.origin,table:v.code.table,columns:v.code.columns,maxRows:v.code.maxRows});
function createPluginWorkspace({task,origin,documentId,now=Date.now}){
 const expires=now()+15*60*1000;
 let active=null,draft=null,previous=null,approved='',revoked=false,last=null,running=false,work=null;
 const versions=new Map();
 let notify;
 function matches(t,o,d){return t===task&&o===origin&&d===documentId&&now()<expires;}
 function revoke(){revoked=true;work?.release();work=draft=active=previous=last=null;approved='';versions.clear();notify?.();}
 function authorizeSource(id){
  if(revoked||!work||now()>=expires)fail('stale_approval');
  work.approve(id);notify?.();
 }
 // A digest identifies content, not this particular draft or its document.
 // Only the native menu receives the per-draft request; never expose it to execute().
 function approvalRequest(){return draft?.request??null;}
 function approve(digest,request){
  if(revoked||!draft||!draft.test||draft.digest!==digest||draft.request!==request||now()>=expires)fail('stale_approval');
  approved=digest;notify?.();
 }
 function status(){return {development:work?.status(),active:identity(active),draft:identity(draft),previous:identity(previous),verified:!!draft?.test,
  approved:!!approved&&approved===draft?.digest,revoked,expires,reading:running,last};}
 async function execute(op,value,adapter,assertCurrent){
  function check(){assertCurrent();if(revoked||now()>=expires)fail('revoked_or_expired');}
  check();
  if(running||notify)fail('busy');
  if(op==='plugin_wait'||op==='source_wait'){
   // Only the native menu can satisfy this wait. A timeout never grants access.
   const source=op==='source_wait';
   if(!value||(source?work?.status().digest!==value:!draft?.test||draft.digest!==value))fail('stale_candidate');
   const allowed=()=>source?work.status().allowed:approved===value;
   if(!allowed())await new Promise((resolve,reject)=>{
    const finish=err=>{
     clearTimeout(timer);clearInterval(guard);notify=null;
     if(err)reject(err);else resolve();
    };
    const timer=setTimeout(()=>finish(),20000);
    const guard=setInterval(()=>{try{check();}catch(e){finish(e);}},250);
    notify=()=>finish();
   });
   check();
   return {approved:allowed(),wait_timed_out:!allowed(),digest:value};
  }
  if(op.startsWith('source_')){
   if(op==='source_read')work??=development();
   if(!work)fail('read_source_first');
   if(op==='source_release'){work.release();work=null;return {released:true};}
   const result=work.apply(op,value);
   // The UI request id travels only on the trusted shell channel.
   delete result.id;
   return result;
  }
  if(op==='plugin_status')return {...status(),capabilities:{schema:'aieyra.browser.plugin/1',
   operations:['sum_minor','count'],optional_filter:{where:{column:'declared column',equals:'exact literal'}},
   max_columns:8,max_rows:500,max_tools:6,partial_totals:false}};
  if(op==='plugin_disable'){revoke();return status();}
  if(op==='plugin_create'){
   const v=compile(value,origin),key=v.code.id+'@'+v.code.version;
   if(active&&active.code.id!==v.code.id)fail('different_plugin');
   if(versions.has(key)&&versions.get(key)!==v.digest)fail('version_conflict');
   if(!versions.has(key)&&versions.size>=16)fail('version_limit');
   versions.set(key,v.digest);approved='';draft={...v,request:randomUUID()};
   return {...status(),diff:{before:active?.source??null,after:v.source}};
  }
  if(op==='plugin_rollback'){
   if(!active||active.digest!==value)fail('stale_active');
   active=previous;previous=draft=last=null;approved='';return status();
  }
  if(op==='plugin_discard'){
   if(!draft||draft.digest!==value)fail('stale_candidate');
   draft=null;approved='';return status();
  }
  if(op==='plugin_read'){
   const v=[draft,active,previous].find(v=>v&&v.digest===value);
   if(!v)fail('unknown_digest');return {...identity(v),source:v.source};
  }
  const trial=op==='plugin_trial',v=op==='plugin_run'?active:draft;
  if(!v||v.digest!==value||hash(v.source)!==value)fail('stale_candidate');
  if(op==='plugin_test'){v.test=selfTest(v.code);return {...status(),test:v.test};}
  if(!v.test||(!trial&&op!=='plugin_run')||trial&&approved!==v.digest)fail('approval_required');
  running=true;
  try{
   const result=await collect(v.code,step=>adapter(v.code,step),check,now);
   check();
   if(trial&&result.coverage==='complete'&&result.restored){
    // Re-testing the active digest must not overwrite the last distinct rollback target.
    if(active?.digest!==v.digest)previous=active;
    active=v;draft=null;approved='';
   }
   last={version:v.code.version,digest:v.digest,coverage:result.coverage,reason:result.reason,
    rows_read:result.rows_read,total_reported:result.total_reported,restored:result.restored};
   return {plugin:identity(v),trial,activated:active===v,...result};
  }finally{running=false;}
 }
 function exportActive(digest){
  if(!active||active.digest!==digest||!active.test||running||revoked||now()>=expires)fail('stale_active');
  return active.source;
 }
 return {matches,approve,approvalRequest,authorizeSource,status,revoke,execute,exportActive};
}
module.exports={compile,collect,createPluginWorkspace};
