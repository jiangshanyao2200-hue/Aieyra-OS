// AI-NODE: hub.growth | 生长 | [data-node="hub.growth"] | center.growth
// AI-CHAIN: hub.growth -> hub.map | 同一地图的成员、议程与文件投影，共用只读详情 | center | center.map
import {createRoleRing,paintRoleRing,normalizeContactEffects} from '../UI/role-identity.mjs';
import {growthLayout} from './neural-space.mjs';
const phases={planned:'待接手',development:'开发中',review:'待复核',merged:'待发布',published:'已发布',withdrawn:'已撤回'};
const installationLabels=new Map(Object.entries({
 available:'本机可更新',reviewed:'本机已核对',needs_build:'本机需要重新编译',
 prepared:'候选已准备',validated:'本机验证通过，尚未安装',waiting_idle:'本机等待空闲交接',
 handoff:'本机正在交接',deferred:'本机已暂缓',rejected:'本机已拒绝此更新',
 committed:'本机已安装',rolled_back:'本机已回退'
}));
const stages={impact:'预计影响',open:'待认领',claimed:'已接手',working:'开发中',submitted:'待复核',verified:'已复核',merged:'已合并',returned:'需修改',planned:'计划中'};
const ops={reading:'查看',editing:'修改',testing:'验证'};
const states={loading:'正在读取议程…',signedOut:'登录后查看议程',disabled:'共创服务尚未开放',offline:'连接中断，正在重试'};
const clock=value=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const finished=item=>['published','withdrawn'].includes(item.phase);
const graphemes=new Intl.Segmenter('zh',{granularity:'grapheme'});
const captionWords=new Intl.Segmenter('zh',{granularity:'word'});
function paintCaption(node,text,limit){
 const letters=[...graphemes.segment(text)];
 if(letters.length<=limit){
  node.textContent=text;return;
 }
 // Keep status phrases whole and centre a second line on the same axis.
 // Do not let an unbounded user subject spill across the next district.
 const room=Math.max(limit,6);
 const split=[...captionWords.segment(text)].map(w=>w.index);
 let cut=0,best=Infinity;
 for(let i=1;i<letters.length&&i<=room;i++){
  const at=letters[i].index;
  if(letters.length-i>room||/^[，。！？、…·：)]/u.test(text.slice(at)))continue;
  const cost=Math.abs(letters.length-2*i)+(split.includes(at)?0:3);
  if(cost<best){cut=at;best=cost;}
 }
 if(!cut){node.textContent=letters.slice(0,limit-1).map(s=>s.segment).join('')+'…';return;}
 node.setAttribute('pointer-events','bounding-box');
 node.replaceChildren(...[text.slice(0,cut),text.slice(cut)].map((line,i)=>{
  const span=node.ownerDocument.createElementNS(node.namespaceURI,'tspan');
  span.setAttribute('x','0');span.setAttribute('y',i?'14':'-14');
  span.textContent=line;return span;
 }));
}
export function fileTargets(issue,index){
 const targets=new Map();
 for(const row of issue?.files||[]){
  const id='code:'+row.path;
  if(index?.byId.get(id)?.data?.path===row.path)targets.set(id,row);
 }
 for(const edge of issue?.impact||[]){
  const id='code:'+edge.path;
  if(!targets.has(id)&&index?.byId.get(id)?.data?.path===edge.path)targets.set(id,{...edge,state:'impact'});
 }
 return targets;
}

// A proposal describes its full scope. A contributor sees only their own tasks
// and dependency edges originating at the paths they own.
export function memberAgenda(item,id){
 if(!id||item.proposer===id)return item;
 const tasks=item.tasks.filter(t=>t.seat===id);
 if(!tasks.length)return null;
 const owned=new Set(tasks.flatMap(t=>t.paths));
 return {...item,tasks,files:item.files.filter(f=>owned.has(f.path)),
  impact:(item.impact||[]).filter(e=>owned.has(e.from))};
}

// The directory supplies real numeric seat IDs. Never allocate a point for
// a placeholder, an empty identity or a duplicate at a page boundary.
export function roster(rows){
 const byId=new Map();
 for(const row of rows){
  if(!Number.isSafeInteger(row?.id)||row.id<1||typeof row.name!=='string'||!row.name.trim()
    ||row.placeholder===true||row.unknown===true||byId.has(row.id))continue;
  byId.set(row.id,row);
 }
 return [...byId.values()].sort((a,b)=>a.id-b.id);
}

// The same world coordinates drive the thumbnail, camera target and beams.
// Adjacent sectors keep disjoint bounds. Zoom resolves a sector in place.
export function memberLayout(count,center=growthLayout){
 if(!count)return [];
 const {x,y,rx,ry}=center;
 const total=count<=12?count:Math.min(10,Math.max(5,Math.ceil(count/12)));
 const step=Math.min(146,2*rx*Math.sin(Math.PI/Math.max(2,total))*.93);
 return Array.from({length:total},(_,i)=>{
  const a=total<=2?-(1+2*i)*Math.PI/4:Math.PI*2*i/total-Math.PI/2;
  const point={x:x+rx*Math.cos(a),y:y+ry*Math.sin(a),step};
  const start=Math.floor(i*count/total),end=Math.floor((i+1)*count/total);
  const cols=Math.ceil(Math.sqrt(end-start)),rows=Math.ceil((end-start)/cols);
  const spacing=cols===1?step:step*.7/cols;
  const points=Array.from({length:end-start},(_,j)=>{
   const row=Math.floor(j/cols),size=Math.min(cols,end-start-row*cols);
   return {x:point.x+(j%cols-(size-1)/2)*spacing,y:point.y+(row-(rows-1)/2)*spacing,step:spacing};
  });
  return {point,start,end,points};
 });
}

