'use strict';
document.body.classList.toggle('embedded',new URLSearchParams(location.search).get('embedded')==='1');
const $=id=>document.getElementById(id),bridge=window.aieyraBrowser;
let activeDialog=null,pendingCookieClear=null,previousFocus,state={},tabSignature='',downloadSignature='',activeTab='';
function clearBackdrop(){const img=$('panel-backdrop');img.hidden=true;img.removeAttribute('src');delete img.dataset.identity;}
const hiddenDownloads=new Set();
const command=a=>bridge.command(a),en=()=>state.language==='en-US',navigation=globalThis.aieyraBrowserNavigation;
let panels,layoutSignature='',addressDirty=false,barOpen=false;
const navBar=document.querySelector('.browser-navigation');
const track=document.querySelector('.browser-bar-track'),findBar=$('find-bar');
const reduced=()=>state.appearance?.reduced===true||matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease='cubic-bezier(.2,.78,.18,1)';
let barMotion=null,barFinish;
const heldPointers=new Set();
let composing=false,lastPoint=null;
const idle=window.aieyraBrowserToolbar.createToolbarIdle({
 protectedNow:()=>!!(composing||heldPointers.size||activeDialog||panels?.active||addressVisible()||findVisible()),
 fold:()=>{
  const restore=document.hasFocus()&&navBar.contains(document.activeElement);
  showBar(false);
  if(restore&&state.mergedTitlebar)window.aieyraBrowserTitlebar?.focusIcon();
 }
});
window.aieyraBrowserActivity?.listen(at=>idle.activity(at));
function activity(event){
 if(!event.isTrusted)return;
 if(event.type==='pointermove'){
  if(lastPoint&&Math.hypot(event.clientX-lastPoint.x,event.clientY-lastPoint.y)<4)return;
  lastPoint={x:event.clientX,y:event.clientY};
 }
 if(event.type==='compositionstart')composing=true;
 if(event.type==='compositionend')composing=false;
 if(event.type==='pointerdown')heldPointers.add(event.pointerId);
 if(event.type==='pointerup'||event.type==='pointercancel')heldPointers.delete(event.pointerId);
 idle.activity();
}
for(const type of ['pointermove','pointerdown','pointerup','pointercancel','wheel','keydown','input','compositionstart','compositionend','dragover','drop'])
 document.addEventListener(type,activity,{capture:true,passive:true});
