// AI-NODE: os.terminal.enhance | 终端智能补全浮层、搜索栏与 OSC 133 命令块交互桥 | workspace.computer | workspace.computer
import {matchSpecCompletions,computeCompletionEdit} from './terminal-specs.mjs';

const AC_STORAGE_KEY='os.terminal.autocomplete';
const KIND_META={
 cmd:['命令','cmd'],
 sub:['子命令','sub'],
 flag:['参数','flag'],
 dir:['目录','dir'],
 path:['文件','path'],
 branch:['分支','branch'],
 script:['脚本','script'],
 history:['历史','history'],
};

function canUseDom(el){
 return !!(el&&typeof el.getBoundingClientRect==='function'&&typeof document?.createElement==='function');
}

// Send a terminal output snippet straight into Eyra's Home chat composer if mounted,
// falling back to clipboard copy cleanly so the user never loses diagnostics.
export function sendSnippetToEyra(text,{project='',exitCode=null,cwd=''}={}){
 const snippet=String(text||'').trim().slice(-3200);
 if(!snippet)return {sent:false,copied:false,message:'当前终端没有可发送的输出内容'};
 const header=[
  '请帮我分析这条终端输出并给出修复方案：',
  project?'项目：'+project:'',
  cwd?'目录：'+cwd:'',
  exitCode!=null?'退出码：'+exitCode:'',
 ].filter(Boolean).join('  ');
 const payload=header+'\n```text\n'+snippet+'\n```';
 const input=document.getElementById?.('message');
 if(input&&'value' in input){
  input.value=input.value?input.value.trimEnd()+'\n\n'+payload:payload;
  input.dispatchEvent?.(new Event('input',{bubbles:true}));
  document.getElementById?.('dock-home')?.click?.();
  try{input.focus?.();}catch{}
  return {sent:true,copied:false,message:'已将终端输出填入 Eyra 对话框'};
 }
 try{navigator.clipboard?.writeText?.(payload).catch(()=>{});}catch{}
 return {sent:false,copied:true,message:'已复制诊断内容到剪贴板，可直接粘贴给 Eyra'};
}