// The roster is a relationship, independent of any active file. Use the
// same projected centres as the buttons, never a DOM measurement or tween.
// An expanded group shares a spine and one branch per visible row.
export function memberBranch(anchor,point,rows,spacing=0){
 const side=point.x<anchor.x?-1:1;
 const x=point.x-side*spacing,y=point.y;
 const coord=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
 const bend=Math.min(16,Math.hypot(x-anchor.x,y-anchor.y)*.12);
 const angle=Math.atan2(y-anchor.y,x-anchor.x);
 const cx=(anchor.x+x)/2-Math.sin(angle)*bend,cy=(anchor.y+y)/2+Math.cos(angle)*bend;
 let path='M'+coord(anchor.x,anchor.y)+' Q'+coord(cx,cy)+' '+coord(x,y);
 if(rows){
  let min=y,max=y;
  for(const [py,px] of rows){
   min=Math.min(py,min);max=Math.max(py,max);
   path+=' M'+coord(x,py)+' H'+px.toFixed(2);
  }
  path+=' M'+coord(x,min)+' V'+max.toFixed(2);
 }
 return path;
}

export function mountGrowth({api,page,stage,openGrowth,expandGroup,repaint,onRoster}){
 const doc=page.ownerDocument,win=doc.defaultView;
 function add(parent,tag,cls,text){
  const el=doc.createElement(tag);if(cls)el.className=cls;
  if(text!=null)el.textContent=String(text);
  parent?.append(el);return el;
 }
 function svg(parent,tag,cls){
  const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);
  node.setAttribute('class',cls);parent.append(node);return node;
 }
 const panel=add(null,'section','hg-panel');panel.id='hub-growth';
 panel.setAttribute('aria-label','开发议程');
 const heading=add(panel,'div','hg-heading');
 const sync=add(heading,'span','hg-sync');sync.setAttribute('role','status');
 const main=add(panel,'div','hg-content');
 const detail=add(stage.querySelector('.hub-node-detail'),'div','hg-context');detail.hidden=true;
 const layer=add(stage,'div','hg-markers');layer.setAttribute('aria-hidden','true');
 const branches=svg(layer,'svg','hg-branches'),links=new Map();
 const beams=svg(layer,'svg','hg-beams'),marksHost=add(layer,'div','hg-marks-host');
 const peopleHost=add(stage,'div','hg-people');peopleHost.setAttribute('aria-label','共创成员');
 const peopleNodes=new Map(),markers=new Map(),avatars=new Map(),badges=[];
 let marker,index,overview,personal,people=[],member=0,group=null,inspectedFile='',headingEl;
 let captionText='',captionLimit=12;
 let epoch=0,timer=0,active=false,loading=false,failures=0,lastSync=0,state='loading';
 let extraLoading=false,expiryTimer=0;
 const available=()=>active&&!page.hidden&&!doc.hidden;
 const chosen=()=>member?personal:overview;
 const currentUser=()=>directory.get(member);
 const live=m=>state==='live'&&m?.online===true&&m.working===true&&m.workingUntil>Date.now();
 const presence=m=>state!=='live'||m.online==null?'unknown':live(m)?'working':m.online?'online':'offline';
 const statusName={working:'工作中',online:'在线',offline:'离线',unknown:'状态未知'};
 function portraitOptions(m){
  // The chat alias "working" means model wait. Public seats report an operation.
  const toolEffect=({reading:'reader',editing:'editor',testing:'terminal'})[m.activeOp]||'generic';
  return {doc,state:live(m)?'tool':'idle',toolEffect};
 }
 const participant=(item,id)=>item.participants.find(u=>u.id===id);
 const statusText=row=>row.state==='working'&&row.op?'正在'+(ops[row.op]||'处理'):stages[row.state]||row.state;
 function visibleState(item,row){
  if(row.state!=='working')return row;
  const t=item.tasks.find(t=>t.id===row.task);
  const person=directory.get(row.seat);
  return state==='live'&&!finished(item)&&t?.until>Date.now()&&person?.online===true
   ?row:{...row,state:'claimed',op:''};
 }
 function summary(){
  if(!marker)return;
  const item=overview?.issues[0];
  const title=state==='offline'?states.offline:item?.title||states[state]||'暂无议题';
  const meta=state==='live'&&item?phases[item.phase]:'';
  captionText=title;
  paintCaption(marker.querySelector('.hg-caption'),title,captionLimit);
  marker.querySelector('.hg-status').textContent=meta;
  marker.dataset.working=String(!!team?.working);
  marker.setAttribute('aria-description',[title,meta].filter(Boolean).join('，'));
  marker.dataset.growthState=state;
 }
 function bindNode(node,makeSvg){
  marker=node;
  const g=makeSvg('g',{class:'hg-label'});
  const r=center.radius;
  const orbit=makeSvg('g',{class:'hg-orbit','pointer-events':'none','aria-hidden':'true'});
  for(const radius of [r+32,r+60])orbit.append(makeSvg('circle',{r:radius,fill:'none'}));
  orbit.append(makeSvg('circle',{cx:r+32,cy:0,r:5,fill:'var(--node-accent)'}));
  node.append(orbit,makeSvg('rect',{x:-r,y:-r,width:2*r,height:2*r,rx:24,class:'hg-core',stroke:'var(--node-accent)','stroke-width':2}));
  for(const [cls,title] of [['name','生长'],['caption',''],['status','']]){
   g.append(makeSvg('text',{x:0,y:0,'text-anchor':'middle',class:'hg-'+cls},title));
  }
  node.append(g);summary();
 }
 function seatIdentity(seat){
  const a=seat.appearance||{};
  const key=seat.id+':'+(seat.updated||0);
  const pic=seat.hasAvatar?avatars.get(key)?.avatar||'':'';
  return {role:'matrix',name:seat.name,avatar:pic,ring:a.ring||'pulse',effects:normalizeContactEffects(a.effects,a.ring),innerColor:/^#[a-f0-9]{6}$/i.test(a.innerColor)?a.innerColor:''};
 }
 // Only visible faces and the selected profile need images. Back pressure
 // applies across account changes, including requests already in flight.
 const queue=new Map(),inFlight=new Map();
 let running=0;
 const avatarKey=seat=>seat.id+':'+(seat.updated||0);
 function requestAvatar(seat){
  if(!seat?.hasAvatar||state!=='live'||!available())return;
  const key=avatarKey(seat),cached=avatars.get(key);
  if(cached?.avatar||cached?.retry>Date.now()||inFlight.get(key)===epoch)return;
  queue.set(key,seat);
  drain();
 }
 function drain(){
  while(available()&&state==='live'&&running<4&&queue.size){
   const [key,seat]=queue.entries().next().value;queue.delete(key);
   if(member!==seat.id&&!peopleNodes.has(seat.id))continue;
   const ticket=epoch;
   inFlight.set(key,ticket);running++;
   void Promise.resolve().then(()=>api.hub({action:'growth',avatarSeat:seat.id})).catch(()=>null).then(res=>{
    if(ticket!==epoch||!available())return;
    const latest=directory.get(seat.id);
    if(!latest?.hasAvatar||avatarKey(latest)!==key)return;
    if(avatars.size>=128)avatars.delete(avatars.keys().next().value);
    const avatar=/^data:image\/(png|jpeg|webp);base64,/.test(res?.avatar)?res.avatar:'';
    avatars.set(key,{avatar,id:seat.id,retry:Date.now()+30000});
    if(!avatar)return;
    const node=peopleNodes.get(seat.id);
    if(node?.dataset.face==='grid')gridFace(node.firstElementChild,seatIdentity(latest));
    for(const ring of [node?.querySelector('.role-ring'),
     member===seat.id&&main.querySelector('.hg-member-banner .role-ring')]){
     if(ring){
      const options=portraitOptions(latest);
      paintRoleRing(ring,seatIdentity(latest),options.state,doc,options);
     }
    }
   }).finally(()=>{
    if(inFlight.get(key)===ticket)inFlight.delete(key);
    running--;drain();
   });
  }
 }
 let center=growthLayout,sectors=[],layoutKey='',paintKey='',revision=0,expires=Infinity;
 let team=null;
 const directory=new Map(),duplicates=new Set(),groups=new Map();
 function syncPeople(rows){
  directory.clear();duplicates.clear();
  const names=new Set();
  let working=0;
  expires=Infinity;
  for(const m of rows){
   if(live(m)){working++;expires=Math.min(expires,m.workingUntil);}
   directory.set(m.id,m);
   if(names.has(m.name))duplicates.add(m.name);
   names.add(m.name);
  }
  // Stop the public work effect locally even while a directory request
  // is outstanding. One timeout covers the nearest visible expiry.
  if(expiryTimer)win.clearTimeout(expiryTimer);
  expiryTimer=0;
  if(available()&&Number.isFinite(expires)){
   expiryTimer=win.setTimeout(()=>{
    expiryTimer=0;
    if(available())render();
   },Math.max(1,expires-Date.now()));
  }
  team=state==='live'?{working,total:rows.length}:null;
  onRoster?.(team);
  if(layoutKey!==rows.length){layoutKey=rows.length;sectors=memberLayout(rows.length,center);}
  revision++;
 }
 // A grid may show hundreds of people. Keep the shared animated portrait
 // for the member sheet and the small orbit. A grid cell paints one face.
 function gridFace(orb,identity){
  const glyph=graphemes.segment(identity.name).containing(0)?.segment||'';
  if(!identity.avatar){orb.textContent=glyph;return;}
  if(orb.firstElementChild?.getAttribute('src')===identity.avatar)return;
  const img=doc.createElement('img');img.alt='';img.decoding='async';
  img.onerror=()=>{if(img.parentNode===orb)orb.textContent=glyph;};
  img.src=identity.avatar;orb.replaceChildren(img);
 }
 function branchFor({start,end}){
  let path=links.get(start);
  if(!path){
   path=svg(branches,'path','hg-branch');links.set(start,path);
  }
  if(path.rev!==revision){
   path.rev=revision;
   path.dataset.seat=people[start].id;
   path.dataset.count=end-start;
   path.dataset.working=String(people.slice(start,end).some(live));
   path.dataset.selected=String(member>=people[start].id&&member<=people[end-1].id);
  }
  return path;
 }
 function linkButton(node,path){
  if(!node.branch){
   const highlight=()=>node.branch.toggleAttribute('data-highlight',node.matches(':hover,:focus-visible'));
   node.onpointerenter=node.onpointerleave=node.onfocus=node.onblur=highlight;
  }
  node.branch=path;
 }
 function displayPerson(seat,p,room,path){
  let node=peopleNodes.get(seat.id);
  if(!node){
   node=add(peopleHost,'button','hg-person');node.type='button';
   node.dataset.seat=seat.id;node.setAttribute('aria-controls','hub-node-card');
   add(node,'span','hg-orb');add(node,'span','hg-person-name');
   node.onpointerdown=e=>e.stopPropagation();
   node.onclick=e=>{e.stopPropagation();if(e.detail<=1)chooseMember(seat.id,e.detail===0);};
   peopleNodes.set(seat.id,node);
  }
  linkButton(node,path);
  const compact=room<(people.length<=2?17:27),face=compact?'dot':people.length>12?'grid':'ring';
  if(node.rev!==revision||node.dataset.face!==face){
   node.rev=revision;
   const orb=node.firstElementChild;
   const identity=seatIdentity(seat),working=live(seat);
   if(node.dataset.face!==face){orb.replaceChildren();node.dataset.face=face;}
   if(face==='grid'){gridFace(orb,identity);requestAvatar(seat);}
   else if(face==='ring'){
    const options=portraitOptions(seat);
    if(orb.firstChild)paintRoleRing(orb.firstChild,identity,options.state,doc,options);
    else orb.append(createRoleRing(identity,options));
    requestAvatar(seat);
   }
   node.style.setProperty('--person-color',identity.innerColor||'#79c4de');
   const self=seat.id===overview?.seat;
   node.dataset.self=String(self);
   node.dataset.flank=people.length<=2?(people[0].id===seat.id?'right':'left'):'';
   node.room=null;
   node.lastElementChild.textContent=seat.name+(self?' · 我':duplicates.has(seat.name)?' #'+seat.id:'');
   node.dataset.working=String(working);
   node.dataset.online=state==='live'&&seat.online!=null?String(seat.online):'unknown';
   node.setAttribute('aria-expanded',String(member===seat.id));
   const status=statusName[presence(seat)];
   node.title=[self?'本人':'共创成员',seat.name,'工位 '+seat.id,status,working&&seat.activeTaskTitle].filter(Boolean).join(' · ');
   node.setAttribute('aria-label',node.title);
   node.dataset.compact=String(compact);
  }
  position(node,p,room);
 }
 function position(node,p,room,group=false){
  const size=Math.min(68,Math.max(5,room*.54,group?Math.min(room*.89,26):0));
  if(group)node.firstChild.hidden=size<node.firstChild.textContent.length*5+3;
  if(room!==node.room){
   node.room=room;
   node.dataset.tight=String(room<(!group&&people.length<=2?38:58));
   node.dataset.small=String(size<21);
   node.style.setProperty('--mark',size.toFixed(1)+'px');
   node.style.setProperty('--label',Math.max(48,Math.min(155,room-6)).toFixed(1)+'px');
  }
  node.style.transform='translate3d('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px,0) translate(-50%,-50%)';
 }
 function displayGroup(sector,p,path){
  const {start,end,point,points}=sector;
  let node=groups.get(start);
  if(!node){
   node=add(peopleHost,'button','hg-group');node.type='button';
   add(node,'b');node.onpointerdown=e=>e.stopPropagation();groups.set(start,node);
  }
  linkButton(node,path);
  if(node.rev!==revision){
   node.rev=revision;
   node.firstChild.textContent=String(end-start);
   node.title='生长 · '+(end-start)+' 人 · 查看第 '+(start+1)+' 至 '+end+' 位成员';
   node.setAttribute('aria-label',node.title);
   node.setAttribute('aria-controls','hub-node-card');
   node.setAttribute('aria-expanded',String(group?.start===start));
   node.setAttribute('aria-keyshortcuts','Enter Space Shift+Enter');
   node.setAttribute('aria-description','单击查看成员，按住 Shift 单击或按 Shift+Enter 放大');
   node.dataset.working=path.dataset.working;
   const activate=zoom=>{
    if(zoom){expandGroup(point,points[0].step);return;}
    if(group?.start===start){openGrowth({toggle:true});return;}
    // Keep the selected people stable across directory polling. A member who
    // leaves cannot be silently replaced by the next seat at the same index.
    group={start,ids:people.slice(start,end).map(p=>p.id)};
    if(member){member=0;personal=null;restart();schedule();}
    const mounted=panel.isConnected;
    openGrowth({keyboard:true});
    if(mounted)render();
    if(panel.parentElement)panel.parentElement.scrollTop=0;
   };
   node.onclick=e=>{e.stopPropagation();if(e.detail<=1)activate(e.shiftKey);};
   node.onkeydown=e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();e.stopPropagation();if(!e.repeat)activate(e.shiftKey);
   };
  }
  position(node,p,point.step*p.k,true);
 }
 function chooseMember(id,keyboard){
  if(member===id){openGrowth({toggle:true});return;}
  group=null;member=id;personal=null;restart();
  openGrowth({keyboard});if(panel.parentElement)panel.parentElement.scrollTop=0;
  render();void poll(true);
 }
 function leave(){
  headingEl=null;
  if(!member&&!group)return;
  group=null;member=0;personal=null;restart();
  syncPeople(people);bindMarkers();if(available())schedule();
 }
 function annotate(id){
  const marker=markers.get(id);
  detail.hidden=!marker;
  detail.textContent=marker?[marker.item.title,statusText(marker.row),marker.row.seatName].filter(Boolean).join(' · '):'';
 }
 function bindMarkers(){
  paintKey='';badges.length=0;markers.clear();marksHost.replaceChildren();beams.replaceChildren();
  const rank={working:6,submitted:5,verified:4,claimed:3,planned:2,impact:1,merged:0};
  for(const issue of chosen()?.issues||[]){
   if(finished(issue))continue;
   const item=memberAgenda(issue,member);if(!item)continue;
   for(const [id,record] of fileTargets(item,index)){
    const row=visibleState(item,record),old=markers.get(id);
    if(old&&rank[old.row.state]>=rank[row.state])continue;
    const owner=row.seat||item.tasks.find(t=>t.paths.includes(row.from||row.path))?.seat||item.proposer||0;
    markers.set(id,{row,item,owner});
   }
  }
  for(const entry of markers.values()){
   const {row}=entry;
   const dot=entry.dot=add(marksHost,'span','hg-mark');
   dot.dataset.state=row.state;dot.dataset.path=row.path;
   // Keep planned paths visible but still. Only a live work event moves.
   if(row.state!=='planned'){
    entry.beam=svg(beams,'path','hg-beam');entry.beam.dataset.state=row.state;
   }
   if(row.state==='working')entry.tag=add(dot,'em','hg-mark-tag',row.path.split('/').pop()+' · '+statusText(row));
  }
  annotate(inspectedFile);summary();if(available())repaint();
 }
 let fillFrame=0;
 function drawMarks(project,width,height,tools,atLimit=false){
  // Signals animate at display cadence. Roster geometry only changes when
  // the directory or camera changes. Never read layout in the paint loop.
  const anchor=project('seat:origin',center,Infinity);
  if(!anchor)return;
  const moving=!!stage.dataset.moving;
  const key=[revision,anchor.x,anchor.y,anchor.k,width,height,tools?.x,tools?.y,tools?.w,tools?.h,atLimit,moving].join('/');
  if(key===paintKey)return;paintKey=key;
  if(marker){
   const k=anchor.k,compact=k<.37;
   marker.dataset.dense=String(compact);
   // Preserve the clickable caption, including a logged-out or empty state.
   // On the smallest maps it sits below the orbit, outside the last row.
   const caption=marker.querySelector('.hg-caption');
   const font=Math.min(16/k,Math.max(24,(k<.108?9.5:11)/k));
   const limit=Math.min(14,Math.max(5,Math.floor((k<.26?478:342)/font)));
   if(limit!==captionLimit){captionLimit=limit;paintCaption(caption,captionText,limit);}
   // Transform a normal-sized glyph run so large camera scales do not
   // hit the browser's minimum font size and overlap adjacent readouts.
   const label=(node,y,scale)=>{
    node.setAttribute('transform','translate(0 '+y.toFixed(3)+') scale('+scale.toFixed(6)+')');
   };
   const captionY=k<.26&&people.length?center.ry+66+font*1.28:Math.min(76+28/k,Math.max(144,94+font*1.25));
   label(caption,captionY,font/24);
   const name=marker.querySelector('.hg-name'),status=marker.querySelector('.hg-status');
   const size=Math.min(19/k,people.length?91:117,Math.max(39,12/k));
   label(name,-Math.min(115,76+12/k),size/39);
   label(status,captionY+(caption.childElementCount>1?font*.6:0)+Math.min(38,Math.max(3,21/k)),Math.min(1,14/(22*k)));
  }
  const centers=new Map(),keep=new Set(),bundles=new Set(),linked=new Set();
  const blocked=(p,w,h)=>tools&&p.x+w>tools.x&&p.x-w<tools.x+tools.w&&
   p.y+h>tools.y&&p.y-h<tools.y+tools.h;
  const visible=(pos,margin=80)=>project('seat:point',pos,margin);
  const owners=new Set([...markers.values()].map(m=>m.owner));
  // Keep groups together throughout a zoom. Once settled, materialize
  // visible cells in bounded batches without restarting the camera.
  const hold=moving&&groups.size>0;
  let budget=40,deferred=false;
  for(const sector of sectors){
   const {point,start,points}=sector;
   const step=points[0].step*anchor.k;
   const grouped=points.length>1&&(hold||step<43&&!atLimit);
   const center=visible(point,grouped?70:point.step*anchor.k*.45+80);
   if(!center)continue;
   if(grouped){
    if(blocked(center,Math.min(36,point.step*anchor.k*.3),36))continue;
    const path=branchFor(sector);
    path.setAttribute('d',memberBranch(anchor,center));
    displayGroup(sector,center,path);bundles.add(start);linked.add(start);
    for(const id of owners)if(id>=people[start].id&&id<=people[sector.end-1].id&&directory.has(id))centers.set(id,center);
   }else{
    const rows=points.length>1?new Map():null;
    let path;
    for(let i=0;i<points.length;i++){
     const p=visible(points[i],Math.min(34,step*.28));if(!p)continue;
     const r=Math.min(34,step*.27);
     if(blocked(p,step>=58?Math.min(80,step/2):r,step>=58?r+25:r))continue;
     const seat=people[start+i];
     centers.set(seat.id,p);keep.add(seat.id);
     if(!peopleNodes.has(seat.id)&&budget--<=0){deferred=true;continue;}
     if(!path){
      path=branchFor(sector);linked.add(start);
     }
     if(rows){
      const far=rows.get(p.y)??p.x;
      rows.set(p.y,center.x<anchor.x?Math.min(far,p.x):Math.max(far,p.x));
     }
     displayPerson(seat,p,step,path);
    }
    if(path){
     const spacing=rows?Math.ceil(Math.sqrt(points.length))*step/2:0;
     path.setAttribute('d',memberBranch(anchor,center,rows,spacing));
    }
   }
  }
  for(const [id,path] of links)if(!linked.has(id)){path.remove();links.delete(id);}
  for(const [id,node] of groups)if(!bundles.has(id)){node.remove();groups.delete(id);}
  for(const [id,node] of peopleNodes)if(!keep.has(id)){node.remove();peopleNodes.delete(id);}
  if(deferred&&!moving&&!fillFrame){
   fillFrame=win.requestAnimationFrame(()=>{
    fillFrame=0;
    if(available()){paintKey='';repaint();}
   });
  }
  badges.length=0;
  if(!markers.size)return;
  const hub=project('hub.growth');
  for(const [id,{dot,beam,owner,tag}] of markers){
   const p=project(id),origin=centers.get(owner)||(!owner&&hub);
   dot.hidden=!p;
   if(p){
    dot.style.transform='translate3d('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px,0)';
    if(tag){
     const left=p.x>width-212,below=p.y<38;
     const x=left?p.x-196:p.x+6,y=below?p.y+10:p.y-36;
     tag.hidden=anchor.k<(below?.22:.14)||x<1||x+190>width-1||y+24>height||blocked({x:x+95,y:y+11},95,12)||badges.some(b=>Math.abs(b.x-x)<192&&Math.abs(b.y-y)<26);
     if(!tag.hidden){badges.push({x,y,w:190,h:24});tag.dataset.left=String(left);tag.dataset.below=String(below);}
    }
   }
   if(!beam)continue;
   beam.style.display=origin&&p?'':'none';
   if(origin&&p){
    const mid=(origin.y+p.y)/2;
    beam.setAttribute('d','M'+origin.x+' '+origin.y+' C'+origin.x+' '+mid+' '+p.x+' '+mid+' '+p.x+' '+p.y);
   }
  }
 }
 function issueBlock(item,container){
  const section=add(container,'section','hg-issue');section.dataset.issue=item.id;
  const hero=add(section,'header','hg-hero');
  add(hero,'h3','',item.title);
  add(hero,'span','hg-stage',phases[item.phase]).dataset.state=item.phase;
  hero.title='议题 #'+item.id+' · '+clock(item.updated);
  add(section,'p','hg-summary',item.summary);
  const details=doc.createElement('section');details.className='hg-notes';
  add(details,'h4','hg-section','提报与审核记录');
  const meta=(label,value)=>{
   if(!value)return;
   const line=add(details,'div','hg-fact');
   add(line,'span','',label);add(line,'span','',value);
  };
  if(member&&member===item.proposer)meta('提报人',currentUser()?.name);
  if(!member&&item.participants.length){
   const people=add(section,'div','hg-participants');
   for(const person of item.participants){
    const label=add(people,'span','',person.name);label.dataset.active=String(live(directory.get(person.id)));
   }
  }
  const work=add(section,'div','hg-columns');
  const tasks=add(work,'section'),files=add(work,'section');
  add(tasks,'h4','hg-section','任务进展');
  for(const t of item.tasks){
   const cell=add(tasks,'div','hg-task');
   const head=add(cell,'div','hg-line');
   const who=participant(item,t.seat);
   const working=t.stage==='working'&&state==='live'&&t.until>Date.now()&&!finished(item)&&directory.get(t.seat)?.online===true;
   const stage=working?'working':t.stage==='working'?'claimed':t.stage;
   cell.dataset.state=stage;
   add(head,'b','',t.title);
   add(head,'span','hg-stage',working&&t.op?'正在'+(ops[t.op]||'处理'):stages[stage]).dataset.state=stage;
   if(who&&(!member||who.id!==member))add(cell,'small','hg-meta',who.name+(t.agent?' · Agent':''));
   if(t.progress)add(cell,'p','',t.progress);
   if(t.novaReview)add(cell,'small','hg-review','中枢核验 · '+t.novaReview);
   if(t.review)add(cell,'small','hg-review','复核 · '+t.review);
   if(t.change)meta(t.title,(t.branch||'候选 #'+t.change)+' · '+t.digest.slice(0,10));
  }
  const rows=new Map(item.files.map(row=>[row.path,visibleState(item,row)]));
  for(const edge of item.impact||[])if(!rows.has(edge.path))rows.set(edge.path,{...edge,state:'impact'});
  add(files,'h4','hg-section','影响文件');
  const targets=fileTargets(item,index);
  for(const row of rows.values()){
   const file=add(files,'div','hg-file');file.dataset.state=row.state;file.dataset.path=row.path;
   file.dataset.indexed=String(targets.has('code:'+row.path));
   const parts=row.path.split('/'),name=parts.pop();
   const line=add(file,'div','hg-line');
   add(line,'b','',name);
   add(line,'span','hg-stage',statusText(row)).dataset.state=row.state;
   const path=add(file,'small','hg-path',parts.join('/'));
   path.title=row.path;
   for(const edge of item.impact||[])if(edge.path===row.path){
    const region=edge.region&&!('/'+parts.join('/')).endsWith('/'+edge.region)?edge.region:'';
    const source=edge.from!==row.path?'关联 '+edge.from:'';
    const reason=item.tasks.some(t=>t.title===edge.reason&&t.paths.includes(row.path))?'':edge.reason;
    const note=[region,source,reason].filter(Boolean).join(' · ');
    if(note)add(file,'small','hg-impact',note);
   }
  }
  for(const fb of item.adoptedFeedback||[]){
   const box=add(details,'div','hg-fact hg-adopted');
   add(box,'span','','反馈');add(box,'span','',fb.content+'　— '+fb.authorName+(fb.votes?' · '+fb.votes+' 人共鸣':''));
  }
  const other=(item.origins||[]).filter(id=>!item.adoptedFeedback?.some(f=>f.id===id));
  if(other.length)meta('采纳反馈',other.map(id=>'#'+id).join(' / '));
  meta('验收条件',item.acceptance);
  meta('中枢审核',item.assessment);
  meta('撤回原因',item.reason);
  if(item.release){
   const local=chosen().installation,{id,sequence,sourceCommit,version}=item.release;
   // A version can be republished. Only the exact release and local phase
   // can describe what happened on this device.
   const complete=typeof id==='string'&&id.length>0&&Number.isSafeInteger(sequence)&&sequence>0&&typeof sourceCommit==='string'&&sourceCommit.length>0;
   const matches=row=>complete&&row?.id===id&&row.sequence===sequence&&row.sourceCommit===sourceCommit;
   let label=matches(local)?installationLabels.get(local.phase):null;
   if(local?.id!==id&&matches(local?.previous)){
    if(local.previous.phase==='committed')label='本机曾安装此版';
    if(local.previous.phase==='rolled_back')label='本机曾回退此版';
   }
   const commit=typeof sourceCommit==='string'&&sourceCommit?'提交 '+sourceCommit.slice(0,10):'提交编号待核对';
   meta('官方发布',version+' · '+commit+' · '+(label||'本机尚无安装回执'));
  }
  if(details.childElementCount>1)section.append(details);
  return section;
 }
 function groupRoster(fragment,rows){
  const box=add(fragment,'section','hg-group-overview');
  const summary=add(box,'div','hg-group-summary');
  const stable=rows.length===group.ids.length&&rows.every((row,i)=>row===people[group.start+i]);
  add(summary,'strong','',stable?'第 '+(group.start+1)+' 至 '+(group.start+rows.length)+' 位':'已选成员');
  const working=rows.filter(live).length,online=rows.filter(m=>m.online).length;
  add(summary,'span','',state==='live'?working+' 人工作中 · '+online+' 人在线':'状态未知');
  if(!rows.length){add(box,'p','hg-empty','这些成员已不在当前名单中');return;}
  const list=add(box,'ol','hg-group-list');
  // Only the public Eyra name and presence belong in this aggregate. No
  // additional member, avatar or task requests are made for the list.
  for(const row of rows){
   const item=add(list,'li','hg-group-member'),self=row.id===overview?.seat;
   const status=presence(row);
   item.dataset.state=status;item.dataset.self=String(self);
   add(item,'strong','',row.name);
   add(item,'span','',(self?'本人 · ':'')+statusName[status]);
  }
 }
 // Sections are stacked. Find the first visible body even when its title
 // has scrolled offscreen. Read geometry only on a scrolled refresh.
 function readingAnchor(scroller){
  const view=scroller.getBoundingClientRect(),issues=main.querySelectorAll('.hg-issue');
  let lo=0,hi=issues.length,anchor;
  while(lo<hi){
   const mid=(lo+hi)>>>1,issue=issues[mid],box=issue.getBoundingClientRect();
   if(box.bottom<=view.top){lo=mid+1;continue;}
   if(box.top<view.bottom)anchor={id:issue.dataset.issue,y:box.top-view.top};
   hi=mid;
  }
  return anchor;
 }
 let lastView;
 function render(){
  const data=chosen(),scroller=panel.parentElement;
  const view=group||(data&&data.seat+':'+member);
  const top=view&&view===lastView?scroller?.scrollTop||0:0;
  const anchor=top>0&&!group&&readingAnchor(scroller);
  lastView=view;
  syncPeople(people);
  const who=currentUser();
  const rows=group?.ids.map(id=>directory.get(id)).filter(Boolean);
  const items=group?[]:(data?.issues||[]).map(i=>memberAgenda(i,member)).filter(Boolean);
  if(headingEl&&panel.isConnected){
   const title=group?'共创成员 · '+rows.length+' 人':member?(who?.name||'成员议程'):'生长';
   headingEl.textContent=title;headingEl.title=title;headingEl.setAttribute('aria-label',title);
  }
  sync.dataset.state=state;
  sync.textContent=state==='offline'&&lastSync?'离线 · '+clock(lastSync):'';
  heading.hidden=!sync.textContent;
  const fragment=doc.createDocumentFragment();
  if(group)groupRoster(fragment,rows);
  else if(member&&who){
   requestAvatar(who);
   const banner=add(fragment,'div','hg-member-banner');
   banner.append(createRoleRing(seatIdentity(who),portraitOptions(who)));
   const info=add(banner,'div','hg-member-info');
   const activity=statusName[presence(who)];
   add(info,'strong','',who.id===overview?.seat?'本人 · '+activity:activity);
   if(who.bio)add(info,'span','',who.bio);
  }
  if(!group&&!items.length)add(fragment,'p','hg-empty',states[state]||(!data?'正在读取议程…':member?'暂无参与的议程':'暂无议题'));
  let target;
  for(const item of items){
   const section=issueBlock(item,fragment);
   if(anchor&&section.dataset.issue===anchor.id)target=section;
  }
  main.replaceChildren(fragment);
  if(target)scroller.scrollTop+=target.getBoundingClientRect().top-scroller.getBoundingClientRect().top-anchor.y;
  else if(scroller)scroller.scrollTop=top;
  bindMarkers();
 }
 function restart(){
  epoch++;queue.clear();win.clearTimeout(timer);
  if(expiryTimer)win.clearTimeout(expiryTimer);
  expiryTimer=0;loading=false;extraLoading=false;
 }
 function schedule(){
  win.clearTimeout(timer);
  if(available()&&['live','offline'].includes(state)){
   const wait=failures?Math.min(60000,3000*2**failures):3500;
   timer=win.setTimeout(()=>void poll(),wait);
  }
 }
 function clearData(){
  queue.clear();
  overview=personal=group=null;member=0;people=[];failures=0;lastSync=0;avatars.clear();
  peopleHost.replaceChildren();peopleNodes.clear();groups.clear();
  branches.replaceChildren();links.clear();
 }
 // A disconnect can retain the last public view, a change of account cannot.
 function unavailable(result){
  if(!['disabled','signedOut','seatChanged'].includes(result?.state))return false;
  restart();clearData();
  state=result.state==='seatChanged'?'offline':result.state;
  render();schedule();return true;
 }
 // Keep the overview and the selected member separate. A late reply from a
 // previous selection must never change the name, scroll position or files.
 async function poll(force=false){
  if(!available()||loading)return;
  const ticket=epoch;
  win.clearTimeout(timer);loading=true;
  const stale=()=>ticket!==epoch||!available();
  try{
   let result=await api.hub({action:'growth',seq:force?undefined:overview?.seq,validUntil:overview?.validUntil,peopleAfter:0});
   if(stale())return;
   if(!result?.ok){if(unavailable(result))return;throw Error();}
   if(overview&&overview.seat!==result.seat){unavailable({state:'seatChanged'});return;}
   if(!overview&&result.unchanged)throw Error('缺少议程快照');
   const raw=[...(result.people||[])];
   let pageData=result;
   while(pageData.peopleMore){
    const after=raw.at(-1)?.id;
    if(!Number.isSafeInteger(after)||after<=0)throw Error('成员目录缺少游标');
    pageData=await api.hub({action:'growth',peopleAfter:after,peopleSeat:result.seat});
    if(stale())return;
    if(!pageData?.ok){if(unavailable(pageData))return;throw Error('读取目录失败');}
    if(pageData.seat!==result.seat){unavailable({state:'seatChanged'});return;}
    if(!pageData.people?.length&&!pageData.peopleMore)break;
    if(!(pageData.people?.[0]?.id>after&&pageData.people.at(-1).id>=pageData.people[0].id))throw Error('成员目录已变化');
    raw.push(...pageData.people);
   }
   const rows=roster(raw);
   const changed=state!=='live'||expires<=Date.now()||!result.unchanged||JSON.stringify(rows)!==JSON.stringify(people)||
    JSON.stringify(result.installation)!==JSON.stringify(overview?.installation);
   if(!result.unchanged){
    if(overview?.seq===result.seq&&overview.issues.length>result.issues.length){
     result.issues.push(...overview.issues.slice(result.issues.length));result.more=overview.more;
    }
    overview=result;
   }else if(overview)overview.installation=result.installation;
   people=rows;
   let newMember=false;
   if(member&&!rows.some(m=>m.id===member)){member=0;personal=null;newMember=true;}
   if(member&&(changed||force||!personal||personal.validUntil<=Date.now())){
    const next=await api.hub({action:'growth',member});
    if(stale())return;
    if(!next?.ok){if(unavailable(next))return;throw Error('读取工位失败');}
    if(next.seat!==result.seat){unavailable({state:'seatChanged'});return;}
    if(personal?.seq===next.seq&&personal.issues.length>next.issues.length){
     next.issues.push(...personal.issues.slice(next.issues.length));next.more=personal.more;
    }
    personal=next;newMember=true;
   }
   failures=0;state='live';lastSync=Date.now();
   if(changed||newMember||force)render();
   else for(const [key,photo] of avatars){
    if(photo.avatar||photo.retry>Date.now())continue;
    const who=directory.get(photo.id),face=peopleNodes.get(photo.id)?.dataset.face;
    if(who&&key===avatarKey(who)&&(member===photo.id||face==='ring'||face==='grid'))requestAvatar(who);
   }
   void moreIfNeeded();
  }catch{
   if(stale())return;
   failures++;state='offline';render();
  }finally{
   if(ticket===epoch){loading=false;schedule();}
  }
 }
 async function moreIfNeeded(){
  const scroller=panel.parentElement,data=chosen(),ticket=epoch;
  if(group||extraLoading||!data?.more||!scroller||!scroller.clientHeight||state!=='live'||!available())return;
  if(scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop>260)return;
  extraLoading=true;
  try{
   const offset=data.issues.length;
   const next=await api.hub({action:'growth',member:member||undefined,offset});
   if(ticket!==epoch||data!==chosen()||!available())return;
   if(!next?.ok){if(unavailable(next))return;throw Error();}
   if(next.seat!==data.seat){unavailable({state:'seatChanged'});return;}
   if(!next.issues.length)throw Error();
   if(next.seq!==data.seq){void poll(true);return;}
   data.issues.push(...next.issues);data.more=next.more;
   data.validUntil=Math.min(data.validUntil,next.validUntil);
   render();win.requestAnimationFrame(moreIfNeeded);
  }catch{if(ticket===epoch){heading.hidden=false;sync.textContent='暂时无法读取更早的议程';}}
  finally{if(ticket===epoch)extraLoading=false;}
 }
 function stop(){active=false;restart();if(fillFrame){win.cancelAnimationFrame(fillFrame);fillFrame=0;}}
 function clear(){restart();clearData();state='loading';render();if(available())void poll(true);}
 const unsubscribe=api.onGrowthChanged?.(clear);
 win.addEventListener('pagehide',()=>{stop();unsubscribe?.();},{once:true});
 render();
 return {
  inspect(id){inspectedFile=id;annotate(id);},drawMarks,stop,bindNode,leave,
  get badges(){return badges;},
  get member(){return member;},
  get grouped(){return !!group;},
  get team(){return team;},
  get empty(){return !member&&!group&&state!=='loading'&&!overview?.issues?.length;},
  focusTarget(){return group?groups.get(group.start)||peopleNodes.get(group.ids[0]):peopleNodes.get(member);},
  mount(container,title){
   headingEl=title;container.append(panel);
   container.addEventListener('scroll',moreIfNeeded,{passive:true});
   render();win.requestAnimationFrame(moreIfNeeded);
  },
  indexed(next,position=growthLayout){
   if(center!==position){center=position;layoutKey='';}
   if(index!==next||layoutKey===''){index=next;render();}
  },
  start(){active=true;void poll(true);},
 };
}
