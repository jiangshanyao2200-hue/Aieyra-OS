// AI-CHAIN: hub.map -> lib.canvas | Screen-space inspection and drag cancellation on the shared canvas. | center | center.city, center.map
import {alongRoute,fibrePath,cornerRatio,signalTiming} from './neural-space.mjs';
import {moveWindow,windowBounds} from '../UI/os-window-shell.mjs';
import {hubGlyphs} from './insights.mjs';
import {boardTopics} from './knowledge-context.mjs';

// A manually placed detail stays at screen scale. The next selection uses
// automatic framing again. No document handlers survive a missed release.
export function bindInspectionDrag(card,area,paint,settled){
 const head=card.querySelector('.hub-block-head'),win=card.ownerDocument.defaultView;
 const minimum={width:1,height:1};
 let drag=null,position=null,suppress=false;
 function end(cancelled=false){
  const saved=drag;drag=null;
  if(cancelled&&saved?.changed){
   position=saved.before;
   if(!position)delete card.dataset.placed;
   paint();
  }
  if(saved?.changed)suppress=true;
  if(saved?.handle.hasPointerCapture(saved.id))saved.handle.releasePointerCapture(saved.id);
  delete card.dataset.moving;
  if(saved?.changed)settled?.();
 }
 const onClick=e=>{
  if(suppress&&e.detail){suppress=false;e.stopImmediatePropagation();e.preventDefault();}
 };
 const onDown=e=>{
  suppress=false;
  if(e.button!==0||!e.isPrimary||drag||e.target.closest('button,input,a,.hub-stat,[contenteditable]')||card.inert||!area())return;
  e.preventDefault();e.stopPropagation();
  const r=card.getBoundingClientRect(),a=card.parentElement.getBoundingClientRect();
  drag={before:position?{...position}:null,handle:e.target,id:e.pointerId,x:e.clientX,y:e.clientY,edge:'',start:{left:r.left-a.left,top:r.top-a.top,width:r.width,height:r.height}};
  drag.handle.setPointerCapture(e.pointerId);
 };
 const onMove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!(e.buttons&1)){end();return;}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.changed&&Math.hypot(dx,dy)<4)return;
  drag.changed=true;
  position=moveWindow(drag,dx,dy,area(),minimum);
  card.dataset.placed='true';card.dataset.moving='true';paint();
 };
 const endHandlers=[['pointerup',false],['pointercancel',true],['lostpointercapture',true]].map(([name,cancelled])=>{
  const fn=e=>{if(e.pointerId===drag?.id)end(cancelled);};
  head.addEventListener(name,fn);
  return [name,fn];
 });
 const onBlur=()=>end(true);
 const onKeyDown=e=>{
  if(drag&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();end(true);}
 };
 head.addEventListener('click',onClick,true);
 head.addEventListener('pointerdown',onDown);
 head.addEventListener('pointermove',onMove);
 win.addEventListener('blur',onBlur);
 win.addEventListener('keydown',onKeyDown,true);
 return {end,get busy(){return !!drag;},
  reset(){end();position=null;delete card.dataset.placed;},
  constrain(topLeft,width,height){
   if(position)position=windowBounds({...position,width,height},area(),false,minimum);
   return position||windowBounds({...topLeft,width,height},area(),false,minimum);
  },
  destroy(){
   end(true);
   head.removeEventListener('click',onClick,true);
   head.removeEventListener('pointerdown',onDown);
   head.removeEventListener('pointermove',onMove);
   for(const [name,fn] of endHandlers)head.removeEventListener(name,fn);
   win.removeEventListener('blur',onBlur);
   win.removeEventListener('keydown',onKeyDown,true);
  },
 };
}

// Compare identities, not pixels. High frequency movement only schedules a
// single hit check per animation frame. Expiry confirms the target again.
export function dwellGate(clock,show,hide){
 let timer=0,hot='',pending='',last;
 function cancel(){
  clock.clearTimeout(timer);timer=0;pending='';last=null;
  if(hot){hot='';hide();}
 }
 function move(candidate){
  const key=candidate?.key;
  if(!key){cancel();return;}
  if(key===hot||key===pending){last=candidate;return;}
  cancel();last=candidate;pending=key;
  timer=clock.setTimeout(()=>{
   if(pending!==key)return;
   pending='';timer=0;hot=key;show(last);
  },500);
 }
 return {move,cancel};
}

