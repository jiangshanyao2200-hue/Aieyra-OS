'use strict';
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');

// This helper operates only on the isolated replay's own BrowserWindow.
// Input through WebContents never moves the physical desktop pointer.
async function dragFrame(home,owner,{outside=false,restore=true}={}){
 const view=fn=>wire.evaluate(home,fn);
 owner.focus();home.focus();await delay(240);
 const from=owner.getBounds(),zoom=home.getZoomFactor(),maximized=owner.isMaximized();
 const original=maximized?owner.getNormalBounds():from;
 const measured=await view(()=>{
  const at=id=>{
   const el=document.getElementById(id),r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   return {x,y,w:r.width,h:r.height,hit:el.contains(document.elementFromPoint(x,y)),region:getComputedStyle(el).webkitAppRegion};
  };
  return {popovers:[...document.querySelectorAll(':popover-open')].map(el=>el.id),gap:at('window-drag-region'),usage:at('usage-anchor'),close:at('close-window'),route:document.body.dataset.view};
 });
 const {gap,usage,close}=measured;
 assert(gap.w>=24&&gap.h>=24&&gap.hit&&usage.hit&&close.hit,JSON.stringify(measured));
 const points=Object.fromEntries(Object.entries({gap,usage,close}).map(([k,p])=>[k,[p.x*zoom,p.y*zoom]]));
 let native;
 if(process.platform==='win32'){
  const file=require('node:path').resolve(__dirname,'../../核心/OS/AIDEBUG/settings-controls/titlebar-hit.py');
  const {stdout}=await require('node:util').promisify(require('node:child_process').execFile)(
   'python',['-B','-X','utf8',file,String(owner.getNativeWindowHandle().readUInt32LE()),JSON.stringify(points)],
   {windowsHide:true,timeout:6500});
  native=JSON.parse(stdout);
  if(native.segments)native.evidence=await view(()=>{
   const r=document.getElementById('window-drag-region').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   return {x,y,viewport:innerWidth,ratio:devicePixelRatio,stack:document.elementsFromPoint(x,y).map(n=>n.id||n.tagName),
    boxes:[...document.querySelectorAll('*')].flatMap(n=>{
     const c=getComputedStyle(n);
     if(c.webkitAppRegion!=='no-drag')return [];
     const b=n.getBoundingClientRect();
     if(b.top>y||b.bottom<y||!b.width||b.right<x-112)return [];
     return [[n.id||n.className?.baseVal||n.className||n.tagName,Math.round(b.x),Math.round(b.width),
      c.pointerEvents,c.visibility,c.opacity]];
    }).slice(0,24)
   };
  });
  native.beforeZoom=zoom;native.now=home.getZoomFactor();
  assert.deepEqual(native.hits,{gap:2,usage:1,close:1},JSON.stringify({native,measured}));
 }
 // WebContents input bypasses WM_NCHITTEST and exercises the renderer
 // fallback on the same region. Read actual frame coordinates before cleanup.
 const [cx,cy]=points.gap.map(Math.round);
 const send=(type,x=cx,y=cy,pressed=false)=>home.sendInputEvent({
  type,x,y,globalX:owner.getBounds().x+x,globalY:owner.getBounds().y+y,
  button:'left',clickCount:1,modifiers:pressed?['leftButtonDown']:[]});
 await view(()=>{
  window.__frameDrag=[];window.__frameOutcomes=[];window.__frameWatcher=new AbortController();
  document.addEventListener('aieyra:ui-outcome',e=>{
   if(e.detail?.kind==='drag')window.__frameOutcomes.push(e.detail.result);
  },{signal:window.__frameWatcher.signal});
  for(const t of ['pointerdown','pointermove','pointercancel','pointerup','lostpointercapture','blur'])
   window.addEventListener(t,e=>window.__frameDrag.push([t,e.target?.id,e.isTrusted,e.screenX,e.screenY,e.buttons]),
    {capture:true,signal:window.__frameWatcher.signal});
 });
 let released=false;
 try{
  send('mouseMove');await delay(60);send('mouseDown');await delay(60);
  const trajectory=[];
  for(const step of [1,2,3,4,5,6]){
   const b=owner.getBounds();
   send('mouseMove',cx+from.x-b.x+step*6,cy+from.y-b.y+step*4,true);
   await delay(52);trajectory.push(owner.getBounds());
  }
  await delay(140);
  const moved=owner.getBounds();
  send('mouseUp',outside?-18:cx,cy);released=true;await delay(90);send('mouseMove',cx+65,cy+42);await delay(160);
  const after=owner.getBounds(),events=await view(()=>window.__frameDrag.slice(0,15));
  if(maximized)assert(!owner.isMaximized()&&moved.width<from.width&&moved.y>from.y,JSON.stringify({from,moved,events}));
  else assert(Math.abs(moved.x-from.x-36)<=3&&Math.abs(moved.y-from.y-24)<=3,JSON.stringify({native,measured,from,moved,events}));
  assert.deepEqual(after,moved,'松开后窗口不再跟随');
  assert.equal(await view(()=>document.body.dataset.view),measured.route);
  const outcome=await view(()=>window.__frameOutcomes.slice());
  assert.deepEqual(outcome,['ok'],JSON.stringify({outcome,events}));
  assert(trajectory.every(b=>Math.abs(b.width-original.width)<=2&&Math.abs(b.height-original.height)<=2),JSON.stringify({original,trajectory}));
  assert(events.some(e=>e[0]==='pointerdown'&&e[2]===true)&&events.some(e=>e[0]==='lostpointercapture'),JSON.stringify(events));
  return {native,measured,from,moved,after,trajectory,events,outcome,outside,maximized};
 }finally{
  if(!released)send('mouseUp');
  await view(()=>{window.__frameWatcher.abort();delete window.__frameWatcher;delete window.__frameDrag;delete window.__frameOutcomes;});
  if(restore){
   if(owner.isMaximized())owner.unmaximize();
   owner.setBounds(original,false);await delay(140);
  }
 }
}

module.exports={dragFrame};