export function createTerminalEnhancer({
 stage,
 controller,
 requestComplete,
 getContext=()=>{},
 onNotify=()=>{},
}){
 const realDom=canUseDom(stage);
 let enabled=true;
 try{
  const saved=localStorage?.getItem?.(AC_STORAGE_KEY);
  if(saved==='0')enabled=false;
 }catch{}

 const history=[];
 let closed=false,acOpen=false,acItems=[],acIndex=0,acLine='',acReqSeq=0;
 let debounceTimer=0,refreshTimer=0,hudTimer=0;
 let searchOpen=false,searchCase=false;

 // 1) IDE-style frosted-glass autocomplete overlay
 const popup=document.createElement('div');
 popup.className='pc-ac-popup';
 popup.setAttribute('role','listbox');
 popup.setAttribute('aria-label','命令补全建议');
 popup.hidden=true;
 const acList=document.createElement('div');
 acList.className='pc-ac-list';
 const acFoot=document.createElement('div');
 acFoot.className='pc-ac-foot';
 acFoot.textContent='Tab 接受 · ↑↓ 选择 · Esc 收起';
 popup.append(acList,acFoot);

 // 2) Inline glass search bar (Ctrl+Shift+F)
 const searchBar=document.createElement('div');
 searchBar.className='pc-search-bar';
 searchBar.hidden=true;
 const searchInput=document.createElement('input');
 searchInput.type='search';
 searchInput.className='pc-search-input';
 searchInput.placeholder='搜索终端输出…';
 searchInput.setAttribute('aria-label','搜索终端输出');
 const caseBtn=document.createElement('button');
 caseBtn.type='button';caseBtn.className='pc-search-btn';caseBtn.textContent='Aa';
 caseBtn.title='区分大小写';caseBtn.setAttribute('aria-pressed','false');
 const prevBtn=document.createElement('button');
 prevBtn.type='button';prevBtn.className='pc-search-btn';prevBtn.textContent='↑';prevBtn.title='上一处 (Shift+Enter)';
 const nextBtn=document.createElement('button');
 nextBtn.type='button';nextBtn.className='pc-search-btn';nextBtn.textContent='↓';nextBtn.title='下一处 (Enter)';
 const closeSearchBtn=document.createElement('button');
 closeSearchBtn.type='button';closeSearchBtn.className='pc-search-btn';closeSearchBtn.textContent='×';closeSearchBtn.title='关闭搜索 (Esc)';
 searchBar.append(searchInput,caseBtn,prevBtn,nextBtn,closeSearchBtn);

 // 3) OSC 133 Command Block HUD (appears unobtrusively on non-zero exit)
 const blockHud=document.createElement('div');
 blockHud.className='pc-block-hud';
 blockHud.hidden=true;
 const blockLabel=document.createElement('span');
 blockLabel.className='pc-block-label';
 const copyBlockBtn=document.createElement('button');
 copyBlockBtn.type='button';copyBlockBtn.className='pc-block-btn';copyBlockBtn.textContent='复制输出';
 const askEyraBtn=document.createElement('button');
 askEyraBtn.type='button';askEyraBtn.className='pc-block-btn pc-block-eyra';askEyraBtn.textContent='发给 Eyra';
 const dismissHudBtn=document.createElement('button');
 dismissHudBtn.type='button';dismissHudBtn.className='pc-block-btn pc-block-close';dismissHudBtn.textContent='×';
 dismissHudBtn.setAttribute('aria-label','关闭提示');
 blockHud.append(blockLabel,copyBlockBtn,askEyraBtn,dismissHudBtn);

 if(stage&&typeof stage.append==='function'){
  stage.append(searchBar,popup,blockHud);
 }

 let lastBlockInfo=null;
 copyBlockBtn.onclick=()=>{
  const out=controller?.getLastBlockOutput?.(120)||controller?.getRecentOutput?.(80)||'';
  if(!out){onNotify('没有可复制的输出','error');return;}
  navigator.clipboard?.writeText?.(out).then(()=>onNotify('已复制最后一条命令输出','success')).catch(()=>onNotify('复制失败','error'));
 };
 askEyraBtn.onclick=()=>{
  const out=controller?.getLastBlockOutput?.(120)||controller?.getRecentOutput?.(80)||'';
  const ctx=getContext()||{};
  const res=sendSnippetToEyra(out,{project:ctx.project,cwd:ctx.cwd,exitCode:lastBlockInfo?.exitCode??null});
  onNotify(res.message,res.sent||res.copied?'success':'error');
 };
 dismissHudBtn.onclick=()=>{blockHud.hidden=true;};

 function runSearch(dir='next',incremental=false){
  const q=searchInput.value;
  if(!q){controller?.clearSearch?.();return;}
  const opts={caseSensitive:searchCase,incremental};
  if(dir==='prev')controller?.findPrevious?.(q,opts);
  else controller?.search?.(q,opts);
 }
 searchInput.oninput=()=>runSearch('next',true);
 searchInput.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSearch();return;}
  if(e.key==='Enter'){e.preventDefault();e.stopPropagation();runSearch(e.shiftKey?'prev':'next',false);}
 };
 caseBtn.onclick=()=>{
  searchCase=!searchCase;
  caseBtn.setAttribute('aria-pressed',String(searchCase));
  runSearch('next',false);
 };
 prevBtn.onclick=()=>runSearch('prev',false);
 nextBtn.onclick=()=>runSearch('next',false);
 closeSearchBtn.onclick=()=>closeSearch();

 function openSearch(){
  searchOpen=true;
  searchBar.hidden=false;
  closePopup();
  try{searchInput.focus?.();searchInput.select?.();}catch{}
 }
 function closeSearch(){
  if(!searchOpen)return;
  searchOpen=false;
  searchBar.hidden=true;
  controller?.clearSearch?.();
  controller?.focus?.();
 }

 function closePopup(){
  acOpen=false;
  acItems=[];
  acIndex=0;
  popup.hidden=true;
  acList.replaceChildren();
 }

 function positionPopup(){
  if(!realDom||popup.hidden)return;
  const cursor=controller?.getCursorRect?.();
  const stageRect=stage.getBoundingClientRect();
  if(!cursor||!stageRect.width||!stageRect.height)return;
  const popW=Math.min(360,Math.max(220,stageRect.width-24));
  const popH=Math.min(240,acItems.length*30+32);
  let left=cursor.left;
  if(left+popW>stageRect.width-12)left=Math.max(10,stageRect.width-popW-12);
  let top=cursor.top+cursor.height+6;
  if(top+popH>stageRect.height-10){
   top=Math.max(8,cursor.top-popH-6);
  }
  popup.style.left=Math.round(left)+'px';
  popup.style.top=Math.round(top)+'px';
  popup.style.width=Math.round(popW)+'px';
 }

 function renderPopup(){
  if(closed||!acItems.length){closePopup();return;}
  acOpen=true;
  popup.hidden=false;
  acList.replaceChildren();
  acItems.forEach((item,idx)=>{
   const row=document.createElement('button');
   row.type='button';
   row.className='pc-ac-item';
   row.setAttribute('role','option');
   row.setAttribute('aria-selected',String(idx===acIndex));
   const [badgeText,badgeKind]=KIND_META[item.kind]||['建议','cmd'];
   const badge=document.createElement('span');
   badge.className='pc-ac-kind';
   badge.dataset.kind=badgeKind;
   badge.textContent=badgeText;
   const label=document.createElement('span');
   label.className='pc-ac-label';
   label.textContent=item.label;
   const detail=document.createElement('span');
   detail.className='pc-ac-detail';
   detail.textContent=item.detail||'';
   row.append(badge,label,detail);
   row.onmousedown=e=>{e.preventDefault();acceptItem(idx);};
   acList.append(row);
  });
  positionPopup();
 }

 function acceptItem(index=acIndex){
  const item=acItems[index];
  if(!item)return false;
  const edit=computeCompletionEdit(acLine,item);
  closePopup();
  const seq=(edit.backspaces>0?'\x7f'.repeat(edit.backspaces):'')+edit.append;
  if(seq)controller?.sendInput?.(seq);
  controller?.focus?.();
  return true;
 }

 function mergeItems(localItems,remoteItems){
  const merged=[],seen=new Set();
  for(const item of [...localItems,...remoteItems]){
   const key=item.kind+':'+item.insert;
   if(seen.has(key))continue;
   seen.add(key);
   merged.push(item);
   if(merged.length>=9)break;
  }
  return merged;
 }

 function refreshCompletions(force=false){
  if(closed||!enabled&&!force||searchOpen||!controller?.isInteractive?.()){
   closePopup();return;
  }
  const active=controller.getActiveLine?.();
  const line=active?.line||'';
  const trimmed=line.trimStart();
  if(!trimmed||(!force&&trimmed.length<2&&!trimmed.includes(' '))){
   closePopup();return;
  }
  acLine=line;
  const local=matchSpecCompletions(line,history);
  acItems=local;
  acIndex=0;
  if(acItems.length)renderPopup();
  else closePopup();

  // Fetch live path/branch/script suggestions from Go Core after a brief debounce.
  clearTimeout(debounceTimer);
  if(typeof requestComplete!=='function')return;
  const hasArgSpace=trimmed.includes(' ');
  if(!hasArgSpace&&!force)return;
  const ticket=++acReqSeq;
  debounceTimer=setTimeout(async()=>{
   if(closed||ticket!==acReqSeq||!controller?.isInteractive?.())return;
   try{
    const ctx=getContext()||{};
    const remote=await requestComplete({query:trimmed,workdir:ctx.cwd||''});
    if(closed||ticket!==acReqSeq||acLine!==line)return;
    const list=Array.isArray(remote)?remote:[];
    if(!list.length)return;
    acItems=mergeItems(local,list);
    acIndex=Math.min(acIndex,Math.max(0,acItems.length-1));
    renderPopup();
   }catch{}
  },95);
 }

 function scheduleRefresh(){
  clearTimeout(refreshTimer);
  if(!enabled||closed||searchOpen)return;
  refreshTimer=setTimeout(()=>refreshCompletions(false),55);
 }

 function recordCommand(cmd){
  const clean=String(cmd||'').trim();
  if(!clean||clean.length<2||clean.length>240)return;
  const idx=history.indexOf(clean);
  if(idx>=0)history.splice(idx,1);
  history.push(clean);
  if(history.length>60)history.shift();
 }

 return {
  get enabled(){return enabled;},
  setEnabled(next){
   enabled=!!next;
   try{localStorage?.setItem?.(AC_STORAGE_KEY,enabled?'1':'0');}catch{}
   if(!enabled)closePopup();
   return enabled;
  },
  toggleSearch(){if(searchOpen)closeSearch();else openSearch();},
  closeOverlays(){closePopup();closeSearch();},
  handleKey(event){
   if(closed||event.type!=='keydown')return true;
   // Ctrl+Shift+F opens inline search
   if(event.ctrlKey&&event.shiftKey&&!event.altKey&&!event.metaKey&&event.key.toLowerCase()==='f'){
    event.preventDefault();event.stopPropagation();
    openSearch();return false;
   }
   // Ctrl+Space explicitly triggers autocomplete
   if(event.ctrlKey&&!event.shiftKey&&!event.altKey&&!event.metaKey&&event.code==='Space'){
    event.preventDefault();event.stopPropagation();
    refreshCompletions(true);return false;
   }
   if(acOpen){
    if(event.key==='ArrowDown'){
     event.preventDefault();event.stopPropagation();
     acIndex=(acIndex+1)%acItems.length;renderPopup();return false;
    }
    if(event.key==='ArrowUp'){
     event.preventDefault();event.stopPropagation();
     acIndex=(acIndex-1+acItems.length)%acItems.length;renderPopup();return false;
    }
    if(event.key==='Tab'&&!event.shiftKey&&!event.ctrlKey&&!event.altKey){
     event.preventDefault();event.stopPropagation();
     acceptItem(acIndex);return false;
    }
    if(event.key==='Escape'){
     event.preventDefault();event.stopPropagation();
     closePopup();return false;
    }
   }
   if(event.key==='Enter'&&!event.shiftKey){
    const active=controller?.getActiveLine?.();
    if(active?.line)recordCommand(active.line);
    closePopup();
   }else if(event.key==='c'&&event.ctrlKey){
    closePopup();
   }
   return true;
  },
  onDataSent(data){
   if(closed||!enabled)return;
   if(data.includes('\r')||data.includes('\n')||data==='\x03'){
    closePopup();return;
   }
   scheduleRefresh();
  },
  onBlock(block){
   if(closed||!block)return;
   if(block.type==='C'){
    blockHud.hidden=true;
    clearTimeout(hudTimer);
   }else if(block.type==='D'){
    lastBlockInfo=block;
    if(block.exitCode!=null&&block.exitCode!==0){
     const sec=block.durationMs!=null?(block.durationMs>=1000?(block.durationMs/1000).toFixed(1)+'s':block.durationMs+'ms'):'';
     blockLabel.textContent='退出码 '+block.exitCode+(sec?' · '+sec:'');
     blockHud.hidden=false;
     clearTimeout(hudTimer);
     hudTimer=setTimeout(()=>{if(!closed)blockHud.hidden=true;},18000);
    }else{
     blockHud.hidden=true;
    }
   }
  },
  close(){
   closed=true;
   clearTimeout(debounceTimer);clearTimeout(refreshTimer);clearTimeout(hudTimer);
   popup.remove();searchBar.remove();blockHud.remove();
  },
 };
}
