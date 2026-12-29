// AI-CHAIN: settings.profile -> os.home | Shared wallpaper controls. Native pages own input, the OS owns projection. | appearance | appearance.corners
const titles={home:'首页',browser:'浏览器',hub:'中枢',code:'Code',workspace:'Workspace',operations:'运营',settings:'设置',link:'Link',contacts:'联系人',conversation:'会话',servers:'服务器',coding:'编程',executor:'执行',development:'开发',market:'市场',document:'文档',together:'协作'};
const fields={
 blur:{label:'模糊',max:32,unit:'px',factor:1,icon:'<path d="M12 2.7C10 6 5.25 10.5 5.25 14.5a6.75 6.75 0 0 0 13.5 0C18.75 10.5 14 6 12 2.7Z"/><path d="M8.6 14.5a3.5 3.5 0 0 0 3.4 3.4"/>'},
 veil:{label:'遮罩',max:100,unit:'%',factor:100,icon:'<circle cx="12" cy="12" r="8.5"/><path fill="currentColor" stroke="none" d="M12 3.5a8.5 8.5 0 0 0 0 17z"/>'},
};
const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
const format=n=>String(Math.round(n*100)/100);
export function programFor({module,view,desktopPage}={},kind=''){
 if(kind==='browser'||module==='browser'||view==='browser-view')return 'browser';
 const id=kind||module||view?.replace(/(-module)?-view$/,'')||desktopPage||'home';
 if(id==='onboarding')return 'settings';
 if(id==='center')return 'hub';
 if(id==='control')return 'link';
 return Object.hasOwn(titles,id)?id:'home';
}
export function resolveWallpaper(profile,program){
 const overrides=profile?.programBackgrounds?.[program]||{};
 return {blur:overrides.blur??profile?.backgroundBlur??0,veil:overrides.veil??profile?.backgroundOpacity??0};
}

// Cameras and wallpaper controls share one screen-space hit area. The
// fallback for a page without a camera is the same pair of background keys.
const bars={settings:'.settings-camera',hub:'.hub-zoom',link:'.zoom-tools',home:'.os-camera',
 code:'.code-nav',workspace:'.ws-nav',operations:'.ops-zoom'};
export function wallpaperCorner({right=14,bottom=14},rect,width,height){
 if(rect&&rect.left<width-right&&rect.right>width-right-180&&rect.bottom>height-bottom-202&&rect.top<height-bottom){
  const above=Math.ceil(height-rect.top)+8;
  if(above+202<=height)bottom=above;
  else if(rect.left>=188)right=Math.ceil(width-rect.left)+8;
 }
 return {right,bottom};
}

// Moving onto a Save button, a resize handle or the body of a home card
// must not put another click target under the pointer. Keep an entry path
// from the outer edge, including the gap between the edge and the toolbar.
export function wantsCornerTools(target,dx,dy,width,height,inside){
 if(dx<0||dy<0||dx>width||dy>height)return false;
 if(inside||dx<=10||dy<=10)return true;
 return !target?.closest?.('.os-float,form,button,a[href],input,select,textarea,[contenteditable="true"],[role="button"],[role="slider"],[data-edge]');
}