export function bindBoardHover(stage,{locate,show,hide}){
 const doc=stage.ownerDocument,win=doc.defaultView;
 let frame=0,pointer,lastX=NaN,lastY=NaN,lastCandidate;
 const read=(force=false)=>{
  if(!pointer||doc.hidden)return;
  const {x,y}=pointer;
  if(!force&&x===lastX&&y===lastY)return lastCandidate;
  lastX=x;lastY=y;
  const el=doc.elementFromPoint(x,y);
  lastCandidate=el&&stage.contains(el)?locate(el,x,y):undefined;
  return lastCandidate;
 };
 const gate=dwellGate(win,item=>{
  const current=read(true);
  if(current?.key===item.key)show(current);
  else gate.cancel();
 },hide);
 function cancel(){
  if(frame)win.cancelAnimationFrame(frame);
  pointer=null;frame=0;lastX=lastY=NaN;lastCandidate=undefined;gate.cancel();
 }
 const onMove=e=>{
  if(e.buttons||e.pointerType==='touch'||!e.isPrimary){cancel();return;}
  if(pointer&&e.clientX===pointer.x&&e.clientY===pointer.y)return;
  pointer={x:e.clientX,y:e.clientY};
  if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;gate.move(read());});
 };
 const cancelNames=['pointerleave','pointerdown','pointercancel','wheel','keydown','scroll'];
 const onVis=()=>{if(doc.hidden)cancel();};
 stage.addEventListener('pointermove',onMove,true);
 for(const name of cancelNames){
  stage.addEventListener(name,cancel,{capture:name!=='pointerleave',passive:true});
 }
 doc.addEventListener('visibilitychange',onVis);
 win.addEventListener('blur',cancel);
 return {cancel,destroy(){
  cancel();
  stage.removeEventListener('pointermove',onMove,true);
  for(const name of cancelNames){
   stage.removeEventListener(name,cancel,{capture:name!=='pointerleave',passive:true});
  }
  doc.removeEventListener('visibilitychange',onVis);
  win.removeEventListener('blur',cancel);
 }};
}

// Verification belongs to the current build. A registered component or
// a missing sample says nothing about the health of the running process.
const checkLabels={
 pass:'检查通过',observed:'关联检查通过',fail:'未通过',broken:'断链',blocked:'受阻',
 expired:'待复验',declared:'已登记',na:'不适用',unknown:'待验证',partial:'部分通过',notice:'有提醒',
};
// The snapshot counts assertions. A foreground action may cover a different
// operation on the same node and never belongs in these totals.
export function checkSources(item){
 const e=item?.evidence;
 if(!e||!item.total)return [];
 const rows=[];
 if(Number.isSafeInteger(e.windows)&&e.windows>=0)rows.push(['隔离回放通过',e.windows]);
 if(Number.isSafeInteger(e.static)&&e.static>=0)rows.push(['静态检查通过',e.static]);
 const other=item.passed-rows.reduce((sum,[,n])=>sum+n,0);
 if(Number.isSafeInteger(other)&&other>0)rows.push(['来源待核',other]);
 return rows;
}
export function verificationDisplay(item={}){
 if(item.review&&!item.issues&&!['fail','blocked','broken','pass'].includes(item.state||item.health)){
  const {kind:state,label,detail}=item.review;
  return {state,label,detail};
 }
 const total=item.total||0,passed=item.passed||0;
 let state=item.state||item.health||'unknown';
 if(!Object.hasOwn(checkLabels,state))state='unknown';
 if(item.issues>0&&state!=='fail'&&state!=='broken')state='notice';
 if(state==='unknown'&&passed>0&&passed<total)state='partial';
 if(state==='unknown'&&!total&&!item.checkIds?.length&&!item.nodeCount&&item.kind!=='zone')state='declared';
 const detail=state==='notice'?item.issues+' 项提醒，打开检查记录查看':
  state==='expired'?'构建或源码有更新，需要重新验证':
  state==='blocked'?'检查条件暂未满足':
  state==='fail'?(item.issues||1)+' 项检查未通过':
  state==='broken'?'当前引用未找到对应目标':
  state==='declared'?'已纳入工程索引，暂无独立检查':
  state==='unknown'?'当前构建还没有完整的验证结果':
  total?passed+' / '+total+' 项登记检查通过':'';
 return {state,label:checkLabels[state],detail};
}

