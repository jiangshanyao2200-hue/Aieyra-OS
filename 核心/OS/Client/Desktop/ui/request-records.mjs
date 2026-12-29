// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: SIZE; n; ROLE_NAMES; OUTCOME_LABELS; roleName; rate; money; stamp; requestRow; localSummaryHead; setupRequestRecords
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/request-records.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {reportSystemError} from './feedback.mjs';
import {setControlIcon} from './interaction.mjs';
import {bindPageNumbers} from '../../../../../中枢/UI/pagination.mjs';
import {cacheReporting,formatTokens} from './status.mjs';
// 设置 · 请求记录：默认只看 Aieyra OS 自己的请求（本机账本），可按模型、来源筛选；账号站日志单列，含其他设备和 Key，不混进统计。
const SIZE=50;
const n=v=>v==null?'—':Number(v).toLocaleString('zh-CN');
const ROLE_NAMES={matrix:'Eyra',subconscious:'潜意识',vision:'视觉',execution:'执行',project:'项目',image:'图片'};
const OUTCOME_LABELS={succeeded:'成功',retried:'重传',failed:'失败',cancelled:'已取消',stream_error:'断流'};
const USAGE_STATUS_LABELS={reported:'实报',estimated:'估算',unknown:'未知'};
const roleName=role=>ROLE_NAMES[role]||role||'—';
const rate=v=>v==null?'未报告':v+'%';
const coverage=s=>cacheReporting({cacheReported:s.cacheReported,samples:s.cacheSamples});
const money=v=>v==null?'—':'$'+(v<0.01&&v>0?Number(v).toFixed(4):Number(v).toFixed(v>=100?0:2));
function stamp(at){const d=new Date(at);if(Number.isNaN(+d))return '—';const p=x=>String(x).padStart(2,'0');return `${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;}
export function requestRow(r,source){
 const outcome=typeof r.outcome==='string'&&r.outcome?r.outcome:'unknown';
 const outcomeLabel=OUTCOME_LABELS[outcome]||'';
 const partialOutput=r.partial_output===true;
 const httpStatus=Number.isInteger(r.http_status)&&r.http_status>=100&&r.http_status<=599?r.http_status:null;
 const usageStatus=typeof r.usage_status==='string'&&r.usage_status
  ?r.usage_status
  :(r.reported===true?'reported':r.estimated===true?'estimated':(r.incompleteUsage===true||(r.input==null&&r.output==null))?'unknown':'reported');
 const unknownUsage=usageStatus==='unknown'||(!r.reported&&!r.estimated&&!r.serviceRequests&&(r.input==null||r.output==null||(Number(r.input)===0&&Number(r.output)===0&&['failed','cancelled','stream_error','retried'].includes(outcome))));
 const effectiveUsageStatus=unknownUsage?'unknown':usageStatus;
 const ttftMs=Number.isFinite(r.timing?.first_event_ms)?r.timing.first_event_ms:(Number.isFinite(r.timing?.first_byte_ms)?r.timing.first_byte_ms:null);
 const cacheRate=!unknownUsage&&r.cached!=null&&r.input>0?Math.min(100,Math.round(r.cached/r.input*100)):null;
 const notes=[];
 if(outcomeLabel&&outcome!=='succeeded')notes.push(httpStatus?`${outcomeLabel} · HTTP ${httpStatus}`:outcomeLabel);
 if(partialOutput)notes.push('部分输出');
 if(unknownUsage)notes.push('用量未知');
 else if(r.estimated===true)notes.push('服务商未报告用量，按本机估算');
 if(ttftMs!=null)notes.push(`首字 ${Math.round(ttftMs)}ms`);
 const statusLabel=[USAGE_STATUS_LABELS[effectiveUsageStatus]||'未知',outcomeLabel||(outcome==='unknown'?'':'成功'),partialOutput?'部分输出':''].filter(Boolean).join(' · ');
 return {
  time:stamp(r.at),
  model:r.model||'—',
  role:roleName(r.role),
  input:unknownUsage?'未报告':formatTokens(r.input),
  output:unknownUsage?'未报告':formatTokens(r.output),
  cache:unknownUsage||r.cached==null?'未报告':formatTokens(r.cached)+(cacheRate==null?'':' · '+cacheRate+'%'),
  extra:source==='official'?money(r.cost):r.host||'—',
  duration:r.duration_ms?(r.duration_ms/1000).toFixed(1)+'s':'—',
  estimated:r.estimated===true&&!unknownUsage,
  usageStatus:effectiveUsageStatus,
  outcome,
  outcomeLabel,
  partialOutput,
  statusLabel,
  httpStatus,
  ttftMs,
  title:notes.join(' · '),
 };
}
export function localSummaryHead(s={},query={}){
 const knownTokens=!s.requests||(s.reported||0)>0||(s.estimated||0)>0;
 const usageParts=[];
 if(s.reported>0)usageParts.push('实报 '+n(s.reported));
 if(s.estimated>0)usageParts.push('估算 '+n(s.estimated));
 if(s.unknown>0)usageParts.push('未知 '+n(s.unknown));
 const usageDetail=(s.estimated>0||s.unknown>0)&&usageParts.length?usageParts.join(' · '):null;
 const outcomes=s.outcomes||{};
 const faultParts=[];
 if(outcomes.failed>0)faultParts.push('失败 '+n(outcomes.failed));
 if(outcomes.stream_error>0)faultParts.push('断流 '+n(outcomes.stream_error));
 if(outcomes.cancelled>0)faultParts.push('取消 '+n(outcomes.cancelled));
 if(outcomes.retried>0)faultParts.push('重传 '+n(outcomes.retried));
 if(s.partialOutputs>0)faultParts.push('部分输出 '+n(s.partialOutputs));
 if(s.recovery?.recovered===true&&s.stale!==true)faultParts.push('失败后已恢复');
 if(s.stale===true)faultParts.push('采样已过期');
 const reqDetail=faultParts.length?faultParts.join(' · '):null;
 return [
  [query.model||query.role?'筛选后请求':query.days?'近 '+query.days+' 天请求':'OS 总请求',n(s.requests),reqDetail],
  ['输入',knownTokens?formatTokens(s.input):'未报告',usageDetail],
  ['输出',knownTokens?formatTokens(s.output):'未报告'],
  ['缓存命中',rate(s.cacheRate),s.cacheRate==null?null:coverage(s)],
 ];
}
// AI-NODE: api.records | 本机 API 请求记录 | #request-rows | eyra.records
// AI-CHAIN: api.records -> desktop.ipc | account(requests_local) 只读本机请求账本 | eyra | eyra.records
export function setupRequestRecords(api,{doc=document,check}){
 const $=id=>doc.getElementById(id);let source='local',page=1,total=0,loading=0,pending=false,model='',role='',days=3,shownKey='';
 const tabs=[...($('request-sources').querySelectorAll?.('button')||[])];
 const ranges=[...($('request-range')?.querySelectorAll?.('button')||[])];
 const numbers=$('request-pages');
 const pager=numbers&&bindPageNumbers(numbers,value=>{if(value!==page){page=value;void load();}});
 function summary(items){$('request-summary').replaceChildren(...items.map(([k,v,detail])=>{const d=doc.createElement('div'),dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textContent=k;dd.textContent=v;if(v==='未报告')dd.className='metric-unreported';if(detail){const small=doc.createElement('small');small.className='usage-sub';small.textContent=detail;dd.append(small);}d.append(dt,dd);return d;}));}
 // 分组卡：每个模型、每个来源一张，点一下筛选，再点取消。
 function breakdown(result){
  const box=$('request-breakdown');box.hidden=source!=='local'||!(result?.models?.length);if(box.hidden){box.replaceChildren();return;}
  const card=(item,label,active,pick)=>{const b=doc.createElement('button');b.type='button';b.className='request-chip';b.setAttribute('aria-pressed',String(active));const name=doc.createElement('strong'),meta=doc.createElement('small');name.textContent=label;name.title=label;meta.textContent=`${n(item.requests)} 次 · 命中 ${rate(item.cacheRate)}`;b.append(name,meta);b.onclick=pick;return b;};
  box.replaceChildren(...result.models.map(m=>card(m,m.name||'未知模型',model===m.name,()=>{model=model===m.name?'':m.name;page=1;void load();})),...(result.roles.length>1?result.roles.map(r=>card(r,roleName(r.name),role===r.name,()=>{role=role===r.name?'':r.name;page=1;void load();})):[]));
 }
 function rows(list){
  $('request-rows').replaceChildren(...list.map(r=>{const v=requestRow(r,source),tr=doc.createElement('tr');if(v.title)tr.title=v.title;tr.dataset.usageStatus=v.usageStatus;tr.dataset.outcome=v.outcome;
   for(const [k,cls] of [['time','time'],['model','model'],...(source==='local'?[['role','role']]:[]),['input','num'],['output','num'],['cache','num'],['extra',source==='official'?'num':'host'],['duration','num']]){const td=doc.createElement('td');td.className=cls;td.textContent=v[k];if(k==='model')td.title=v.model;tr.append(td);}return tr;}));
 }
 async function load(){
  // AI-SPEC: ledger.atomic-paint | 保留已呈现记录至当前来源与筛选响应返回；旧响应不得覆盖新查询 | 知识库/共识/模块/M06-模型连接服务商与API账本.md
  const ticket=++loading,query={source,page,model,role,days},key=[source,model,role,days].join('|');pending=true;
  const changed=key!==shownKey;
  const host=$('request-rows')?.closest?.('.request-panel,section')||$('request-rows')?.parentElement;
  if(host)host.dataset.loading='true';
  let slowTimer=setTimeout(()=>{if(ticket===loading&&pending)$('request-status').textContent='正在读取…';},180);
  paint();
  try{
   let result,head=[];const end=Math.ceil(Date.now()/1000),period={start:query.days?end-query.days*86400:0,end:query.days?end:0};
   if(query.source==='official'){
    const state=await api.account({action:'status'});
    if(ticket!==loading)return;
    if(!state?.signedIn){if(ticket!==loading)return;shownKey=key;total=0;summary([]);breakdown(null);rows([]);$('request-empty').hidden=false;$('request-empty').textContent='登录 Aieyra 账号后可查看账号全部记录。';$('request-status').textContent='';paint();return;}
    result=check(await api.account({action:'requests_official',page:query.page,page_size:SIZE,...period}));const u=state.user||{};
    head=[['余额',money(u.quota==null?null:u.quota/500000)],['已用',money(u.usedQuota==null?null:u.usedQuota/500000)],['请求次数',n(u.requestCount)]];
   }else{
    result=check(await api.account({action:'requests_local',page:query.page,page_size:SIZE,model:query.model,role:query.role,...period}));const s=(query.model||query.role?result.filtered:result.summary)||{};
    head=localSummaryHead(s,query);
   }
   if(ticket!==loading)return;
   shownKey=key;
   total=result.total||0;summary(head);breakdown(result);rows(result.rows||[]);
   $('request-empty').hidden=(result.rows||[]).length>0;$('request-empty').textContent=source==='official'?'这段时间没有账号记录。':`${doc.body?.dataset.product||'Aieyra OS'} 还没有发出请求。`;
   $('request-status').textContent=total?`第 ${page} 页 · 共 ${n(total)} 条`:'';
  }catch(error){if(ticket===loading){if(changed){shownKey='';total=0;summary([]);breakdown(null);rows([]);}$('request-empty').hidden=true;reportSystemError(error,$('request-status'));}}
  finally{clearTimeout(slowTimer);if(ticket===loading){pending=false;if(host)delete host.dataset.loading;paint();}}
 }
 function paint(){
  for(const b of tabs)b.setAttribute('aria-selected',String(b.dataset.source===source));
  for(const b of ranges)b.setAttribute('aria-selected',String(Number(b.dataset.days)===days));
  $('request-cache-head').textContent=source==='official'?'计费缓存':'缓存';$('request-extra-head').textContent=source==='official'?'费用':'线路';$('request-role-head').hidden=source!=='local';
  // AI-CHAIN: api.records -> lib.pagination | 请求记录共用页码 | pages | pages.requests
  if(numbers)numbers.dataset.pending=String(pending&&!total);
  pager?.paint({page,count:Math.max(page,Math.ceil(total/SIZE)),busy:pending});
  $('request-prev').disabled=pending||page<=1;$('request-next').disabled=pending||page*SIZE>=total;
 }
 for(const b of tabs)b.onclick=()=>{if(source===b.dataset.source)return;source=b.dataset.source;page=1;model='';role='';void load();};
 for(const b of ranges)b.onclick=()=>{const value=Number(b.dataset.days);if(value===days)return;days=value;page=1;model='';role='';paint();void load();};
 setControlIcon($('request-prev'),'prev','上一页');setControlIcon($('request-next'),'next','下一页');
 $('request-prev').onclick=()=>{if(!pending&&page>1){page--;void load();}};
 $('request-next').onclick=()=>{if(!pending&&page*SIZE<total){page++;void load();}};
 $('request-reload').onclick=()=>void load();
 return {open:load};
}
