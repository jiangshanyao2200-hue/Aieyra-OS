// AI-CHAIN: workspace.canvas -> desktop.ipc | One shared library, anchored in canvas coordinates.
import {unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {el,button,position} from './elements.mjs';
import {gesture} from './gesture.mjs';
import {addImage,reference,domainId,makeFolder,pictureSize,openSpace,containerGrid,cardSize,reservations} from './scene.mjs';
import {cardAddress} from './address.mjs';
import {glyph} from './workspace-icons.mjs';
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
import {matchingCharacters,characterResults} from './character-browser.mjs';
import {characterEditor,textField} from './character-editor.mjs';

// A collision can push a whole group several columns to the right. Prefer
// a free slot in the visible work area before growing the infinite canvas.
export function placeCharacter(scene,{name,grouped,media},point,library,view){
  const group=grouped||media.length>1;
  const {width,height}=group?containerGrid(media):pictureSize(media[0]);
  const start={x:point.x-width/2,y:point.y-height/2};
  const reserved=library?[{x:library.x-8,y:library.y-8,width:library.width+16,height:library.height+16}]:[];
  const find=(x,y)=>openSpace(scene,{x,y},{width,height},reserved);
  let at=find(start.x,start.y);
  if(view){
    const {left,top}=view,right=view.right-width,bottom=view.bottom-height;
    const fits=p=>p.x>=left&&p.y>=top&&p.x<=right&&p.y<=bottom;
    if(!fits(at)&&right>=left&&bottom>=top){
      const x=Math.max(left,Math.min(right,start.x)),y=Math.max(top,Math.min(bottom,start.y));
      const distance=p=>Math.hypot(p.x-start.x,p.y-start.y);
      at=[find(x,y),find(x,bottom),find(right,top),find(left,bottom),find(left,top),find(right,bottom)]
        .filter(fits).sort((a,b)=>distance(a)-distance(b))[0]||at;
    }
  }
  if(group){at.x+=16;at.y+=32;}
  const cards=media.map(image=>addImage(scene,image,at,domainId,{source:'character',prompt:image.prompt}));
  scene.selected=cards.map(c=>c.placementId);
  return group?makeFolder(scene,scene.selected,name):cards[0];
}

// The shelf has no placement, serial number or history entry. Keep the same
// world anchor through camera changes. Old projects may already occupy it.
export function libraryAnchor(scene,size,previous){
  const saved=scene.characterShelf;
  if(Number.isFinite(saved?.x)&&Number.isFinite(saved.y)){
    return previous?.x===saved.x&&previous?.y===saved.y?previous:{x:saved.x,y:saved.y};
  }
  const blocks=[...scene.folders,...scene.placements.filter(p=>!p.containerId),...reservations(scene)];
  const intervals=[];
  for(const p of blocks){
    const box=cardSize(scene,p);
    if(p.y+box.height<=8||p.y>=size.height+40)continue;
    intervals.push([p.x-16-size.width,p.x+box.width+16]);
  }
  if(!intervals.length&&previous?.x!==24)return {x:24,y:24};
  if(previous&&!intervals.some(([a,b])=>previous.x>a&&previous.x<b))return previous;
  let x=24;
  for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){
    if(a>=x)break;
    x=Math.max(x,b);
  }
  return {x,y:24};
}

