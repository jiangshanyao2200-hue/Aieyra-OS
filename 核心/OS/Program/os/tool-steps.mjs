// AI-CHAIN: os.matrix-library -> core.rpc | Explain discovery, policy, live declaration, admission and last completion separately. | workspace | workspace.library
const registeredProfiles=row=>new Set([...(row.assigned||[]),...(row.active||[])]);
const list=names=>Array.from(names).join('、');
const hasLast=last=>!!last?.When&&Number.isFinite(Date.parse(last.When));
export function toolSteps(row){
 const assigned=registeredProfiles(row),last=row.last||{},seen=hasLast(last);
 const active=row.active||[],ready=row.allowed||[];
 const enabled=!!row.enabled,paused=row.blockedBy?.length?row.blockedBy:[];
 const usable=enabled&&!paused.length;
 const discoverable=!!assigned.size;
 const description=seen?[last.Who,last.State,new Date(last.When).toLocaleString('zh-CN',{hour12:false})].filter(Boolean).join('　'):'暂无执行记录';
 const brief=!seen||last.State==='待核对'?'idle':last.State==='已回执'?'pass':'warn';
 return [
  ['已登记','pass','接口版本 '+row.version+'，来自'+row.group],
  [discoverable?'角色已分配':'待分配',discoverable?'pass':'idle',discoverable?'角色范围内可发现，实际权限按任务核验':'当前成员没有此项授权'],
  [!enabled?'已关闭':usable?'已开启':'依赖关闭',!usable?'blocked':'pass',!enabled?'全局已关闭，保留各成员原有选择':!usable?'需先开启 '+list(paused):'系统开关允许此项，成员仍受项目权限限制'],
  [active.length?'本轮声明':'待声明',active.length?'pass':'idle',active.length?'当前回合已声明给 '+list(active):'没有正在声明此项的回合'],
  [row.ready&&usable?'已核验':'待核验',row.ready&&usable?'pass':'idle',row.ready&&usable?(ready.length?list(ready)+' 已通过宿主校验':'本轮调用已通过宿主校验'):'尚无当前回合的宿主校验记录'],
  [seen?({warn:'上次异常',idle:'待核对',pass:'上次回执'})[brief]:'待回执',brief,description]
 ];
}
const shapes={pass:'M4 8l2.5 2.5L12 5',blocked:'M5 8h6',idle:'M8 5v3l2 1',warn:'M8 4v4m0 3v.1'};
export function buildToolSteps(doc,node,row){
 const strip=node('ol','lib-steps'),stages=toolSteps(row);
 strip.setAttribute('aria-label','工具调用路径');
 const last=node('div','lib-last',stages[5][2]),data=stages[5][2];
 const items=stages.map(([name,state,hint],index)=>{
  const item=node('li');
  item.dataset.on=String(state==='pass');
  item.dataset.state=state;
  item.setAttribute('aria-label',(index+1)+'，'+name+'，'+hint);
  item.tabIndex=0;
  const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 16 16');icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<circle cx="8" cy="8" r="7"/><path d="'+shapes[state]+'"/>';
  item.append(icon,node('span','',name));
  item.onpointerenter=item.onfocus=()=>{last.textContent=hint;last.dataset.note='true';};
  item.onpointerleave=item.onblur=event=>{
   if(event?.type==='pointerleave'&&item===doc.activeElement)return;
   const focused=items.find(el=>el!==item&&el===doc.activeElement);
   if(focused){last.textContent=stages[items.indexOf(focused)][2];return;}
   last.textContent=data;delete last.dataset.note;
  };
  return item;
 });
 strip.append(...items);
 return [strip,last];
}
