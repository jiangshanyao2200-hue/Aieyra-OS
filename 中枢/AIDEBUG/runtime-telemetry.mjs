// The gateway publishes only typed counters, booleans and fixed protocol
// names. Never forward payloads, URLs, header values, prompts or tool args.
export const telemetrySchema='aieyra.hub.runtime-telemetry/1';
export const telemetryFile='hub-runtime-telemetry.json';
const protocols=new Map([['responses','GPT Responses'],['google_generate','Gemini'],['chat_completions','Chat Completions'],['anthropic_messages','Anthropic']]);
const flags=['headersClean','schemaClean','toolPairingValid','toolsSortedDeterministically','systemPrefixStable','toolSchemaStable','historyPrefixStable'];
const fields=['originator','user-agent','x-codex-*','client_metadata','additionalProperties','system','tools','history','tool_output','store'];
const integer=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const cleanRow=row=>{
 if(!protocols.has(row?.protocol)||!integer(row.seq)||!integer(row.at))return null;
 const checks=Object.fromEntries(flags.map(key=>[key,typeof row.checks?.[key]==='boolean'?row.checks[key]:null]));
 const violations=fields.filter(key=>Array.isArray(row.fields)&&row.fields.includes(key));
 const firstDivergenceIndex=Number.isSafeInteger(row.firstDivergenceIndex)&&row.firstDivergenceIndex>=0?row.firstDivergenceIndex:null;
 const status=integer(row.status);
 // Failed transfers have no usage receipt, even if the simulator has an estimate.
 const input=row.completed===true&&status<400?integer(row.input):0,cached=Math.min(input,integer(row.cached));
 const failed=row.failed===true||status>=400||violations.length>0||firstDivergenceIndex!==null||Object.values(checks).includes(false);
 return {seq:row.seq,protocol:row.protocol,at:row.at,input,cached,status,streamError:row.streamError===true,estimated:row.estimated===true,checks,fields:violations,failed,firstDivergenceIndex,
  passed:!failed&&row.completed===true&&Object.values(checks).every(v=>v===true),completed:row.completed===true,
  compared:row.compared===true,estimatedCachedTokens:integer(row.estimatedCachedTokens),tools:integer(row.tools)};
};
export function projectTurn(turn){
 const {audit,parsed,reply}=turn,checks=audit.checks,cache=audit.cache;
 const bad=new Set();
 for(const item of audit.issues||[]){
  if(item.header)bad.add(item.header.startsWith('x-codex-')?'x-codex-*':item.header);
  if(item.code==='responses_store_enabled')bad.add('store');
  if(item.code==='client_metadata_present')bad.add('client_metadata');
  if(item.code==='google_additional_properties_leak')bad.add('additionalProperties');
 }
 if(checks.toolPairingValid===false)bad.add('tool_output');
 if(checks.systemPrefixStable===false)bad.add('system');
 if(checks.toolSchemaStable===false||checks.toolsSortedDeterministically===false)bad.add('tools');
 if(cache?.firstDivergenceIndex!=null)bad.add('history');
 return cleanRow({seq:turn.seq,protocol:parsed.protocol,at:Date.now(),checks,fields:[...bad],
  streamError:parsed.protocol==='google_generate'&&parsed.stream===true&&reply?.fault?.sse===true,
  estimated:reply?.usageEstimated===true,
  status:Number(reply?.fault?.status??reply?.upstreamStatus??0),failed:!audit.passed||['failed','fault_injected','proxy_failed','proxied_error','client_disconnected'].includes(turn.state),
  completed:['completed','proxied'].includes(turn.state),input:reply?.usage?.prompt_tokens,cached:reply?.usage?.cached_tokens,
  compared:!!cache?.comparedToTurnId,firstDivergenceIndex:cache?.firstDivergenceIndex,
  estimatedCachedTokens:cache?.estimatedCachedTokens,tools:reply?.tool_calls?.length});
}
export function readTelemetry(value){
 if(value?.schema!==telemetrySchema||!Array.isArray(value.turns))return null;
 const turns=value.turns.slice(-64).map(cleanRow).filter(Boolean),latest=turns.at(-1);
 if(!latest)return null;
 const byProtocol={};
 for(const t of turns){
  const group=byProtocol[t.protocol]??={turns:0,passed:0,failed:0,compared:0,stable:0};
  group.turns++;group.passed+=Number(t.passed);group.failed+=Number(t.failed);
  if(t.compared){
   group.compared++;
   if(['systemPrefixStable','toolSchemaStable','historyPrefixStable'].every(k=>t.checks[k]===true))group.stable++;
  }
 }
 const cachePercent=latest.input?Math.round(10000*latest.cached/latest.input)/100:null;
 const retries=turns.filter(t=>[400,503].includes(t.status)).map(({seq,status,protocol})=>({seq,status,protocol}));
 const group=byProtocol[latest.protocol],state=latest.failed?'fail':latest.passed?'pass':'unknown';
 const summary=[protocols.get(latest.protocol),group.passed+'/'+group.turns+' 通过',
  ...(group.compared?['前缀 '+group.stable+'/'+group.compared+' 稳定']:[]),
  ...(cachePercent!==null?[(latest.estimated?'估算缓存 ':'缓存 ')+cachePercent+'%']:[]),
  ...(latest.status>=400?[(latest.streamError?'流内错误 ':'HTTP ')+latest.status]:
      retries.length?['近期 '+[...new Set(retries.map(r=>r.status))].join('/')+' 共 '+retries.length+' 次']:[]),...latest.fields,
  ...(latest.firstDivergenceIndex!==null?['分叉 #'+latest.firstDivergenceIndex]:[])].join(' · ');
 return {schema:telemetrySchema,revision:latest.at+'-'+latest.seq,state,summary,latest,byProtocol,cachePercent,retries,
  nodeIds:['hub.agent-bridge','core.provider','core.codec','api.providers','api.records','topbar.usage',...(latest.tools||latest.checks.toolPairingValid===false?['eyra.chat-column']:[])]};
}
