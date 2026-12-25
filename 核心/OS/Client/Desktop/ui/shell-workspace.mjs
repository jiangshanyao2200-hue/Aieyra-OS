// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat, projection
// Regions: setupShellWorkspace
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/shell-workspace.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {Terminal} from './vendor/xterm.mjs';
import {FitAddon} from './vendor/xterm-fit.mjs';
import {openTerminal} from './terminal-host.mjs';
import {activityData,activityBrief,activityLabel} from './activity.mjs';
import {animateUI,motionAllowed} from './motion.mjs';

const SHELL_TOOLS=new Set(['terminal','use_terminal','exec_command','write_stdin','read_shell_output']);
const isRunning=state=>['queued','starting','running','cancelling'].includes(state);
const isActiveSession=row=>row && (row.state==='starting' || row.state==='running' || row.exit_code==null && ['cancelled','timed_out'].includes(row.state));
const isStoppedSession=row=>row && row.state==='cancelled' && row.exit_code!=null;
const isFailedSession=row=>row && !isStoppedSession(row) && (row.exit_code!=null && row.exit_code!==0 || ['failed','spawn_failed','rejected','timed_out','interrupted','interrupted_unknown'].includes(row.state));
const sessionLabel=row=>row?.description || (row?.cmd ? String(row.cmd).split('\n')[0].slice(0,48) : '') || (row?.session_id ? '终端 #' + row.session_id : '终端');
const stateLabel=row=>!row?'空闲':isActiveSession(row)?(row.state==='starting'?'启动中':'运行中'):isStoppedSession(row)?'已停止':isFailedSession(row)?('失败'+(row.exit_code!=null?' ('+row.exit_code+')':'')):'已完成';
const shortDir=dir=>{const parts=String(dir||'').split(/[\\/]+/).filter(Boolean);return parts.at(-1)||'';};

// Clamp floating PTY geometry strictly inside the visible viewport so narrow/zoomed
// windows (e.g. 320x560@1.5x or 160x28) never push header controls off-screen, and
// transient 0x0 collapses return null instead of overwriting saved desktop bounds.
export function clampFloatingPtyGeometry(geom,{width:rawW,height:rawH,titlebarHeight=0}={}){
  const vw=Number.isFinite(rawW)&&rawW>0?rawW:0;
  const vh=Number.isFinite(rawH)&&rawH>0?rawH:0;
  if(!vw||!vh)return null;
  const padX=vw<460?Math.min(8,Math.floor(vw/20)):16;
  // The desktop caption is above #screen. A pane inside the viewport can still
  // lose its entire drag handle to that caption.
  const padBottom=vh<140?Math.min(4,Math.floor(vh/10)):12;
  // Reserve the caption even on short windows, keeping room for the 32px compact header.
  const caption=Number.isFinite(titlebarHeight)&&titlebarHeight>0?Math.min(vh-padBottom-32,titlebarHeight+4):0;
  const padTop=Math.max(vh<140?padBottom:vh<320?8:40,caption);
  const maxW=Math.max(0,vw-padX*2);
  const maxH=Math.max(0,vh-padTop-padBottom);
  const minW=Math.min(420,maxW);
  const minH=Math.min(260,maxH);
  const reqW=Number.isFinite(geom?.width)&&geom.width>0?Math.round(geom.width):680;
  const reqH=Number.isFinite(geom?.height)&&geom.height>0?Math.round(geom.height):420;
  const w=Math.max(minW,Math.min(reqW,maxW));
  const h=Math.max(minH,Math.min(reqH,maxH));
  const defLeft=Math.max(padX,vw-w-Math.min(24,padX));
  const defTop=Math.max(padTop,vh-h-(vh<320?padBottom:92));
  const maxLeft=Math.max(padX,vw-w-padX);
  const maxTop=Math.max(padTop,vh-h-padBottom);
  const rawLeft=Number.isFinite(geom?.left)?Math.round(geom.left):defLeft;
  const rawTop=Number.isFinite(geom?.top)?Math.round(geom.top):defTop;
  return {
    left:Math.max(padX,Math.min(rawLeft,maxLeft)),
    top:Math.max(padTop,Math.min(rawTop,maxTop)),
    width:w,
    height:h,
  };
}

