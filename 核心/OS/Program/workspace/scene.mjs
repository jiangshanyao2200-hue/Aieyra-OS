// AI-CHAIN: workspace.canvas -> lib.canvas | Public numbers stay stable. Internal positions are only used for layout and historical order checks.
import {gridAt,gridPoint,artQuery,cardAddress,codeOf} from './address.mjs';
export {cell,gridAt,gridPoint} from './address.mjs';
import {containerGrid} from './mosaic.mjs';
export {containerGrid};
import {artistId as domainId} from './artist-identity.mjs';
export {domainId};
export const uid=prefix=>prefix+'-'+crypto.randomUUID();

export function createScene(projectId){
  return {canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},history:[],
    expert:{id:domainId,x:184,y:174,open:false},artifacts:{},folders:[],placements:[],
    drafts:{},reference:null,selected:[],jobs:[],placed:{},model:null,serial:0,containerSerial:0,reservedNumbers:{}};
}
export const getCard=(s,id)=>s.placements.find(p=>p.placementId===id);
export const getGroup=(s,id)=>s.folders.find(f=>f.containerId===id);
export function getVersion(s,p,id){
  return s.artifacts[p?.artifactId]?.versions.find(v=>v.versionId===(id||p.activeVersionId));
}
// Each placement owns one display scale. Recalculate the ratio from the
// active decoded image on every revision, never from the rounded preview.
export const imageScale=n=>Number.isFinite(n)?Math.min(8,Math.max(.5,n)):1;
export function pictureSize(media,scale){
  const valid=Number.isFinite(media?.width)&&media.width>0&&Number.isFinite(media.height)&&media.height>0;
  const w=valid?media.width:186,h=valid?media.height:170;
  const unit=Math.min(Math.sqrt(186*168/(w*h)),258/w,240/h)*imageScale(scale);
  const width=w*unit,pictureHeight=h*unit;
  return {width,pictureHeight,height:pictureHeight};

}
// Tile sizes are derived data. Old snapshots and undo entries need no duplicate geometry.
const measured=new WeakMap();
export function cardSize(s,p){
  if(!p.artifactId)return {width:p.width||186,height:p.height||192};
  const f=p.containerId&&getGroup(s,p.containerId);
  if(f){
    if(!measured.has(p))layoutFolder(s,f);
    const tile=measured.get(p);
    if(tile)return {width:tile.width,height:tile.height,pictureHeight:tile.height};
  }
  return pictureSize(getVersion(s,p),p.containerId?1:p.imageScale);
}
export function updateCoordinates(s){
  for(const p of s.placements)p.coordRef=gridAt(p);
  for(const f of s.folders)f.coordRef=gridAt(f);
}
export const underway=j=>['queued','submitting','prepared','cancelling','running'].includes(j.state);
export const uncertain=j=>!j.output&&['unknown','persistence_failed','accounting_failed'].includes(j.state);
export const visibleJob=(s,j)=>!j.recordUnavailable&&!j.output&&(underway(j)||uncertain(j)&&!s.ignored?.[j.id]);
// Keep the original receipt in the coordinate it was issued in. Only the
// display/placement slot follows the artist, including after a restart.
export function drawingFrame(size){
  const parsed=/^(\d{3,4})x(\d{3,4})$/.exec(size);
  if(!parsed)return {width:186,height:192};
  const width=Number(parsed[1]),height=Number(parsed[2]);
  return pictureSize({width,height});
}
// Never alter the paid request or its stored world position. A pointer
// release can arrive just after the order has become a real placement.
export function moveDrawing(s,id,{x,y}){
  if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  const card=getCard(s,s.placed?.[id]?.placementId);
  if(card){
    if(card.containerId)return false;
    Object.assign(card,{x,y,coordRef:gridAt({x,y})});return true;
  }
  const job=s.jobs.find(row=>row.id===id);
  if(!job||job.reference&&!job.independent||!visibleJob(s,job))return false;
  (s.drawingPositions??={})[id]={x,y};return true;
}
export function resultPoint(s,j){
  const moved=s.drawingPositions?.[j.id];
  const p=Number.isFinite(moved?.x)&&Number.isFinite(moved?.y)?moved:j.position;
  if(!Number.isFinite(p?.x)||!Number.isFinite(p.y))return null;
  const relative=Number.isFinite(p.origin?.x)&&Number.isFinite(p.origin.y);
  const x=p.x+(relative?s.expert.x-p.origin.x:0),y=p.y+(relative?s.expert.y-p.origin.y:0);
  return Number.isFinite(x)&&Number.isFinite(y)?{x,y,domainId}:null;
}
export function reservations(s){
  const rows=[];
  for(const j of s.jobs||[]){
    if(j.reference&&!j.independent||!visibleJob(s,j))continue;
    const p=resultPoint(s,j);
    if(p)rows.push({...p,...drawingFrame(j.size)});
  }
  return rows;
}
// Preserve the original grid for small images and reserve the full extent
// of larger placements. A pasted copy must not land under its own source.
function space(s,p){
  const {width,height}=cardSize(s,p);
  return {x:p.x,y:p.y,open:p.open,width:Math.max(186,width),height:Math.max(192,height)};
}
export function slot(s,position,ignore='',media){
  return openSpace(s,position,media&&pictureSize(media),[],ignore);
}
export function openSpace(s,position,size,obstacles=[],ignore='',view){
  const occupied=s.placements.filter(p=>!p.containerId&&p.placementId!==ignore).concat(s.folders,reservations(s));
  return freeSlot(occupied.map(p=>space(s,p)).concat(obstacles),position,size,view);
}
// Preserve the requested side even when the first spot contains a card,
// another container or an in-flight order. Work outwards in one sorted pass.
export function adjacentSlot(s,p,anchor,side){
  const box=cardSize(s,p),other=cardSize(s,anchor);
  const vertical=side==='above'||side==='below',positive=side==='below'||side==='right';
  const [axis,cross,length,breadth]=vertical?['y','x','height','width']:['x','y','width','height'];
  const center=anchor[cross]+(other[breadth]-box[breadth])/2;
  let start=anchor[axis]+(positive?other[length]+28:-box[length]-28);
  const spans=[];
  for(const obj of [...s.placements.filter(c=>!c.containerId),...s.folders,...reservations(s)]){
    if(obj===p||obj===anchor||obj.domainId!==p.domainId)continue;
    const size=cardSize(s,obj);
    if(obj[cross]+size[breadth]+12<=center||center+box[breadth]+12<=obj[cross])continue;
    spans.push([obj[axis]-box[length]-12,obj[axis]+size[length]+12]);
  }
  spans.sort((a,b)=>positive?a[0]-b[0]:b[1]-a[1]);
  for(const [lo,hi] of spans)if(start>lo&&start<hi)start=positive?hi:lo;
  return {[axis]:start,[cross]:center};
}
function freeSlot(occupied,position,{width=186,height=192}={},view){
  const hits=(x,y)=>occupied.some(o=>x+width+8>o.x&&y+height+8>o.y&&x<o.x+o.width+8&&y<o.y+o.height+8);
  // Probe a bounded set before growing the canvas. All candidates share
  // the same collision rules, including reserved orders and open folders.
  if(view){
    const {left,top}=view,right=view.right-width,bottom=view.bottom-height;
    if(right>=left&&bottom>=top){
      const xs=[Math.max(left,Math.min(position.x,right)),left,right];
      const ys=[Math.max(top,Math.min(position.y,bottom)),top,bottom];
      const points=xs.flatMap(x=>ys.map(y=>({x,y})));
      const distance=p=>Math.hypot(p.x-position.x,p.y-position.y);
      const visible=points.sort((a,b)=>distance(a)-distance(b)).find(p=>!hits(p.x,p.y));
      if(visible)return visible;
    }
  }
  for(let i=0;i<=occupied.length*6;i++){
    const x=position.x+(i%3)*(width+19),y=position.y+Math.floor(i/3)*(height+20);
    if(!hits(x,y))return {x,y};
    // A two-column folder is slightly wider than two cards. Use the
    // remaining space next to it before wrapping below both visible rows.
    if(i%3===2){
      const right=occupied.find(o=>o.open&&o.x+o.width+10>x&&o.x+o.width+10<=x+28&&y+height+8>o.y&&o.y+o.height+8>y);
      if(right&&!hits(right.x+right.width+10,y))return {x:right.x+right.width+10,y};
    }
  }
  const bottom=occupied.reduce((limit,o)=>Math.max(limit,o.y+o.height+8),position.y);
  return {x:position.x,y:bottom+8};
}
export function addImage(s,media,point,domain='',meta={}){
  const artifactId=meta.artifactId||uid('art'),versionId='v1',placementId=meta.placementId||uid('pl');
  if(s.artifacts[artifactId]||getCard(s,placementId))throw Error('已有同一件作品');
  const version={...media,versionId,requestId:meta.requestId,prompt:meta.prompt??media.prompt,source:meta.source||'import',sourceRef:meta.sourceRef};
  const serial=s.reservedNumbers?.[meta.requestId]||++s.serial;
  s.artifacts[artifactId]={artifactId,name:media.name,serial,versions:[version]};
  const p={placementId,artifactId,serial,activeVersionId:versionId,domainId:domain,...point,coordRef:gridAt(point)};
  s.placements.push(p);
  return p;
}
export function reference(s,p,adopted=false){
  const art=s.artifacts[p.artifactId];
  const v=getVersion(s,p,adopted&&(p.pinnedVersionId||art.adoptedVersionId)||p.activeVersionId);
  return {projectId:s.projectId,placementId:p.placementId,artifactId:p.artifactId,versionId:v.versionId,file:v.file,
    addressAtSend:cardAddress(s,p),coordAtSend:gridAt(p),worldXY:[p.x,p.y],regionId:p.domainId,name:art.name};
}
export function resolveReference(s,r){
  if(!r||r.projectId!==s.projectId)return null;
  const p=getCard(s,r.placementId);
  const match=p?.artifactId===r.artifactId?p:s.placements.find(p=>p.artifactId===r.artifactId);
  if(!match||!getVersion(s,match,r.versionId))return null;
  return match;
}
// Search uses the same placement number that appears on each card. Existing
// pinned versions remain valid even when a newer edit is the visible version.
export function artworkMentions(s,term='',limit=40,scope){
  const raw=String(term).normalize('NFKC').trim().replace(/^@/,'');
  const version=/[.·](v[1-9]\d*)$/i.exec(raw);
  const text=version?raw.slice(0,version.index):raw;
  const digits=artQuery(text),exact=[],partial=[];
  if(/^c-/i.test(text))return [];
  for(const p of s.placements){
    if(scope&&p.containerId!==scope)continue;
    const code=cardAddress(s,p),art=s.artifacts[p.artifactId];
    const match=digits&&codeOf(text)===code;
    if(digits!==undefined?!match&&!code.startsWith(text.toUpperCase()):!art.name.toLowerCase().includes(text.toLowerCase()))continue;
    const v=version?getVersion(s,p,version[1].toLowerCase()):getVersion(s,p);
    if(!v)continue;
    const ref={...reference(s,p,digits===undefined),...(version?{versionId:v.versionId,file:v.file}:{})};
    (match?exact:partial).push({p,label:code,ref,exact:!!match});
    if(exact.length>=limit||!digits&&partial.length>=limit)break;
  }
  return exact.concat(partial).slice(0,limit);
}
export function findReferences(s,term='',limit=Infinity,scope){return artworkMentions(s,term,limit,scope);}
export function destination(s,value){
  const code=codeOf(value);
  const card=s.placements.find(p=>cardAddress(s,p)===code);
  if(card)return {ref:reference(s,card)};
  const folder=s.folders.find(f=>cardAddress(s,f)===code);
  return folder?{folder}:null;
}
export function placeCopy(s,refs,at,move=false,domain=''){
  const originals=refs.map(r=>resolveReference(s,r));
  if(!refs.length||originals.some((p,i)=>!p||getVersion(s,p,refs[i].versionId)?.file!==refs[i].file))
    throw Error('原引用已失效，未移动任何作品');
  // Validate every item before detaching the first member of a folder.
  const moved=new Set(move?originals:[]);
  if(move&&(moved.size!==refs.length||originals.some((p,i)=>p.placementId!==refs[i].placementId||p.activeVersionId!==refs[i].versionId)))
    throw Error('原摆放或版本已变化，剪切已取消');
  for(const p of moved)removeFromGroup(s,p);
  const occupied=s.placements.filter(p=>!p.containerId&&!moved.has(p)).concat(s.folders,reservations(s)).map(p=>space(s,p));
  const result=[];
  for(const [i,r] of refs.entries()){
    let p=originals[i];
    if(!move){
      p={placementId:uid('pl'),serial:++s.serial,artifactId:r.artifactId,activeVersionId:r.versionId,pinnedVersionId:r.versionId,
        from:r.coordAtSend};
      if(originals[i].imageScale!==undefined)p.imageScale=imageScale(originals[i].imageScale);
      s.placements.push(p);
    }
    const size=space(s,p);
    const point=freeSlot(occupied,{x:at.x+i%3*(size.width+15),y:at.y+Math.floor(i/3)*(size.height+17)},size);
    p.x=point.x;p.y=point.y;p.domainId=domain;p.coordRef=gridAt(p);
    occupied.push({...size,...point});
    result.push(p.placementId);
  }
  return result;
}
// Preserve input order across resize and restore. Folder size is a preference,
// never a change to the source pixels.
export function folderGrid(s,f,preferred=f.size){
  const cards=new Map(s.placements.map(p=>[p.placementId,p]));
  const members=f.ids.map(id=>cards.get(id)).filter(Boolean);
  return {...containerGrid(members.map(p=>getVersion(s,p)),preferred),members};
}
export function layoutFolder(s,f){
  const {members,tiles,width,height}=folderGrid(s,f);
  members.forEach((p,i)=>{
    const tile=tiles[i];measured.set(p,tile);
    p.x=f.x+tile.x;p.y=f.y+tile.y;p.domainId=f.domainId;
    p.containerId=f.containerId;p.coordRef=gridAt(p);
  });
  delete f.tileWidth;delete f.tileHeight;
  Object.assign(f,{width,height,layoutVersion:2,open:true,ids:members.map(p=>p.placementId),coordRef:gridAt(f)});
}
// Reserve the footprint of the entire collection before displaying a new group.
export function fitContainer(s,f){
  const occupied=[...s.placements.filter(p=>!p.containerId),...s.folders.filter(item=>item!==f),...reservations(s)]
    .filter(item=>item.domainId===f.domainId).map(item=>space(s,item));
  const at=!s.fullCanvas&&f.domainId===domainId?{x:Math.max(f.x,s.expert.x+128),y:Math.max(f.y,s.expert.y+12)}:{x:f.x,y:f.y};
  Object.assign(f,freeSlot(occupied,at,f));layoutFolder(s,f);return f;
}
export function removeFromGroup(s,p){
  const f=getGroup(s,p.containerId);
  delete p.containerId;
  if(!f)return;
  f.ids=f.ids.filter(id=>id!==p.placementId);
  if(!f.ids.length){s.folders=s.folders.filter(row=>row!==f);pruneLinks(s);}
  else layoutFolder(s,f);
}
export function moveInto(s,f,ids){
  for(const id of ids){
    const p=getCard(s,id);
    if(!p||p.containerId===f.containerId)continue;
    removeFromGroup(s,p);
    f.ids.push(id);
  }
  layoutFolder(s,f);pruneLinks(s);
}
export function makeFolder(s,ids,name='图片容器'){
  const p=getCard(s,ids[0]);
  if(!p)throw Error('请先选中作品');
  s.containerSerial=(s.containerSerial||0)+1;
  const f={containerId:uid('folder'),serial:s.containerSerial,name,ids:[],x:p.x-16,y:p.y-32,open:true,domainId:p.domainId};
  s.folders.push(f);moveInto(s,f,ids);
  return fitContainer(s,f);
}
// Restore independent sizes in place. Only separate new intersections, moving
// unwired members first so existing sockets stay put. Never reflow the canvas.
function separateReleased(s,f,tiles){
  const wired=new Set((s.links||[]).flatMap(edge=>[edge.from,edge.to]));
  const boxes=[...s.placements.filter(p=>!p.containerId),...s.folders,...reservations(s)]
    .filter(p=>p.domainId===f.domainId).map(p=>({p,...cardSize(s,p)}));
  const released=boxes.filter(b=>tiles.has(b.p));
  released.sort((a,b)=>Number(wired.has(a.p.placementId))-Number(wired.has(b.p.placementId)));
  for(const {p,width,height} of released){
    const tile=tiles.get(p);
    const hits=(a,x,y,w,h)=>a.p!==p&&x+w>a.p.x&&x<a.p.x+a.width&&y+h>a.p.y&&y<a.p.y+a.height;
    const overlaps=boxes.filter(a=>hits(a,p.x,p.y,width,height)&&
      (tiles.has(a.p)||!hits(a,p.x,p.y,tile.width,tile.height)));
    if(!overlaps.length)continue;
    // Stay on the original row/column. A tight gutter beats a jump to a
    // distant free slot when an adjacent card blocks the usual 12 units.
    for(const gap of [12,2]){
      const left=Math.min(...overlaps.map(a=>a.p.x))-width-gap;
      const right=Math.max(...overlaps.map(a=>a.p.x+a.width))+gap;
      const top=Math.min(...overlaps.map(a=>a.p.y))-height-gap;
      const bottom=Math.max(...overlaps.map(a=>a.p.y+a.height))+gap;
      const options=[[left,p.y],[right,p.y],[p.x,top],[p.x,bottom]];
      const distance=([x,y])=>Math.abs(x-p.x)+Math.abs(y-p.y);
      const next=options.sort((a,b)=>distance(a)-distance(b)).find(at=>
        distance(at)<=Math.min(96,Math.max(width,height)/2)&&!boxes.some(a=>hits(a,...at,width,height)));
      if(next){[p.x,p.y]=next;p.coordRef=gridAt(p);break;}
    }
  }
}
export function dissolve(s,f){
  if(!s.folders.includes(f))throw Error('图片容器已改变');
  const members=s.placements.filter(p=>p.containerId===f.containerId);
  const tiles=new Map(members.map(p=>[p,cardSize(s,p)]));
  for(const p of members)delete p.containerId;
  s.folders=s.folders.filter(row=>row!==f);pruneLinks(s);
  separateReleased(s,f,tiles);
}

