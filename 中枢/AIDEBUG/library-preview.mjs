import {createSpatialDomain,yieldOffset} from '../UI/spatial-domain.mjs';
import {floatingWindow} from '../UI/os-window-shell.mjs';
import {createAgentSidebar} from '../UI/agent-sidebar.mjs';
import {createAgentConversation} from '../UI/agent-conversation.mjs';
import {createSessionReturn} from '../UI/session-return.mjs';
import {bindCanvasPan,containViewport,createCanvasCamera,createCanvasToolbar,wheelPixels} from '../UI/infinite-canvas.mjs';
import {bindPageNumbers} from '../UI/pagination.mjs';
import {cropImage} from '../UI/image-crop.mjs';
import {createEmptyChatIdentity,createRoleRing,paintRoleRing,roleIdentity} from '../UI/role-identity.mjs';
import {bindDialog,bindMenuKeys,positionMenu,setControlIcon,setupChoicePopover,tabKeyboard} from '../../核心/OS/Client/Desktop/ui/interaction.mjs';
import {bindTidyRange} from '../../核心/OS/Client/Desktop/ui/tidy-range.mjs';
import {colorField} from '../../核心/OS/Client/Desktop/ui/glass-color.mjs';
import {setupGlassSelects} from '../../核心/OS/Client/Desktop/ui/glass-select.mjs';
import {setTooltipRows} from '../../核心/OS/Client/Desktop/ui/tooltip.mjs';
import {createThoughtView} from '../../核心/OS/Client/Desktop/ui/thought-view.mjs';
import {createNoticeInteraction,setupNoticePreview} from '../../核心/OS/Client/Desktop/ui/system-notices.mjs';
import {setFeedback} from '../../核心/OS/Client/Desktop/ui/feedback.mjs';
import {animateUI,cancelMotion,motionAllowed} from '../../核心/OS/Client/Desktop/ui/motion.mjs';
import {hoverGlide} from '../../核心/OS/Client/Desktop/ui/glide.mjs';
import {retainNode,retireNode,setupScrollEdges} from '../../核心/OS/Client/Desktop/ui/scroll-edges.mjs';
import {IMMUNE_SEVERITY} from '../../核心/OS/Client/Desktop/ui/runtime-immune.mjs';

export function element(doc,tag,cls,text){
 const node=doc.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
}
export function button(doc,label,action,cls='ui-outline'){
 const control=element(doc,'button',cls,label);
 control.type='button';control.onclick=action;
 return control;
}
export function choices(doc,options,onChange,{selected=options[0][0],tabs=false}={}){
 const group=element(doc,'div',tabs?'ui-tabs hv-actions':'hv-actions');
 for(const [key,label] of options){
  const b=button(doc,label,()=>{paint(key);onChange(key);},tabs?'':'ui-outline');
  if(tabs)b.setAttribute('role','tab');
  b.dataset.value=key;group.append(b);
 }
 function paint(key){
  for(const b of group.children){
   const on=b.dataset.value===key;
   b.setAttribute(tabs?'aria-selected':'aria-pressed',String(on));
   if(tabs)b.tabIndex=on?0:-1;
  }
 }
 if(tabs)tabKeyboard(group);
 paint(selected);return group;
}
export function severityScale(doc,onChange){
 const row=element(doc,'div','hv-severity');
 for(const item of IMMUNE_SEVERITY){
  const choice=button(doc,String(item.level),()=>{
   for(const b of row.children)b.setAttribute('aria-pressed',String(b===choice));
   onChange(item);
  });
  choice.style.setProperty('--severity',item.color);
  choice.setAttribute('aria-label',item.label);
  choice.setAttribute('aria-pressed','false');
  row.append(choice);
 }
 return row;
}

function stableScroll(doc,demo,cleanup){
 const list=element(doc,'ul','soft-scroll hv-scroll');
 list.tabIndex=0;list.setAttribute('aria-label','最近记录');
 for(const item of ['最近记录','画布构图','工位关系','原件下载','滚动边缘','布局回放'])
  list.append(element(doc,'li','',item));
 demo.append(list);cleanup(setupScrollEdges(demo));
 return list;
}

function dialogSample({doc,demo,status,cleanup,glance},withInput){
 const modal=element(doc,'dialog','ui-native-dialog hv-dialog');
 const heading=element(doc,'h2','',withInput?'修改名称':'工作区');
 modal.setAttribute('aria-label',heading.textContent);
 const actions=element(doc,'div','ui-dialog-actions');
 const field=element(doc,'input','ui-dialog-input');
 field.setAttribute('aria-label','名称');field.value='画布研发';
 const done=button(doc,withInput?'应用':'完成',()=>{
  status.textContent=withInput?field.value:'已完成';life.close();
 });
 actions.append(button(doc,'取消',()=>life.close()),done);
 modal.append(heading,...(withInput?[field]:[]),actions);
 // Keep the same contents in the inspection panel without entering the top layer.
 if(glance){modal.inert=true;demo.append(modal);return;}
 const open=button(doc,withInput?'修改名称':'打开',()=>life.show());
 const life=bindDialog(modal,{opener:open});
 demo.append(open,modal);cleanup(()=>{life.close();life.destroy();});
}

