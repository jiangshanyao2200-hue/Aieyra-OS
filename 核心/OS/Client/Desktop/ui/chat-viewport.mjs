// AI-CHAIN: lib.chat-reading -> ui.entry | Follow or stabilize the first visible block, never both. | reading | reading.anchor
// A program transcript, Home and a detached conversation share one owner for
// reading. A resize or late image can be handled before Chromium's next paint.
export function createChatViewport(root,{following,remember,restore,stop,liveRuns,returnToTail,onUnread,onSuspend}){
 const doc=root.ownerDocument,win=doc.defaultView;
 const controller=new AbortController(),{signal}=controller;
 let anchor=null,lastTop,disabled=true,paused=false,closed=false,armed=false,lastGesture=-Infinity,waiting;
 const unread=new Set(),tracked=new Set();
 const valid=()=>!closed&&!disabled&&!doc.hidden&&root.isConnected&&!root.hidden&&root.clientHeight>0;
 const rowOf=node=>node?.closest?.('.chat-entry,#emergence,[data-reading-id]');
 const rowId=n=>n?.dataset?.runId||n?.dataset?.id||n?.dataset?.readingId||n?.id;
 const isLive=n=>n.dataset.work==='true'||n.dataset.streaming==='true'||!!n.dataset.runId&&n.dataset.finished!=='true';
 function retain(node){
   const id=rowId(node);
   if(id&&node.isConnected&&isLive(node)){liveRuns.set(id,node);return;}
   if(id&&liveRuns.get(id)===node)liveRuns.delete(id);
 }
 function notice(){
   onUnread?.(unread.size);
   if(disabled||!unread.size||!returnToTail){
     if(waiting)waiting.hidden=true;
     return;
   }
   if(!waiting){
     waiting=doc.createElement('button');waiting.className='chat-new-progress';waiting.type='button';
     waiting.onclick=()=>{clear();returnToTail();root.focus({preventScroll:true});};
     root.after(waiting);
   }
   waiting.hidden=false;
   const text='↓ 有 '+unread.size+' 条新进展';
   if(waiting.textContent!==text)waiting.textContent=text;
 }
 function clear(){
   anchor=null;armed=false;lastTop=undefined;
   if(unread.size){unread.clear();notice();}
 }
 function pin(){
   if(!valid()||following()){clear();return;}
   stop();
   const current=remember(root);
   if(current){anchor=current;lastTop=root.scrollTop;}
 }
 // A narrower layout can grow by thousands of pixels. Restoring the
 // width then clamps scrollTop to the new maximum before ResizeObserver
 // fires. That clamp must not replace the user's last reading position.
 function clamped(){
   const max=Math.max(0,root.scrollHeight-root.clientHeight);
   return lastTop>max+1&&Math.abs(root.scrollTop-max)<=1+1/(win.devicePixelRatio||1);
 }
 function settle(){
   if(!valid())return;
   if(following()){clear();return;}
   if(!anchor){pin();return;}
   // A physical scroll takes precedence over an asynchronous geometry change.
   if(armed&&Math.abs(root.scrollTop-lastTop)>1&&!clamped()&&win.performance.now()-lastGesture<180){armed=false;pin();return;}
   restore(root,anchor);lastTop=root.scrollTop;
 }
 function gesture(event){
   if(disabled||closed)return;
   if(event.target?.closest?.('textarea,input,select,.work-transcript,.brief-content'))return;
   if(event.type==='keydown'&&!['ArrowUp','ArrowDown','End','Home','PageUp','PageDown',' '].includes(event.key))return;
   lastGesture=win.performance.now();armed=true;
   if(event.type==='wheel'&&event.deltaY<0)stop();
 }
 function scrolled(){
   if(disabled||closed||!valid())return;
   if(following()){clear();return;}
   if(anchor&&Math.abs(root.scrollTop-lastTop)>1&&clamped()){settle();return;}
   if(!anchor||armed||Math.abs(root.scrollTop-lastTop)>1){
     armed=false;pin();
   }
 }
 const resize=win.ResizeObserver?new win.ResizeObserver(settle):null;
 function observe(){
   const children=new Set([root,...root.children]);
   for(const node of tracked)if(!children.has(node)){resize?.unobserve(node);tracked.delete(node);}
   for(const node of children)if(!tracked.has(node)){resize?.observe(node);tracked.add(node);}
 }
 function changes(rows){
   if(closed||disabled)return;
   const locked=!following();
   let content=false,parents=false;
   for(const row of rows){
     if(row.target===root&&row.type==='childList')parents=true;
     if(row.type==='characterData'||row.type==='childList'||row.type==='attributes'){
       content=true;
       const target=rowOf(row.target.nodeType===3?row.target.parentElement:row.target);
       if(target){
         retain(target);
         if(locked&&isLive(target)&&row.type!=='attributes'&&rowId(target))unread.add(rowId(target));
       }
     }
     if(row.type!=='childList')continue;
     for(const node of row.addedNodes){
       if(node.nodeType!==1)continue;
       if(node.matches('.chat-entry,#emergence')){
         retain(node);
         if(locked&&isLive(node)&&rowId(node))unread.add(rowId(node));
       }
     }
   }
   if(parents)observe();
   for(const [id,node] of liveRuns)if(!node.isConnected||!root.contains(node)||rowId(node)!==id||!isLive(node))liveRuns.delete(id);
   if(!locked){clear();return;}
   if(unread.size)notice();
   if(content)settle();
 }
 const observer=win.MutationObserver?new win.MutationObserver(changes):null;
 function listen(){
   disabled=false;
   observe();
   observer?.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['style','hidden','data-work','data-streaming','data-run-id','data-finished','open']});
   for(const n of root.querySelectorAll('.chat-entry[data-work=true],.chat-entry[data-streaming=true],.chat-entry[data-run-id],#emergence'))retain(n);
 }
 function refresh(){
   if(closed||paused||doc.hidden){
    if(disabled)return;
    disabled=true;armed=false;stop();onSuspend?.();observer?.disconnect();resize?.disconnect();
    tracked.clear();liveRuns.clear();if(waiting)waiting.hidden=true;
   }else if(disabled){listen();settle();notice();}
 }
 function suspend(){paused=true;refresh();}
 function resume(){paused=false;refresh();}
 function selected(){
   if(disabled||closed||!following())return;
   const selection=doc.getSelection?.();
   if(!selection?.rangeCount||selection.isCollapsed||!root.contains(selection.anchorNode))return;
   const start=selection.anchorNode.nodeType===3?selection.anchorNode.parentElement:selection.anchorNode;
   if(start?.closest?.('input,textarea,select,[contenteditable=true],.work-transcript,.brief-content,.raw-receipt pre,.aieyra-tool-stream')||!valid())return;
   // Reuse the same gesture path for the three surfaces. An idle selection
   // never continuously re-sends a stale position to a detached renderer.
   stop();
   root.dispatchEvent(new win.CustomEvent('aieyra:brief-reading',{bubbles:true,detail:{selection:true}}));
   if(!following())pin();
 }
 function resized(){
   if(!disabled&&!following())settle();
 }
 for(const name of ['wheel','touchstart','pointerdown','keydown'])root.addEventListener(name,gesture,{passive:true,signal});
 root.addEventListener('scroll',scrolled,{passive:true,signal});
 root.addEventListener('load',resized,{capture:true,signal});
 win.addEventListener('resize',resized,{passive:true,signal});
 doc.addEventListener('selectionchange',selected,{signal});
 doc.addEventListener('visibilitychange',refresh,{signal});
 if(!doc.hidden)listen();
 return {pin,clear,settle,suspend,resume,get active(){return !disabled&&!closed;},
   close(){closed=true;suspend();controller.abort();liveRuns.clear();waiting?.remove();clear();}};
}
