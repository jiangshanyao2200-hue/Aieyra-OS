// AI-CHAIN: workspace.canvas -> lib.canvas | Workspace 复用无限画布镜头和输入 | workspace | workspace.entry, workspace.canvas
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
import {bindCanvasPan, bindCanvasFocus, canvasControl, canvasWheelFactor, onCanvasScrollbar, createCanvasCamera, createCanvasToolbar} from '../../../../中枢/UI/infinite-canvas.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';
import {mountProgramIcon} from '../../Client/Desktop/ui/program-icons.mjs';
import {el,ownsInput} from './elements.mjs';
import {destination} from './scene.mjs';
import {contactIdentity} from '../../../../中枢/UI/role-identity.mjs';
import {artistId,artistIdentity,artistName} from './artist-identity.mjs';
import {createBoard} from './board.mjs';

// The world moves every frame. Updating its inherited scale also resizes
// every card's tool container. Limit that extra layout while easing, then
// commit the exact screen size on the last paint (or a cancelled gesture).
export function cardToolScale(world,clock){
  let applied,timer;
  function clear(){
    if(timer!==undefined){clock.clearTimeout(timer);timer=undefined;}
  }
  function paint(camera){
    const {scale}=camera.state;
    if(applied===scale){clear();return;}
    if(camera.moving&&scale>applied*.85&&scale<applied*1.15){
      if(timer===undefined)timer=clock.setTimeout(()=>{
        timer=undefined;
        if(!camera.moving)world.removeAttribute('data-scaling');
        // Cancellation can remove the last animation frame after this tick.
        // Keep one fallback while the screen size still needs a correction.
        paint(camera);
      },140);
      return;
    }
    clear();
    world.style.setProperty('--ws-camera',String(scale));applied=scale;
  }
  return {paint,clear};
}

const origin={x:0,y:0,scale:1};
const minScale=.25,maxScale=4;
const panKeys={ArrowLeft:[48,0],ArrowRight:[-48,0],ArrowUp:[0,48],ArrowDown:[0,-48]};

