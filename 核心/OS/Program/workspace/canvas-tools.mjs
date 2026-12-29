// AI-CHAIN: workspace.artist -> workspace.canvas | Only a number shown for this turn may be used. Bind again after inference and on dispatch.
import {domainId,cardSize,getVersion,getCard,getGroup,layoutFolder,fitContainer,makeFolder,moveInto,dissolve,placeCopy,
  connectCards,disconnectCards,linkConflict,reference,restoreCards,binFolders,adjacentSlot,imageScale,removeFromGroup} from './scene.mjs';
import {irisScene,arrange,currentTargets,removePictures} from './image-workflow.mjs';
import {containerSize} from './mosaic.mjs';
import {cardAddress} from './address.mjs';

const operations=new Set(["focus","fit","select","info","group","grid","ungroup","add_to","dissolve","arrange","move","resize","rename","link","unlink","duplicate","remove","restore","version","prompt","grade","comment","archive","template","delete"]);
const changed=()=>Error('图片、容器或位置已变化，请重新查看画布');
const check=(value,reason='请核对图片编号、容器编号和操作内容')=>{if(!value)throw Error(reason);};
export function irisBin(scene){
  const foreign=new Set(scene.folders.filter(f=>f.domainId!==domainId).map(f=>f.containerId));
  for(const {folder,card} of scene.bin||[])if(folder&&(folder.domainId!==domainId||card.domainId!==domainId))foreign.add(folder.containerId);
  return (scene.bin||[]).filter(({card,folder})=>card.domainId===domainId&&(!folder||!foreign.has(folder.containerId)));
}
export function canvasIndex(scene,restoring=false){
  const s=irisScene(scene),index=new Map(),cards=new Map(s.placements.map(p=>[p.placementId,p]));
  for(const card of s.placements)index.set(cardAddress(s,card),card);
  for(const f of s.folders)if(f.ids.every(id=>cards.has(id)))index.set(cardAddress(s,f),f);
  const bin=irisBin(scene);
  for(const {card} of bin)index.set(cardAddress(s,card),card);
  if(restoring)for(const f of binFolders(bin).values())index.set(cardAddress(s,f),f);
  return index;
}

// Stable scalar sequence, kept local. Include members and both ends of a
// relationship. A stale response must not silently address a replacement.
export function canvasBinding(s,act,allowed){
  const {operation:op,targets,destination}=act;
  check(operations.has(op)&&Array.isArray(targets)&&targets.length<=48&&
    (op==='fit'?targets.length===0:targets.length>0)&&new Set(targets).size===targets.length);
  const index=canvasIndex(s,op==='restore'),list=[...targets,...(destination?[destination]:[])];
  const rows=list.map(code=>{
    const p=index.get(code);
    check(p&&(!allowed||allowed.has(code))&&/^[AC]-\d{3,12}$/.test(code));
    return p;
  });
  check(!destination||!targets.includes(destination));
  const cards=new Map(s.placements.map(p=>[p.placementId,p]));
  const member=p=>{
    if(!p)throw changed();
    const v=getVersion(s,p);
    if(!v)throw changed();
    return [p.placementId,p.artifactId,p.containerId,p.x,p.y,p.imageScale,p.activeVersionId,v.file,
      s.artifacts[p.artifactId].name,v.grade,v.comment,v.promptDraft,cards.has(p.placementId)];
  };
  const group=f=>f&&[f.containerId,f.x,f.y,f.width,f.height,f.name,f.size,f.ids.map(id=>member(cards.get(id)))];
  const removed=op==='restore'?new Map(irisBin(s).map(row=>[row.card.placementId,row])):null;
  const state=rows.map(p=>{
    if(!removed)return p.ids?group(p):[member(p),p.containerId&&getGroup(s,p.containerId)?.ids];
    const entries=(p.ids||[p.placementId]).map(id=>{
      const row=removed.get(id);
      check(row,'这个编号已不在画布回收站');
      return [member(row.card),row.folder];
    });
    return [entries,group(getGroup(s,removed.get(p.ids?.[0]||p.placementId).folder?.containerId))];
  });
  const affected=new Set(rows.flatMap(p=>p.ids?[p.containerId,...p.ids]:[p.placementId]));
  const links=(s.links||[]).filter(e=>affected.has(e.from)||affected.has(e.to)).map(e=>[e.from,e.to,e.fromSide,e.toSide]);
  // A member's visible socket belongs to its frame. The card ID alone
  // cannot validate a delayed connect/disconnect after resizing that frame.
  const frames=op==='link'||op==='unlink'?rows.map(p=>{
    if(p.ids||!p.containerId)return null;
    const f=getGroup(s,p.containerId);
    if(!f)throw changed();
    return [f.containerId,f.x,f.y,f.width,f.height,f.ids];
  }):null;
  const stamp=JSON.stringify([s.projectId,state,links,s.selected,frames]);
  return {rows,stamp};
}