const cityLookupCache=new WeakMap();
const edgeLookupCache=new WeakMap();
function indexEdges(list){
 let map=edgeLookupCache.get(list);
 if(map)return map;
 map=new Map();
 const push=(id,e)=>{let a=map.get(id);if(!a){a=[];map.set(id,a);}a.push(e);};
 for(const e of list||[]){
  push(e.from,e);
  if(e.to!==e.from)push(e.to,e);
 }
 edgeLookupCache.set(list,map);
 return map;
}
function indexCity(city){
 if(!city)return {banks:new Map(),byBlock:new Map(),edges:new Map(),reuse:new Map(),bridges:new Map(),blockEdges:new Map(),blockReuse:new Map(),blockBridges:new Map()};
 let entry=cityLookupCache.get(city);
 if(entry)return entry;
 const banks=new Map((city.blocks||[]).map(b=>[b.id,b]));
 const byBlock=new Map(),siteBlock=new Map();
 for(const b of city.buildings?.values()||[]){
  siteBlock.set(b.id,b.block);
  let list=byBlock.get(b.block);
  if(!list){list=[];byBlock.set(b.block,list);}
  list.push(b.id);
 }
 const indexByBlock=list=>{
  const map=new Map();
  const push=(bk,e)=>{let a=map.get(bk);if(!a){a=[];map.set(bk,a);}a.push(e);};
  for(const e of list||[]){
   const fb=siteBlock.get(e.from),tb=siteBlock.get(e.to);
   if(fb)push(fb,e);
   if(tb&&tb!==fb)push(tb,e);
  }
  return map;
 };
 entry={
  banks,
  byBlock,
  edges:city.edges?indexEdges(city.edges):new Map(),
  reuse:city.reuse?indexEdges(city.reuse):new Map(),
  bridges:city.bridges?indexEdges(city.bridges):new Map(),
  blockEdges:indexByBlock(city.edges),
  blockReuse:indexByBlock(city.reuse),
  blockBridges:indexByBlock(city.bridges),
  materials:indexEdges(city.materialLinks||[]),
  blockMaterials:indexByBlock(city.materialLinks),
 };
 cityLookupCache.set(city,entry);
 return entry;
}