let paperRangeSerial=0;
// The corner is sensed on the document, never by a transparent hit rectangle.
// An inactive program has no animation frame, polling loop or persistent timer.
export function mountWallpaper({doc=document,api={},kind='',project=null,native=false,hostOnly=false,obstacle=null,corner=null,chat=null}){
 if(!chat&&!api?.programWallpaper)return;
 const channelLabel=chat?'聊天':'背景';
 const title=id=>chat?.title||titles[id]||'';
 const win=doc.defaultView,body=doc.body,abort=new win.AbortController(),signal=abort.signal;
 // History owns the bottom corner for search and paging while it covers the desktop.
 const historyPanel=doc.getElementById('panel');
 const rangeId='paper-range-'+(++paperRangeSerial);
 const root=doc.createElement('div');
 root.className=chat?'paper-quick chat-material-tools':'paper-quick';root.hidden=true;root.role='group';root.dataset.orbitControl='';root.dataset.localZoom='';
 root.innerHTML='<div class="paper-keys">'+['veil','blur'].map(k=>[k,fields[k]]).map(([k,f])=>
  '<button type="button" data-wall="'+k+'" aria-label="'+channelLabel+f.label+'" title="'+channelLabel+f.label+'" aria-controls="'+rangeId+'" aria-expanded="false">'+svg(f.icon)+'</button>').join('')+
  '</div><div id="'+rangeId+'" class="paper-range" hidden><output></output><input type="range" step="0.01" min="0" orient="vertical">'+
  '</div><span class="paper-notice" role="status"></span>';
 const [keys,fly,notice]=root.children,[value,range]=fly.children;
 const buttons=[...keys.children];
 let program='',field='',timer=0,enteredUntil=0,inside=false,previewFrame=0,edit=null,profile={},ready=false,active=true,request=0,serial=0,remote=null;
 const off=[],on=(el,name,fn,opts={})=>el.addEventListener(name,fn,{...opts,signal});
 const setValues=(id,values,defaults)=>{
  profile={...profile,programBackgrounds:{...profile.programBackgrounds,[id]:values},
   ...(defaults?{backgroundBlur:defaults.blur,backgroundOpacity:defaults.veil}:{})};
 };
 function render(){
  const current=profile.programBackgrounds?.[program]||{},effective=resolveWallpaper(profile,program);
  const patch=edit||remote;
  if(patch&&patch.program===program)effective[patch.key]=patch.value??(patch.key==='blur'?profile.backgroundBlur:profile.backgroundOpacity)??0;
  if(ready&&program)project?.(effective,patch&&patch.program===program?{...current,[patch.key]:patch.value}:current);
  for(const b of buttons){
   const k=b.dataset.wall,own=Object.hasOwn(current,k);
   // The two channels are independent. Describe the source in the tooltip
   // and to assistive technologies, leaving the icons visually equivalent.
   const source=own?(chat?'仅此角色':'本程序独立设置')+'，双击滑条或按 Delete 恢复跟随':chat?'跟随个人聊天设置':'跟随全局外观';
   b.toggleAttribute('data-independent',own);b.setAttribute('aria-expanded',String(k===field));
   const detail=title(program)+' · '+(chat?'聊天':'')+fields[k].label+' '+format(effective[k]*fields[k].factor)+fields[k].unit+' · '+source;
   if(b.getAttribute('aria-description')!==detail){
    b.setAttribute('aria-description',detail);
    b.title=detail;
   }
  }
  if(!field)return;
  const f=fields[field],n=effective[field]*f.factor;
  value.textContent=format(n)+f.unit;
  range.max=f.max;range.value=String(n);range.setAttribute('aria-valuetext',value.textContent);
  range.style.setProperty('--filled',n/f.max*100+'%');
 }
 let right=14,bottom=14,placement=0,keyboard=false,bar=null,layoutFrame=0,lastCornerRight='',lastCornerBottom='';
 let anchor={},avoided=null;
 // Defer ResizeObserver deliveries to the next frame so reparenting and CSS
 // var writes at shallower DOM depth never trigger ResizeObserver loop errors.
 const scheduleLayout=()=>{
  if(layoutFrame||signal.aborted)return;
  layoutFrame=win.requestAnimationFrame(()=>{layoutFrame=0;if(!signal.aborted)layout();});
 };
 const observerSize=obstacle&&new win.ResizeObserver(scheduleLayout);
 const container=()=>bar||root;
 // Keep the hit state on the two controls themselves. Relational selectors
 // above a universal descendant made unrelated streaming text trigger layout.
 function shown(active){
  if(active)root.dataset.shown='true';else delete root.dataset.shown;
  if(bar)bar.dataset.corner=active?'shown':'idle';
 }
 function clearCorner(el){
  if(!el)return;
  delete el.dataset.corner;
  el.style.removeProperty('--corner-bottom');
  el.style.removeProperty('--corner-right');
 }
 function dock(){
  const next=!chat&&bars[program]&&doc.querySelector(bars[program]+':not([hidden])')||null;
  if(next===bar&&root.isConnected)return;
  clearCorner(bar);
  bar=next;lastCornerRight='';lastCornerBottom='';
  if(bar){
   bar.dataset.corner=root.dataset.shown?'shown':'idle';bar.prepend(root);
   bar.setAttribute('aria-label','画布与背景');
  }else body.append(root);
 }
 function layout(){
  if(root.hidden||!program)return;
  dock();
  const el=obstacle?.(program);
  if(el!==avoided){
   observerSize?.disconnect();avoided=el;
   if(el)observerSize.observe(el);
  }
  const rect=el?.checkVisibility({visibilityProperty:true})?el.getBoundingClientRect():null;
  ({right,bottom}=wallpaperCorner(anchor,rect,win.innerWidth,win.innerHeight));
  const parent=container();
  const rVal=right+'px',bVal=bottom+'px';
  if(rVal!==lastCornerRight){lastCornerRight=rVal;parent.style.setProperty('--corner-right',rVal);}
  if(bVal!==lastCornerBottom){lastCornerBottom=bVal;parent.style.setProperty('--corner-bottom',bVal);}
 }
 const dropped=e=>{if(avoided?.contains(e.target))layout();};
 if(obstacle){
  on(doc,'pointerup',dropped);on(doc,'pointercancel',dropped);
  on(doc,'lostpointercapture',dropped);
 }
 on(doc,'canvas-toolbar-ready',layout);
 async function place(){
  if(root.hidden||!program)return;
  const ticket=++placement;
  try{
   const r=chat?{}:await invoke({program,action:'bounds'});
   if(signal.aborted||root.hidden||placement!==ticket)return;
   anchor=r;layout();
  }catch{/* Older shells can still use the default corner. */}
 }
 on(win,'resize',place,{passive:true});
 function reveal(placed=false){
  if(root.hidden)return;
  if(!placed&&obstacle&&!root.dataset.shown)layout();
  win.clearTimeout(timer);shown(true);
 }
 function present(){
  // A focus hand-off or a synthetic pointerleave can coincide with a page change.
  enteredUntil=win.performance.now()+1000;
  reveal(true);conceal(1000);
 }
 const held=()=>corner?.panels?.some(el=>el.matches(':popover-open'));
 for(const panel of corner?.panels||[])on(panel,'toggle',()=>{
  if(held())reveal();else conceal();
 });
 function conceal(ms=260){
  win.clearTimeout(timer);
  if(signal.aborted||root.hidden||inside||edit||held()||keyboard&&container().contains(doc.activeElement))return;
  timer=win.setTimeout(()=>{
   if(signal.aborted||inside||edit||held()||keyboard&&container().contains(doc.activeElement))return;
   if(field)close(false,false);
   shown(false);
  },Math.max(ms,enteredUntil-win.performance.now()));
 }
 function showError(e){
  if(signal.aborted)return;
  notice.textContent=e.message||channelLabel+'外观未能保存';reveal();conceal(3000);
 }
 async function invoke(q){
  const r=await (chat?chat.request(q):api.programWallpaper(q));
  if(!r?.ok)throw Error(r?.error||channelLabel+'外观未能保存');
  return r;
 }
 async function read(){
  const ticket=++request,id=program;
  try{
   const r=await invoke({program:id,action:'read'});
   if(signal.aborted||ticket!==request||id!==program)return;
   setValues(id,r.values,r.defaults);ready=true;render();
  }catch(e){if(!signal.aborted&&ticket===request)showError(e);}
 }
 function preview(){
  edit={program,key:field,value:Math.round(Number(range.value)*100)/(100*fields[field].factor)};
  if(!previewFrame)previewFrame=win.requestAnimationFrame(()=>{
   previewFrame=0;if(!edit)return;
   render();
   if(native)void invoke({...edit,action:'preview'}).catch(showError);
  });
 }
 function endPreview(){
  if(previewFrame)win.cancelAnimationFrame(previewFrame);
  previewFrame=0;edit=null;
 }
 function cancel(){
  if(!edit)return;
  endPreview();remote=null;render();
  if(native)void invoke({program,action:'cancel'}).catch(()=>{});
 }
 async function commit(v){
  if(!field)return;
  const key=field,id=program,ticket=++serial;
  request++; // An initial read must not overwrite a slider already committed.
  endPreview();remote=null;notice.textContent='';
  const owned={...profile.programBackgrounds?.[id]};
  if(v===null)delete owned[key];else owned[key]=v;
  setValues(id,owned);render();if(!inside)conceal();
  try{
   const r=await invoke({program:id,action:'set',key,value:v});
   if(signal.aborted||ticket!==serial||id!==program)return;
   setValues(id,r.values,r.defaults);render();
  }catch(e){
   if(signal.aborted)return;
   if(native)void invoke({program:id,action:'cancel'}).catch(()=>{});
   if(id===program&&ticket===serial){await read();showError(e);}
  }
 }
 function close(refocus=false,hideLater=true){
  const previous=field;
  cancel();field='';fly.hidden=true;
  for(const b of buttons)b.setAttribute('aria-expanded','false');
  if(refocus)buttons.find(b=>b.dataset.wall===previous)?.focus({preventScroll:true});
  if(hideLater)conceal();
 }
 for(const b of buttons)on(b,'click',e=>{
  keyboard=!e.detail;const k=b.dataset.wall;
  if(field===k){close();return;}
  cancel();field=k;notice.textContent='';reveal();fly.hidden=false;
  fly.dataset.channel=k;
  range.setAttribute('aria-label',title(program)+' · '+channelLabel+fields[k].label);
  range.title=chat?'双击或按 Delete 恢复跟随个人聊天设置':'双击或按 Delete 恢复跟随全局设置';
  render();if(!e.detail)range.focus({preventScroll:true});
 });
 on(range,'input',preview);on(range,'change',()=>{if(edit)void commit(edit.value);});
 on(range,'pointercancel',()=>{cancel();conceal();});on(range,'dblclick',()=>void commit(null));
 on(range,'keydown',e=>{if(e.key==='Delete'){e.preventDefault();void commit(null);}});
 on(root,'keydown',e=>{
  keyboard=true;
  if(e.key==='Escape'){if(!field)return;e.preventDefault();e.stopPropagation();close(true);}
  else if(e.key!=='Tab')e.stopPropagation();
 });
 on(root,'wheel',e=>e.stopPropagation(),{passive:true});
 on(doc,'focusin',e=>{
  if(root.hidden||!container().contains(e.target))return;
  if(e.target.matches(':focus-visible')&&e.target!==range)keyboard=true;
  reveal();
 });
 on(doc,'focusout',e=>{
  if(root.hidden||!container().contains(e.target))return;
  if(e.relatedTarget&&!root.contains(e.relatedTarget))close();
  win.queueMicrotask(()=>{if(!signal.aborted&&!container().contains(doc.activeElement))conceal();});
 });
 on(doc,'pointerdown',e=>{keyboard=false;if(field&&!root.contains(e.target))close();},{capture:true});
 function sense(e){
  if(root.hidden||e.buttons&&e.type!=='pointerdown'||e.pointerType==='touch'&&e.type!=='pointerdown')return;
  const dx=win.innerWidth-e.clientX,dy=win.innerHeight-e.clientY;
  const hit=container().contains(e.target)||wantsCornerTools(e.target,dx,dy,
   right+(corner?.width??(bar?188:86)),bottom+(corner?.height??54),inside);
  if(inside===hit)return;
  inside=hit;if(hit)reveal();else conceal();
 }
 on(doc,'pointermove',sense,{passive:true,capture:true});
 on(doc,'pointerdown',sense,{passive:true,capture:true});
 on(doc,'pointerup',sense,{passive:true,capture:true});
 on(doc.documentElement,'pointerleave',()=>{inside=false;conceal();});
 on(win,'blur',()=>{inside=false;close();});
 on(doc,'workspace-view-before-change',()=>{inside=false;close();});
 function switchTo(force=false){
  const next=chat?kind:programFor(body.dataset,kind);
  const inHost=!chat&&(hostOnly||next==='browser'||!native&&!body.classList.contains('settings-extension')&&
   ['link','settings','contacts','servers','coding','market','together','development'].includes(next));
  const chatOpen=body.dataset.chatMaterial==='true'&&body.dataset.chatLayer==='true'&&
   body.dataset.chatExpanded==='true'&&body.dataset.homeNativeChat!=='true';
  const visible=!!next&&!inHost&&active&&!doc.hidden&&body.dataset.visible!=='false'&&
   (!historyPanel||historyPanel.hidden)&&!body.dataset.agentHistory&&chatOpen===!!chat;
  if(!force&&next===program&&root.hidden===!visible){
   if(visible&&!chat&&program==='home')win.queueMicrotask(()=>{if(!signal.aborted){layout();present();}});
   return;
  }
  keyboard=inside=false;close();win.clearTimeout(timer);shown(false);
  anchor={};avoided=null;observerSize?.disconnect();
  program=next;remote=null;request++;serial++;notice.textContent='';root.hidden=!visible;
  root.dataset.program=program;root.setAttribute('aria-label',title(program)+(chat?'聊天外观':'背景'));
  if(!visible&&bar){clearCorner(bar);bar=null;body.append(root);}
  if(!chat&&program==='browser'){root.remove();return;}
  if(program)render();
  if(visible){
   dock();
   if(!project||chat)void read();
   if(!chat&&program==='home'){
    const ticket=serial;
    win.requestAnimationFrame(()=>{if(!signal.aborted&&!root.hidden&&ticket===serial){layout();void place();present();}});
   }else{layout();void place();present();}
  }
 }
 const observer=new win.MutationObserver(()=>switchTo());
 if(historyPanel)observer.observe(historyPanel,{attributes:true,attributeFilter:['hidden']});
 observer.observe(body,{attributes:true,attributeFilter:['data-view','data-module','data-visible','data-desktop-page','data-chat-expanded','data-chat-layer','data-chat-material','data-home-native-chat','data-agent-history']});
 on(doc,'visibilitychange',()=>switchTo());
 if(chat)on(win,'focus',()=>{if(!root.hidden&&!edit)void read();});
 if(api.onVisibility)off.push(api.onVisibility(v=>{active=typeof v==='boolean'?v:v?.visible!==false;switchTo();}));
 if(api.onWallpaper)off.push(api.onWallpaper(msg=>{
  if(msg?.action==='corner'){
   if(root.hidden)return;
   if(msg.inside!==false)void place();
   if(typeof msg.inside==='boolean'){
    inside=msg.inside;
    if(inside)reveal();else{void place();conceal();}
   }
   return;
  }
  if(msg?.program!==program||!program)return;
  if(msg.action==='set')setValues(program,msg.values,msg.defaults);
  remote=msg.action==='preview'?msg:null;render();
 }));
 if(!project&&api.onSettingsChanged)off.push(api.onSettingsChanged(()=>{if(!root.hidden)void read();}));
 function destroy(){
  if(signal.aborted)return;
  request++;serial++;
  cancel();abort.abort();win.clearTimeout(timer);win.cancelAnimationFrame(layoutFrame);layoutFrame=0;observer.disconnect();observerSize?.disconnect();
  clearCorner(bar);bar=null;
  for(const stop of off)stop?.();root.remove();
 }
 on(win,'pagehide',destroy,{once:true});
 switchTo(true);
 return {update(p){profile=chat?{...profile,backgroundBlur:p.blur,backgroundOpacity:p.veil}:p;ready=true;remote=null;render();},destroy};
}