export function setupWorkspaceProgram(navigation,doc=document,api=doc.defaultView.aieyra,userName=()=>null){
  const root=doc.getElementById('workspace-module-view');
  const entry=doc.getElementById('dock-workspace');
  // AI-CHAIN: workspace.entry -> workspace.canvas | 顶栏切入独立画布，保留镜头状态 | workspace | workspace.entry, workspace.canvas
  navigation.register(root.id);
  const open=()=>navigation.open(root.id,'Workspace',{viewKey:'workspace'});
  mountProgramIcon(entry,'workspace');
  const win=doc.defaultView;
  const viewport=root.querySelector('.canvas-surface'),world=root.querySelector('.workspace-world');
  const overlay=root.querySelector('.workspace-overlay');
  const events=new AbortController(),{signal}=events;
  let released=false;
  const active=()=>!released&&!signal.aborted&&navigation.current===root.id&&!doc.hidden;
  const nav=el('div','ws-nav');
  nav.setAttribute('role','group');nav.setAttribute('aria-label','画布导航');
  nav.dataset.canvasInput='';
  const goto=el('input','ws-goto');goto.placeholder='A-001、C-001 或角色库';goto.maxLength=132;
  goto.setAttribute('aria-label','按编号查找图片或容器');goto.hidden=true;
  goto.dataset.canvasInput='';overlay.append(goto,nav);
  const bar=createCanvasToolbar(nav,{setControlIcon,zoom:factor=>zoom(factor),fit:resetView,
    min:minScale,max:maxScale,fitLabel:'复位画布'});
  bar.controls.fit.dataset.workspaceReset='';
  const find=setControlIcon(el('button','ws-find'),'grid','按编号查找 · Ctrl+G');
  find.type='button';find.onclick=jump;nav.insertBefore(find,bar.controls.fit);
  // Take one geometry sample for both planes. Do not force a fresh layout
  // after committing a zoom transform or changing the percentage text.
  // Only the projected camera includes the left pane. Save/history are in
  // workspace coordinates so opening, resizing and detaching cannot pan a file.
  const bounds={width:0,height:0,left:0};
  const storedCamera=state=>({...state,x:state.x-bounds.left});
  const screenCamera=state=>({...state,x:state.x+bounds.left});
  let wheelRect;
  function measure(rect){
    wheelRect=null;
    bounds.width=rect.width;bounds.height=rect.height;
    bar.fitWidth(Math.max(0,bounds.width-bounds.left-32));
  }
  let board,focused=null;
  const tools=cardToolScale(world,win);
  function updateZoom(scale=camera.state.scale){
    const value=focused?.isConnected?board?.focusScale(focused):null;
    const target=value==null?'画布':focused.dataset.folder?'图片容器':'图片';
    bar.update(value??scale);
    if(value!=null){
      bar.controls.minus.disabled=value<=.55;
      bar.controls.plus.disabled=value>=2.3;
    }
    if(nav.dataset.zoomTarget!==target){
      nav.dataset.zoomTarget=target;
      bar.controls.scale.setAttribute('aria-label',target+'缩放比例');
      bar.controls.scale.title=target+'缩放比例';
    }
  }
  const camera=createCanvasCamera({
    min:minScale,max:maxScale,clock:win,reduced:()=>!motionAllowed(doc),
    paint(state){
      const {x,y,scale}=state;
      if(world.hasAttribute('data-scaling')!==camera.moving)world.toggleAttribute('data-scaling',camera.moving);
      world.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
      tools.paint(camera);
      updateZoom(scale);
      board?.paint(state);
    }
  });
  const localPoint=({x,y})=>{const rect=viewport.getBoundingClientRect();return {x:x-rect.left,y:y-rect.top};};
  const eventPoint=e=>localPoint({x:e.clientX,y:e.clientY});
  const middle=()=>({x:(viewport.clientWidth+bounds.left)/2,y:viewport.clientHeight/2});
  function center(point,{scale=camera.state.scale,anchor=middle(),remember=true}={}){
    if(!board?.scene)return;
    const h=board.scene.history;
    if(remember){h.push(storedCamera(camera.state));if(h.length>48)h.shift();}
    camera.go({x:anchor.x-point.x*scale,y:anchor.y-point.y*scale,scale},200);
    board.mark();
  }
  function back(){
    const prev=board?.scene?.history.pop();
    if(prev){camera.go(screenCamera(prev),200);board.mark();}
  }
  function jump(){
    board.dismiss();goto.hidden=false;goto.value='';
    goto.focus();goto.select();
  }
  function finishJump(){goto.hidden=true;}
  goto.onblur=finishJump;
  goto.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){finishJump();viewport.focus();return;}
    if(e.key!=='Enter')return;
    if(board.scene&&goto.value.trim()==='角色库'){board.locateLibrary();finishJump();viewport.focus();return;}
    const target=board.scene&&destination(board.scene,goto.value);
    if(!target){board.tell('没有找到这个编号，请输入 A-001 或 C-001');goto.select();return;}
    if(target.ref)board.locate(target.ref);else board.frameContainer(target.folder);
    finishJump();viewport.focus();
  };
  let readProfile=()=>({});
  let member=artistIdentity,contactId,stopContacts,openEditor,contactModel;
  // Keep the current draft and its project override when settings change.
  const stopModels=api.onSettingsChanged?.(()=>{if(!released)board.refreshArtist();});
  function connectContacts(contacts,profile){
    stopContacts?.();readProfile=profile;
    const {store}=contacts;
    openEditor=contacts.openEditor;
    function refresh(){
      const c=store.people.find(c=>c.program==='iris');
      if(contactModel!==c?.model_id){contactModel=c?.model_id;if(!released)board.refreshArtist();}
      const next=c?contactIdentity(c,store.avatar(c.id),profile()||{}):artistIdentity;
      if(contactId===c?.id&&member.name===next.name&&member.avatar===next.avatar&&
         member.ring===next.ring&&JSON.stringify(member.effects)===JSON.stringify(next.effects))return;
      member=next;contactId=c?.id;board.refreshIdentity();
    }
    stopContacts=store.subscribe(refresh);refresh();
    for(const event of ['os-theme-change','chat-profile-changed'])doc.addEventListener(event,refresh,{signal});
  }
  const irisContact={
    get profile(){return readProfile?.()||{};},get identity(){return member;},get id(){return contactId;},
    edit(){if(contactId)return openEditor?.(contactId);}
  };
  board=createBoard({api,root,artistName,irisContact,userName,jump,doc,win,world,viewport,overlay,camera,active,center,eventPoint,signal,bounds,
    storedCamera,screenCamera,middlePoint:middle,
    fitControls({work,pane}){
      bar.fitWidth(Math.max(0,work-32));
      if(pane===bounds.left)return;
      const view=storedCamera(camera.state);
      bounds.left=pane;
      viewport.style.setProperty('--ws-sidebar',pane+'px');
      camera.set(screenCamera(view));
    },
    releaseZoom(){if(!focus.target)return false;focus.clear();return true;},
    selectProject:id=>{
      if(root.dataset.projectId!==id){
        root.dataset.projectId=id;doc.dispatchEvent(new CustomEvent('workspace-project-change',{detail:{projectId:id}}));
      }
    }});
  const endDrag=()=>{delete viewport.dataset.dragging;};
  // The studio owns keyboard shortcuts. Pointer gestures only belong to the
  // editor, message text and real controls, not the whole conversation column.
  function inUse(e){
    if(canvasControl(e.target)||e.target.closest('[data-canvas-object],.ws-menu,.ws-editor,.ws-glass,.ws-search,.ws-order-model'))return true;
    return !!e.target.closest('.iris-chat-layer')||ownsInput(e);
  }
  const pan=bindCanvasPan(viewport,camera,{
    point:localPoint,screenPixels:true,
    accept:e=>e.button===0||e.button===1,
    blocked:e=>e.shiftKey||inUse(e)||onCanvasScrollbar(e),
    onStart(){board.dismiss();},
    onMove(){viewport.focus({preventScroll:true});viewport.dataset.dragging='true';},
    onEnd:endDrag
  });
  // Keep the shared focus controller from treating a zoom button as a blank click.
  root.addEventListener('click',e=>{
    if(nav.contains(e.target)&&e.target.closest('.canvas-zoom button')&&focus.target)e.preventDefault();
  },{capture:true,signal});
  const focus=bindCanvasFocus(root,{active,signal,
    resolve(target){
      // Link completion clicks belong to the workflow, never to local zoom.
      if(world.hasAttribute('data-linking'))return null;
      if(canvasControl(target)||target.closest('.ws-edge,.ws-menu,.ws-editor,.ws-glass,.ws-search,.ws-order-model'))return;
      return target.closest('.ws-card[data-placement],.ws-folder');
    },
    onChange(node){focused=node;if(node)camera.cancel();updateZoom();},
    onZoom(node,factor){board.zoomLocal(node,factor);updateZoom();}
  });
  function resetView(){focus.clear();board.resetLocal();camera.go(screenCamera(origin),180);}
  function stopInput(){focus.clear();camera.cancel();tools.paint(camera);world.removeAttribute('data-scaling');pan.reset();endDrag();board.suspend();}
  const zoom=factor=>{if(!focus.zoom(factor))camera.zoom(factor,middle(),150);};
  entry.addEventListener('click',()=>active()?board.toggleChat():open(),{signal});
  doc.addEventListener('iris-chat-open',()=>board.openChat(),{signal});
  root.addEventListener('wheel',event=>{
    if(event.defaultPrevented||!active()||event.target.closest('[data-canvas-modal],.ws-viewer,dialog,[popover],.iris-chat-layer,.ws-menu'))return;
    if(world.querySelector('.ws-cast-shelf:is([data-moving],[data-drag])')){event.preventDefault();return;}
    const scroll=event.target.closest('.ws-cast-grid,.ws-cast-side,.ws-cast-samples');
    if(scroll&&!event.ctrlKey&&!event.metaKey){
      if(scroll.scrollWidth>scroll.clientWidth&&!event.deltaX){
        event.preventDefault();scroll.scrollLeft+=event.deltaY*(event.deltaMode?16:1);return;
      }
      if(scroll.scrollHeight>scroll.clientHeight||scroll.scrollWidth>scroll.clientWidth)return;
      const grid=scroll.closest('.ws-cast-grid');
      if(grid&&grid.scrollHeight>grid.clientHeight)return;
    }
    event.preventDefault();
    const factor=canvasWheelFactor({deltaY:event.deltaY||event.deltaX,deltaMode:event.deltaMode},event.deltaY?bounds.height:bounds.width);
    if(factor===1||pan.active||focus.zoom(factor,event))return;
    if(!wheelRect||!camera.moving)wheelRect=viewport.getBoundingClientRect();
    camera.zoom(factor,{x:event.clientX-wheelRect.left,y:event.clientY-wheelRect.top},130);
  },{capture:true,passive:false,signal});
  doc.addEventListener('keydown',event=>{
    if(!active()||event.defaultPrevented||event.isComposing||ownsInput(event)||root.querySelector('[data-canvas-modal]')||doc.querySelector('dialog:modal'))return;
    if(board.key(event)){event.preventDefault();return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='g'){event.preventDefault();jump();return;}
    if(event.altKey&&event.key==='ArrowLeft'){event.preventDefault();back();return;}
    if(!event.ctrlKey&&!event.altKey&&!event.metaKey&&event.key==='Home'){
      event.preventDefault();board.locateArtist();return;
    }
    if(event.ctrlKey||event.altKey||event.metaKey||!root.contains(event.target))return;
    const direction=panKeys[event.key];
    if(direction){
      const [dx,dy]=direction,{x,y,scale}=camera.state;
      camera.set({x:x+dx,y:y+dy,scale});
    }else if(event.key==='+'||event.key==='=')zoom(1.25);
    else if(event.key==='-')zoom(.8);
    else if(event.key==='0')resetView();
    else return;
    event.preventDefault();
  },{signal});
  function show(){
    if((navigation.dockView||navigation.current)===root.id)entry.setAttribute('aria-current','page');
    else entry.removeAttribute('aria-current');
    if(active()){if(bounds.width)board.resume();camera.repaint();}else stopInput();
  }
  doc.addEventListener('workspace-view-change',show,{signal});
  doc.addEventListener('workspace-view-before-change',e=>{if(e.detail.from===root.id)stopInput();},{signal});
  doc.addEventListener('visibilitychange',show,{signal});
  let resizeFrame=0;
  const resize=new win.ResizeObserver(([row])=>{
    win.cancelAnimationFrame(resizeFrame);
    if(!row.contentRect.width||!row.contentRect.height||!active())return;
    resizeFrame=win.requestAnimationFrame(()=>{
      if(!active())return;
      const old={...bounds};measure(row.contentRect);
      if(old.width!==bounds.width||old.height!==bounds.height)board.resize(old);
      board.resume();camera.repaint();
    });
  });
  resize.observe(viewport);camera.repaint();
  async function readArtist(action,params={}){
    const result=await api.workspaceCanvas({action,...params});
    if(!result?.ok)throw Error(result?.error?.message||result?.error||'无法读取项目配置');
    return result.value;
  }
  const artist=Object.freeze({
    id:artistId,get identity(){return member;},description:'绘图专家 · Workspace',
    async settings(){
      const {current:project,projects}=await readArtist('projects');
      if(!project)return {description:'先在 Workspace 选择项目，即可配置 Iris 的绘图权限。'};
      const {access,expert,expert_note}=await readArtist('models',{projectId:project});
      const name=projects.find(p=>p.id===project)?.name||'当前项目';
      return {project,access,description:[name,expert?.description||expert_note,
        access?(access.enabled?'已允许绘图':'已暂停绘图'):'未配置绘图权限'].filter(Boolean).join(' · ')};
    },
    async setAccess(project,access){
      if((await readArtist('projects')).current!==project)throw Error('项目已切换，请重新打开配置。');
      await readArtist('setImageAccess',{projectId:project,enabled:!access.enabled,revision:access.revision});
      if(board.scene?.projectId===project)board.refreshArtist();
    }
  });
  return {open,artist,connectContacts,drop:board.drop,flush:board.flush,
    async releaseEditor(){
      released=true;root.inert=true;stopInput();
      await board.release();
      delete root.dataset.projectId;
    },
    resumeEditor(){released=false;root.inert=false;show();},
    close(){
    stopContacts?.();stopModels?.();
    events.abort();tools.clear();win.cancelAnimationFrame(resizeFrame);resize.disconnect();bar.destroy();nav.remove();goto.remove();pan.destroy();camera.cancel();board.close();
  }};
}
