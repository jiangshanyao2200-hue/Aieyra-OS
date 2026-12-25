// A program's content owns this disclosure across docking and window moves.
const labels={center:'中枢',link:'Link',contacts:'联系人',browser:'浏览器',servers:'服务器',coding:'Coding',code:'Code',workspace:'Workspace',settings:'设置'};
// Lucide layout-dashboard, contact-round, network and server glyphs.
const sectionIcons={
 center:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
 contacts:'<path d="M16 2v2M8 2v2M17.9 22a6 6 0 0 0-12 0"/><circle cx="12" cy="12" r="4"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
 link:'<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8"/>',
 servers:'<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>'
};

export function mountProgramStatus(node){
 const doc=node.ownerDocument,win=doc.defaultView,reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
 let lines=[],index=0,timer=0,paused=false,closed=false,appearanceReduced=false,animation=null;
 const staticDisplay=()=>appearanceReduced||reduced.matches||doc.body.classList.contains('reduce-motion');
 function paint(){
  const text=lines[index]||'';
  if(node.textContent!==text)node.textContent=text;
  node.hidden=!text;
 }
 function schedule(){
  if(closed||paused||doc.hidden||staticDisplay()||lines.length<2)return;
  timer=win.setTimeout(()=>{
   index=(index+1)%lines.length;paint();
   animation=node.animate([{opacity:.35,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:180,easing:'ease-out'});
   schedule();
  },Math.min(7200,Math.max(3600,2500+lines[index].length*85)));
 }
 function reset(){
  win.clearTimeout(timer);animation?.cancel();animation=null;
  if(staticDisplay()&&index!==0){index=0;paint();}
  schedule();
 }
 doc.addEventListener('visibilitychange',reset);reduced.addEventListener('change',reset);
 return {
  update(value){
   const next=[...new Set(value.filter(Boolean))];
   if(next.length===lines.length&&next.every((line,i)=>line===lines[i]))return;
   index=Math.max(0,next.indexOf(lines[index]));lines=next;paint();reset();
  },
  hold(next,reduce=appearanceReduced){
   if(paused===next&&appearanceReduced===reduce)return;
   paused=next;appearanceReduced=reduce;reset();
  },
  close(){closed=true;win.clearTimeout(timer);animation?.cancel();doc.removeEventListener('visibilitychange',reset);reduced.removeEventListener('change',reset);},
 };
}

export function mountProgramMenu(kind,{controls,actions=[],status=()=>'',statusInPanel=true,sections=window.aieyraProgramSections,
 localSections=[],statusLines,onError,iconURL,loadStyles=true,host=document.body}={}){
 const doc=host.ownerDocument,win=doc.defaultView;
 if(loadStyles&&!doc.querySelector('[data-program-menu-style]')){
  const sheet=doc.createElement('link');
  sheet.rel='stylesheet';sheet.href=new URL('./program-menu.css',import.meta.url).href;
  sheet.dataset.programMenuStyle='';doc.head.append(sheet);
 }
 const make=(tag,cls)=>{const node=doc.createElement(tag);node.className=cls;return node;};
 const root=make('nav','program-menu'),trigger=make('button','program-icon-button');
 const image=make('img','program-icon-image'),panel=make('div','program-menu-panel');
 const info=make('div','program-menu-status'),local=make('div','program-menu-tools'),destinations=make('div','program-menu-sections');
 let ownerKind=kind;
 const icon=id=>kind==='link'?'/program-'+id+'.svg':new URL(`../assets/programs/${id}.svg`,import.meta.url).href;
 const title=labels[ownerKind]+'操作';
 destinations.setAttribute('role','group');local.setAttribute('role','group');local.setAttribute('aria-label','当前页操作');
 root.dataset.program=kind;root.setAttribute('aria-label',title);
 trigger.type='button';trigger.dataset.programIcon=kind;trigger.setAttribute('aria-label',title);
 trigger.setAttribute('aria-controls',panel.id='program-operations-'+kind);trigger.setAttribute('aria-expanded','false');
 image.src=iconURL||icon(ownerKind);image.alt='';image.draggable=false;
 trigger.append(image);root.append(trigger,panel);panel.append(destinations,local,info);host.append(root);
 panel.inert=true;let expanded=false,generation=0,pending=false,visible=true,hovered=false;
 const readout=make('span','program-readout');
 readout.setAttribute('aria-hidden','true');root.append(readout);
 const rotation=mountProgramStatus(readout);
 const hold=()=>rotation.hold(expanded||!visible||hovered||root.contains(doc.activeElement));
 root.addEventListener('pointerenter',()=>{hovered=true;hold();});
 root.addEventListener('pointerleave',()=>{hovered=false;hold();});
 root.addEventListener('focusin',hold);root.addEventListener('focusout',()=>win.queueMicrotask(hold));
 const failure=message=>{info.hidden=false;info.textContent=message;if(onError)onError(message);};
 function describe(){
  const summary=String(status()||''),tip=(expanded?'收起':'展开')+labels[ownerKind]+'顶栏';
  if(info.textContent!==summary)info.textContent=summary;
  info.hidden=!summary||!statusInPanel;if(trigger.dataset.tip!==tip)trigger.dataset.tip=tip;
  if(summary)trigger.setAttribute('aria-description',summary);
  else trigger.removeAttribute('aria-description');
  trigger.setAttribute('aria-label',tip);
  rotation.update(statusLines?statusLines():[summary||labels[kind]]);
 }
 function loadSections(){
  if(!sections||!expanded||!visible)return;
  const ticket=++generation;
  void Promise.resolve(sections({})).then(result=>{
   if(ticket!==generation)return;
   if(result?.ok===false)throw Error(result.error);
   const allowed=result?.items||[];
   ownerKind=result?.owner||kind;
   if(!iconURL&&image.src!==new URL(icon(ownerKind),doc.baseURI).href)image.src=icon(ownerKind);
   root.setAttribute('aria-label',labels[ownerKind]+'操作');destinations.setAttribute('aria-label',labels[ownerKind]+'功能');describe();
   const items=allowed.filter(item=>Object.hasOwn(sectionIcons,item.id));
   // A visibility refresh can finish between pointerdown and pointerup.
   const buttons=destinations.children;
   if(buttons.length===items.length&&items.every((item,i)=>buttons[i].dataset.programSection===item.id&&buttons[i].getAttribute('aria-label')===item.label))return;
   destinations.replaceChildren(...items.map(item=>{
    const b=make('button','program-section');b.type='button';b.dataset.programSection=item.id;b.setAttribute('aria-label',item.label);
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+sectionIcons[item.id]+'</svg>';
    b.title=item.label;b.dataset.tip=item.label;
    if(item.id===kind)b.setAttribute('aria-current','page');
    b.onclick=async()=>{
     if(pending)return;pending=true;
     try{const value=await sections({choice:item.id});if(value?.ok===false)throw Error(value.error);}
     catch(error){if(root.isConnected){setOpen(true);failure(error.message);}}
     finally{pending=false;}
    };
    return b;
   }));
  }).catch(error=>{if(ticket===generation&&visible)failure(error.message);});
 }
 function setOpen(next,{focus=false}={}){
  if(expanded===next)return;
  expanded=next;generation++;
  trigger.setAttribute('aria-expanded',String(next));root.toggleAttribute('data-expanded',next);
  panel.inert=!next;hold();describe();
  if(!next){if(focus)trigger.focus({preventScroll:true});return;}
  loadSections();
 }
 if(controls)local.append(controls);
 for(const {label,run} of actions){
  const button=make('button','program-action');button.type='button';button.textContent=label;
  button.onclick=run;local.append(button);
 }
 panel.addEventListener('wheel',event=>{
  if(event.ctrlKey||event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||!event.deltaY)return;
  const scroll=local;
  if(scroll.scrollWidth<=scroll.clientWidth)return;
  event.preventDefault();scroll.scrollLeft+=event.deltaY*(event.deltaMode===1?16:1);
 },{passive:false});
 trigger.onclick=()=>{
  trigger.focus({preventScroll:true});
  setOpen(!expanded);
 };
 trigger.onpointerenter=trigger.onfocus=describe;
 trigger.onkeydown=event=>{
  if(event.key==='ArrowDown'){
   event.preventDefault();setOpen(true);
   (panel.querySelector('button:not(:disabled):not([hidden])')||trigger).focus();
  }
 };
 function escape(event){if(expanded&&event.key==='Escape'&&!event.isComposing){
  event.preventDefault();event.stopPropagation();setOpen(false,{focus:true});
 }}
 root.addEventListener('keydown',escape);setOpen(true);
 const stopVisibility=(window.aieyraApp||window.aieyraExtension||window.linkDesktop)?.onVisibility?.(state=>{
  visible=(state?.visible??state)!==false;
  if(!visible){hovered=false;generation++;}
  else{describe();loadSections();}
  hold();
 });
 function close(){
  generation++;stopVisibility?.();rotation?.close();root.remove();win.removeEventListener('pagehide',close);
 }
 win.addEventListener('pagehide',close,{once:true});
 return {close,refresh:describe,collapse:()=>setOpen(false)};
}
