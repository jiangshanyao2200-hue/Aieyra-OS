// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ITEMS; bindComposerMenu
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/composer-menu.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 输入框的加号菜单：点加号在上方展开一列图标（添加文件、添加媒体、相册、压缩上下文），
// 再点加号、按 Esc、点别处或选中一项后收起。主窗口和原生上层共用这一个组件。
const ITEMS=[
 ['file','添加文件','M7 3h7l5 5v13H7zM14 3v5h5'],
 ['media','添加图片或视频','M4 6h16v12H4zM8 13l3-3 3 3 2-2 4 4M8.5 9.5h.01'],
 ['album','相册','M6 3h12M4 6h16M3 9h18v12H3zM3 18l5-5 4 4 3-3 6 6M16 12h.01'],
 ['compact','压缩上下文','M5 9h14M7 5h10M9 13l3 3 3-3M12 16V9M6 20h12'],
];

export function bindComposerMenu(doc,actions,{onToggle}={}){
 const add=doc.getElementById('add-attachment'),actionsRow=add?.parentElement;
 if(!add||!actionsRow)return null;
 const win=doc.defaultView;
 let menu=doc.getElementById('composer-menu');
 menu?._disposeComposerMenu?.();
 const lift=()=>{const input=doc.getElementById('message'),gap=input&&add?Math.max(0,add.getBoundingClientRect().top-input.getBoundingClientRect().top):0;menu?.style.setProperty('--menu-lift',Math.round(gap)+'px');};
 const onResize=()=>{if(menu&&!menu.hidden)lift();};
 win?.addEventListener('resize',onResize);
 if(!menu){
  menu=doc.createElement('div');menu.id='composer-menu';menu.className='composer-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','更多操作');menu.hidden=true;
  ITEMS.forEach(([key,label,path],index)=>{
   const item=doc.createElement('button');item.type='button';item.className='composer-menu-item';item.dataset.action=key;item.setAttribute('role','menuitem');item.setAttribute('aria-label',label);item.style.setProperty('--i',String(index));
   item.innerHTML=`<span class="composer-menu-label">${label}</span><span class="composer-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></span>`;
   menu.append(item);
  });
  const wrap=doc.createElement('span');wrap.className='composer-plus';add.replaceWith(wrap);wrap.append(menu,add);
 }
 add.setAttribute('aria-haspopup','menu');add.setAttribute('aria-expanded','false');add.setAttribute('aria-controls','composer-menu');
 add.setAttribute('aria-label','更多操作');
 const items=()=>[...menu.querySelectorAll('.composer-menu-item')].filter(item=>!item.hidden);
 for(const item of menu.querySelectorAll('.composer-menu-item')){item.hidden=typeof actions[item.dataset.action]!=='function';item.removeAttribute('title');delete item.dataset.tip;}
 const updateTitle=()=>{
  if(menu.hidden)add.title=items().map(item=>item.getAttribute('aria-label')).join('、');
  else{add.removeAttribute('title');delete add.dataset.tip;}
 };
 updateTitle();
 let closeTimer=0,raf1=0,raf2=0,disposed=false;
 const cancelFrames=()=>{
  if(raf1){win?.cancelAnimationFrame?.(raf1);raf1=0;}
  if(raf2){win?.cancelAnimationFrame?.(raf2);raf2=0;}
 };
 function open(){
  if(disposed||add.disabled)return;
  // 多行草稿时加号在输入框底部；菜单抬到整段输入框上缘之上，标签不压正文（R46 B038）。
  lift();
  cancelFrames();clearTimeout(closeTimer);closeTimer=0;
  menu.hidden=false;updateTitle();menu.dataset.state='opening';add.setAttribute('aria-expanded','true');add.classList.add('menu-open');onToggle?.(true);
  // Two frames: the closed geometry is committed before the open state animates from it.
  if(typeof win?.requestAnimationFrame==='function'){
   raf1=win.requestAnimationFrame(()=>{
    raf1=0;
    if(disposed||menu.dataset.state!=='opening')return;
    raf2=win.requestAnimationFrame(()=>{raf2=0;if(!disposed&&menu.dataset.state==='opening')menu.dataset.state='open';});
   });
  }else if(menu.dataset.state==='opening')menu.dataset.state='open';
  items()[0]?.focus({preventScroll:true});
 }
 function close(focus=false){
  if(disposed||menu.hidden||menu.dataset.state==='closing')return;
  cancelFrames();clearTimeout(closeTimer);closeTimer=0;
  menu.dataset.state='closing';add.setAttribute('aria-expanded','false');add.classList.remove('menu-open');
  const reduced=doc.body.classList.contains('reduce-motion')||win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  closeTimer=setTimeout(()=>{closeTimer=0;if(!disposed&&menu.dataset.state==='closing'){menu.hidden=true;delete menu.dataset.state;updateTitle();onToggle?.(false);}},reduced?0:200);
  if(focus)add.focus({preventScroll:true});
 }
 const onAddClick=event=>{event.preventDefault();menu.hidden||menu.dataset.state==='closing'?open():close();};
 add.onclick=onAddClick;
 const onMenuClick=event=>{
  const item=event.target.closest('.composer-menu-item');if(!item)return;
  close();doc.getElementById('message')?.focus({preventScroll:true});
  actions[item.dataset.action]?.(add);
 };
 const onMenuKeyDown=event=>{
  const list=items(),index=list.indexOf(doc.activeElement);
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
  else if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();const step=event.key==='ArrowUp'?1:-1;list[(index+step+list.length)%list.length]?.focus();}
  else if(event.key==='Tab')close();
 };
 // Esc 先收起菜单，不连带收起输入框。
 const onDocKeyDown=event=>{if(event.key==='Escape'&&!menu.hidden&&menu.dataset.state!=='closing'&&!menu.contains(event.target)){event.preventDefault();event.stopPropagation();close(true);}};
 const onDocPointerDown=event=>{if(!menu.hidden&&!menu.contains(event.target)&&!add.contains(event.target))close();};
 menu.addEventListener('click',onMenuClick);
 menu.addEventListener('keydown',onMenuKeyDown);
 doc.addEventListener('keydown',onDocKeyDown,true);
 doc.addEventListener('pointerdown',onDocPointerDown,true);
 function dispose(){
  if(disposed)return;
  disposed=true;
  if(menu._disposeComposerMenu===dispose)delete menu._disposeComposerMenu;
  cancelFrames();clearTimeout(closeTimer);closeTimer=0;
  win?.removeEventListener('resize',onResize);
  menu.removeEventListener('click',onMenuClick);
  menu.removeEventListener('keydown',onMenuKeyDown);
  doc.removeEventListener('keydown',onDocKeyDown,true);
  doc.removeEventListener('pointerdown',onDocPointerDown,true);
  if(add.onclick===onAddClick)add.onclick=null;
  menu.hidden=true;delete menu.dataset.state;
  add.setAttribute('aria-expanded','false');add.classList.remove('menu-open');
 }
 menu._disposeComposerMenu=dispose;
 return {open,close,dispose,setAvailable(key,available){
  const item=[...menu.querySelectorAll('.composer-menu-item')].find(candidate=>candidate.dataset.action===key);
  const hidden=!available||typeof actions[key]!=='function';
  if(item&&item.hidden!==hidden){item.hidden=hidden;updateTitle();if(hidden&&doc.activeElement===item)items()[0]?.focus({preventScroll:true});}
 },get isOpen(){return !menu.hidden&&menu.dataset.state!=="closing";}};
}
