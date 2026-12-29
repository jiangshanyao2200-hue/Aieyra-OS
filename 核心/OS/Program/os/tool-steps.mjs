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
  ['已登记','pass','接口 v'+row.version+' · '+row.group],
  [discoverable?'已分配':'待分配',discoverable?'pass':'idle',discoverable?'已分配至对应 Agent':'暂无 Agent 持有'],
  [!enabled?'母体暂停':usable?'可调度':'依赖暂停',!usable?'blocked':'pass',!enabled?'Eyra 母体当前暂停此项调度':!usable?'等待前置能力：'+list(paused):'已纳入 Eyra 母体统一调度'],
  [active.length?'已声明':'待声明',active.length?'pass':'idle',active.length?'本轮声明：'+list(active):'本轮未声明'],
  [row.ready&&usable?'已核验':'待核验',row.ready&&usable?'pass':'idle',row.ready&&usable?(ready.length?list(ready)+' 已通过校验':'本轮校验通过'):'尚无校验记录'],
  [seen?({warn:'异常',idle:'待核对',pass:'已回执'})[brief]:'待回执',brief,description]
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
