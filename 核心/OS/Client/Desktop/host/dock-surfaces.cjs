'use strict';

// The board lives in index.html while docked. A hidden former tear-off can
// still have its own id, so placement alone cannot identify the active page.
function inlineState(row,win,home,page,id){
 if(row.detached)return {...row,docked:false};
 const active=[id,id+'-view',id+'-module-view'].includes(page)&&!!win&&!win.isDestroyed()&&win.webContents===home&&
  !home.isDestroyed()&&!home.isCrashed()&&!home.isLoadingMainFrame()&&win.isVisible()&&!win.isMinimized();
 return {detached:false,docked:active,visible:active,parked:false,...active&&{web_contents_id:home.id}};
}
const hubState=(row,win,home,page)=>inlineState(row,win,home,page,'hub');

function resolveSurface(module,{modules,home,win,extensions,browser}){
 const row=modules?.[module];
 const docked=!!row?.visible&&!row.detached&&row.web_contents_id===home?.id;
 const target=module==='browser'?browser?.captureTarget():null;
 const surface=target?.surface||(docked||module==='home'?home:extensions.contents(module));
 const contents=target?.contents||surface;
 const owner=target?.owner||(row?.detached?extensions.window(module):win);
 if(!row?.web_contents_id||row.starting||['hub','code','workspace'].includes(module)&&!row.visible||!surface||row.web_contents_id!==surface.id||
    !contents||surface.isDestroyed()||contents.isDestroyed()||contents.isCrashed()||contents.isLoadingMainFrame()||
    !owner||owner.isDestroyed()||!contents.getURL())throw Error('请先打开目标程序并等待页面就绪');
 return {surface,contents,owner,detached:!!row.detached,docked:module!=='home'&&docked,url:contents.getURL(),identity:target?.identity,ready:target?.ready};
}

function assertCurrent(view,current){
 if(view.contents.isDestroyed()||view.surface!==current.surface||view.contents!==current.contents||
    view.identity!==current.identity||view.owner!==current.owner||view.url!==current.url||
    view.docked!==current.docked||view.detached!==current.detached)throw Error('操作期间程序页面已变化');
}

function hubHealth(data,build){
 const nodes=data.network.nodes,rows=Object.values(data.checkRows||{});
 const count=state=>rows.filter(row=>row.state===state).length;
 const passed=rows.length?count('pass'):data.passed??0,failed=rows.length?count('fail'):data.failed??0;
 const expired=count('expired'),blocked=count('blocked'),broken=count('broken');
 const registered=new Set(nodes.flatMap(n=>n.checkIds||[])).size;
 const unknown=Math.max(0,(rows.length||registered)-passed-failed-expired-blocked-broken-count('na'));
 const observedChecks=passed+failed,incidents=failed+broken+(data.mapIssues||0);
 const id=build?.build_id||'',snapshotId=data.build?.build_id||'',state=data.snapshot?.state||'unknown';
 return {ok:true,module:'hub',source:'desktop-network',observedAt:data.checkedAt||new Date().toISOString(),
  telemetry:data.telemetry||null,...(data.journalStats?{runtimeErrors:data.journalStats}:{}),items:nodes.map(({id,state})=>({id,state,...data.telemetry?.nodeIds.includes(id)&&{runtime:data.telemetry.state}})),situation:{observedChecks,passed,failed,expired,unknown,blocked,broken,incidents},
  build:{id,snapshotId,sourceDigest:build?.source_digest||'',runtimeDigest:build?.runtime_digest||'',
   aligned:!!id&&id===snapshotId&&state==='pass'&&build?.source_digest===data.build?.source_digest&&build?.runtime_digest===data.build?.runtime_digest,
   state,detail:data.snapshot?.detail||''}};
}

async function waitForPage(read,reason,timeout=8000){
 const until=Date.now()+timeout;
 do{
  const value=await read();
  if(value)return value;
  await new Promise(done=>setTimeout(done,50));
 }while(Date.now()<until);
 throw Error(reason);
}
module.exports={inlineState,hubState,resolveSurface,assertCurrent,hubHealth,waitForPage};