// Aggregate by the actual remote zone or source bank. Layout spokes are
// excluded from dependency counts. No topology scan happens on pointermove.
export function examineBoard(target,{regions,points,city,nodes,edges,meta}){
 const {id,type}=target,sites=new Set(),peers=new Set(),links=new Map();
 const routes=[],seen=new Set(),sample=new Map();
 const point=id=>points.get(id)||city?.buildings?.get(id)||city?.components?.get(id);
 const cityIdx=indexCity(city),{banks}=cityIdx;
 const district=type==='zone'?regions.get(id):type==='bank'?banks.get(id):null;
 const component=city?.components?.get(id),file=city?.buildings?.get(id),node=nodes.get(id);
 const origin=district?.center||component||file||points.get(id);
 if(!origin)return;
 if(type==='zone')for(const n of district.list)sites.add(n.id);
 else if(type==='bank'){
  for(const bid of cityIdx.byBlock.get(id)||[])sites.add(bid);
 }else sites.add(id);
 function peer(key){
  const point=points.get(key),site=city?.buildings?.get(key)||city?.components?.get(key);
  if(!district)return point||site;
  return point?regions.get(point.zone)?.center:banks.get(site?.block)?.center;
 }
 let incoming=0,outgoing=0;
 const check=e=>{
  const from=sites.has(e.from),to=sites.has(e.to);
  if(from===to||e.membership)return;
  const key=from?e.to:e.from,other=peer(key);
  if(!other||other===origin)return;
  const pair=e.from+'>'+e.to;
  if(seen.has(pair))return;
  seen.add(pair);
  peers.add(key);
  const a=point(e.from),b=point(e.to);
  if(a&&b)routes.push({edge:e,from:e.from,to:e.to,a,b,out:from,other,cost:Math.hypot(a.x-b.x,a.y-b.y)});
  if(from)outgoing++;else incoming++;
  const item=links.get(other)||{point:other,incoming:0,outgoing:0};
  if(from)item.outgoing++;else item.incoming++;
  links.set(other,item);
 };
 const scan=(list,adj,byBank)=>{
  if(!list?.length)return;
  if(type==='bank'&&byBank){
   for(const e of byBank.get(id)||[])check(e);
  }else if(!district&&sites.size===1){
   for(const e of adj.get(id)||[])check(e);
  }else list.forEach(check);
 };
 if(type==='zone'||node)scan(edges,edges?indexEdges(edges):new Map());
 if(type==='bank'||file)scan(city?.edges,cityIdx.edges,cityIdx.blockEdges);
 if(type==='bank'||component||file||type==='zone'&&id==='dev.library')scan(city?.reuse,cityIdx.reuse,cityIdx.blockReuse);
 if(!component)scan(city?.bridges,cityIdx.bridges,cityIdx.blockBridges);
 if(city?.materialLinks?.length)scan(city.materialLinks,cityIdx.materials,cityIdx.blockMaterials);
 let name,kind,accent,detail,readout,verification;
 if(type==='zone'){
  const m=meta[id],root=district.root;
  name=m.label;kind=m.domainLabel;accent=m.accent;
  verification=verificationDisplay(district.checks||root);
  detail=m.desc;readout=[['区域节点',sites.size-Number(root.kind==='zone')],['直连区域',links.size],['检查',verification.label]];
 }else if(type==='bank'){
  name=district.label;kind='源码区';
  accent=district.color||'#82e6db';detail=meta[district.hubZone]?.label;
  readout=[['源码文件',sites.size],['直连区域',links.size],['跨区连接',incoming+outgoing]];
 }else if(component){
  name=component.name;kind='界面';accent=component.color;detail=component.key;
  readout=[['具名导入',component.named.length],['登记',component.registered.length],['入口',component.entries.length]];
 }else if(file){
  name=file.name;kind=file.blockLabel;accent=file.color;detail=file.path;
  readout=[['行数',file.lines],['引入',file.totalImports],['引用方',file.totalConsumers]];
 }else{
  const m=meta[origin.zone];
  name=node.label;kind=m.domainLabel+' · '+m.label+(origin.family&&origin.family!==m.label?' · '+origin.family:'');accent=m.accent;
  detail=node.summary||node.entry?.file||node.target;
  verification=verificationDisplay(node);
  readout=[['上游',incoming],['下游',outgoing],['检查',verification.label]];
 }
 // Read-only decisions are not imports, operational traffic or test results.
 const related=!district&&boardTopics(nodes,id);
 if(related?.length)detail=[detail,'共识 · '+related.map(t=>t.title).join('、')].filter(Boolean).join(' · ');
 // Districts show one actual connection per direction and neighbour.
 // The counts above keep all pairs. No synthetic centre-to-centre lines.
 const chosen=new Map();
 routes.sort((a,b)=>a.cost-b.cost);
 // Keep both directions visible even when one has many more references.
 // The complete, deduplicated set remains available for counts and detail.
 const inbound=routes.filter(r=>!r.out),outbound=routes.filter(r=>r.out);
 const candidates=[];
 for(let i=0;i<Math.max(inbound.length,outbound.length);i++){
  if(inbound[i])candidates.push(inbound[i]);
  if(outbound[i])candidates.push(outbound[i]);
 }
 for(const r of candidates){
  const mask=r.out?1:2;
  if(district&&(chosen.get(r.other)&mask))continue;
  chosen.set(r.other,(chosen.get(r.other)||0)|mask);
  r.path=r.edge.path||fibrePath(r.a,r.b);
  sample.set(r.edge,r);
  if(sample.size===(district?14:10))break;
 }
 const checks=type==='zone'?district.checks||district.root:node;
 return {id,type,origin,sites,peers,links,routes,sample,district,component,file,name,kind,accent,detail,readout,verification,checks,incoming,outgoing};
}