// A placement can be removed and restored independently of its asset, scores
// and receipts. Filter each affected folder once even for a group selection.
export function shelve(scene,ids){
  const cards=ids.map(id=>getCard(scene,id));
  if(!cards.length||cards.some(p=>!p)||new Set(ids).size!==ids.length)throw Error('摆放已改变，请重新选择');
  // Include previously removed siblings in the original indices. This keeps
  // the order stable when a whole folder is restored one image at a time.
  const gaps=new Map(),positions=new Map();
  for(const {folder} of scene.bin||[]){
    if(!folder)continue;
    if(!gaps.has(folder.containerId))gaps.set(folder.containerId,new Set());
    gaps.get(folder.containerId).add(folder.index);
  }
  const entries=cards.map(p=>{
    const f=getGroup(scene,p.containerId);
    if(f&&!positions.has(p.placementId)){
      const missing=gaps.get(f.containerId);
      let index=0;
      for(const member of f.ids){
        while(missing?.has(index))index++;
        positions.set(member,index++);
      }
    }
    return {card:structuredClone(p),at:Date.now(),folder:f&&{name:f.name,serial:f.serial,containerId:f.containerId,
      size:f.size&&{...f.size},
      x:f.x,y:f.y,domainId:f.domainId,open:f.open,index:positions.get(p.placementId)}};
  });
  scene.bin=[...entries,...scene.bin||[]];
  detachCards(scene,ids);
}
// A container can have some members on the canvas and others in the bin.
// Group by its durable ID, never by its display name or the current page.
export function binFolders(entries){
  const groups=new Map();
  for(const {folder,card} of entries){
    if(!folder)continue;
    if(!groups.has(folder.containerId))groups.set(folder.containerId,{...folder,ids:[]});
    groups.get(folder.containerId).ids.push(card.placementId);
  }
  return groups;
}
export function restoreCards(scene,ids){
  const wanted=new Set(ids),byId=new Map((scene.bin||[]).map(row=>[row.card.placementId,row]));
  const live=new Set(scene.placements.map(p=>p.placementId));
  if(!ids.length||ids.length!==wanted.size||ids.some(id=>live.has(id)||!byId.has(id)||!getVersion(scene,byId.get(id).card)))
    throw Error('原图已不可恢复');
  const rows=scene.bin.filter(r=>wanted.has(r.card.placementId));
  const groups=binFolders(rows);
  for(const {card,folder} of rows){
    if(!folder)continue;
    const existing=getGroup(scene,folder.containerId);
    if(folder.domainId!==card.domainId||existing&&existing.domainId!==folder.domainId||
      groups.get(folder.containerId).domainId!==folder.domainId)throw Error('容器已变化，请重新查看回收站');
  }
  scene.bin=scene.bin.filter(r=>!wanted.has(r.card.placementId));
  const restored=ids.map(id=>{
    const card=structuredClone(byId.get(id).card);
    delete card.containerId;
    scene.placements.push(card);
    return card;
  });
  // Merge the original slots once. Fitting per image can cause a temporary
  // tall row to push the whole folder away from its original position.
  for(const {index,ids:members,...saved} of groups.values()){
    let f=getGroup(scene,saved.containerId);
    if(!f){f={...saved,ids:[]};scene.folders.push(f);}
    const holes=scene.bin.filter(r=>r.folder?.containerId===f.containerId).map(r=>r.folder.index).sort((a,b)=>a-b);
    const order=id=>byId.get(id).folder.index;
    members.sort((a,b)=>order(a)-order(b));
    let skip=0;
    for(const id of members){
      const at=order(id);
      while(skip<holes.length&&holes[skip]<at)skip++;
      f.ids.splice(Math.max(0,at-skip),0,id);
    }
    layoutFolder(scene,f);
    fitContainer(scene,f);
  }
  scene.selected=[...ids];return restored;
}
export function restoreCard(scene,id){return restoreCards(scene,[id])[0];}
// A workflow endpoint is a placement or a folder, never the asset itself.
// Keep links while their endpoints are shelved. Drop a relationship if the
// picture is moved inside its own target folder, or the last endpoint is gone.
function pruneLinks(scene){
  if(!scene.links?.length)return;
  const parent=new Map(scene.placements.map(p=>[p.placementId,p.containerId]));
  for(const f of scene.folders)parent.set(f.containerId,null);
  for(const {card,folder} of scene.bin||[]){
    parent.set(card.placementId,folder?.containerId);
    if(folder)parent.set(folder.containerId,null);
  }
  const keep=scene.links.filter(({from,to})=>parent.has(from)&&parent.has(to)&&parent.get(from)!==to&&parent.get(to)!==from);
  if(keep.length!==scene.links.length)scene.links=keep;
}
export function linkEndpoint(scene,id){
  return getCard(scene,id)||getGroup(scene,id);
}
function placementLink(from,to,fromSide,toSide){
  const link={from,to};
  if(fromSide)link.fromSide=fromSide;
  if(toSide)link.toSide=toSide;
  return link;
}
// Wires record associations, not a scheduling graph. A socket can branch
// and a chain can close. Only duplicate pairs and containment are redundant.
export function linkConflict(scene,from,to){
  if(!scene||!from||!to)return 'missing';
  if(from===to)return 'self';
  const a=linkEndpoint(scene,from),b=linkEndpoint(scene,to);
  if(!a||!b)return 'missing';
  if(a.containerId===to||b.containerId===from)return 'contained';
  // Grouping hides earlier associations without rewriting their saved anchors.
  if(a.containerId&&a.containerId===b.containerId)return 'siblings';
  if(scene.links?.some(l=>l.from===from&&l.to===to||l.from===to&&l.to===from))return 'duplicate';
  return null;
}
export function connectCards(scene,from,to,fromSide,toSide){
  if(linkConflict(scene,from,to))return false;
  scene.links=[...scene.links||[],placementLink(from,to,fromSide,toSide)];
  return true;
}
// Move one endpoint in one history entry. The old association stays intact
// on cancel, stale identity, duplicate or invalid destination.
export function reconnectCard(scene,edge,end,id,side){
  const index=scene?.links?.indexOf(edge)??-1;
  if(index<0||!['from','to'].includes(end)||edge[end]===id)return false;
  if(linkConflict(scene,edge.from,edge.to)!=='duplicate')return false;
  const from=end==='from'?id:edge.from,to=end==='to'?id:edge.to;
  if(linkConflict(scene,from,to))return false;
  const next=placementLink(from,to,end==='from'?side:edge.fromSide,end==='to'?side:edge.toSide);
  scene.links=scene.links.with(index,next);
  return true;
}
export function disconnectCards(scene,from,to){
  const prev=scene.links||[],next=prev.filter(l=>l.from!==from||l.to!==to);
  if(next.length===prev.length)return false;
  scene.links=next;return true;
}
export function detachCards(scene,ids){
  const removed=new Set(ids);
  scene.placements=scene.placements.filter(p=>!removed.has(p.placementId));
  scene.selected=(scene.selected||[]).filter(id=>!removed.has(id));
  scene.folders=scene.folders.filter(f=>{
    if(!f.ids.some(id=>removed.has(id)))return true;
    f.ids=f.ids.filter(id=>!removed.has(id));
    if(!f.ids.length)return false;
    layoutFolder(scene,f);return true;
  });
  pruneLinks(scene);
}