window.addEventListener('blur',()=>{heldPointers.clear();lastPoint=null;idle.check();});
window.addEventListener('pagehide',()=>{clearTimeout(barFinish);barMotion?.cancel();barMotion=null;for(const entry of [...activeTransitions])entry.settle();idle.close();},{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const entry of [...activeTransitions])entry.settle();}idle.check();});
function presentBar(){
 // Keep navigation reachable on a legacy surface that lacks the floating button.
 // Mount changes must never overwrite the user's choice.
 const forced=!state.mergedTitlebar&&state.visible===true;
 navBar.inert=!forced&&!barOpen;
 document.body.classList.toggle('navigation-folded',navBar.inert);
}
function showBar(open){
 if(open===barOpen)return;
 const from=track.getBoundingClientRect().height;
 clearTimeout(barFinish);barMotion?.cancel();barMotion=null;
 barOpen=open;presentBar();
 if(open)idle.open();else idle.close();
 const to=navBar.inert?0:navBar.offsetHeight;
 if(!reduced()&&state.visible!==false&&!document.hidden&&Math.abs(from-to)>.5){
  const a=barMotion=track.animate([{height:from+'px'},{height:to+'px'}],
   {duration:Math.max(80,(open?225:185)*Math.abs(to-from)/navBar.offsetHeight),easing:ease});
  // Once the live page covers the entire shell Chromium may stop sending
  // animation frames, including the last finish notification. The final
  // dimensions are already in CSS. Settle the current transition only.
  const settle=()=>{
   if(barMotion!==a)return;
   clearTimeout(barFinish);barMotion=null;a.cancel();layout();
  };
  a.onfinish=settle;barFinish=setTimeout(settle,310);
 }
 if(!open){panels?.close({restore:false});addressOpen(false);closeFind(false);}
 layout();
}
$('address').addEventListener('input',()=>{addressDirty=true;});
function layout(){
 idle.check();
 const top=Math.max(state.mergedTitlebar&&barOpen?1:0,window.aieyraBrowserToolbar.chromeInset($('chrome').getBoundingClientRect().bottom));
 const bottom=$('downloads').hidden?0:$('downloads').getBoundingClientRect().height;
 const style=document.documentElement.style;
 style.setProperty('--chrome-height',top+'px');
 style.setProperty('--shelf-height',bottom+'px');
 const extra=panels?.geometry()||{right:0,overlay:false};
 const value={top,bottom,barOpen,barMoving:!!barMotion,...extra,overlay:extra.overlay||!!activeDialog||!addressTrack.hidden||!findBar.hidden};
 document.body.classList.toggle('under-page',!!state.embedded&&!value.overlay&&!state.loadError&&!!state.url&&state.url!=='about:blank');
 const key=JSON.stringify(value);
 if(key!==layoutSignature){layoutSignature=key;bridge.layout?.(value);}
}
// Keep the shell above the site through the last exit frame. On reversal read
// the presented transform before cancelling, so neither focus nor paint jumps.
// Hidden surfaces suspend WAAPI frames, so settle synchronously when hidden and
// back every visible animation with a bounded fallback timer.
const transitions=new WeakMap(),activeTransitions=new Set();
function present(node,open,away,finish=()=>{}){
 const previous=transitions.get(node),rest={opacity:1,transform:'none'};
 const end=open?rest:away;
 let start=open?away:rest;
 if(previous){
  const seen=getComputedStyle(node);start={opacity:seen.opacity,transform:seen.transform};
  clearTimeout(previous.timer);
  previous.animation.cancel();
  activeTransitions.delete(previous);
  transitions.delete(node);
 }
 if(open)node.hidden=false;
 node.inert=!open;
 const done=()=>{node.hidden=!open;finish();};
 if(reduced()||!node.animate||state.visible===false||document.hidden){done();return;}
 const duration=open?215:155;
 const a=node.animate([start,end],{duration,easing:open?ease:'cubic-bezier(.4,0,.8,.5)',fill:'both'});
 const entry={animation:a,timer:null,settle:null};
 const settle=()=>{
  if(transitions.get(node)!==entry)return;
  clearTimeout(entry.timer);
  activeTransitions.delete(entry);
  transitions.delete(node);
  node.hidden=!open;
  a.cancel();
  finish();
 };
 entry.settle=settle;
 entry.timer=setTimeout(settle,duration+120);
 transitions.set(node,entry);
 activeTransitions.add(entry);
 a.onfinish=settle;
}
const popAway={opacity:0,transform:'translateY(-8px) scale(.985)'};
let fittedRange='';
function fitTabs(force=false){
 const list=$('tabs'),stack=$('tab-stack'),rows=list.children;
 if(list.style.getPropertyValue('--tab-count')!==String(rows.length))list.style.setProperty('--tab-count',String(rows.length));
 if(!rows.length||!list.parentElement.clientWidth)return;
 const rowGap=parseFloat(getComputedStyle(list.parentElement).columnGap)||0;
 const tabGap=parseFloat(getComputedStyle(list).columnGap)||0;
 const minTab=112; // Icon, readable title and close target in CSS pixels.
 const available=list.parentElement.clientWidth-$('new-tab').offsetWidth-rowGap;
 const overflow=rows.length*minTab+(rows.length-1)*tabGap>available;
 const restoreFocus=document.activeElement===stack&&!overflow;
 if(stack.hidden===overflow)stack.hidden=!overflow;
 // The row grows independently of hidden tabs. Measuring the intrinsic
 // list instead would keep overflowed tabs hidden after widening the window.
 const visibleSpace=available-(overflow?stack.offsetWidth+rowGap:0);
 const capacity=Math.max(1,Math.floor((visibleSpace+tabGap)/(minTab+tabGap)));
 const selected=state.tabs?.findIndex(tab=>tab.active)??0;
 const first=Math.max(0,selected-capacity+1),end=Math.min(rows.length,first+capacity);
 const range=first+'-'+end;
 if(force||range!==fittedRange){
  for(let i=0;i<rows.length;i++)rows[i].classList.toggle('tab-extra',i<first||i>=end);
  fittedRange=range;
 }
 if(restoreFocus)list.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
}
let resizeFrame=0,pendingTabsFit=false;
const flushResize=()=>{
 resizeFrame=0;
 const refit=pendingTabsFit;pendingTabsFit=false;
 if(refit)fitTabs();
 layout();
};
const resize=new ResizeObserver(entries=>{
 if(entries.some(entry=>entry.target===$('browser-tabs-bar')))pendingTabsFit=true;
 if(typeof requestAnimationFrame!=='function'){flushResize();return;}
 if(!resizeFrame)resizeFrame=requestAnimationFrame(flushResize);
});resize.observe($('chrome'));resize.observe($('downloads'));resize.observe($('browser-tabs-bar'));
window.addEventListener('pagehide',()=>{if(resizeFrame){cancelAnimationFrame(resizeFrame);resizeFrame=0;}resize.disconnect();},{once:true});

