// AI-CHAIN: workspace.canvas -> lib.domain | Card identity is the placement. Content versions never move when a folder does.
// AI-CHAIN: workspace.canvas -> lib.canvas | 画布只挂载近景卡片，休眠释放缩略图，唤醒恢复镜头 | capacity | capacity.seed, capacity.workspace, capacity.sleep
import {project,unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {createCanvasMap} from './canvas-map.mjs';
import {toolbarPoint} from './toolbar-point.mjs';
import {el,position,button,ownsInput} from './elements.mjs';
import {domainId,slot,cardSize,imageScale,pictureSize,getCard,getVersion,getGroup,fitContainer,folderGrid,layoutFolder,makeFolder,moveInto,dissolve,reference,removeFromGroup} from './scene.mjs';
import {createConnections} from './connections.mjs';
import {feedbackButtons} from './feedback.mjs';
import {editPrompt,editTemplate,templates,openBin,pictureInfo} from './image-library.mjs';
import {removePictures,arrange,currentTargets} from './image-workflow.mjs';
import {glyph} from './workspace-icons.mjs';
import {gesture} from './gesture.mjs';
import {containerSize} from './mosaic.mjs';
import {cardAddress,jobNumber} from './address.mjs';
import {underway,uncertain,visibleJob,resultPoint,drawingFrame,moveDrawing} from './scene.mjs';
import {orderLabel} from './studio-status.mjs';

function markOrder(frame,job){
  frame.dataset.order=job.state;
  if(!uncertain(job))return;
  const badge=el('span','ws-order-badge',job.state==='unknown'?'?':'!');
  badge.title=orderLabel(job);badge.setAttribute('aria-label',badge.title);
  frame.append(badge);
}

// Project the drag onto the image diagonal in world units. A corner drag
// changes one scalar, never the aspect ratio or the stored source pixels.
export function resizeScale(media,original,delta,zoom){
  const {width:w,pictureHeight:h}=pictureSize(media);
  return imageScale(imageScale(original)+(delta.x*w+delta.y*h)/(zoom*(w*w+h*h)));
}
function sizeCard(node,{width,height,pictureHeight}){
  node.style.width=width+'px';node.style.height=height+'px';
  // Long panoramas leave the two corner controls outside the thin side.
  node.dataset.shape=width<64?'thin':pictureHeight<64?'short':'regular';
}

// Edge 0 means the verified original. Only refine visible images after the
// camera settles. A small thumbnail stays in place until the new source loads.
export function previewEdge(native,display){
  if(!(native>512&&display>512))return 512;
  const edge=display<=1024?1024:display<=2048?2048:Infinity;
  return native<=edge?0:edge;
}
export function createGallery(ctx){
  const {world,overlay,viewport,camera,mark,change,run,redraw,signal,request}=ctx;
  const views=new Map(),cache=new Map(),outstanding=new Map();
  const links=createConnections(ctx,item,projectedCard);
  const fixed=[ctx.root.querySelector('.ws-nav')];
  const bin=button('',()=>openBin(ctx,bin),'ws-recycle');
  bin.setAttribute('aria-expanded','false');bin.setAttribute('aria-haspopup','dialog');
  bin.dataset.canvasInput='';bin.setAttribute('aria-label','画布回收站');bin.title='画布回收站';
  bin.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16m-11 0V4h6v3m-9 0 1 13h10l1-13m-8 4v5m4-5v5"/></svg>';
  fixed[0]?.append(bin);
  const map=createCanvasMap(ctx,fixed[0],offsetFor);
  const bar=el('div','ws-toolbar ws-glass');bar.hidden=true;bar.dataset.canvasInput='';overlay.append(bar);
  let dragging,lensTimer,delay,snap,stamp=0,box,barKey,barCard;
  // A viewport can cross hundreds of assets during a single wheel sweep.
  // Bound decoders and drop queued thumbnails as soon as they leave the margin.
  const pending=new Set(),wanted=new Set();
  let settle,zoom;
  function refine(){
    clearTimeout(settle);
    if(!wanted.size)return;
    settle=setTimeout(()=>{
      if(ctx.suspended)return;
      const ratio=ctx.win?.devicePixelRatio||1;
      for(const img of wanted){
        if(!img.isConnected)continue;
        const r=img.getBoundingClientRect(),edge=previewEdge(Number(img.dataset.native),Math.max(r.width,r.height)*ratio);
        if(edge!==Number(img.dataset.edge)){img.dataset.edge=String(edge);pending.add(img);}
      }
      pump();
    },165);
  }
  let readers=0,cacheSize=0,coverage=null,rebuilding=false;
  function pump(){
    while(!ctx.suspended&&readers<4&&pending.size){
      const img=pending.values().next().value;pending.delete(img);
      if(!img.isConnected||!wanted.has(img))continue;
      readers++;
      void load(img).finally(()=>{readers--;pump();});
    }
  }
  const observe=new IntersectionObserver(entries=>{
    for(const {target:img,isIntersecting} of entries){
      if(isIntersecting&&img.isConnected){wanted.add(img);img.dataset.edge='512';pending.add(img);}
      else {wanted.delete(img);pending.delete(img);img.removeAttribute('src');}
    }
    pump();refine();
  },{root:viewport,rootMargin:'240px'});
  async function load(node){
    const {file,edge}=node.dataset,s=ctx.scene,key=file+':'+edge;
    const current=()=>ctx.scene===s&&!ctx.suspended&&wanted.has(node)&&node.isConnected&&node.dataset.file===file;
    let url=cache.get(key);
    if(!url){
      let job=outstanding.get(key);
      if(!job){
        job=request('preview',{file,projectId:s.projectId,edge:Number(edge),full:edge==='0'});outstanding.set(key,job);
      }
      try{
        ({url}=await job);
        if(!current())return;
        if(!cache.has(key)&&url.length<=24*1024*1024){
          while(cache.size&&(cache.size>=64||cacheSize+url.length>24*1024*1024)){
            const oldest=cache.keys().next().value;cacheSize-=cache.get(oldest).length;cache.delete(oldest);
          }
          cache.set(key,url);cacheSize+=url.length;
        }
      }catch{if(current()&&!node.src)node.alt='预览暂不可用';return;}
      finally{if(outstanding.get(key)===job)outstanding.delete(key);}
    }
    if(current()&&(node.dataset.edge===edge||!node.src))node.src=url;
  }
  function thumb(v){
    const img=el('img','ws-thumb');img.alt=v.name||'图片';img.draggable=false;img.dataset.file=v.file;img.decoding='async';
    img.dataset.native=String(Math.max(v.width,v.height));observe.observe(img);return img;
  }
  let activeTools,toolFrame;
  function updateTools(){
    if(!activeTools||toolFrame)return;
    toolFrame=requestAnimationFrame(()=>{toolFrame=0;activeTools?.place();});
  }
  function release(node){
    if(activeTools?.node===node)activeTools=null;
    for(const img of node.querySelectorAll('img')){pending.delete(img);wanted.delete(img);observe.unobserve(img);}
    node.remove();
  }
  function item(id){return views.get(id)?.node;}
  function mention(p){
    if(p.domainId!==domainId){ctx.tell('请重新选择当前画布上的图片');return;}
    const ref=reference(ctx.scene,p);
    ref.addressAtSend=cardAddress(ctx.scene,p);
    ctx.artist.bind(ref);
  }
  function select(ids){
    ctx.scene.selected=ids;mark();selection();
  }
  function pick(p,multiple=false){
    const id=p.placementId,s=ctx.scene;
    select(multiple?s.selected.includes(id)?s.selected.filter(v=>v!==id):[...s.selected,id]:[id]);
  }
  function clear(){
    if(!ctx.scene.selected.length)return false;
    select([]);return true;
  }
  function selection(){
    const s=ctx.scene;if(!s)return;
    bin.classList.toggle('has-items',!!s.bin?.length);
    bin.title='画布回收站 · '+(s.bin?.length||0)+' 张';
    links.selection();
    const ids=s.selected,activeIds=new Set(ids);
    for(const [key,{node}] of views){
      node.classList.toggle('is-selected',activeIds.has(key));
      node.classList.toggle('is-cut',ctx.transfer.pending(key));
    }
    // The marquee owns this gesture. Keep selection and wire highlights
    // live, but build and measure its toolbar only after release or cancel.
    if(box)return;
    const first=getCard(s,ids[0]);
    if(ids.length<2||!first||!item(first.placementId)||first.containerId&&ids.every(id=>getCard(s,id)?.containerId===first.containerId)){bar.hidden=true;barKey='';return;}
    const image=getVersion(s,first);
    const key=JSON.stringify([ids,ids.map(id=>getCard(s,id)?.domainId),first.activeVersionId,image.score,image.rating,image.grade,image.comment]);
    if(barKey!==key||barCard!==first){
      barCard=first;barKey=key;
      const inside=ids.every(id=>getCard(s,id)?.domainId===domainId);
      bar.replaceChildren(
        ...(inside?[button('@ 引用',run(()=>ctx.artist.attachImages(ids))),
          button('整理',run(()=>arrange(ctx,currentTargets(s,ids),'grid')))]:[]),
        button('创建图片容器 · '+ids.length,createFolder,'ws-primary'));
    }
    bar.hidden=false;paint(camera.state);ctx.queueNotice();
  }
  function cardMenu(p,where){
    const s=ctx.scene,v=getVersion(s,p);
    // A background edit can finish while a context menu is open. In
    // particular, never delete the newer image under an old menu.
    const current=operation=>()=>{
      if(ctx.busy||s!==ctx.scene||getCard(s,p.placementId)!==p||getVersion(s,p)!==v)
        throw Error('图片已变化，请重新选择');
      return operation();
    };
    ctx.popup(where,[
      ['复制',current(()=>ctx.transfer.copy())],
      ['粘贴',current(()=>ctx.transfer.paste({at:{x:p.x,y:p.y},domain:p.domainId}))],
      ['复制编号',current(()=>ctx.transfer.copyNumber(p)),'',cardAddress(s,p)],
      ['@ 引用图片',current(()=>mention(p))],
      ['作品信息',current(()=>pictureInfo(ctx,p))],
      ['编辑提示词',current(()=>editPrompt(ctx,p))],
      ['连接图片',current(()=>links.begin(p.placementId))],
      ...(p.domainId===domainId?[['创建提示词模板',current(()=>editTemplate(ctx,null,p))]]:[]),
      ['移动到图片容器',current(()=>{
        const ids=[...s.selected];
        ctx.popup(where,[
          ['新建图片容器',createFolder],
          ...s.folders.filter(f=>!ids.every(id=>f.ids.includes(id))).map(f=>[f.name,()=>{
            if(ctx.scene!==s||!s.folders.includes(f))throw Error('图片容器已改变');
            change(()=>{moveInto(s,f,ids);fitContainer(s,f);});
          }]),
          ...(p.containerId?[['移出图片容器',()=>change(()=>{for(const id of ids){const card=getCard(s,id);if(card){removeFromGroup(s,card);Object.assign(card,slot(s,card,card.placementId,getVersion(s,card)));}}})]]:[])
        ]);
      })],
      ['存档',null,'','',[['角色档案库',current(()=>ctx.library.archive(p))]]],
      ['另存为',current(()=>ctx.exportImage(p,v.versionId,'choose'))],
      ['移除',current(()=>remove([p.placementId])),'','放入画布回收站，保留原文件'],
      ['删除',current(()=>ctx.trash(p,v.versionId)),'ws-danger','删除这张图，文件移到回收站']
    ],'ws-card-menu');
  }
  function remove(ids=ctx.scene.selected){
    const s=ctx.scene;
    if(ctx.busy||!ids.length)return;
    removePictures(ctx,ids);
    ctx.undoHint('已移入画布回收站');
  }
  function createFolder(){
    const s=ctx.scene;
    const f=change(()=>{const f=makeFolder(s,s.selected);s.selected=[];return f;});
    if(f)rename(f);
  }
  function rename(f){
    ctx.editName(item(f.containerId),f.name,name=>change(()=>f.name=name));
  }
  function frameContainer(f){
    const k=ctx.lens.scale(f),offset=offsetFor(f),area=ctx.artist.canvasArea();
    ctx.center({x:f.x+offset.x+f.width*k/2,y:f.y+offset.y+f.height*k/2},
      {scale:Math.max(.25,Math.min(2,(area.width-80)/(f.width*k),(ctx.bounds.height-104)/(f.height*k)))});
  }
  function folderMenu(f,where){
    ctx.popup(where,[['聚焦图片容器',()=>frameContainer(f)],
      ['@ 引用容器内图片',()=>ctx.artist.attachImages(f.ids)],
      ['存档',null,'','',[['角色档案库',()=>{
        if(!ctx.scene.folders.includes(f))throw Error('图片容器已改变');
        return ctx.library.archive(f);
      }]]],
      ['重命名',()=>rename(f)],['复制编号',()=>ctx.transfer.copyNumber(f),'',cardAddress(ctx.scene,f)],
      ['解散图片容器',()=>change(()=>{dissolve(ctx.scene,f);ctx.scene.selected=[...f.ids];})],
      ['移除整组',()=>{
        if(!ctx.scene.folders.includes(f))throw Error('图片容器已改变');
        remove([...f.ids]);
      },'','移入画布回收站，保留原文件']],'ws-context ws-container-menu');
  }
  function blankMenu(e){
    if(!ctx.scene||ownsInput(e)||e.target.closest('button,[data-canvas-object]'))return;
    e.preventDefault();
    const local=ctx.eventPoint(e),worldPoint=unproject(local,camera.state);
    const domain=domainId,point=worldPoint;
    ctx.popup(local,[['新建提示词模板',()=>editTemplate(ctx)],['提示词模板',()=>templates(ctx)],['画布回收站',()=>openBin(ctx,bin)],['粘贴',()=>ctx.transfer.paste({at:point,domain})],
      ['按编号查找',ctx.jump,'Ctrl+G']],'ws-context');
  }
  function resizeHandle(s,p,v,node){
    const grip=button('',null,'ws-image-grip');
    grip.dataset.canvasObject='resize';
    grip.title='拖动调整图片大小，双击恢复';
    grip.setAttribute('aria-label','调整图片大小，方向键微调，Home 恢复');
    const valid=()=>!ctx.busy&&ctx.scene===s&&!p.containerId&&getCard(s,p.placementId)===p&&getVersion(s,p)===v;
    const apply=next=>{
      if(!valid()||next===imageScale(p.imageScale)){render();return;}
      change(()=>{if(next===1)delete p.imageScale;else p.imageScale=next;});
    };
    grip.ondblclick=()=>apply(1);
    grip.onkeydown=e=>{
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
      const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
      if(!step&&e.key!=='Home')return;
      e.preventDefault();e.stopPropagation();
      apply(step?imageScale(imageScale(p.imageScale)+step*(e.shiftKey ? .5 : .1)):1);
    };
    grip.onpointerdown=e=>{
      if(e.button||!valid())return;
      if(s.selected.length!==1||s.selected[0]!==p.placementId)pick(p);
      const original=p.imageScale,zoom=camera.state.scale*ctx.lens.scale(p);
      const read=d=>resizeScale(v,original,d,zoom);
      gesture(e,{
        start(){camera.cancel();dragging=p;bar.hidden=true;},
        move(d){sizeCard(node,pictureSize(v,read(d)));links.sync();},
        cancel(){stopDrag();render();},
        end(d){stopDrag();if(original===p.imageScale)apply(read(d));else render();}
      });
    };
    return grip;
  }
  function cardNode(p,job,address){
    const s=ctx.scene,v=getVersion(s,p),art=s.artifacts[p.artifactId];
    const node=el('article','ws-card'),frame=el('div','ws-picture');
    node.dataset.canvasObject='image';node.dataset.placement=p.placementId;node.dataset.surface='canvas';
    node.dataset.version=v.versionId;
    if(p.containerId)node.dataset.member=p.containerId;
    if(p.from)node.dataset.origin=p.from;
    node.classList.toggle('ws-stack',art.versions.length>1);
    node.dataset.number=address;
    node.tabIndex=0;node.setAttribute('aria-label',[art.name,address].join(' '));
    const ui=el('div','ws-card-ui'),tools=el('div','ws-card-tools');
    const serial=button(address,()=>mention(p),'ws-serial');
    serial.setAttribute('aria-label','引用 @'+(address)+' · '+art.name);
    const info=button('',run(()=>pictureInfo(ctx,p)),'ws-info');
    info.setAttribute('aria-label','作品信息');info.innerHTML=glyph('作品信息');
    tools.append(serial,...feedbackButtons(ctx,p,v),info,links.port(p.placementId,'left'),links.port(p.placementId,'right'));
    if(!p.containerId)tools.append(resizeHandle(s,p,v,node));
    ui.append(tools);frame.append(thumb(v),ui);node.append(frame);
    function placeTools(){
      const r=node.getBoundingClientRect(),view=viewport.getBoundingClientRect();
      const compact=r.width<52||r.height<80;
      const left=Math.min(view.right-68,Math.max(view.left+6,r.left+r.width/2-31));
      tools.style.setProperty('--dock-x',left-r.left+'px');
      tools.toggleAttribute('data-below',compact&&r.top-view.top<42);
    }
    function track(){
      activeTools={node,place:placeTools};placeTools();
    }
    function forget(){
      if(activeTools?.node===node&&!node.matches(':hover,:focus-within'))activeTools=null;
    }
    node.onpointerenter=node.onfocusin=track;
    node.onpointerleave=node.onfocusout=forget;
    if(job){
      const status=el('div','ws-working',address+' · '+orderLabel(job));
      status.classList.toggle('is-live',underway(job)&&job.state!=='cancelling');
      frame.append(status);markOrder(frame,job);
    }
    node.oncontextmenu=e=>{
      e.preventDefault();e.stopPropagation();
      if(ctx.busy)return;
      node.focus({preventScroll:true});
      if(!s.selected.includes(p.placementId))pick(p);
      cardMenu(p,ctx.eventPoint(e));
    };
    node.onpointerdown=e=>{
      if(ctx.busy||e.button||e.target.closest('button'))return;
      const multi=e.shiftKey||e.ctrlKey||e.metaKey;
      if(!s.selected.includes(p.placementId)||multi)pick(p,multi);
      drag(e,p,false);
    };
    node.ondblclick=e=>{if(!ctx.busy&&!e.target.closest('button'))ctx.viewer.open(p);};
    node.onkeydown=e=>{if(e.key==='Enter'&&e.target===node){e.preventDefault();ctx.viewer.open(p);}};
    return node;
  }
  let committedPreview=null;
  function folderGrip(f,node,axis){
    const grip=button('',null,'ws-folder-grip');
    grip.dataset.axis=axis;
    grip.title=({both:'调整容器大小',x:'调整宽度',y:'调整高度'})[axis]+' · 双击自动排版';
    if(axis!=='both')grip.tabIndex=-1;
    grip.setAttribute('aria-label',grip.title+'，方向键微调，Home 恢复');
    grip.dataset.canvasObject='resize';
    const s=ctx.scene,valid=()=>!ctx.busy&&s===ctx.scene&&getGroup(s,f.containerId)===f;
    const commit=next=>{
      if(!valid()){render();return;}
      change(()=>{if(next)f.size=next;else delete f.size;layoutFolder(s,f);});
    };
    grip.ondblclick=e=>{e.stopPropagation();commit(null);};
    grip.onkeydown=e=>{
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!d&&e.key!=='Home')return;
      e.stopPropagation();e.preventDefault();
      const step=e.shiftKey?48:12;
      commit(d?containerSize(f.width+d[0]*step,f.height+d[1]*step):null);
      item(f.containerId)?.querySelector('.ws-folder-grip')?.focus({preventScroll:true});
    };
    grip.onpointerdown=e=>{
      if(e.button||!valid())return;
      const k=ctx.lens.scale(f),zoom=camera.state.scale*k,w=f.width,h=f.height;
      const read=(d,ev)=>{
        const dx=d.x/zoom,dy=d.y/zoom;
        if(axis==='x')return containerSize(w+dx,h);
        if(axis==='y')return containerSize(w,h+dy);
        if(ev.shiftKey){
          const factor=1+(Math.abs(dx)>Math.abs(dy)?dx/w:dy/h);
          return containerSize(w*factor,h*factor);
        }
        return containerSize(w+dx,h+dy);
      };
      let frame=0;
      function reset(){cancelAnimationFrame(frame);stopDrag();node.classList.remove('is-sizing');}
      gesture(e,{
        start(){camera.cancel();dragging=f;bar.hidden=true;node.classList.add('is-sizing');},
        move(d,ev){
          cancelAnimationFrame(frame);
          frame=requestAnimationFrame(()=>{
            if(!valid())return;
            const grid=folderGrid(s,f,read(d,ev));
            node.style.width=grid.width+'px';node.style.height=grid.height+'px';
            grid.members.forEach((p,i)=>{
              const ref=views.get(p.placementId);if(!ref)return;
              const tile=grid.tiles[i],unit=ctx.lens.scale(p);
              sizeCard(ref.node,tile);
              const dx=(f.x+tile.x*k-p.x-ref.offset.x)/unit,dy=(f.y+tile.y*k-p.y-ref.offset.y)/unit;
              ref.node.style.transform='translate('+dx+'px,'+dy+'px)';
            });
            links.sync();
          });
        },
        cancel(){reset();node.style.width=w+'px';node.style.height=h+'px';render();},
        end(d,ev){
          reset();
          // The pointer has already shown the final mosaic. Replaying the old
          // rectangle on release makes all members jump backwards for a frame.
          committedPreview=f.containerId;
          try{commit(read(d,ev));}finally{committedPreview=null;}
        }
      });
    };
    return grip;
  }
  function folderNode(f){
    const node=el('section','ws-folder is-open');
    node.dataset.canvasObject='folder';node.dataset.folder=f.containerId;node.dataset.surface='canvas';
    const title=el('div','ws-folder-title');
    const more=button('',()=>folderMenu(f,more),'ws-folder-menu');
    more.setAttribute('aria-label','图片容器菜单');more.setAttribute('aria-haspopup','menu');
    more.innerHTML='<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/></svg>';
    node.dataset.number=cardAddress(ctx.scene,f);
    title.append(el('span','ws-container-number',node.dataset.number),el('b','',f.name),el('small','',f.ids.length+' 张'),more);
    title.title=f.name+' · '+node.dataset.number+' · 单击聚焦，滚轮缩放，双击居中';
    node.style.width=f.width+'px';node.style.height=f.height+'px';
    const controls=el('div','ws-folder-ui');
    controls.append(title,links.port(f.containerId,'left'),links.port(f.containerId,'right'),
      ...['both','x','y'].map(axis=>folderGrip(f,node,axis)));
    node.append(controls);node.tabIndex=0;
    node.setAttribute('aria-label','图片容器 '+f.name+'，'+f.ids.length+' 张，回车居中');
    node.onpointerdown=e=>{
      if(ctx.busy||e.button||e.target.closest('button'))return;
      clear();node.focus({preventScroll:true});drag(e,f,true);
    };
    node.ondblclick=e=>{if(!e.target.closest('button'))frameContainer(f);};
    node.oncontextmenu=e=>{
      e.preventDefault();e.stopPropagation();
      if(!ctx.busy&&(title.contains(e.target)||!e.clientX&&!e.clientY))folderMenu(f,ctx.eventPoint(e));
    };
    node.onkeydown=e=>{if(e.key==='Enter'&&e.target===node){e.preventDefault();frameContainer(f);}};
    return node;
  }
  function offsetFor(obj){
    const group=obj.artifactId&&getGroup(ctx.scene,obj.containerId);
    const extra=group?ctx.lens.memberOffset(obj,group):{x:0,y:0};
    return extra;
  }
  // Keep the visible part of a wire when only its far endpoint is culled.
  // This reads the same lens and placement as present(), without mounting
  // an offscreen image or asking for another preview.
  function projectedCard(p){
    const shift=offsetFor(p),k=ctx.lens.scale(p),size=cardSize(ctx.scene,p);
    const w=size.width*k,h=size.height*k;
    return {x:p.x+shift.x+w/2,y:p.y+shift.y+h/2,w,h,member:p.ids?undefined:p.containerId,folder:p.ids?p.containerId:undefined,number:cardAddress(ctx.scene,p)};
  }
  function region({x,y,scale},margin){
    return {left:(-x-margin)/scale,top:(-y-margin)/scale,
      right:(ctx.bounds.width-x+margin)/scale,bottom:(ctx.bounds.height-y+margin)/scale};
  }
  function outside(o,key,focused){
    if(!coverage||key===focused||key===ctx.scene.selected[0])return false;
    const shift=offsetFor(o),x=o.x+shift.x,y=o.y+shift.y;
    if(x>coverage.right||y>coverage.bottom)return true;
    const {width,height}=cardSize(ctx.scene,o);
    const k=ctx.lens.scale(o);
    return x+width*k<coverage.left||y+height*k<coverage.top;
  }
  function projectView(v){
    const k=ctx.lens.scale(v.obj),style=v.node.style;
    style.setProperty?.('--ws-local',String(k));
    style.transformOrigin='0 0';
    style.scale=k===1?'':String(k);
    style.translate=v.offset.x+'px '+v.offset.y+'px';
  }
  function zoomLocal(card){
    if(card?.containerId&&!card.artifactId){
      clearTimeout(lensTimer);world.dataset.groupZoom='';
      lensTimer=setTimeout(()=>delete world.dataset.groupZoom,180);
      render();return;
    }else if(card){
      const v=views.get(card.placementId);
      if(v)projectView(v);
    }else if(coverage)render();
    else for(const v of views.values())if(v.obj.domainId){
      v.offset=offsetFor(v.obj);projectView(v);
    }
    links.sync(180);refine();map.refresh();paint(camera.state);
  }
  function present(key,obj,identity,build){
    const old=views.get(key),prev=old?.geometry;
    const node=old?.identity===identity&&(obj===old.obj||old.node.classList.contains?.('ws-queue'))?old.node:build();
    if(node!==old?.node){
      if(old?.node.classList.contains?.('ws-queue')&&obj.artifactId){
        const img=node.querySelector('img');
        img?.addEventListener('load',()=>{
          if(!img.isConnected||ctx.doc.body.classList.contains('reduce-motion')||ctx.win.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
          img.animate([{opacity:0,filter:'blur(5px)'},{opacity:1,filter:'none'}],{duration:300,easing:'ease-out'});
        },{once:true});
      }
      if(old)release(old.node);
    }
    // The outline marks membership. Bound and free works share
    // the same world origin, camera, culling and hit tests.
    if(node.parentElement!==world)world.append(node);
    const offset=offsetFor(obj);
    views.set(key,{node,obj,identity,offset,stamp});
    if(obj.artifactId)sizeCard(node,cardSize(ctx.scene,obj));
    position(node,obj.x,obj.y);projectView(views.get(key));
    if(!obj.artifactId&&!obj.containerId)return;
    const geometry={x:obj.x,y:obj.y,w:parseFloat(node.style.width),h:parseFloat(node.style.height)};
    views.get(key).geometry=geometry;
    if(!prev||committedPreview&&committedPreview===obj.containerId||!node.animate||ctx.doc.body?.classList.contains('reduce-motion')||ctx.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    // Animate reflow only, never replay an ordinary drag from the old origin.
    if(Math.abs(prev.w-geometry.w)>.1||Math.abs(prev.h-geometry.h)>.1){
      const k=ctx.lens.scale(obj);
      const from='translate('+((prev.x-obj.x)/k)+'px,'+((prev.y-obj.y)/k)+'px) scale('+(prev.w/geometry.w)+','+(prev.h/geometry.h)+')';
      node.animate([{transform:from},{transform:'none'}],{duration:190,easing:'cubic-bezier(.2,.75,.23,1)'});
    }
  }
  function render(){
    const s=ctx.scene;
    if(!s||ctx.suspended||dragging)return;
    stamp++;
    // Preserve the model and keyboard owner even when cards are unmounted.
    // Extra margin keeps most pan frames to a single world transform.
    const focused=ctx.doc.activeElement?.closest('.ws-card,.ws-folder');
    const focusId=focused?.dataset.placement||focused?.dataset.folder;
    coverage=s.placements.length+s.folders.length>96?region(camera.state,440):null;
    const displayed=()=>true;
    const live=new Map();
    for(const j of s.jobs)if(visibleJob(s,j))live.set(j.placementId,j);
    for(const f of s.folders){
      if(!displayed(f)||outside(f,f.containerId,focusId))continue;
      const signature=JSON.stringify([f.serial,f.name,f.ids.length,f.coordRef,f.domainId,f.width,f.height]);
      present(f.containerId,f,signature,()=>folderNode(f));
    }
    for(const p of s.placements){
      if(!displayed(p)||outside(p,p.placementId,focusId))continue;
      const a=s.artifacts[p.artifactId],j=live.get(p.placementId);
      // Identity includes the origin marker and pending revision.
      const address=cardAddress(s,p);
      const {grade,rating,comment}=getVersion(s,p);
      const signature=JSON.stringify([grade,rating,comment,p.activeVersionId,p.pinnedVersionId,p.from,p.containerId,address,p.domainId,a.name,a.versions.length,a.adoptedVersionId,!!getVersion(s,p)?.promptDraft,j?.state]);
      present(p.placementId,p,signature,()=>cardNode(p,j,address));
    }
    for(const j of live.values()){
      if(j.reference&&!j.independent)continue;
      const point=resultPoint(s,j),size=drawingFrame(j.size);
      if(!point||outside({...point,...size},j.id,focusId))continue;
      const code=jobNumber(s,j);
      present(j.placementId||j.id,{...point,...size},j.state+code+j.size,()=>{
        const tile=el('div','ws-card ws-queue');
        markOrder(tile,j);
        tile.dataset.canvasObject='drawing';tile.dataset.number=code;
        tile.style.width=size.width+'px';tile.style.height=size.height+'px';
        tile.classList.toggle('is-live',underway(j)&&j.state!=='cancelling');
        const dimensions=j.size?.replace('x',' × ')||'自动尺寸';
        tile.append(el('b','ws-job-number',code),el('span','ws-queue-label',orderLabel(j)),el('small','',dimensions));
        tile.setAttribute('role','status');tile.dataset.surface='canvas';
        tile.title='拖动调整作品落点';tile.tabIndex=0;
        const commit=next=>{
          if(s===ctx.scene&&moveDrawing(s,j.id,next)){
            ctx.mark();ctx.run(ctx.flush)();ctx.redraw();
          }else render();
        };
        tile.onpointerdown=e=>{
          if(e.button!==0||ctx.busy)return;
          e.stopPropagation();e.preventDefault();
          const origin=resultPoint(s,j),scale=camera.state.scale;
          gesture(e,{
            start(){camera.cancel();dragging=j;bar.hidden=true;tile.classList.add('is-moving');},
            move(d){position(tile,origin.x+d.x/scale,origin.y+d.y/scale);},
            cancel(){stopDrag();render();},
            end(d){stopDrag();commit({x:origin.x+d.x/scale,y:origin.y+d.y/scale});}
          });
        };
        tile.onkeydown=e=>{
          const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
          if(!d||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
          e.preventDefault();e.stopPropagation();
          const origin=resultPoint(s,j),step=e.shiftKey?32:8;
          commit({x:origin.x+d[0]*step,y:origin.y+d[1]*step});
        };
        return tile;
      });
    }
    for(const [id,view] of views)if(view.stamp!==stamp){release(view.node);views.delete(id);}
    links.rebuild();refine();updateTools();map.refresh();selection();
  }
  function paint(state){
    map.paint(state);
    if(zoom!==state.scale){zoom=state.scale;refine();}
    links.paint(state.scale);updateTools();
    if(coverage&&!rebuilding&&!dragging&&!ctx.suspended){
      const r=region(state,86);
      if(r.left<coverage.left||r.top<coverage.top||r.right>coverage.right||r.bottom>coverage.bottom){
        rebuilding=true;
        try{render();}finally{rebuilding=false;}
      }
    }
    if(bar.hidden||dragging||!ctx.scene)return;
    const view=views.get(ctx.scene.selected[0]);
    if(!view)return;
    const {obj,offset}=view,size=cardSize(ctx.scene,obj),k=ctx.lens.scale(obj),half=size.width*k*state.scale/2;
    const r=project({x:obj.x+offset.x+size.width*k/2,y:obj.y+offset.y},state);
    const w=ctx.bounds.width,bottom=r.y+(size.height*k+4)*state.scale;
    const outside=r.x+half<ctx.bounds.left||r.x-half>w||r.y>ctx.bounds.height||bottom<0;
    bar.style.visibility=outside?'hidden':'visible';
    if(outside)return;
    const limit=Math.max(0,Math.floor(w-ctx.bounds.left)-14)+'px';
    if(bar.style.maxWidth!==limit)bar.style.maxWidth=limit;
    // Keep the contextual actions inside the artboard whenever they fit.
    // The bar remains at screen size even when the room is zoomed out.
    const offsetRect=overlay.getBoundingClientRect(),edges=[];
    for(const node of [...fixed,ctx.artist.chat]){
      if(!node?.isConnected||node.inert)continue;
      const rect=node.getBoundingClientRect();
      if(rect.width&&rect.height)edges.push({x:rect.x-offsetRect.x,y:rect.y-offsetRect.y,width:rect.width,height:rect.height});
    }
    const rect=bar.getBoundingClientRect();
    const pos=toolbarPoint({x:r.x-half,y:r.y,width:half*2,height:bottom-r.y},rect,{width:w,height:ctx.bounds.height},edges);
    if(bar.style.left!==pos.x+'px'||bar.style.top!==pos.y+'px')position(bar,pos.x,pos.y);
  }
  function highlight(p){
    const node=item(p.placementId);
    if(!node)return;
    node.classList.remove('is-target');void node.offsetWidth;node.classList.add('is-target');
    setTimeout(()=>node.classList.remove('is-target'),1200);
  }
  function stopDrag(){
    ctx.artist.chat?.removeAttribute('data-reference-drop');
    if(snap)item(snap.containerId||snap.placementId)?.classList.remove('is-drop');
    dragging=null;snap=null;delay=null;
    for(const {node} of views.values()){node.classList.remove('is-moving');node.style.transform='';}
  }
  function drag(e,obj,isFolder){
    const s=ctx.scene,scale=camera.state.scale;
    const ids=isFolder?[obj.containerId,...obj.ids]:[...s.selected];
    const nodes=ids.map(item).filter(Boolean);
    const origins=new Map();
    for(const id of ids){
      const v=views.get(id),p=v?.obj||getCard(s,id);
      if(p)origins.set(id,{x:p.x+(v?.offset.x||0),y:p.y+(v?.offset.y||0)});
    }
    const hit=ev=>unproject(ctx.eventPoint(ev),camera.state);
    // Captured pointer events still target the card. Test the transformed
    // studio bounds instead, without letting the card consume its own drop.
    const chat=ctx.artist.chat;
    const overChat=ev=>{
      if(!chat?.isConnected||chat.inert)return false;
      const r=chat.getBoundingClientRect();
      return ev.clientX>=r.left&&ev.clientX<r.right&&ev.clientY>=r.top&&ev.clientY<r.bottom;
    };
    function over(ev){
      if(isFolder)return;
      const p=s.folders.length?hit(ev):null;
      const folder=s.folders.find(f=>{
        const v=views.get(f.containerId);if(!v)return false;
        const k=ctx.lens.scale(f),x=(p.x-f.x-v.offset.x)/k,y=(p.y-f.y-v.offset.y)/k;
        return x>=0&&y>=0&&x<=(f.width)&&y<=(f.height);
      });
      const target=folder||s.placements.find(card=>{
        if(card.containerId||origins.has(card.placementId))return false;
        const view=views.get(card.placementId);if(!view)return false;
        const r=view.node.getBoundingClientRect();
        return ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom;
      });
      if(delay?.target===target&&(!target||Math.hypot(delay.x-ev.clientX,delay.y-ev.clientY)<=12))return;
      if(snap)item(snap.containerId||snap.placementId)?.classList.remove('is-drop');
      snap=null;
      delay={target,x:ev.clientX,y:ev.clientY};
      if(target){
        const highlight=()=>{snap=target;item(target.containerId||target.placementId)?.classList.add('is-drop');};
        highlight();
      }
    }
    gesture(e,{
      // A press may start a multi-selection drag. Only a confirmed tap narrows the selection.
      tap(){if(!isFolder&&s===ctx.scene&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&s.selected.length>1)pick(obj);},
      start(){camera.cancel();dragging=obj;bar.hidden=true;nodes.forEach(node=>node.classList.add('is-moving'));},
      move(d,ev){
        // Only stationary cards are drop targets. Read their current bounds
        // and the chat bounds before writing this frame's translations.
        const single=chat&&!isFolder&&ids.length===1,referenceDrop=single&&overChat(ev);
        over(ev);
        if(single)chat.toggleAttribute('data-reference-drop',referenceDrop);
        for(const node of nodes){
          const k=scale*(Number(node.style.scale)||1);
          node.style.transform='translate('+d.x/k+'px,'+d.y/k+'px)';
        }
        links.sync();
      },
      end(d,ev){
        over(ev);
        const into=snap;stopDrag();
        if(s!==ctx.scene)return;
        if(overChat(ev)){
          if(!isFolder&&ids.length===1)mention(obj);
          else ctx.tell('一次拖入一张作品作为参考图');
          render();return;
        }
        const destination=domainId,dx=d.x/scale,dy=d.y/scale;
        // Detaching one member may reflow its siblings. Always use the exact
        // screen origin captured for each selected object at pointer down.
        const apply=p=>{
          const origin=origins.get(p.placementId||p.containerId);
          if(origin){p.x=origin.x+dx;p.y=origin.y+dy;p.domainId=destination;}
        };
        change(()=>{
          if(isFolder){apply(obj);layoutFolder(s,obj);}
          else if(into?.artifactId){
            makeFolder(s,[into.placementId,...ids],'图片容器 '+(s.folders.length+1));s.selected=[];
          }
          else if(into){moveInto(s,into,ids);fitContainer(s,into);s.selected=[];}
          else for(const id of ids){
            const p=getCard(s,id);
            if(p){removeFromGroup(s,p);apply(p);}
          }
        });
      },cancel(){stopDrag();redraw();}
    });
  }
  viewport.addEventListener('contextmenu',blankMenu,{signal});
  viewport.addEventListener('pointerdown',e=>{
    if(links.intercept(e)||!e.shiftKey||e.button||!ctx.scene||ownsInput(e)||e.target.closest('button,[data-canvas-object]'))return;
    const start=ctx.eventPoint(e),s=ctx.scene,original=s.selected.slice();
    const done=()=>{box?.remove();box=null;selection();};
    gesture(e,{
      start(){camera.cancel();bar.hidden=true;box=el('div','ws-select-box');overlay.append(box);},
      move(d){
        const x=Math.min(start.x,start.x+d.x),y=Math.min(start.y,start.y+d.y);
        position(box,x,y);box.style.width=Math.abs(d.x)+'px';box.style.height=Math.abs(d.y)+'px';
        const a=unproject({x,y},camera.state),b=unproject({x:x+Math.abs(d.x),y:y+Math.abs(d.y)},camera.state);
        const picked=s.placements.filter(p=>{
          const offset=views.get(p.placementId)?.offset;if(!offset)return false;
          const {width,pictureHeight}=cardSize(s,p);
          const k=ctx.lens.scale(p);
          return p.x+offset.x<b.x&&p.x+offset.x+width*k>a.x&&p.y+offset.y<b.y&&p.y+offset.y+pictureHeight*k>a.y;
        }).map(p=>p.placementId);
        if(picked.length===s.selected.length&&picked.every((id,i)=>id===s.selected[i]))return;
        s.selected=picked;
        selection();
      },
      cancel(){if(ctx.scene===s)s.selected=original;done();},end(){done();mark();}
    });
  },{signal,capture:true});
  function suspend(){
    clearTimeout(settle);wanted.clear();map.close();clearTimeout(lensTimer);delete world.dataset.groupZoom;
    links.close();activeTools=null;
    if(toolFrame){cancelAnimationFrame(toolFrame);toolFrame=0;}
    for(const panel of ctx.overlay.querySelectorAll('dialog.ws-library,dialog.ws-feedback-editor'))panel.close();
    stopDrag();box?.remove();box=null;
    // A hidden view may not receive an intersection event on resume.
    // Re-observe fresh thumbnails, including small scenes and in-flight loads.
    for(const v of views.values())release(v.node);
    views.clear();pending.clear();coverage=null;cache.clear();cacheSize=0;bar.hidden=true;barKey='';barCard=null;bar.replaceChildren();
  }
  function reset(){suspend();observe.disconnect();for(const v of views.values())v.node.remove();views.clear();cache.clear();cacheSize=0;pending.clear();outstanding.clear();coverage=null;bar.hidden=true;barKey='';}
  return {selection,clear,paint,render,frameContainer,highlight,remove,reset,suspend,item,offsetFor,zoomLocal,cancelLink:links.cancel,
    get moving(){return !!dragging;}};

}
