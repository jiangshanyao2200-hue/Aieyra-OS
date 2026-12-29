// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: projectLive; count; formatTokens; usageReadouts; formatContext; usageSummary; workspaceStatus; ThoughtSampler
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/status.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import { activeStates, attentionStates } from './model.mjs';

// 核心保留原始流事实；显示时限使用 Unix 毫秒，不混用动画的 performance 时钟。
export function projectLive(live = {}, now = Date.now()) {
  if (live.thought && live.phase !== 'thinking' && live.thought_at > 0 && now - live.thought_at >= 4000)
    return { ...live, thought: '' };
  return live;
}

const count = value => Number.isFinite(value) && value > 0 ? value : 0;
export const formatTokens = value => {
 if(value==null||!Number.isFinite(Number(value)))return '未报告';
 const tokens=count(Number(value));
 if(tokens===0)return '0M';
 const rounded=Number((tokens/1e6).toFixed(2));
 if(rounded===0)return '0.01M';
 return rounded.toFixed(2).replace(/\.?0+$/,'')+'M';
};
const cacheSampleCount = usage => usage.cacheSamples ?? usage.samples - (usage.image?.samples || 0);
export function cacheReporting(usage){
 if(!Number.isInteger(usage.samples)||!Number.isInteger(usage.cacheReported))return '';
 const chat=cacheSampleCount(usage);
 return chat>0?`${usage.cacheReported} / ${chat} 次已报告`:'没有聊天请求';
}
// Image totals are included in input/output. Count requests, not files.
// An unmetered response is not evidence of a zero-token request.
export function imageReadout(image){
 if(!image?.samples)return null;
 const known=image.reported>0||image.estimated>0;
 const count=n=>Number(n||0).toLocaleString('zh-CN');
 const amount=known?'输入 '+count(image.input)+' · 输出 '+count(image.output):'用量未报告';
 const coverage=[image.estimated?'估算 '+image.estimated:'',known&&image.unknown?'未报告 '+image.unknown:''].filter(Boolean);
 return {label:'生图请求',value:count(image.samples)+' 次',sub:[amount,...coverage].join(' · ')};
}
// A small image receipt can be far below one hundredth of a million.
export const receiptTokens=n=>Number.isSafeInteger(n)&&n>=0&&n<10000?n.toLocaleString('zh-CN'):formatTokens(n);
// Compact values share the same unknown/partial rules as the full usage view.
export function usageReadouts(usage,context){
 const known=!usage.samples||usage.reported>0||usage.estimated>0;
 const format=usage.image?.samples||context?.last_input?receiptTokens:formatTokens;
 const tokens=value=>known?format(value):'—';
 const hover=value=>known?format(value):'未报告';
 const cache=usage.cacheRate==null?'—':usage.cacheRate+'%';
 const rows=[
  {label:'本次总用量',value:hover(usage.input+usage.output)},
  {label:'发给模型',value:hover(usage.input)},
  {label:'模型回复',value:hover(usage.output)},
  {label:'输入缓存命中',value:usage.cacheRate==null?'未报告':cache},
  {label:context?.last_input?'上次对话输入占比':'对话容量已用',value:formatContext(context)}
 ];
 if(context?.last_input)rows.push({label:context.estimated?'上次输入估算':'上次对话输入',value:context.tokens.toLocaleString('zh-CN')+' tokens'});
 const media=imageReadout(usage.image);
 if(media)rows.push({label:media.label,value:media.value},{label:'其中生图用量',value:media.sub});
 if(usage.estimated>0||usage.unknown>0){
  const basis=[];
  if(usage.reported>0)basis.push('实报 '+usage.reported);
  if(usage.estimated>0)basis.push('估算 '+usage.estimated);
  if(usage.unknown>0)basis.push('未知 '+usage.unknown);
  if(basis.length)rows.push({label:'用量口径',value:basis.join(' / ')});
 }
 const outcomes=usage.outcomes||{};
 const stateParts=[];
 if(outcomes.failed>0)stateParts.push('失败 '+outcomes.failed);
 if(outcomes.stream_error>0)stateParts.push('断流 '+outcomes.stream_error);
 if(outcomes.retried>0)stateParts.push('重传 '+outcomes.retried);
 if(usage.partialOutputs>0)stateParts.push('部分输出 '+usage.partialOutputs);
 if(usage.recovery?.recovered===true&&usage.stale!==true)stateParts.push('失败后已恢复');
 if(usage.stale===true)stateParts.push('采样已过期');
 if(stateParts.length)rows.push({label:'请求状态',value:stateParts.join(' / ')});
 if(context?.local_projection===true)rows.push({label:'本轮上下文',value:'已精简，原文保留'});
 const tip=row=>row.label+'　'+row.value;
 return {total:tokens(usage.input+usage.output),tip:tip(rows[0]),rows,items:[
  {key:'input',label:'输入',value:tokens(usage.input),tip:tip(rows[1])},
  {key:'output',label:'输出',value:tokens(usage.output),tip:tip(rows[2])},
  {key:'cache',label:'缓存',value:cache,tip:tip(rows[3])},
  {key:'context',label:'上下文',value:formatContext(context),tip:tip(rows[4])},
  ...(media?[{key:'image',label:'生图',value:media.value,tip:media.sub}]:[])
 ]};
}
// CTX follows the user's compression target. Provider capacity and the actual
// safeguarded threshold remain separate facts in the detail text.
export function formatContext(context) {
  const tokens=context?.tokens, window=count(context?.target)||count(context?.model_window)||count(context?.window);
  return window>0&&Number.isFinite(tokens)&&tokens>=0?(tokens/window*100).toFixed(2)+'%':'—';
}

