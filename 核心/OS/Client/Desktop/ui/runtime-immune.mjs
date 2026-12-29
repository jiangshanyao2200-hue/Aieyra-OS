// <AI-CHAIN v1>
// Map: ../../../../../中枢/AIDEBUG/知识库/INDEX.md
// Owner: 中枢/运行区 · 免疫感知
// Chains: runtime.immune -> topbar.notices
// Rules: 运行区自主状态感知与七色严重度分类，严禁暴露凭据或生硬堆栈给用户。
// </AI-CHAIN>

import {createHealthMonitor,healthSampleAge,viewNode} from './health-model.mjs';
import {observeUIOutcomes} from './ui-outcomes.mjs';

// AI-NODE: runtime.immune | 运行区免疫感知与分级 | window/performance/errors | topbar.notices, center.module-evidence
// AI-CHAIN: runtime.immune -> topbar.notices | 七色严重度与人话摘要上报 | topbar | topbar.notices

export const IMMUNE_SEVERITY=Object.freeze([
 {level:1,code:'info',label:'运行提示',color:'#78c6ff',glow:'rgba(120,198,255,.55)',bg:'rgba(120,198,255,.12)'},
 {level:2,code:'notice',label:'轻度留意',color:'#5eead4',glow:'rgba(94,234,212,.55)',bg:'rgba(94,234,212,.12)'},
 {level:3,code:'advisory',label:'性能关注',color:'#f5dc78',glow:'rgba(245,220,120,.58)',bg:'rgba(245,220,120,.14)'},
 {level:4,code:'warning',label:'功能受限',color:'#ffa95c',glow:'rgba(255,169,92,.62)',bg:'rgba(255,169,92,.14)'},
 {level:5,code:'error',label:'局部故障',color:'#ff766b',glow:'rgba(255,118,107,.68)',bg:'rgba(255,118,107,.16)'},
 {level:6,code:'critical',label:'核心异常',color:'#f44e7a',glow:'rgba(244,78,122,.72)',bg:'rgba(244,78,122,.18)'},
 {level:7,code:'fatal',label:'崩溃或溢出',color:'#c86bff',glow:'rgba(200,107,255,.78)',bg:'rgba(200,107,255,.20)'},
]);

export const SEVERITY_BY_CODE=Object.freeze(Object.fromEntries(IMMUNE_SEVERITY.map(s=>[s.code,s])));