const addressTrack=$('address-track');
let addressTarget='',pendingAddress='';
const addressVisible=()=>addressTrack.hasAttribute('data-open');
function placeAddress(){
 const right=innerWidth-$('address-toggle').getBoundingClientRect().right;
 addressTrack.style.setProperty('--input-end',Math.max(12,Math.min(right-10,innerWidth-addressTrack.offsetWidth-12))+'px');
}
window.addEventListener('resize',()=>{if(addressVisible())placeAddress();});
function addressOpen(open){
 const form=$('navigate'),toggle=$('address-toggle'),input=$('address');
 const changed=addressVisible()!==open;
 if(open){
  panels?.close({restore:false});closeFind(false);
  if(!barOpen)showBar(true);
  if(changed||addressTarget!==activeTab){
   input.value=state.url==='about:blank'?'':state.url||'';
   addressDirty=false;
  }
  addressTarget=activeTab;
 }else{
  pendingAddress='';addressTarget='';addressDirty=false;
 }
 addressTrack.toggleAttribute('data-open',open);
 toggle.setAttribute('aria-expanded',String(open));form.inert=!open;
 if(changed)present(addressTrack,open,popAway,layout);
 if(open){placeAddress();input.focus({preventScroll:true});input.select();}
 layout();
}
function editTab(id){
 if(id===activeTab){addressOpen(true);return;}
 pendingAddress=id;
 command({action:'activate',tab_id:id});
}
function paintTabIcon(glyph,tab){
 const favicon=tab.favicon||'',key=favicon||'blank';
 if(glyph.dataset.icon===key)return;
 glyph.dataset.icon=key;
 const globe=()=>{glyph.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c5 5 5 11 0 16-5-5-5-11 0-16"/></svg>';};
 if(!favicon){globe();return;}
 const image=document.createElement('img');image.alt='';image.onerror=()=>{if(image.parentNode===glyph)globe();};image.src=favicon;glyph.replaceChildren(image);
}
document.addEventListener('pointerdown',e=>{
 if(addressVisible()&&!e.target.closest('#navigate,#address-toggle'))addressOpen(false);
 if(findVisible()&&!e.target.closest('#find-bar'))closeFind(false);
 if(panels?.active&&e.target.closest('.browser-navigation')&&!e.target.closest('#browser-menu,#bookmarks-button,#tab-stack'))panels.close({restore:false});
},true);
$('address-toggle').onclick=()=>addressOpen(!addressVisible());
$('navigate').addEventListener('focusout',event=>{if(!$('navigate').contains(event.relatedTarget)&&event.relatedTarget!==$('address-toggle'))addressOpen(false);});
function shortcut(action){
 if(activeDialog){if(action==='stop')respond(false);return;}
 if(action==='stop'&&panels.active){panels.close({focusIcon:true});return;}
 if(panels.active&&['address','find_in_page','find_next','find_previous'].includes(action))panels.close();
 if(['close','new_tab','next_tab','previous_tab','back','forward','reload'].includes(action)||action.startsWith('tab_')){
  if(addressVisible())addressOpen(false);
  if(panels.active)panels.close({restore:false});
  closeFind(false);
 }
 if(action==='downloads'){panels.open('downloads');}
 else if(action==='address'){if(state.mergedTitlebar)focusMenuAddress();else addressOpen(true);}
 else if(action==='stop'&&addressVisible()){addressOpen(false);$('address-toggle').focus();}
 else if(action==='find_in_page'){openFind();}
 else if(action==='find_next'||action==='find_previous'){if(!findVisible())openFind();else find(action==='find_next',true);}
 else if(action==='stop'&&findVisible()){closeFind();}
 else if(action==='stop'&&state.mergedTitlebar&&barOpen&&navBar.contains(document.activeElement)){showBar(false);window.aieyraBrowserTitlebar.focusIcon();}
 else if(action==='next_tab'||action==='previous_tab'||action.startsWith('tab_')){
  const tabs=state.tabs||[],index=tabs.findIndex(t=>t.active);if(!tabs.length)return;
  const next=action==='next_tab'?(index+1)%tabs.length:action==='previous_tab'?(index-1+tabs.length)%tabs.length:action==='tab_9'?tabs.length-1:Math.min(Number(action.slice(4))-1,tabs.length-1);
  command({action:'activate',tab_id:tabs[next].tab_id});
 }else if(action==='close')command({action,tab_id:state.tabs?.find(t=>t.active)?.tab_id});else command({action});
}
bridge.onShortcut?.(shortcut);
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(activeDialog){if(e.key==='Enter'&&document.activeElement===$('dialog-input')){e.preventDefault();respond(true);}return;}
 const action=navigation.shortcut(e);
 if(action){e.preventDefault();shortcut(action);}
});
for(const action of ['back','forward'])$(action).onclick=()=>command({action});
$('reload').onclick=()=>command({action:state.loading?'stop':'reload'});
$('new-tab').onclick=()=>command({action:'new_tab'});
$('bookmark').onclick=()=>command({action:'bookmark_toggle',tab_id:activeTab});
function submitAddress(value){
 const query=value.trim();if(!query)return false;
 const url=navigation.address(query,'auto');
 const tab_id=addressTarget||activeTab;if(!tab_id||tab_id!==activeTab)return false;
 command(url?{action:'navigate',tab_id,url}:{action:'search',tab_id,query});
 return true;
}
function focusMenuAddress(){
 if(panels.active)panels.close();
 showBar(true);addressOpen(true);
}
window.aieyraBrowserTitlebar?.listen(({action,tab_id,value,group_id,left})=>{
 if(!state.mergedTitlebar||state.tabs?.find(t=>t.active)?.group_id!==group_id||activeDialog)return;
 if(action==='address'){focusMenuAddress(left);return;}
 if(action==='reveal-target'){showBar(true);return;}
 if(action==='toggle-bar'){showBar(!barOpen);window.aieyraBrowserTitlebar.focusIcon();return;}
 if(action==='tabs'||action==='menu'){
  if(action==='menu'&&panels.active){panels.close({focusIcon:true});return;}
  panels.open(action,left);return;
 }
 if(panels.active)panels.close();
 if(action==='submit'){submitAddress(value);return;}
 command({action,tab_id});
});

