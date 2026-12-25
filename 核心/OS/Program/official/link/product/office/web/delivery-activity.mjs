import {primaryStations} from './station-map.mjs';

const phases = [
  ['sent_at','已发出'], ['accepted_at','宿主已接收'], ['presented_at','本人已取件'], ['acknowledged_at','本人已签收'],
];
const layer = document.getElementById('delivery-lines');
const route = layer.querySelector('path.delivery-route');
const arrival = layer.querySelector('.delivery-pin');
const lifetime = 600_000;
let seats = new Map(), rows = new Map(), pending = [], active, timer, initialized = false, inFlight = false;
let signature = '', routeFor, pointFor, generation = 0;

function latest(row) { return phases.findLast(([key])=>row[key]); }
function drawRoute() {
  const row = active && rows.get(active.id);
  const from = row && seats.get(row.source), to = row && seats.get(row.target);
  const local = to && (!from || from.id === to.id) && pointFor?.(to.id);
  const d = from && to && from.id !== to.id && routeFor?.(from.id,to.id);
  layer.style.display = d || local ? '' : 'none';
  layer.toggleAttribute('data-local', !!local);
  if (!d && !local) return;
  if (local) {
    // Same station or external sender. A small incoming chevron moves
    // to a tick only on acknowledgement. Never draw a self-loop.
    arrival.setAttribute('transform','translate('+(local.x+45)+' '+(local.y-68)+')');
    arrival.setAttribute('d',active.phase==='acknowledged_at'?'M-9 0l6 6L9 -7':'M-7 -5l7 6 7-6 M-7 2l7 6 7-6');
    return;
  }
  arrival.setAttribute('d','M-6 0L0 -6L6 0L0 6Z');
  route.setAttribute('d',d);
  if (active.phase !== 'sent_at') {
    const end = route.getPointAtLength(route.getTotalLength());
    arrival.setAttribute('transform','translate('+end.x+' '+end.y+')');
  }
}

function play() {
  clearTimeout(timer);
  active = null;
  while (pending.length && !active) {
    const event = pending.shift();
    if (rows.has(event.id) && Date.now() - event.at * 1000 < lifetime) active = event;
  }
  drawRoute();
  if (!active) return;
  const row = rows.get(active.id);
  const sent = active.phase==='sent_at';
  layer.dataset.phase = active.phase;
  layer.dataset.delivery = active.id;
  const local=layer.hasAttribute('data-local');
  for (const el of [route,arrival]) el.getAnimations().forEach(animation=>animation.cancel());
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('reduce-motion')) {
    if (sent && !local) route.animate([{strokeDashoffset:'1'}, {strokeDashoffset:'0'}],{duration:1000,easing:'ease-out'});
    else arrival.animate([{opacity:.25},{opacity:1},{opacity:.5}],{duration:900});
  }
  timer = setTimeout(play,sent && row.brief ? Math.min(7000,Math.max(3200,row.brief.length*100)) : 1200);
}

export function positionDeliveries(stations, connector, point) {
  seats = primaryStations(stations);
  routeFor = connector;
  pointFor = point;
  drawRoute();
}

// Delivery flashes are ephemeral. Receipts live on the server. On a
// hidden surface release both the timer and the animations immediately.
export function pauseDeliveries() {
  generation++;
  pending=[];active=null;
  clearTimeout(timer);
  for(const el of [route,arrival])el.getAnimations().forEach(a=>a.cancel());
  layer.style.display='none';
  layer.removeAttribute('data-delivery');
}
export function clearDeliveries(){
  pauseDeliveries();
  rows.clear();initialized=false;signature='';
}

export async function refreshDeliveries(read) {
  if (inFlight) return;
  inFlight = true;
  const turn = generation;
  try {
    const data = await read('/api/canvas-deliveries');
    if (turn !== generation) return;
    const visible = data.deliveries.filter(r=>seats.has(r.target) && latest(r));
    visible.sort((a,b)=>b[latest(b)[0]]-a[latest(a)[0]] || a.delivery_id.localeCompare(b.delivery_id));
    const key = JSON.stringify(visible.map(r=>[r.delivery_id,r.brief,...phases.map(([p])=>r[p])]));
    if (initialized && key===signature) return;
    const events = [];
    for (const row of visible) {
      const old = rows.get(row.delivery_id);
      if (!initialized) continue;
      for (const [phase] of phases) if (row[phase] && !old?.[phase]) {
        events.push({id:row.delivery_id,phase,at:row[phase]});
      }
    }
    initialized = true;
    signature = key;
    rows = new Map(visible.map(r=>[r.delivery_id,r]));
    pending=pending.concat(events.sort((a,b)=>a.at-b.at)).slice(-64);
    if (!active || !rows.has(active.id)) play();
  } catch { /* Keep the last known deliveries until the next office poll. */ }
  finally { inFlight = false; }
}
