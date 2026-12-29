import {publicSpeaker,queueSpeech,speechReceipt} from './station-priority.mjs';
import {currentInteraction,primaryStations} from './station-map.mjs';

const duration=12_000, seats=new Map();
let office='', seen={}, activeTimer=0, lastTick=0, visible=true, atDesks=true, sampling=false, routeFor;
let stationFor=new Map(), nodeFor=new Map();
const storageKey=()=>office&&'link.speech.read.'+office;
function save(){
  if(storageKey())try{localStorage.setItem(storageKey(),JSON.stringify(seen));}catch{}
}
export function speechOffice(id){
  if(office===id)return;
  clearSpeech();office=id;seen={};
  if(storageKey())try{seen=JSON.parse(localStorage.getItem(storageKey())||'{}')||{};}catch{}
}
let loading=null;
// The server already knows office membership and delivery order. Ask for one
// bounded page per office, never fetch each station's private conversation.
export async function refreshSpeech(read){
  if(!office||loading||!visible||!atDesks||document.hidden)return;
  const scope=office;
  const pending=loading=read('/api/canvas-chat?recent=bubbles');
  try{
    const page=await pending;
    if(loading!==pending||scope!==office||page?.scope!=='bubbles'||!Array.isArray(page?.messages))return;
    presentSpeech(page.messages.flatMap(row=>{
      const text=row.brief?.trim().replace(/\s+/gu,' ');
      if(!text||'body' in row||!row.sender||row.check||row.is_check||row.status_check||row.priority==='silent')return [];
      return [{actor:row.sender,id:row.id,at:row.created*1000,seq:row.seq,
        targets:row.mentions,toName:row.reply_name,project:row.project_name,text:Array.from(text).slice(0,160).join('')}];
    }));
  }catch{
    // A temporarily unavailable summary feed must not clear the live canvas.
  }finally{if(loading===pending)loading=null;}
}
export function positionSpeech(stations,connector,localNodes){
  stationFor=primaryStations(stations);routeFor=connector;
  // Public desks share the artwork, but only the local D3 layer owns office speech.
  // A public account number must never resolve to a local speaker or recipient.
  nodeFor=localNodes??new Map([...document.querySelectorAll('#nodes .seat')].map(n=>[n.__data__.id,n]));
  for(const [key,slot] of seats){
    const desk=nodeFor.get(key)?.__data__,current=slot.queue[0];
    slot.queue=slot.queue.filter(e=>publicSpeaker(desk,e));
    if(current!==slot.queue[0])remove(slot);
    if(!slot.queue.length){seats.delete(key);continue;}
    if(slot.bubble)drawRoute(slot);
  }
  if(!seats.size&&activeTimer){clearInterval(activeTimer);activeTimer=0;lastTick=0;}
}
// A speech bubble can outlive a change of occupants. Keep only its
// explicitly addressed recipients on the shared station paths.
function drawRoute(slot){
  const event=slot.queue[0],from=nodeFor.get(slot.key)?.__data__;
  for(const target of new Set(event.targets||[])){
    const to=stationFor.get(target),prior=slot.paths.get(target);
    const valid=publicSpeaker(to,{})&&currentInteraction(from,to,event.at);
    if(valid&&prior?.id===to.id&&prior.observer===routeFor)continue;
    prior?.release?.();slot.paths.delete(target);
    if(valid&&routeFor){
      const release=routeFor(slot.key,to.id,event.at,'speech');
      slot.paths.set(target,{id:to.id,observer:routeFor,release});
    }
  }
}
function remove(slot){
  if(slot.bubble){
    const station=slot.bubble.parentElement;
    if(station)delete station.dataset.speaker;
    if(station?.getAttribute('aria-describedby')===slot.bubble.id)station.removeAttribute('aria-describedby');
    slot.bubble.remove();slot.bubble=null;
    station?.dispatchEvent(new Event('link-speech-change'));
  }
  for(const path of slot.paths.values())path.release?.();
  slot.paths.clear();
}
export function clearSpeech(){
  clearInterval(activeTimer);activeTimer=0;loading=null;
  for(const slot of seats.values())remove(slot);
  seats.clear();lastTick=0;
}
function show(slot){
  const node=nodeFor.get(slot.key), event=slot.queue[0];
  if(!node||!event)return;
  const targets=[...new Set(event.targets||[])],names=targets.map(id=>stationFor.get(id)?.name||event.targetNames?.[id]).filter(Boolean);
  const recipient=event.toName||names.join('、');
  const label=(event.speaker||node.__data__.name)+(recipient?' → '+recipient:'');
  if(event.member)node.dataset.speaker=event.member;
  const bubble=document.createElement('span');bubble.className='speech';bubble.dataset.priority=String(event.priority||3);
  const heading=document.createElement('strong');heading.className='speech-who';heading.textContent=label;
  const body=document.createElement('span');body.className='speech-text';body.textContent=event.text;
  bubble.append(heading,body);
  bubble.id='speech-'+crypto.randomUUID();
  node.setAttribute('aria-describedby',bubble.id);
  node.append(bubble);slot.bubble=bubble;slot.layout='';slot.announced=false;slot.remaining=duration;slot.readable=false;
  node.dispatchEvent(new Event('link-speech-change'));
  drawRoute(slot);
}
function place(slot,area,used,desks){
  const bubble=slot.bubble,station=bubble.parentElement;
  const seat=desks.get(station);
  if(!seat)return false;
  const waiting=slot.queue.length>1?'+'+(slot.queue.length-1):'';
  if(bubble.dataset.waiting!==waiting)bubble.dataset.waiting=waiting;
  const zoom=seat.width/station.offsetWidth;
  const x=seat.left+seat.width/2,y=seat.top+seat.height/2;
  if(!zoom||x<area.left||x>=area.right||y<area.top||y>=area.bottom)return false;
  const size=Math.min(1.8,Math.max(.6,1/zoom));
  const width=bubble.offsetWidth,w=width*zoom*size,h=bubble.offsetHeight*zoom*size;
  const left=Math.max(area.left+9,Math.min(area.right-w-9,x-w/2));
  const above=seat.top-9*zoom-h;
  const below=seat.bottom+9*zoom;
  const candidates=[[left,above],[seat.right+8,seat.top],[seat.left-w-8,seat.top],[left,below],[left,above-h-8],
    [area.left+8,seat.top],[area.right-w-8,seat.top]];
  for(const [l,t] of candidates){
    if(l<area.left+4||t<area.top+4||l+w>area.right-4||t+h>area.bottom-4)continue;
    if(used.some(r=>l<r.right+6&&l+w>r.left-6&&t<r.bottom+6&&t+h>r.top-6))continue;
    // After wrapping, the old "above" position can cover the previous row.
    // The speaker's own box is already excluded by the anchored candidates.
    let blocked=false;
    for(const r of desks.values()){
      if(l<r.right+2&&l+w>r.left-2&&t<r.bottom+2&&t+h>r.top-2){blocked=true;break;}
    }
    if(blocked)continue;
    used.push({left:l,top:t,right:l+w,bottom:t+h});
    const key=[l,t,zoom,x,seat.top,h,w,slot.queue.length].join('|');
    if(slot.layout!==key){
      slot.layout=key;
      bubble.style.scale=String(size);
      bubble.style.translate='calc(-50% + '+((l+w/2-x)/zoom)+'px) '+((t+h-seat.top)/zoom+9)+'px';
      bubble.style.setProperty('--tail',Math.max(12,Math.min(width-12,(x-l)/(zoom*size)))+'px');
      bubble.toggleAttribute('data-side',t!==above&&t!==below);
      bubble.toggleAttribute('data-below',t===below);
    }
    return true;
  }
  return false;
}
function announce(bubble){
  let live=document.getElementById('station-speech-live');
  if(!live){
    live=document.createElement('div');live.id='station-speech-live';
    live.setAttribute('role','status');live.setAttribute('aria-atomic','true');
    document.body.append(live);
  }
  live.textContent=[...bubble.children].map(n=>n.textContent).join('，');
}
function speechHidden(surface){
  if(!visible||!atDesks||document.hidden||!seats.size)return true;
  if(surface.matches('[data-moving],[data-dragging],[data-arranging]')){
    // CSS hides speech during these gestures. No geometry or focus IPC is
    // needed until the reader can see the bubble again.
    if(lastTick){
      lastTick=0;
      for(const slot of seats.values()){
        slot.readable=false;slot.bubble?.removeAttribute('data-fading');
      }
    }
    return true;
  }
  return false;
}
async function tick(){
  if(sampling)return;
  const surface=document.getElementById('surface');
  if(speechHidden(surface))return;
  sampling=true;
  try{
    const watching=window.linkDesktop?.observing?await window.linkDesktop.observing().catch(()=>document.hasFocus()):document.hasFocus();
    if(speechHidden(surface))return;
    if(!watching&&![...seats.values()].some(slot=>slot.bubble))return;
    const now=performance.now(),delta=lastTick?Math.min(600,now-lastTick):0;lastTick=now;
    const area=surface.getBoundingClientRect();
    const used=[...document.querySelectorAll('.zoom-tools,#portrait-space:not([hidden]),#station-note:not([hidden]),.pair-detail:not([hidden]),#activity:not(:empty)')].map(el=>el.getBoundingClientRect());
    // Public desks are collision obstacles only. Never add them to nodeFor.
    const desks=new Map();
    for(const node of surface.getElementsByClassName('seat')){
      const rect=node.getBoundingClientRect();
      if(rect.width&&rect.height)desks.set(node,rect);
    }
    for(const [key,slot] of seats){
      if(!slot.bubble&&watching)show(slot);
      if(!slot.bubble)continue;
      const bubble=slot.bubble;
      const visibleHere=place(slot,area,used,desks);
      bubble.toggleAttribute('data-parked',!visibleHere);
      const readable=watching&&visibleHere&&bubble.checkVisibility({visibilityProperty:true,opacityProperty:true});
      if(readable&&!slot.announced){announce(bubble);slot.announced=true;}
      if(readable&&slot.readable)slot.remaining-=delta;
      slot.readable=readable;
      // Sampling measures readable time only. CSS interpolates the final
      // fade at compositor speed, including when reading is interrupted.
      const fade=readable&&slot.remaining>0&&slot.remaining<=700;
      if(fade&&!bubble.hasAttribute('data-fading'))bubble.style.setProperty('--speech-fade',slot.remaining+'ms');
      bubble.toggleAttribute('data-fading',fade);
      if(slot.remaining>0)continue;
      const read=slot.queue.shift();remove(slot);
      seen[key]=speechReceipt(seen[key],read);save();
      if(slot.queue.length)show(slot);else seats.delete(key);
    }
    if(!seats.size){clearInterval(activeTimer);activeTimer=0;lastTick=0;}
  }finally{sampling=false;}
}
function visibilityChanged(){
  lastTick=0;for(const slot of seats.values()){slot.readable=false;slot.bubble?.removeAttribute('data-fading');}
  if(!visible||document.hidden||!atDesks){
    clearInterval(activeTimer);activeTimer=0;
    return;
  }
  if(seats.size&&!activeTimer)activeTimer=setInterval(()=>void tick(),300);
  if(seats.size)void tick();
}
export function setSpeechVisible(shown){
  atDesks=shown;visibilityChanged();
}
window.addEventListener('pagehide',()=>setSpeechVisible(false),{once:true});
document.addEventListener('visibilitychange',visibilityChanged);
window.addEventListener('focus',visibilityChanged);
window.addEventListener('blur',visibilityChanged);
window.linkDesktop?.onVisibility?.(shown=>{visible=shown;visibilityChanged();});

export function presentSpeech(events){
  for(const event of events){
    const key=event.seat||stationFor.get(event.actor)?.id,read=seen[key];
    if(!key||!publicSpeaker(nodeFor.get(key)?.__data__,event)||!event.text?.trim()||!Number.isFinite(event.at)||!event.id)continue;
    if(read?(event.id===read[2]||event.at<read[0]||event.at===read[0]&&(event.seq||0)<=read[1]):event.at<Date.now()-300000)continue;
    let slot=seats.get(key);
    if(!slot){slot={key,paths:new Map(),queue:[],bubble:null};seats.set(key,slot);}
    if(queueSpeech(slot.queue,event)){
      remove(slot);
      if(activeTimer&&!sampling)void tick();
    }
  }
  if(seats.size&&!activeTimer)visibilityChanged();
}