// Interactive PTY controller backed by xterm.js + Core workspace.terminal_{read,input,resize}.
export function createPtyController(api,host,{doc=document,onReceipt=()=>{},onError=()=>{}}={}){
  const win=doc.defaultView;
  let term=null,fit=null,identity='',epoch=0,offset=0,busy=false,visible=false,closed=false;
  let scope=null,row=null,ready=false,inputClient='',inputSequence=0,inputQueue='',inputSending=false,inputFailed=false,waiting='',nextSize='',sentSize='';
  let timer=0,previewSeeded='';
  const currentKey=()=>scope&&row?[scope.task_id,scope.agent_id,scope.generation,row.session_id,row.generation].join(':'):'';
  const targetOf=()=>({...scope,session_id:row.session_id,session_generation:row.generation});
  const drained=()=>ready&&row&&!isActiveSession(row)&&(row.exit_code!=null||isFailedSession(row))&&offset>=Number(row.logged_bytes||0);
  const interactive=()=>!!row?.tty&&row?.state==='running';
  const stdinOff=()=>!visible||!ready||!interactive()||inputFailed;
  const live=(ticket,key)=>!closed&&ticket===epoch&&identity===key&&currentKey()===key;
  function check(response,target){
    if(response?.ok===false)throw Error(response.error?.message||response.error||'终端操作失败');
    if(response?.task_id!==target.task_id||response.agent_id!==target.agent_id||response.generation!==target.generation)throw Error('终端任务已变化');
    const r=response.result;
    if(r?.ok===false)throw Error(r.error?.message||'终端操作失败');
    if(r?.session_id!==target.session_id||r.generation!==target.session_generation)throw Error('终端会话已变化');
    return r;
  }
  function disposeTerm(){
    epoch++;
    term?.dispose();term=null;fit=null;
    host.replaceChildren();
    identity='';offset=0;busy=false;ready=false;previewSeeded='';
    inputQueue='';inputSending=false;inputFailed=false;waiting='';nextSize='';sentSize='';
  }
  function ensure(){
    const key=currentKey();
    if(identity===key&&term)return;
    disposeTerm();
    if(!key)return;
    identity=key;inputClient=crypto.randomUUID();inputSequence=0;
    term=new Terminal({
      cols:row.columns||120,rows:row.rows||30,allowTransparency:true,scrollback:8000,
      fontSize:14,lineHeight:1.36,fontFamily:'"Cascadia Mono", "JetBrains Mono", Consolas, monospace',
      cursorBlink:motionAllowed(doc),cursorStyle:'bar',cursorWidth:2,cursorInactiveStyle:'outline',
      disableStdin:true,convertEol:!row.tty,
      linkHandler:{activate(){}},
      // A transparent dark reference lets xterm contrast-check ANSI text while
      // the desktop supplies a single continuous backdrop behind the PTY.
      minimumContrastRatio:4.5,
      theme:{
        background:'#10182700',foreground:'#f1f5ff',cursor:'#83f3cf',cursorAccent:'#101827',
        selectionBackground:'#89bdff58',selectionInactiveBackground:'#89bdff35',
        black:'#627189',red:'#ff919d',green:'#83e4b4',yellow:'#f7d594',
        blue:'#91bcff',magenta:'#d5a8fb',cyan:'#79daed',white:'#e3eaf6',
        brightBlack:'#98aac1',brightRed:'#ffb1b2',brightGreen:'#a8f6cc',brightYellow:'#ffe1a0',
        brightBlue:'#b1ceff',brightMagenta:'#e8c5ff',brightCyan:'#a5f3f4',brightWhite:'#ffffff'
      }
    });
    for(const id of [0,1,2,8,52])term.parser.registerOscHandler(id,()=>true);
    fit=new FitAddon();term.loadAddon(fit);openTerminal(term,host,doc);
    term.attachCustomKeyEventHandler(event=>{if(event.key==='Escape')event.stopPropagation();return true;});
    term.onData(data=>{
      if(!ready||!visible||inputFailed||!interactive())return;
      if(new TextEncoder().encode(inputQueue+data).length>4096){onError('单次输入最多 4 KiB，超出部分未发送。');return;}
      inputQueue+=data;void flushInput();
    });
    term.onResize(({cols,rows})=>{nextSize=cols+':'+rows;});
    if(typeof row.preview_vt==='string'&&row.preview_vt&&previewSeeded!==key){
      previewSeeded=key;
      ready=true;
      term.options.disableStdin=stdinOff();
      term.write(row.preview_vt);
      win.requestAnimationFrame(()=>{try{fit?.fit();}catch{}});
      win.setTimeout(()=>{if(term&&visible)try{fit?.fit();}catch{}},80);
    }
  }
  async function flushInput(){
    if(!term||inputSending||waiting||!inputQueue||inputFailed||!visible||!interactive()||row?.input_state==='pending')return;
    if(typeof api.terminalInput!=='function')return;
    const ticket=epoch,key=identity,target=targetOf(),chars=inputQueue;
    inputQueue='';inputSending=true;
    const request_id=crypto.randomUUID(),sequence=++inputSequence;
    try{
      const r=check(await api.terminalInput({...target,request_id,chars,input_client:inputClient,input_sequence:sequence}),target);
      if(!live(ticket,key))return;
      Object.assign(row,r);onReceipt(r);
      if(r.input_state==='pending')waiting=request_id;
      else if(r.input_state!=='written')throw Error('按键写入状态未知');
    }catch(error){
      if(live(ticket,key)){inputFailed=true;inputQueue='';onError(error.message);}
    }finally{
      if(live(ticket,key)){inputSending=false;void flushInput();}
    }
  }
  const poll=()=>{if(!doc.hidden)void pollNow();};
  async function pollNow(){
    if(!term||!visible||busy||closed||!scope||!row||typeof api.terminalRead!=='function'||row.preview_vt)return;
    const ticket=epoch,key=identity,target=targetOf(),tty=!!row.tty;
    busy=true;
    try{
      const r=check(await api.terminalRead({...target,offset,terminal:tty}),target);
      if(!live(ticket,key))return;
      const {terminal_output,output,...meta}=r;
      Object.assign(row,meta);onReceipt(meta);
      if(waiting&&r.input_id===waiting&&r.input_state!=='pending'){
        waiting='';
        if(r.input_state!=='written'){inputFailed=true;inputQueue='';onError('按键写入未确认');}
      }
      if(!Number.isSafeInteger(r.next_offset)||r.next_offset<offset)throw Error('终端输出游标异常');
      const chunk=tty?terminal_output:output;
      if(chunk){const currentTerm=term;await new Promise(resolve=>currentTerm.write(chunk,resolve));}
      if(!live(ticket,key))return;
      offset=r.next_offset;
      ready=offset>=r.logged_bytes||!chunk;
      term.options.disableStdin=stdinOff();
      if(ready&&visible&&fit){
        try{fit.fit();}catch{}
        if(interactive()&&nextSize&&nextSize!==sentSize&&typeof api.terminalResize==='function'){
          const size=nextSize,[columns,rows]=size.split(':').map(Number);
          if(columns>=2&&rows>=2){
            const resized=check(await api.terminalResize({...target,columns,rows}),target);
            if(live(ticket,key)){sentSize=size;Object.assign(row,resized);onReceipt(resized);}
          }
        }
      }
    }catch(error){if(live(ticket,key))onError(error.message);}
    finally{
      if(live(ticket,key)){
        busy=false;
        // Completed logs stay readable without polling a closed PTY forever.
        if(drained()){win.clearInterval(timer);timer=0;}
        else void flushInput();
      }
    }
  }
  let fitFrame=0;
  const scheduleFit=()=>{
    if(fitFrame||closed)return;
    fitFrame=win.requestAnimationFrame(()=>{
      fitFrame=0;
      if(!closed&&visible&&term&&fit&&ready)try{fit.fit();}catch{}
    });
  };
  const cancelFit=()=>{if(fitFrame){win.cancelAnimationFrame(fitFrame);fitFrame=0;}};
  // xterm fit() mutates viewport scroll geometry; defer out of the RO delivery turn.
  const resizeObserver=new win.ResizeObserver(scheduleFit);
  resizeObserver.observe(host);
  return {
    bind(nextScope,nextRow,nextVisible){
      scope=nextScope;row=nextRow;
      const show=!!(nextVisible&&scope&&row);
      // Never let a late read or pending input latch the new session's
      // busy flag. Folding the very same terminal retains its log and cursor.
      if(identity&&identity!==currentKey()||show&&!visible&&inputFailed)disposeTerm();
      visible=show;
      if(!visible){
        cancelFit();
        win.clearInterval(timer);timer=0;
        if(term)term.options.disableStdin=true;
        return;
      }
      ensure();if(term)term.options.disableStdin=stdinOff();
      if(!row.preview_vt&&!drained()){
        if(!timer)timer=win.setInterval(()=>void poll(),180);
        void poll();
      }else{win.clearInterval(timer);timer=0;}
    },
    fit(){if(visible&&term&&fit)try{fit.fit();}catch{}},
    focus(){if(visible)term?.focus();},
    scrollToBottom(){term?.scrollToBottom();},
    reset(){cancelFit();disposeTerm();},
    close(){closed=true;cancelFit();win.clearInterval(timer);resizeObserver.disconnect();disposeTerm();},
  };
}

