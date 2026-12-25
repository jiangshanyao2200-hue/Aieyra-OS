import {programMoments} from './insights.mjs';
import {deliveryView} from './order-telemetry.mjs';
import {element as el,mountLibraryPreview} from './library-preview.mjs';

// Diagrams describe a route. Counts and bars only come from the current snapshot.
const marks={
 inbox:'M3 12l3-8h12l3 8v7H3zM3 12h5l2 3h4l2-3h5M12 1v9m-3-3 3 3 3-3',
 engine:'M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 store:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0Zm0 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 question:'M5 18H3V4h18v14h-9l-5 4v-4H5ZM9 9a3 3 0 1 1 4 3q-1 .3-1 1m0 2v.1',
 reply:'M3 4h18v14h-4v4l-5-4H3ZM7 9h10M7 13h6',
 team:'M5 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0ZM2 20a7 5 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3a5 5 0 0 1 4 5',
 type:'M3 19 9 4l6 15M5 14h8m8 5v-7a3 3 0 0 0-5-2m5 4h-3a2.5 2.5 0 1 0 3 4',
 desktop:'M3 4h18v13H3ZM12 17v3m-4 0h8',
 motion:'M3 7h5m-6 5h4m-3 5h5m1-5a6 6 0 1 0 12 0 6 6 0 1 0-12 0Z',
 image:'M3 4h18v16H3ZM3 17l6-6 6 6m-2-2 4-4 4 4m-8-7a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
 hub:'M8 3h8v5H8ZM12 8v4M5 16v-4h14v4M2 16h6v5H2Zm14 0h6v5h-6Z',
 browser:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20',
 home:'M2 11 12 3l10 8m-18-1v11h6v-7h4v7h6V10',
 settings:'M3 7h3m6 0h9M3 17h9m6 0h3M6 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm6 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z',
 workspace:'M3 5h18v13H3ZM5 21h14M7 9h6m-6 4h10',
 operations:'M3 20h18m-16-4v-4m7 4V4m7 12V8',
 link:'M10 14a4 4 0 0 1 0-6l4-4a4.2 4.2 0 0 1 6 6l-2 2m-4-2a4 4 0 0 1 0 6l-4 4a4.2 4.2 0 0 1-6-6l2-2',
};
function glyph(doc,key){
 const ns='http://www.w3.org/2000/svg',icon=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
 icon.setAttribute('class','hv-mark');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
 path.setAttribute('d',marks[key]||marks.hub);icon.append(path);
 return icon;
}
function heading(doc,title,detail='',tone=''){
 const line=el(doc,'div','hv-heading'),info=el(doc,'span','',detail);
 info.dataset.tone=tone;
 line.append(el(doc,'span','',title),info);
 return line;
}
function indicators(doc,values){
 const row=el(doc,'div','hv-kpi-row');
 for(const [value,label,icon,tone=''] of values){
  const item=el(doc,'div','hv-kpi');
  item.dataset.tone=tone;
  if(icon)item.append(glyph(doc,icon));
  item.append(el(doc,'strong','',value??'—'),el(doc,'span','',label));
  row.append(item);
 }
 return row;
}
function processSample(doc,dialog){
 const list=el(doc,'div','hv-pipe');
 const steps=dialog?[['question','提问'],['engine','思考'],['reply','回复']]:
  [['inbox','收到任务'],['engine','处理'],['store','保存']];
 for(const [key,name] of steps){
  const step=el(doc,'div','hv-pipe-step');
  step.append(glyph(doc,key),el(doc,'strong','',name));list.append(step);
 }
 return list;
}
function core(doc,view,dialog){
 const title=heading(doc,'流程示意'),detail=title.lastElementChild;
 view.append(title,processSample(doc,dialog));
 return ({tasks,running}={})=>{
  if(dialog){
   detail.textContent=running?'有任务进行中':'';
   return;
  }
  const parts=[];
  if(tasks?.running)parts.push(tasks.running+' 项进行中');
  if(tasks?.queued)parts.push(tasks.queued+' 项排队');
  if(tasks?.cancelling)parts.push(tasks.cancelling+' 项取消中');
  detail.textContent=parts.join(' · ')||(running?'有任务进行中':running===false?'暂无任务':'');
 };
}
function topbar(doc,view){
 const list=el(doc,'div','hv-dock'),dock=doc.getElementById('desktop-dock');
 for(const b of dock?.querySelectorAll('button')||[]){
  if(!b.checkVisibility())continue;
  const label=b.getAttribute('aria-label')||b.title;
  if(!label)continue;
  const item=el(doc,'div','hv-app'),key=b.dataset.viewKey||b.id.slice(5);
  if(b.getAttribute('aria-current')==='page'||b.getAttribute('aria-expanded')==='true')item.dataset.current='true';
  item.append(glyph(doc,key),el(doc,'span','',label));list.append(item);
 }
 if(!list.childElementCount)view.append(heading(doc,'独立窗口'));
 if(list.childElementCount)view.append(list);
 else view.append(glyph(doc,'desktop'));
}
function settings(doc,view){
 const win=doc.defaultView;
 const minimal=doc.body.classList.contains('reduce-motion')||win.matchMedia('(prefers-reduced-motion:reduce)').matches;
 view.append(indicators(doc,[
  [win.getComputedStyle(doc.body).fontSize,'正文字号','type'],
  [Math.round(win.devicePixelRatio*100)+'%','像素比例','desktop'],
  [minimal?'已减少':'标准','动效','motion'],
 ]));
}
function contacts(doc,view){
 const groups=el(doc,'div','hv-groups');
 for(const name of ['艾拉团队','Aieyra 共创']){
  const item=el(doc,'div','hv-group');
  item.append(glyph(doc,'team'),el(doc,'strong','',name));groups.append(item);
 }
 view.append(groups);
}
function studio(doc,view,{orders}={}){
 const d=deliveryView(orders);
 if(d){
  const body=el(doc,'div','hv-pipe hv-delivery');
  body.dataset.stage=d.stage;
  const located=d.checked||d.stage==='original';
  const removed=['detached','recycled'].includes(d.stage);
  const steps=[
   ['inbox',d.iris?'Iris 已出图':'服务回执',d.stage==='receipt'?'quiet':'good'],
   ['image',located?d.otherVersion?'其他版本':'画布已存':removed?'已移出':d.stage==='mismatch'?'版本不符':'落位待核',located?'good':d.tone],
   ['store',d.checked?'原图完整':d.stage==='original'?'原图异常':'原图未核',d.checked?'good':d.stage==='original'?'bad':'quiet']
  ];
  for(const [key,label,tone] of steps){
   const step=el(doc,'div','hv-pipe-step');step.dataset.tone=tone;
   step.append(glyph(doc,key),el(doc,'strong','',label));body.append(step);
  }
  const line=heading(doc,'上次绘图',d.title,d.tone);
  line.title=d.hint;
  view.replaceChildren(line,body);
  return;
 }
 const state=orders?.state,unknown=!orders||state==='记录待核验';
 const last=['已完成','失败','已取消'].includes(state);
 const headline=last?'上次'+state:orders?(state||'暂无回执'):'等待读取';
 const tone=state==='失败'?'bad':unknown||orders.waiting?'watch':state==='已完成'?'good':'';
 const body=el(doc,'div','hv-studio');
 body.append(glyph(doc,'image'),indicators(doc,[
  [unknown?null:orders.active,'执行中'],[unknown?null:orders.waiting,'待核对','',orders?.waiting?'watch':''],
 ]));
 view.replaceChildren(heading(doc,'当前项目绘图',headline,tone),body);
}
function linkDetail(doc,view,id,data){
 const sharing=id==='link.sharing',online=data?.office==='online',modes=data?.channels||{};
 const known=online&&Number.isSafeInteger(data.members);
 const instant=known?modes.realtime||0:null;
 const fallback=known?(modes.turn_end||0)+(modes.manual||0)+(modes.on_demand||0):null;
 const unknown=known?Math.max(0,data.members-instant-fallback):null;
 const label=data?.isolated?'隔离窗口':online?'当前项目':data?.office==='offline'?'办公室离线':'待确认';
 view.replaceChildren(heading(doc,sharing?'项目动态':'接收方式',label,online?'good':''),
  indicators(doc,sharing?[[data?.tasks,'进行中','motion'],[data?.reservations,'认领','team'],[data?.issues,'待处理','inbox',data?.issues?'watch':'']]:
   [[instant,'实时','motion',instant?'good':''],[fallback,'按需收取','inbox'],[unknown,'待确认','link',unknown?'watch':'']]));
}
function office(doc,view,{link,service}={}){
 const offline=link?.office==='offline'||!link?.office&&service?.state==='fail';
 const online=link?.office==='online'||!link?.office&&service?.state==='pass';
 const seats=Array.isArray(link?.seats)?link.seats:null,known=seats?.length>0&&seats.some(s=>!['lost','sync'].includes(s?.state));
 const working=known?seats.filter(s=>s?.state==='working').length:null;
 const pending=known?seats.filter(s=>['waiting','error','lost'].includes(s?.state)).length:null;
 const status=offline?'离线':online?'在线':'状态待确认';
 view.replaceChildren(heading(doc,'办公室',status,online?'good':offline?'watch':''),
  indicators(doc,[[known?seats.length:seats?.length||null,'工位','desktop'],[working,'工作中','motion',working?'good':''],
   [pending,'待关注','inbox',pending?'watch':'']]));
}

