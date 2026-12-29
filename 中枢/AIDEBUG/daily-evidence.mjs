// AI-CHAIN: hub.sensing -> hub.map | 按页面对照日用前台操作，独立于隔离评级 | center | center.module-evidence
import {outcomeAge,outcomeFailure,safeOutcomes} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {monitoredNode} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';

const schema='aieyra.hub.daily/1';
const reasons={unavailable:'未核对',offline:'实例离线',mismatch:'版本不一致',unstable:'采集中发生变更',
 pending:'等待实例就绪',paused:'监测已暂停',expired:'记录已过期','unscoped':'未指定页面'};
const validId=id=>typeof id==='string'&&/^[0-9a-f]{32}$/.test(id);
const digest=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const recent=(at,end)=>Number.isSafeInteger(at)&&at>0&&at<=end&&end-at<outcomeAge;
export const noDaily=state=>({schema,state:typeof state==='string'&&Object.hasOwn(reasons,state)?state:'unavailable',operations:[]});

// Reproject on every boundary. Never spread the source, which may contain private fields.
// "matched" only binds a sample to a build. It grants no check or node a passing grade.
export function safeDaily(daily,{now=Date.now(),buildId,runtime}={}){
 if(daily?.schema!==schema)return noDaily('unavailable');
 if(daily.state!=='matched')return noDaily(daily.state);
 if(!validId(daily.buildId)||!digest(daily.runtime)||!Array.isArray(daily.operations))return noDaily('unavailable');
 if(buildId!==undefined&&daily.buildId!==buildId||runtime!==undefined&&daily.runtime!==runtime)return noDaily('mismatch');
 if(!recent(daily.at,now))return noDaily('expired');
 const operations=[];
 for(const r of safeOutcomes(daily.operations,monitoredNode,daily.at)){
  if(r.origin!=='foreground-input'||!recent(r.at,now))continue;
  const {node,kind,result,at,origin}=r;
  operations.push({node,kind,result,at,origin,...(r.from?{from:r.from}:{})});
 }
 return {schema,state:'matched',at:daily.at,buildId:daily.buildId,runtime:daily.runtime,
  operations:operations.sort((a,b)=>a.at-b.at),alerts:operations.filter(r=>outcomeFailure(r.kind,r.result)).length};
}
export function dailyFromSense({report,hostStartedAt,observedAt,build},now=Date.now()){
 const end=Date.parse(observedAt);
 if(report?.schema!=='aieyra.hub.sense/1'||!Number.isSafeInteger(hostStartedAt)||hostStartedAt<=0||
    !Number.isFinite(end)||end>now||!Number.isSafeInteger(report.at)||report.at<hostStartedAt||report.at>end||
    !Number.isFinite(Date.parse(build?.built_at))||Date.parse(build.built_at)>hostStartedAt)return noDaily('unavailable');
 if(report.state==='paused')return noDaily('paused');
 if(!recent(report.at,now)||report.state==='stale')return noDaily('expired');
 if(!['alert','watch','rising','steady','learning','waiting'].includes(report.state))return noDaily('unavailable');
 const rows=Array.isArray(report.outcomes)?report.outcomes.slice(0,96):[];
 // Select the latest result *before* requiring a trusted origin. A newer
 // scripted action cannot inherit a previous click's attribution.
 const operations=rows.filter(r=>r&&r.at>=hostStartedAt&&r.stale!==true&&
  (r.status==='ok'&&r.result==='ok'||r.status==='alert'&&outcomeFailure(r.kind,r.result)||
   r.status==='unknown'&&r.result==='unknown'));
 return safeDaily({schema,state:'matched',at:report.at,buildId:build.build_id,runtime:build.runtime_digest,operations},{now});
}
// A named control can be correlated across its host pages. This is a
// control-level observation, never proof of a tool, API, model or whole scene.
const controls=new Map([['topbar.usage','usage'],['topbar.notices','bell'],['eyra.send','conversation']]);
export const dailyTarget=id=>monitoredNode(id)||controls.has(id);
export const dailyApplies=(id,r)=>id===r.node||controls.get(id)===r.kind&&controls.has(id);
const names={usage:'用量面板',bell:'通知面板',navigation:'切换页面',conversation:'同轮对话显示'};
export function dailyNodeLabel(daily,nodeId,now=Date.now()){
 const d=safeDaily(daily,{now});
 if(d.state!=='matched')return '日用'+reasons[d.state];
 const rows=d.operations.filter(r=>dailyApplies(nodeId,r));
 if(!rows.length)return '日用未见操作';
 const r=rows.findLast(row=>row.result!=='ok')||rows.at(-1);
 return '日用记录 · '+names[r.kind]+(r.result==='ok'?'正常':'异常');
}
export function dailySummary(daily){
 if(daily.state!=='matched')return '日用'+(reasons[daily.state]||reasons.unavailable);
 const n=daily.operations.length;
 return '日用同版 · '+(n?'前台操作 '+n+' 项，异常 '+daily.alerts+' 项':'未见对应前台操作');
}