// The ring encodes the measured split of incoming and outgoing references.
// An empty ring represents an isolated site. Verification has its own scale.
export function flowSummary(incoming,outgoing){
 const total=incoming+outgoing;
 return {total,incoming,outgoing,portion:total?100*incoming/total:0};
}

function readoutCaption(facts){
 if(facts.component||facts.type==='zone')return '';
 if(facts.type==='bank')return facts.sites.size+' 个文件';
 if(Number.isFinite(facts.file?.lines))return facts.file.lines+' 行';
 return '';
}

function showCheck(state,checks,verification){
 const {passed=0,total=0}=checks||{};
 const verified=['pass','observed','partial'].includes(verification?.state);
 const measured=verified&&total>0&&passed>0&&passed<=total;
 state.hidden=!verified&&!['fail','broken','blocked','notice'].includes(verification?.state);
 state.textContent=measured?'检查 '+passed+'/'+total:verification?.label||'';
 state.toggleAttribute('data-measured',measured);
 if(measured)state.style.setProperty('--checked',100*passed/total+'%');
 else state.style.removeProperty('--checked');
}

// The central chip and the open view already order these by urgency.
// Keep the same order and the same icons in the small, passive preview.
function showMoments(doc,list,moments){
 list.replaceChildren();
 for(const item of moments){
  const row=doc.createElement('div'),label=doc.createElement('dt'),value=doc.createElement('dd');
  row.className='hub-moment';row.dataset.tone=item.tone;row.dataset.id=item.id;
  label.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
  label.querySelector('path').setAttribute('d',hubGlyphs[item.icon]||hubGlyphs.feel);
  label.append(item.label);value.textContent=item.value;
  row.append(label,value);list.append(row);
 }
}