// Reserve the shelf before a new order chooses its world coordinate. If the
// center is occupied, prefer its closest visible side to moving the shelf.
export function drawingSlot(scene,middle,shelf,camera,width,size,height){
  const w=size?.width||186,h=size?.height||192;
  const point={x:Math.round(middle.x-w/2),y:Math.round(middle.y-h/2)};
  // The stored camera already excludes the chat column.
  const view=height>0&&Number.isFinite(camera.y)&&camera.scale>0?{
    left:(16-camera.x)/camera.scale,right:(width-16-camera.x)/camera.scale,
    top:(16-camera.y)/camera.scale,bottom:(height-66-camera.y)/camera.scale
  }:null;
  if(!shelf)return openSpace(scene,point,size,[],'',view);
  const pad=16;
  const obstacle={x:shelf.x-pad,y:shelf.y-pad,width:shelf.width+2*pad,height:shelf.height+2*pad};
  const slots=[shelf.x-w-24,shelf.x+shelf.width+24]
    .filter(x=>camera.x+x*camera.scale>=8&&camera.x+(x+w)*camera.scale<=width-8)
    .sort((a,b)=>Math.abs(a-point.x)-Math.abs(b-point.x));
  const blocked=point.x+w+24>shelf.x&&point.x<shelf.x+shelf.width+24&&
    point.y+h+24>shelf.y&&point.y<shelf.y+shelf.height+24;
  if(blocked&&slots.length)point.x=slots[0];
  return openSpace(scene,point,size,[obstacle],'',view);
}

export function shelfPosition(anchor,delta,scale){
  return {x:anchor.x+delta.x/scale,y:anchor.y+delta.y/scale};
}