function monitor(doc,view,ctx){
 const values=indicators(doc,[['—','窗口帧率 FPS'],['—','脚本内存 MB']]);
 const [fps,memory]=values.querySelectorAll('strong');
 const figure=el(doc,'div','hv-history'),plot=el(doc,'div','hv-history-plot');
 const note=heading(doc,'','最新'),period=note.firstElementChild,ledger=el(doc,'div','hv-ledger');
 const columns=Array.from({length:14},()=>el(doc,'i',''));
 plot.setAttribute('role','img');plot.append(...columns);figure.append(plot,note);
 view.append(values,figure,ledger);
 function update(sample){
  const points=(sample?.frameSamples||[]).filter(Number.isFinite).slice(-columns.length);
  fps.textContent=points.at(-1)??'—';
  memory.textContent=sample?.memoryMB??'—';
  plot.hidden=note.lastElementChild.hidden=!points.length;
  if(!points.length){
   period.textContent='等待窗口采样';
   plot.removeAttribute('aria-label');
   return;
  }
  const ceiling=Math.max(1,...points);
  period.textContent='最近 '+points.length+' 次采样';
  plot.setAttribute('aria-label',period.textContent+'，从早到晚每秒帧数为 '+points.join('、'));
  columns.forEach((column,i)=>{
   const value=points[i+points.length-columns.length];
   column.style.height=(value==null?0:value*100/ceiling)+'%';
  });
 }
 function updateActivity({ledger:current=ctx.immuneLedger}={}){
  const count=current?.total,groups=current?.clusters;
  const summary=count==null?'暂时无法读取':count+' 条'+(groups?.length?' · '+groups.length+' 类':'');
  if(ledger.lastElementChild?.textContent===summary)return;
  ledger.replaceChildren(glyph(doc,'store'),el(doc,'span','','留存记录'),el(doc,'span','',summary));
 }
 update(ctx.immune);
 return {update,updateActivity};
}