function menuSample({doc,demo,status,cleanup,glance},select){
 const anchor=button(doc,'排列',()=>{});
 const list=element(doc,'div','ui-menu hv-menu');
 list.id='hv-menu-'+doc.defaultView.crypto.randomUUID();
 list.setAttribute('popover','auto');list.setAttribute('role',select?'listbox':'menu');
 anchor.setAttribute('popovertarget',list.id);anchor.setAttribute('aria-haspopup',select?'listbox':'menu');
 for(const caption of ['默认顺序','最近更新','名称']){
  const item=button(doc,caption,()=>{
   status.textContent=caption;
   if(select)for(const child of list.children)child.setAttribute('aria-selected',String(child===item));
   list.hidePopover();anchor.focus({preventScroll:true});
  },'');
  item.setAttribute('role',select?'option':'menuitem');
  if(select)item.setAttribute('aria-selected',String(caption==='默认顺序'));
  list.append(item);
 }
 if(glance){list.removeAttribute('popover');demo.append(list);return;}
 const place=event=>{
  if(event.newState!=='open')return;
  positionMenu(list,anchor,{gap:6,edge:12});
  if(!select)list.firstElementChild.focus({preventScroll:true});
 };
 list.addEventListener('toggle',place);
 demo.append(anchor,list);
 if(select){
  const stop=setupChoicePopover(anchor,list);
  cleanup(()=>{stop();list.removeEventListener('toggle',place);});
 }else{
  const onAnchorKey=event=>{if(event.key==='ArrowDown'){event.preventDefault();if(!list.matches(':popover-open'))anchor.click();list.firstElementChild?.focus({preventScroll:true});}};
  anchor.addEventListener('keydown',onAnchorKey);
  const stopKeys=bindMenuKeys(list,{items:()=>list.children,
   onEscape:()=>{list.hidePopover();anchor.focus({preventScroll:true});}});
  cleanup(()=>{if(list.matches?.(':popover-open'))list.hidePopover();stopKeys();anchor.removeEventListener('keydown',onAnchorKey);list.removeEventListener('toggle',place);});
 }
}

function motionSample({doc,demo,cleanup,glance},quick){
 const track=element(doc,'div','hv-track'),mark=element(doc,'i','');
 track.append(mark);
 if(glance){demo.append(track);return;}
 const move=button(doc,quick?'预览':'播放',()=>{
  const end=Math.max(0,track.clientWidth-16);
  animateUI(mark,[{transform:'translateX(0)'},{transform:`translateX(${end}px)`},{transform:'translateX(0)'}],{kind:quick?'fast':'move'});
 });
 demo.append(track,move);cleanup(()=>cancelMotion(mark));
}

function canvasSample({doc,demo,status,cleanup}){
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
 svg.setAttribute('class','canvas-surface hv-canvas');svg.setAttribute('viewBox','0 0 320 148');
 svg.setAttribute('role','img');svg.setAttribute('aria-label','主板示例，左键拖动平移，滚轮围绕指针缩放');
 const world=doc.createElementNS(ns,'g');
 world.innerHTML='<path d="M72 56H108L130 78H148M172 78H194L216 56H248M72 98H114L130 82H148M172 82H194L210 98H248"/>'+
  '<rect x="138" y="56" width="44" height="44" rx="9"/>'+
  [43,248].flatMap(x=>[44,86].map(y=>'<rect x="'+x+'" y="'+y+'" width="29" height="24" rx="5"/>')).join('')+
  '<path d="M150 70h20m-20 8h20m-20 8h20"/>';
 svg.append(world);demo.append(svg);
 const actions=element(doc,'div','canvas-toolbar');
 actions.setAttribute('role','group');actions.setAttribute('aria-label','画布工具');
 const range={min:.55,max:2.7};
 const toolbar=createCanvasToolbar(actions,{...range,setControlIcon,
  zoom:factor=>camera.zoom(factor,{x:160,y:74},150),fit:()=>camera.go({x:0,y:0,scale:1},210)});
 const camera=createCanvasCamera({...range,clock:doc.defaultView,reduced:()=>!motionAllowed(svg),
  paint:({x,y,scale})=>{world.setAttribute('transform',`translate(${x} ${y}) scale(${scale})`);toolbar.update(scale);}});
 const point=({x,y})=>{const fit=containViewport(svg.getBoundingClientRect(),320,148);
  return {x:(x-fit.x)/fit.scale,y:(y-fit.y)/fit.scale};};
 const pan=bindCanvasPan(svg,camera,{point,onMove:()=>{svg.dataset.dragging='true';},onEnd:()=>{delete svg.dataset.dragging;}});
 const onWheel=e=>{e.preventDefault();e.stopPropagation();camera.zoom(Math.exp(-wheelPixels(e,148)*.0016),point({x:e.clientX,y:e.clientY}),110);};
 svg.addEventListener('wheel',onWheel,{passive:false});
 status.textContent='拖动画布或滚轮缩放';
 demo.append(actions);camera.repaint();cleanup(()=>{svg.removeEventListener('wheel',onWheel);toolbar.destroy();pan.destroy();camera.cancel();});
}