// Trash may leave gaps. Never reuse the number of a receipt that still
// identifies an older file, even when its last placement is gone.
function nextVersion(scene,art){
  let latest=art.versions.length;
  const include=id=>{
    if(/^v[1-9]\d*$/.test(id)){
      const n=Number(id.slice(1));
      if(Number.isSafeInteger(n))latest=Math.max(latest,n);
    }
  };
  for(const version of art.versions)include(version.versionId);
  for(const row of Object.values(scene.placed||{}))if(row?.artifactId===art.artifactId)include(row.versionId);
  return 'v'+(latest+1);
}

// Incoming versions are independent of placement edits and undo. A result to a
// deleted or replaced placement waits in its receipt instead of reviving the slot.
export function acceptResult(s,job,explicitPoint){
  if(!job.output||job.projectId!==s.projectId||s.placed?.[job.id])return null;
  const {id,output,artifactId,placementId,reference:ref}=job;
  let p=getCard(s,placementId),art=s.artifacts[artifactId],version;
  if(ref&&art&&!job.independent){
    if(!art.versions.some(v=>v.versionId===ref.versionId))return null;
    if(!p||p.artifactId!==artifactId){
      if(!explicitPoint)return null;
      p={placementId:uid('pl'),serial:++s.serial,artifactId,domainId:domainId,...explicitPoint,activeVersionId:ref.versionId};
      s.placements.push(p);
    }
    version=art.versions.find(v=>v.requestId===id);
    if(!version){
      version={...output,requestId:id,versionId:nextVersion(s,art),parentVersionId:ref.versionId,
        source:'edit',sourceRef:ref,prompt:job.prompt};
      art.versions.push(version);
    }
    if(p.activeVersionId===ref.versionId){
      p.activeVersionId=version.versionId;
      if(p.containerId)layoutFolder(s,getGroup(s,p.containerId));
      if(p.pinnedVersionId)p.pinnedVersionId=version.versionId;
      // Follow only the active smart edit. An explicit pin, a changed target
      // or a new draft keeps the user's reference where they left it.
      const current=s.reference;
      if(!current?.related?.length&&s.irisWorkflow!=='batch'&&s.irisMode!=='manual'&&s.irisTurns?.some(t=>t.orderId===id)&&
         current?.placementId===p.placementId&&current.artifactId===artifactId&&
         current.versionId===ref.versionId&&current.file===ref.file&&
         !s.drafts?.[domainId+'/'+artifactId]?.trim()){
        s.reference=reference(s,p);
      }
    }
  }else{
    if(ref&&!job.independent||art||p)return null;
    const point=explicitPoint||resultPoint(s,job);
    if(!point)return null;
    // A folder owns its entire rectangle. Expanding each member back to
    // the minimum standalone card size creates phantom collisions below it.
    if(!explicitPoint&&!s.drawingPositions?.[id]){
      const frame=drawingFrame(job.size);
      const overlaps=item=>{
        if(item.x>=point.x+frame.width-8||item.y>=point.y+frame.height-19)return false;
        // A completed landscape image may be shorter than the default
        // reservation grid. A later delivery checks its actual footprint.
        const {width,height}=cardSize(s,item);
        return point.x<item.x+width-8&&point.y<item.y+height-19;
      };
      if(s.placements.some(item=>!item.containerId&&overlaps(item))||s.folders.some(overlaps))return null;
    }
    p=addImage(s,output,point,domainId,{artifactId,placementId,requestId:id,prompt:job.prompt,source:'generate',sourceRef:ref||undefined});
    if(s.drawingPositions)delete s.drawingPositions[id];
    version=getVersion(s,p);
  }
  updateCoordinates(s);
  if(!s.placed||typeof s.placed!=='object'||Array.isArray(s.placed))s.placed={};
  s.placed[id]={artifactId,placementId:p.placementId,versionId:version.versionId};
  return p;
}