export function createBoardReadout(stage){
 const doc=stage.ownerDocument;
 const panel=doc.createElement('aside');
 panel.className='hub-readout';panel.hidden=true;panel.inert=true;
 panel.innerHTML=`<div class="hub-readout-top">
   <svg class="hub-locus" viewBox="-8 -8 16 16" aria-hidden="true"><path/></svg>
   <h2></h2><span class="hub-health"></span><span class="hub-readout-count"></span>
  </div>
  <dl class="hub-readout-moments" hidden></dl>
  <div class="hub-readout-demo" hidden></div>
  <div class="hub-flow">
   <div class="hub-flow-in"><b></b><span>流入</span></div>
   <svg viewBox="0 0 144 58" role="img">
    <g fill="none" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">
     <path class="hub-in" d="M1 20h10c8 0 8 9 16 9h14M1 38h10c8 0 8-9 16-9M37 25l4 4-4 4"/>
     <path class="hub-out" d="M103 29h11c8 0 8-9 16-9h12m-28 9c8 0 8 9 16 9h12m-4-22 4 4-4 4m0 10 4 4-4 4"/>
    </g>
    <g fill="none" stroke-width="2.5" transform="rotate(-90 72 29)">
     <circle cx="72" cy="29" r="25" stroke="#ffffff25"/>
     <circle class="hub-out" cx="72" cy="29" r="25"/>
     <circle class="hub-in" cx="72" cy="29" r="25" pathLength="100"/>
    </g>
    <text x="72" y="29" text-anchor="middle"></text><text x="72" y="42" text-anchor="middle">连接</text>
   </svg>
   <div class="hub-flow-out"><b></b><span>流出</span></div>
  </div>`;
 const [head,moments,demo,plot]=panel.children;
 const [icon,title,state]=head.children,count=head.querySelector('.hub-readout-count'),fallback=icon.querySelector('path');
 const chart=plot.querySelector('svg'),incoming=plot.querySelector('.hub-flow-in b'),outgoing=plot.querySelector('.hub-flow-out b');
 const arc=chart.querySelector('circle.hub-in'),value=chart.querySelector('text');
 const direct=doc.createElement('div');
 direct.className='hub-readout-direct';direct.hidden=true;
 panel.append(direct);
 stage.append(panel);
 let dispose,ticket=0,lastMoments='';
 function clear(){
  ticket++;dispose?.();dispose=null;demo.replaceChildren();moments.replaceChildren();direct.replaceChildren();lastMoments='';
  demo.hidden=true;direct.hidden=true;panel.hidden=true;delete panel.dataset.target;delete panel.dataset.state;delete panel.dataset.view;
  delete direct.dataset.status;delete direct.dataset.tone;delete direct.dataset.scope;
  panel.style.removeProperty('--zone-ink');
 }
 function showDirect(dr){
  if(!dr){direct.replaceChildren();direct.hidden=true;delete direct.dataset.status;delete direct.dataset.tone;delete direct.dataset.scope;return;}
  direct.dataset.status=dr.status;direct.dataset.tone=dr.tone;direct.dataset.scope=dr.scope||'node';
  direct.replaceChildren();
  const row=doc.createElement('div');row.className='hub-rd-head';
  const scopeEl=doc.createElement('span');scopeEl.className='hub-rd-scope';
  scopeEl.textContent=dr.scope==='center'?'中心汇总':dr.scope==='macro'?'全局汇总':(dr.systemName||'节点直读');
  const badgeEl=doc.createElement('strong');badgeEl.className='hub-rd-badge';
  badgeEl.textContent=(dr.shape||'○')+' '+(dr.statusLabel||dr.status);
  row.append(scopeEl,badgeEl);
  const sumEl=doc.createElement('span');sumEl.className='hub-rd-summary';sumEl.textContent=dr.summary||'';
  const metaEl=doc.createElement('small');metaEl.className='hub-rd-meta';
  metaEl.textContent='来源：'+(dr.source||'—')+' · 时效：'+(dr.freshness||'—');
  direct.append(row,sumEl,metaEl);
  if(dr.dailyLabel){
   const line=doc.createElement('small');line.className='hub-rd-meta';
   line.textContent=dr.dailyLabel;direct.append(line);
  }
  direct.hidden=false;
 }
 function show(facts){
  const highlights=facts.moments?.slice(0,3)||[];
  const view=highlights.length?'moments':facts.component?'preview':'flow';
  // Activity can arrive while the pointer rests on the chip. Keep its
  // panel mounted so refreshes never replay the entrance animation.
  const dr=facts.directReadout||null;
  const refresh=view==='moments'&&panel.dataset.view===view&&panel.dataset.target===facts.id;
  const signature=highlights.length?JSON.stringify([facts.name,facts.accent,highlights,dr?.status,dr?.summary,dr?.source,dr?.freshness,dr?.dailyLabel]):'';
  if(refresh&&signature===lastMoments)return;
  if(!refresh)clear();
  lastMoments=signature;
  const active=ticket;
  panel.dataset.target=facts.id;panel.style.setProperty('--zone-ink',facts.accent);
  title.textContent=facts.name;
  if(facts.glyph?.childElementCount)icon.replaceChildren(...Array.from(facts.glyph.children,part=>part.cloneNode(true)));
  else{
   fallback.setAttribute('d',facts.file?'M-4.5-5.5H1L4.5-2V5.5H-4.5ZM1-5.5V-2H4.5M-2 1H2M-2 3H1':
    facts.type==='bank'?'M-6-4H-1L1-2H6V4H-6ZM-6 0H6':'M-5-4H5V4H-5ZM-2-1 0 1-2 3M1 3H3');
   icon.replaceChildren(fallback);
  }
  panel.dataset.view=view;
  moments.hidden=view!=='moments';plot.hidden=view==='moments';
  if(!moments.hidden)showMoments(doc,moments,highlights);
  showDirect(dr);
  if(facts.material){
   direct.hidden=false;
   for(const [i,text] of facts.material.entries()){
    const el=doc.createElement(i?'small':'span');
    el.className=i?'hub-rd-meta':'hub-rd-summary';
    el.textContent=text;direct.append(el);
   }
   if(!facts.sample?.size)plot.hidden=true;
  }
  const verification=facts.verification,summary=flowSummary(facts.incoming,facts.outgoing);
  panel.dataset.state=verification?.state||'';
  showCheck(state,facts.checks,view==='flow'?verification:null);
  count.textContent=readoutCaption(facts);
  count.hidden=!count.textContent||!state.hidden||view==='moments';
  incoming.textContent=summary.incoming;outgoing.textContent=summary.outgoing;
  plot.toggleAttribute('data-no-in',!summary.incoming);
  plot.toggleAttribute('data-no-out',!summary.outgoing);
  arc.setAttribute('stroke-dasharray',summary.portion+' 100');
  value.textContent=summary.total;
  const directions='流入 '+summary.incoming+'，流出 '+summary.outgoing;
  chart.setAttribute('aria-label',directions);
  const details=highlights.length?highlights.map(item=>item.label+' '+item.value):
   [facts.kind,facts.detail,count.textContent,verification?.label,verification?.detail,dr?.statusLabel,dr?.summary,dr?.source,dr?.freshness,directions];
  panel.setAttribute('aria-label',[...new Set([facts.name,...(facts.material||[]),...details,dr?.dailyLabel].filter(Boolean))].join('，'));
  panel.hidden=false;
  if(view!=='preview')return;
  import('./library-preview.mjs').then(({mountLibraryPreview})=>{
   if(ticket!==active||panel.hidden)return;
   const {view,cleanup}=mountLibraryPreview(doc,facts.component.key,{glance:true});
   dispose=cleanup;demo.append(view);demo.hidden=false;
  }).catch(()=>{if(ticket===active){demo.textContent='暂时无法预览';demo.hidden=false;}});
 }
 return {show,clear};
}

