// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: createModuleDragPreview
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/module-drag-preview.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {moduleSpec}=require('./module-catalog.cjs');
// Native views occlude DOM ghosts. This noninteractive owned window keeps the
// marker visible above pages and outside the main window without taking focus.
function createModuleDragPreview({electron,win,offscreen=false}){
 const path=require('node:path'),edge=96;
 let current=null,closed=false,timer=null;
 function end(){
  clearTimeout(timer);timer=null;
  const old=current;current=null;
  if(old&&!old.target.isDestroyed())old.target.destroy();
 }
 function paint(state){
  const {target,x,y}=state;
  if(target.isDestroyed())return;
  // A fixed square follows the pointer even over native web content. The
  // child renderer scales only its glyph, never the HWND or its hit bounds.
  const left=Math.round(x-edge/2),top=Math.round(y-edge/2);
  if(left!==state.left||top!==state.top){
   target.setPosition(left,top,false);state.left=left;state.top=top;
  }
  if(!state.ready)return;
  if(state.sent!==state.level){
   if(target.webContents.isDestroyed())return;
   target.webContents.send('module-drag:frame',{level:state.level,...(state.sent==null?state.initial:{})});
   state.sent=state.level;
  }
  if(!offscreen&&!target.isVisible())target.showInactive();
 }
 function call(p={}){
  if(closed)return {ok:false};
  if(p.action==='end'){
   if(current?.id!==p.id)return {ok:true};
   if(!current.reorderOnly&&p.drop&&current.ready&&!current.initial.reduced&&!current.target.isDestroyed()&&!current.target.webContents.isDestroyed()){
    current.target.webContents.send('module-drag:frame',{drop:true});
    current.dropped=true;clearTimeout(timer);timer=setTimeout(end,150);timer.unref?.();
   }else end();
   return {ok:true};
  }
  if(!['begin','move'].includes(p.action)||!Number.isSafeInteger(p.id)||!['x','y'].every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<100000))throw Error('拖动坐标无效');
  if(p.action==='begin'){
   const reorderOnly=p.module==='home';
   if(reorderOnly?p.reorderOnly!==true:moduleSpec(p.module).detachable===false)throw Error('此入口不可拖出');
   end();
   if(win.isDestroyed())return {ok:false};
   if(typeof p.art!=='string'||p.art.length>110000||!/^data:image\/(?:svg\+xml|png);base64,[A-Za-z0-9+/]+=*$/.test(p.art))return {ok:false};
   const target=new electron.BrowserWindow({parent:win,width:edge,height:edge,frame:false,transparent:true,hasShadow:false,focusable:false,skipTaskbar:true,resizable:false,movable:false,show:false,backgroundColor:'#00000000',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,offscreen,preload:path.join(__dirname,'module-drag-preload.cjs')}});
   const size=Number.isFinite(p.size)?Math.min(36,Math.max(14,p.size)):18;
   const state=current={id:p.id,target,reorderOnly,initial:{art:p.art,size,reduced:p.reduced===true}};
   target.setIgnoreMouseEvents(true);
   target.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   const blockNav=event=>event.preventDefault();
   target.webContents.on('will-navigate',blockNav);
   target.webContents.on('will-redirect',blockNav);
   target.webContents.on('will-frame-navigate',blockNav);
   target.webContents.once('render-process-gone',()=>{if(current===state)end();});
   const html=`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>
    html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}
    body{display:grid;place-items:center;--reveal:0}
    body::before,body::after{content:"";position:absolute;opacity:var(--reveal);transform:scale(calc(.58 + var(--reveal)*.42));transition:transform 88ms ease-out,opacity 80ms ease-out}
    body::before{width:76px;height:58px;border-radius:13px;border:1px solid #e2eeff9c;background:linear-gradient(#253c5dad,#1a253eab);box-shadow:0 4px 10px #09153440}
    body::after{width:64px;height:2px;border-radius:2px;background:linear-gradient(90deg,#e1f0ffb0 25%,transparent 25% 80%,#e1f0ff88 80% 87%,transparent 87% 93%,#e1f0ff88 93%);top:25px}
    body.detached::before{border-color:#e3f6ff;box-shadow:0 0 0 2px #8bd5ff44,0 4px 12px #09153455}
    img{display:block;width:60px;height:60px;object-fit:contain;transform:scale(var(--scale,.3));transition:transform 78ms cubic-bezier(.16,.78,.26,1);filter:drop-shadow(0 1px 2px #101e36b0) drop-shadow(0 3px 4px #101e3650)}
    img.face{border-radius:50%}
    img.ready{animation:detach-ready 210ms ease-out}
    @keyframes detach-ready{0%{translate:0 0}55%{translate:0 5px}100%{translate:0 2px}}
    img.ready{translate:0 2px}
    body.drop{animation:land 140ms ease-out forwards}
    @keyframes land{to{transform:scale(1.12);opacity:0}}
    body.reduced img,body.reduced::after,body.reduced::before{animation:none;transition:none}
    body.reduced img.ready{filter:drop-shadow(0 0 5px #84c5ff) drop-shadow(0 1px 2px #101e36c0)}
    @media(prefers-reduced-motion:reduce){img,img.ready,body.drop,body::before,body::after{animation:none;transition:none}}
   </style><body><img alt="" draggable="false"></body>`;
   void target.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html)).then(()=>{
    if(current!==state||target.isDestroyed())return;
    state.ready=true;paint(state);
   }).catch(()=>{if(current===state)end();});
  }else if(current?.id!==p.id||current.dropped)return {ok:false};
  current.x=p.x;current.y=p.y;
  current.level=current.reorderOnly?0:p.out===true?100:Math.min(99,Math.max(0,Math.round((Number.isFinite(p.progress)?p.progress:0)*100)));
  clearTimeout(timer);timer=setTimeout(end,30000);timer.unref?.();
  paint(current);return {ok:true};
 }
 const events=['blur','hide','minimize','closed'];
 for(const name of events)win.on(name,end);
 return {call,close(){closed=true;end();for(const name of events)win.removeListener(name,end);}};
}
module.exports={createModuleDragPreview};
