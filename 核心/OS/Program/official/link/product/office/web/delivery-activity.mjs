import {currentInteraction,primaryStations} from './station-map.mjs';

const phases = [
  ['sent_at','已发出 · 待取件'], ['accepted_at','已接纳 · 待取件'],
  ['presented_at','已取件 · 待签收'], ['acknowledged_at','已签收'],
];
const caption = document.getElementById('activity');
const lifetime = 600_000;
let seats = new Map(), rows = new Map(), pending = [], active, timer, inFlight;
let feedback, release, current, notice;

// The only text allowed from a canvas delivery is the sender's public brief.
// Don't retain the response, display an actor ID, or fall back to a private body.
function delivery(row, now) {
  if (!row || typeof row.delivery_id !== 'string' || !row.delivery_id || !seats.has(row.target) ||
      'body' in row || row.is_check || row.check || row.status_check || row.priority === 'silent') return;
  const stage = phases.findLast(([key])=>Number.isFinite(row[key]) && row[key] > 0);
  if (!stage) return;
  const [phase,label] = stage, at = row[phase]*1000;
  if (now-at >= lifetime || at > now+5000) return;
  const brief = typeof row.brief === 'string' ?
    [...row.brief.replace(/\s+/gu,' ').trim()].slice(0,120).join('') : '';
  return {id:row.delivery_id,source:row.source,target:row.target,phase,label,at,brief};
}

function nameOf(seat) { return seat?.occupantName || seat?.name || '工位'; }
function part(type,text) {
  const el=document.createElement('span');
  el.className='delivery-'+type;
  el.textContent=text;
  return el;
}

// Station arrivals and access confirmations own this same safe area first.
// Restoring our own node leaves their timers, and speech at the desks, alone.
export function restoreDeliveryCaption() {
  if (!notice || caption.textContent || caption.classList.contains('away')) return;
  if (current && seats.has(current.target) && Date.now()-current.at < lifetime) caption.replaceChildren(notice);
}

function show(row) {
  const target = seats.get(row?.target);
  if (!target) {
    notice?.remove();
    notice = current = null;
    return;
  }
  const source = seats.get(row.source);
  const from = source ? nameOf(source) : row.source==='owner' ? '本机' : '工位通知';
  const time=new Date(row.at);
  const clock=[time.getHours(),time.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
  const next=part('activity','');
  next.dataset.phase=row.phase;
  const line=part('meta','');
  line.append(part('time',clock),part('from',from),part('arrow','→'),part('to',nameOf(target)),part('stage',row.label));
  next.append(line);
  if (row.brief) next.append(part('brief',row.brief));
  if (notice?.parentNode===caption) notice.replaceWith(next);
  current=row;
  notice=next;
  restoreDeliveryCaption();
}

// Only the active receipt owns a visual state. Older receipts can still
// be read in the caption without being replayed as present activity.
function drawRoute() {
  release?.();release=null;
  const row=active&&rows.get(active.id);
  if(!row||!feedback)return;
  const from=seats.get(row.source),to=seats.get(row.target);
  if(!to||to.binding_invalid||row.at<(to.started||0))return;
  if(from&&from.id!==to.id&&!currentInteraction(from,to,row.at))return;
  const stop=feedback(from&&from.id!==to.id?from.id:null,to.id,row.at,row.phase);
  if(typeof stop==='function')release=stop;
}

function stopRoute(){
  active=null;
  release?.();release=null;
}

// Replay recent deliveries newest first, once each at their actual latest
// stage. Keep the newest caption at rest until it leaves the ten-minute feed.
function play() {
  clearTimeout(timer);
  stopRoute();
  const now=Date.now();
  for(const [id,row] of rows)if(now-row.at>=lifetime||!seats.has(row.target))rows.delete(id);
  while (pending.length && !active) active=rows.get(pending.shift());
  const row=active || rows.values().next().value;
  if(current!==row)show(row);
  if(!row)return;
  const left=row.at+lifetime-now;
  if(!active){
    timer=setTimeout(play,left);
    return;
  }
  drawRoute();
  timer=setTimeout(play,Math.min(left, Math.max(4200,row.brief.length*90)));
}

export function positionDeliveries(stations, observer) {
  const before=seats,previous=feedback;
  seats=primaryStations(stations);
  feedback=observer;
  if(current && !seats.has(current.target))return play();
  if(current && [current.source,current.target].some(id=>nameOf(before.get(id))!==nameOf(seats.get(id))))show(current);
  if(active&&(previous!==feedback||[active.source,active.target].some(id=>{
    const a=before.get(id),b=seats.get(id);
    return a?.id!==b?.id||a?.started!==b?.started||a?.binding_invalid!==b?.binding_invalid;
  })))drawRoute();
}

// A hidden or replaced office must not accept a late response. Clearing the
// snapshot also means the first read on return can show the same receipt.
export function pauseDeliveries(){
  inFlight?.abort();
  inFlight=null;
  pending=[];
  rows.clear();
  clearTimeout(timer);
  stopRoute();
  show(null);
}

export function clearDeliveries(){
  pauseDeliveries();
  seats.clear();
  feedback=null;
}

export async function refreshDeliveries(read) {
  if(inFlight || document.hidden)return;
  const request=inFlight=new AbortController();
  try {
    const data=await read('/api/canvas-deliveries',{signal:request.signal});
    if (request!==inFlight || document.hidden || !Array.isArray(data?.deliveries))return;
    const now=Date.now(),next=new Map(),events=[];
    const visible=data.deliveries.map(r=>delivery(r,now)).filter(Boolean)
      .sort((a,b)=>b.at-a.at || a.id.localeCompare(b.id));
    for (const row of visible) {
      if(next.has(row.id))continue;
      const old=rows.get(row.id);
      if(old && old.phase===row.phase && old.at===row.at && old.brief===row.brief &&
          old.source===row.source && old.target===row.target) next.set(row.id,old);
      else {next.set(row.id,row);events.push(row.id);}
    }
    rows=next;
    // Coalesce rapid transitions. A batch cannot queue a stale stage behind a
    // receipt, or make a fresh dispatch wait behind minutes of old animations.
    pending=[...new Set([...events,...pending])].filter(id=>rows.has(id)).slice(0,6);
    if(events.length || current && !rows.has(current.id))play();
  } catch (error) {
    if(request===inFlight && [401,403,404,410].includes(error?.status))clearDeliveries();
  } finally {
    if(request===inFlight)inFlight=null;
  }
}