// Keep live traffic on the same plane as its source and destination.
// Static relationships have a steady stroke. Only observed traffic travels.
// Restrict a preview stroke to the visible portion of the same cubic.
// This leaves each socket and its glyph clear, including reciprocal edges.
export function visibleCircuit(path){
 const [a,b,c,d]=path;
 function trim(p,q,r,z){
  if(!p.radius)return 0;
  const box=p.region||p.heart||p.isCode;
  const radius=p.radius*(box?1:.78)+1;
  const segment=[p,q,r,z];
  let lo=0,hi=.45;
  for(let i=0;i<9;i++){
   const t=(lo+hi)/2,v=alongRoute(segment,t),dx=v.x-p.x,dy=v.y-p.y;
   if((box?Math.max(Math.abs(dx),Math.abs(dy)):Math.hypot(dx,dy))<radius)lo=t;
   else hi=t;
  }
  return hi;
 }
 const left=trim(a,b,c,d),right=1-trim(d,c,b,a);
 const start=alongRoute(path,left),end=alongRoute(path,right);
 function handle(p,t,k){
  const q={};
  for(const key of ['x','y'])q[key]=p[key]+k*((b[key]-a[key])*(1-t)**2+2*(c[key]-b[key])*t*(1-t)+(d[key]-c[key])*t*t);
  return q;
 }
 return [start,handle(start,left,right-left),handle(end,right,left-right),end];
}

