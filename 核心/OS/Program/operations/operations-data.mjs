// AI-CHAIN: operations.entry -> operations.canvas | Shared presentation and declarative widget contract.
import {linkedValues} from './records.mjs';
export const kinds={new_api:'New API 概览',groups:'渠道与毛利',server:'服务器探针',metric:'关键指标',trend:'趋势图',bars:'柱状图',list:'清单',note:'便签',module:'自定义区块'};
export const sources={manual:'手动填写',requests:'New API · 请求量',credits:'New API · 计费额度',cache:'New API · 缓存读取',errors:'New API · 异常数',cpu:'服务器 · CPU',memory:'服务器 · 内存',disk:'服务器 · 磁盘'};
export const accents={mint:'薄荷',blue:'蓝',amber:'琥珀',lilac:'紫',rose:'玫瑰'};
export const fmt=(v,n=4)=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:n}):'—';
export const pct=v=>v==null?'待核对':fmt(100*v,2)+'%';
export const stamp=at=>at?new Date(at*1000).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'暂无快照';
export const total=(a,k)=>a?.reduce((s,g)=>s+g[k],0);
export const margin=(g,bonus)=>g.cost==null||!g.rate||!g.base?null:1-g.cost*(1+bonus/100)/(g.rate*g.base);
export function metrics(w,project,snapshot){
 if(w.binding)return linkedValues(w,project);
 const groups=snapshot?.groups;
 const server=['cpu','memory','disk'].includes(w.source);
 const auto=w.source&&w.source!=='manual';
 const series=w.source==='requests'?(groups?Array.from({length:8},(_,i)=>groups.reduce((sum,g)=>sum+g.buckets[i],0)):[]):w.series||[];
 const value=server?project.sample?.[w.source]:auto?total(groups,w.source==='errors'?'failures':w.source):w.value;
 const unit=server?'%':w.unit||({requests:'次',errors:'条',cache:'Token'}[w.source]||'');
 return {series,value,unit};
}
export function brief(p,snapshot,bonus){
 const header=[p.name+' · 运营简报'];
 if(p.sample)header.push('手动采样 '+stamp(p.sample.at/1000)+' · '+[['CPU','cpu'],['内存','memory'],['磁盘','disk']].map(([n,k])=>n+' '+(p.sample[k]==null?'—':fmt(p.sample[k])+'%')).join(' · '));
 if(p.widgets.some(w=>['new_api','groups'].includes(w.kind))&&snapshot){
  header.push('New API · '+stamp(snapshot.at)+(snapshot.partial?' · 部分统计':'')+' · 近 24 小时 · '+fmt(total(snapshot.groups,'requests'))+' 次计费请求',
   '赠送 '+bonus+'% 时的测算毛利率，仅含已核对的成本项',
   ...snapshot.groups.map(g=>[g.name,fmt(g.rate,8)+'×',pct(margin(g,bonus)),g.matched+'/'+g.count,'异常 '+g.failures+' 条'].join(' · ')));
  if(Date.now()/1000-snapshot.quoted>=86400)header.push('上游报价已过期');
 }
 for(const w of p.widgets){
  const {value,unit,series}=metrics(w,p,snapshot);
  if(w.kind==='metric')header.push(w.title+' · '+fmt(value)+(value==null?'':unit));
  if(['trend','bars'].includes(w.kind))header.push(w.title+' · '+(series.length?series.join(' / '):'缺少数据'));
  if(w.kind==='list')header.push(w.title+' · '+w.labels.join('、'));
  if(w.kind==='module')header.push(w.title+' · '+(w.module.rows?.length||0)+' 条记录'+(w.pending?' · 等待确认':''));
  if(w.kind==='note')header.push(w.title+' · '+w.note);
 }
 return header.join('\n');
}
export function parseNumbers(raw){
 const parts=raw.trim().split(/[，,\s]+/);
 if(!raw.trim()||parts.length>120||parts.some(x=>!x||!Number.isFinite(Number(x))||Math.abs(Number(x))>1e16))throw Error('请填写 1 至 120 个有效数字');
 return parts.map(Number);
}
export function serverSample(raw){
 const pct=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100?n:null;
 const sample={at:raw?.at,cpu:pct(raw?.cpu),memory:pct(raw?.mem_used_pct),disk:pct(raw?.disk_used_pct)};
 if(!Number.isSafeInteger(sample.at)||sample.at<=0||[sample.cpu,sample.memory,sample.disk].every(v=>v==null))throw Error('未取得有效采样');
 return sample;
}
export function fitFrame(rect,view,all){
 const room={x:Math.max(160,view.w-44),y:Math.max(120,view.h-106)};
 const scale=Math.max(.07,Math.min(1.05,room.x/rect.w,all?room.y/rect.h:Math.max(view.w<760 ? .75 : .62,room.y/rect.h)));
 return {scale,x:Math.round((view.w-rect.w*scale)/2-rect.x*scale),y:Math.round(Math.max(20,(view.h-68-rect.h*scale)/2)-rect.y*scale)};
}
export function chartGeometry(values,width=360,height=88,percent=false){
 if(!values.length)return [];
 const lo=percent?0:Math.min(0,...values),hi=percent?100:Math.max(0,...values),span=hi-lo||1;
 return values.map((n,i)=>({x:values.length===1?width/2:4+i*(width-8)/(values.length-1),y:4+(hi-n||(!hi&&!lo?1:0))*(height-8)/span,zero:4+(hi||(!lo?1:0))*(height-8)/span}));
}
