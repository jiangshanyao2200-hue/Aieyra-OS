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
import {Unicode11Addon} from './vendor/xterm-unicode11.mjs';
import {SearchAddon} from './vendor/xterm-search.mjs';
import {WebLinksAddon} from './vendor/xterm-web-links.mjs';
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

const UTF8_ENCODER=new TextEncoder();
const MAX_INPUT_QUEUE_BYTES=256*1024;
const INPUT_CHUNK_BYTES=3500;
const SYNC_BEGIN='\x1b[?2026h';
const SYNC_END='\x1b[?2026l';
const SYNC_MAX_BUF=65536;

// Slice a string at a UTF-8 code-point boundary so Core's 4 KiB per-request
// input limit never rejects large bracketed pastes or splits CJK/emoji pairs.
function sliceUtf8Bytes(text,maxBytes){
  if(!text)return ['',''];
  if(UTF8_ENCODER.encode(text).length<=maxBytes)return [text,''];
  let bytes=0,idx=0;
  while(idx<text.length){
    const cp=text.codePointAt(idx);
    const step=cp>0xffff?2:1;
    const width=cp<0x80?1:cp<0x800?2:cp<0x10000?3:4;
    if(bytes+width>maxBytes)break;
    bytes+=width;idx+=step;
  }
  if(idx===0)idx=text.codePointAt(0)>0xffff?2:1;
  return [text.slice(0,idx),text.slice(idx)];
}