export function createCircuitLayer(svg,reduced){
 const doc=svg.ownerDocument,win=doc.defaultView;
 const make=(tag,attrs={})=>{
  const item=doc.createElementNS(svg.namespaceURI,tag);
  for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
  return item;
 };
 const layer=make('g',{class:'hub-circuits','aria-hidden':true,'pointer-events':'none'});
 const look=make('g',{class:'hub-probe-links'}),events=make('g',{class:'hub-live-links'});
 layer.append(look,events);
 let lens,inspection,points,preview=false,arrival;
 const active=new Map();
 function pathData(path){
  const [a,u,v,b]=path.map(p=>lens.point(p));
  return 'M'+a.x+' '+a.y+'C'+u.x+' '+u.y+' '+v.x+' '+v.y+' '+b.x+' '+b.y;
 }
 function show(value,peek=false){
  arrival?.cancel();arrival=null;
  preview=peek;
  inspection=value;look.replaceChildren();
  if(!value||!lens)return;
  const fragment=doc.createDocumentFragment();
  for(const {path,out,from,to} of value.sample.values()){
   const a=lens.point(alongRoute(path,.57)),b=lens.point(alongRoute(path,.61));
   // A hover is a transient overlay, never an invalidation of the base.
   if(peek){
    const d=pathData(visibleCircuit(path));
    fragment.append(make('path',{d,class:'hub-wire-contrast'}),
     make('path',{d,stroke:out?'#70e6cb':'#8bcaff','data-from':from,'data-to':to,class:'hub-inspected-line'}));
   }
   const theta=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
   const tip=make('g',{transform:'translate('+b.x+' '+b.y+') rotate('+theta+')'});
   tip.append(make('path',{'data-from':from,'data-to':to,stroke:out?'#70e6cb':'#8bcaff',
    class:'hub-direction',d:'M-4 -2.75L0 0 -4 2.75'}));
   fragment.append(tip);
  }
  if(peek&&!value.district){
   const p=lens.point(value.origin);
   const r=(value.origin.radius||8)*lens.zoom+4;
   const ratio=value.file ? .23 : cornerRatio(value.origin);
   const pin=make('rect',{class:'hub-peek-pin',x:p.x-r,y:p.y-r,width:r*2,height:r*2,
    rx:r*ratio,stroke:value.accent||'#afdfff'});
   if(ratio===1){
    pin.setAttribute('data-detail-shape','');
    pin.style.setProperty('--hub-detail-corner',r*cornerRatio(value.origin,1)+'px');
   }
   fragment.append(pin);
  }
  look.append(fragment);
  if(!reduced()&&look.animate)arrival=look.animate([{opacity:.32},{opacity:1}],{duration:148,easing:'cubic-bezier(.19,.74,.26,1)'});
 }
 function drop(key){
  const entry=active.get(key);
  if(entry){win.clearTimeout(entry.timer);entry.el.remove();active.delete(key);}
 }
 function emit(from,to,kind,persistent=false,edge,motion=persistent?null:signalTiming(500)){
  if(!lens||!points?.has(from)||!points.has(to)||from===to)return;
  const key=(persistent?'job:':'')+from+'>'+to;
  if(persistent&&active.has(key))return;
  drop(key);
  if(!persistent&&events.childElementCount>=9){
   const oldest=[...active.keys()].find(id=>!id.startsWith('job:'));
   if(oldest)drop(oldest);
  }
  const el=make('g',{'data-kind':kind,'data-from':from,'data-to':to});
  const color=kind==='error'?'#ff8b80':persistent?'#fbc58c':kind==='link'?'#9cbcff':kind==='nav'?'#7fe8ff':'#7efae0';
  const path=edge?.path||fibrePath(points.get(from),points.get(to));
  const d=pathData(path);
  el.append(make('path',{d,stroke:color,class:'hub-arc-base'}));
  if(edge)el.setAttribute('data-tracked','');
  else if(!reduced())el.append(make('path',{d,stroke:color,class:'hub-arc-beam',pathLength:100}));
  if(motion){
   el.style.setProperty('--hub-duration',motion.total+'ms');
   el.style.setProperty('--hub-travel',motion.travel+'ms');
   el.style.setProperty('--hub-lag',-motion.age+'ms');
  }
  events.append(el);
  const timer=persistent?0:win.setTimeout(()=>drop(key),motion.total-motion.age);
  active.set(key,{el,timer,path});
 }
 function project(camera){
  lens=camera;
  if(inspection)show(inspection,preview);
  for(const {path,el} of active.values()){
   const d=pathData(path);
   for(const child of el.children)child.setAttribute('d',d);
  }
 }
 function clear(){
  for(const key of active.keys())drop(key);
  show(null);
 }
 function jobs(count){
  if(count){
   emit('workspace.artist','core.image-service','order',true);
   emit('core.image-service','workspace.receipt','order',true);
  }else for(const id of active.keys())if(id.startsWith('job:'))drop(id);
 }
 return {layer,show,clear,project,emit,jobs,bind(data){clear();points=data;}};
}