export function createCharacters(ctx){
  const {world,overlay,run,viewport,doc}=ctx;
  const body=el('section','ws-cast ws-cast-shelf ws-glass');
  body.setAttribute('aria-label','角色库');body.dataset.canvasInput='';body.hidden=true;
  world.append(body);
  let epoch=0,data,busy=false,filter='*',query='',panel,anchor,box,results;
  const call=(op,fields={})=>ctx.request('characters',{op,revision:data?.revision,...fields});
  const preference=()=>ctx.scene.characterShelf||{};
  function remember(next){
    ctx.scene.characterShelf={...preference(),...next};ctx.mark();
  }
  function layout(){
    if(!ctx.scene||ctx.suspended||body.hidden||!box||body.hasAttribute('data-moving'))return;
    const next=libraryAnchor(ctx.scene,box,anchor);
    if(next!==anchor){anchor=next;position(body,anchor.x,anchor.y);}
  }
  function moveShelf(e){
    if(e.button||e.target.closest('button')||!anchor||ctx.busy||busy)return;
    const scene=ctx.scene,start=anchor;
    e.preventDefault();
    const restore=()=>{delete body.dataset.moving;position(body,start.x,start.y);};
    gesture(e,{
      start(){ctx.releaseZoom();ctx.camera.cancel();body.dataset.moving='';},
      move(delta){
        const at=shelfPosition(start,delta,ctx.camera.state.scale);
        position(body,at.x,at.y);
      },
      cancel:restore,
      end(delta){
        if(ctx.scene!==scene||ctx.suspended||ctx.busy)return restore();
        delete body.dataset.moving;
        anchor=shelfPosition(start,delta,ctx.camera.state.scale);
        position(body,anchor.x,anchor.y);remember(anchor);
      }
    });
  }
  const size=new ResizeObserver(([row])=>{
    const {inlineSize:width,blockSize:height}=row.borderBoxSize[0];
    if(width&&height){box={width,height};layout();}
  });
  function locate(){
    if(!anchor||body.hidden)return;
    if(ctx.artist.chat&&ctx.artist.canvasArea().width<Math.min(320,body.offsetWidth)+32)ctx.artist.collapse();
    const area=ctx.artist.canvasArea();
    const scale=Math.max(.25,Math.min(1,(area.width-32)/body.offsetWidth,(viewport.clientHeight-96)/body.offsetHeight));
    ctx.center({x:anchor.x,y:anchor.y},{scale,anchor:{x:area.left+24,y:24}});
  }
  const seen=new WeakMap(),queue=new Set(),cache=new Map();
  function thumbnail(item,sample){
    const key=sample.id;
    if(cache.has(key))return cache.get(key);
    const pending=call('preview',{id:item.id,sampleId:key,large:false});
    cache.set(key,pending);
    if(cache.size>36)cache.delete(cache.keys().next().value);
    pending.catch(()=>{if(cache.get(key)===pending)cache.delete(key);});
    return pending;
  }
  let loading=0;
  function pump(){
    while(!ctx.suspended&&queue.size&&loading<3){
      const img=queue.values().next().value;queue.delete(img);
      if(!img.isConnected)continue;
      loading++;
      seen.get(img)().then(({url})=>{if(img.isConnected)img.src=url;})
        .catch(()=>{img.alt='暂时无法预览';}).finally(()=>{loading--;pump();});
    }
  }
  const watch=new IntersectionObserver(entries=>{
    for(const row of entries){
      if(row.isIntersecting){queue.add(row.target);watch.unobserve(row.target);}
    }
    pump();
  },{rootMargin:'110px'});
  function preview(item,sample,large=false){
    const img=el('img');img.alt=sample.name;img.draggable=false;img.decoding='async';
    seen.set(img,()=>{
      if(!item.id)return ctx.request('preview',{file:sample.file,edge:large?1024:512});
      return large?call('preview',{id:item.id,sampleId:sample.id,large}):thumbnail(item,sample);
    });
    watch.observe(img);return img;
  }
  function forget(node){
    for(const img of node.querySelectorAll('img')){watch.unobserve(img);queue.delete(img);}
  }
  function reset(){
    results?.close();results=null;watch.disconnect();queue.clear();body.replaceChildren();
  }
  function close(){
    ++epoch;busy=false;data=anchor=box=null;
    panel?.close();panel?.remove();panel=null;
    for(const pane of overlay.querySelectorAll('.ws-cast-ask')){pane.close();pane.remove();}
    size.disconnect();body.hidden=true;cache.clear();reset();
  }
  async function open(){
    const id=++epoch;
    filter='*';query='';
    try{
      const next=await call('list');
      if(epoch!==id||ctx.suspended)return;
      data=next;browse();
    }catch(e){
      if(epoch!==id||ctx.suspended)return;
      body.hidden=false;size.observe(body);
      const retry=button('重新读取',run(open));
      body.replaceChildren(el('strong','','角色库'),el('span','ws-muted','无法读取角色库'),retry);
      ctx.tell(e);
    }
  }
  function ask(title,fn,initial){
    const pane=el('dialog','ws-library ws-glass ws-cast-ask');
    pane.dataset.canvasModal='';pane.setAttribute('aria-label',title);
    const foot=el('div','ws-cast-foot'),error=el('small','ws-library-error');
    const input=initial!==undefined?textField('文件夹名称',initial,48):null;
    const ok=button(input?'保存':'确认删除',run(async()=>{
      if(input&&!input.value.trim()){input.focus();return;}
      ok.disabled=true;
      try{await fn(input?.value);pane.close();}catch(e){error.textContent=e.message;}finally{ok.disabled=false;}
    }),input?'ws-primary':'ws-danger');
    foot.append(button('取消',()=>pane.close()),ok);
    pane.append(el('strong','',title));if(input)pane.append(input);
    pane.append(error,foot);overlay.append(pane);
    pane.onclose=()=>pane.remove();
    pane.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&e.target===input)ok.click();};
    pane.showModal();input?.select();
  }
  async function save(op,fields){
    if(busy)return;
    const id=epoch;
    busy=true;
    try{
      if(op==='archive'){
        await ctx.flush();
        if(epoch!==id||ctx.suspended)return;
      }
      const next=await call(op,fields);
      if(epoch!==id)return;
      data=next;
      if(data.warning)ctx.tell(data.warning);
      if(op==='folder-create'){filter=data.folders.at(-1).id;query='';}
      if(op==='archive'||(op==='edit'&&fields.folderId!==panel?.dataset.originalFolder)){filter=fields.folderId||'*';query='';}
      panel?.close();browse(op==='archive'?null:results?.bookmark());
      if(op==='archive')ctx.tell('已存入角色库 · '+data.items[0].samples.length+' 张参考图');
    }finally{if(id===epoch)busy=false;}
  }
  function editor(item,source={},initialSample){
    if(panel||busy)return;
    const dialog=panel=el('dialog','ws-library ws-glass ws-cast-editor');
    dialog.dataset.canvasModal='';dialog.dataset.originalFolder=item.folderId||'';
    dialog.setAttribute('aria-label',item.id?'编辑角色':'存入角色库');
    const content=el('div','ws-cast');
    dialog.append(content);overlay.append(dialog);
    dialog.onclose=()=>{forget(dialog);dialog.remove();if(panel===dialog)panel=null;};
    dialog.showModal();
    characterEditor({ctx,body:content,item,data,folderId:filter,back:()=>dialog.close(),preview,confirm:ask,initialSample,
      apply:(op,fields)=>save(op,{...source,...fields})});
  }
  async function archive(subject){
    if(ctx.busy||busy||panel)return;
    const source=subject.placementId?{placementId:subject.placementId}:{containerId:subject.containerId};
    const scene=ctx.scene,id=++epoch;
    await ctx.flush();
    if(ctx.scene!==scene||ctx.suspended||epoch!==id)return;
    const next=await call('prepare',source);
    if(epoch!==id||ctx.suspended||scene!==ctx.scene)return;
    data=next.data;browse(results?.bookmark());editor(next.draft,source);
  }
  async function place(fields,point,live){
    const scene=ctx.scene,id=epoch;
    const valid=()=>scene===ctx.scene&&epoch===id&&ctx.active()&&!ctx.suspended&&!ctx.busy&&
      !ctx.gallery.moving&&!ctx.artist.moving&&!panel&&!ctx.viewer.visible&&(!live||live());
    if(busy||!valid())throw Error('画布正在变化，请稍后再取用角色');
    busy=true;
    try{
      const payload=await call('place',fields);
      if(!valid())throw Error('画布已切换，本次未放入角色');
      const area=ctx.artist.canvasArea();
      const center=point||unproject({x:(area.left+area.right)/2,y:viewport.clientHeight/2},ctx.camera.state);
      const a=unproject({x:area.left+16,y:16},ctx.camera.state);
      const b=unproject({x:area.right-16,y:viewport.clientHeight-66},ctx.camera.state);
      const view={left:a.x,top:a.y,right:b.x,bottom:b.y};
      const target=ctx.change(()=>placeCharacter(scene,payload,center,anchor&&{...anchor,...box},view));
      // Crowded canvases and oversize groups can still require a camera move.
      // Only a foreground placement may take the reader to its new position.
      if(!live&&target){
        const {width,height}=cardSize(scene,target);
        if(target.x>=b.x||target.x+width<=a.x||target.y>=b.y||target.y+height<=a.y){
          ctx.center({x:target.x+width/2,y:target.y+height/2},
            {scale:Math.max(.25,Math.min(ctx.camera.state.scale,(area.width-32)/width,(viewport.clientHeight-82)/height))});
        }
      }
      if(!live)viewport.focus({preventScroll:true});
      return target;
    }finally{if(epoch===id)busy=false;}
  }
  async function pick({id,projectId,revision,sampleId},live,draw=false){
    if(ctx.scene?.projectId!==projectId||!data||data.revision!==revision)throw Error('角色库已变化，请重新选取');
    const target=await place({id,revision,sampleId},null,live);
    if(draw){
      const ids=target.ids||[target.placementId];
      return ids.map(key=>reference(ctx.scene,ctx.scene.placements.find(p=>p.placementId===key)));
    }
    return '已从角色库取出'+(target.ids?target.ids.length+' 张样图':'一张样图')+'，放在 '+cardAddress(ctx.scene,target)+'。';
  }
  function draggable(face,pic,item,sample){
    const fields={id:item.id,sampleId:sample?.id};
    face.title=(sample?'拖出这张样图':item.samples.length>1?'拖出整组':'拖到画布')+' · 点击编辑 · Shift+Enter 放入画布';
    face.onkeydown=e=>{
      if(e.key==='Enter'&&e.shiftKey){e.preventDefault();run(place)(fields);}
    };
    face.onpointerdown=e=>{
      if(e.button||busy||ctx.busy)return;
      e.preventDefault();
      let ghost;
      const cleanup=()=>{delete body.dataset.drag;ghost?.remove();};
      gesture(e,{
        start(){
          ctx.releaseZoom();ctx.camera.cancel();
          body.dataset.drag='';ghost=el('div','ws-cast-ghost');
          ghost.append(pic.cloneNode(),el('span','',sample?.name||item.name));overlay.append(ghost);
        },
        move(_,ev){const {x,y}=ctx.eventPoint(ev);position(ghost,x+12,y+12);},
        cancel:cleanup,end(_,ev){
          cleanup();
          const hit=doc.elementFromPoint(ev.clientX,ev.clientY);
          if(!viewport.contains(hit)||hit.closest('.ws-cast,.workspace-overlay,dialog,[data-canvas-input]'))return;
          run(place)(fields,unproject(ctx.eventPoint(ev),ctx.camera.state));
        }
      });
    };
  }
  function browse(bookmark){
    reset();body.hidden=false;size.observe(body);
    const blank=!data.items.length&&!data.folders.length;
    const folder=data.folders.find(f=>f.id===filter);
    if(filter&&!folder)filter='*';
    const head=el('header','ws-cast-head'),symbol=el('span','ws-cast-symbol');
    const title=el('strong','','角色库'),count=el('small');
    symbol.innerHTML=glyph('角色档案库');
    head.title='拖动角色库 · 双击标题收起或展开';
    head.onpointerdown=moveShelf;
    head.ondblclick=e=>{if(!e.target.closest('button'))fold.click();};
    head.append(symbol,title,count);
    const wrap=el('div','ws-cast-home'),rail=el('aside','ws-cast-side'),main=el('div','ws-cast-main');
    const search=textField('搜索角色、分组或提示词',query,120),bar=el('div','ws-cast-bar');
    search.type='search';
    const files=el('div','ws-cast-grid'),counts=new Map();
    for(const item of data.items)counts.set(item.folderId,(counts.get(item.folderId)||0)+1);
    const folders=[{id:'*',name:'全部角色',icon:'全部角色'},{id:'',name:'未分组',icon:'存档'},...data.folders];
    const choose=id=>{if(id!==filter){filter=id;browse();}};
    const picker=el('select','ws-cast-picker');picker.setAttribute('aria-label','按分组查看角色');
    for(const {id,name,icon} of folders){
      const n=id==='*'?data.items.length:counts.get(id)||0;
      const b=button('',()=>choose(id),'ws-cast-folder');
      b.innerHTML=glyph(icon||'移动到图片容器');b.title=name;
      b.append(el('span','',name),el('small','',n));
      b.setAttribute('aria-pressed',String(filter===id));rail.append(b);
      const opt=el('option','',name+'  ·  '+n);opt.value=id;picker.append(opt);
    }
    picker.value=filter;picker.onchange=()=>choose(picker.value);
    const field=el('label','ws-cast-search');field.innerHTML=glyph('搜索');field.append(search);
    const control=(icon,label,fn)=>setControlIcon(button('',fn),icon,label);
    bar.append(field,control('add','新建文件夹',()=>ask('新建文件夹',name=>save('folder-create',{name}),'')));
    if(folder)bar.append(
      control('edit','重命名文件夹',()=>ask('重命名文件夹',name=>save('folder-rename',{name,id:folder.id}),folder.name)),
      control('delete','删除文件夹',()=>ask('删除「'+folder.name+'」？其中的角色会移至未分组。',()=>save('folder-remove',{id:folder.id})))
    );
    const view=button('',()=>{remember({list:!preference().list});display();filterItems(true);});
    const expand=button('',()=>{
      remember({...anchor,expanded:!preference().expanded});display();
      if(preference().expanded)ctx.win.requestAnimationFrame(()=>{
        if(!head.isConnected||!box||ctx.suspended)return;
        const {x,y,scale}=ctx.camera.state;
        const left=x+anchor.x*scale,top=y+anchor.y*scale;
        const width=body.offsetWidth*scale,height=body.offsetHeight*scale;
        if(left<ctx.bounds.left||top<0||left+width>viewport.clientWidth||top+height>viewport.clientHeight)locate();
      });
    });
    const fold=button('',()=>{remember({...anchor,folded:!preference().folded});display();});
    function display(){
      const {folded,expanded,list}=preference();
      body.toggleAttribute('data-expanded',!!expanded&&!blank&&!folded);
      body.toggleAttribute('data-folded',!!folded);
      view.hidden=expand.hidden=!!folded||blank;
      wrap.hidden=!!folded;
      view.className='ui-icon-button ui-round-control';
      view.innerHTML=glyph(list?'全部角色':'列表查看');
      view.title=list?'切换为缩略图':'切换为列表';
      view.setAttribute('aria-label',view.title);
      setControlIcon(expand,'fit',expanded?'恢复常规大小':'放大角色库');
      if(expanded)expand.innerHTML=glyph('恢复大小');
      setControlIcon(fold,folded?'plus':'minus',folded?'展开角色库':'收起角色库');
      fold.setAttribute('aria-expanded',String(!folded));
      const active=rail.querySelector('[aria-pressed=true]');
      if(active&&!folded)ctx.win.requestAnimationFrame(()=>{
        if(!rail.isConnected)return;
        rail.scrollTop=Math.max(0,active.offsetTop-(rail.clientHeight-active.offsetHeight)/2);
        rail.scrollLeft=Math.max(0,active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2);
      });
    }
    body.toggleAttribute('data-empty',blank);
    head.append(view,expand,fold);body.append(head,wrap);
    if(!blank){
      wrap.append(bar);
      if(data.folders.length){
        if(data.folders.length>1){
          // The OS adds its glass button next to the native select. Switch
          // the whole group in and out of layout as the shelf changes width.
          const group=el('div','ws-cast-groups');group.append(picker);wrap.append(group);
        }
        wrap.append(rail);
      }
    }
    main.append(files);wrap.append(main);display();
    results=characterResults({files,preview,forget,draggable,editor,folderNames:new Map(data.folders.map(f=>[f.id,f.name]))});
    function filterItems(keep=false){
      query=search.value;
      const matches=matchingCharacters(data,filter,query);
      count.textContent=matches.length===data.items.length?String(matches.length):matches.length+' / '+data.items.length;
      count.title='当前显示 '+matches.length+' 个，共 '+data.items.length+' 个角色';
      let empty;
      if(!matches.length){
        empty=el('div','ws-cast-empty');
        const art=el('span','ws-cast-stack');art.innerHTML=glyph('角色档案库');
        const message=el('span','',query.trim()?'没有匹配的角色':data.items.length?'这个分组里还没有角色':'右键图片或容器标题');
        if(!query.trim()&&!data.items.length)message.append(el('br'),el('b','','存档 → 角色档案库'));
        empty.append(art,message);
      }
      results.show(matches,!!preference().list,empty,keep,bookmark);bookmark=null;
    }
    search.oninput=e=>{if(!e.isComposing&&query!==search.value)filterItems();};
    search.oncompositionend=()=>{if(search.value!==query)filterItems();};
    search.onkeydown=e=>{
      if(!e.isComposing&&e.key==='ArrowDown'){e.preventDefault();results.focus();}
    };
    filterItems();
  }
  return {archive,close,open,layout,locate,pick,
    drawingSlot:size=>drawingSlot(ctx.scene,ctx.middle(),!body.hidden&&anchor&&box&&{...anchor,...box},ctx.storedCamera(ctx.camera.state),ctx.artist.canvasArea().width,size,viewport.clientHeight)};
}
