// AI-CHAIN: os.matrix -> workspace.canvas | 工作电脑与项目工作区 | workspace | workspace.computer
// AI-CHAIN: workspace.canvas -> desktop.ipc | One camera and one serial scene writer per project.
import {frameBounds,unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {keepInside} from '../../../../中枢/UI/spatial-domain.mjs';
import {button,el,position,sizeOf,ownsInput} from './elements.mjs';
import {domainId,createScene,layoutFolder,sceneHistory,cardSize,getCard,getGroup,getVersion,reference,resolveReference,acceptResult} from './scene.mjs';
import {createArtist} from './artist.mjs';
import {createGallery} from './gallery.mjs';
import {positionNotice} from './toolbar-point.mjs';
import {createViewer} from './viewer.mjs';
import {commitCut,createTransfer} from './transfer.mjs';
import {ensureNumbers,cardAddress} from './address.mjs';
import {copyFrame,createWorkspaceLens} from './work-area.mjs';
import {cancelGesture} from './gesture.mjs';
import {createCharacters} from './characters.mjs';
import {glyph} from './workspace-icons.mjs';
import {refsOf,referenceImage} from './image-workflow.mjs';

export function createBoard(env){
  const {api,root,signal,viewport,overlay,doc,win,camera,center,active,selectProject}=env;
  const note=el('div','ws-note ws-glass');
  note.hidden=true;note.setAttribute('role','status');root.append(note);
  let timer,saveTimer,loading=false,suspended=true,revision=0,dirty=0,saved=0,writing,history,menu,scene;
  let notePending=false,placementRevision=0;
  function announcePlacement(written){
    if(placementRevision&&written>=placementRevision){
      placementRevision=0;
      doc.dispatchEvent(new win.CustomEvent('aieyra:canvas-saved',{detail:{projectId:scene.projectId}}));
    }
  }
  function queueNotice(){
    if(note.hidden||notePending)return;
    notePending=true;
    queueMicrotask(()=>{
      notePending=false;
      if(!signal.aborted&&!suspended&&!note.hidden)positionNotice(note,root,viewer.visible);
    });
  }
  let editHint=false;
  function tell(msg,title,action){
    editHint=false;
    clearTimeout(timer);note.hidden=false;note.title='';
    note.replaceChildren(el('span','',msg?.message||String(msg)));
    if(action)note.append(button(title,()=>{note.hidden=true;action();}));
    queueNotice();
    timer=setTimeout(()=>note.hidden=true,action?7400:3800);
  }
  function undoHint(message){
    tell(message+'，Ctrl+Z 可撤销');
    editHint=true;
  }
  function wireRemoved(count){
    const owner=history,edit=history.latestEdit;
    tell(count===1?'连线已断开':'已断开此点的 '+count+' 条线','撤销',()=>{
      // Late clicks may not undo an unrelated edit or another project.
      if(!edit||loading||suspended||owner!==history||history.latestEdit!==edit)return;
      restoreEdit(true);
      viewport.focus({preventScroll:true});
    });
    editHint=true;
  }
  function clearUndoHint(){
    if(editHint){note.hidden=true;editHint=false;clearTimeout(timer);}
  }
  const run=fn=>(...args)=>{try{Promise.resolve(fn(...args)).catch(tell);}catch(e){tell(e);}};
  let backupPending=false,requests=0;
  async function request(action,p={}){
    let result;
    requests++;
    const projectId=scene?.projectId;
    try{result=await api.workspaceCanvas({projectId,...p,action});}
    finally{
      requests--;
      if(projectId&&['iris_turn','iris_submit','iris_review','recover','cancel'].includes(action))
        doc.dispatchEvent(new win.CustomEvent('iris-usage-change',{detail:{projectId}}));
    }
    if(!result?.ok)throw Error(result?.error?.message||result?.error||'工作区暂不可用');
    if(action==='save'){
      if(result.value.backupPending&&!backupPending)tell('画布已保存，未能更新恢复记录。请检查可用空间');
      backupPending=!!result.value.backupPending;
    }
    return result.value;
  }
  function mark(){
    if(!scene)return;
    ++dirty;clearTimeout(saveTimer);saveTimer=setTimeout(run(flush),280);
  }
  async function flush(){
    clearTimeout(saveTimer);
    if(writing){try{await writing;}catch{}}
    if(!scene||saved===dirty)return;
    if(writing)return flush();
    writing=(async()=>{
      while(saved<dirty){
        const nonce=dirty,copy=structuredClone({...scene,jobs:[]});
        // Orders have a separate journal. Never restore stale runtime progress over a receipt.
        const result=await request('save',{scene:copy,revision});
        revision=result.revision;saved=nonce;announcePlacement(nonce);
      }
    })();
    try{await writing;}finally{writing=null;}
  }
  let returnFocus,submenu,owner,leave;
  function fold(restore=false){
    clearTimeout(leave);
    if(!submenu)return false;
    submenu.remove();submenu=null;
    owner.setAttribute('aria-expanded','false');
    if(restore)owner.focus({preventScroll:true});
    owner=null;return true;
  }
  function dismiss(restore=false){
    if(!menu)return false;
    const target=returnFocus;
    fold();menu.onDismiss?.();menu.remove();menu=null;returnFocus=null;
    if(restore&&active())(target?.isConnected?target:viewport).focus({preventScroll:true});
    return true;
  }
  function popup(where,content,cls='',bindMenu){
    if(bindMenu&&menu?.trigger===where){dismiss(true);return;}
    dismiss();
    const box=el('div','ws-menu ws-glass '+cls);menu=box;
    const canvasMenu=cls.includes('ws-context')||cls.includes('ws-card-menu');
    returnFocus=where?.focus?where:canvasMenu&&ownsInput({target:doc.activeElement})?viewport:doc.activeElement;
    box.setAttribute('role','menu');box.dataset.canvasInput='';
    const r=viewport.getBoundingClientRect(),a=where.getBoundingClientRect?.();
    const point=a?{x:a.left-r.left,y:a.bottom-r.top+6}:where;
    // clientWidth loses the scrollbar and borders on long model lists.
    const menuSize=node=>({width:node.offsetWidth,height:node.offsetHeight});
    const focusItem=item=>{if(item){item.focus({preventScroll:true});item.scrollIntoView({block:'nearest'});}};
    function populate(panel,rows){
      for(const row of rows){
        if(row instanceof win.Node){panel.append(row);continue;}
        const [label,fn,style,hint,children]=row;
        const b=button(label,run(()=>{if(children)return expand(true);dismiss(true);return fn();}),style);
        b.setAttribute('role','menuitem');if(hint)b.title=hint;
        if(cls.includes('ws-context')||cls.includes('ws-card-menu')){
          const icon=el('span','ws-menu-icon');icon.innerHTML=glyph(label);b.prepend(icon);
          if(['作品信息','存档','移除','重命名','解散图片容器'].includes(label))b.classList.add('ws-section');
        }
        function expand(focus){
          clearTimeout(leave);
          if(owner!==b){
            fold();
            const child=el('div','ws-menu ws-glass ws-submenu ws-context');
            child.dataset.canvasInput='';child.setAttribute('role','menu');child.setAttribute('aria-label',label);
            populate(child,children);
            child.onpointerenter=()=>clearTimeout(leave);
            const rect=b.getBoundingClientRect();
            overlay.append(child);submenu=child;owner=b;
            const right=rect.right-r.left+4;
            const pt=keepInside({x:right+child.offsetWidth>r.width-8?rect.left-r.left-child.offsetWidth-4:right,
              y:rect.top-r.top-5},menuSize(child),sizeOf(viewport),8);
            position(child,pt.x,pt.y);b.setAttribute('aria-expanded','true');
          }
          if(focus)focusItem(submenu.querySelector('button'));
        }
        if(children){
          b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');
          b.onpointerenter=()=>expand(false);
          b.onkeydown=e=>{if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();expand(true);}};
        }else if(panel===box){
          b.onpointerenter=()=>{clearTimeout(leave);if(submenu)leave=setTimeout(fold,145);};
        }
        panel.append(b);
      }
      const items=()=>[...panel.querySelectorAll('button:not(:disabled):not([hidden])')];
      panel.addEventListener('keydown',e=>{
        if(e.isComposing||e.target.closest('input,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
        if(panel.getAttribute('role')==='dialog')return;
        if(e.key==='Tab'){dismiss(true);return;}
        if(e.key==='ArrowLeft'&&fold(true)){e.preventDefault();e.stopPropagation();return;}
        if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        if(panel===box)fold();
        const buttons=items(),n=buttons.length,i=buttons.indexOf(doc.activeElement);
        focusItem(buttons[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowDown'?1:-1)+n)%n]);
      });
    }
    populate(box,content);
    overlay.append(box);queueNotice();
    if(bindMenu){
      box.trigger=where;
      where.setAttribute('aria-expanded','true');
      const unbind=bindMenu(box);
      box.onDismiss=()=>{unbind();where.setAttribute('aria-expanded','false');};
      focusItem(box.querySelector('button[aria-checked="true"]:enabled')||box.querySelector('button:enabled'));
      return box;
    }
    if(cls==='ws-recycle-pop'&&a){
      point.x=a.right-r.left-box.offsetWidth;point.y=a.top-r.top-box.offsetHeight-10;
    }else if(a&&point.y+box.offsetHeight>r.height-10&&a.top-r.top>box.offsetHeight)point.y=a.top-r.top-box.offsetHeight-6;
    const {x,y}=keepInside(point,menuSize(box),sizeOf(viewport),8);position(box,x,y);
    if(!box.querySelector('input,textarea'))focusItem(box.querySelector('[aria-checked="true"]:not(:disabled)')||box.querySelector('button:not(:disabled)'));
    return box;
  }
  function editName(where,old,fn){
    const input=el('input','ws-name');input.value=old;input.maxLength=96;input.setAttribute('aria-label','名称');
    const done=run(()=>{const name=input.value.trim();if(name){dismiss();return fn(name);}});
    popup(where,[input,['保存',done]],'ws-name-box');
    input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();done();}};
    input.focus();input.select();
  }
  function redraw(){
    if(!scene||suspended)return;
    if(scene.fullCanvas){
      for(const item of scene.placements)if(!item.domainId)item.domainId=domainId;
      for(const folder of scene.folders)if(!folder.domainId)folder.domainId=domainId;
    }
    scene.selected=scene.selected.filter(id=>!!getCard(scene,id));
    artist.render();gallery.render();library.layout();viewer.update();
  }
  function change(fn){
    if(!scene||loading)return;
    const result=history.edit(fn);clearUndoHint();mark();redraw();
    // Persist objects immediately. Camera easing and text input can keep
    // their own debounce without postponing a move, rename or version change.
    run(flush)();return result;
  }
  function locate(ref,{withSource=false,reveal=false}={}){
    const p=resolveReference(scene,ref);
    if(!p){tell('该作品已移出画布，原引用仍在记录里');return;}
    // Only a deliberate jump may fold chat to reveal the work on narrow
    // screens. A late receipt or an agent action must never take focus.
    if(reveal&&artist.chat&&artist.canvasArea().width<220)artist.collapse();
    const f=getGroup(scene,p.containerId);
    if(f)f.open=true;
    scene.selected=[p.placementId];mark();redraw();
    {
      const yielded=gallery.offsetFor(p),size=cardSize(scene,p);
      const aim={x:p.x+yielded.x+size.width*lens.scale(p)/2,y:p.y+yielded.y+size.pictureHeight*lens.scale(p)/2};
      const {x,y,scale}=camera.state,px=x+aim.x*scale,py=y+aim.y*scale;
      const halfWidth=size.width*lens.scale(p)*scale/2,halfHeight=size.height*lens.scale(p)*scale/2;
      const area=artist.canvasArea(),left=area.left+16,right=area.right-16;
      const bottom=viewport.clientHeight-Math.max(64,(root.querySelector('.ws-nav')?.offsetHeight||0)+28);
      const pair=withSource&&copyFrame(scene,p,lens,{width:right-left,height:bottom-16,scale});
      if(pair){
        center(pair,{anchor:{x:(left+right)/2,y:(bottom+16)/2},scale:pair.scale});
      }else if(scale<.65||scale>1.5||2*halfWidth>right-left||2*halfHeight>bottom-16||
         !p.from&&(px+halfWidth<left||px-halfWidth>right||py+halfHeight<16||py-halfHeight>bottom)){
        center(aim,{anchor:{x:(left+right)/2,y:(bottom+16)/2},
          scale:Math.max(.25,Math.min(1,(right-left)/(size.width*lens.scale(p)),(bottom-16)/(size.height*lens.scale(p))))});
      }else{
        const ax=Math.min(right-halfWidth,Math.max(left+halfWidth,px));
        const ay=Math.min(bottom-halfHeight,Math.max(16+halfHeight,py));
        if(ax!==px||ay!==py)center(aim,{anchor:{x:ax,y:ay}});
      }
    }
    gallery.highlight(p);
    if(ref.versionId!==p.activeVersionId){
      const details=ref.versionId===p.activeVersionId?'':'，原引用 '+ref.versionId+'，现展示 '+p.activeVersionId;
      tell('已定位至 '+cardAddress(scene,p)+details,
        '查看 '+ref.versionId,()=>viewer.open(p,ref.versionId,ref.versionId!==p.activeVersionId));
    }
  }
  function feedback(card,versionId,field,value){
    if(!scene||loading)throw Error('画布更新中，请稍后再评价');
    if(!history.feedback(card,versionId,field,value))return;
    clearUndoHint();mark();redraw();run(flush)();
  }
  async function exportImage(p,id,mode='copy',preview){
    const asset=p?getVersion(scene,p,id):preview,name=p?scene.artifacts[p.artifactId].name:asset.name;
    const result=await request(mode==='copy'?'export':'export_as',
      {file:asset.file,name,versionId:asset.versionId,replace:mode==='replace'});
    if(result.cancelled)return;
    tell(result.retained?'已按原名导出，旧版保留为 '+result.retained:
      result.unchanged?'文件内容相同，已保留 '+result.name:
      (result.renamed?'已另存为 ':'已导出 ')+result.name+(result.renamed?'，原件已保留':''));
    note.title=result.path;
  }
  const received=new Map();
  function resumeUpdates(){
    loading=false;root.removeAttribute('aria-busy');
    const queued=[...received.values()];
    received.clear();
    for(const job of queued)receive({projectId:job.projectId,job});
  }
  // The desktop owns file disposal. Only replace the affected parts of this
  // same scene after a committed reply. Orders arriving meanwhile are queued.
  async function trash(card,versionId){
    if(loading||!scene)return;
    const s=scene,{placementId,artifactId}=card;
    cancelGesture(doc);loading=true;root.setAttribute('aria-busy','true');
    try{
      await flush();
      if(!active()||suspended||scene!==s)return;
      if(getCard(s,placementId)!==card||card.activeVersionId!==versionId)
        throw Error('图片已变化，请重新选择后删除');
      const commit=async()=>{
        const result=await request('trash',{placementId,artifactId,versionId,revision});
        const next=result.scene;
        if(!next||next.projectId!==s.projectId||scene!==s||getCard(next,placementId)||
           !Number.isSafeInteger(result.revision)||result.revision<=revision)
          throw Error('无法核对删除结果，请重新打开画布');
        revision=result.revision;
        for(const key of ['placements','folders','artifacts','placed','selected','links'])s[key]=next[key];
        // Keep live input, camera, order journal and conversation state.
        // An old undo entry must never resurrect a recycled asset.
        history=sceneHistory(s);
        transfer.reset();gallery.reset();
        if(viewer.visible)viewer.close(false);
        if(s.reference&&(s.reference.placementId===placementId||s.reference.related?.some(r=>r.placementId===placementId)||
            s.reference.artifactId===artifactId&&!s.placements.some(p=>p.artifactId===artifactId)))artist.bind(null,false);
        tell(result.shared?'已移除这张图，其他引用仍在使用文件':'已移到回收站');
      };
      const current=writing=commit();
      try{await current;}finally{if(writing===current)writing=null;}
    }finally{resumeUpdates();redraw();}
  }
  async function moveCut(clip,target,valid){
    if(loading||!scene||!valid())return [];
    loading=true;root.setAttribute('aria-busy','true');
    try{
      await flush();
      if(!valid()||!active())return [];
      const save=async(copy,cutSequence)=>{
        const nonce=dirty;
        const result=await request('save',{scene:copy,revision,cutSequence});
        revision=result.revision;saved=nonce;announcePlacement(nonce);
      };
      writing=commitCut(scene,history,clip,target,save,valid);
      try{return await writing;}finally{writing=null;}
    }finally{resumeUpdates();redraw();}
  }
  function receive({projectId,job}){
    if(projectId!==job.projectId)return;
    if(loading){
      const id=projectId+'/'+job.id,previous=received.get(id);
      if(!previous||previous.changed<=job.changed&&(!previous.output||job.output))received.set(id,job);
      return;
    }
    if(projectId!==scene?.projectId||job.projectId!==projectId)return;
    artist.acknowledge(job);
    const i=scene.jobs.findIndex(j=>j.id===job.id),old=scene.jobs[i];
    if(old&&(old.changed>job.changed||old.output&&!job.output))return;
    if(i<0)scene.jobs.push(job);else scene.jobs[i]=job;
    if(job.usage?.length&&(!old||old.state!==job.state||old.changed!==job.changed))
      doc.dispatchEvent(new win.CustomEvent('iris-usage-change',{detail:{projectId}}));
    if((!job.reference||job.independent)&&!scene.placed?.[job.id]&&!scene.reservedNumbers?.[job.id]&&ensureNumbers(scene))mark();
    const p=acceptResult(scene,job);
    if(p){
      if(suspended||!artist.chat)scene.unseen=scene.placed?.[job.id]?.versionId;
      mark();placementRevision=dirty;
    }
    redraw();
    if(suspended&&p)run(flush)();
  }
  const lens=createWorkspaceLens();
  function focusScale(node){
    if(!scene)return null;
    const subject=node.dataset.folder?getGroup(scene,node.dataset.folder):getCard(scene,node.dataset.placement);
    return subject?lens.local(subject):null;
  }
  function zoomLocal(node,factor){
    if(!scene||loading||gallery.moving||artist.moving)return;
    const id=node.dataset.placement||node.dataset.folder,card=node.dataset.folder?getGroup(scene,id):id&&getCard(scene,id);
    if(id&&!card)return;
    camera.cancel();
    lens.zoom(card,factor);
    gallery.zoomLocal(card);
  }
  function resetLocal(){
    lens.reset();
    if(scene&&!suspended)redraw();
  }
  const ctx={...env,lens,get scene(){return scene;},get suspended(){return suspended;},get busy(){return loading;},
    mark,change,feedback,trash,fit,moveCut,request,flush,tell,undoHint,wireRemoved,queueNotice,run,dismiss,popup,editName,redraw,locate,exportImage,receive,
    middle:()=>unproject(env.middlePoint(),camera.state),
    get library(){return library;},get artist(){return artist;},get gallery(){return gallery;},get viewer(){return viewer;},get transfer(){return transfer;}};
  const library=createCharacters(ctx);
  const artist=createArtist(ctx),gallery=createGallery(ctx),viewer=createViewer(ctx),transfer=createTransfer(ctx);
  const unsubscribe=api.onCanvasOrder?.(receive);
  async function start(){
    if(loading)return;
    
    cancelGesture(doc);
    loading=true;camera.cancel();root.setAttribute('aria-busy','true');
    try{
      await flush();
      const data=await request('open',{});
      lens.reset();library.close();transfer.reset();viewer.close(false);gallery.reset();artist.reset();dismiss();
      clearTimeout(timer);note.hidden=true;
      if(data.recovered)tell(data.recovered==='delta'?'已从恢复记录找回画布，原文件保留':'已退回上一份完整画布，损坏的记录已保留');
      if(!data.recovered&&data.jobs?.some(j=>j.restored))tell('已从本机校验副本找回绘图记录，原件已保留');
      revision=data.revision;dirty=saved=placementRevision=0;
      scene=data.scene||createScene(data.current);
      const migrated=!scene.fullCanvas||scene.irisMode==='manual'||scene.folders.some(f=>!f.open||f.layoutVersion!==2);
      scene.irisMode='smart';
      // Keep the immutable owner for legacy orders, but never reserve a
      // screen region for it. Existing world coordinates are left intact.
      scene.fullCanvas=true;
      scene.expert.open=false;
      for(const item of [...scene.folders,...scene.placements]){
        if(!item.domainId)item.domainId=domainId;
      }
      for(const f of scene.folders)layoutFolder(scene,f);
      history=sceneHistory(scene);
      scene.jobs=data.jobs||[];
      let modified=ensureNumbers(scene)||!data.scene||migrated;
      for(const job of scene.jobs)if(acceptResult(scene,job)){modified=true;placementRevision=dirty+1;}
      if(modified)mark();
      selectProject(data.current);
      camera.cancel();camera.set(env.screenCamera(scene.camera));
      if(!suspended){artist.resume();redraw();run(library.open)();}
    }finally{resumeUpdates();}
  }
  function fit(){
    if(!scene)return;
    resetLocal();
    const {placements,folders}=scene;
    if(!placements.length&&!folders.length){camera.go(env.screenCamera({x:0,y:0,scale:1}),180);return;}
    const box={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
    for(const p of [...placements,...folders]){
      const shift=gallery.offsetFor(p),x=p.x+shift.x,y=p.y+shift.y;
      box.left=Math.min(box.left,x);box.top=Math.min(box.top,y);
      const size=cardSize(scene,p);
      box.right=Math.max(box.right,x+size.width);
      box.bottom=Math.max(box.bottom,y+size.height);
    }
    const area=artist.canvasArea();
    const target=frameBounds(box,{left:24+area.left,top:36,width:area.width-48,height:env.bounds.height-98},{min:.25,max:1});
    center({x:0,y:0},{scale:target.scale,anchor:target});
  }
  function locateArtist(){
    if(!scene)return run(start)();
    resetLocal();
    fit();
  }
  function suspend(){
    if(suspended)return;
    cancelGesture(doc);
    suspended=true;dismiss();library.close();artist.suspend();viewer.suspend();gallery.suspend();transfer.suspend();
    run(flush)();
  }
  // Suspending on an ordinary page change retains the scene. When the native
  // window takes ownership, discard the saved revision so reopening will read
  // its latest scene, camera, Iris drafts and completed order journal together.
  async function release(){
    suspend();
    const deadline=Date.now()+12000;
    while(loading||requests){
      if(Date.now()>=deadline)throw Error('画布仍在更新，请稍后再切换窗口');
      await new Promise(resolve=>win.setTimeout(resolve,25));
    }
    await flush();
    if(!scene||!suspended)return;
    library.close();transfer.reset();viewer.close(false);gallery.reset();artist.reset();dismiss();
    lens.reset();received.clear();scene=null;history=null;
    clearTimeout(timer);note.hidden=true;
  }
  function resume(){
    if(!suspended)return;
    suspended=false;
    if(!scene){run(start)();return;}
    artist.resume();viewer.resume();redraw();run(library.open)();run(transfer.check)();
  }
  function paint(state){
    if(!scene||suspended)return;
    const last=scene.camera,view=env.storedCamera(state);
    if(Math.abs(view.x-last.x)>1e-9||view.y!==last.y||view.scale!==last.scale){transfer.cameraMoved();scene.camera=view;mark();}
    gallery.paint(state);queueNotice();
  }
  function restoreEdit(undo){
    if(undo?history.undo():history.redo()){
      clearUndoHint();transfer.clearCut();
      if(refsOf(scene.reference).some(r=>!referenceImage(scene,r)))artist.bind(null,false);
      mark();redraw();run(flush)();
    }
  }
  function key(e){
    if(!scene||loading||viewer.visible)return false;
    const k=e.key.toLowerCase(),ctrl=e.metaKey||e.ctrlKey;
    if(ctrl&&(k==='z'||k==='y')){
      const undo=k==='z'&&!e.shiftKey;
      restoreEdit(undo);
      return true;
    }
    if(ctrl&&k==='v'){run(transfer.paste)();return true;}
    if(ctrl&&k==='c'&&scene.selected.length){run(transfer.copy)();return true;}
    if(!ctrl&&!e.altKey&&k==='r'&&scene.selected.length===1){artist.bind(reference(scene,getCard(scene,scene.selected[0])));return true;}
    if(k==='delete'&&scene.selected.length){gallery.remove();return true;}
    return false;
  }
  // Before the global page Escape shortcut. Text editing and the in-app viewer own their keys.
  doc.addEventListener('keydown',e=>{
    if(!active()||e.isComposing||e.defaultPrevented)return;
    // A modal owns Escape before the underlying selection, zoom and artist.
    if(doc.body?.dataset?.usageOpen==='true'||e.target?.closest?.('dialog[open]')||doc.querySelector?.('dialog:modal'))return;
    if(e.key==='Escape'){
      if(menu?.contains(e.target)&&e.target.matches?.('input[type=search]')&&e.target.value)return;
      if(e.target?.closest?.('.ws-goto')){e.preventDefault();e.stopPropagation();viewport.focus({preventScroll:true});return;}
      if(gallery.cancelLink()||fold(true)||dismiss(true)||viewer.escape()||env.releaseZoom()||transfer.clearCut()||artist.escape()||gallery.clear()){
        e.preventDefault();e.stopPropagation();
      }
    }else if(viewer.visible&&viewer.key(e)){
      e.preventDefault();e.stopPropagation();
    }
  },{signal,capture:true});
  doc.addEventListener('workspace:locate-reference',e=>{
    if(!active()||suspended||loading||!scene||scene.projectId!==e.detail?.projectId)return;
    if(e.detail.artist)artist.open(true,true,!!e.detail.member);else locate(e.detail);
  },{signal});
  doc.addEventListener('pointerdown',e=>{
    if(menu?.followSidebar&&e.target.closest?.('.agent-sidebar-resize'))return;
    if(!menu?.contains(e.target)&&!submenu?.contains(e.target)&&!menu?.trigger?.contains(e.target))dismiss();
  },{signal,capture:true});
  win.addEventListener('resize',()=>{if(!menu?.followSidebar)dismiss(true);},{signal});
  win.addEventListener('focus',()=>{if(active())run(transfer.check)();},{signal});
  win.addEventListener('pagehide',run(flush),{signal});
  root.addEventListener('pointerdown',e=>{
    if(!scene||e.shiftKey||e.ctrlKey||e.metaKey||ownsInput(e)||e.target.closest('button,[data-canvas-object]'))return;
    if(e.button===0)gallery.clear();
  },{signal,capture:true});
  return {locateLibrary:library.locate,frameContainer:gallery.frameContainer,get scene(){return scene;},focusScale,zoomLocal,resetLocal,refreshIdentity:artist.render,refreshArtist:artist.refresh,toggleChat:()=>artist.toggleChat(!artist.chat),openChat:artist.open,locateArtist,fit,resize:()=>{library.layout();artist.position();gallery.paint(camera.state);},locate,dismiss,tell,paint,mark,key,drop:transfer.drop,suspend,resume,flush,release,
    close(){suspend();unsubscribe?.();clearTimeout(timer);artist.reset();gallery.reset();viewer.close(false);transfer.reset();}};
}
