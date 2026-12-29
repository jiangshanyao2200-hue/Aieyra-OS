// AI-CHAIN: hub.map -> core.image-service | Observe only the selected project's durable state. | center | center.neural
// Keep order ids and times for reconciliation, never prompts, images or paths.
const awaiting=new Set(['unknown','interrupted','persistence_failed','accounting_failed']);
const done=new Set(['completed','cancelled','failed']);
const underway=new Set(['queued','prepared','submitting','running','cancelling']);
const safe=n=>Number.isSafeInteger(n)&&n>0?n:0;
// Only the exact feed result carries proof. No order or project identifiers
// (or additional enumerable fields) travel with the existing display model.
const verifiedOrders=new WeakMap();
const deliverySteps=['receipt','canvas','original','reopened'];
export function workspaceOperation(orders,now=Date.now()){
 const proof=verifiedOrders.get(orders);
 if(!proof||orders.state!=='已完成'||orders.waiting!==0||orders.active!==0||
    orders.delivery?.stage!==proof.stage||!safe(now))return null;
 const {startedAt,stage}=proof;
 if(startedAt>now||now-startedAt>=15*60_000||stage==='recycled'||stage==='detached')return null;
 const count=stage==='reopened'?4:stage==='saved'?3:stage==='original'?2:1;
 const result={scenario:'workspace.delivery',startedAt,at:now,observed:deliverySteps.slice(0,count)};
 if(stage==='snapshot'||stage==='mismatch')result.failed='canvas';
 if(stage==='original')result.failed='original';
 return result;
}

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
function attachDelivery(packet,row,projectId){
 if(!row||row.state!=='completed')return;
 const d=packet?.projectId===projectId?packet.delivery:null;
 row.receiptAt=0;
 if(!d||d.id!==row.id||d.changed!==row.at||typeof d.stage!=='string'||!Object.hasOwn(stages,d.stage)){
  delete row.delivery;
  return;
 }
 row.delivery={stage:d.stage,iris:d.iris===true,otherVersion:d.otherVersion===true};
 // The display can fall back to job.started for legacy rows. An operation
 // requires an explicit changed time on the completed job in this same read.
 if(typeof projectId!=='string'||!projectId.trim()||typeof d.id!=='string'||!safe(d.changed)||!Array.isArray(packet.jobs)||
    d.projectId!==undefined&&d.projectId!==projectId)return;
 let found=false;
 for(const job of packet.jobs){
  if(job?.id!==row.id)continue;
  if(found||job.state!=='completed'||job.changed!==d.changed||
     job.projectId!==undefined&&job.projectId!==projectId)return;
  found=true;
 }
 if(found)row.receiptAt=d.changed;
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
  const receiptAt=value.delivery&&last.receiptAt||0;
  const key=JSON.stringify(value)+'/'+receiptAt;
  if(presented!==key){
   presented=key;
   if(receiptAt)verifiedOrders.set(value,{startedAt:receiptAt,stage:value.delivery.stage});
   changed(value,announce);
  }
 }
 function newerTerminal(a,b){
  if(!b)return true;
  if(a.id===b.id)return a.at>=b.at;
  if(a.at!==b.at)return a.at>b.at;
  if(a.started!==b.started)return a.started>b.started;
  return a.id.localeCompare(b.id)>0;
 }
 function put(job){
  if(!job?.id||!/^canvas-[a-z0-9][a-z0-9_-]{0,82}$/.test(job.id)||job.projectId&&job.projectId!==projectId)return;
  const {id,state}=job,started=safe(job.started),at=safe(job.changed)||started;
  const old=unresolved.get(id)||recent.get(id);
  if(!done.has(state)&&!awaiting.has(state)&&!underway.has(state))return;
  // Terminal orders never regress back to running/unknown on late or retried receipts;
  // completed orders never regress to failed/cancelled.
  if(old){
   if(done.has(old.state)&&!done.has(state))return;
   if(old.state==='completed'&&state!=='completed')return;
   if(old.at>at)return;
  }
  const row={id,state,at,started:started||old?.started||0};
  if(old?.delivery&&old.at===at&&old.state===state){
   row.delivery=old.delivery;row.receiptAt=old.receiptAt;
  }
  if(!done.has(state)){
   recent.delete(id);
   unresolved.set(id,row);
  }else{
   unresolved.delete(id);
   recent.delete(id);recent.set(id,row);
   if(recent.size>128)recent.delete(recent.keys().next().value);
   if(newerTerminal(row,last))last=row;
  }
 }
 // Coalesce concurrent saves. A stale read must never attach its result
 // to a different order, project or newly opened copy of the map.
 async function verify(source){
  if(backlog){dirty=true;return;}
  if(blocked&&source)return start();
  if(!source||source!==projectId||last?.state!=='completed')return;
  if(checking){again=true;return;}
  checking=true;
  const ticket=epoch;
  do{
   again=false;
   const wanted=last;
   let value,failed=false;
   try{value=await read();}catch{failed=true;}
   if(ticket!==epoch)return;
   if(!failed&&wanted===last&&last?.state==='completed'){
    attachDelivery(value,last,source);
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
   if(last!==previous&&last?.state==='completed'&&!last.delivery)void verify(source);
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
    attachDelivery(value,last,projectId);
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