// Convert dragged Windows file paths for WSL terminals and safely quote spaces.
function formatDroppedPath(raw,wsl=false){
  let p=String(raw||'').trim();
  if(!p)return '';
  if(p.startsWith('file://')){
    try{
      p=decodeURIComponent(new URL(p).pathname);
      if(/^\/[A-Za-z]:/.test(p))p=p.slice(1);
    }catch{}
  }
  if(wsl){
    const m=p.match(/^([A-Za-z]):[\\/](.*)$/);
    if(m)p='/mnt/'+m[1].toLowerCase()+'/'+m[2].replace(/\\/g,'/');
  }
  if(/[\s"'`$;&|<>()[\]{}*?!]/.test(p)){
    return wsl?`'${p.replace(/'/g,`'"'"'`)}'`:`"${p.replace(/"/g,'\\"')}"`;
  }
  return p;
}

// Strip a familiar shell prompt prefix from a terminal buffer line so the
// IDE autocomplete engine sees only the active command the user is editing.
function stripPromptPrefix(line){
  const m=line.match(/^(?:(?:╰─\s*)?(?:PS|CMD)(?:\s+[^>]*)?>\s*|◈\s+debian\s+[^\n$]*\$\s*|[^@>\s]+@[^:\s]+:[^$#\n]*[$#]\s*|[A-Za-z]:\\[^>]*>\s*|[❯➜$#>]\s+)/);
  return m?line.slice(m[0].length):line;
}

// DEC Mode 2026 Synchronized Output filter (?2026h ... ?2026l):
// buffers partial TUI redraw frames from Claude/Codex/Gemini/htop until ?2026l
// arrives (or a 90ms safety deadline expires) so screen updates never flicker.
function createSyncOutputFilter(onFlush,setTimer,clearTimer){
  let inSync=false,buf='',carry='',deadline=0;
  const clearDeadline=()=>{if(deadline){clearTimer(deadline);deadline=0;}};
  const flushSync=()=>{
    clearDeadline();
    if(buf){const out=buf;buf='';onFlush(out);}
    inSync=false;
  };
  return {
    push(chunk){
      if(!chunk)return '';
      let data=carry+chunk;carry='';
      // Hold any trailing prefix of "\x1b[?2026h"/"\x1b[?2026l" across chunk splits.
      const escIdx=data.lastIndexOf('\x1b');
      if(escIdx>=0&&data.length-escIdx<SYNC_BEGIN.length){
        const tail=data.slice(escIdx);
        if(SYNC_BEGIN.startsWith(tail)||SYNC_END.startsWith(tail)){
          carry=tail;data=data.slice(0,escIdx);
        }
      }
      if(!inSync&&!data.includes(SYNC_BEGIN)&&!data.includes(SYNC_END))return data;
      let immediate='',pos=0;
      while(pos<data.length){
        if(!inSync){
          const b=data.indexOf(SYNC_BEGIN,pos);
          if(b<0){immediate+=data.slice(pos).replaceAll(SYNC_END,'');break;}
          immediate+=data.slice(pos,b).replaceAll(SYNC_END,'');
          inSync=true;pos=b+SYNC_BEGIN.length;
          clearDeadline();deadline=setTimer(flushSync,90);
        }else{
          const e=data.indexOf(SYNC_END,pos);
          if(e<0){
            buf+=data.slice(pos).replaceAll(SYNC_BEGIN,'');
            if(buf.length>=SYNC_MAX_BUF){immediate+=buf;buf='';inSync=false;clearDeadline();}
            break;
          }
          buf+=data.slice(pos,e).replaceAll(SYNC_BEGIN,'');
          immediate+=buf;buf='';inSync=false;clearDeadline();
          pos=e+SYNC_END.length;
        }
      }
      return immediate;
    },
    reset(){clearDeadline();inSync=false;buf='';carry='';},
  };
}

// Interactive PTY controller backed by xterm.js + Core workspace.terminal_{read,input,resize}.
export function createPtyController(api,host,{
  doc=document,onReceipt=()=>{},onError=()=>{},
  onTitle=()=>{},onCwd=()=>{},onBlock=()=>{},onOpenLink=null,onKey=null,onEndedKey=null,onDataSent=()=>{},isWsl=()=>false,
}={}){
  const win=doc.defaultView;
  const setTimer=(fn,ms)=>(win.setTimeout||setTimeout)(fn,ms);
  const clearTimer=id=>(win.clearTimeout||clearTimeout)(id);
  let term=null,fit=null,searchAddon=null,webglAddon=null,webglEnabled=false;
  let identity='',epoch=0,offset=0,busy=false,visible=false,closed=false;
  let scope=null,row=null,ready=false,inputClient='',inputSequence=0,inputQueue='',inputSending=false,inputFailed=false,waiting='',nextSize='',sentSize='';
  let pollTimer=0,previewSeeded='';
  let promptRow=-1,promptCol=0,execStartRow=-1,execStartAt=0,lastBlockStart=-1,lastBlockEnd=-1;
  const currentKey=()=>scope&&row?[scope.task_id,scope.agent_id,scope.generation,row.session_id,row.generation].join(':'):'';
  const targetOf=()=>({...scope,session_id:row.session_id,session_generation:row.generation});
  const drained=()=>ready&&row&&!isActiveSession(row)&&(row.exit_code!=null||isFailedSession(row))&&offset>=Number(row.logged_bytes||0);
  const interactive=()=>!!row?.tty&&row?.state==='running';
  const acceptsInput=()=>!!row?.tty&&(row?.state==='running'||row?.state==='starting');
  const stdinOff=()=>!visible||!acceptsInput()||inputFailed;
  const live=(ticket,key)=>!closed&&ticket===epoch&&identity===key&&currentKey()===key;
  const clearPoll=()=>{if(pollTimer){clearTimer(pollTimer);pollTimer=0;}};
  const syncFilter=createSyncOutputFilter(flushed=>{if(term&&flushed)term.write(flushed);},setTimer,clearTimer);
  const openUri=(uri,event)=>{
    if(!uri||!/^(https?:|mailto:)/i.test(uri))return;
    if(typeof onOpenLink==='function'){onOpenLink(uri,event);return;}
    api?.openLink?.(uri);
  };
  function check(response,target){
    if(response?.ok===false)throw Error(response.error?.message||response.error||'终端操作失败');
    if(response?.task_id!==target.task_id||response.agent_id!==target.agent_id||response.generation!==target.generation)throw Error('终端任务已变化');
    const r=response.result;
    if(r?.ok===false)throw Error(r.error?.message||'终端操作失败');
    if(r?.session_id!==target.session_id||r.generation!==target.session_generation)throw Error('终端会话已变化');
    return r;
  }
  function disposeWebgl(){
    if(!webglAddon)return;
    try{webglAddon.dispose();}catch{}
    webglAddon=null;
  }
  function disposeTerm(){
    epoch++;
    clearPoll();syncFilter.reset();disposeWebgl();
    term?.dispose();term=null;fit=null;searchAddon=null;
    host.replaceChildren();
    identity='';offset=0;busy=false;ready=false;previewSeeded='';
    inputQueue='';inputSending=false;inputFailed=false;waiting='';nextSize='';sentSize='';
    promptRow=-1;promptCol=0;execStartRow=-1;execStartAt=0;lastBlockStart=-1;lastBlockEnd=-1;
  }
  function enqueueInput(data){
    if(!data||!visible||inputFailed||!acceptsInput())return false;
    if(UTF8_ENCODER.encode(inputQueue+data).length>MAX_INPUT_QUEUE_BYTES){
      onError('单次粘贴内容超过 256 KiB 上限，超出部分未发送。');
      return false;
    }
    inputQueue+=data;
    onDataSent(data);
    void flushInput();
    return true;
  }
  async function applyWebgl(enable){
    webglEnabled=!!enable;
    if(!term)return webglEnabled;
    if(!webglEnabled){disposeWebgl();return false;}
    if(webglAddon)return true;
    try{
      const {WebglAddon}=await import('./vendor/xterm-webgl.mjs');
      if(!term||!webglEnabled||closed)return false;
      const addon=new WebglAddon();
      addon.onContextLoss?.(()=>{disposeWebgl();webglEnabled=false;});
      term.loadAddon(addon);
      webglAddon=addon;
      return true;
    }catch{
      webglEnabled=false;disposeWebgl();return false;
    }
  }
  function ensure(){
    const key=currentKey();
    if(identity===key&&term)return;
    disposeTerm();
    if(!key)return;
    identity=key;inputClient=crypto.randomUUID();inputSequence=0;
    term=new Terminal({
      cols:row.columns||120,rows:row.rows||30,allowTransparency:true,allowProposedApi:true,scrollback:10000,
      fontSize:13.5,lineHeight:1.44,letterSpacing:0.15,
      fontFamily:'"Cascadia Code", "JetBrains Mono", "Cascadia Mono", Consolas, monospace',
      cursorBlink:motionAllowed(doc),cursorStyle:'bar',cursorWidth:2,cursorInactiveStyle:'outline',
      disableStdin:stdinOff(),convertEol:!row.tty,
      linkHandler:{activate(event,uri){openUri(uri,event);}},
      // A transparent dark reference lets xterm contrast-check ANSI text while
      // the desktop supplies a single continuous backdrop behind the PTY.
      minimumContrastRatio:4.5,
      theme:{
        background:'#10182700',foreground:'#f1f5ff',cursor:'#7ef7d0',cursorAccent:'#0b111e',
        selectionBackground:'#7eb6ff55',selectionInactiveBackground:'#7eb6ff30',
        black:'#5a6882',red:'#ff8799',green:'#7cebb7',yellow:'#f8d78b',
        blue:'#86b8ff',magenta:'#d8a6ff',cyan:'#72e0f5',white:'#e6eefb',
        brightBlack:'#95a7c2',brightRed:'#ffabb6',brightGreen:'#a6f8d0',brightYellow:'#ffe5a3',
        brightBlue:'#b0d1ff',brightMagenta:'#eac6ff',brightCyan:'#a2f4ff',brightWhite:'#ffffff'
      }
    });
    // Parse standard terminal OSC sequences for live title, CWD, and command blocks.
    // Leave OSC 8 unhandled here so xterm's built-in hyperlink linkHandler activates it.
    term.parser.registerOscHandler(0,data=>{onTitle(String(data||''));return true;});
    term.parser.registerOscHandler(2,data=>{onTitle(String(data||''));return true;});
    term.parser.registerOscHandler(1,()=>true);
    term.parser.registerOscHandler(52,()=>true);
    term.parser.registerOscHandler(7,data=>{
      const raw=String(data||'');
      if(raw.startsWith('file://')){
        try{
          let p=decodeURIComponent(new URL(raw).pathname);
          if(/^\/[A-Za-z]:/.test(p))p=p.slice(1);
          if(p)onCwd(p);
        }catch{}
      }
      return true;
    });
    term.parser.registerOscHandler(9,data=>{
      const raw=String(data||'');
      if(raw.startsWith('9;')){const cwd=raw.slice(2).trim();if(cwd)onCwd(cwd);}
      return true;
    });
    term.parser.registerOscHandler(133,data=>{
      const parts=String(data||'').split(';');
      const kind=parts[0];
      const buf=term?.buffer?.active;
      const absRow=buf?buf.baseY+buf.cursorY:-1;
      if(kind==='A'){
        promptRow=absRow;promptCol=0;
        onBlock({type:'A',row:absRow});
      }else if(kind==='B'){
        promptRow=absRow;promptCol=buf?buf.cursorX:0;
        onBlock({type:'B',row:absRow,col:promptCol});
      }else if(kind==='C'){
        execStartRow=absRow;execStartAt=Date.now();
        onBlock({type:'C',row:absRow});
      }else if(kind==='D'){
        const exitCode=parts.length>1&&parts[1]!==''?Number(parts[1]):null;
        const durationMs=execStartAt?Date.now()-execStartAt:null;
        lastBlockStart=execStartRow>=0?execStartRow:promptRow;
        lastBlockEnd=absRow;
        execStartAt=0;
        onBlock({type:'D',exitCode:Number.isFinite(exitCode)?exitCode:null,durationMs,startRow:lastBlockStart,endRow:lastBlockEnd});
      }
      return true;
    });
    fit=new FitAddon();term.loadAddon(fit);
    try{const u11=new Unicode11Addon();term.loadAddon(u11);term.unicode.activeVersion='11';}catch{}
    try{searchAddon=new SearchAddon();term.loadAddon(searchAddon);}catch{searchAddon=null;}
    try{term.loadAddon(new WebLinksAddon((event,uri)=>openUri(uri,event)));}catch{}
    openTerminal(term,host,doc);
    if(webglEnabled)void applyWebgl(true);
    term.attachCustomKeyEventHandler(event=>{
      if(event.type==='keydown'&&!acceptsInput()&&typeof onEndedKey==='function'){
        if(onEndedKey(event)===false)return false;
      }
      if(typeof onKey==='function'&&onKey(event)===false)return false;
      if(event.key==='Escape')event.stopPropagation();
      if(event.type==='keydown'){
        // Shift+Enter inserts a multiline newline for Claude/Codex/Gemini CLIs instead of submitting.
        if(event.key==='Enter'&&event.shiftKey&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&acceptsInput()){
          event.preventDefault();event.stopPropagation();
          enqueueInput('\x1b\r');
          return false;
        }
        // Ctrl+Shift+C copies selection; Ctrl+Shift+V pastes clipboard seamlessly.
        if(event.ctrlKey&&event.shiftKey&&!event.altKey&&!event.metaKey){
          const k=event.key.toLowerCase();
          if(k==='c'&&term.hasSelection()){
            event.preventDefault();
            win.navigator?.clipboard?.writeText?.(term.getSelection()).catch(()=>{});
            return false;
          }
          if(k==='v'&&acceptsInput()){
            event.preventDefault();
            win.navigator?.clipboard?.readText?.().then(txt=>{if(txt)enqueueInput(txt);}).catch(()=>{});
            return false;
          }
        }
      }
      return true;
    });
    term.onData(data=>{enqueueInput(data);});
    term.onResize(({cols,rows})=>{nextSize=cols+':'+rows;});
    if(typeof row.preview_vt==='string'&&row.preview_vt&&previewSeeded!==key){
      previewSeeded=key;
      ready=true;
      term.options.disableStdin=stdinOff();
      term.write(row.preview_vt);
      win.requestAnimationFrame(()=>{try{fit?.fit();}catch{}});
      setTimer(()=>{if(term&&visible)try{fit?.fit();}catch{}},80);
    }
  }
  async function flushInput(){
    if(!term||inputSending||waiting||!inputQueue||inputFailed||!visible||!interactive()||row?.input_state==='pending')return;
    if(typeof api.terminalInput!=='function')return;
    const ticket=epoch,key=identity,target=targetOf();
    const [chars,rest]=sliceUtf8Bytes(inputQueue,INPUT_CHUNK_BYTES);
    inputQueue=rest;inputSending=true;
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
  function schedulePoll(ms){
    clearPoll();
    if(closed||!visible||doc.hidden||!term||row?.preview_vt||drained())return;
    pollTimer=setTimer(()=>{pollTimer=0;if(!doc.hidden)void pollNow();},ms);
  }
  async function pollNow(){
    if(!term||!visible||busy||closed||!scope||!row||typeof api.terminalRead!=='function'||row.preview_vt)return;
    const ticket=epoch,key=identity,target=targetOf(),tty=!!row.tty;
    busy=true;
    let hadChunk=false,hadError=false;
    try{
      const r=check(await api.terminalRead({...target,offset,terminal:tty,wait_ms:200}),target);
      if(!live(ticket,key))return;
      const {terminal_output,output,...meta}=r;
      Object.assign(row,meta);onReceipt(meta);
      if(waiting&&r.input_id===waiting&&r.input_state!=='pending'){
        waiting='';
        if(r.input_state!=='written'){inputFailed=true;inputQueue='';onError('按键写入未确认');}
      }
      if(!Number.isSafeInteger(r.next_offset)||r.next_offset<offset)throw Error('终端输出游标异常');
      const rawChunk=tty?terminal_output:output;
      hadChunk=!!rawChunk;
      const chunk=tty?syncFilter.push(rawChunk):rawChunk;
      if(chunk){const currentTerm=term;await new Promise(resolve=>currentTerm.write(chunk,resolve));}
      if(!live(ticket,key))return;
      offset=r.next_offset;
      ready=offset>=r.logged_bytes||!rawChunk;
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
    }catch(error){
      hadError=true;
      if(live(ticket,key))onError(error.message);
    }finally{
      if(live(ticket,key)){
        busy=false;
        // Completed logs stay readable without polling a closed PTY forever.
        if(drained()){clearPoll();}
        else{
          void flushInput();
          schedulePoll(hadError?600:hadChunk?0:16);
        }
      }
    }
  }
  const onVisibility=()=>{if(!closed&&visible&&!doc.hidden&&!drained())void pollNow();};
  doc.addEventListener?.('visibilitychange',onVisibility);
  const onDragOver=e=>{
    if(!visible||!interactive())return;
    if(e.dataTransfer?.types?.includes('Files')||e.dataTransfer?.types?.includes('text/uri-list')){
      e.preventDefault();e.dataTransfer.dropEffect='copy';
      host.dataset.dragover='true';
    }
  };
  const onDragLeave=()=>{delete host.dataset.dragover;};
  const onDrop=e=>{
    delete host.dataset.dragover;
    if(!visible||!interactive())return;
    const files=[...(e.dataTransfer?.files||[])];
    const wsl=!!isWsl();
    let items=files.map(f=>formatDroppedPath(f.path||f.name,wsl)).filter(Boolean);
    if(!items.length){
      const uriList=e.dataTransfer?.getData?.('text/uri-list')||'';
      items=uriList.split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>formatDroppedPath(l,wsl)).filter(Boolean);
    }
    if(items.length){
      e.preventDefault();e.stopPropagation();
      enqueueInput(items.join(' ')+' ');
      term?.focus();
    }
  };
  host.addEventListener?.('dragover',onDragOver);
  host.addEventListener?.('dragleave',onDragLeave);
  host.addEventListener?.('drop',onDrop);
  let fitFrame=0;
  const scheduleFit=()=>{
    if(fitFrame||closed)return;
    fitFrame=win.requestAnimationFrame(()=>{
      fitFrame=0;
      if(!closed&&visible&&term&&fit&&ready)try{fit.fit();}catch{}
    });
  };
  const cancelFit=()=>{if(fitFrame){win.cancelAnimationFrame?.(fitFrame);fitFrame=0;}};
  // xterm fit() mutates viewport scroll geometry; defer out of the RO delivery turn.
  const resizeObserver=new win.ResizeObserver(scheduleFit);
  resizeObserver.observe(host);
  function readBufferRange(startRow,endRow){
    if(!term?.buffer?.active)return '';
    const buf=term.buffer.active;
    const from=Math.max(0,startRow),to=Math.min(buf.length-1,endRow);
    const out=[];
    for(let i=from;i<=to;i++){
      const line=buf.getLine(i);
      if(!line)continue;
      const text=line.translateToString(true);
      if(line.isWrapped&&out.length)out[out.length-1]+=text;
      else out.push(text);
    }
    return out.join('\n').trim();
  }
  return {
    bind(nextScope,nextRow,nextVisible){
      if(closed)return;
      scope=nextScope;row=nextRow;
      const show=!!(nextVisible&&scope&&row);
      // Never let a late read or pending input latch the new session's
      // busy flag. Folding the very same terminal retains its log and cursor.
      if(identity&&identity!==currentKey()||show&&!visible&&inputFailed)disposeTerm();
      visible=show;
      if(!visible){
        cancelFit();clearPoll();
        if(term)term.options.disableStdin=true;
        return;
      }
      ensure();if(term)term.options.disableStdin=stdinOff();
      if(!row.preview_vt&&!drained()){
        void pollNow();
      }else{clearPoll();}
    },
    fit(){if(!closed&&visible&&term&&fit)try{fit.fit();}catch{}},
    focus(){if(!closed&&visible)term?.focus();},
    scrollToBottom(){if(!closed)term?.scrollToBottom();},
    clear(){if(!closed)term?.clear();},
    sendInput(text){return enqueueInput(text);},
    isInteractive(){return !closed&&visible&&ready&&interactive()&&!inputFailed;},
    search(query,opts={}){
      if(!searchAddon||!query)return false;
      return searchAddon.findNext(query,{incremental:!!opts.incremental,caseSensitive:!!opts.caseSensitive,regex:!!opts.regex});
    },
    findPrevious(query,opts={}){
      if(!searchAddon||!query)return false;
      return searchAddon.findPrevious(query,{caseSensitive:!!opts.caseSensitive,regex:!!opts.regex});
    },
    clearSearch(){try{searchAddon?.clearDecorations?.();}catch{}},
    setWebgl(enable){return applyWebgl(enable);},
    isWebgl(){return !!webglAddon;},
    getCursorRect(){
      if(!term||!host)return null;
      const buf=term.buffer?.active;if(!buf)return null;
      const screen=host.querySelector?.('.xterm-screen');
      if(!screen)return null;
      const hostRect=host.getBoundingClientRect();
      const screenRect=screen.getBoundingClientRect();
      const cellW=term._core?._renderService?.dimensions?.css?.cell?.width||(screenRect.width/Math.max(1,term.cols));
      const cellH=term._core?._renderService?.dimensions?.css?.cell?.height||(screenRect.height/Math.max(1,term.rows));
      return {
        left:Math.max(0,(screenRect.left-hostRect.left)+buf.cursorX*cellW),
        top:Math.max(0,(screenRect.top-hostRect.top)+buf.cursorY*cellH),
        height:cellH||20,
      };
    },
    getActiveLine(){
      if(!term?.buffer?.active)return null;
      const buf=term.buffer.active;
      const absRow=buf.baseY+buf.cursorY;
      // Gather any wrapped continuation lines belonging to this logical input line.
      let startRow=absRow;
      while(startRow>0&&buf.getLine(startRow)?.isWrapped)startRow--;
      let raw='',cursorOffset=0;
      for(let r=startRow;r<=absRow;r++){
        const l=buf.getLine(r);if(!l)continue;
        if(r<absRow){
          const txt=l.translateToString(false);
          raw+=txt;cursorOffset+=txt.length;
        }else{
          const txt=l.translateToString(true);
          raw+=txt;cursorOffset+=Math.min(buf.cursorX,txt.length);
        }
      }
      const beforeCursor=raw.slice(0,cursorOffset);
      // If OSC 133;B recorded the exact prompt boundary on this line, slice cleanly;
      // otherwise strip familiar PS/bash/cmd prompts.
      let cmd='';
      if(promptRow===startRow&&promptCol>0&&beforeCursor.length>=promptCol){
        cmd=beforeCursor.slice(promptCol);
      }else{
        cmd=stripPromptPrefix(beforeCursor);
      }
      return {line:cmd,raw:beforeCursor,row:absRow,col:buf.cursorX};
    },
    getRecentOutput(maxLines=80){
      if(!term?.buffer?.active)return '';
      const buf=term.buffer.active;
      return readBufferRange(Math.max(0,buf.length-maxLines),buf.length-1);
    },
    getLastBlockOutput(maxLines=100){
      if(!term?.buffer?.active)return '';
      const buf=term.buffer.active;
      if(lastBlockStart>=0&&lastBlockEnd>=lastBlockStart){
        const text=readBufferRange(Math.max(lastBlockStart,lastBlockEnd-maxLines),lastBlockEnd);
        if(text)return text;
      }
      return readBufferRange(Math.max(0,buf.length-maxLines),buf.length-1);
    },
    reset(){cancelFit();disposeTerm();},
    close(){
      closed=true;cancelFit();clearPoll();
      doc.removeEventListener?.('visibilitychange',onVisibility);
      host.removeEventListener?.('dragover',onDragOver);
      host.removeEventListener?.('dragleave',onDragLeave);
      host.removeEventListener?.('drop',onDrop);
      resizeObserver.disconnect();disposeTerm();
    },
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
  const onVisibility=()=>{
    if(doc.hidden){cancelDrag();syncTimer();}
    else{syncTimer();if(visible)void pollSessions();}
  };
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
    if(closed||!row||!lastScope||stopBusy||typeof api.terminalInput!=='function')return;
    const startScope=scopeKey;
    stopBusy=true;paintBgPane();paintPtyHeader();
    try{
      const res=await api.terminalInput({
        ...lastScope,session_id:row.session_id,session_generation:row.generation,
        request_id:crypto.randomUUID(),terminate:true,
      });
      if(closed||scopeKey!==startScope)return;
      if(res?.ok===false)throw Error(res.error?.message||res.error||'停止失败');
      if(res?.result?.ok===false)throw Error(res.result.error?.message||res.result.error||'停止失败');
      ptyError.textContent='';ptyError.hidden=true;
      lastListAt=0;void pollSessions();
    }catch(error){
      if(closed||scopeKey!==startScope)return;
      ptyError.textContent=error.message||'停止失败';ptyError.hidden=false;
    }finally{
      stopBusy=false;
      if(!closed&&scopeKey===startScope){paintBgPane();paintPtyHeader();}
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
    syncTimer();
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
    syncTimer();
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
      lastListAt=0;
      sessions=[];bgSelected=0;ptySelected=0;ptyMode='none';ptyMinimized=false;ptyAutoOpened.clear();
      ptyError.textContent='';ptyError.hidden=true;
      win.clearTimeout(settleTimer);settleTimer=0;
    }
    lastScope=nextScope;

    const shellOps=fgOperations(lastOperations);
    const hasInteractivePty=activePty()||ptySessions().length>0||shellOps.some(op=>activityData(op)?.tty||op?.tty);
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
