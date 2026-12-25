// AI-NODE: workspace.original | 作品原版 | .ws-viewer | studio.viewer
// AI-CHAIN: workspace.original -> workspace.receipt | 复核指定版本归属 | studio | studio.viewer
// AI-CHAIN: workspace.original -> hub.knowledge | 交付依据与验证条目 | center | center.map
// AI-CHAIN: workspace.canvas -> lib.os-window | Singleton original and comparison window under the app bar.
import {OSWindowShell} from '../../../../中枢/UI/os-window-shell.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';
import {el,button,position,sizeOf} from './elements.mjs';
import {cardAddress} from './address.mjs';
import {getVersion} from './scene.mjs';
import {compareMode,fitImage,panImage,zoomImage} from './comparison.mjs';
import {gesture} from './gesture.mjs';

const origin=()=>({u:.5,v:.5,zoom:1});
export function createViewer(ctx){
  const {root,viewport,request,win,run}=ctx;
  let shell,stage,footer,title,scale,modeButton,split,p,primary,baseline,art,compare=false,holding=false;
  let pose=origin(),mode,slides=[],epoch=0,pct=50;
  const resize=new ResizeObserver(()=>{
    if(!shell)return;
    const kind=compareMode(viewport.clientWidth,win.devicePixelRatio);
    if(kind!==mode){mode=kind;draw();}else paint();
  });
  function paint(){
    if(!shell)return;
    const wipe=compare&&mode==='wipe';
    // Keep the current image visible until the first comparison frame is ready.
    const showOther=holding&&slides[0]?.img.naturalWidth>0;
    for(const slide of slides){
      const view=sizeOf(slide.panel);
      const rect=slide.rect=fitImage(view,slide.version,pose);
      slide.img.style.width=rect.width+'px';slide.img.style.height=rect.height+'px';position(slide.img,rect.x,rect.y);
      slide.panel.style.clipPath=wipe&&slide.version===primary?'inset(0 0 0 '+pct+'%)':'';
      const current=slide.version===primary;
      if((current||compare||holding)&&!slide.requested)load(slide);
      slide.panel.style.visibility=!compare&&(showOther?current:!current)?'hidden':'';
    }
    scale.textContent=Math.round(pose.zoom*100)+'%';
    if(split){split.value=pct;stage.style.setProperty('--ws-split',pct+'%');}
  }
  function panel(version){
    const host=el('div','ws-pane'),img=el('img','ws-full');
    const meta=el('small','ws-description',version.width+'×'+version.height+
      (p?'   '+cardAddress(ctx.scene,p):''));
    meta.hidden=!compare;
    img.draggable=false;img.alt=version.name||'';host.append(img,meta);
    const slide={panel:host,version,img,meta};
    host.onwheel=e=>{
      e.preventDefault();e.stopPropagation();
      if(!slide.rect?.width)return;
      const b=host.getBoundingClientRect();
      pose=zoomImage(pose,slide.rect,{x:e.clientX-b.x,y:e.clientY-b.y},Math.exp(-Math.max(-400,Math.min(400,e.deltaY))*.0018));
      paint();
    };
    host.onpointerdown=e=>{
      const initial=pose;
      gesture(e,{move:d=>{pose=panImage(initial,slide.rect,d);paint();}});
    };
    host.ondblclick=()=>{pose=origin();paint();};
    return slide;
  }
  // Double-click loads one original. Ask for a second full-resolution image
  // only on an explicit comparison, and reuse both across resizes and toggles.
  function load(slide){
    const ticket=epoch;
    slide.requested=true;
    request('preview',{file:slide.version.file,full:true}).then(data=>{
      if(ticket!==epoch||!slide.img.isConnected)return;
      slide.img.onload=()=>{if(ticket===epoch&&holding)paint();};
      slide.img.src=data.url;
    }).catch(e=>{if(ticket===epoch)ctx.tell(e);});
  }
  function draw(){
    if(!shell)return;
    const versions=baseline&&baseline!==primary?[baseline,primary]:[primary];
    slides=versions.map(v=>slides.find(row=>row.version===v)||panel(v));
    for(const {meta} of slides)meta.hidden=!compare;
    split=null;
    stage.dataset.mode=compare?mode:'single';
    stage.replaceChildren(...slides.map(v=>v.panel));
    if(compare&&mode==='wipe'){
      const divider=el('span','ws-divider');
      split=el('input','ws-divider-input');split.type='range';split.min='0';split.max='100';
      split.setAttribute('aria-label','调整版本分界');split.value=pct;
      split.oninput=()=>{pct=Number(split.value);paint();};
      stage.append(divider,split);
    }
    update();paint();
  }
  function update(){
    if(!shell)return;
    title.textContent=art?.name||primary.name||'查看作品';
    modeButton.hidden=!baseline;modeButton.textContent=compare?'退出对比':'对比';
  }
  function toggle(){if(!baseline)return;compare=!compare;holding=false;draw();}
  function show(){
    const closeButton=button('×',()=>close(),'ws-window-close');closeButton.setAttribute('aria-label','关闭大图');
    shell=OSWindowShell({parent:root,label:'查看作品',modal:true,restore:viewport,requestClose:()=>close(),
      className:'ws-viewer ws-glass',reduced:()=>!motionAllowed(ctx.doc)});
    const header=el('header','ws-viewer-head');title=el('strong');
    scale=button('100%',()=>{pose=origin();paint();},'ws-ratio');scale.title='恢复适合窗口的比例';
    modeButton=button('',toggle,'ws-compare');modeButton.title='按住空格或反斜杠快速对比';
    header.append(title,scale,modeButton,closeButton);
    stage=el('div','ws-stage');footer=el('footer','ws-controls');
    footer.append(button('另存为',run(()=>ctx.exportImage(p,primary.versionId,'choose',primary)),'ws-primary ws-export-as'));
    shell.frame.append(header,stage,footer);
    mode=compareMode(viewport.clientWidth,win.devicePixelRatio);draw();resize.observe(stage);
    shell.show(p&&ctx.gallery.item(p.placementId));
  }
  function preview(media){
    close(false);primary={...media,versionId:'v1'};show();
  }
  function open(card,id=card.activeVersionId,paired=false){
    close(false);p=card;art=ctx.scene.artifacts[p.artifactId];primary=getVersion(ctx.scene,p,id);
    if(!primary)return;
    const other=p.activeVersionId!==id?p.activeVersionId:primary.parentVersionId;
    baseline=art.versions.find(v=>v.versionId===other)||art.versions.find(v=>v!==primary);
    compare=!!(paired&&baseline);show();
  }
  function close(focus=true){
    resize.disconnect();++epoch;shell?.destroy(focus);shell=null;
    stage=footer=title=scale=modeButton=split=p=primary=baseline=art=null;
    compare=holding=false;pose=origin();slides=[];pct=50;
  }
  function escape(){
    if(!shell)return false;
    if(compare)toggle();else close();
    return true;
  }
  function key(e){
    if(e.key===' '&&e.target?.closest?.('button,input'))return false;
    if(e.key==='+'||e.key==='='||e.key==='-'){
      if(e.ctrlKey||e.metaKey||e.altKey)return false;
      const rect=slides.at(-1)?.rect;
      if(!rect?.width||!rect?.height)return true;
      pose=zoomImage(pose,rect,{x:rect.x+rect.width*pose.u,y:rect.y+rect.height*pose.v},e.key==='-' ? .8 : 1.25);
      paint();return true;
    }
    if(e.key===' '||e.key==='\\'){
      if(!compare&&baseline&&!holding){holding=true;paint();}return true;
    }
    if(e.key==='0'){pose=origin();paint();return true;}
    return false;
  }
  function release(){if(holding){holding=false;paint();}}
  win.addEventListener('keyup',e=>{if(e.key===' '||e.key==='\\')release();},{signal:ctx.signal});
  win.addEventListener('blur',release,{signal:ctx.signal});
  return {open,preview,close,update,escape,key,get visible(){return !!shell;},
    suspend(){release();shell?.suspend();},resume(){shell?.resume();}};
}
