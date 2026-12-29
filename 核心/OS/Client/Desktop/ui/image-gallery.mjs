// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ICON; check; el; iconButton; setupImageGallery
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/image-gallery.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupImageViewer} from './image-viewer.mjs';
import {bindMenuKeys,positionContextMenu,setMenuAction} from './interaction.mjs';
import {hoverGlide} from './glide.mjs';
import {animateUI,motionAllowed,motionDuration,moveWorkspace} from './motion.mjs';
import {confirmDialog} from './contacts.mjs';
// 从加号菜单主动打开相册。预览单张附件不展开相册，也不读取相册列表。
const ICON={
 folder:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l2 2H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z"/></svg>',
 folderPlus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l2 2H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M12 11v5M9.5 13.5h5"/></svg>',
 back:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>',
 check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-8.5"/></svg>',
 close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
};
const check=r=>{if(r?.ok===false)throw Error(r.error||'图片操作未完成');return r;};
export function parseDraggedImageIds(raw){
 if(typeof raw!=='string'||!raw.trim())return [];
 try{
  const parsed=JSON.parse(raw);
  if(!Array.isArray(parsed))return [];
  return parsed.filter(id=>typeof id==='string'&&id.length>0&&id.length<=256).slice(0,500);
 }catch{return [];}
}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function iconButton(cls,label,icon){const b=el('button',cls);b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon;return b;}

