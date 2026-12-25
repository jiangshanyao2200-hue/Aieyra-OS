// AI-CHAIN: link.canvas -> lib.domain | Paired stations expose only the public projection. | link | link.team
import {createSpatialDomain,expansionPlacement,attachPanelResize} from './spatial-domain.mjs';
const status={waiting:'需决定',offline:'离线',error:'受阻',lost:'失联',sync:'正在同步',working:'工作中',idle:'待命',unconfigured:'待配置'};
const inStudio=m=>m.areas?.length&&['idle','unconfigured'].includes(m.state);
const caption=m=>inStudio(m)?'协调中':status[m.state]||'待命';
const stateOf=m=>inStudio(m)?'working':m.state;
function element(name,cls,text){
 const n=document.createElement(name);n.className=cls;
 if(text)n.textContent=text;return n;
}
export function showPair(b,seat){
 const people=seat.osSeat?.members;
 if(!people){
  b.querySelector('.member-states')?.remove();b.removeAttribute('data-pair');b.setAttribute('role','button');if(!b.hasAttribute('aria-expanded'))b.setAttribute('aria-expanded','false');return;
 }
 b.dataset.pair=seat.program;b.setAttribute('role','button');
 if(!b.hasAttribute('aria-expanded'))b.setAttribute('aria-expanded','false');
 let states=b.querySelector('.member-states');
 if(!states){states=element('span','member-states');b.querySelector('.seat-art').append(states);}
 const portraits=b.querySelectorAll('.portrait');
 people.forEach((m,i)=>{
  const dot=states.children[i]||element('i','member-state');
  dot.dataset.member=m.id;dot.dataset.state=stateOf(m);
  dot.setAttribute('aria-label',m.name+'，'+caption(m));
  if(!dot.parentElement)states.append(dot);
  if(portraits[i]){
   portraits[i].dataset.member=m.id;
   portraits[i].dataset.state=stateOf(m);
  }
 });
 while(states.childElementCount>people.length)states.lastElementChild.remove();
}
export function setupPairDetail(surface,note,reduced,{points,camera,portrait}){
 const pane=element('section','pair-detail');pane.hidden=true;
 pane.setAttribute('role','region');pane.id='pair-detail';pane.dataset.spatialCard='';
 const content=element('div','pair-content'),sizes=new Map();
 // A single screen-space layer follows the selected seat. It never writes to the map.
 pane.append(content,note.element);surface.append(pane);
 let anchor=null,key='',drag=null,choice=null,metrics=null;
 const position=()=>anchor.publicDetail?anchor.publicDetail.point():points().get(anchor.dataset.seat);
 const sizeKey=()=>anchor.publicDetail?'public:'+anchor.dataset.seat:anchor.dataset.seat;
 function render(){
  if(anchor.publicDetail){
   content.hidden=true;note.hide();
   pane.style.setProperty('--panel-accent',anchor.style.getPropertyValue('--station-accent'));
   pane.setAttribute('aria-label',anchor.querySelector('.name span').textContent+' 工位详情');
   anchor.publicDetail.mount(pane);return;
  }
  const seat=anchor.__data__,members=seat.osSeat?.members;
  pane.style.setProperty('--panel-accent',getComputedStyle(anchor).getPropertyValue('--work-color').trim()||'#bcd7fa');
  content.hidden=!members;
  if(!members){
    key='';content.replaceChildren();note.show(anchor);pane.setAttribute('aria-label',seat.name+' 工位详情');return;
  }
  note.hide();
  const next=JSON.stringify(members.map(({events,actor,...m})=>m));
  if(key===next)return;key=next;
  pane.setAttribute('aria-label',seat.name+' 协作详情');
  const top=content.scrollTop;
  const shared=members.length>1&&members.every(m=>caption(m)===caption(members[0]))?caption(members[0]):'';
  const nodes=members.map(m=>{
   const cell=element('div','pair-person'),header=element('header','pair-person-title');
   cell.dataset.member=m.id;cell.dataset.state=stateOf(m);
   const state=element('span','member-state');state.dataset.state=stateOf(m);
   header.append(state,element('strong','',m.name));
   if(!shared)header.append(element('small','',caption(m)));
   cell.append(header);
   const current=!['lost','offline','sync'].includes(m.state);
   const summary=['working','waiting','error'].includes(m.state)?[m.summary,m.assignment].find(t=>t&&t!==caption(m)):'';
   const task=summary||m.label;
   if(task&&task!==caption(m)){
    cell.append(element('small','pair-caption',summary&&summary===m.summary?'任务简报':summary?'任务分工':'职责'));
    cell.append(element('div','pair-task',task));
   }
   if(summary&&m.assignment&&summary!==m.assignment&&m.assignment!==caption(m))cell.append(element('div','pair-assigned',m.assignment));
   if(m.state==='working'&&m.running>1)cell.append(element('span','pair-running',m.running+' 项进行中'));
   if(m.lastCompletion?.at){
    const at=new Date(m.lastCompletion.at);
    const time=element('time','pair-return','最近交付  '+(Number.isFinite(+at)?at.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):''));
    if(Number.isFinite(+at))time.dateTime=at.toISOString();
    cell.append(time);
    const title=m.lastCompletion.title;
    if(title&&title!=='已交付'&&title!==summary)cell.append(element('span','pair-recent',title));
   }else cell.append(element('span','pair-return','暂无交付'));
   if(current)for(const job of m.areas||[]){
    const line=element('div','pair-area');
    line.append(element('span','','绘图专家'),element('b','','@'+job.coord),element('span','',job.state));cell.append(line);
   }
   return cell;
  });
  if(shared){
   const overview=element('div','pair-overview');
   overview.append(element('strong','',shared),element('span','',members.length+' 位成员'));
   nodes.unshift(overview);
  }
  content.replaceChildren(...nodes);content.scrollTop=top;
 }
 function size(value){
  pane.style.width=(value?.width||(content.hidden?342:438))+'px';
  pane.style.height=value?value.height+'px':'auto';pane.toggleAttribute('data-sized',!!value);
 }
 // Measure on open and resize. A camera frame only needs the existing dimensions.
 function measure(){
  if(!anchor?.isConnected||pane.hidden)return;
  metrics={width:pane.offsetWidth,height:pane.offsetHeight,seatWidth:anchor.offsetWidth,seatHeight:anchor.offsetHeight,
   view:{x:12,y:34,width:surface.clientWidth-24,height:surface.clientHeight-82}};
  place();
 }
 function place(track=false){
  if(!anchor?.isConnected||pane.hidden)return;
  const pos=position();
  if(!pos)return;
  const {x:tx,y:ty,scale:k}=camera();
  const p={x:tx+pos.x*k,y:ty+pos.y*k};
  const {width,height,seatWidth,seatHeight,view}=metrics;
  const w=seatWidth*k,h=seatHeight*k;
  if(!choice||track&&!pane.hasAttribute('data-resizing')){
   const source={x:p.x-w/2,y:p.y-h/2,width:w,height:h};
   const face=portrait();
   const reserved=face?[{x:face.left,y:face.top,width:face.right-face.left,height:face.bottom-face.top}]:[];
   const best=expansionPlacement(source,{width,height},view,[],{prefer:choice?.dir,reserved});
   choice={dir:best.direction,dx:best.x-p.x,dy:best.y-p.y};
  }
  const dir=choice.dir;
  const clamp=(v,min,space)=>Math.max(min,Math.min(v,min+space));
  const x=clamp(dir==='right'?p.x+w/2+12:dir==='left'?p.x-w/2-12-width:p.x+choice.dx,view.x,view.width-width);
  const y=clamp(dir==='down'?p.y+h/2+12:dir==='up'?p.y-h/2-12-height:p.y+choice.dy,view.y,view.height-height);
  resize.grip.toggleAttribute('data-left',dir==='left');
  resize.grip.toggleAttribute('data-top',dir==='up');
  pane.dataset.direction=dir;
  const pivot=(v,n)=>Math.max(0,Math.min(n,v))+'px';
  Object.assign(pane.style,{left:x+'px',top:y+'px',transformOrigin:pivot(p.x-x,width)+' '+pivot(p.y-y,height)});
 }
 const resize=attachPanelResize(pane,{label:'调整工位详情大小',
  limits:()=>({minWidth:content.hidden?268:354,minHeight:154,maxWidth:surface.clientWidth-24,maxHeight:surface.clientHeight-82}),
  apply(value,commit,cancelled){
   if(!anchor)return;
   const id=sizeKey();
   if(commit){if(value)sizes.set(id,value);else sizes.delete(id);}
   size(cancelled?sizes.get(id):value);measure();
  }});
 let measureFrame=0;
 const cancelMeasure=()=>{if(measureFrame){cancelAnimationFrame(measureFrame);measureFrame=0;}};
 const scheduleMeasure=()=>{
  if(typeof requestAnimationFrame!=='function'){measure();return;}
  if(!measureFrame)measureFrame=requestAnimationFrame(()=>{measureFrame=0;measure();});
 };
 const observer=new ResizeObserver(scheduleMeasure);
 const engine=createSpatialDomain({reduced,nodes:()=>[pane],mount(){
    pane.hidden=false;render();size(sizes.get(sizeKey()));
  },
  state(phase){
   surface.dataset.pairPhase=phase;pane.inert=phase==='collapsing'||phase==='collapsed';
   if(phase==='collapsing'){
    cancelMeasure();observer.disconnect();resize.cancel();
   }else if(phase==='expanding'){
    observer.observe(pane);observer.observe(surface);measure();
   }
  },
  release(){
   cancelMeasure();
   anchor?.publicDetail?.release();
   pane.hidden=true;content.replaceChildren();key='';note.hide();
   anchor?.setAttribute('aria-expanded','false');anchor?.removeAttribute('aria-controls');anchor=null;
  }});
 function close(now=false,restoreFocus=false){
  const target=anchor;
  const hadFocus=restoreFocus||pane.contains(document.activeElement);
  engine.set(false,now);
  if(hadFocus&&target?.isConnected&&!surface.querySelector('#nodes')?.inert){
   target.focus({preventScroll:true});
  }
 }
 function toggle(n){
  if(n===anchor&&engine.open){close(false,document.activeElement===n||pane.contains(document.activeElement));return;}
  if(n!==anchor){close(true);choice=null;anchor=n;}
  anchor.setAttribute('aria-expanded','true');anchor.setAttribute('aria-controls',pane.id);
  engine.set(true);
 }
 surface.addEventListener('pointerdown',e=>{drag=e.button===0?{x:e.clientX,y:e.clientY}:null;},true);
 surface.addEventListener('click',e=>{
  if(e.defaultPrevented)return;
  const n=e.target.closest('.seat');
  if(e.detail&&(!drag||Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>5))return;
  if(n)toggle(n);
  else if(engine.open&&!pane.contains(e.target))close();
 });
 document.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'&&engine.open){
   const modalOpen=document.querySelector('dialog[open],:popover-open');
   if(modalOpen&&!pane.contains(e.target)&&e.target!==anchor)return;
   e.preventDefault();e.stopImmediatePropagation();close(false,true);
  }
  else if(['Enter',' '].includes(e.key)&&!e.repeat&&e.target.closest?.('.seat')){
   e.preventDefault();toggle(e.target.closest('.seat'));
  }
 },true);
 return {close,get open(){return engine.open;},track(){if(engine.open)place(true);},refresh(){
  if(!engine.open)return;
  if(!anchor?.isConnected||!position()){close(true);return;}
  render();place();
 }};
}