function bars(doc,items){
 const box=el(doc,'div','hv-bar-list');
 for(const {label,value,max,tone,display} of items){
  const row=el(doc,'div','hv-bar-row'),bar=el(doc,'div','hv-bar-track'),fill=el(doc,'i','');
  if(tone)row.style.setProperty('--meter-color',tone);
  fill.style.width=(max?Math.min(100,100*value/max):0)+'%';
  bar.setAttribute('aria-hidden','true');bar.append(fill);
  row.append(el(doc,'span','hv-bar-label',label),bar,el(doc,'span','hv-bar-num',display??value));
  box.append(row);
 }
 return box;
}
function distribution(doc,view,ctx,library){
 const source=library?ctx.components:ctx.docs,groups=new Map();
 if(library)for(const c of ctx.categories||[])groups.set(c.id,{label:c.label,value:0});
 for(const item of source||[]){
  const id=library?item.category:item.group||'顶层';
  const entry=groups.get(id)||{label:id||'其他',value:0};
  entry.value++;groups.set(id,entry);
 }
 const sorted=[...groups.values()].filter(g=>g.value).sort((a,b)=>b.value-a.value);
 if(!sorted.length){view.append(heading(doc,source?'暂无内容':'正在读取…'));return;}
 const chart=el(doc,'div','hv-catalog'),ring=el(doc,'div','hv-ring');
 const items=sorted.slice(0,ctx.compact?3:6);
 if(items.length<sorted.length)items.push({label:'其他分类',value:sorted.slice(items.length).reduce((sum,g)=>sum+g.value,0)});
 const palette=['#87cbff','#82dec7','#c3afff','#f8cb92','#eda4c2','#93a7ff','#94a6c0'];
 let share=0;
 const sections=items.map((g,i)=>{
  share+=100*g.value/source.length;
  g.max=source.length;g.tone=palette[i];
  return g.tone+' 0 '+share+'%';
 });
 ring.style.setProperty('--groups','conic-gradient('+sections.join(',')+')');
 ring.append(el(doc,'strong','',source.length),el(doc,'span','',library?'元件':'文档'));
 chart.append(ring,bars(doc,items));
 view.append(chart);
}
function overview(doc,view,node){
 const zones=node.zoneStats||[],domains=new Map();
 for(const zone of zones){
  const title=zone.id==='runtime.immune'?'运行监测':zone.label;
  const label=(node.id==='os.root'?zone.domainLabel:title)||title||zone.domainLabel;
  if(!label)continue;
  const group=domains.get(label)||{label,value:0,max:0,tone:zone.accent};
  group.value+=zone.passed||0;group.max+=zone.total||0;
  domains.set(label,group);
 }
 const checks=node.total&&node.passed!=null?node.passed+'/'+node.total:'—';
 view.append(indicators(doc,[[node.inDegree,'节点','hub'],[zones.length,'区域','workspace'],[checks,'检查通过','inbox']]));
 if(!view.dataset.compact&&domains.size)view.append(bars(doc,[...domains.values()].map(g=>({...g,display:g.max?g.value+'/'+g.max:'—'}))));
}
function connections(doc,view,node,ctx){
 const list=el(doc,'div','hv-pipe hv-links');
 const family=node.id.split('.',1)[0];
 const center=({browser:'browser',workspace:'workspace',operations:'operations',hub:'hub',matrix:'desktop',os:'home',
  ui:'desktop',eyra:'reply',executor:'reply',lib:'settings'})[family]||'hub';
 for(const [count,label] of [[ctx.inN??node.inDegree,'来源'],[null,''],[ctx.outN??node.outDegree,'去向']]){
  const step=el(doc,'div','hv-pipe-step');
  if(label)step.append(el(doc,'strong','',count??'—'),el(doc,'span','',label));
  else step.append(glyph(doc,center),el(doc,'span','','当前模块'));
  list.append(step);
 }
 view.append(heading(doc,'模块连接'),list);
}

