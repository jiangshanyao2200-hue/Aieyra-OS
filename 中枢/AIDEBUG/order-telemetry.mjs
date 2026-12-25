// AI-CHAIN: hub.map -> core.image-service | Observe only the selected project's durable state. | center | center.neural
// Keep order ids and times for reconciliation, never prompts, images or paths.
const awaiting=new Set(['unknown','interrupted','persistence_failed','accounting_failed']);
const done=new Set(['completed','cancelled','failed']);
const underway=new Set(['queued','prepared','submitting','running','cancelling']);
const safe=n=>Number.isSafeInteger(n)&&n>0?n:0;

// Only these bounded facts may cross into the display. The service owns its
// terminal status. A separate observation owns the saved canvas and file.
const stages={
 receipt:['仅有完成回执','未核实落位和原图','quiet',35],
 snapshot:['画布读取失败','服务已返回，无法核实保存结果','bad',92],
 unplaced:['落位待确认','已出图，画布存档中还没有这张图','watch',85],
 mismatch:['作品版本不符','回执与画布中的版本没有对应上','bad',94],
 original:['原图未通过核对','已记录落位，原图缺失、损坏或不可读','bad',94],
 saved:['画布已保存','已读回对应版本和原图','good',35],
 reopened:['重开已核实','在原项目重开后已核对版本和原图','good',36],
 recycled:['已移入回收站','原订单仍然保留','quiet',21],
 detached:['原落点已移除','保留原回执，不重复投放','quiet',21]
};
export function deliveryView(orders){
 if(orders?.state!=='已完成')return null;
 const d=orders.delivery,stage=Object.hasOwn(stages,d?.stage)?d.stage:'receipt';
 const [title,hint,tone,rank]=stages[stage],checked=stage==='saved'||stage==='reopened';
 return {title,hint:checked&&d?.otherVersion?'原图已核，正显示其他版本':hint,tone,rank,stage,
  iris:d?.iris===true,checked,otherVersion:checked&&d?.otherVersion===true};
}
// A provider receipt can precede a saved image. A check mark is reserved
// for a read-back of the corresponding canvas revision and original.
export function orderBadge(orders){
 const d=deliveryView(orders);
 if(!d||d.checked)return orders?.state||'';
 if(d.stage==='recycled'||d.stage==='detached')return '已移出';
 return d.tone==='bad'?'验图异常':'等待核对';
}
function safeDelivery(d,row){
 if(!row||row.state!=='completed'||!d||d.id!==row.id||d.changed!==row.at||typeof d.stage!=='string'||!Object.hasOwn(stages,d.stage))return;
 return {stage:d.stage,iris:d.iris===true,otherVersion:d.otherVersion===true};
}
export function createOrderFeed(read,changed){
 let checking=false,again=false,dirty=false;
 let epoch=0,projectId='',backlog=null,last,blocked=false;
 const unresolved=new Map(),recent=new Map();
 let presented=null;
 function clear(){projectId='';last=null;unresolved.clear();recent.clear();blocked=false;}
 function send(announce){
  let waiting=0;
  for(const r of unresolved.values())if(awaiting.has(r.state))waiting++;
  const active=unresolved.size-waiting;
  const state=blocked?'记录待核验':waiting?'等待核对':active?'进行中':
   last?.state==='completed'?'已完成':last?.state==='cancelled'?'已取消':last?.state==='failed'?'失败':'';
  const value={state,waiting,active};
  if(state==='失败'&&last.at)value.failedAt=last.at;
  if(state==='已完成'&&last?.delivery)value.delivery=last.delivery;
  const key=JSON.stringify(value);
  if(presented!==key){presented=key;changed(value,announce);}
 }
 function put(job){
  if(!job?.id||!/^canvas-[a-z0-9][a-z0-9_-]{0,82}$/.test(job.id)||job.projectId&&job.projectId!==projectId)return;
  const {id,state}=job,at=safe(job.changed)||safe(job.started);
  const old=unresolved.get(id)||recent.get(id);
  if(!done.has(state)&&!awaiting.has(state)&&!underway.has(state))return;
  if(old&&(old.at>at||old.at===at&&done.has(old.state)&&!done.has(state)))return;
  const row={id,state,at};
  if(old?.delivery&&old.at===at&&old.state===state)row.delivery=old.delivery;
  if(!done.has(state)){
   recent.delete(id);
   unresolved.set(id,row);
  }else{
   unresolved.delete(id);
   recent.delete(id);recent.set(id,row);
   if(recent.size>128)recent.delete(recent.keys().next().value);
   if(!last||last.at<=at)last=row;
  }
 }
 // Coalesce concurrent saves. A stale read must never attach its result
 // to a different order, project or newly opened copy of the map.
 async function verify(source){
  if(backlog){dirty=true;return;}
  if(!source||source!==projectId||last?.state!=='completed')return;
  if(checking){again=true;return;}
  checking=true;
  const ticket=epoch;
  do{
   again=false;
   const wanted=last;
   let value;
   try{value=await read();}catch{}
   if(ticket!==epoch)return;
   if(wanted===last&&last?.state==='completed'){
    const proof=value?.projectId===source?safeDelivery(value.delivery,last):undefined;
    if(proof)last.delivery=proof;
    else delete last.delivery;
    send(true);
   }
  }while(again);
  checking=false;
 }
 function event({projectId:source,job}={}){
  if(backlog){
   if(source&&job?.id&&(!job.projectId||source===job.projectId))backlog.push({source,id:job.id,state:job.state,changed:job.changed,started:job.started});
  }else if(source&&source===projectId){
   const previous=last;put(job);send(true);
   if(last!==previous&&last?.state==='completed'&&job?.output)void verify(source);
  }
 }
 function stop(){epoch++;clear();backlog=null;presented=null;checking=again=dirty=false;}
 async function start(){
  stop();
  const ticket=epoch;
  backlog=[];
  send(false);
  try{
   const value=await read();
   if(ticket!==epoch)return;
   if(!Array.isArray(value?.jobs))throw Error('unavailable');
   if(value.projectId){
    projectId=value.projectId;
    for(const job of value.jobs)put(job);
    const proof=safeDelivery(value.delivery,last);
    if(proof)last.delivery=proof;
    for(const job of backlog)if(job.source===projectId){
     put(job);
     if(last?.id===job.id&&last.state==='completed'&&!last.delivery)dirty=true;
    }
   }
  }catch{
   if(ticket!==epoch)return;
   clear();blocked=true;
  }
  backlog=null;send(false);
  if(dirty&&projectId)void verify(projectId);
 }
 return {event,stop,start,verify};
}
