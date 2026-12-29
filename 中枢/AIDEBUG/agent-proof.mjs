// AI-CHAIN: hub.agent-bridge -> core.rpc | 每条工具链独立绑定构建、角色、会话和界面观察
import {createHash} from 'node:crypto';

export const reference=(run,value)=>typeof value==='string'&&value.length?
 createHash('sha256').update(run+'\0'+value).digest('hex').slice(0,24):null;
const present=v=>typeof v==='string'&&v.trim().length>0;
const visibleRoles=new Set(['core','center','iris','link','workstation']);
const routes={core:'home/home',workstation:'home/home',executor:'code/project',workspace:'code/project',
 iris:'workspace/canvas',center:'hub/program',center_lab:'hub/program'};
const tools={
 core:'glob_files',center:'center_map_query',center_lab:'center_diff_evidence',link:'link_query',
 workstation:'work_computer',executor:'project_map',workspace:'project_map',iris:'iris_canvas',
 settings:'work_computer',browser:'browser',operations:'operations_canvas'
};

// An offered operation can depend on the project. Re-check the read-only
// observer and canvas boundary instead of equating grants with tool names.
export function authorized(id,offered){
 if(!Object.hasOwn(tools,id)||!Array.isArray(offered)||!offered.includes(tools[id]))return false;
 if(id==='workspace'&&offered.some(t=>['edit_file','apply_patch','terminal','exec_command','write_stdin'].includes(t)))return false;
 return id!=='iris'||offered.every(t=>['iris_canvas','iris_image'].includes(t));
}

export function boardVisible(view,target,build){
 return !!target&&!!build&&view?.build===build&&view.view==='hub-view'&&view.selected===target&&
  view.detail===true&&view.detailCard?.id===target&&present(view.detailCard.title)&&view.visibleNodes>0;
}

const linkStates={before:'idle',working:'working',after:'idle'};
export function linkSeatVisible(view,step,build,owner){
 return view?.ok===true&&view.module==='link'&&view.program==='link'&&view.visible===true&&
  present(build)&&view.build===build&&Number.isSafeInteger(view.contents_id)&&view.contents_id>0&&
  (owner===undefined||view.contents_id===owner)&&Object.hasOwn(linkStates,step)&&view.state===linkStates[step];
}

// Before/after PNG differences can be a clock or spinner. Only a semantic
// readback establishes a UI outcome. Other roles are explicitly surface-only.
export function reviewProgramProof({build,run,expected,rows}){
 const counts=new Map();
 const increment=(key,value)=>{
  if(!present(value))return;
  const field=key+':'+value;
  counts.set(field,(counts.get(field)||0)+1);
 };
 const owners={center_lab:['center','center_delegate'],workstation:['core','delegate_task'],executor:['workspace','toolbox']};
 for(const row of rows){
  for(const key of ['id','sessionRef','requestRef','turnId','callId','receiptTurnId']){
   increment(key==='receiptTurnId'?'turnId':key,row[key]);
  }
  for(const key of ['sendCall','resultCall','openCall'])increment('callId',row.delegation?.[key]);
  for(const key of ['issued','acceptedOn','returnedOn','opened'])increment('turnId',row.delegation?.[key]);
  if(row.id==='browser'){
   increment('callId',row.navigation?.callId);
   increment('turnId',row.navigation?.receiptTurnId);
  }
 }
 const checks=expected.map(id=>{
  const row=rows.find(r=>r.id===id)||{},missing=[];
  const require=(valid,reason)=>{if(!valid)missing.push(reason);};
  const valid=(kind,token)=>present(token)&&counts.get(kind+':'+token)===1;
  const unique=key=>valid(key==='receiptTurnId'?'turnId':key,row[key]);
  require(unique('id'),'identity');
  require(present(build)&&row.build===build&&present(run)&&row.run===run,'run');
  require(row.open===true&&row.module+'/'+row.scope===(routes[id]||id+'/program'),'surface');
  require(unique('sessionRef')&&row.sessionRef===row.confirmedRef,'session');
  require(row.read===true&&unique('requestRef')&&unique('turnId'),'request');
  require(row.authorized===true&&Object.hasOwn(tools,id)&&row.tool===tools[id],'permission');
  const nav=row.navigation;
  // Navi opens its own tab first. The receipt for that call carries the next
  // tool request. Retain both turns so neither can be reused by another role.
  if(id==='browser'){
   require(nav?.issuedOn===row.turnId&&valid('callId',nav?.callId)&&nav.receiptId===nav.callId&&
    valid('turnId',nav.receiptTurnId)&&nav.served===true&&nav.title===true,'navigation');
   require(row.tabCountMatched===true&&row.count===1&&row.localTabMatched===true,'tab-count');
  }else require(!nav,'unexpected-navigation');
  require(row.toolOK===true&&unique('callId')&&row.issuedOn===(id==='browser'?nav?.receiptTurnId:row.turnId),'tool');
  if(id==='iris'){
   require(row.receipt==='canvas-commit'&&row.ackId===row.turnId&&Array.isArray(row.numbers)&&
    row.numbers.join(',')==='A-001,A-002,C-001','receipt');
  }else{
   require(row.receiptId===row.callId&&unique('receiptTurnId')&&row.ackId===row.receiptTurnId,'receipt');
  }
  if(Object.hasOwn(owners,id)){
   const [owner,tool]=owners[id],a=row.delegation;
   require(a?.owner===owner&&a.tool===tool&&a.verified===true&&present(a.parentRef)&&
    a.parentRef===rows.find(o=>o.id===owner)?.sessionRef&&a.ack===a.returnedOn&&
    Number.isSafeInteger(row.generation)&&row.generation>0&&a.generation===row.generation&&
    [a.sendCall,a.resultCall].every(v=>valid('callId',v))&&
    [a.issued,a.acceptedOn,a.returnedOn].every(v=>valid('turnId',v))&&
    (id!=='executor'||valid('turnId',a.opened)&&valid('callId',a.openCall)),'delegation');
  }else require(!row.delegation,'unexpected-delegation');
  require(row.response===true&&row.confirmed===true,'confirmation');
  require(['before','working','after'].every(k=>row[k]?.name===id+'-'+k+'.png'&&/^[a-f0-9]{64}$/.test(row[k]?.sha256)),'frames');
  const observed=row.visibleResult===true&&
   (id!=='link'||Object.entries(linkStates).every(([step,state])=>row.seatStates?.[step]===state))&&
   (id!=='workstation'||row.delegation?.parentReplyVisible===true);
  if(visibleRoles.has(id))require(observed,'ui-result');
  return {id,missing,ui:visibleRoles.has(id)?observed?'observed':'missing':'surface-only'};
 });
 const gaps=checks.filter(x=>x.missing.length);
 const passed=expected.length>0&&expected.length===new Set(expected).size&&rows.length===expected.length&&!gaps.length;
 const surfaceOnly=checks.filter(x=>x.ui==='surface-only').map(x=>x.id);
 return {passed,gaps,surfaceOnly,uiObserved:checks.filter(x=>x.ui==='observed'&&!x.missing.length).map(x=>x.id),
  fullyObserved:passed&&!surfaceOnly.length};
}