const REDACT_PATTERNS=[
 [/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,'[私钥已隐藏]'],
 [/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi,'$1[凭据已隐藏]@'],
 [/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)("(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*')/gi,'$1[已隐藏]'],
 [/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)(\[(?:\\.|[^\]\r\n])*\])/gi,'$1[已隐藏]'],
 [/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)(\{(?:\\.|[^}\r\n])*\})/gi,'$1{已隐藏}'],
 [/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)(?!["'\[{])([^\r\n,;&}\]]+?)(?=\s+[\w.-]+["']?\s*[:=]|[,;&}\]\r\n]|$)/gi,'$1[已隐藏]'],
 [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,'Bearer [已隐藏]'],
 [/\bsk-[A-Za-z0-9_-]{8,}/gi,'[密钥已隐藏]'],
];

function sanitize(value){
 let text=String(value??'');
 for(const [re,rep] of REDACT_PATTERNS)text=text.replace(re,rep);
 return text.trim();
}

const RULES=[
 {
  code:'error',source:'运行区 · 运营画布',
  match:/operations\.mjs|operations-module-view/i,
  headline:'运营画布更新失败',reason:'查看详情中的脚本位置和发生时间。若切换页面或调整窗口后仍会出现，请从中枢复查运营画布。'
 },
 {
  code:'error',source:'运行区 · 页面布局',
  match:/ResizeObserver loop/i,
  headline:'页面布局未能在当前帧完成',reason:'窗口尺寸变化时出现重复布局。请保留当时的页面和窗口大小，便于复查。'
 },
 {
  code:'error',source:'运行区 · 浏览器',
  match:/aieyra\.browser@|浏览器.*(?:源码与已登记版本不一致|trusted catalog)/i,
  headline:'浏览器版本校验失败',reason:'请从中枢核对运行版本、磁盘版本和程序包登记信息。校验通过后再打开浏览器。'
 },
 {
  code:'error',source:'运行区 · 模型连接',
  match:/reasoning_effort.*(?:参数不受支持|超出范围)/i,
  headline:'模型的思考强度设置无效',reason:'在设置中核对该连接的模型、协议和允许的思考强度。保存后再验证实际请求。'
 },
 {
  code:'error',source:'运行区 · 程序目录',
  match:/此版本未启用该程序/i,
  headline:'当前版本未启用该程序',reason:'从程序目录核对当前版本的可用入口和角色绑定。'
 },
 {
  code:'fatal',
  source:'运行区 · 内存与堆栈免疫',
  match:/Maximum call stack size exceeded|stack overflow|out of memory|OOM|render-process-gone|renderer_crash|child_crash|页面已退出/i,
  headline:'程序出现严重异常或堆栈溢出',
  reason:'运行区监测到某个页面进程异常中断或调用栈超出上限，已自动隔离现场以防止波及整个系统。',
 },
 {
  code:'critical',
  source:'运行区 · 核心内核',
  match:/core_unavailable|核心服务|核心返回了不兼容|ECONNREFUSED|ECONNRESET|EPIPE|无法连接核心|桥接.*失败/i,
  headline:'核心服务暂时失去连接',
  reason:'桌面界面与本机 Core 服务之间的通信中断，请稍候等待自动重连或重启应用。',
 },
 {
  code:'critical',
  source:'运行区 · 数据存储',
  match:/persistence_failed|保存失败|写入失败|数据库写入异常|回滚失败|database is locked|SQLITE_BUSY|SQLITE_LOCKED|草稿暂未保存|损坏|corrupt|permission denied|EACCES|EPERM/i,
  headline:'本地资料保存遇到障碍',
  reason:'写入本机配置或会话资料时未获得确认，系统已尽可能保留当前界面内容。',
 },
 {
  code:'error',
  source:'运行区 · 账号',
  match:/账号服务(?:暂时不可用|拒绝访问)[（(]403[）)]/,
  headline:'账号服务拒绝访问',
  reason:'账号请求未获授权。可在账号页核对登录状态和访问权限，现有模型配置已保留。',
 },
 {
  code:'error',
  source:'运行区 · 账号',
  match:/账号服务|重新登录 Aieyra Token/,
  headline:'账号状态暂时无法同步',
  reason:'本次账号信息未能同步。请在账号页核对连接与登录状态。',
 },
 {
  code:'error',
  source:'运行区 · 模型与 API',
  match:/模型.{0,25}401|401.{0,25}模型/,
  headline:'模型服务验证失败',
  reason:'本次请求未通过验证。可在设置中核对该模型使用的凭据。',
 },
 {
  code:'error',
  source:'运行区 · 模型与 API',
  match:/(?:http(?:\/\d(?:\.\d)?)?[\s:=/-]*|status(?:[_\s-]*code)?[\s:=]+|状态码[\s:：]*|[（(\[]\s*)(?:401|403|429|500|502|503|504|512|52\d)(?:\s*[）)\]]|\b)|\bapi[\s_-]*key\b|invalid.*key|\bunauthorized\b|rate limit|\bquota\b|余额不足|套餐到期|context_limit|no credential|没有凭据|账号服务|模型.*失败|模型.*不可用|模型池|没有回应|\bprovider\b/i,
  headline:'模型连接或服务商返回了异常',
  reason:'所选模型接口拒绝了请求、触发限流或返回服务异常，建议在设置中检查 Key、额度或切换备用模型。',
 },
 {
  code:'warning',
  source:'运行区 · 网络与响应',
  match:/ETIMEDOUT|ERR_TIMED_OUT|timeout|timed_out|context deadline exceeded|请求超时|连接超时|响应超时|fetch failed|Failed to fetch/i,
  headline:'连接响应超时',
  reason:'等待远端或本机服务回应的时间过长，本次请求未完成，稍后可以重试。',
 },
 {
  code:'warning',
  source:'运行区 · 配置同步',
  match:/version_conflict|别处改过|版本.*冲突|尚未保存|不兼容|兼容目录/i,
  headline:'配置状态刚刚发生了变化',
  reason:'同一份资料在别处被更新过，系统已自动重新读取最新内容，避免覆盖你的修改。',
 },
 {
  code:'advisory',
  source:'运行区 · 性能与帧率感知',
  match:/长帧|卡顿|掉帧|longtask|frame drop|帧率偏低|性能关注|响应较慢/i,
  headline:'界面运行出现轻微卡顿',
  reason:'运行区监测到主线程短时繁忙导致帧间隔拉长，已记录现场指标供中枢持续优化。',
 },
 {
  code:'error',
  source:'运行区 · 工作区与会话',
  match:/工作区|会话|联系人|群聊|历史|workspace|session|contact|group|history|execution_error|操作未完成|未成功/i,
  headline:'工作区出了点问题',
  reason:'工作区或会话操作没有完成。重试前请先核对已保存的内容。',
 },
 {
  code:'notice',
  source:'运行区 · 系统留意',
  match:/未获取|部分同步|暂未|缺少|为空|跳过/i,
  headline:'有一项状态需要你留意',
  reason:'部分非关键信息未能完整获取，主功能仍可继续正常使用。',
 },
];

export function classifyNotice({title='',text='',error=true,severity='',source=''}={}){
 const raw=sanitize(text||title||'');
 const headRaw=sanitize(title||'');
 const combined=headRaw+'\n'+raw;
 let matched=null;
 for(const rule of RULES){
  if(rule.match.test(combined)){matched=rule;break;}
 }
 const sevCode=severity&&SEVERITY_BY_CODE[severity]?severity:matched?matched.code:(error?'error':'info');
 const spec=SEVERITY_BY_CODE[sevCode]||SEVERITY_BY_CODE.error;

 // Pick a clean human headline (1 short sentence).
 const cleanFirst=raw.split(/\r?\n|错误码[:：]|原始错误[:：]|详情[:：]/)[0].trim();
 const isGeneric=/^(?:需要留意|系统信息|运行异常|工作区异常|提示)$/i.test(cleanFirst);
 const looksTechnical=!cleanFirst||isGeneric||cleanFirst.length>36||/[a-f0-9]{24,}|Error:|TypeError|ReferenceError|RangeError|Exception|http:\/\/|https:\/\/|\bat\s+\S+\(|ECONN|ETIMED|status\s+\d{3}/i.test(cleanFirst);
 const headline=matched
  ?(looksTechnical||/^(?:此版本未启用|ResizeObserver)/.test(cleanFirst)?matched.headline:(cleanFirst.length<=24&&!/^需要留意/.test(cleanFirst)?cleanFirst:matched.headline))
  :(looksTechnical?(error?'工作区出了点问题':'系统发来一条提示'):cleanFirst.replace(/[。！.]+$/,''));

 let reason=matched?.reason||'';
 if(!reason){
  if(!looksTechnical&&cleanFirst&&cleanFirst!==headline)reason=cleanFirst;
  else if(error)reason='本次操作没有完成。请展开详情核对错误内容和发生时间。';
  else reason='运行区记录了一条状态变化，当前系统运行平稳。';
 }else if(!looksTechnical&&cleanFirst&&cleanFirst!==headline&&!reason.includes(cleanFirst)){
  reason=cleanFirst+'。'+reason;
 }

 const detail=raw&&raw!==headline?raw:'';
 return {
  severity:spec.code,
  level:spec.level,
  severityLabel:spec.label,
  color:spec.color,
  glow:spec.glow,
  bg:spec.bg,
  source:source||matched?.source||'运行区 · 系统免疫',
  headline,
  reason,
  detail,
 };
}

const PURE_CANCEL_MESSAGE=/^(?:(?:AbortError\s*[:：-]?\s*)?(?:(?:(?:the|this)\s+)?(?:user\s+)?(?:operation|request|task|action|signal|fetch|stream|upload|download|save)?\s*(?:was|is|has\s+been)?\s*(?:aborted|cancell?ed)(?:\s+by\s+(?:the\s+)?user|\s+without\s+reason)?|(?:the\s+)?user\s+(?:aborted|cancell?ed)(?:\s+(?:a|the|this)\s+(?:request|operation|task|action))?|aborted|cancell?ed|ERR_CANCELED|AbortError)|(?:(?:用户|操作|请求|任务|本次操作|本次请求|保存|下载|上传|生成|执行)?\s*)?(?:已|被)?取消(?:\s*(?:操作|请求|任务))?)[。！.!？?\s]*$/i;

export function isPureCancellation(reason){
 const name=String(reason?.name||'').trim();
 const raw=reason?.message!==undefined?String(reason.message):String(reason??'');
 const msg=raw.trim();
 if(/^AbortError$/i.test(name))return !msg||PURE_CANCEL_MESSAGE.test(msg);
 return !!msg&&PURE_CANCEL_MESSAGE.test(msg);
}

// Both burst suppression and the bell receive redacted text. Keep only stable
// causes from the detail, never the request, file path, stack or changing IDs.
export function noticeCause(text){
 const status=text.match(/(?:\bhttp(?:\/\d(?:\.\d)?)?[\s:=-]*|\bstatus(?:[_\s-]*code)?[\s:=]+|状态码[\s:：]*)([45]\d\d)\b/i);
 if(status)return 'http-'+status[1];
 if(/\b(?:ENOSPC|SQLITE_FULL|disk (?:is )?full|no space left on device)\b|磁盘空间不足/i.test(text))return 'disk-full';
 if(/\b(?:EACCES|EPERM|permission denied)\b|拒绝访问文件/i.test(text))return 'storage-denied';
 if(/\b(?:SQLITE_BUSY|SQLITE_LOCKED|database is locked)\b/i.test(text))return 'storage-locked';
 return '';
}

export function humanizeNotice(input){
 return classifyNotice(typeof input==='string'?{text:input,error:true}:input);
}

const TELEMETRY_KEY=Symbol.for('aieyra.hub.telemetry');

// AI-SPEC: immune.observed-signals | 拓扑上的正常脉冲来自观测事件，不用装饰脉冲冒充活动 | 知识库/共识/模块/M07-运行期免疫与系统通知中心.md
export function createHubTelemetry({win=window,doc=document,api=null}={}){
 const existing=win[TELEMETRY_KEY];
 if(existing)return existing;
 const listeners=new Set();
 const recent=[];
 const nodeStats=new Map();
 const edgeStats=new Map();
 const throttle=new Map();
 const cleanups=[];
 let closed=false;

 function bumpNode(id,now,kind){
  if(!id)return;
  const s=nodeStats.get(id)||{count:0,lastAt:0,lastKind:''};
  s.count++;s.lastAt=now;s.lastKind=kind||'signal';
  nodeStats.set(id,s);
 }
 function emit(from,to,kind='signal',meta=''){
  if(closed||!from||!to)return;
  const now=win.performance?.now?.()||Date.now();
  const key=from+'->'+to;
  if(now-(throttle.get(key)||0)<120)return;
  throttle.set(key,now);
  const es=edgeStats.get(key)||{count:0,lastAt:0,lastKind:''};
  es.count++;es.lastAt=now;es.lastKind=kind;
  edgeStats.set(key,es);
  bumpNode(from,now,kind);
  bumpNode(to,now,kind);
  const ev={from,to,kind,meta,at:Date.now(),ts:now};
  recent.unshift(ev);
  if(recent.length>48)recent.length=48;
  for(const fn of listeners){try{fn(ev);}catch{}}
 }
 function on(target,name,handler){
  if(!target?.addEventListener)return;
  target.addEventListener(name,handler);
  cleanups.push(()=>target.removeEventListener(name,handler));
 }

 on(doc,'workspace-view-change',()=>{
  const view=doc.body?.dataset?.view||'home';
  const target=view==='code-module-view'?'code.entry':view==='workspace-module-view'?'workspace.entry':viewNode(doc.body);
  emit('ui.entry',target,'nav',view);
  if(view==='hub-view')emit('hub.entry','hub.map','nav','中枢');
  if(view==='code-module-view')emit('code.entry','code.canvas','nav','Code');
  if(view==='workspace-module-view')emit('workspace.entry','workspace.canvas','nav','Workspace');
 });
 on(doc,'workspace-form-settle',()=>{
  emit('os.home','ui.halo','motion',doc.body?.dataset?.form||'chat');
 });
 on(doc,'aieyra:model-changed',()=>{
  emit('topbar.usage','desktop.ipc','model','切换模型');
 });
 let lastUsageSig='';
 on(doc,'aieyra:session-status',ev=>{
  const u=ev?.detail?.usage;
  const sig=u?`${u.input||0}:${u.output||0}:${u.cache_read||0}`:'';
  if(sig&&sig!==lastUsageSig){
   lastUsageSig=sig;
   emit('topbar.usage','core.usage','usage','用量更新');
  }
 });
 on(doc,'workspace-report-handles-change',()=>{
  emit('core.rpc','os.home','sync','报告更新');
 });
 let lastProgramSig='';
 on(doc,'aieyra:program-agent',ev=>{
  const d=ev?.detail;
  const sig=d?`${d.program||''}:${d.session?.id||''}:${d.session?.state||''}`:'none';
  if(sig===lastProgramSig)return;
  lastProgramSig=sig;
  if(d)emit('desktop.ipc','contacts.session','agent','程序会话');
 });
 if(api?.onSettingsChanged){
  const stop=api.onSettingsChanged(ev=>{
   emit('settings.main','desktop.ipc','save',ev?.method||'settings');
   if(ev?.method==='appearance')emit('settings.look','ui.halo','appearance','外观更新');
   else if(ev?.method==='profile')emit('settings.profile','desktop.ipc','profile','资料更新');
   else if(ev?.method==='onboard')emit('api.models','desktop.ipc','models','模型更新');
  });
  if(typeof stop==='function')cleanups.push(stop);
 }
 if(api?.onAccountChanged){
  const stop=api.onAccountChanged(()=>emit('topbar.account','topbar.account.card','account','账号同步'));
  if(typeof stop==='function')cleanups.push(stop);
 }
 if(api?.onNotice){
  const stop=api.onNotice(()=>{
   emit('core.rpc','runtime.immune','notice','系统通知');
   emit('runtime.immune','topbar.notices','notice','推送铃铛');
  });
  if(typeof stop==='function')cleanups.push(stop);
 }

 const bus={
  emit,
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  nodeStat(id){return nodeStats.get(id)||null;},
  edgeStat(from,to){return edgeStats.get(from+'->'+to)||null;},
  recent(){return recent.slice();},
  close(){
   closed=true;
   listeners.clear();
   while(cleanups.length)try{cleanups.pop()();}catch{}
   if(win[TELEMETRY_KEY]===bus)delete win[TELEMETRY_KEY];
  },
 };
 win[TELEMETRY_KEY]=bus;
 return bus;
}

// Lightweight runtime immune monitor: tracks FPS, long frames, uncaught errors,
// stack overflows, and memory pressure without polling or causing jank.
export function setupRuntimeImmune({win=window,onAlert=()=>{},api=null}={}){
 const owner=Symbol.for('aieyra.runtime.immune');
 if(win[owner])return win[owner];
 const telemetry=createHubTelemetry({win,doc:win.document,api});
 const state={
  startedAt:Date.now(),
  fps:60,
  longFrames:0,
  maxFrameMs:0,
  errorCount:0,
  lastError:null,
  memoryMB:null,
  health:100,
  level:'info',
  recentAlerts:[],
 };
 const dedup=new Map();
 const frameSamples=[],intervals=[];
 // Results from an earlier renderer cannot validate this window or build.
 const baseline=createHealthMonitor(win,{outcomeSince:state.startedAt});
 const stopOutcomes=observeUIOutcomes(win,baseline,viewNode);
 const route=()=>viewNode(win.document.body);
 const view=()=>win.document.body?.dataset?.view;
 const perfNow=()=>win.performance?.now?.()||0;
 // A native window can be folded while Chromium still reports a visible page.
 const hidden=()=>!!win.document?.hidden||win.document?.body?.dataset?.visible==='false';
 let frameNode='',switchFrame=null,observedView=view(),observedNode=route(),routedAt=0;
 let visibleAt=hidden()?Infinity:perfNow();
 let resumedAt=baseline.enabled?perfNow():Infinity;
 let wasEnabled=baseline.enabled;
 const visited=new Set(baseline.enabled&&!hidden()?[observedNode]:[]);
 let inputFrame=null,lastInput=-Infinity,programObserver,transitionEpoch=0;
 let closed=false,longObserver=null,rafId=null,lastTick=0,frames=0,fpsWindowStart=0,heavyBurst=0;
 let heavyEnd=0,heavyPeak=0;
 let sampledAt=0,sampling=false;
 function stopSampling(){
  sampling=false;
  if(rafId!==null){win.cancelAnimationFrame(rafId);rafId=null;}
  frames=0;fpsWindowStart=0;lastTick=0;
  intervals.length=0;frameNode='';
 }
 function cancelTransition(){
  transitionEpoch++;
  if(switchFrame!==null)win.cancelAnimationFrame(switchFrame);
  if(inputFrame!==null)win.cancelAnimationFrame(inputFrame);
  switchFrame=inputFrame=null;
 }
 function afterRoute(){
  const page=view(),entry=route(),previous=observedNode;
  if(page===observedView&&entry===observedNode)return;
  observedView=page;observedNode=entry;
  // Abort any in-flight burst started on the previous route and clear cooldown
  // so the destination program is not starved of frame/heap sampling for 12s.
  if(sampling){stopSampling();sampledAt=0;}
  else frameNode='';
  cancelTransition();
  routedAt=perfNow();lastInput=-Infinity;heavyBurst=0;
  if(page==='home'&&previous!==entry)telemetry.emit('os.desktop',entry,'nav');
  if(closed||!baseline.enabled||hidden())return;
  const start=routedAt,epoch=transitionEpoch;
  const current=()=>epoch===transitionEpoch&&!closed&&baseline.enabled&&!hidden()&&entry===route()&&page===view();
  switchFrame=win.requestAnimationFrame(()=>{
   if(!current())return;
   const firstMs=perfNow()-start;
   switchFrame=win.requestAnimationFrame(()=>{
    if(!current())return;
    switchFrame=null;
    const visit=visited.has(entry)?'return':'first';
    if(baseline.record(entry,'switch',perfNow()-start,0,{visit,firstMs}))visited.add(entry);
   });
  });
 }
 win.document.addEventListener('workspace-view-change',afterRoute);
 if(win.MutationObserver&&win.document.body){
  // Opening an application on the home plane does not change the page.
  programObserver=new win.MutationObserver(records=>{
   if(closed)return;
   // A hide and restore may arrive together, after the attribute is visible again.
   if(records?.some(r=>r.attributeName==='data-visible'&&r.oldValue==='false'))suspend();
   onVis();
   if(!records||records.some(r=>r.attributeName==='data-system-program'))afterRoute();
  });
  programObserver.observe(win.document.body,{attributes:true,attributeOldValue:true,attributeFilter:['data-system-program','data-visible']});
 }
 const unsubscribe=baseline.subscribe(kind=>{
  if(kind==='sample'||kind==='outcome')return;
  cancelTransition();lastInput=-Infinity;
  if(!baseline.enabled){
   wasEnabled=false;resumedAt=Infinity;heavyBurst=0;visited.clear();
   stopSampling();sampledAt=0;
  }else if(!wasEnabled||kind==='reset'){
   wasEnabled=true;resumedAt=perfNow();heavyBurst=0;
   visited.clear();if(!hidden())visited.add(route());
   stopSampling();sampledAt=0;
  }else{
   frameNode='';
  }
 });

 function emit(payload){
  if(closed)return;
  const info=classifyNotice(payload);
  const key=info.severity+':'+info.headline+':'+noticeCause(info.detail||info.headline);
  const now=Date.now();
  if(now-(dedup.get(key)||0)<15000)return;
  if(dedup.size>=256){
   for(const [k,at] of dedup)if(now-at>=15000)dedup.delete(k);
   while(dedup.size>=256)dedup.delete(dedup.keys().next().value);
  }
  dedup.set(key,now);
  state.recentAlerts.unshift({at:new Date(now).toISOString(),...info});
  if(state.recentAlerts.length>24)state.recentAlerts.length=24;
  if(info.level>=5){state.errorCount++;state.lastError=info.headline;}
  recomputeHealth();
  telemetry.emit('runtime.immune','topbar.notices',info.level>=5?'error':'notice',info.headline);
  telemetry.emit('runtime.immune','hub.map',info.level>=5?'error':'heartbeat',info.severity);
  if(payload.notify!==false)onAlert(info);
 }

 function recomputeHealth(){
  let score=100;
  score-=Math.min(45,state.errorCount*15);
  score-=Math.min(25,Math.floor(state.longFrames/4)*5);
  if(state.fps>0&&state.fps<30)score-=12;
  state.health=Math.max(10,Math.min(100,score));
  state.level=state.health>=90?'info':state.health>=75?'advisory':state.health>=55?'warning':state.health>=35?'error':'critical';
 }

 const stackTop=err=>{
  const lines=String(err?.stack||'').split(/\r?\n/).slice(1,3).map(s=>s.trim().replace(/^at\s+/,'')).filter(Boolean);
  return lines.length?'（'+lines.join(' ← ').slice(0,180)+'）':'';
 };
 const onError=event=>{
  const msg=event?.error?.message||event?.message||'未知脚本运行异常';
  const loc=stackTop(event?.error)||(event?.filename?`（${String(event.filename).split(/[\\/]/).pop()}:${event.lineno||0}）`:'');
  const stackOverflow=/Maximum call stack/i.test(msg);
  emit({
   severity:stackOverflow?'fatal':'error',
   source:stackOverflow?'运行区 · 内存与堆栈免疫':'运行区 · 渲染异常免疫',
   title:stackOverflow?'检测到调用栈溢出':'运行异常',
   text:msg+loc,
   error:true,
  });
 };
 const onRejection=event=>{
  const reason=event?.reason;
  const msg=reason?.message||String(reason||'未处理的异步任务中断');
  if(isPureCancellation(reason))return;
  const loc=stackTop(reason);
  emit({
   severity:/Maximum call stack/i.test(msg)?'fatal':'error',
   source:'运行区 · 异步链路免疫',
   title:'异步链路异常',
   text:msg+loc,
   error:true,
  });
 };

 win.addEventListener('error',onError);
 win.addEventListener('unhandledrejection',onRejection);

 try{
  if(typeof win.PerformanceObserver==='function'&&win.PerformanceObserver.supportedEntryTypes?.includes('longtask')){
   longObserver=new win.PerformanceObserver(list=>{
    if(closed||!baseline.enabled||hidden())return;
    for(const entry of list.getEntries()){
     if(!Number.isFinite(entry.duration)||entry.duration<=0)continue;
     const dur=Math.round(entry.duration);
     const st=entry.startTime;
     // Delayed entries from a hidden or paused window must not affect health or alerts.
     if(!Number.isFinite(st)||st<0||st<visibleAt||st<resumedAt)continue;
     // Observer delivery can lag behind the task. Preserve its original expiry.
     const observed=perfNow(),end=st+entry.duration;
     if(st>observed||observed-end>=healthSampleAge)continue;
     if(dur<220||st-heavyEnd>=healthSampleAge)heavyBurst=0;
     if(dur<90)continue;
     // A task straddling a route belongs to the shell, not the new program.
     if(!baseline.record(st<routedAt?'ui.entry':route(),'busy',dur,Math.max(0,Math.floor(observed-end))))continue;
     state.longFrames++;
     if(dur>state.maxFrameMs)state.maxFrameMs=dur;
     if(dur>=220){
      heavyEnd=end;
      heavyPeak=heavyBurst?Math.max(heavyPeak,dur):dur;
      heavyBurst++;
      if(heavyBurst>=3){
       heavyBurst=0;
       emit({
        severity:'advisory',
        source:'运行区 · 性能与帧率感知',
        title:'界面响应出现短暂卡顿',
        text:`连续检测到主线程长任务（最长 ${heavyPeak}ms），运行区已记录现场供中枢优化。`,
        error:false,
        notify:false,
       });
      }
     }
     recomputeHealth();
    }
   });
   longObserver.observe({type:'longtask',buffered:false});
  }
 }catch{}

 function sampleTick(ts){
  if(closed||!sampling||!baseline.enabled||hidden()){stopSampling();return;}
  if(!fpsWindowStart)fpsWindowStart=ts;
  frames++;
  if(frameNode&&frameNode!==route()){frameNode='';intervals.length=0;}
  if(lastTick){
   const dt=ts-lastTick;
   if(frameNode&&dt>0&&dt<2000&&intervals.length<360)intervals.push(dt);
   if(dt>state.maxFrameMs&&dt<2000)state.maxFrameMs=Math.round(dt);
  }
  lastTick=ts;
  if(ts-fpsWindowStart>=1000){
   state.fps=Math.min(240,Math.round(frames*1000/(ts-fpsWindowStart)));
   frameSamples.push(state.fps);
   if(frameSamples.length>14)frameSamples.shift();
   const mem=win.performance?.memory;
   if(mem?.usedJSHeapSize)state.memoryMB=Math.round(mem.usedJSHeapSize/1048576);
   if(baseline.enabled&&frameNode&&frameNode===route()){
    if(intervals.length>3)baseline.record(frameNode,'frame',intervals.sort((a,b)=>a-b)[Math.ceil(intervals.length*.95)-1]);
    if(state.memoryMB)baseline.record(frameNode,'heap',state.memoryMB);
   }
   recomputeHealth();
   telemetry.emit('ui.entry','runtime.immune','heartbeat',`${state.fps}fps`);
   telemetry.emit('runtime.immune','hub.map','heartbeat',`${state.health}%`);
   stopSampling();
   return;
  }
  rafId=win.requestAnimationFrame(sampleTick);
 }
 function startBurst(){
  if(closed||sampling||!baseline.enabled||hidden())return;
  intervals.length=0;frameNode=route();
  sampledAt=Date.now();sampling=true;frames=0;fpsWindowStart=0;lastTick=0;
  rafId=win.requestAnimationFrame(sampleTick);
 }
 function suspend(){
  visibleAt=Infinity;heavyBurst=0;lastInput=-Infinity;
  stopSampling();cancelTransition();
 }
 function onVis(){
  if(closed)return;
  if(hidden()){suspend();return;}
  if(visibleAt!==Infinity)return;
  visibleAt=perfNow();
  // The program can also change during a fold. Treat the restored page
  // as the visible starting point, without timing a hidden navigation.
  observedView=view();observedNode=route();
  if(baseline.enabled)visited.add(observedNode);
  startBurst();
 }
 win.document?.addEventListener('visibilitychange',onVis);
 // Sample actual interaction. A folded canvas or static document must not be
 // woken periodically just to measure the frame counter itself.
 const activity=['pointerdown','keydown','wheel'];
 // A single next-frame callback for the earliest input in a burst. Measure
 // queuing as well as handler delay. Never retain the event, target or value.
 const onUse=e=>{
  if(closed||!baseline.enabled||hidden())return;
  if(Date.now()-sampledAt>=12000)startBurst();
  if(inputFrame!==null||e.repeat)return;
  const now=perfNow();
  if(now-lastInput<1000)return;
  const entry=route(),page=view(),t=e.timeStamp;
  const epoch=Math.max(routedAt,visibleAt,resumedAt);
  const start=Number.isFinite(t)&&t>0&&t>=epoch&&t<=now&&now-t<60000?t:now;
  lastInput=now;
  const generation=transitionEpoch;
  inputFrame=win.requestAnimationFrame(()=>{
   if(generation!==transitionEpoch)return;
   inputFrame=null;
   if(!closed&&!hidden()&&baseline.enabled&&entry===route()&&page===view()){
    const dur=perfNow()-start;
    if(dur>=0)baseline.record(entry,'input',dur);
   }
  });
 };
 for(const type of activity)win.addEventListener(type,onUse,{capture:true,passive:true});
 startBurst();

 const immuneApi={
  baseline,
  currentNode:route,
  snapshot(){
   const mem=win.performance?.memory;
   if(mem?.usedJSHeapSize)state.memoryMB=Math.round(mem.usedJSHeapSize/1048576);
   return {...state,sampledAt,frameSamples:frameSamples.slice(),recentAlerts:state.recentAlerts.slice(0,8)};
  },
  report(payload){emit(payload);},
  close(){
   if(closed)return;
   closed=true;stopOutcomes();cancelTransition();unsubscribe();programObserver?.disconnect();baseline.close();
   if(win[owner]===immuneApi)delete win[owner];
   win.document.removeEventListener('workspace-view-change',afterRoute);
   for(const type of activity)win.removeEventListener(type,onUse,true);
   stopSampling();
   win.document?.removeEventListener('visibilitychange',onVis);
   longObserver?.disconnect();
   win.removeEventListener('error',onError);
   win.removeEventListener('unhandledrejection',onRejection);
   telemetry.close();
  },
 };
 win[owner]=immuneApi;
 return immuneApi;
}
