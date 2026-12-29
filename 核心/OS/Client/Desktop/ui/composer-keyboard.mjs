// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupComposerKeys; setupComposerHistory
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/composer-keyboard.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Shared keyboard contract for the primary composer and its native top layer.
export function setupComposerKeys(input,{send,onInput,isComposing=()=>false,doc=input.ownerDocument,clock=()=>performance.now()}={}){
 let last=null,after=null,caret=null,waiting=false,undoing=false;
 const reset=()=>{last=null;after=null;caret=null;waiting=false;};
 const changed=event=>{
  const lineBreak=waiting&&event.isTrusted&&event.inputType==='insertLineBreak';
  if(waiting){after=input.value;caret=input.selectionStart;waiting=false;}
  else reset();
  // A manual Backspace has the same inputType as the synchronous delete below.
  const undo=undoing&&event.isTrusted&&event.inputType==='deleteContentBackward';
  onInput?.(lineBreak?'lineBreak':undo?'undoLineBreak':null);
 };
 const key=event=>{
  // Composition, key repeats and other controls break the two-press gesture.
  if(event.key!=='Enter'||event.defaultPrevented||event.isComposing||isComposing()||event.keyCode===229){reset();return;}
  if(event.ctrlKey||event.metaKey){event.preventDefault();reset();if(!event.repeat)send(event);return;}
  if(event.repeat||event.shiftKey||event.altKey){reset();return;}
  const now=clock();
  if(last!==null&&now-last<420&&input.value===after&&input.selectionStart===caret&&input.selectionEnd===caret){
   event.preventDefault();reset();const at=input.selectionStart;
   if(at>0&&at===input.selectionEnd&&input.value[at-1]==='\n'){
    input.setSelectionRange(at-1,at);
    undoing=true;
    try{doc.execCommand('delete',false);}finally{undoing=false;}
   }
   send(event);return;
  }
  last=now;after=null;waiting=true;
 };
 input.addEventListener('input',changed);input.addEventListener('keydown',key);
 input.addEventListener('compositionstart',reset);input.addEventListener('blur',reset);
 return ()=>{
  input.removeEventListener('input',changed);input.removeEventListener('keydown',key);
  input.removeEventListener('compositionstart',reset);input.removeEventListener('blur',reset);
 };
}
// CLI 式历史（R64）：光标在首行按 ↑ 取上一条已发送消息，在末行按 ↓ 往回翻，翻过最新一条恢复原草稿。
// 用户一旦改动内容，翻历史就结束，改动后的文字成为新的草稿。
export function setupComposerHistory(input,{entries,isComposing=()=>false,onChange=()=>{}}){
 let index=-1,draft='',applying=false;
 const apply=value=>{applying=true;input.value=value;input.setSelectionRange(value.length,value.length);input.dispatchEvent(new Event('input',{bubbles:true}));applying=false;onChange(value);};
 const reset=()=>{if(!applying)index=-1;};
 const key=event=>{
  if(!['ArrowUp','ArrowDown'].includes(event.key)||event.shiftKey||event.altKey||event.ctrlKey||event.metaKey||event.isComposing||isComposing()||event.keyCode===229)return;
  if(input.selectionStart!==input.selectionEnd)return;
  const at=input.selectionStart,list=(entries()||[]).filter(v=>typeof v==='string'&&v.trim());
  if(event.key==='ArrowUp'){
   if(input.value.slice(0,at).includes('\n')||index>=list.length-1)return;
   if(index<0&&input.value.trim()&&input.value!==list[list.length-1])draft=input.value;else if(index<0)draft=input.value;
   event.preventDefault();index++;apply(list[list.length-1-index]);
  }else{
   if(index<0||input.value.slice(at).includes('\n'))return;
   event.preventDefault();index--;apply(index<0?draft:list[list.length-1-index]);
  }
 };
 input.addEventListener('keydown',key);input.addEventListener('input',reset);
 return ()=>{input.removeEventListener('keydown',key);input.removeEventListener('input',reset);};
}