// AI-CHAIN: hub.library-preview -> lib.domain | Temporary A1/B1 projection and interruptible release | center | center.library
// AI-CHAIN: hub.library-preview -> lib.os-window | Bounded preview of the real window controls | center | center.library
function domainSample({doc,demo,status,cleanup}){
 const scene=element(doc,'div','hv-domain'),other=element(doc,'span','hv-place','B1');
 const anchor=button(doc,'A1',()=>domain.set(!domain.open),'hv-place');
 anchor.setAttribute('aria-label','展开或收起 A1');
 const focus=element(doc,'div','hv-focus');
 const view=element(doc,'div','hv-domain-sheet');
 view.innerHTML='<svg viewBox="0 0 144 80" aria-hidden="true"><circle cx="94" cy="25" r="12"/><path d="M0 68Q37 13 78 56T144 33V80H0Z"/><path d="M0 43Q28 78 86 54T144 66V80H0Z"/></svg>';
 const fit=()=>{
  const width=scene.clientWidth;
  if(!width)return;
  // Both cards use local input coordinates. The neighbour moves only in the projection.
  const size=Math.min(50,width*.16),x=Math.round(width*.57),edge=Math.round(width*.75);
  const nudge=yieldOffset({x,y:76-size/2,width:size,height:size},{x:width*.15,y:22,width:edge-width*.15,height:108},10);
  scene.style.setProperty('--place-size',size+'px');
  other.style.left=x+'px';other.style.setProperty('--yield-x',nudge.x+'px');other.style.setProperty('--yield-y',nudge.y+'px');
 };
 const domain=createSpatialDomain({nodes:()=>[view],reduced:()=>!motionAllowed(doc),
  mount(){focus.append(view);fit();},release(){view.remove();},
  state(phase){
   scene.dataset.phase=phase;anchor.setAttribute('aria-expanded',String(domain.open));
   if(phase==='expanded'||phase==='collapsed')status.textContent=domain.open?'A1 展开，B1 临时让位':'选择 A1 查看展开与归位';
  }});
 anchor.setAttribute('aria-expanded','false');
 scene.append(focus,anchor,other);demo.append(scene);scene.dataset.phase='collapsed';
 status.textContent='选择 A1 查看展开与归位';
 let fitFrame=0;
 const win=doc.defaultView;
 const scheduleFit=()=>{
  if(typeof win?.requestAnimationFrame!=='function'){fit();return;}
  if(!fitFrame)fitFrame=win.requestAnimationFrame(()=>{fitFrame=0;fit();});
 };
 const observer=new win.ResizeObserver(scheduleFit);observer.observe(scene);
 cleanup(()=>{if(fitFrame){win.cancelAnimationFrame?.(fitFrame);fitFrame=0;}observer.disconnect();domain.destroy();for(const a of other.getAnimations())a.cancel();});
}

