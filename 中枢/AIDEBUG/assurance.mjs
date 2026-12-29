import {traceTasks} from './task-trace.mjs';
import {verificationCoverage} from './verification-coverage.mjs';
import {diagnosticHistory} from './diagnostic-history.mjs';
import {readHealthTrends} from './health-trends.mjs';

// Full queries share one evidence scan. Keep source details, raw replay values
// and the full matrix outside the bounded desktop/agent response.
export function readAssurance({evidence,graph,buildId,now,sense,programs}){
 const {data,network,quality,profileDir}=evidence;
 const {rows,runs}=data;
 const trace=traceTasks({graph,buildId,now,sense,programs,rows,runs});
 const {totals,modules,priority,inventory,unassignedChecks}=verificationCoverage({graph,network,quality,rows,buildId,limit:6});
 const history=diagnosticHistory({profileDir,graph,buildId,rows,now});
 const trends=readHealthTrends({profileDir,now});
 return {schema:'aieyra.hub.assurance/1',trace,trends,history,
  coverage:{totals,modules,priority,inventory,command:'node ./中枢/AIDEBUG/hub.mjs verification-coverage --json'},
  repair:{automatic:false,record:'repair-check <nodeId> --record',recheck:'repair-check <nodeId> --isolated',
   check:'repair-check check:<checkId> --isolated',
   failedChecks:unassignedChecks.filter(c=>c.state==='fail'&&c.recheck).slice(0,3).map(c=>c.recheck),
   scope:'由接入的 Agent 选择节点或检查编号。按场景回放，按目标断言验收，现场问题由负责人确认恢复。'}};
}

export function assuranceSignals(assurance){
 const output=[];
 for(const f of assurance.trace.findings){
  output.push({category:'task_break',origin:f.source,nodeId:f.nodeId,priority:f.state==='failed'?'P0':'P1',
   symptom:f.summary,reproduce:f.verify,recoveryCriteria:'在同一入口复验断点和后续操作，保留独立回执'});
 }
 for(const t of assurance.trends.alerts){
  output.push({category:'health_trend',origin:'usage',nodeId:t.nodeId,metric:t.metric,priority:'P1',
   symptom:t.summary,reproduce:t.verify,recoveryCriteria:'核对同一线路和任务负载的后续窗口，排除采样变化'});
 }
 return output;
}

export function describeAssurance({coverage,trace,history,trends,repair}){
 const {totals:t}=coverage;
 const lines=['实证矩阵 · '+t.nodes+' 个节点 · 已验证 '+t.verified+' · 失败 '+t.failed+' · 部分 '+t.partial+' · 未测 '+t.unmeasured,
  '完整缺口 · '+coverage.command,'操作链 · '+trace.state+' · '+trace.scope];
 for(const f of trace.flows)lines.push('  '+f.summary+' · '+f.verify);
 lines.push('请求趋势 · '+trends.reason);
 for(const a of trends.alerts)lines.push('  '+a.summary+' · '+a.verify);
 lines.push('复验历史 · '+history.state+' · '+history.entries+' 条记录');
 for(const r of history.items)lines.push('  '+r.id+' · '+r.state+' · 复发 '+r.recurrences+' 次');
 lines.push('复验 · '+repair.recheck+' · '+repair.check+' · '+repair.scope);
 for(const command of repair.failedChecks||[])lines.push('独立检查失败，可复验 · '+command);
 return lines;
}