// Unified right-side Shell Work Stage supporting:
// 1) Foreground Terminal (continuous scrolling command & output stream)
// 2) Background Terminal (docked 1/3 split on the right when background sessions exist)
// 3) Interactive PTY (model + user shared xterm.js terminal with fullscreen / half-screen toggle)
export function setupShellWorkspace(root,api,{doc=document,readReceipt,readTerminal,onStateChange=()=>{}}={}){
  const win=doc.defaultView;
  const make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};

  root.classList.add('shell-work-stage');
  root.hidden=true;
  root.dataset.layout='hidden';
  root.dataset.ptyMode='none';

  // Foreground terminal pane (2/3 when background exists, 100% otherwise)
  const fgPane=make('section','sw-pane sw-fg');
  const fgHead=make('header','sw-head');
  const fgDot=make('span','sw-dot');fgDot.setAttribute('aria-hidden','true');
  const fgTitle=make('span','sw-title','终端');
  const fgMeta=make('span','sw-meta');
  const fgBadge=make('span','sw-badge','');
  const fgActions=make('div','sw-actions');
  const fgFollow=make('button','sw-chip','回到底部');fgFollow.type='button';fgFollow.hidden=true;
  const fgClose=make('button','sw-icon-btn');fgClose.type='button';fgClose.title='收起终端';fgClose.setAttribute('aria-label','收起终端');
  fgClose.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
  fgActions.append(fgFollow,fgClose);
  fgHead.append(fgDot,fgTitle,fgMeta,fgBadge,fgActions);
  const fgBody=make('div','sw-body');
  fgPane.append(fgHead,fgBody);

  // Background terminal pane (~1/3 area on the right stage when background sessions exist)
  const bgPane=make('section','sw-pane sw-bg');
  bgPane.hidden=true;
  const bgHead=make('header','sw-head');
  const bgDot=make('span','sw-dot');bgDot.setAttribute('aria-hidden','true');
  const bgTitle=make('span','sw-title','后台终端');
  const bgTabs=make('div','sw-tabs');
  const bgBadge=make('span','sw-badge','');
  const bgStop=make('button','sw-chip sw-danger','停止');bgStop.type='button';bgStop.hidden=true;
  bgHead.append(bgDot,bgTitle,bgTabs,bgBadge,bgStop);
  const bgBody=make('div','sw-body');
  const bgScreen=make('div','sw-bg-screen');
  const bgProgress=make('div','sw-progress');bgProgress.innerHTML='<i></i>';bgProgress.hidden=true;
  bgBody.append(bgScreen,bgProgress);
  bgPane.append(bgHead,bgBody);

  // Interactive PTY floating popup (draggable, resizable, consistent Aieyra glass,
  // never steals half the screen away from chat; minimizes cleanly to a floating pill)
  const ptyPane=make('section','sw-pane sw-pty sw-pty-floating');
  ptyPane.hidden=true;
  const ptyHead=make('header','sw-head sw-drag-handle');
  const ptyDot=make('span','sw-dot');ptyDot.setAttribute('aria-hidden','true');
  const ptyTitle=make('span','sw-title','交互终端 · PTY');
  const ptyTabs=make('div','sw-tabs');
  const ptyBadge=make('span','sw-badge','');
  const ptyActions=make('div','sw-actions');
  const ptySplitBtn=make('button','sw-chip','展开全屏');ptySplitBtn.type='button';
  const ptyStopBtn=make('button','sw-chip sw-danger','终止');ptyStopBtn.type='button';ptyStopBtn.hidden=true;
  const ptyMinBtn=make('button','sw-icon-btn');ptyMinBtn.type='button';ptyMinBtn.title='收起为胶囊';ptyMinBtn.setAttribute('aria-label','收起为胶囊');
  ptyMinBtn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>';
  const ptyCopyPath=make('button','sw-icon-btn');ptyCopyPath.type='button';ptyCopyPath.title='复制当前终端目录路径（可用于外部 Windows Terminal）';ptyCopyPath.setAttribute('aria-label','复制终端目录');
  ptyCopyPath.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h6l2 2h6v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7z"/></svg>';
  ptyCopyPath.onclick=()=>{
    const dir=currentPty()?.workdir||'';
    if(!dir)return;
    navigator.clipboard?.writeText(dir).catch(()=>{});
    ptyCopyPath.title='已复制路径: '+dir;
  };
  ptyActions.append(ptySplitBtn,ptyCopyPath,ptyStopBtn,ptyMinBtn);
  ptyHead.append(ptyDot,ptyTitle,ptyTabs,ptyBadge,ptyActions);
  const ptyBody=make('div','sw-body');
  const ptyScreen=make('div','sw-pty-screen');
  const ptyError=make('p','sw-error');ptyError.hidden=true;
  const ptyResizeHandle=make('div','sw-resize-handle');
  ptyResizeHandle.title='拖拽调整终端大小';
  ptyResizeHandle.setAttribute('aria-hidden','true');
  ptyBody.append(ptyScreen,ptyError);
  ptyPane.append(ptyHead,ptyBody,ptyResizeHandle);

  // Restore / persist floating PTY popup geometry cleanly within viewport bounds
  const PTY_GEOM_KEY='aieyra.floatingPty.geom.v1';
  let floatGeom={left:null,top:null,width:680,height:420};
  try{
    const saved=JSON.parse(win.localStorage?.getItem(PTY_GEOM_KEY)||'null');
    if(saved&&Number.isFinite(saved.width)&&Number.isFinite(saved.height))floatGeom={...floatGeom,...saved};
  }catch{}
  const viewportSize=()=>{
    const vv=win.visualViewport;
    return {width:vv?.width??win.innerWidth,height:vv?.height??win.innerHeight,
      titlebarHeight:doc.getElementById('status-anchor')?.offsetHeight||0};
  };
  function resolvedFloatGeom(){
    return clampFloatingPtyGeometry(floatGeom,viewportSize());
  }
  function applyFloatGeom(){
    if(ptyMode!=='floating'){
      ptyPane.style.left='';ptyPane.style.top='';ptyPane.style.width='';ptyPane.style.height='';
      return;
    }
    const box=resolvedFloatGeom();
    if(!box)return;
    ptyPane.style.left=box.left+'px';
    ptyPane.style.top=box.top+'px';
    ptyPane.style.width=box.width+'px';
    ptyPane.style.height=box.height+'px';
  }
  function saveFloatGeom(){
    try{win.localStorage?.setItem(PTY_GEOM_KEY,JSON.stringify(floatGeom));}catch{}
  }
  // Drag floating PTY popup by header bar
  let dragState=null;
  const endDrag=()=>{
    const {handle,id}=dragState;
    dragState=null;
    if(handle.hasPointerCapture?.(id))handle.releasePointerCapture(id);
    delete ptyPane.dataset.dragging;
  };
  const cancelDrag=e=>{
    if(!dragState||e?.pointerId!=null&&e.pointerId!==dragState.id)return;
    floatGeom=dragState.saved;
    endDrag();
    applyFloatGeom();
    ptyController.fit();
  };
  const startDrag=e=>{
    if(dragState||ptyMode!=='floating'||e.button!==0||e.target.closest('button'))return;
    const box=resolvedFloatGeom();
    if(!box)return;
    const handle=e.currentTarget;
    try{
      handle.setPointerCapture?.(e.pointerId);
      if(handle.hasPointerCapture?.(e.pointerId)===false)return;
    }catch{return;}
    e.preventDefault();
    dragState={handle,id:e.pointerId,sx:e.clientX,sy:e.clientY,box,saved:floatGeom};
    ptyPane.dataset.dragging='true';
  };
  for(const handle of [ptyHead,ptyResizeHandle]){
    handle.addEventListener('pointerdown',startDrag);
    handle.addEventListener('lostpointercapture',cancelDrag);
  }
  const onPointerMove=e=>{
    if(!dragState||e.pointerId!==dragState.id)return;
    // A native child may take the release. Returning without the primary button cancels.
    if(e.buttons!==undefined&&(e.buttons&1)===0){cancelDrag();return;}
    const dx=e.clientX-dragState.sx,dy=e.clientY-dragState.sy;
    const {handle,box,saved}=dragState;
    if(handle===ptyHead){floatGeom={...saved,left:box.left+dx,top:box.top+dy};}
    else{floatGeom={...saved,width:Math.max(1,box.width+dx),height:Math.max(1,box.height+dy)};}
    applyFloatGeom();
    ptyController.fit();
  };
  const onPointerUp=e=>{
    if(!dragState||e.pointerId!==dragState.id)return;
    const box=resolvedFloatGeom();
    if(!box){cancelDrag();return;}
    const {box:before,saved,handle}=dragState;
    // A click or a drag against an edge must not persist the shrunken viewport
    // as the user's preferred desktop size.
    const change=handle===ptyHead?['left','top']:['width','height'];
    floatGeom={...saved};
    for(const key of change)if(box[key]!==before[key])floatGeom[key]=box[key];
    endDrag();
    if(change.some(key=>box[key]!==before[key]))saveFloatGeom();
    applyFloatGeom();
    ptyController.fit();
  };
  const onResize=()=>{
    if(dragState){cancelDrag();return;}
    if(ptyMode==='floating'&&visible&&!ptyMinimized){applyFloatGeom();ptyController.fit();}
  };
  const onVisibility=()=>{if(doc.hidden)cancelDrag();};
  const onKeyDown=e=>{if(dragState&&e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelDrag();}};
  win.addEventListener('pointermove',onPointerMove);
  win.addEventListener('pointerup',onPointerUp);
  win.addEventListener('pointercancel',cancelDrag);
  win.addEventListener('blur',cancelDrag);
  win.addEventListener('resize',onResize);
  win.visualViewport?.addEventListener('resize',onResize);
  doc.addEventListener('visibilitychange',onVisibility);
  doc.addEventListener('workspace-view-before-change',cancelDrag);
  doc.addEventListener('keydown',onKeyDown,{capture:true});

  // Floating pill when PTY is minimized so user can re-enter anytime
  const ptyPill=make('button','sw-pty-pill');ptyPill.type='button';ptyPill.hidden=true;
  ptyPill.innerHTML='<span class="sw-dot" aria-hidden="true"></span><span class="sw-pty-pill-label">交互终端</span>';

  root.replaceChildren(fgPane,bgPane,ptyPane,ptyPill);

  // Only the interactive PTY is mounted here. Foreground and background
  // receipts live in the chat stream. Their retired, hidden split panes
  // must not install terminal observers on every subsequent page switch.
  fgPane.hidden=bgPane.hidden=true;
  const ptyController=createPtyController(api,ptyScreen,{
    doc,
    onReceipt:()=>paintPtyHeader(),
    onError:msg=>{ptyError.textContent=msg||'';ptyError.hidden=!msg;},
  });

  let closed=false,visible=false,dismissedKey='',scopeKey='',lastSnapshot=null,lastScope=null,lastOperations=[];
  let sessions=[],bgSelected=0,ptySelected=0,ptyMode='none',ptyAutoOpened=new Set(),ptyMinimized=false;
  let pollTimer=0,listBusy=false,lastListAt=0,settleTimer=0,stopBusy=false;
  let previewActive=false,injectedSessions=null; // For isolated tests / AIDEBUG live verification

  const fgOperations=ops=>(ops||[]).filter(op=>SHELL_TOOLS.has(op.tool));
  const bgSessions=()=>sessions.filter(r=>r.background&&!r.tty);
  const ptySessions=()=>sessions.filter(r=>r.tty);
  const activeBg=()=>bgSessions().some(isActiveSession);
  const activePty=()=>ptySessions().some(isActiveSession);
  const currentBg=()=>bgSessions().find(r=>r.session_id===bgSelected)||bgSessions().find(isActiveSession)||bgSessions().at(-1)||null;
  const currentPty=()=>ptySessions().find(r=>r.session_id===ptySelected)||ptySessions().find(isActiveSession)||ptySessions().at(-1)||null;

  function emitState(){
    const hasBg=bgSessions().length>0;
    const hasPty=ptySessions().length>0;
    // Interactive PTY ONLY renders as floating glass popup, minimized pill, or explicit fullscreen.
    // Never resurrect the abandoned right-side foreground terminal split dock when minimizing!
    const effectivePtyMode=hasPty&&!ptyMinimized?(ptyMode==='fullscreen'?'fullscreen':'floating'):'none';
    const layout=!visible?'hidden':effectivePtyMode==='fullscreen'?'pty-full':effectivePtyMode==='floating'?'pty-float':hasPty&&ptyMinimized?'pty-pill':'hidden';
    if(layout!=='pty-float')cancelDrag();
    if(root.dataset.layout!==layout)root.dataset.layout=layout;
    if(root.dataset.ptyMode!==effectivePtyMode)root.dataset.ptyMode=effectivePtyMode;
    // Never squeeze chat column into the abandoned left/right split dock; only explicit fullscreen hides chat behind PTY.
    const dockShift=visible&&layout==='pty-full';
    doc.body.dataset.shellWork=dockShift?'true':'false';
    doc.body.dataset.shellPty=effectivePtyMode;
    onStateChange({visible:dockShift,layout,ptyMode:effectivePtyMode,hasBg,hasPty});
  }

  function paintTabs(host,list,selectedId,onPick){
    host.hidden=list.length<2;
    const existing=new Map([...host.children].map(n=>[Number(n.dataset.sid),n]));
    for(const row of list){
      let btn=existing.get(row.session_id);
      if(!btn){
        btn=make('button','sw-tab');btn.type='button';btn.dataset.sid=String(row.session_id);
        btn.onclick=()=>onPick(row.session_id);
        host.append(btn);
      }
      const text=sessionLabel(row);
      if(btn.textContent!==text)btn.textContent=text;
      btn.dataset.active=String(isActiveSession(row));
      btn.setAttribute('aria-current',String(row.session_id===selectedId));
      existing.delete(row.session_id);
    }
    for(const n of existing.values())n.remove();
  }

  function paintFgHeader(){
    const ops=fgOperations(lastOperations);
    const current=ops.filter(op=>isRunning(op.state)).at(-1)||ops.at(-1);
    const activeOp=ops.some(op=>isRunning(op.state));
    const brief=current?(activityBrief(current)||activityLabel(current)):'终端执行';
    fgTitle.textContent=brief;
    const d=current?activityData(current):{};
    const dir=shortDir(d.workdir||current?.workdir||'');
    fgMeta.textContent=dir;fgMeta.hidden=!dir;
    fgBadge.textContent=activeOp?'运行中':(current?.state==='failed'?'失败':'就绪');
    fgPane.dataset.state=activeOp?'running':(current?.state==='failed'?'failed':'idle');
  }

  function paintBgPane(){
    // Right-side split terminal dock (fgPane / bgPane) is retired; background sessions flow through chat-tool-stream.
    fgPane.hidden=true;
    bgPane.hidden=true;

    return;
  }

  function paintPtyHeader(){
    const list=ptySessions();
    const row=currentPty();
    if(!row){
      ptyPane.hidden=true;
      ptyPill.hidden=true;
      ptyController.bind(null,null,false);
      return;
    }
    ptySelected=row.session_id;
    paintTabs(ptyTabs,list,ptySelected,id=>{ptySelected=id;paintPtyPane();});
    ptyTitle.textContent='交互终端 · '+sessionLabel(row);
    ptyBadge.textContent=stateLabel(row);
    const running=isActiveSession(row);
    ptyPane.dataset.state=running?'running':isFailedSession(row)?'failed':'idle';
    ptyStopBtn.hidden=!running;
    ptyStopBtn.disabled=stopBusy;
    ptySplitBtn.textContent=ptyMode==='fullscreen'?'悬浮窗口':'展开全屏';
    ptyPill.querySelector('.sw-pty-pill-label').textContent='交互终端 · '+(running?'运行中':'已结束');
    ptyPill.dataset.state=running?'running':'idle';
  }

  function paintPtyPane(){
    const row=currentPty();
    if(!visible||!row){
      ptyPane.hidden=true;
      ptyPill.hidden=true;
      ptyController.bind(null,null,false);
      return;
    }
    if(ptyMode==='none')ptyMode='floating';
    paintPtyHeader();
    ptyPane.hidden=ptyMinimized;
    ptyPill.hidden=!ptyMinimized;
    applyFloatGeom();
    ptyController.bind(lastScope,row,!ptyMinimized&&visible);
    if(!ptyMinimized){
      win.requestAnimationFrame(()=>ptyController.fit());
      win.setTimeout(()=>ptyController.fit(),80);
    }
  }

  async function terminateSession(row){
    if(!row||!lastScope||stopBusy||typeof api.terminalInput!=='function')return;
    stopBusy=true;paintBgPane();paintPtyHeader();
    try{
      await api.terminalInput({
        ...lastScope,session_id:row.session_id,session_generation:row.generation,
        request_id:crypto.randomUUID(),terminate:true,
      });
      lastListAt=0;void pollSessions();
    }catch(error){
      ptyError.textContent=error.message||'停止失败';ptyError.hidden=false;
    }finally{
      stopBusy=false;paintBgPane();paintPtyHeader();
    }
  }

  fgClose.onclick=()=>{
    dismissedKey=scopeKey;
    visible=false;
    root.hidden=true;
    ptyController.bind(null,null,false);
    emitState();
  };
  bgStop.onclick=()=>void terminateSession(currentBg());
  ptyStopBtn.onclick=()=>void terminateSession(currentPty());
  ptySplitBtn.onclick=()=>{
    ptyMode=ptyMode==='fullscreen'?'floating':'fullscreen';
    emitState();
    paintBgPane();
    paintPtyPane();
    win.requestAnimationFrame(()=>ptyController.fit());
  };
  ptyMinBtn.onclick=()=>{
    ptyMinimized=true;
    emitState();
    paintBgPane();
    paintPtyPane();
  };
  ptyPill.onclick=()=>{
    ptyMinimized=false;
    if(ptyMode==='none')ptyMode='floating';
    emitState();
    paintBgPane();
    paintPtyPane();
    win.requestAnimationFrame(()=>{ptyController.fit();ptyController.focus();});
  };

  async function pollSessions(){
    if(closed||!lastScope||listBusy||Date.now()-lastListAt<700)return;
    if(injectedSessions){
      applySessions(injectedSessions);
      return;
    }
    if(typeof api.terminals!=='function')return;
    listBusy=true;lastListAt=Date.now();
    const target={...lastScope};
    try{
      const result=await api.terminals(target);
      if(closed||!lastScope||lastScope.task_id!==target.task_id||lastScope.agent_id!==target.agent_id||lastScope.generation!==target.generation)return;
      if(result?.ok!==false&&!result?.unchanged){
        applySessions(result.sessions||[]);
      }
    }catch{}
    finally{listBusy=false;}
  }

  function applySessions(nextRows){
    sessions=Array.isArray(nextRows)?nextRows.map(r=>({...r})):[];
    // Auto-open interactive PTY as a minimized pill by default so it never pops over chat uninvited;
    // the user can click the pill anytime to open the floating glass PTY window.
    const freshPty=ptySessions().find(r=>isActiveSession(r)&&!ptyAutoOpened.has(r.session_id));
    if(freshPty){
      ptyAutoOpened.add(freshPty.session_id);
      ptySelected=freshPty.session_id;
      ptyMinimized=true;
      ptyMode='floating';
    }
    emitState();
    paintBgPane();
    paintPtyPane();
  }

  function syncTimer(){
    const need=visible&&!closed&&!doc.hidden&&(activeBg()||activePty()||fgOperations(lastOperations).some(op=>isRunning(op.state)));
    if(need&&!pollTimer){
      pollTimer=win.setInterval(()=>{
        if(closed||doc.hidden||!visible){win.clearInterval(pollTimer);pollTimer=0;return;}
        void pollSessions();
      },850);
    }else if(!need&&pollTimer){
      win.clearInterval(pollTimer);pollTimer=0;
    }
  }

  function update({snapshot,operations=[],active=false,hidden=false,flowKey='',_fromPreview=false}={}){
    if(closed)return false;
    if(previewActive&&!_fromPreview)return visible;
    lastSnapshot=snapshot;
    lastOperations=operations||[];
    const role=snapshot?.roles?.find(r=>r.role==='matrix');
    const nextScope=role?.id&&role.generation>0?{task_id:snapshot.session_id,agent_id:role.id,generation:role.generation}:null;
    const nextScopeKey=JSON.stringify([snapshot?.core_epoch,snapshot?.session_id,role?.id,flowKey]);
    if(nextScopeKey!==scopeKey){
      scopeKey=nextScopeKey;
      dismissedKey='';
      sessions=[];bgSelected=0;ptySelected=0;ptyMode='none';ptyMinimized=false;ptyAutoOpened.clear();
      ptyError.textContent='';ptyError.hidden=true;
      win.clearTimeout(settleTimer);settleTimer=0;
    }
    lastScope=nextScope;

    const shellOps=fgOperations(lastOperations);
    const hasInteractivePty=activePty()||ptySessions().length>0||shellOps.some(op=>op?.preview?.tty||op?.tty);
    const hasShellWork=hasInteractivePty||(previewActive&&((injectedSessions||[]).some(r=>r?.tty)||ptySessions().length>0));
    const shouldShow=!hidden&&!doc.hidden&&dismissedKey!==scopeKey&&(hasShellWork&&(active||!!settleTimer||activePty()||previewActive));

    if(!active&&hasShellWork&&visible&&!activePty()&&!settleTimer&&!injectedSessions){
      // Auto-dismiss finished PTY popup/pill shortly after completion.
      settleTimer=win.setTimeout(()=>{
        settleTimer=0;
        if(!closed&&!activePty()){
          visible=false;root.hidden=true;
          ptyController.bind(null,null,false);
          emitState();
        }
      },4000);
    }else if(active&&settleTimer){
      win.clearTimeout(settleTimer);settleTimer=0;
    }

    const entering=shouldShow&&!visible;
    visible=shouldShow;
    root.hidden=!visible;

    if(!visible){
      ptyController.bind(null,null,false);
      syncTimer();
      emitState();
      return false;
    }

    emitState();
    fgPane.hidden=true;

    paintBgPane();
    paintPtyPane();
    void pollSessions();
    syncTimer();

    if(entering&&motionAllowed(doc)){
      animateUI(root,[{opacity:0,transform:'translateY(10px) scale(.985)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.84,.24,1)',key:'shell-stage-enter'});
    }
    return root.dataset.layout==='pty-full';
  }

  return {
    update,
    get visible(){return visible;},
    get ptyMode(){return root.dataset.ptyMode;},
    get layout(){return root.dataset.layout;},
    // Test / AIDEBUG hook for visual verification of Foreground + Background + PTY states.
    setPreviewFixture(fixture){
      if(!fixture){
        previewActive=false;
        injectedSessions=null;
        sessions=[];ptyMode='none';ptyMinimized=false;ptyAutoOpened.clear();
        visible=false;root.hidden=true;
        const previewHost=bgScreen.querySelector('.sw-bg-preview');
        if(previewHost)previewHost.hidden=true;
        ptyController.bind(null,null,false);
        emitState();
        return;
      }
      previewActive=true;
      injectedSessions=fixture.sessions||[];
      dismissedKey='';
      ptyAutoOpened.clear();
      const snap=fixture.snapshot||{core_epoch:'preview',session_id:'preview',roles:[{role:'matrix',id:'matrix',generation:1,state:'running'}]};
      update({
        snapshot:snap,
        operations:fixture.operations||[],
        active:fixture.active!==false,
        hidden:false,
        flowKey:fixture.flowKey||'preview',
        _fromPreview:true,
      });
      // Apply explicit session & PTY mode after scope reset inside update()
      sessions=injectedSessions.map(r=>({...r}));
      ptyMode=fixture.ptyMode||(ptySessions().length?'fullscreen':'none');
      ptyMinimized=!!fixture.ptyMinimized;
      for(const r of ptySessions())ptyAutoOpened.add(r.session_id);
      visible=ptySessions().length>0;
      root.hidden=!visible;
      emitState();
      fgPane.hidden=true;
      paintBgPane();
      paintPtyPane();
    },
    close(){
      if(closed)return;
      closed=true;
      cancelDrag();
      for(const handle of [ptyHead,ptyResizeHandle]){
        handle.removeEventListener('pointerdown',startDrag);
        handle.removeEventListener('lostpointercapture',cancelDrag);
      }
      win.clearInterval(pollTimer);win.clearTimeout(settleTimer);
      win.removeEventListener('pointermove',onPointerMove);
      win.removeEventListener('pointerup',onPointerUp);
      win.removeEventListener('pointercancel',cancelDrag);
      win.removeEventListener('blur',cancelDrag);
      win.removeEventListener('resize',onResize);
      win.visualViewport?.removeEventListener('resize',onResize);
      doc.removeEventListener('visibilitychange',onVisibility);
      doc.removeEventListener('workspace-view-before-change',cancelDrag);
      doc.removeEventListener('keydown',onKeyDown,{capture:true});
      ptyController.close();
      delete doc.body.dataset.shellWork;delete doc.body.dataset.shellPty;
      root.replaceChildren();root.hidden=true;
    },
  };
}
