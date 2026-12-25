// AI-CHAIN: operations.entry -> operations.canvas | Native metrics and scoped business views share project data.
import {createModuleView} from './module-view.mjs';
import {fmt,pct,stamp,total,margin,metrics,chartGeometry,sources} from './operations-data.mjs';
const paths={
 module:'m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',import:'M4 3h16v18H4zM4 9h16M4 15h16M10 9v12',connect:'M9 15l6-6m-5-3 1-1a5 5 0 1 1 7 7l-1 1M7 11l-1 1a5 5 0 1 0 7 7l1-1',
 plus:'M12 5v14M5 12h14',more:'M4 12h.1M12 12h.1M20 12h.1',close:'M6 6l12 12M18 6 6 18',
 edit:'m14 6 4 4M4 20l4-1L20 7l-3-3L5 16z',copy:'M8 8h12v12H8zM4 16V4h12',
 refresh:'M20 4v6h-6M4 20v-6h6M19 9a8 8 0 0 0-14-2M5 15a8 8 0 0 0 14 2',
 server:'M3 4h18v6H3zM3 14h18v6H3zM7 7h.2M7 17h.2',trend:'M3 17 9 11l4 3 8-9M16 5h5v5',
 bars:'M4 19v-6m6 6V5m6 14v-9m5 9V3',new_api:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 groups:'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',metric:'M3 16a9 9 0 1 1 18 0M12 14l5-6M8 20h8',
 note:'M5 3h14v13l-5 5H5zM14 21v-5h5M9 8h6M9 12h4',list:'M4 7l2 2 3-4M12 7h8M4 16l2 2 3-4M12 16h8',
 folder:'M3 19V5h7l2 3h9v11z',center:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4M9 12h6m-3-3v6',
 open:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6'
};
export function elements(doc){
 const el=(t,c='',label)=>{const a=doc.createElement(t);a.className=c;if(label!=null)a.textContent=label;return a;};
 const svg=(tag,props)=>{const a=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(props))a.setAttribute(k,v);return a;};
 function icon(name){
  const s=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',class:'ops-icon'});
  s.append(svg('path',{d:paths[name]||paths.metric,'stroke-width':name==='more'?3.6:1.7}));return s;
 }
 function btn(label,click,cls='',symbol){
  const b=el('button',cls);b.type='button';
  if(symbol)b.append(icon(symbol));if(label)b.append(el('span','',label));
  if(click)b.addEventListener('click',click);return b;
 }
 function ctrl(label,symbol,click){const b=btn('',click,'ops-icon-btn',symbol);b.title=label;b.setAttribute('aria-label',label);return b;}
 return {doc,el,btn,ctrl,svg,icon};
}
// Age snapshots in place so timestamps do not require a fresh server probe or a board redraw.
export function updateSampleAge(node,now=Date.now()){
 const at=Number(node.dataset.at);
 if(!Number.isFinite(at)||at<=0)return;
 const stale=now-at>=300000;
 if(node.hasAttribute('data-stale')===stale&&node.textContent)return;
 node.toggleAttribute('data-stale',stale);
 const date=new Date(at);
 node.textContent=(stale?'历史读数 · '+stamp(at/1000):'采样于 '+date.toLocaleTimeString('zh-CN',{hour12:false}))+' · '+node.dataset.count+' 次';
}
export function widgetViews(ui){
 const {el,btn,ctrl,svg,icon}=ui;
 const moduleView=createModuleView(ui);
 function kpi(label,value,unit){
  const n=el('div','ops-kpi');n.append(el('span','',label),el('strong','',value));
  if(unit)n.append(el('small','',unit));return n;
 }
 function plot(values,labels,bars,percent=false){
  const points=chartGeometry(values,360,88,percent),chart=svg('svg',{class:'ops-plot',viewBox:'0 0 360 88',preserveAspectRatio:'none',role:'img','aria-label':values.map((v,i)=>(labels?.[i]||i+1)+' · '+fmt(v)).join('，')});
  for(const y of [4,44,84])chart.append(svg('line',{x1:0,x2:360,y1:y,y2:y,stroke:'currentColor',opacity:.13,'stroke-dasharray':'3 4'}));
  if(!bars&&points.length>1){
   const path=points.map(p=>p.x+' '+p.y).join(' L');
   chart.append(svg('path',{d:'M'+path+' L356 84 L4 84 Z',fill:'currentColor',opacity:.09}),
    svg('path',{d:'M'+path,fill:'none',stroke:'currentColor','stroke-linejoin':'round','vector-effect':'non-scaling-stroke','stroke-width':2.1}));
  }
  points.forEach(({x,y,zero},i)=>{
   const step=360/points.length;
   const item=bars?svg('rect',{x:step*(i+.16),y:Math.min(y,zero),width:step*.68,height:Math.max(1,Math.abs(zero-y)),rx:Math.min(3,step/4),fill:'currentColor'}):
    svg('circle',{cx:x,cy:y,r:i===points.length-1?3.7:points.length>30?1:2.6,fill:'currentColor'});
   const title=svg('title',{});title.textContent=(labels?.[i]||'第 '+(i+1)+' 项')+' · '+fmt(values[i]);item.append(title);chart.append(item);
  });
  return chart;
 }
 function view(p,w,ctx){
  const {snapshot:s,error,bonus}=ctx,gs=s?.groups;
  const tile=el('article','ops-tile');tile.dataset.kind=w.kind;tile.dataset.accent=w.accent||'mint';if(w.wide)tile.dataset.wide='';
  const h=el('div','ops-widget-head'),title=el('strong','',w.title);title.title=w.title;
  h.append(icon(w.kind),title);
  if(!ctx.preview&&!ctx.readOnly){
   h.dataset.handle='widget';h.title='拖动可调整顺序';
   if(w.kind==='groups'&&s){
    const sim=btn('赠送 '+bonus+'%',ctx.simulate,'ops-bonus');
    sim.title='模拟赠送对毛利的影响';sim.setAttribute('aria-pressed',String(!!bonus));h.append(sim);
   }
   h.append(ctrl('编辑'+w.title,'more',()=>ctx.edit(p,w)));
  }
  const body=el('div','ops-tile-body');tile.append(h,body);
  const empty=message=>body.append(el('p','ops-muted',message));
  if(w.kind==='module'){
   moduleView(body,p,w,ctx);
  }else if(w.kind==='new_api'){
   if(!s){empty(error||'未导入本机数据');if(!ctx.preview&&!ctx.readOnly)body.append(btn('接入 New API',ctx.help,'ops-inline','open'));return tile;}
   const matched=total(gs,'matched'),count=total(gs,'count'),k=el('div','ops-metrics');
   const time=el('small','ops-date',(s.partial?'部分数据':'近 24 小时')+' · '+stamp(s.at));
   if(Date.now()/1000-s.at>1800){time.classList.add('is-warn');time.textContent+=' · 历史快照';}
   h.insertBefore(time,h.querySelector('button'));
   k.append(kpi('计费请求',fmt(total(gs,'requests')),gs.length+' 个分组'),
    kpi('计费额度',fmt(total(gs,'credits'),5),'含测试请求'),kpi('缓存读取',fmt(total(gs,'cache')),'Token'),
    kpi('报价匹配',matched+' / '+count,Date.now()/1000-s.quoted>=86400?'报价已过期':count>matched?(count-matched)+' 条待核对':'已核对'));
   body.append(k);
  }else if(w.kind==='server'){
   const a=p.sample,rows=el('div','ops-servers');
   for(const [name,v] of [['CPU',a?.cpu],['内存',a?.memory],['磁盘',a?.disk]]){
    const line=el('div','ops-usage'),track=el('div','ops-track'),fill=el('i');
    fill.style.width=(v||0)+'%';if(v>=85)fill.className='is-alert';track.append(fill);
    line.append(el('span','',name),track,el('b','',v==null?'—':fmt(v,1)+'%'));rows.append(line);
   }
   const f=el('div','ops-toolbar');f.append(el('small','',a?'最近快照 '+stamp(a.at/1000):p.bound?'等待手动采样':'尚未关联服务器'));
   if(!ctx.preview&&!ctx.readOnly&&!w.pending)f.append(btn(p.bound?'管理与采样':'关联服务器',()=>ctx.servers(p),'ops-inline','open'));
   if(w.pending&&!ctx.preview)body.append(btn(w.pending.id==='attach'?'选择服务器 · 等待关联':'核对采样 · 等待确认',()=>ctx.approve(p,w),'ops-review','open'));
   body.append(rows,f);
  }else if(w.kind==='groups'){
   if(!gs){empty('接入本机快照后可查看各组毛利和异常。');return tile;}
   const group=el('div','ops-groups');
   for(const g of gs){
    const card=btn('',ctx.preview?null:()=>ctx.inspect(g),'ops-group ops-details');
    card.setAttribute('aria-label',g.name+' 详情');
    const head=el('span','ops-group-head'),info=el('span','ops-row'),m=margin(g,bonus);
    head.append(el('b','',g.name));
    if(g.failures)head.append(el('small','ops-flag',fmt(g.failures)+' 异常'));
    head.append(icon('open'));
    info.append(el('strong',m!=null&&m<0?'is-warn':'',pct(m)),el('span','','毛利率'));
    const tail=el('small','',fmt(g.requests)+' 次 · '+(g.kind==='image'?fmt(g.rate*g.base,8)+' / 张':fmt(g.rate,8)+'×'));
    const mini=el('span','ops-spark'),max=Math.max(1,...g.buckets);
    g.buckets.forEach((n,i)=>{const bar=el('i');bar.style.height=(n?Math.max(10,n/max*100):4)+'%';bar.title=stamp(s.at-(8-i)*10800)+' · '+fmt(n)+' 次';mini.append(bar);});
    info.append(mini);card.append(head,info,tail);group.append(card);
   }
   body.append(group);
  }else if(w.kind==='note'){
   body.append(el('p','ops-note',w.note));
  }else if(w.kind==='list'){
   const list=el('ol','ops-list');for(const item of w.labels||[])list.append(el('li','',item));body.append(list);
  }else{
   const {value,unit,series,labels:boundLabels}=metrics(w,p,s);
   if(w.kind==='metric'){
    const n=el('div','ops-number');n.append(el('strong','',fmt(value)),el('span','',value==null?'':unit));body.append(n);
    if(['cpu','memory','disk'].includes(w.source)){
     // Never draw a line across a missing reading.
     const values=p.history||[];
     const points=values.slice(values.findLastIndex(q=>!Number.isFinite(q[w.source]))+1);
     if(points.length>1){
      const graph=plot(points.map(q=>q[w.source]),points.map(q=>new Date(q.at).toLocaleTimeString('zh-CN',{hour12:false})),false,true);
      graph.classList.add('ops-history');body.append(graph);
     }
     const at=p.sample?.at;
     const reading=el('small','ops-sampled',!p.bound?'等待关联服务器':!at?'等待首次采样':value==null?'本次未取得读数':'');
     if(at)reading.title=new Date(at).toLocaleString('zh-CN');
     if(p.bound&&at&&value!=null){
      reading.dataset.at=String(at);reading.dataset.count=String(Math.max(1,points.length));
      updateSampleAge(reading);
     }
     body.append(reading);
    }
    if(w.goal>0){
     const track=el('div','ops-track'),bar=el('i');bar.style.width=Math.max(0,Math.min(100,100*(value||0)/w.goal))+'%';track.append(bar);
     body.append(track,el('small','','目标 '+fmt(w.goal)+' '+unit+' · '+(value==null?'待更新':pct(value/w.goal))));
    }else if(!w.note&&['cpu','memory','disk'].includes(w.source)){
     const history=p.history||[];
     if(history.length>1){
      const recent=history.slice(history.findLastIndex(q=>!Number.isFinite(q[w.source]))+1).map(q=>q[w.source]);
      if(recent.length>1)body.append(el('small','ops-source','最低 '+fmt(Math.min(...recent),1)+'%　最高 '+fmt(Math.max(...recent),1)+'%'));
     }
    }else body.append(el('small','',w.note||(w.binding?w.binding.field+' · '+({avg:'均值',sum:'合计',count:'记录数',last:'末项'}[w.binding.reduce]||'合计'):sources[w.source||'manual'])));
   }else if(!series.length)empty('等待数据');
   else{
    const labels=w.source==='requests'?series.map((_,i)=>stamp(s.at-(8-i)*10800).slice(-5)):boundLabels||w.labels;
    const f=el('div','ops-toolbar');f.append(el('small','',labels?.[0]||'第 1 项'),el('small','','峰值 '+fmt(Math.max(...series))+' '+unit),el('small','',labels?.at(-1)||'第 '+series.length+' 项'));
    body.append(plot(series,labels,w.kind==='bars'),f);
   }
  }
  if(w.binding){
   const src=p.widgets.find(q=>q.id===w.binding.widget_id);
   const label=[src?.title, w.kind!=='metric'&&src?.module?.rows?.length>120?'最近 120 个有效值':''].filter(Boolean);
   const bad=metrics(w,p,s).skipped;
   if(bad&&w.binding.reduce!=='count')label.push(bad+' 条非数值');
   body.append(el('small','ops-source',label.join(' · ')));
  }
  return tile;
 }
 return view;
}
