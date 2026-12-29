'use strict';
const fs=require('node:fs'),path=require('node:path');
const {app,screen,webContents}=require('electron');
const {randomUUID}=require('node:crypto');
const {waitFor,bounded}=require('../desktop-wire.cjs');
const dom=require('./dom.cjs');
const surfaces=require('./surfaces.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const pointerOps=new Set(['hover','click','double','context','down','up','drag','scroll']);

const receiptType={hover:['pointermove','pointerover'],click:['click'],double:['dblclick'],context:['contextmenu'],
 down:['pointerdown'],up:['pointerup'],drag:['pointerdown'],scroll:['wheel'],leave:['pointerout'],key:['keydown'],type:['input']};
// Electron uses accelerator names for these keys; the renderer reports DOM key names.
const keyNames=new Map([
 ['ArrowDown',['Down','ArrowDown']],['ArrowUp',['Up','ArrowUp']],['ArrowLeft',['Left','ArrowLeft']],['ArrowRight',['Right','ArrowRight']],
 ['Enter',['Return','Enter']],['Escape',['Escape','Escape']],['Space',['Space','character']],
]);
for(const pair of [...keyNames.values()])keyNames.set(pair[0],pair);

module.exports=function session({home,extensions,folder,report,nativeHit}){
 const inventory=()=>surfaces.inventory(home,extensions),surface=id=>surfaces.surface(home,extensions,id);
 const ledger=new Map(),opened=new Set(),debugged=new Set(),last=new Map();
 let seq=0,frameNo=0,cursor={x:-32768,y:-32768},held=null,pointerSurface=null;
 const physicalCursor=screen.getCursorScreenPoint;
 // Popup owners ask for a screen point after the event. This isolated desktop has no hardware cursor.
 screen.getCursorScreenPoint=()=>cursor;
 function call(frame,q){
  const query=JSON.stringify(q);
  return bounded('read '+q.op+' on renderer '+(frame.id??frame.frameTreeNodeId),async()=>{
   const result=await frame.executeJavaScript('(()=>{try{return {value:('+dom.toString()+')('+query+')}}catch(error){return {error:error.message}}})()');
   if(result.error)throw Error(result.error);
   return result.value;
  },3500);
 }
 function api(wc){const d=wc.debugger;if(!d.isAttached()){d.attach('1.3');debugged.add(wc);}return d;}
 async function snapshot(kind,only){
  const surfaces=inventory().filter(x=>x.visible),images=[];
  for(const s of surfaces){
   opened.add(s.page);if(only&&!only.includes(s.id))continue;
   const wc=webContents.fromId(s.id);if(!wc||wc.isDestroyed())continue;
   const startedAt=Date.now();
   try{
    const img=await bounded('paint '+s.page+' #'+s.id,()=>wc.capturePage(undefined,{stayAwake:true}),3500);
    if(img.isEmpty()){images.push({surface:s.id,unavailable:'empty frame'});continue;}
    const file='probe-'+String(++frameNo).padStart(5,'0')+'-'+kind+'-'+s.id+'.png';
    fs.writeFileSync(path.join(folder,file),img.toPNG());images.push({surface:s.id,file,size:img.getSize(),startedAt,at:Date.now()});
   }catch(e){images.push({surface:s.id,unavailable:e.message});}
  }
  return {at:Date.now(),surfaces,images};
 }
 async function frameFor(s,q){
  if(q.frame===undefined)return {frame:s.wc.mainFrame,eval:p=>call(s.wc,p)};
  const frames=s.wc.mainFrame.framesInSubtree;
  let matches;
  if(q.frame?.selector){
   const owner=await call(s.wc,{op:'inspect',selector:q.frame.selector,index:q.frame.index});
   matches=[];
   for(const f of s.wc.mainFrame.frames){if((await frameChain(f))[0]?.ref===owner.ref)matches.push(f);}
  }else matches=frames.filter(x=>x.frameTreeNodeId===q.frame||x.name&&x.name===q.frame);
  if(matches.length>1)throw Error('ambiguous frame name; use numeric id');
  const f=matches[0];
  if(!f||f.detached)throw Error('frame no longer attached; list frames again');
  return {frame:f,eval:p=>call(f,p)};
 }
 async function frameChain(f){
  const chain=[];
  while(f.parent){
   const parent=f.parent,token=randomUUID();
   await call(parent,{op:'listenFrame',token});
   try{await call(f,{op:'announceFrame',token});
    const ref=await waitFor('iframe owner',()=>call(parent,{op:'ownerFrame',token}),1800);chain.push({parent,ref});
   }finally{await call(parent,{op:'stopFrame'});}
   f=parent;
  }
  return chain;
 }
 async function position(chain,p){for(const {parent,ref} of chain)p=await call(parent,{op:'framePoint',ref,...p});return p;}
 function mark(s,row,op){
  if(!row?.ref)return;
  const key=s.id+'/'+row.ref;
  if(!ledger.has(key))ledger.set(key,{surface:s.id,page:s.page,ref:row.ref,id:row.id,tag:row.tag,name:row.name,state:row.state,actions:new Set()});
  const item=ledger.get(key);item.state=row.state;if(op)item.actions.add(op);
 }
 function coverage(){
  const entries=[...ledger.values()].map(r=>({...r,actions:[...r.actions]}));
  return {surfacesSeen:[...opened],discovered:entries.length,acted:entries.filter(r=>r.actions.length).length,
   unexercised:entries.filter(r=>!r.actions.length).length,entries};
 }
 async function send(s,type,point,other={}){
  await bounded(type+' on '+s.wc.id,()=>api(s.wc).sendCommand('Input.dispatchMouseEvent',{type,...point,...other}),3500);
 }
 async function layerAt(s,p){
  const current=surface(s.id),layer=surfaces.hitLayer(home,extensions,current,p);
  if(!layer.clear)return layer;
  const {input,frontWindow}=await nativeHit(screen.dipToScreenPoint({x:Math.round(layer.x),y:Math.round(layer.y)}));
  return {...layer,clear:input?.hwnd===s.hwnd,top:input?.title||input?.class||'no private window',hwnd:input?.hwnd,
   frontWindow:frontWindow?.hwnd,clickThrough:frontWindow?.hwnd===s.hwnd&&frontWindow.clickThrough};
 }
 async function move(s,doc,dest,chain){
  let sx=last.get(s.id)?.sx||s.zoom,sy=last.get(s.id)?.sy||s.zoom;
  const view=await doc.eval({op:'meta'});
  if(!finite(dest.x,0,view.viewport.width-0.01)||!finite(dest.y,0,view.viewport.height-0.01))throw Error('point outside renderer viewport');
  return waitFor('pointer on requested point',async()=>{
   const p=await position(chain,dest),layer=await layerAt(s,p);
   if(!layer.clear)throw Error('covered by native layer '+layer.top+' (#'+(layer.hwnd||layer.layer)+')');
   cursor={x:Math.round(layer.x),y:Math.round(layer.y)};
   if(pointerSurface!==s.id){
    const old=pointerSurface!==null&&webContents.fromId(pointerSurface);
    // A hidden WebContentsView has no input target. Dispatching a leave
    // to it consumes the 3500 ms CDP deadline before every warm reopen.
    // Keep hit testing, dispatch and receipt checks on the new target intact.
    if(old&&!old.isDestroyed()&&inventory().some(v=>v.id===pointerSurface&&v.visible&&v.opacity>0))
     await send({wc:old},'mouseMoved',{x:-1,y:-1}).catch(()=>{});
    pointerSurface=s.id;
   }
   const sent={x:p.x*sx,y:p.y*sy};
   await send(s,'mouseMoved',sent,held?{buttons:1,button:'left'}:{});
   const h=(await doc.eval({op:'events'})).pointer;
   if(h&&Math.abs(h.x-dest.x)<=1.5&&Math.abs(h.y-dest.y)<=1.5){last.set(s.id,{sx,sy,x:h.x,y:h.y});return sent;}
   if(h?.x>0&&h?.y>0){const observed=await position(chain,{x:h.x,y:h.y});sx=sent.x/observed.x;sy=sent.y/observed.y;}
   return null;
  },1500);
 }
 async function command(q){
  if(!q||typeof q!=='object'||Array.isArray(q))throw Error('expected an action object');
  const op=q.op;
  if(q.effect!==undefined&&(q.effect!=='interface-zoom'||op!=='scroll'||q.ctrlKey!==true))
   throw Error('interface-zoom requires a Ctrl+wheel input');
  if(op==='accessibility'){app.setAccessibilitySupportEnabled(true);return {enabled:app.accessibilitySupportEnabled};}
  if(op==='surfaces')return inventory();
  if(op==='pick'){
   // Win32 captures and UIA use physical pixels; Electron window bounds use DIP.
   const screenPoint=q.screenPoint;
   if(!Number.isSafeInteger(screenPoint?.x)||!Number.isSafeInteger(screenPoint?.y))throw Error('pick requires a physical screenPoint');
   const {input:row,frontWindow}=await nativeHit(screenPoint);
   if(!row)return {screenPoint,window:null};
   const p=screen.screenToDipPoint(screenPoint);
   const stack=inventory().filter(s=>s.hwnd===row.hwnd&&s.visible&&p.x>=s.clip.x&&p.y>=s.clip.y&&p.x<s.clip.x+s.clip.width&&p.y<s.clip.y+s.clip.height);
   const s=stack.at(-1);if(!s)return {screenPoint,window:row,native:true};
   const point={x:(p.x-s.bounds.x)/s.zoom,y:(p.y-s.bounds.y)/s.zoom};
   const node=await call(webContents.fromId(s.id),{op:'inspect',...point}).catch(()=>null);mark(s,node);
   return {screenPoint,window:row,frontWindow,surface:s.id,page:s.page,point,node};
  }
  if(op==='coverage')return coverage();
  if(op==='capture')return snapshot('capture',q.surface===undefined?null:[surface(q.surface).id]);
  if(op==='wait-surface'){
   if(q.surface===undefined)throw Error('wait-surface requires a surface');
   return waitFor('surface '+q.surface,()=>{
    const rows=inventory().filter(r=>r.id===q.surface||r.page===q.surface),visible=rows.filter(r=>r.visible&&r.opacity>0);
    return q.visible===false?!visible.length&&{visible:false}:visible.length===1&&visible[0];
   },q.ms??6000);
  }
  const s=surface(q.surface),doc=await frameFor(s,q);
  opened.add(s.page);
  if(op==='frames')return s.wc.mainFrame.framesInSubtree.map(f=>({frame:f.frameTreeNodeId,parent:f.parent?.frameTreeNodeId??null,name:f.name}));
  if(op==='list'){
   const result=await doc.eval({...q,op:'inventory'});
   for(const row of result.rows)mark(s,row);
   const total=result.rows.length,offset=q.offset??0,limit=q.limit??total;
   if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)throw Error('invalid result range');
   return {...result,total,offset,hitTest:'document',rows:result.rows.slice(offset,offset+limit)};
  }
  if(op==='resize'){
   if(!finite(q.width,320,8192)||!finite(q.height,320,8192))throw Error('invalid window size');
   s.owner.setSize(q.width,q.height);
   await pause(220);return {size:s.owner.getSize(),surfaces:inventory()};
  }
  if(op==='viewport')return doc.eval({op:'meta'});
  const target={ref:q.ref,selector:q.selector,name:q.name,index:q.index,x:q.x,y:q.y,properties:q.properties,pseudo:q.pseudo};
  if(op==='film'){
   const ms=q.ms??700,interval=q.interval??45,radius=q.radius??72;
   if(!finite(ms,50,10000)||!finite(interval,16,1000)||!finite(radius,1,256))throw Error('invalid film duration, interval or radius');
   if(q.action&&!receiptType[q.action.op])throw Error('film action must be a single input');
   const n=await doc.eval({...target,op:'inspect'}),local=Number.isFinite(q.x)&&Number.isFinite(q.y)?{x:q.x,y:q.y}:n.point||n.visualPoint;
   if(!local)throw Error('film needs a point in the viewport');
   const p=await position(await frameChain(doc.frame),local),view=(await call(s.wc,{op:'meta'})).viewport;
   const start=Date.now(),frames=[],captureErrors=[];let received=0,at=-Infinity;
   const record=img=>{
    received++;const now=Date.now();
    if(now-at<interval||frames.length>=100||img.isEmpty())return;
    try{
     const size=img.getSize(),x=Math.floor(p.x*size.width/view.width),y=Math.floor(p.y*size.height/view.height);
     const rect={x:Math.max(0,x-radius),y:Math.max(0,y-radius)};
     rect.width=Math.min(size.width,x+radius+1)-rect.x;rect.height=Math.min(size.height,y+radius+1)-rect.y;
     const file='probe-'+String(++frameNo).padStart(5,'0')+'-paint-'+s.id+'.png';
     fs.writeFileSync(path.join(folder,file),img.crop(rect).toPNG());at=now;
     frames.push({at:now,elapsedMs:now-start,file,rect});
    }catch(e){captureErrors.push(e.message);}
   };
   async function observe(){
    let action;
    if(q.action)action=await command({surface:s.id,frame:q.frame,...q.action});
    await pause(Math.max(0,ms-(Date.now()-start)));
    return action&&{step:action.step,receipt:action.receipt};
   }
   s.wc.beginFrameSubscription(false,record);
   try{
    const action=await observe();
    if(!frames.length)throw Error('no compositor frame observed'+(captureErrors.length?': '+captureErrors[0]:''));
    return {surface:s.id,ref:n.ref,css:local,start,frames,received,interval,action,captureErrors};
   }finally{if(!s.wc.isDestroyed())s.wc.endFrameSubscription();}
  }
  if(op==='pixels'){
   const n=await doc.eval({...target,op:'inspect'}),v=(await call(s.wc,{op:'meta'})).viewport;
   const chain=await frameChain(doc.frame),local=Number.isFinite(q.x)&&Number.isFinite(q.y)?{x:q.x,y:q.y}:n.point||n.visualPoint;
   if(!local)throw Error('no visible point for pixel sampling');
   const p=await position(chain,local),layer=await layerAt(s,p);
   const img=await s.wc.capturePage(undefined,{stayAwake:true});if(img.isEmpty())throw Error('empty renderer frame');
   const size=img.getSize(),x=Math.floor(p.x*size.width/v.width),y=Math.floor(p.y*size.height/v.height);
   const radius=q.radius??24;if(!Number.isSafeInteger(radius)||!finite(radius,0,512))throw Error('invalid pixel radius');
   const rect={x:Math.max(0,x-radius),y:Math.max(0,y-radius)};
   rect.width=Math.min(size.width,x+radius+1)-rect.x;rect.height=Math.min(size.height,y+radius+1)-rect.y;
   const crop=img.crop(rect),bitmap=crop.toBitmap(),i=4*((y-rect.y)*rect.width+x-rect.x);
   if(bitmap.length!==rect.width*rect.height*4||i<0||i+3>=bitmap.length)throw Error('pixel buffer has a different scale');
   const file='probe-'+String(++frameNo).padStart(5,'0')+'-pixels-'+s.id+'.png';
   fs.writeFileSync(path.join(folder,file),crop.toPNG());mark(s,n);
   return {file,source:'renderer',ref:n.ref,tag:n.tag,css:local,surfacePoint:p,pixel:{x,y},rect,rgba:[bitmap[i+2],bitmap[i+1],bitmap[i],bitmap[i+3]],layer};
  }
  if(op==='inspect'||op==='wait'){
   const read=async()=>{const n=await doc.eval({...target,op:'inspect'});
    const point=n.point||n.visualPoint;
    if(point){const p=await position(await frameChain(doc.frame),point);n.layer=await layerAt(s,p);if(!n.layer.clear)n.state=n.layer.clickThrough?'pointer-transparent':'covered';}
    mark(s,n);return n;};
   if(op==='inspect')return read();
   let problem;
   try{return await waitFor('expected UI state',async()=>{try{
    const n=await read(),match=Object.entries(q.expect||{state:'visible'}).every(([k,v])=>n[k]===v||n.states?.[k]===v);
    if(!match)problem=[q.selector||q.name||n.ref,n.state,n.layer?.top].filter(Boolean).join(' · ');
    return match&&n;
   }catch(e){problem=e.message;return null;}},q.ms??5000);}
   catch(e){throw Error(e.message+(problem?' ('+problem+')':''));}
  }
  if(op==='watch'){
   const times=q.at??[0,80,240,650];if(!Array.isArray(times)||!times.length||times.length>80||times.some((t,i)=>!finite(t,0,30000)||i&&t<times[i-1]))throw Error('invalid sample times');
   const start=Date.now(),frames=[];
   for(const t of times){await pause(Math.max(0,start+t-Date.now()));const state=q.selector||q.ref||q.name?await doc.eval({...target,op:'inspect'}).catch(e=>({unavailable:e.message})):null;
    frames.push({elapsedMs:Date.now()-start,state,...await snapshot('watch')});}
   return {frames};
  }
  if(!pointerOps.has(op)&&!['key','type','leave'].includes(op))throw Error('unknown UI action: '+op);
  const delay=q.ms??(op==='hover'?700:160);if(!finite(delay,0,30000))throw Error('invalid observation delay');
  const start=Date.now(),before=q.frames===false?null:await snapshot('before'),beforeEvent=await doc.eval({op:'events'});
  let n,afterState,point,expectedKey,down=false;
  const chain=await frameChain(doc.frame),token='aieyra-ui:'+randomUUID()+':',stream=[];
  const receive=(event,level,message)=>{
   const msg=event.message??(typeof level==='object'?level.message:message);
   if(typeof msg==='string'&&msg.startsWith(token))stream.push(JSON.parse(msg.slice(token.length)));
  };
  const observe=async()=>{
   await doc.eval({op:'listen',token});
   if(q.motion&&n)await doc.eval({op:'motion',ref:n.ref,ms:delay+500});
  };
  const result={step:++seq,op,surface:s.id,before};report.actions.push(result);
  const zoomBefore=q.effect==='interface-zoom'?s.wc.getZoomFactor():null;
  s.wc.on('console-message',receive);
  try{
   if(op==='leave'){
    if(held)throw Error('release held pointer before leaving its surface');
    n=await doc.eval({...((q.ref||q.selector||q.name)?target:{ref:beforeEvent.pointer?.ref}),op:'inspect'});
    result.target=n;await observe();
    await send(s,'mouseMoved',{x:-1,y:-1});cursor={x:s.bounds.x-1,y:s.bounds.y-1};last.delete(s.id);
   }else if(pointerOps.has(op)){
    if(held&&(!['up','hover'].includes(op)||held.surface!==s.id))throw Error('release held pointer on its original surface first');
    const exact=q.x!==undefined||q.y!==undefined;
    n=await doc.eval({...target,op:exact?'inspect':'scrollTo'});mark(s,n);
    result.target=n;
    if(!exact&&!n.point)throw Error('target '+n.state+(n.blockedBy?' by '+n.blockedBy:''));
    if(n.disabled&&!['hover','scroll'].includes(op))throw Error('target disabled');
    const dest=exact?{x:q.x,y:q.y}:n.point;
    const aim=async()=>{
     point=await move(s,doc,dest,chain);
     const actual=await doc.eval({op:'inspect',...dest});
     if(!await doc.eval({op:'contains',ref:n.ref,other:actual.ref}))throw Error('target changed before input');
    };
    await observe();await aim();
    if(op==='scroll')await send(s,'mouseWheel',point,{deltaX:q.dx||0,deltaY:q.dy??160,modifiers:q.ctrlKey?2:0});
    if(['click','double','context','down','drag'].includes(op)){
     // CDP delivers into a renderer directly; Windows normally activates the hit view on mouse-down.
     let activating=false;
     if(!s.owner.isFocused()){s.owner.focus();activating=true;}
     if(!s.wc.isFocused()){s.wc.focus();activating=true;}
     if(activating){
      // A late activation blur cancels a captured dock press. Allow a paint, then recheck both hit layers.
      await bounded('activate renderer '+s.id,()=>s.wc.executeJavaScript(
       'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))'),3500);
      await aim();
     }
     const button=op==='context'?'right':'left',buttons=button==='right'?2:1;
     for(let i=1;i<=(op==='double'?2:1);i++){
      await send(s,'mousePressed',point,{button,buttons,clickCount:i});down=true;
      if(op==='down'||op==='drag')held={surface:s.id,point};
      if(i===1&&(q.pressedFrame||op==='down'))result.pressed=await snapshot('pressed');
      if(op==='drag'){
       if(!q.to||!finite(q.to.x,0,16384)||!finite(q.to.y,0,16384))throw Error('drag requires a destination point');
       for(let j=1;j<=8;j++)point=await move(s,doc,{x:dest.x+(q.to.x-dest.x)*j/8,y:dest.y+(q.to.y-dest.y)*j/8},chain);
      }
      if(op!=='down'){await send(s,'mouseReleased',point,{button,buttons:0,clickCount:i});held=null;down=false;}
     }
    }else if(op==='up'){
     if(!held)throw Error('pointer is not held');
     await send(s,'mouseReleased',point,{button:'left',buttons:0,clickCount:1});held=null;
    }
   }else{
    if(!s.wc.isFocused())throw Error('keyboard target does not own focus');
    n=await doc.eval(q.ref||q.selector||q.name?{...target,op:'inspect'}:{op:'active'});result.target=n;
    if(!n||n.ref!==beforeEvent.focus)throw Error('keyboard target does not own focus');
    await observe();
    if(op==='key'){if(typeof q.key!=='string'||!q.key)throw Error('missing key');
     const [keyCode,domKey]=keyNames.get(q.key)||[q.key,q.key.length===1?'character':q.key];expectedKey=domKey;
     const e={keyCode,modifiers:q.modifiers||[]};s.wc.sendInputEvent({type:'keyDown',...e});
     if(keyCode==='Return')s.wc.sendInputEvent({type:'char',keyCode:'\r'});
     s.wc.sendInputEvent({type:'keyUp',...e});
    }else{if(typeof q.text!=='string')throw Error('missing text');await s.wc.insertText(q.text);}
   }
   await pause(delay);
   if(!s.wc.isDestroyed()){
    const events=await doc.eval({op:'events'}).catch(()=>null);result.focus=events?.focus;
    if(events?.document===beforeEvent.document)for(const e of events.events)if(e.seq>beforeEvent.seq&&!stream.some(v=>e.seq===v.seq))stream.push(e);
    if(n)afterState=await doc.eval({op:'inspect',ref:n.ref}).catch(()=>({detached:true}));
    if(q.motion)result.motion=await doc.eval({op:'motionResult'}).catch(()=>[]);
   }
   result.events=stream.sort((a,b)=>a.seq-b.seq);result.afterState=afterState;
   if(q.frames!==false)result.after=await snapshot('after');
   result.elapsedMs=Date.now()-start;
   const received=stream.find(e=>receiptType[op].includes(e.type)&&e.route.includes(n.ref)&&(op!=='key'||e.key===expectedKey));
   const zoomAfter=zoomBefore===null?null:s.wc.getZoomFactor();
   const zoomed=zoomBefore!==null&&(zoomAfter-zoomBefore)*Math.sign(-(q.dy??160))>.001;
   const complete=zoomBefore!==null?zoomed:received&&(op!=='drag'||stream.some(e=>e.seq>received.seq&&e.buttons===1&&e.type==='pointermove')&&stream.some(e=>e.seq>received.seq&&['pointerup','dragend'].includes(e.type)))&&
    (op!=='leave'||!afterState?.states?.hover)&&(op!=='hover'||afterState?.states?.hover||afterState?.detached);
   result.receipt={verified:!!complete,event:received?.type,ref:received?.ref,...(zoomBefore!==null?{zoomBefore,zoomAfter}:{}),
    ...(op==='key'?{expectedKey,key:received?.key}:{})};
   if(!complete)throw Error('no verified '+op+' receipt on requested target '+(n.id||n.ref));
   if(n)mark(s,n,op);
   return result;
  }catch(e){result.error=e.message;result.after??=await snapshot('error');throw e;}
  finally{
   if(!s.wc.isDestroyed()){s.wc.removeListener('console-message',receive);await doc.eval({op:'listen',token:null}).catch(()=>{});}
   if(down&&(op!=='down'||result.error)){await send(s,'mouseReleased',point,{button:'left',buttons:0,clickCount:1}).catch(()=>{});held=null;}
  }
 }
 async function close(){
  if(held){const wc=webContents.fromId(held.surface);if(wc&&!wc.isDestroyed())await send({wc},'mouseReleased',held.point,{button:'left',buttons:0,clickCount:1}).catch(()=>{});}
  for(const wc of debugged)if(!wc.isDestroyed()&&wc.debugger.isAttached())wc.debugger.detach();
  screen.getCursorScreenPoint=physicalCursor;report.coverage=coverage();
 }
 return {command,close};
};