function move(s,p,dest,side){
  check(['left','right','above','below'].includes(side));
  const anchor=dest.containerId&&!dest.ids?getGroup(s,dest.containerId):dest;
  check(anchor&&anchor!==p);
  check(!anchor.ids?.includes(p.placementId)||anchor.ids.length>1,'移出后容器将为空，请改选其他参照');
  if(!p.ids)removeFromGroup(s,p);
  const {x,y}=adjacentSlot(s,p,anchor,side);
  check(Math.abs(x)<=1e6&&Math.abs(y)<=1e6);
  Object.assign(p,{x,y});
  if(p.ids)layoutFolder(s,p);
}
export async function runCanvas(ctx,result){
  const {action:a,stamp}=result,s=ctx.scene;
  const {operation:op,targets,destination,side,scale}=a;
  if(ctx.busy||ctx.gallery?.moving||ctx.artist?.moving||ctx.suspended||ctx.active?.()===false)throw changed();
  const binding=canvasBinding(s,a);
  if(stamp!==binding.stamp)throw changed();
  const rows=binding.rows,dest=destination?rows.pop():null,[p]=rows;
  const ids=rows.flatMap(r=>r.ids||[r.placementId]);
  const text=typeof a.value==='string'?a.value.trim():'';
  const name=targets.join('、'),single=rows.length===1,images=rows.every(r=>!r.ids);
  check(new Set(ids).size===ids.length&&ids.every(id=>!!getCard(s,id)!==(op==='restore')));
  check((op==='add_to'||op==='move')===!!dest&&(!dest||dest.ids||s.placements.includes(dest)));
  if(!['select','grid','group','ungroup','add_to','duplicate','remove','restore','link','unlink','fit'].includes(op))check(single);
  if(['group','grid','ungroup','add_to','grade','comment','prompt','delete','info','version','template'].includes(op))check(images);
  if(op==='fit'){ctx.fit();return '已适应全画布。';}
  if(op==='focus'){
    if(p.ids)ctx.gallery.frameContainer(p);else ctx.locate(reference(s,p));
    return '已定位到 '+name+'。';
  }
  if(op==='grid'||op==='ungroup')return arrange(ctx,currentTargets(s,ids),op)+' '+name;
  if(op==='archive'){await ctx.library.archive(p);return '已打开 '+name+' 的角色归档窗口，请核对后保存。';}
  if(['info','template','delete'].includes(op)){
    const library=await import('./image-library.mjs');
    if(ctx.scene!==s||canvasBinding(s,a).stamp!==stamp||ctx.suspended||ctx.busy)throw changed();
    if(op==='info')library.pictureInfo(ctx,p);
    if(op==='template')library.editTemplate(ctx,null,p,text||undefined);
    if(op==='delete')library.confirmFileRemoval(ctx,p,()=>ctx.scene===s&&canvasBinding(s,a).stamp===stamp);
    return '已打开 '+name+({info:' 的图片信息。',template:' 的模板，请核对后保存。',delete:' 的删除确认，文件尚未删除。'})[op];
  }
  if(['grade','comment','prompt'].includes(op)){
    check(text&&text.length<=24000);
    ctx.feedback(p,p.activeVersionId,op==='prompt'?'promptDraft':op,text);
    return '已更新 '+name+' 的'+({grade:'满意度',comment:'评价',prompt:'提示词草稿'})[op]+'。';
  }
  if(op==='remove'){
    removePictures(ctx,ids);
    return '已将 '+name+' 移入画布回收站，保留原文件。';
  }
  let reveal;
  const reply=ctx.change(()=>{
    switch(op){
      case 'select':s.selected=ids;return '已选中 '+name+'。';
      case 'group':{
        check(ids.length>=2&&text.length<=96);
        const f=makeFolder(s,ids,text||'图片容器 '+(s.containerSerial+1));s.selected=ids;reveal=f;
        return '已将 '+name+' 放入新容器 '+cardAddress(s,f)+'。';
      }
      case 'add_to':check(dest?.ids);moveInto(s,dest,ids);fitContainer(s,dest);reveal=dest;return '已将 '+name+' 放入 '+destination+'。';
      case 'dissolve':check(p.ids);dissolve(s,p);return '已解散 '+name+'，保留全部图片。';
      case 'arrange':check(p.ids);delete p.size;layoutFolder(s,p);return '已自动排列 '+name+'。';
      case 'move':move(s,p,dest,side);return '已将 '+name+' 移到 '+destination+({left:' 左侧',right:' 右侧',above:' 上方',below:' 下方'})[side]+'。';
      case 'resize':{
        if(scale!==undefined)check(Number.isFinite(scale)&&scale>=.1&&scale<=8);
        if(p.ids){
          p.size=scale?containerSize(p.width*scale,p.height*scale):containerSize(a.width,a.height);
          layoutFolder(s,p);fitContainer(s,p);reveal=p;
        }else{
          check(scale&&!p.containerId,'请调整所在容器，或先把图片移出容器');
          p.imageScale=imageScale(imageScale(p.imageScale)*scale);
        }
        const b=cardSize(s,p);
        return '已调整 '+name+'，当前大小 '+Math.round(b.width)+' × '+Math.round(b.height)+'。';
      }
      case 'rename':check(text&&text.length<=96);if(p.ids)p.name=text;else Object.assign(s.artifacts[p.artifactId],{name:text,canvasLabel:text});return '已重命名 '+name+'。';
      case 'link':case 'unlink':{
        check(rows.length===2);
        const [from,to]=rows.map(row=>row.placementId||row.containerId);
        check(linkConflict(s,from,to)!=='siblings',op==='link'?'同一容器内的图片无需连线':'同一容器内不显示连线，请先将图片移出容器再断开');
        check(op==='link'?connectCards(s,from,to):disconnectCards(s,from,to)||disconnectCards(s,to,from),'连线状态没有变化');
        return (op==='link'?'已连接 ':'已断开 ')+name+'。';
      }
      case 'duplicate':{
        const copies=placeCopy(s,ids.map(id=>reference(s,getCard(s,id))),{x:p.x+cardSize(s,p).width+24,y:p.y},false,domainId);
        const copy=p.ids&&single?makeFolder(s,copies,p.name+' 副本'):null;
        s.selected=copies;
        return '已复制为 '+(copy?cardAddress(s,copy):copies.map(id=>cardAddress(s,getCard(s,id))).join('、'))+'。';
      }
      case 'restore':{
        restoreCards(s,ids);
        if(single&&p.ids)reveal=getGroup(s,p.containerId);
        return '已恢复 '+name+'，共 '+ids.length+' 张。';
      }
      case 'version':{
        check(getVersion(s,p,text)&&/^v[1-9]\d*$/.test(text));
        p.activeVersionId=p.pinnedVersionId=text;
        if(p.containerId)layoutFolder(s,getGroup(s,p.containerId));
        return '已将 '+name+' 切换到 '+text+'。';
      }
      default:throw changed();
    }
  });
  // A free position can be beyond the old viewport, especially with chat open.
  if(reveal&&s===ctx.scene&&!ctx.suspended)ctx.gallery?.frameContainer?.(reveal);
  return reply;
}