// Store only properties that a user operation changed. Neither background
// completions nor message history are part of a movement's undo entry.
function objects(s){
  return new Map([['expert',s.expert],...s.placements.map(p=>['p/'+p.placementId,p]),
    ...s.folders.map(f=>['f/'+f.containerId,f]),...Object.entries(s.artifacts).map(([id,a])=>['a/'+id,a])]);
}
export function sceneHistory(scene){
  const past=[],future=[];
  const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
  function apply(entry,back){
    const rows=objects(scene),ops=back?[...entry].reverse():entry;
    const origin={x:scene.expert.x,y:scene.expert.y};
    const restore=[];
    for(const {key,field,prev,next,index,versionId} of ops){
      const subject=rows.get(key),want=back?prev:next,expected=back?next:prev;
      const target=key==='bin'||key==='links'?scene:versionId?subject?.versions.find(v=>v.versionId===versionId):subject;
      if(field){
        if(!target||!equal(target[field],expected))continue;
        if(want===undefined)delete target[field];else target[field]=structuredClone(want);
      }else{
        const list=key.startsWith('p/')?scene.placements:scene.folders;
        if(!want&&target)list.splice(list.indexOf(target),1);
        if(want&&!target)restore.push({list,index,want});
      }
    }
    // Placements are numbered in array order within a cell. Re-insert a
    // multi-selection from left to right, after all removals have finished.
    for(const {list,index,want} of restore.sort((a,b)=>a.index-b.index))
      list.splice(index,0,structuredClone(want));
    const dx=scene.expert.x-origin.x,dy=scene.expert.y-origin.y;
    const resized=entry.some(change=>change.key==='expert'&&change.field==='size');
    if((dx||dy)&&!resized){
      // A completed background generation can add a placement AFTER this
      // movement was journaled. Undo the move, never the completed order.
      const recorded=new Set(entry.map(change=>change.key));
      for(const p of scene.placements)if(p.domainId===domainId&&!recorded.has('p/'+p.placementId)){
        p.x+=dx;p.y+=dy;
      }
    }
    const present=new Set(scene.placements.map(p=>p.placementId));
    scene.selected=(scene.selected||[]).filter(id=>present.has(id));
    for(const f of scene.folders)layoutFolder(scene,f);
    updateCoordinates(scene);
  }
  function record(changes){
    if(changes.length){past.push(changes);if(past.length>80)past.shift();future.length=0;}
  }
  return {
    // Keep the undo entry to one field of one version. Other image versions,
    // their source trees and asynchronous completions never roll back with it.
    feedback(card,versionId,field,value){
      const image=getVersion(scene,card,versionId);
      if(!image||getCard(scene,card.placementId)!==card||card.activeVersionId!==versionId)
        throw Error('图片已变化，请重新选择后评价');
      if(field==='review'){
        const {grade,rating,comment}=value;
        if(grade!==undefined&&!['C','B','A','S','SR','SSR'].includes(grade)||
            rating!==undefined&&(!Number.isInteger(rating)||rating<1||rating>10)||
            typeof comment!=='string'||comment.length>500)throw Error('请核对评级、评分或评论');
        const changes=[];
        const fields={grade,comment:comment.trim()||undefined};
        if(Object.hasOwn(value,'rating'))fields.rating=rating;
        for(const [key,next] of Object.entries(fields)){
          if(image[key]===next)continue;
          changes.push({key:'a/'+card.artifactId,versionId,field:key,prev:image[key],next});
          if(next===undefined)delete image[key];else image[key]=next;
        }
        record(changes);return changes.length>0;
      }
      if(field==='score'){
        if(!Number.isInteger(value)||value<1||value>100)throw Error('请输入 1 到 100 的整数');
      }else if(field==='rating'){
        if(!Number.isInteger(value)||value<1||value>10)throw Error('请给作品打 1 到 10 的整数分');
      }else if(field==='grade'){
        if(!['C','B','A','S','SR','SSR'].includes(value))throw Error('请选择满意度');
      }else if(field==='promptDraft'){
        if(typeof value!=='string'||value.length>24000)throw Error('提示词最多 24000 字');
        value=value.trim()||undefined;
      }else if(field==='comment'){
        if(typeof value!=='string'||value.length>500)throw Error('评价最多 500 字');
        value=value.trim()||undefined;
      }else throw Error('未知的评价内容');
      const prev=image[field];
      if(prev===value)return false;
      if(value===undefined)delete image[field];else image[field]=value;
      record([{key:'a/'+card.artifactId,versionId,field,prev,next:value}]);
      return true;
    },
    edit(operation){
      const handles=objects(scene);
      // Image versions are append-only ledger entries. Do not recopy every
      // prompt and source tree when the user drags a single card.
      const before=new Map();
      for(const [key,value] of handles)
        before.set(key,key.startsWith('a/')?{...value,versions:[...value.versions]}:structuredClone(value));
      const selected=[...(scene.selected||[])],oldSerial=scene.serial,oldContainerSerial=scene.containerSerial,oldBin=scene.bin,oldLinks=scene.links;
      let result;
      try{result=operation();}catch(error){
        // The failed operation is never journaled or written. Keep references
        // to the scene itself, including receipts and live input, intact.
        scene.placements=[];scene.folders=[];scene.artifacts={};
        for(const [key,saved] of before){
          const object=handles.get(key);
          for(const field of Object.keys(object))if(!Object.hasOwn(saved,field))delete object[field];
          Object.assign(object,saved);
          if(key.startsWith('p/'))scene.placements.push(object);
          else if(key.startsWith('f/'))scene.folders.push(object);
          else if(key.startsWith('a/'))scene.artifacts[key.slice(2)]=object;
          else scene.expert=object;
        }
        scene.selected=selected;scene.serial=oldSerial;scene.containerSerial=oldContainerSerial;
        for(const f of scene.folders)layoutFolder(scene,f);
        if(oldBin)scene.bin=oldBin;else delete scene.bin;
        if(oldLinks)scene.links=oldLinks;else delete scene.links;
        throw error;
      }
      updateCoordinates(scene);
      const after=objects(scene),changes=[],order=new Map();
      const position=(key,source)=>{
        const prefix=key.slice(0,2);
        if(!order.has(source))order.set(source,new Map());
        const lists=order.get(source);
        if(!lists.has(prefix)){
          const keys=Array.from(source.keys()).filter(k=>k.startsWith(prefix));
          lists.set(prefix,new Map(keys.map((k,i)=>[k,i])));
        }
        return lists.get(prefix).get(key);
      };
      for(const key of new Set([...before.keys(),...after.keys()])){
        const prev=before.get(key),next=after.get(key);
        if(!prev||!next){
          // Retain unplaced master assets for historical references and redo.
          if(!key.startsWith('a/'))changes.push({key,prev,next:structuredClone(next),index:position(key,prev?before:after)});
          continue;
        }
        for(const field of new Set([...Object.keys(prev),...Object.keys(next)])){
          if(field==='versions'||field==='coordRef'||equal(prev[field],next[field]))continue;
          changes.push({key,field,prev:prev[field],next:structuredClone(next[field])});
        }
      }
      if(scene.links!==oldLinks)changes.push({key:'links',field:'links',prev:oldLinks,next:scene.links});
      if(scene.bin!==oldBin)changes.push({key:'bin',field:'bin',prev:oldBin,next:scene.bin});
      record(changes);
      return result;
    },
    get latestEdit(){return past.at(-1);},
    undo(){const entry=past.pop();if(entry){apply(entry,true);future.push(entry);}return !!entry;},
    redo(){const entry=future.pop();if(entry){apply(entry,false);past.push(entry);}return !!entry;},
  };
}