export function renderNodeVisualizer(doc,node,ctx={}){
 const id=node.id;
 if(ctx.component)return mountLibraryPreview(doc,ctx.component.id,{glance:!!ctx.compact});
 const view=el(doc,'div','hv-stage');
 if(ctx.compact)view.dataset.compact='true';
 let scene,update,updateActivity;
 if(id==='hub.library'||id==='dev.library'||id==='lib:center'||node.catId){
  scene='library';distribution(doc,view,ctx,true);
 }else if(id==='hub.knowledge'||id==='dev.knowledge'){
  scene='knowledge';distribution(doc,view,ctx,false);
 }else if(id==='os.root'||id.startsWith('domain.')){
  scene='overview';overview(doc,view,node);
 }else if(id==='runtime.immune'||id==='topbar.notices'||id==='hub.runtime-health'){
  scene='monitor';({update,updateActivity}=monitor(doc,view,ctx));
 }else if(/^(code|browser|operations)\./.test(id)){
  scene='program';
  updateActivity=activity=>{
   const rows=programMoments(id,activity);
   view.replaceChildren();
   if(!rows.length){connections(doc,view,node,ctx);return;}
   const icon=id.startsWith('code.')?'desktop':id.split('.')[0];
   view.append(indicators(doc,rows.map(r=>[r.value,r.label,icon,r.tone])));
  };
 }else if(id.startsWith('workspace.')||id==='core.image-service'){
  scene='studio';updateActivity=activity=>studio(doc,view,activity);
 }else if(id==='link.sharing'||id==='link.channel'){
  scene='office';linkDetail(doc,view,id,ctx.linkView);
 }else if(id.startsWith('link.')){
  scene='office';updateActivity=activity=>office(doc,view,activity);
 }else if(id.startsWith('core.')||id==='runtime.core'||id==='os.tasks'){
  scene='core';updateActivity=core(doc,view,false);
 }else if(id.startsWith('topbar.')||id.startsWith('desktop.')||['runtime.shell','core.desktop','os.desktop'].includes(id)){
  scene='desktop';topbar(doc,view);
 }else if(id.startsWith('settings.')||id==='runtime.settings'){
  scene='settings';settings(doc,view);
 }else if(id.startsWith('contacts.')||id==='runtime.chat'){
  scene='teams';contacts(doc,view);
 }else if(id.startsWith('api.')||id==='eyra.chat'||id==='os.home'){
  scene='dialog';updateActivity=core(doc,view,true);
 }else{
  scene='links';connections(doc,view,node,ctx);
 }
 view.dataset.scene=scene;
 const activity=ctx.hubActivity||{};
 updateActivity?.(scene==='monitor'&&!activity.ledger?{ledger:ctx.immuneLedger}:activity);
 return {view,update,updateActivity};
}