function windowSample({doc,demo,status,cleanup}){
 const plane=element(doc,'div','os-window-plane hv-window-plane');
 const resume=button(doc,'打开窗口',open);
 plane.append(resume);demo.append(plane);resume.hidden=true;
 let host=null,closed=false,started=false;
 const area=()=>({width:plane.clientWidth,height:plane.clientHeight});
 function update(){
  if(!host||host.layer.hidden)return;
  const {frame}=host;
  status.textContent=(frame.dataset.maximized==='true'?'已最大化':'拖动标题栏或边缘')+'　'+frame.offsetWidth+' × '+frame.offsetHeight;
 }
 const win=doc.defaultView;
 let sizeFrame=0;
 const scheduleUpdate=()=>{
  if(typeof win?.requestAnimationFrame!=='function'){update();return;}
  if(!sizeFrame)sizeFrame=win.requestAnimationFrame(()=>{sizeFrame=0;update();});
 };
 const size=new win.ResizeObserver(scheduleUpdate);
 function release(){
  if(sizeFrame){win.cancelAnimationFrame?.(sizeFrame);sizeFrame=0;}
  size.disconnect();
  if(host){cancelMotion(host.frame);host.destroy();host=null;}
 }
 function park(remove){
  if(remove)release();
  else{host.suspend();host.layer.hidden=true;}
  plane.dataset.state=remove?'closed':'minimized';
  resume.textContent=remove?'重新打开':'还原窗口';resume.hidden=false;
  status.textContent=remove?'已关闭':'已最小化';
  resume.focus({preventScroll:true});
 }
 function open(){
  if(closed)return;
  resume.hidden=true;plane.dataset.state='open';
  if(host){
   host.layer.hidden=false;host.place();host.resume();update();return;
  }
  const content=element(doc,'div','hv-window-body'),icon=element(doc,'span','hv-window-icon');
  icon.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="3"/><path d="M3 8h14"/></svg>';
  content.innerHTML='<svg viewBox="0 0 240 74" aria-hidden="true"><path d="M14 37h212M120 8v58"/><rect x="83" y="13" width="74" height="48" rx="8"/><circle cx="120" cy="37" r="8"/></svg>';
  const rect=area(),width=Math.min(390,Math.round(rect.width*.8));
  const free={left:Math.round((rect.width-width)/2),top:22,width,height:Math.max(106,rect.height-44)};
  host=floatingWindow({parent:plane,area,content,icon,label:'内窗',minimum:{width:192,height:110},
   previous:{version:1,free,maximized:false},activate:()=>{},minimize:()=>park(false),close:()=>park(true),
   animate:(node,frames)=>animateUI(node,frames,{key:'window-fit'}),stopMotion:node=>cancelMotion(node,'window-fit')});
  host.frame.dataset.active='';size.observe(host.frame);update();
  if(started){
   host.frame.focus({preventScroll:true});
   animateUI(host.frame,[{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{key:'window-show'});
  }
  started=true;
 }
 let planeFrame=0;
 const syncPlane=()=>{
  planeFrame=0;
  if(!plane.clientWidth||closed)return;
  if(!started)open();else if(host&&!host.layer.hidden){host.place();update();}
 };
 const observer=new win.ResizeObserver(()=>{
  if(closed)return;
  if(typeof win?.requestAnimationFrame!=='function'){syncPlane();return;}
  if(!planeFrame)planeFrame=win.requestAnimationFrame(syncPlane);
 });
 observer.observe(plane);
 cleanup(()=>{closed=true;if(planeFrame){win.cancelAnimationFrame?.(planeFrame);planeFrame=0;}observer.disconnect();release();});
}

const samples={
 'box.spatial-domain':domainSample,
 'box.os-window':windowSample,
 'token.glass':({doc,demo})=>demo.append(element(doc,'div','hv-material','共用玻璃')),
 'token.motion':args=>motionSample(args,false),
 'token.severity':({doc,demo,status})=>demo.append(severityScale(doc,item=>{status.textContent=item.label;})),
 'ctrl.capsule-button':({doc,demo,status})=>{
  demo.append(button(doc,'选择',()=>{status.textContent='已选择';}));
  const disabled=button(doc,'不可用',null);disabled.disabled=true;demo.append(disabled);
 },
 'ctrl.round-icon':({doc,demo,status})=>demo.append(setControlIcon(button(doc,'',()=>{status.textContent='已复位';}),'restore','复位')),
 'ctrl.tabs':({doc,demo,status})=>demo.append(choices(doc,[['overview','总览'],['detail','详情'],['history','历史']],
  key=>{status.textContent={overview:'总览',detail:'详情',history:'历史'}[key];},{tabs:true})),
 'ctrl.glass-select':({doc,demo,status,cleanup})=>{
  demo.classList.add('ui-select-fields');
  const select=element(doc,'select');select.setAttribute('aria-label','呈现方式');
  for(const value of ['自动','紧凑','宽松'])select.append(element(doc,'option','',value));
  select.onchange=()=>{status.textContent=select.value;};demo.append(select);
  const stop=setupGlassSelects(demo);
  if(typeof stop==='function')cleanup(stop);
 },
 'ctrl.switch':({doc,demo,status,glance})=>{
  const toggle=button(doc,'',()=>{const on=toggle.getAttribute('aria-checked')==='false';
   toggle.setAttribute('aria-checked',String(on));status.textContent=on?'开启':'关闭';},'key-switch');
  toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked','false');toggle.setAttribute('aria-label','预览开关');
  toggle.append(element(doc,'span','key-switch-knob'));
  if(glance){
   const pair=element(doc,'div','hv-states'),on=toggle.cloneNode(true);
   on.setAttribute('aria-checked','true');
   pair.append(toggle,on);demo.append(pair);return;
  }
  demo.append(toggle);
 },
 'ctrl.range':({doc,demo,cleanup})=>{
  const row=element(doc,'div','ui-range-fields hv-range-row'),range=element(doc,'input'),out=element(doc,'output');
  Object.assign(range,{type:'range',min:'0',max:'100',value:'60'});
  row.append(range,out);demo.append(row);
  cleanup(bindTidyRange(range,{label:'间距',output:out,value:60,unit:'px',integer:true}).close);
 },
 'ctrl.color-picker':({doc,demo,status})=>demo.append(colorField(doc,{value:'#a9c0ec',label:'选择颜色',onChange:value=>{status.textContent=value.toUpperCase();}})),
 'ctrl.pagination':({doc,demo,status})=>{
  const root=element(doc,'nav','ui-pages');root.setAttribute('aria-label','示例页码');
  const numbers=element(doc,'div','ui-page-numbers');
  const paginator=bindPageNumbers(numbers,page=>{paginator.paint({page,count:16});status.textContent='第 '+page+' 页';});
  root.append(numbers);demo.append(root);paginator.paint({page:4,count:16});
 },
 'box.dialog':args=>dialogSample(args,false),
 'box.menu':args=>menuSample(args,false),
 'box.native-tip':({doc,demo,glance})=>{
  const control=setControlIcon(button(doc,'',null),'restore','回到总览');
  setTooltipRows(control,[{label:'当前',value:'节点详情'},{label:'返回',value:'总览'}]);
  if(glance)demo.append(element(doc,'span','hv-tip-sample','回到总览'));
  demo.append(control);
 },
 'box.confirm':({doc,demo,status,glance})=>{
  if(glance){
   const dialog=element(doc,'dialog','ui-native-dialog hv-dialog'),actions=element(doc,'div','ui-dialog-actions');
   actions.append(button(doc,'取消'),button(doc,'移除'));
   dialog.append(element(doc,'h2','','移除记录？'),actions);demo.append(dialog);return;
  }
  demo.append(button(doc,'移除',async()=>{
  const {confirmDialog}=await import('../../核心/OS/Program/contacts/contacts.mjs');
  if(demo.isConnected)status.textContent=await confirmDialog({doc,title:'移除样本？',body:'项目档案不受影响。',action:'移除'})?'已确认':'已取消';
  }));
 },
 'id.role-ring':({doc,demo,glance})=>{
  const identity=roleIdentity({},'matrix'),ring=createRoleRing(identity,{doc});
  if(glance){demo.append(ring);return;}
  demo.append(ring,choices(doc,[['idle','静息'],['thinking','思考'],['tool','工作']],state=>paintRoleRing(ring,identity,state,doc)));
 },
 'id.empty-chat':({doc,demo,glance})=>{
  const identity=createEmptyChatIdentity(doc);
  const profiles=['matrix','project','execution'].map(key=>[key,roleIdentity({},key).name]);
  identity.update(roleIdentity({},'matrix'));
  if(glance){demo.append(identity.node);return;}
  demo.append(identity.node,choices(doc,profiles,key=>identity.update(roleIdentity({},key))));
 },
 'id.thought-view':({doc,demo,cleanup,glance})=>{
  const content=element(doc,'div','hv-thought'),view=createThoughtView({doc,reduced:()=>glance});
  view.attach(content);
  // The shared thought view only paints once its reader is mounted.
  const frame=doc.defaultView.requestAnimationFrame(()=>view.update('### 对齐入口\n检查共用画布的原生布局。'));
  cleanup(()=>{doc.defaultView.cancelAnimationFrame(frame);view.detach();});
  if(glance){demo.append(content);return;}
  demo.append(content,choices(doc,[['input','输入'],['result','结果']],key=>
   view.update(key==='input'?'### 对齐入口\n检查共用画布的原生布局。':'### 核对结果\n读取工位和档案的实际画面。')));
 },
 'id.image-crop':({doc,demo,glance})=>{
  const sample='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160"><rect width="240" height="160" fill="#25384b"/><path d="M0 143L54 74l52 42 63-73 71 81v36H0z" fill="#90c7bb"/><circle cx="72" cy="48" r="17" fill="#e1c88e"/></svg>');
  const frame=element(doc,'img','hv-crop-sample');frame.src=sample;frame.alt='';
  if(glance){demo.append(frame);return;}
  demo.append(frame,button(doc,'裁切',async()=>{
   const result=await cropImage(sample,{doc,round:true,frame:[240,240],current:()=>demo.isConnected});
   if(result&&demo.isConnected)frame.src=result;
  }));
 },
 'fb.immune-notices':({doc,demo,status,cleanup,glance})=>{
  if(glance){demo.append(element(doc,'aside','hv-notice-sample','渲染帧率短时下降，已减载'));return;}
  const notice=element(doc,'aside','ui-topbar-menu hv-notice'),text=element(doc,'span'),details=button(doc,'详情',null);
  notice.hidden=true;notice.setAttribute('popover','manual');notice.append(text,details);
  const show=button(doc,'查看运行提示',()=>preview.push(String(++serial),'渲染帧率短时下降，已减载'));
  let serial=0;
  const preview=setupNoticePreview({node:notice,text,details,bubble:show,
   region:()=>demo.getBoundingClientRect(),onDetails:()=>{status.textContent='帧率 · 已恢复';}});
  demo.append(show,notice);cleanup(()=>preview.dispose());
 },
 'fb.toast':({doc,demo,cleanup,glance})=>{
  const notice=element(doc,'p','hv-toast','已保存');
  if(glance){demo.append(notice);return;}
  notice.hidden=true;notice.role='status';
  const win=doc.defaultView||globalThis;
  let timer=0;
  const clear=()=>{if(timer){win.clearTimeout(timer);timer=0;}};
  const resume=()=>{clear();if(!notice.hidden)timer=win.setTimeout(()=>{timer=0;notice.hidden=true;},2200);};
  const interaction=createNoticeInteraction(notice,locked=>locked?clear():resume());
  demo.append(button(doc,'显示提示',()=>{notice.hidden=false;animateUI(notice,[{opacity:0},{opacity:1}]);interaction.refresh();if(!interaction.locked)resume();}),notice);
  cleanup(()=>{clear();cancelMotion(notice);interaction.dispose();});
 },
 'fb.inline-feedback':({doc,demo})=>{
  const field=element(doc,'div','hv-field-sample'),name=element(doc,'input','ui-input'),feedback=element(doc,'div');
  name.value='画布研发';name.readOnly=true;name.setAttribute('aria-invalid','true');
  setFeedback(feedback,'名称已被使用，请换一个。');
  field.append(name,feedback);demo.append(field);
 },
 'motion.hover-glide':({doc,demo,cleanup,status})=>{
  const menu=element(doc,'div','hv-glide-menu');
  for(const label of ['画布','档案','设置'])menu.append(button(doc,label,()=>{status.textContent=label;},''));
  demo.append(menu);cleanup(hoverGlide(menu,'button').close);
 },
 'ctrl.soft-scroll':({doc,demo,cleanup})=>stableScroll(doc,demo,cleanup),
 'ctrl.dialog-input':args=>dialogSample(args,true),
 'ctrl.control-icon':({doc,demo,status})=>{
  let open=false;
  const control=button(doc,'',()=>{open=!open;status.textContent=open?'已展开':'已收起';paint();});
  const paint=()=>setControlIcon(control,open?'minus':'plus',open?'收起':'展开');
  paint();demo.append(control);
 },
 'box.choice-popover':args=>menuSample(args,true),
 'fb.save-result':({doc,demo,status,glance})=>{
  if(glance){
   const saved=element(doc,'span','settings-save','已保存');
   saved.dataset.saved='true';demo.append(saved);return;
  }
  const mark=button(doc,'保存',()=>{status.textContent='已保存';update(true);},'ui-outline settings-save');
  function update(ok){mark.removeAttribute('data-saved');mark.getBoundingClientRect();mark.textContent=ok?'已保存':'未保存';mark.dataset.saved=String(ok);}
  demo.append(mark,button(doc,'失败状态',()=>{update(false);status.textContent='保存失败';}));
 },
 'motion.edge-trim':({doc,demo,cleanup,glance})=>{
  const list=stableScroll(doc,demo,cleanup),row=list.firstElementChild;
  if(glance)return;
  demo.append(button(doc,'移出记录',()=>retireNode(row)),button(doc,'恢复记录',()=>{retainNode(row);list.prepend(row);}));
  cleanup(()=>retainNode(row));
 },
 'fb.busy-control':({doc,demo,cleanup,glance})=>{
  const win=doc.defaultView||globalThis;
  let timer=0;
  const run=setControlIcon(button(doc,'',()=>{
   run.setAttribute('aria-busy','true');run.disabled=true;
   if(timer)win.clearTimeout(timer);
   timer=win.setTimeout(()=>{timer=0;run.removeAttribute('aria-busy');run.disabled=false;},900);
  }),'restore','刷新');
  if(glance){run.setAttribute('aria-busy','true');run.disabled=true;}
  demo.append(run);cleanup(()=>{if(timer){win.clearTimeout(timer);timer=0;}});
 },
 'box.agent-sidebar':({doc,demo,status,glance,cleanup})=>{
  const host=element(doc,'div','hv-sidebar-stage');
  const work=element(doc,'div','hv-sidebar-work','画布');
  const reopen=button(doc,'展开对话',()=>{panel.root.hidden=false;reopen.hidden=true;panel.input.focus({preventScroll:true});});
  reopen.hidden=true;host.append(work,reopen);demo.append(host);
  const toolsButton=element(doc,'button','','＋');
  toolsButton.type='button';toolsButton.setAttribute('aria-label','对话工具');
  const panel=createAgentSidebar(doc,{host,label:'侧栏对话样件',toolsButton,
   selectors:element(doc,'span','','@　对话　生图'),
   inputLabel:'侧栏草稿',transcript:element(doc,'div','',''),greeting:'从画布取一张图，聊聊创意。',
   onLayout:({work:width})=>{work.style.width=width+'px';},
   onCollapse(){panel.root.hidden=true;reopen.hidden=false;reopen.focus({preventScroll:true});}
  });
  cleanup(()=>panel.release());
  if(!glance)status.textContent='拖动窗口边缘即可查看自适应布局，收起后再展开会保留草稿。';
 },
 'box.agent-conversation':({doc,demo,status,glance})=>{
  const identity=element(doc,'strong','','Iris'),transcript=element(doc,'div','');
  const show=button(doc,'展开对话',()=>{panel.root.hidden=false;show.hidden=true;panel.input.focus({preventScroll:true});});
  const sample=button(doc,'显示消息',()=>{
   const visible=!!transcript.textContent;
   transcript.textContent=visible?'':panel.input.value||'这条消息只显示在样件里。';
   panel.welcome.hidden=!visible;
   sample.textContent=visible?'显示消息':'清空消息';
  });
  const panel=createAgentConversation(doc,{label:'子 Agent 对话样件',inputLabel:'样例输入',identity,transcript,
   actions:glance?[]:[sample],greeting:'想画点什么？',onCollapse(){
    panel.root.hidden=true;show.hidden=false;show.focus({preventScroll:true});
   }});
  panel.root.classList.add('hv-agent');show.hidden=true;
  if(glance){demo.append(panel.root);return;}
  demo.append(panel.root,show);status.textContent='收起后再展开，草稿仍在。样件仅在本地演示。';
 },
 'box.session-return':({doc,demo,status,cleanup,glance})=>{
  const draft=element(doc,'input','ui-input'),message=element(doc,'span','','会话已经展开');
  if(glance){draft.value='未提交的项目草稿';demo.append(draft);return;}
  // The toggle belongs to the sample toolbar, outside the retained input.
  const retained=createSessionReturn(doc,draft);
  cleanup(retained.dispose);
  draft.value='未提交的项目草稿';draft.setAttribute('aria-label','样例草稿');message.hidden=true;
  const toggle=button(doc,'查看会话',()=>{
   const open=!retained.active;
   const prior=open?null:retained.release();
   if(open)retained.hold('sample','sample','',draft,false);
   draft.hidden=open;message.hidden=!open;
   toggle.textContent=open?'收起会话':'查看会话';toggle.setAttribute('aria-expanded',String(open));
   if(prior)retained.focus(prior);
   status.textContent=open?'原输入框已暂停接收输入':'已返回草稿';
  });
  toggle.setAttribute('aria-expanded','false');
  demo.append(draft,message,toggle);status.textContent='选中草稿中的几字，打开会话再收起';
 },
 'box.infinite-canvas':canvasSample,
 'ctrl.composer':({doc,demo,status})=>{
  const wrap=element(doc,'div','hv-composer-sample');
  const form=element(doc,'div','gv-composer hv-demo-composer');
  const caret=element(doc,'span','sub-input-caret');caret.setAttribute('aria-hidden','true');
  const input=element(doc,'textarea','hv-demo-input');
  input.rows=1;input.placeholder='在这里输入…';input.setAttribute('aria-label','统一纯白底线输入框样件');
  const send=button(doc,'↑',()=>{
   const v=input.value.trim();if(!v)return;
   status.textContent='已输入：'+v.slice(0,24);input.value='';form.classList.remove('has-text');
  },'hv-demo-send');
  send.setAttribute('aria-label','发送');
  input.oninput=()=>{form.classList.toggle('has-text',!!input.value.trim());};
  form.append(caret,input,send);wrap.append(form);demo.append(wrap);
  status.textContent='纯白底线 · 空闲慢闪光标';
 },
 'ctrl.paste-chip':({doc,demo,status,glance})=>{
  const wrap=element(doc,'div','hv-paste-sample');
  const card=element(doc,'div','paste-block hv-paste-card');
  const details=element(doc,'details');
  const summary=element(doc,'summary');
  const icon=element(doc,'span','paste-icon');icon.setAttribute('aria-hidden','true');
  const chevron=element(doc,'span','paste-chevron');chevron.setAttribute('aria-hidden','true');
  summary.append(icon,element(doc,'span','paste-name','文本片段 1'),element(doc,'span','paste-meta','54 行 · 2.1 KB'),element(doc,'span','paste-first','export function setupPasteBlocks(input, { onChange })'),chevron);
  const body=element(doc,'div','paste-body');
  const pre=element(doc,'pre','hv-paste-pre','export function setupPasteBlocks(input, { onChange }) {\n  // 顶栏同源纯白磨砂玻璃，左缘严格与输入框齐平\n}');
  body.append(pre);details.append(summary,body);
  const remove=button(doc,'',()=>{card.hidden=true;status.textContent='已移除样本（点击重置恢复）';},'paste-remove');
  remove.setAttribute('aria-label','移除文本片段');
  card.append(details,remove);
  const tokenLine=element(doc,'div','hv-paste-token-line');
  const token=element(doc,'span','hv-paste-token-chip','⟦粘贴 1 · 54 行⟧');
  tokenLine.append(token,element(doc,'span','hv-paste-token-hint',' 行内记号：克制纯白半透胶囊'));
  if(glance){wrap.append(card,token);demo.append(wrap);return;}
  const reset=button(doc,'重置样本',()=>{card.hidden=false;details.open=false;status.textContent='已恢复';});
  wrap.append(card,tokenLine,reset);demo.append(wrap);
  details.ontoggle=()=>{status.textContent=details.open?'已展开编辑原文':'已收起胶囊';};
 },
 'id.chat-column':({doc,demo})=>{
  const box=element(doc,'div','hv-chat-sample shared-chat-messages');
  const identity=roleIdentity({},'matrix');
  const assistant=element(doc,'article','chat-entry eyra');
  const ring=createRoleRing(identity,{doc});paintRoleRing(ring,identity,'idle',doc);
  const main=element(doc,'div','chat-main');
  main.append(element(doc,'div','chat-name','Eyra'),element(doc,'div','chat-text','全 OS 聊天列与联系人会话共用同一套排版与外观字体。'));
  assistant.append(ring,main);
  const user=element(doc,'article','chat-entry user');
  const uav=element(doc,'div','chat-avatar','U');
  const umain=element(doc,'div','chat-main');
  umain.append(element(doc,'div','chat-name','用户'),element(doc,'div','chat-text','字号和排版保持一致，小窗只做等比缩小。'));
  user.append(uav,umain);
  box.append(user,assistant);demo.append(box);
 },
 'box.topbar-glass':({doc,demo,status,glance})=>{
  const stage=element(doc,'div','hv-topbar-sample');
  if(glance){
   stage.classList.add('hv-topbar-landscape');
   const bar=element(doc,'div','hv-topbar-strip');
   bar.append(element(doc,'i'),element(doc,'i'),element(doc,'i'));
   stage.append(bar);demo.append(stage);return;
  }
  const bar=element(doc,'div','hv-topbar-strip','顶栏同源玻璃 (--ui-topbar-surface)');
  const view=element(doc,'div','hv-topbar-view','下方页面透明透出同源壁纸，零色差断层');
  stage.append(bar,view);demo.append(stage);
  status.textContent='同一张壁纸，顶栏与画布色彩连贯';
 },
 'box.ask-user':({doc,demo,status})=>{
  const box=element(doc,'div','hv-ask-sample');
  box.append(element(doc,'p','hv-ask-q','是否将修改直接纳入 UI 基建库？'));
  const opts=element(doc,'div','hv-actions');
  for(const label of ['纳入并统一复用','仅局部验证']){
   const b=button(doc,label,()=>{
    for(const c of opts.children)c.setAttribute('aria-pressed',String(c===b));
    status.textContent='已选择：'+label;
   });
   b.setAttribute('aria-pressed',String(label==='纳入并统一复用'));
   opts.append(b);
  }
  box.append(opts);demo.append(box);
 },
 'ctrl.pty-pill':({doc,demo,status})=>{
  let open=false;
  const pill=button(doc,'终端运行中',()=>{
   open=!open;pill.setAttribute('aria-expanded',String(open));
   status.textContent=open?'终端已原地展开':'终端已最小化为底部胶囊';
  },'ui-outline hv-pty-sample');
  pill.setAttribute('aria-expanded','false');
  demo.append(pill);status.textContent='取代旧版右侧分屏工位栏';
 },
 'ui.chat-stream':({doc,demo,status})=>{
  const row=element(doc,'div','hv-stream-sample');
  const dot=element(doc,'span','hv-stream-ring');dot.setAttribute('aria-hidden','true');
  const txt=element(doc,'span','','读取 map.css');
  row.append(dot,txt);demo.append(row);
  status.textContent='沿用正文字体，默认最多显示四行';
 },
};

export const SAMPLE_IDS=Object.freeze(Object.keys(samples));

// AI-SPEC: library.preview-only | 样件复用已有元件，只操作临时样本；离开节点撤下它的定时器、监听与动画 | 知识库/素材库/UI基建索引.md
export function mountLibraryPreview(doc,id,{glance=false}={}){
 const view=element(doc,'div','hv-stage hv-ui-live');
 if(glance)view.inert=true;
 view.dataset.component=id;
 const demo=element(doc,'div','hv-demo-box ui-control-sample'),status=element(doc,'output','hv-demo-state'),cleanups=[];
 status.setAttribute('aria-live','polite');view.append(demo,status);
 const build=samples[id];
 if(build)build({doc,demo,status,glance,cleanup:fn=>cleanups.push(fn)});
 else status.textContent='暂无预览';
 return {view,cleanup:()=>{for(const fn of cleanups.reverse()){try{fn();}catch{}}}};
}
