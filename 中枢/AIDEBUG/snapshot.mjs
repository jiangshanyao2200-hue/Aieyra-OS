import {sameBuild,digestPattern} from './launch-status.mjs';
import {sameSources} from './project-sources.mjs';

export const snapshotSchema='aieyra.hub.desktop/2';
export function snapshotValidity(data,build,identity){
 if(data?.schema!==snapshotSchema)
  return {state:data&&typeof data==='object'&&data.buildId?'expired':'fail',detail:'中枢快照格式已更新或不可读'};
 const checkedAt=data.checkedAt;
 if(!Array.isArray(data.network?.nodes)||!Array.isArray(data.network?.edges)||!data.checkRows||
    !Number.isFinite(Date.parse(checkedAt))||!data.sources||data.collection?.state!=='pass')
  return {state:'fail',detail:'中枢快照缺少完整采集记录'};
 if(identity?.disk?.state==='fail')return {state:'fail',checkedAt,detail:identity.disk.detail};
 if(!sameBuild(data.build,build))return {state:'expired',checkedAt,detail:'已发布快照属于另一构建'};
 if(!identity?.disk||!identity.sources)return {state:'blocked',checkedAt,detail:'无法复核当前工作区或磁盘发布'};
 const {disk,sources}=identity;
 if(disk.state!=='pass')return {state:'blocked',checkedAt,detail:disk.detail};
 if(!sameBuild(disk.build,build)||disk.binarySHA!==data.release?.binarySHA||disk.receiptSHA!==data.release?.receiptSHA)
  return {state:'expired',checkedAt,detail:'磁盘 EXE 或发布收据已更新'};
 if(!digestPattern.test(data.sources.scenario??'')||!sameSources(data.sources,sources))
  return {state:'expired',checkedAt,detail:'工作区资源或回放源码已更新'};
 return {state:'pass',checkedAt,detail:'发布快照已按当前构建与工作区复核'};
}

export function desktopFallback(network,build,snapshot,published){
 const validRows=published?.checkRows&&typeof published.checkRows==='object'&&!Array.isArray(published.checkRows);
 const expired=snapshot.state==='expired'&&published?.schema===snapshotSchema&&Array.isArray(published?.network?.nodes)&&validRows;
 if(expired){
  const eligible=state=>['pass','fail','blocked','expired'].includes(state);
  const checkRows=Object.fromEntries(Object.entries(published.checkRows).filter(([,row])=>eligible(row?.state)).map(([id,row])=>[id,{...row,state:'expired',detail:snapshot.detail}]));
  const nodes=(network.nodes||[]).map(node=>(node.checkIds||[]).some(id=>Object.hasOwn(checkRows,id))?
   {...node,state:'expired',health:'待复验',summary:snapshot.detail}:node);
  const zones=(network.zones||[]).map(zone=>nodes.some(node=>node.zone===zone.id&&node.state==='expired')?{...zone,health:'expired'}:zone);
  return {buildId:build?.build_id,network:{...network,nodes,zones},links:network.edges.length,checkedAt:null,snapshot,checkRows};
 }
 return {buildId:build?.build_id,network,links:network.edges.length,checkedAt:null,snapshot};
}
