'use strict';

// Runs inside the selected renderer, never against the user's desktop.
module.exports=function probeDocument(q){
 const key=Symbol.for('aieyra.aidebug.ui-probe'),st=window[key]||=(()=>{
  const state={prefix:crypto.randomUUID().slice(0,8)+':',ids:new WeakMap(),nodes:new Map(),next:0,serial:0,events:[]};
  state.id=n=>{
   if(!(n instanceof Element))return null;
   if(!state.ids.has(n)){const id=state.prefix+(++state.next);state.ids.set(n,id);state.nodes.set(id,new WeakRef(n));}
   return state.ids.get(n);
  };
  for(const type of ['pointerover','pointermove','pointerout','pointerdown','pointerup','click','dblclick','contextmenu','focusin','keydown','keyup','input','wheel','dragstart','dragend']){
   window.addEventListener(type,e=>{
    if(!e.isTrusted)return;
    const route=e.composedPath().filter(n=>n instanceof Element).map(state.id);if(!route.length)return;
    const event={type,ref:route[0],route,seq:++state.serial,at:performance.now(),x:e.clientX,y:e.clientY,
     key:type.startsWith('key')?(e.key?.length===1?'character':e.key):undefined,buttons:e.buttons};
    if(type==='pointermove'||type==='pointerover')state.pointer=event;
    if(type==='pointerout'&&!e.relatedTarget)state.pointer=null;
    state.events.push(event);if(state.events.length>80)state.events.shift();
    if(state.listen)console.debug(state.listen+JSON.stringify(event));
   },true);
  }
  return state;
 })();
 const trim=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,160);
 const viewport={width:innerWidth,height:innerHeight,scrollX,scrollY,dpr:devicePixelRatio};
 function* elements(root){
  for(const n of root.querySelectorAll('*')){yield n;if(n.shadowRoot)yield* elements(n.shadowRoot);}
 }
 const native='button,a[href],input,textarea,select,summary,label[for],video,audio,canvas,iframe,area,svg[role],dialog,[contenteditable="true"],[role],[tabindex],[title],[aria-label],[aria-describedby],[data-tooltip],[data-tip]';
 const isControl=n=>n.matches(native)||typeof n.onclick==='function'||typeof n.onpointerdown==='function'||
  (getComputedStyle(n).cursor==='pointer'&&(!n.parentElement||getComputedStyle(n.parentElement).cursor!=='pointer'));
 function label(n){
  const ids=(n.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean);
  return trim(n.getAttribute('aria-label')||ids.map(id=>n.getRootNode().getElementById?.(id)?.textContent).join(' ')||
    n.labels?.[0]?.innerText||n.getAttribute('alt')||n.getAttribute('title')||n.getAttribute('placeholder')||
    (n.localName==='input'&&['button','submit','reset'].includes(n.type)?n.value:'')||
    (n.childElementCount<5||n.matches('button,a,summary,[role=button]')?n.innerText:''));
 }
 function node(s){
  if(q.ref){const n=st.nodes.get(q.ref)?.deref();if(!n?.isConnected)throw Error('stale element ref: '+q.ref);return n;}
  if(s){
   let matches=[];
   for(const root of [document,...[...elements(document)].map(n=>n.shadowRoot).filter(Boolean)])matches.push(...root.querySelectorAll(s));
   if(q.name!==undefined)matches=matches.filter(n=>label(n)===q.name);
   if(matches.length>1&&q.index===undefined)throw Error('ambiguous selector ('+matches.length+'): '+s+'; use ref, name or index');
   return matches[q.index??0];
  }
  if(q.name!==undefined){
   const a=[...elements(document)].filter(n=>isControl(n)&&label(n)===q.name);
   if(a.length>1&&q.index===undefined)throw Error('ambiguous name; use ref or index');return a[q.index??0];
  }
  if(Number.isFinite(q.x)&&Number.isFinite(q.y))return hit(q.x,q.y);
 }
 function hit(x,y){
  let h=document.elementFromPoint(x,y);
  for(;;){const next=h?.shadowRoot?.elementFromPoint(x,y);if(!next||next===h)return h;h=next;}
 }
 const within=(n,h)=>{while(h){if(n===h||n.contains(h))return true;h=h.getRootNode()?.host;}return false;};
 function visible(n){return n.checkVisibility({visibilityProperty:true,opacityProperty:true})&&!n.closest('[hidden]');}
 function rect(n){const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}
 function detail(n,full){
  const box=rect(n),drawn=visible(n),l=Math.max(0,box.x),t=Math.max(0,box.y),r=Math.min(innerWidth,box.x+box.width),b=Math.min(innerHeight,box.y+box.height);
  const inView=drawn&&r>l&&b>t;
  const probes=inView?[[.5,.5],[.2,.5],[.8,.5],[.5,.2],[.5,.8]].map(([u,v])=>{
   const x=l+(r-l)*u,y=t+(b-t)*v,h=hit(x,y);
   return {x,y,ref:st.id(h),hit:within(n,h)};
  }):[];
  const point=probes.find(p=>p.hit);
 const disabled=n.matches(':disabled')||!!n.closest('[inert],[aria-disabled="true"]');
  const result={ref:st.id(n),tag:n.localName,id:n.id||undefined,role:n.getAttribute('role')||undefined,name:label(n),box,
   state:!drawn?'hidden':!inView?'offscreen':!point?(getComputedStyle(n).pointerEvents==='none'?'pointer-transparent':'covered'):disabled?'disabled':'visible',disabled,
   inView:!!inView,visualPoint:inView?{x:(l+r)/2,y:(t+b)/2}:undefined,
   point:point&&{x:point.x,y:point.y},blockedBy:inView&&!point?probes[0].ref:undefined};
  if(full){
   const css=getComputedStyle(n);result.style={};
   for(const k of ['color','backgroundColor','opacity','display','visibility','pointerEvents','cursor','fontSize','fontWeight','lineHeight','borderRadius','outline','boxShadow','transform','transition','animation','overflow','zIndex'])result.style[k]=css[k];
   if(q.properties){
    const computed=q.pseudo?getComputedStyle(n,q.pseudo):css;
    const keys=q.properties==='all'?[...computed]:q.properties;
    if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string'))throw Error('properties requires CSS property names or all');
    result.computed=Object.fromEntries(keys.map(k=>[k,computed.getPropertyValue(k)]));
   }
   result.pseudo=['::before','::after'].map(p=>{const s=getComputedStyle(n,p);return {pseudo:p,content:s.content,background:s.backgroundColor,opacity:s.opacity};});
   result.states={hover:n.matches(':hover'),active:n.matches(':active'),focus:n.matches(':focus'),focusVisible:n.matches(':focus-visible'),
    expanded:n.getAttribute('aria-expanded'),pressed:n.getAttribute('aria-pressed'),selected:n.getAttribute('aria-selected'),checked:n.matches(':checked')||n.getAttribute('aria-checked')};
   result.geometry={viewport,partial:inView&&(l!==box.x||t!==box.y||r!==box.x+box.width||b!==box.y+box.height),
    scrollWidth:n.scrollWidth,clientWidth:n.clientWidth,scrollHeight:n.scrollHeight,clientHeight:n.clientHeight,probes};
   result.text=trim(n.innerText);
   if(n instanceof HTMLCanvasElement)result.canvas={width:n.width,height:n.height};
   if(n.matches('input,textarea')&&!n.matches('[type=password],[type=file]'))result.value=n.value;
  }
  return result;
 }
 if(q.op==='inventory'){
  const rows=[];for(const n of elements(document)){
   if(!q.all&&!isControl(n))continue;
   const item=detail(n,false);if(q.hidden||item.state!=='hidden')rows.push(item);
  }
  return {viewport,rows,frames:[...document.querySelectorAll('iframe,frame')].map(n=>({ref:st.id(n),box:rect(n),title:n.title||null}))};
 }
 function active(){let n=document.activeElement;while(n?.shadowRoot?.activeElement)n=n.shadowRoot.activeElement;return n;}
 if(q.op==='events')return {document:st.prefix,seq:st.serial,pointer:st.pointer,events:st.events,focus:st.id(active()),clock:performance.now()};
 if(q.op==='motionResult'){const frames=st.motion||[];st.motion=null;return frames;}
 if(q.op==='listen'){st.listen=q.token;return;}
 if(q.op==='active')return active()&&detail(active(),true);
 // A child can identify its actual owner element even across origins; frame order and names are not identities.
 if(q.op==='listenFrame'){
  st.frameOwners||=new Map();
  const listen=e=>{if(e.data?.aieyraProbe!==q.token)return;
   const el=[...elements(document)].find(n=>n.matches('iframe,frame')&&n.contentWindow===e.source);
   if(el)st.frameOwners.set(q.token,el);
  };
  window.addEventListener('message',listen);
  st.stopFrame=()=>{window.removeEventListener('message',listen);st.frameOwners.delete(q.token);};return;
 }
 if(q.op==='announceFrame'){parent.postMessage({aieyraProbe:q.token},'*');return;}
 if(q.op==='stopFrame'){st.stopFrame?.();return;}
 if(q.op==='ownerFrame'){const n=st.frameOwners.get(q.token);return n&&st.id(n);}
 if(q.op==='meta')return {viewport,title:document.title,hidden:document.hidden,focus:st.id(document.activeElement)};
 const n=node(q.selector);
 if(!n)throw Error('element not found: '+(q.selector||q.name||q.ref||'point'));
 if(q.op==='motion'){
  const start=performance.now(),frames=[];st.motion=frames;
  const sample=()=>{
   if(frames!==st.motion)return;
   const ms=performance.now()-start,css=getComputedStyle(n);
   frames.push(n.isConnected?{ms,box:rect(n),opacity:css.opacity,color:css.color,background:css.backgroundColor,transform:css.transform,
    visible:visible(n),hover:n.matches(':hover'),active:n.matches(':active'),focus:n.matches(':focus')}: {ms,detached:true});
   if(ms<q.ms&&frames.length<1800)requestAnimationFrame(sample);
  };sample();return;
 }
 if(q.op==='framePoint'){
  const b=rect(n),sx=b.width/n.offsetWidth,sy=b.height/n.offsetHeight;
  const p={x:b.x+(n.clientLeft+q.x)*sx,y:b.y+(n.clientTop+q.y)*sy};
  if(!within(n,hit(p.x,p.y)))throw Error('frame point is outside or covered in its owner');
  return p;
 }
 if(q.op==='scrollTo')n.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 if(q.op==='contains')return within(n,st.nodes.get(q.other)?.deref());
 return detail(n,true);
};