$('navigate').onsubmit=e=>{e.preventDefault();try{if(!submitAddress($('address').value))return;addressDirty=false;addressOpen(false);$('address-toggle').focus();}catch(error){$('notice').hidden=false;$('notice').textContent=error.message;}};
$('notice').onclick=()=>{if(!state.loadError)command({action:'dismiss_error'});};
let findTimer;
$('tab-stack').onclick=()=>panels.open('tabs');
$('tabs').onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;const tabs=[...$('tabs').querySelectorAll('[role=tab]')].filter(tab=>tab.getClientRects().length),index=tabs.indexOf(document.activeElement);if(index<0)return;let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();tabs[next].focus();tabs[next].click();}};
const findVisible=()=>findBar.hasAttribute('data-open');
let findTab='';
function openFind(){
 panels?.close({restore:false});addressOpen(false);
 if(!findVisible()){
  findTab=activeTab;
  findBar.toggleAttribute('data-open',true);
  present(findBar,true,popAway,layout);
  if($('find-query').value.trim())find();
 }
 $('find-query').focus({preventScroll:true});$('find-query').select();layout();
}
function closeFind(restore=true){
 if(!findVisible())return;
 clearTimeout(findTimer);findBar.removeAttribute('data-open');
 command({action:'stop_find',tab_id:findTab});findTab='';
 $('find-count').textContent='';
 present(findBar,false,popAway,()=>{
  layout();
  if(restore&&!barOpen&&!panels.active&&!addressVisible())window.aieyraBrowserTitlebar?.focusIcon();
 });
 if(restore&&barOpen)$('browser-menu').focus({preventScroll:true});
 layout();
}
function find(forward=true,next=false){
 clearTimeout(findTimer);
 if(!findVisible()||!findTab||findTab!==activeTab)return;
 const query=$('find-query').value;
 if(query.trim())command({action:'find_in_page',tab_id:findTab,query,forward,next});
 else command({action:'stop_find',tab_id:findTab});
}
function scheduleFind(){
 clearTimeout(findTimer);$('find-count').textContent='';
 findTimer=setTimeout(()=>find(),135);
}
$('find-query').oninput=e=>{clearTimeout(findTimer);if(!e.isComposing)scheduleFind();};
$('find-query').oncompositionend=scheduleFind;
$('find-query').onkeydown=e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(e.key==='Enter'){e.preventDefault();find(!e.shiftKey,true);}
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeFind();}
};
$('find-next').onclick=()=>find(true,true);$('find-previous').onclick=()=>find(false,true);$('find-close').onclick=()=>closeFind();
function confirmCookieClear(){
 if(activeDialog||!state.profile)return;
 pendingCookieClear={profile:state.profile,type:'cookies'};
 paintDialog();
 layout();
}
function confirmPasswordClear(origin){
 if(activeDialog||!state.passwords?.origins?.includes(origin))return;
 pendingCookieClear={profile:state.profile,type:'password',origin};
 paintDialog();layout();
}
function paintDialog(){
 const english=en(),box=$('dialog'),input=$('dialog-input'),cancel=$('dialog-cancel'),ok=$('dialog-accept');
 // A page or permission prompt takes precedence. A profile change invalidates an unanswered clear request.
 if(pendingCookieClear&&(state.profile!==pendingCookieClear.profile||state.permission||state.dialog||state.visible===false||
    pendingCookieClear.type==='password'&&!state.passwords?.origins?.includes(pendingCookieClear.origin)))pendingCookieClear=null;
 const item=state.permission?{...state.permission,type:'permission'}:state.dialog||pendingCookieClear;
 if(!item){
  if(box.open){box.close();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});else if(panels.active)$('panel-close').focus();}
  activeDialog=null;
  return;
 }
 const key=JSON.stringify([activeTab,item]);
 if(activeDialog===key)return;
 const cookies=item.type==='cookies',password=item.type==='password',permission=item.type==='permission',prompt=item.type==='prompt',alert=item.type==='alert';
 $('dialog-title').textContent=password?(english?'Delete the saved password?':'删除已保存的密码？'):cookies?(english?'Clear cookies and cache?':'清理此身份的 Cookie 和缓存？'):permission?(english?'Website permission':'网站权限'):(english?'Website message':'网站提示');
 $('dialog-message').textContent=password?item.origin:cookies?(english?'Sites signed in with this profile may ask you to sign in again.':'此身份已登录的网站可能需要重新登录。'):item.message||'';
 input.hidden=!prompt;input.value=item.defaultPrompt||'';input.setAttribute('aria-label',english?'Your response':'输入内容');
 cancel.hidden=alert;cancel.textContent=permission?(english?'Deny':'拒绝'):(english?'Cancel':'取消');
 ok.textContent=password?(english?'Delete password':'删除密码'):cookies?(english?'Clear cookies':'清理 Cookie'):permission?(english?'Allow this session':'本次允许'):(english?'OK':'确定');
 if(!box.open){previousFocus=document.activeElement;box.showModal();}
 activeDialog=key;
 (prompt?input:alert?ok:cancel).focus({preventScroll:true});
}
function respond(accept){
 if(!activeDialog)return;
 if(pendingCookieClear){
  const {profile,type,origin}=pendingCookieClear;
  pendingCookieClear=null;
  paintDialog();layout();
  if(accept&&state.profile===profile){
   if(type==='password')command({action:'password_clear',profile,origin});
   else command({action:'clear_browsing_data',profile});
  }
 }else command(state.permission?{action:'permission_response',request_id:state.permission.id,accept}:{action:'handle_dialog',tab_id:activeTab,accept,prompt_text:$('dialog-input').value});
}
$('dialog').oncancel=event=>{event.preventDefault();respond(false);};
$('dialog-cancel').onclick=()=>respond(false);$('dialog-accept').onclick=()=>respond(true);
function buttonHint(id,label,shortcut='',keys=shortcut.replace('Ctrl+','Control+')){
 const button=$(id),title=shortcut?label+' ('+shortcut+')':label;
 // The desktop tooltip consumes title and keeps its contents in data-tip.
 if((button.getAttribute('title')??button.dataset.tip)!==title)button.title=title;
 if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
 if(keys&&button.getAttribute('aria-keyshortcuts')!==keys)button.setAttribute('aria-keyshortcuts',keys);
}
function paint(s){
 globalThis.paintBrowserOverview?.(s,command);
 const preview=s.plugin?.development?.preview;
 for(const key of ['address','find']){
  const variable='--browser-'+key+'-width';
  if(Number.isInteger(preview?.[key]))document.documentElement.style.setProperty(variable,preview[key]+'px');
  else document.documentElement.style.removeProperty(variable);
 }
 document.body.classList.toggle('merged-titlebar',s.mergedTitlebar===true);
 if(!state.control||state.language!==s.language){
  const english=s.language==='en-US';
  navBar.setAttribute('aria-label',english?'Browser navigation':'浏览器导航');
  buttonHint('browser-menu',english?'Browser menu':'浏览器菜单');
  buttonHint('back',english?'Back':'返回','Alt+←','Alt+ArrowLeft');
  buttonHint('forward',english?'Forward':'前进','Alt+→','Alt+ArrowRight');
  buttonHint('bookmarks-button',english?'Bookmarks':'收藏夹');
  buttonHint('new-tab',english?'New tab':'新建标签页','Ctrl+T');
  const addressHint=english?'Search or enter a URL':'搜索或输入网址';
  buttonHint('address-toggle',addressHint,'Ctrl+L');
  buttonHint('address-go',english?'Go':'前往');
  buttonHint('panel-back',english?'Back':'返回');
  $('address').placeholder=addressHint;
  $('address').setAttribute('aria-label',addressHint);
  $('find-query').setAttribute('aria-label',english?'Find in page':'在页面中查找');
  $('find-query').placeholder=english?'Find in page':'在此页面查找';
  $('dialog-input').setAttribute('aria-label',english?'Enter text':'输入内容');
  buttonHint('panel-close',english?'Close panel':'关闭面板','Esc','Escape');
  buttonHint('find-previous',english?'Previous match':'上一个结果','Shift+F3');
  buttonHint('find-next',english?'Next match':'下一个结果','F3');
  buttonHint('find-close',english?'Close search':'关闭查找','Esc','Escape');
 }
 if(!state.control)layoutSignature='';
 if(state.backdropIdentity!==s.backdropIdentity){
  if(s.backdropIdentity)clearBackdrop();
  else requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!state.backdropIdentity)clearBackdrop();}));
 }
 state=s;document.documentElement.style.setProperty('--module-eyra-size',(s.presenceSize||64)+'px');const selectedTab=s.tabs?.find(t=>t.active)?.tab_id,changedTab=selectedTab!==activeTab;if(changedTab){closeFind(false);if(panels?.active==='bookmarks')panels.close({restore:false});addressDirty=false;activeTab=selectedTab;if(addressVisible()&&addressTarget!==activeTab)addressOpen(false);}const eng=en(),human=s.control==='human';document.body.dataset.control=s.control;document.body.classList.toggle('detached',s.detached===true);panels.update(s);document.body.dataset.uiHidden=String(s.visible===false);document.body.classList.toggle('reduce-motion',s.appearance?.reduced===true);if(s.appearance)for(const [key,value] of Object.entries(s.appearance.variables||{}))document.documentElement.style.setProperty(key,value);document.body.classList.toggle('loading',s.loading===true);document.documentElement.lang=s.language||'zh-CN';
 $('back').disabled=!s.canGoBack;$('forward').disabled=!s.canGoForward;$('bookmark').disabled=!/^https?:\/\//i.test(s.url||'');
 if($('reload').dataset.loading!==String(s.loading)){$('reload').dataset.loading=String(s.loading);$('reload').innerHTML=s.loading?'<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>':'<svg viewBox="0 0 24 24"><path d="M20 7v5h-5m5 0a8 8 0 1 0-2.3 5.7"/></svg>';}
 const activity=$('navi-step');
 if(activity){
  activity.hidden=!s.activity;
  if(s.activity){
   const {label,owner}=s.activity;
   activity.dataset.owner=owner;
   if(activity.textContent!==label)activity.textContent=label;
   activity.title=owner==='human'?(eng?'Message Navi when done':'完成后，发消息告诉 Navi 继续'):'Navi · '+label;
  }
 }
 if(s.loading)buttonHint('reload',eng?'Stop loading':'停止加载','Esc','Escape');
 else buttonHint('reload',eng?'Reload':'刷新','Ctrl+R','Control+R F5');
 const result=findVisible()&&s.find?.query===$('find-query').value&&Number.isFinite(s.find?.active);
 $('find-count').classList.toggle('no-match',!!result&&!s.find.matches);
 $('find-count').textContent=result?`${s.find.active} / ${s.find.matches}`:'';
 const isSaved=(s.bookmarks||[]).some(b=>b.url===s.url);$('bookmark').setAttribute('aria-pressed',String(isSaved));
 buttonHint('bookmark',isSaved?(eng?'Remove bookmark':'取消收藏'):(eng?'Bookmark':'收藏此页'),'Ctrl+D');
 if(changedTab||!addressDirty&&document.activeElement!==$('address'))$('address').value=s.url==='about:blank'?'':s.url||'';
 const nextTabs=JSON.stringify([s.language,s.tabs]);if(nextTabs!==tabSignature){
  const container=$('tabs'),focused=document.activeElement?.dataset?.identity,existing=new Map([...container.children].map(row=>[row.dataset.tab,row]));container.setAttribute('aria-label',eng?'Tabs':'标签页');
  const rows=s.tabs||[];
  const menuLabel=eng?'All tabs':'全部标签页';
  $('tab-stack-count').textContent=String(rows.length);$('tab-stack').setAttribute('aria-label',menuLabel);$('tab-stack').title=menuLabel;
  for(const t of rows){
   let row=existing.get(t.tab_id);if(!row){row=document.createElement('div');row.className='tab';row.dataset.tab=t.tab_id;const select=document.createElement('button'),close=document.createElement('button');select.setAttribute('role','tab');select.dataset.identity=t.tab_id;select.onclick=()=>{if(t.tab_id!==activeTab)command({action:'activate',tab_id:t.tab_id});};select.ondblclick=e=>{e.preventDefault();editTab(t.tab_id);};close.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';close.dataset.identity=t.tab_id+'-close';close.onclick=()=>command({action:'close',tab_id:t.tab_id});row.onauxclick=e=>{if(e.button===1){e.preventDefault();command({action:'close',tab_id:t.tab_id});}};row.append(select,close);container.append(row);}
   existing.delete(t.tab_id);const [select,close]=row.children,label=t.url==='about:blank'?(eng?'Loading page':'正在加载'):t.title||t.url||(eng?'Loading page':'正在加载');
   row.classList.toggle('selected',t.active);row.classList.toggle('loading',t.loading===true);let glyph=select.querySelector('.tab-icon'),caption=select.querySelector('.tab-label');if(!glyph){glyph=document.createElement('span');glyph.className='tab-icon';glyph.setAttribute('aria-hidden','true');caption=document.createElement('span');caption.className='tab-label';select.replaceChildren(glyph,caption);}paintTabIcon(glyph,t);caption.textContent=label;
   const info=[t.dialog&&(eng?'Waiting for dialog':'等待处理网页提示'),t.error].filter(Boolean).join('\n');
   if(!select.dataset.tipLayout)select.dataset.tipLayout='title';
   const hint=navigation.tabHint(label,t.url,info);
   if(select.dataset.tip!==hint)select.dataset.tip=hint;
   if(info)select.setAttribute('aria-description',info);else select.removeAttribute('aria-description');
   select.setAttribute('aria-selected',String(t.active));select.tabIndex=t.active?0:-1;close.tabIndex=t.active?0:-1;close.setAttribute('aria-label',(eng?'Close tab: ':'关闭标签：')+label);
  }
  for(const row of existing.values())row.remove();fitTabs(true);
  if(focused&&![...container.querySelectorAll('[data-identity]')].some(el=>el.dataset.identity===focused))container.querySelector('.selected button')?.focus();tabSignature=nextTabs;
 }
 if(s.visible===false||s.permission||s.dialog){closeFind(false);if(s.visible===false){panels.close({restore:false});for(const entry of [...activeTransitions])entry.settle();}if(addressVisible()||pendingAddress)addressOpen(false);}
 else if(pendingAddress&&pendingAddress===activeTab){pendingAddress='';addressOpen(true);}
 else if(pendingAddress&&!s.tabs?.some(t=>t.tab_id===pendingAddress))pendingAddress='';
 const nextDownloads=JSON.stringify([s.language,s.downloads]);if(nextDownloads!==downloadSignature){const footer=$('downloads');footer.replaceChildren();const labels=eng?{completed:'Completed',progressing:'Downloading',cancelled:'Cancelled',interrupted:'Interrupted'}:{completed:'已完成',progressing:'下载中',cancelled:'已取消',interrupted:'已中断'};for(const d of (s.downloads||[]).filter(d=>!hiddenDownloads.has(d.download_id)).slice(-3)){const row=document.createElement('span');row.className='download';const name=document.createElement('span');name.className='filename';name.textContent=d.name;name.title=d.name;const status=document.createElement('span');status.textContent=(labels[d.state]||d.state)+' · '+Math.ceil(d.received_bytes/1024)+' KB';row.append(name,status);if(d.state==='completed'){const reveal=document.createElement('button');reveal.textContent=eng?'Show file':'查看文件';reveal.onclick=()=>command({action:'download_reveal',download_id:d.download_id});row.append(reveal);}else if(['progressing','interrupted'].includes(d.state)){const cancel=document.createElement('button');cancel.textContent=eng?'Cancel':'取消';cancel.onclick=()=>command({action:'download_cancel',download_id:d.download_id});row.append(cancel);}if(d.state!=='progressing'){const close=document.createElement('button');close.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';close.setAttribute('aria-label',eng?'Hide finished download':'收起已结束下载');close.onclick=()=>{hiddenDownloads.add(d.download_id);row.remove();footer.hidden=!footer.children.length;layout();};row.append(close);}footer.append(row);}footer.hidden=!footer.children.length;downloadSignature=nextDownloads;}

 $('page-placeholder').hidden=!s.loadError;
 $('notice').hidden=!s.error;$('notice').textContent=s.error||'';
 presentBar();paintDialog();layout();
}
panels=globalThis.createBrowserPanels({command,openFind,layout,present,beforeOpen:()=>{if(addressVisible())addressOpen(false);closeFind(false);},paintTabIcon,confirmCookieClear,confirmPasswordClear});
bridge.onAccess?.(value=>panels.receiveAccess(value));
$('retry-page').onclick=()=>command({action:'reload'});
bridge.onBackdrop?.(async value=>{
 const current=()=>value?.identity&&value.identity===state.backdropIdentity&&(panels.active||activeDialog||addressVisible()||findVisible());
 if(!current())return;
 const img=$('panel-backdrop');img.src=value.data;img.dataset.identity=value.identity;
 try{await img.decode();}catch{return;}
 if(!current()||img.dataset.identity!==value.identity)return;
 img.hidden=false;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(current()&&img.dataset.identity===value.identity)bridge.backdropPainted(value.identity);
 }));
});
bridge.onState(paint);

const referenceNotice=document.createElement('div');referenceNotice.className='reference-notice';referenceNotice.hidden=true;referenceNotice.setAttribute('role','status');document.body.append(referenceNotice);let referenceTimer;
bridge.onReferenceNotice?.(text=>{clearTimeout(referenceTimer);referenceNotice.textContent=text;referenceNotice.hidden=false;referenceTimer=setTimeout(()=>referenceNotice.hidden=true,4200);});