export function setupImageGallery(api,{navigation,attachments,openInput,onError}){
 const call=p=>Promise.resolve(api.imageLibrary(p)).then(check),body=document.body;
 const report=e=>onError(String(e?.message||e));

 // ---------- Panel ----------
 const panel=el('aside','image-album');panel.id='image-album';panel.hidden=true;panel.setAttribute('aria-label','相册');
 panel.innerHTML=`<header class="al-head"><button type="button" class="al-icon al-back" aria-label="返回相册" title="返回相册" hidden>${ICON.back}</button><div class="al-title"><b>相册</b><small></small></div>
 <button type="button" class="al-icon al-new" aria-label="新建文件夹" title="新建文件夹">${ICON.folderPlus}</button><button type="button" class="al-icon al-exit" aria-label="关闭相册" title="关闭相册">${ICON.close}</button></header>
 <div class="al-scroll soft-scroll"><div class="al-grid" role="list" aria-label="图片"></div><p class="al-empty" hidden></p><button type="button" class="al-more" hidden>更多</button></div>
 <footer class="al-select" hidden><span></span><button type="button" class="al-act" data-act="quote">引用</button><button type="button" class="al-act" data-act="move">移到…</button><button type="button" class="al-icon al-clear" aria-label="取消选择" title="取消选择">${ICON.close}</button></footer>`;
 body.append(panel);
 const menu=el('div','al-menu ui-popup');menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','相册操作');body.append(menu);
 const q=s=>panel.querySelector(s),grid=q('.al-grid'),scroller=q('.al-scroll');
 const gridGlide=hoverGlide(grid,'.al-tile',{doc:document}),menuGlide=hoverGlide(menu,'.al-mi',{doc:document});
 const selected=new Set(),thumbs=new Map();
 let records=[],folders=[],folder='',next=null,request=0,isOpen=false,settle=0,signature='';

 const {viewer,show,close:closeViewer}=setupImageViewer({call,attachItems:items=>quote(items),editImage:item=>quote([item],'请按这张图片修改：'),reveal:item=>call({action:'reveal',id:item.id}),beforeOpen:()=>{},onError});
 async function thumbnail(item){const key=item.id||item.sha256;if(thumbs.has(key))return thumbs.get(key);const r=await call(item.asset?{action:'attachment',attachment:item,size:256,thumbnail:true}:{action:'preview',id:item.id,size:320,thumbnail:true});if(typeof r?.data==='string'&&r.data.length>0){if(thumbs.size>=120)thumbs.delete(thumbs.keys().next().value);thumbs.set(key,r);}return r;}
 const observer=new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;observer.unobserve(e.target);const node=e.target,id=node.dataset.cover||node.dataset.id;if(!id){node.classList.add('loaded');continue;}
  thumbnail({id}).then(r=>{const img=node.isConnected?node.querySelector('img'):null;if(img&&typeof r?.data==='string'&&r.data){img.src=r.data;node.classList.add('loaded');}else if(node.isConnected){node.classList.add('unavailable');}}).catch(()=>{if(node.isConnected)node.classList.add('unavailable');});}},{root:scroller,rootMargin:'200px'});

 // ---------- Room on the right, like the sidebar on the left ----------
 // On narrow/zoomed viewports (<520px), expand cleanly to usable width instead of squeezing header buttons below 140px.
 const width=()=>innerWidth<520?Math.round(Math.max(0,Math.min(440,innerWidth-16))):Math.round(Math.min(440,Math.max(300,innerWidth*.3),innerWidth*.46));
 function setOpen(open){
  if(open===isOpen){if(open)void refresh({keep:true});return;}
  isOpen=open;clearTimeout(settle);closeMenu();
  if(open&&navigation.current)navigation.home();
  panel.inert=!open;
  if(open)panel.hidden=false;else request++;
  moveWorkspace(document,()=>{
  if(open){
   body.style.setProperty('--al-width',width()+'px');body.classList.add('al-geom');panel.hidden=false;body.style.setProperty('--al-push',width()+'px');
   void refresh();
  }else body.style.setProperty('--al-push','0px');
  body.classList.toggle('album-open',open);
  });
  dispatchEvent(new Event('resize'));
  settle=setTimeout(()=>{if(!isOpen){body.classList.remove('al-geom');panel.hidden=true;}dispatchEvent(new Event('resize'));},motionAllowed(body)?motionDuration(body,'move')+40:0);
  if(open)requestAnimationFrame(()=>{if(isOpen)q('.al-exit').focus({preventScroll:true});});
 }
 addEventListener('resize',event=>{if(isOpen&&event.isTrusted&&innerWidth>0){body.style.setProperty('--al-width',width()+'px');body.style.setProperty('--al-push',width()+'px');}});
 function closeAlbum(){setOpen(false);document.getElementById('add-attachment')?.focus({preventScroll:true});}
 q('.al-exit').onclick=closeAlbum;
 document.addEventListener('workspace-view-change',()=>{if(isOpen&&navigation.current)setOpen(false);});
 panel.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||event.isComposing)return;event.preventDefault();event.stopPropagation();
  if(!menu.hidden)closeMenu();else if(selected.size){selected.clear();paintSelection();}else if(folder)enter('');else closeAlbum();
 });

 // ---------- Grid ----------
 function folderTile(f){
  const n=el('div','al-tile al-folder');n.tabIndex=0;n.setAttribute('role','listitem');n.dataset.folder=f.id;if(f.cover)n.dataset.cover=f.cover;
  const art=el('span','al-art');art.append(el('img'));art.insertAdjacentHTML('beforeend','<span class="al-folder-mark">'+ICON.folder+'</span>');art.querySelector('img').alt='';art.querySelector('img').draggable=false;
  const label=el('span','al-label');label.append(el('b','',f.name),el('small','',f.count+' 张'));n.append(art,label);
  n.onclick=()=>enter(f.id);n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enter(f.id);}else if(e.key==='F2'){e.preventDefault();rename(n,f);}else walk(e);};
  n.oncontextmenu=e=>{e.preventDefault();openMenu(e.clientX,e.clientY,[['引用整个文件夹',()=>quoteFolder(f),'quote'],['打开',()=>enter(f.id),'folder'],['重命名',()=>rename(n,f),'edit'],['删除文件夹',()=>removeFolder(f),'delete']],{owner:n});};
  // Images dropped on a folder move into it.
  n.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-aieyra-images')){e.preventDefault();n.dataset.drop='true';}};
  n.ondragleave=()=>{delete n.dataset.drop;};
  n.ondrop=e=>{e.preventDefault();delete n.dataset.drop;const ids=parseDraggedImageIds(e.dataTransfer?.getData('application/x-aieyra-images'));if(ids.length)void moveTo(ids,f.id);};
  if(!f.cover)n.classList.add('loaded');else observer.observe(n);return n;
 }
 function imageTile(item){
  const n=el('div','al-tile al-image');n.tabIndex=0;n.setAttribute('role','listitem');n.dataset.id=item.id;n.draggable=true;n.title=item.name||'图片';
  const art=el('span','al-art'),img=el('img');img.alt='';img.draggable=false;art.append(img);
  const mark=iconButton('al-check','选择',ICON.check);mark.tabIndex=-1;mark.onclick=e=>{e.stopPropagation();toggle(item.id);};
  n.append(art,mark);
  n.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||selected.size){toggle(item.id);return;}void show(records,records.findIndex(x=>x.id===item.id));};
  n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();void show(records,records.findIndex(x=>x.id===item.id));}else if(e.key===' '){e.preventDefault();toggle(item.id);}else walk(e);};
  n.oncontextmenu=e=>{e.preventDefault();
   const group=selected.has(item.id)&&selected.size>1?records.filter(x=>selected.has(x.id)):[item],many=group.length>1;
   const into=folders.filter(f=>f.id!==item.folder).map(f=>['移到「'+f.name+'」',()=>moveTo(group.map(x=>x.id),f.id),'move']);
   openMenu(e.clientX,e.clientY,[[many?'引用 '+group.length+' 张':'引用',()=>quote(group),'quote'],...(many?[]:[['查看',()=>show(records,records.findIndex(x=>x.id===item.id)),'image']]),
    ...into,['新建文件夹并移入',()=>newFolder(group.map(x=>x.id)),'add'],...(item.folder?[['移出文件夹',()=>moveTo(group.map(x=>x.id),''),'out']]:[]),
    ...(many?[]:[['在资源管理器中显示',()=>call({action:'reveal',id:item.id}),'folder']]),['从相册移除',()=>hide(group),'delete']],{owner:n});
  };
  n.ondragstart=e=>{const ids=selected.has(item.id)?[...selected]:[item.id];e.dataTransfer.setData('application/x-aieyra-images',JSON.stringify(ids));e.dataTransfer.effectAllowed='copyMove';n.classList.add('dragging');};
  n.ondragend=()=>n.classList.remove('dragging');
  observer.observe(n);return n;
 }
 function walk(e){
  const tiles=[...grid.querySelectorAll('.al-tile')],i=tiles.indexOf(e.currentTarget),cols=Math.max(1,Math.round(grid.clientWidth/(tiles[0]?.offsetWidth||1)));
  const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[e.key];if(!d)return;e.preventDefault();tiles[Math.max(0,Math.min(tiles.length-1,i+d))]?.focus();
 }
 function paintSelection(){
  for(const n of grid.querySelectorAll('.al-image'))n.setAttribute('aria-selected',String(selected.has(n.dataset.id)));
  const bar=q('.al-select');bar.hidden=!selected.size;bar.querySelector('span').textContent='已选 '+selected.size+' 张';panel.classList.toggle('selecting',selected.size>0);
 }
 function toggle(id){if(selected.has(id))selected.delete(id);else selected.add(id);paintSelection();}
 function paintHead(r){
  const f=folders.find(f=>f.id===folder);q('.al-back').hidden=!folder;q('.al-title b').textContent=f?f.name:'相册';q('.al-title small').textContent=((folder?r?.total:r?.count)??0)+' 张';q('.al-new').hidden=!!folder;
 }
 // 再次点击相册时刷新当前目录，保留已翻页内容、选择和滚动位置。
 async function refresh({append=false,keep=false}={}){
  if(!isOpen)return;
  const own=++request;
  try{
   let r;
   if(keep&&records.length>60){
    const items=[];let offset=0;
    do{r=await call({action:'list',limit:100,offset,folder});if(own!==request)return;items.push(...r.items);offset=r.next_offset;}while(offset!=null&&items.length<records.length);
    r={...r,items};
   }else r=await call({action:'list',limit:60,offset:append?next||0:0,folder});
   if(own!==request)return;folders=r.folders||[];next=r.next_offset;
   if(folder&&!folders.some(f=>f.id===folder)){folder='';return refresh();}
   const sig=JSON.stringify([folder,r.total,r.items.map(x=>[x.id,x.folder]),folder?'':folders]);
   if(append){records.push(...r.items);grid.append(...r.items.map(imageTile));}
   else if(sig!==signature){
    const focused=document.activeElement?.closest?.('.al-tile'),key=focused?.dataset.id||focused?.dataset.folder;
    const top=scroller.scrollTop;
    observer.disconnect();records=r.items.slice();for(const id of [...selected])if(!records.some(x=>x.id===id))selected.delete(id);
    grid.replaceChildren(...(folder?[]:folders.map(folderTile)),...records.map(imageTile));if(keep)scroller.scrollTop=top;
    if(key)grid.querySelector(`[data-id="${CSS.escape(key)}"],[data-folder="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
    gridGlide.refresh();
   }
   signature=append?'':sig;paintHead(r);paintSelection();
   q('.al-empty').hidden=!!(r.total||(!folder&&folders.length));q('.al-empty').textContent=folder?'把图片拖到这里，或右键图片移入':'还没有图片';q('.al-more').hidden=next===null;
  }catch(e){if(own===request)report(e);}
 }
 function enter(id){folder=id;signature='';selected.clear();closeMenu();void refresh().then(()=>{scroller.scrollTop=0;grid.querySelector('.al-tile')?.focus({preventScroll:true});});
  animateUI(grid,[{opacity:0,translate:(id?18:-18)+'px 0'},{opacity:1,translate:'0 0'}],{kind:'enter',key:'enter'});}
 q('.al-back').onclick=()=>enter('');q('.al-more').onclick=()=>refresh({append:true});
 q('.al-back').ondragover=e=>{if(e.dataTransfer.types.includes('application/x-aieyra-images'))e.preventDefault();};
 q('.al-back').ondrop=e=>{e.preventDefault();const ids=parseDraggedImageIds(e.dataTransfer?.getData('application/x-aieyra-images'));if(ids.length)void moveTo(ids,'');};

 // ---------- Actions ----------
 // Referenced images become attachments of the next message; the input takes focus.
 async function quote(items,lead=''){
  if(items.length>10)return report(Error('一条消息最多引用 10 张图片'));
  // Quoted from the viewer: only the picture still on screen when the answer comes is closed.
  const token=viewer.open?viewer.dataset.viewToken:'';
  const result=items.some(x=>x.asset)?await attachments.addResult(()=>({attachments:items})):await attachments.addResult(()=>call({action:'attach',ids:items.map(x=>x.id)}));
  if(!result?.accepted)return;if(viewer.open&&viewer.dataset.viewToken===token)closeViewer();selected.clear();paintSelection();if(!viewer.open)openInput(lead);
 }
 async function quoteFolder(f){const result=await attachments.addResult(()=>call({action:'attach',folder:f.id}));if(result?.accepted)openInput('');}
 async function moveTo(ids,target){try{await call({action:'move',ids,folder:target});selected.clear();signature='';await refresh();}catch(e){report(e);}}
 async function hide(items){try{await call({action:'hide',ids:items.map(x=>x.id)});selected.clear();signature='';await refresh();}catch(e){report(e);}}
 async function removeFolder(f){
  if(!await confirmDialog({doc:document,title:'删除「'+f.name+'」？',body:'只删除文件夹，里面的图片回到相册。',action:'删除'}))return;
  try{await call({action:'folder_delete',id:f.id});if(folder===f.id)folder='';signature='';await refresh();}catch(e){report(e);}
 }
 // Names are typed in place: Enter keeps, Esc drops.
 function nameInPlace(tile,value,commit){
  const label=tile.querySelector('.al-label b'),input=el('input','al-name');input.value=value;input.maxLength=60;input.spellcheck=false;input.setAttribute('aria-label','文件夹名字');
  label.replaceWith(input);input.focus();input.select();let done=false;
  const finish=async keep=>{if(done)return;done=true;const name=input.value.trim();if(keep&&name&&name!==value){try{await commit(name);}catch(e){report(e);}}signature='';await refresh();};
  input.onkeydown=e=>{if(e.isComposing)return;e.stopPropagation();if(e.key==='Enter'){e.preventDefault();void finish(true);}else if(e.key==='Escape'){e.preventDefault();void finish(false);}};
  input.onblur=()=>void finish(true);input.onclick=e=>e.stopPropagation();
 }
 function rename(tile,f){nameInPlace(tile,f.name,name=>call({action:'folder_rename',id:f.id,name}));}
 async function newFolder(moveIds=[]){
  try{const {folder:f}=await call({action:'folder_create',name:'新建文件夹'});if(moveIds.length)await call({action:'move',ids:moveIds,folder:f.id});
   if(folder)folder='';signature='';selected.clear();await refresh();const tile=grid.querySelector(`[data-folder="${CSS.escape(f.id)}"]`);if(tile){tile.scrollIntoView({block:'nearest'});rename(tile,f);}}catch(e){report(e);}
 }
 q('.al-new').onclick=()=>void newFolder();
 q('.al-clear').onclick=()=>{selected.clear();paintSelection();};
 panel.querySelector('[data-act=quote]').onclick=()=>void quote(records.filter(x=>selected.has(x.id)));
 panel.querySelector('[data-act=move]').onclick=e=>{const ids=[...selected],r=e.currentTarget.getBoundingClientRect();
  openMenu(r.left,r.top,[...folders.filter(f=>f.id!==folder).map(f=>['「'+f.name+'」',()=>moveTo(ids,f.id),'move']),...(folder?[['移出文件夹',()=>moveTo(ids,''),'out']]:[]),['新建文件夹',()=>newFolder(ids),'add']],{above:true,owner:e.currentTarget});};

 // ---------- Context menu ----------
 let menuOrigin=null;
 function closeMenu(restore=false){
  if(menu.hidden)return;
  menu.hidden=true;menuGlide.refresh();
  if(restore===true&&menuOrigin?.isConnected)menuOrigin.focus({preventScroll:true});
  menuOrigin=null;
 }
 function openMenu(x,y,items,{above=false,owner}={}){
  menuOrigin=owner;
  menu.replaceChildren(...items.map(([label,fn,icon])=>{
   const kind=icon==='delete'?'danger':['move','out','add'].includes(icon)?'sub':'';
   const b=el('button','al-mi'+(kind?' al-mi-'+kind:''));
   b.type='button';b.setAttribute('role','menuitem');setMenuAction(b,icon,label);
   b.onclick=()=>{closeMenu(true);void Promise.resolve().then(fn).catch(report);};return b;
  }));
  menu.hidden=false;menu.scrollTop=0;
  const at=!x&&!y&&owner?.getBoundingClientRect();
  positionContextMenu(menu,at?at.left:x,at?at.bottom:y,{above});
  menuGlide.refresh();animateUI(menu,[{opacity:0,scale:.97},{opacity:1,scale:1}],{kind:'fast',key:'pop'});menu.querySelector('.al-mi')?.focus({preventScroll:true});
 }
 bindMenuKeys(menu,{items:()=>menu.querySelectorAll('.al-mi'),onEscape:()=>closeMenu(true)});
 menu.addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.isComposing)closeMenu(true);});
 addEventListener('resize',event=>{if(event.isTrusted)closeMenu(true);});
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target))closeMenu();},true);
 addEventListener('blur',closeMenu);

 // Images dragged from the album onto the input become references too.
 const composer=document.getElementById('composer');
 composer?.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('application/x-aieyra-images')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 composer?.addEventListener('drop',e=>{const raw=e.dataTransfer?.getData('application/x-aieyra-images');if(!raw)return;e.preventDefault();e.stopPropagation();const ids=parseDraggedImageIds(raw);if(ids.length)void quote(ids.map(id=>records.find(x=>x.id===id)||{id}));},true);

 document.addEventListener('eyra-attachment',e=>{const all=(e.detail.attachments||[e.detail.attachment]).filter(x=>x.kind==='image');void show(all,Math.max(0,all.findIndex(x=>x.sha256===e.detail.attachment.sha256))).catch(report);});
 addEventListener('beforeunload',()=>{clearTimeout(settle);observer.disconnect();thumbs.clear();},{once:true});
 return {
  open:()=>setOpen(true),thumbnail,
  previewAttachment:(a,all)=>show(all.filter(x=>x.kind==='image'),Math.max(0,all.filter(x=>x.kind==='image').findIndex(x=>x.sha256===a.sha256))),
  showArtifact:(image,name)=>show([{image,name}]),
 };
}