// 只显示核心收据；缺失测量不能冒充零消耗或完整命中率。
export function usageSummary(roles = []) {
  const samples = roles.map((role) => role.usage).filter((usage) => usage?.samples > 0);
  const input = samples.reduce((sum, usage) => sum + (usage.input_tokens || 0), 0);
  const output = samples.reduce((sum, usage) => sum + (usage.output_tokens || 0), 0);
  const complete = samples.length > 0 && samples.every((usage) => usage.complete === true);
  const reported = samples.reduce((sum, usage) => sum + (usage.reported || 0), 0);
  const cacheKnown = samples.length > 0 &&
    samples.every((usage) => usage.cached_known === true);
  const cached = samples.reduce((sum, usage) => sum + (usage.cached_tokens || 0), 0);
  const cacheInput=samples.reduce((sum,u)=>sum+(u.cache_input_tokens??(u.cached_known?u.input_tokens:0)??0),0);
  const cacheReported=samples.reduce((sum,u)=>sum+(u.cache_reported??(u.cached_known?u.reported:0)??0),0);
  const compression = roles.map((role) => role.compression).filter((value) =>
    Number.isFinite(value?.before_tokens) && value.before_tokens > 0 &&
    Number.isFinite(value?.after_tokens) && value.after_tokens >= 0 &&
    value.after_tokens < value.before_tokens);
  const before = compression.reduce((sum, value) => sum + value.before_tokens, 0);
  const after = compression.reduce((sum, value) => sum + value.after_tokens, 0);
  return {
    ...(samples.some(u=>u.image_samples>0)?{image:{samples:samples.reduce((n,u)=>n+(u.image_samples||0),0),reported:samples.reduce((n,u)=>n+(u.image_reported||0),0),unknown:samples.reduce((n,u)=>n+(u.image_unknown||0),0),input:samples.reduce((n,u)=>n+(u.image_input_tokens||0),0),output:samples.reduce((n,u)=>n+(u.image_output_tokens||0),0)}}:{}),
    input, output, complete, reported, samples: samples.reduce((n,u)=>n+u.samples,0),
    estimated:samples.reduce((n,u)=>n+(u.estimated||0),0),unknown:samples.reduce((n,u)=>n+(u.unknown||0),0),
    reasoning: samples.some(u=>u.reasoning_reported>0) ? samples.reduce((sum,u)=>sum+(u.reasoning_tokens||0),0) : null,
    reasoningComplete: samples.length>0 && samples.every(u=>u.reasoning_known===true),
    cached,cacheInput,cacheReported,cacheComplete:cacheKnown,
    directSearch:samples.reduce((n,u)=>n+count(u.direct_search_requests),0),
    directFetch:samples.reduce((n,u)=>n+count(u.direct_fetch_requests),0),
    safety:samples.some(u=>u.safety_reported)?samples.reduce((n,u)=>n+count(u.safety_tokens),0):null,
    serverTools:samples.some(u=>u.server_tool_reported)?{
     search:samples.reduce((n,u)=>n+count(u.tool_search),0),
     fetch:samples.reduce((n,u)=>n+count(u.tool_fetch),0),
     image:samples.reduce((n,u)=>n+count(u.tool_image_search),0),
     webSearchRequests:samples.reduce((n,u)=>n+count(u.web_search_requests),0),
     webFetchRequests:samples.reduce((n,u)=>n+count(u.web_fetch_requests),0),
    }:null,
    cacheRate: cacheReported>0 && cacheInput>0 ? Math.min(100, Math.round(cached/cacheInput*10000)/100) : null,
    compression: before > 0 ? Math.round((1 - after / before) * 100) : null,
  };
}

export function workspaceStatus(snapshot, disconnected = false) {
  const roles = snapshot?.roles || [];
  const active = roles.some((role) => activeStates.has(role.state));
  const phase = snapshot?.live?.matrix?.phase || (active ? 'working' : 'settled');
  if (disconnected) return { phase: 'error', title: '连接暂时中断' };
  if (roles.some((role) => role.state === 'waiting_user'))
    return { phase: 'waiting_user', title: '等待你的答复' };
  if (roles.some((role) => role.state === 'cancelling'))
    return { phase: 'cancelling', title: '正在停止' };
  if (roles.some((role) => attentionStates.has(role.state)))
    return { phase: 'error', title: roles.find(role=>attentionStates.has(role.state))?.failure?.title||'本次工作未完成' };
  if (!snapshot?.ready || !active) return { phase: 'settled', title: 'Aieyra' };
  return { phase, title: phase === 'retry' ? '连接中断，正在重试' : '收到，我们现在开始工作。' };

}

// 每次只抽取最新真实片段；动画不延迟内容，也不保留思考队列。
export class ThoughtSampler {
  sample(live) {
    if (live?.phase !== 'thinking' || !live.thought) return '';
    const text = live.thought.trim();
    const sentences = text.match(/[^。！？.!?\n]+[。！？.!?]?/g) || [];
    return Array.from((sentences.at(-1) || text).trim()).slice(-90).join('');
  }
}
