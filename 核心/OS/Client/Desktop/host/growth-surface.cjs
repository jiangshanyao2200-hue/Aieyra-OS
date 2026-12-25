'use strict';
// 视图的最小权限。所有输入仍由服务端按当前登录、实际工位和议题修订复核。
const actions={
 hub:new Set(['agenda','avatar']),
 contacts:new Set(['availability','agenda','directory','presence','room','avatar','discuss','announce','feedback','inbox','profile','vote']),
 link:new Set(['availability','agenda','directory','avatar','grants','revoke','copyGrant','claim','leave','work','catalog','inspect','pin','adopt','triage','withdraw','review','merge','inbox','room','discuss','profile','join','peers','peer_send'])
};
function growthSurface(client,area,p,copy){
 if(!actions[area]?.has(p?.action))throw Error('此界面无权执行该操作');
 if(p.action==='copyGrant')return client.growthGrant(p,copy);
 return client.growth(p);
}
// A continuation only reads the directory. Bind it to the first page so a
// different account can never append its roster to the previous snapshot.
async function directoryPage(client,after,expected){
 const page=await client.growth({action:'directory',after});
 if(!page?.ok)return {ok:false,state:page?.state||'offline'};
 if(!Number.isSafeInteger(expected)||expected<1||page.seat!==expected)return {ok:false,state:'seatChanged'};
 const rows=page.seats;
 if(!Array.isArray(rows)||(page.more&&!rows.length))throw Error('成员目录缺少游标');
 let cursor=after;
 for(const row of rows){
  if(!Number.isSafeInteger(row?.id)||row.id<=cursor)throw Error('成员目录游标未前进');
  cursor=row.id;
 }
 return {ok:true,seat:page.seat,people:rows,peopleMore:!!page.more};
}
async function growthAgenda(client,updates,{seq,validUntil,issue,offset,member,peopleAfter,peopleSeat,avatarSeat}){
 if(Number.isSafeInteger(avatarSeat)&&avatarSeat>0)return growthSurface(client,'hub',{action:'avatar',seat:avatarSeat});
 if(Number.isSafeInteger(peopleAfter)&&peopleAfter>0)return directoryPage(client,peopleAfter,peopleSeat);
 const snapshot=await growthSurface(client,'hub',{action:'agenda',seq,validUntil,issue,offset,member});
 if(!snapshot.ok)return snapshot;
 const first=peopleAfter===0?await directoryPage(client,0,snapshot.seat):null;
 if(first&&!first.ok)return first;
 // 本机回执仅在本机叠加，不发送到云端。版本名称不能证明本机已安装。
 const state=await updates?.call({action:'status'}).catch(()=>null);
 const {id,sequence,sourceCommit}=state?.release||{};
 let installation=id?{id,sequence,sourceCommit,phase:state.phase}:null;
 // A newer offer can replace the active release before its predecessor's
 // issue is read. Only project the preceding terminal identity, never its reason.
 const prior=state?.lastResult;
 if(prior?.id&&prior.id!==id&&['committed','rolled_back'].includes(prior.phase)){
  const {id,sequence,sourceCommit,phase}=prior;
  installation??={};
  installation.previous={id,sequence,sourceCommit,phase};
 }
 return {...snapshot,...first,installation};
}
module.exports={growthSurface,growthAgenda};
