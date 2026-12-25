// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat
// Regions: tailOverlap; WorkTranscript; workTranscriptSegments; ConversationPresentation; createWorkTranscript
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/work-transcript.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {renderMarkdown} from './markdown.mjs';
import {createTypewriter,revealStep} from './typewriter.mjs';
import {createThoughtView} from './thought-view.mjs';
import {activityBrief,activityLabel} from './activity.mjs';
import {activeOperation} from '../../../Tool/presentation/state.mjs';
import {toolHaloEffect,haloReceipt} from './model.mjs';
import {workPhase} from './work-selection.mjs';
import {workingConversation} from './current-work.mjs';
import {planModel} from './plan-view.mjs';
import {disposeThemeTree} from '../../../Theme/runtime/layout.mjs';

// The Core thought projection is a sliding UTF-8 tail, not the full thought.
// Find the observed overlap in linear time without repeating that tail.
function tailOverlap(previous,next){
 const text=next+'\u0000'+previous.slice(-next.length),prefix=new Uint32Array(text.length);
 for(let i=1;i<text.length;i++){let n=prefix[i-1];while(n&&text[i]!==text[n])n=prefix[n-1];if(text[i]===text[n])n++;prefix[i]=n;}
 return Math.min(next.length,prefix.at(-1)||0);
}


// A presentation journal for one work generation. Phase changes append to the
// same viewport; they never replace its identity, halo or previous paragraphs.
// Core remains the owner of the complete, durable thought/tool/message record.
export class WorkTranscript {
 constructor(){this.key=null;this.rows=[];this.sequence=0;this.seen=new Map();this.sources={};this.revision=0;this.liveRevision=-1;this.cached=null;}
 update({key='',phase='',thought='',text='',briefs=[],live={}}={}){
  let changed=false;
  if(this.key!==key){this.key=key;this.rows=[];this.sequence=0;this.seen.clear();this.sources={};this.liveRevision=-1;changed=true;}
  // Reject out-of-order delayed polls from an older Core live.revision in the same turn.
  const liveRev=Number.isFinite(live?.revision)?Number(live.revision):-1;
  if(liveRev>=0&&liveRev<this.liveRevision)return this.rows;
  if(liveRev>this.liveRevision)this.liveRevision=liveRev;
  // On disconnect/retry, drop only the abandoned draft belonging to the retried
  // request (body_id), preserving completed pre-tool paragraphs and tool briefs.
  if(phase==='retry'||live?.phase==='retry'){
   const retryPrefix=live?.body_id?live.body_id+':':'';
   const matchRetry=r=>r.kind!=='brief'&&(retryPrefix?(r.source===live.body_id||r.source.startsWith(retryPrefix)):r===this.sources[r.kind]);
   const kept=this.rows.filter(r=>!matchRetry(r));
   if(kept.length!==this.rows.length){
    this.rows=kept;
    if(this.sources.body&&matchRetry(this.sources.body))delete this.sources.body;
    if(this.sources.thinking&&matchRetry(this.sources.thinking))delete this.sources.thinking;
    changed=true;
   }
  }
  const recordBrief=brief=>{
   const id=brief.id||brief.call_id;if(!id)return;
   if(brief.hidden)return;
   const value=activityBrief(brief)||(brief.tool&&(brief.tool_round_id||brief.targets?.length)?activityLabel(brief):'');if(!value)return;
   let row=this.seen.get(id);
   if(!row){row={id:'brief:'+id,kind:'brief',text:value};this.seen.set(id,row);this.rows.push(row);changed=true;}
   if(row.text!==value||row.state!==(brief.state||''))changed=true;
   if(brief.tool){const opSig=JSON.stringify(brief);if(row.opSig!==opSig){row.opSig=opSig;row.operation={...brief};changed=true;}}
   row.text=value;row.state=brief.state||'';
  };
  // A short tool can finish between polls. Its receipt precedes the next
  // model pass even when both first arrive in the same snapshot.
  const textStarted=phase==='thinking'?Number(live.reasoning_started_at):Number(live.body_at)/1000;
  if(textStarted>0)for(const brief of briefs)if(brief.started_at>0&&brief.started_at/1000<textStarted)recordBrief(brief);
  // A poll can combine the last thought chunk with the first body chunk, when
  // the status projection already hides thought. Read that public tail using
  // its reasoning identity: a new request can still carry the old thought.
  const reasoning=live.reasoning_history?.at(-1),ownsThought=Number(live.reasoning_started_at)>0||!!live.body_id&&reasoning?.started_at>0&&reasoning.id===`${live.body_id}:${reasoning.started_at}`;
  const publicThought=(phase==='thinking'||ownsThought)&&live.thought||thought;
  for(const [kind,value]of [['thinking',publicThought],['body',text]]){
   // Core retains the preceding body while the next model request is empty.
   // Its new request ID cannot give those old bytes a new paragraph identity.
   if(kind==='body'&&live.new_body)continue;
   if(!value||kind==='thinking'&&live.new_body&&phase!=='thinking'&&!ownsThought)continue;
   const source=kind==='body'?live.body_id&&live.body_id+':'+(live.body_at||0):live.reasoning_started_at?live.body_id+':'+live.reasoning_started_at:live.reasoning_history?.at(-1)?.id||live.body_id||'';
   const old=this.sources[kind];
   if(old?.source===(source||'')&&old.raw===value)continue;
   // A retained thought may coexist with new body text. Only explicit identity
   // (source) may update a non-tail segment; without body_id/reasoning_id, never
   // guess same-segment merge across an intervening tool brief or ended thought.
   const appended=old&&String(value).startsWith(old.raw);
   const overlap=kind==='thinking'&&old&&!appended?tailOverlap(old.raw,value):0;
   const isTail=!!old&&this.rows.at(-1)===old;
   const activeTail=kind==='body'&&isTail;
   const activeThinking=kind==='thinking'&&isTail&&!old.endedAt&&(appended||overlap>0);
   const continues=!!old&&old.source===(source||'')&&(Boolean(source)||activeTail||activeThinking);
   const started=kind==='thinking'&&(Number(live.reasoning_started_at)||Number(reasoning?.started_at));
   const row=continues?old:{id:'text:'+ ++this.sequence,kind,text:'',source:source||'',raw:'',startedAt:started||Date.now(),endedAt:0};
   if(!continues)this.rows.push(row);
   if(kind==='thinking'){
    if(!continues&&old&&!old.endedAt)old.endedAt=Math.max(old.startedAt,row.startedAt);
    row.endedAt=0;
   }
   if(continues&&kind==='thinking'){
    if(appended)row.text+=String(value).slice(row.raw.length);
    else if(overlap)row.text+=String(value).slice(overlap);
    else row.text+='\n\n'+value;
   }else row.text=String(value);
   row.raw=String(value);this.sources[kind]=row;
   changed=true;
  }
  const thinking=this.sources.thinking;
  if(phase!=='thinking'&&thinking&&!thinking.endedAt){
   const finish=reasoning?.id===thinking.source&&Number(reasoning.finished_at);
   thinking.endedAt=Math.max(thinking.startedAt,finish||Date.now());changed=true;
  }
  for(const brief of briefs)recordBrief(brief);
  if(changed){this.revision++;this.cached=null;}
  return this.rows;
 }
 snapshot(){
  // Only display fields cross renderers; raw tails and source bookkeeping stay
  // with the owner. Reuse an immutable projection until its text changes.
  return this.cached??=Object.freeze({key:this.key,revision:this.revision,rows:Object.freeze(this.rows.map(({id,kind,text,state,operation,startedAt,endedAt})=>Object.freeze({id,kind,text,...(operation?{operation}:{}),...(state?{state}:{}),...(startedAt?{startedAt}:{}),...(endedAt?{endedAt}:{})})))});
 }
}

// The previous live identity becomes this exact Brief row. A new identity is
// born below it; no avatar travels through the intervening conversation.
// Both Home renderers consume the same immutable partition of the real journal.
export function workTranscriptSegments(journal){
 let boundary=-1,segment='start';const briefs=[];
 const key=()=>JSON.stringify([journal.key,segment]);
 for(let i=0;i<journal.rows.length;i++){
  const row=journal.rows[i];if(row.kind!=='brief'||!row.text.trim())continue;
  briefs.push(Object.freeze({key:key(),text:row.text,state:row.state||'',source:row.id,...(row.operation?{operation:row.operation}:{})}));
  segment=row.id;boundary=i;
 }
 return {briefs,current:Object.freeze({key:key(),revision:journal.revision,rows:Object.freeze(journal.rows.slice(boundary+1))})};
}

// Private OS and program conversations use the same journal/Brief partition as
// Home. Stable display keys survive final persistence and never carry live
// bytes across an execution generation or Core restart.
export class ConversationPresentation {
 constructor(){this.scope='';this.turns=new Map();}
 project(messages,{scope='',agentId='',generation=0,active=false,waiting=false,live={},briefs=[],status='',identity,role='conversation',problem=null}={}){
  if(this.scope!==scope){this.scope=scope;this.turns.clear();}
  const owns=live.generation===generation&&(!live.agent_id||live.agent_id===agentId),current=owns?live:{},phase=current.phase||(current.text?'body':current.thought?'thinking':'waiting');
  const turnBriefs=Array.isArray(briefs)?briefs.filter(b=>b&&(b.generation==null||b.generation===generation)):[];
  const final=messages.findLast(m=>m.from==='eyra'&&!m.process&&!m.talk&&!m.brief&&m.generation===generation);
  let turn=this.turns.get(generation);
  // Historical briefs on a settled/reopened turn must not synthesize a new live
  // work row or flip a durable message's display identity on subsequent polls.
  if(!!problem||active||waiting||turn){
   if(!turn){turn={journal:new WorkTranscript()};this.turns.set(generation,turn);}
   const value={key:scope+':'+generation,phase,live:current,thought:current.thought||'',text:current.new_body?'':current.text||'',briefs:turnBriefs};
   turn.journal.update(value);turn.current=workingConversation(turn.journal.snapshot());
  }
  const hasLiveBody=Boolean(turn?.current?.rows?.some(r=>r.kind==='body'));
  const show=!!problem||active||waiting||!final&&hasLiveBody;
  const out=[];
  for(const message of messages){
   if(problem&&message===final)continue;
   const saved=this.turns.get(message.generation);
   if(message.from==='eyra'&&!message.process&&!message.talk&&!message.brief&&saved?.current){
    out.push({...message,id:'conversation-work:'+saved.current.key,snapshotId:message.id,response:true});
   }else out.push(message);
  }
  if(show&&turn?.current){
   // Final persistence can precede the terminal state by one observation.
   const id='conversation-work:'+turn.current.key;
   if(problem)out.push({...problem,id,response:true});
   else if(show&&!final){
    const running=active&&turnBriefs.findLast(item=>!item.hidden&&activeOperation(item.state));
    const haloPhase=waiting?'waiting_user':active?workPhase({state:'running',phase,activity:{items:turnBriefs}}):'idle';
    out.push({id,from:'eyra',role,identity,generation,response:true,streaming:active,phase,haloState:haloPhase,
     effect:running?toolHaloEffect(running):undefined,recent:active?haloReceipt(turnBriefs.at(-1)):null,
     work:{key:turn.current.key,phase,journal:turn.current,
      status:planModel(turnBriefs.findLast(i=>i.tool==='update_plan')||{}).steps.find(s=>s.state==='in_progress')?.text||status}});
   }
  }
  const keep=new Set([generation,...messages.map(m=>m.generation)]);for(const g of this.turns.keys())if(!keep.has(g))this.turns.delete(g);
  return out;
 }
}

export function createWorkTranscript(root,{onReading,wholeLines=false}={}){
 const doc=root.ownerDocument,win=doc.defaultView,model=new WorkTranscript(),nodes=new Map(),parts=new WeakMap();
 const now=()=>win?.performance?.now?.()??performance.now();
 let scope=null,closed=false,following=true,userUntil=0,frame=0,active=null,suspended=false,sized=false,anchor=null,projection=null,lastValue=null,scrollTarget=null;
 const cancelFrame=()=>{if(frame){win.cancelAnimationFrame(frame);frame=0;}};
 root.classList.add('work-transcript');root.setAttribute('tabindex','0');root.setAttribute('aria-label','工作过程');
 const bottom=()=>Math.max(0,root.scrollHeight-root.clientHeight);
 // ResizeObserver supplies size after layout. Streaming must not force a new
 // style/layout pass after every Markdown write just to check visibility.
 const visible=()=>!suspended&&sized&&doc.visibilityState!=='hidden'&&root.isConnected&&!root.closest('[hidden]');
 const read=()=>({following,anchor:anchor?{...anchor}:null});
 const scroll=top=>{root.scrollTop=top;scrollTarget=root.scrollTop;};
 const originalClip=wholeLines?root.style.clipPath:'';
 function clipLines(){
  if(!wholeLines)return;
  // A compact reader still uses the user's independent thinking/body fonts.
  // Their line heights need not divide its avatar-sized viewport. Preserve
  // the real tail and reading position, but omit boundary fragments instead
  // of painting half a glyph. Run only after layout/restore, never per delta.
  const box=root.getBoundingClientRect(),filter=win.NodeFilter;
  // Only blocks crossing the reading edges can contain a partial line.
  // A contents-only theme wrapper has no box, so still inspect its children.
  const walker=doc.createTreeWalker(root,filter.SHOW_TEXT|filter.SHOW_ELEMENT,{
   acceptNode(n){
    if(n.nodeType===3)return filter.FILTER_ACCEPT;
    if(n.parentNode===root||n.parentNode?.classList.contains('work-transcript-text')){
     const r=n.getBoundingClientRect();
     if(r.height&&(r.bottom<=box.top||r.top>=box.bottom||r.top>=box.top&&r.bottom<=box.bottom))return filter.FILTER_REJECT;
    }
    return filter.FILTER_SKIP;
   }
  });
  let node,top=0,bottom=0;
  while((node=walker.nextNode())){
   if(!node.textContent.trim())continue;
   const range=doc.createRange();range.selectNodeContents(node);
   for(const r of range.getClientRects()){
    if(r.top<box.top-.5&&r.bottom>box.top+.5)top=Math.max(top,r.bottom-box.top);
    if(r.top<box.bottom-.5&&r.bottom>box.bottom+.5)bottom=Math.max(bottom,box.bottom-r.top);
   }
  }
  const clip=top||bottom?`inset(${top}px 0px ${bottom}px)`:originalClip;
  if(root.style.clipPath!==clip)root.style.clipPath=clip;
 }
 function remember(){
  if(!visible())return;
  const box=root.getBoundingClientRect();if(box.width<=0||box.height<=0)return;
  let item;
  outer:for(const section of root.children){
   const id=section.dataset.workId,part=nodes.get(id);if(!part)continue;
   const bounds=section.getBoundingClientRect();
   if(bounds.height&&(bounds.bottom<=box.top||bounds.top>=box.bottom))continue;
   for(let index=0;index<part.body.children.length;index++){
    const node=part.body.children[index],r=node.getBoundingClientRect();
    if(r.bottom<=box.top||r.top>=box.bottom)continue;
    if(!item||r.top>=box.top)item={node,id,index,offset:r.top-box.top};
    if(r.top>=box.top)break outer;
   }
  }
  anchor={row:item?.id||'',block:item?.index||0,text:item?.node.textContent?.slice(0,120)||'',offset:item?.offset||0,top:root.scrollTop};
 }
 function restore(){
  if(!visible())return;
  if(following)scroll(bottom());
  else{
   const children=anchor&&nodes.get(anchor.row)?.body.children;
   let node=children?.[anchor?.block];
   if(children&&anchor.text&&!node?.textContent?.startsWith(anchor.text))node=Array.prototype.find.call(children,n=>n.textContent?.startsWith(anchor.text))||node;
   if(anchor)scroll(node?root.scrollTop+node.getBoundingClientRect().top-root.getBoundingClientRect().top-anchor.offset:anchor.top);
  }
  clipLines();
 }
 const render=(part,text)=>{renderMarkdown(part.body,text);part.visible=text;};
 const writer=createTypewriter({win,render(node,text){render(parts.get(node),text);}});
 const settle=()=>{if(!active)return;writer.detach();if(active.visible!==active.text)render(active,active.text);active=null;};
 const announce=()=>{remember();const value={key:scope,reading:read()};onReading?.(value);root.dispatchEvent(new win.CustomEvent('aieyra:work-reading',{bubbles:true,detail:value}));};
 const input=e=>{
  if(!visible())return;
  scrollTarget=null;
  if(e.type==='wheel'){
   if(e.ctrlKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
   userUntil=now()+800;if(e.deltaY<0&&following){following=false;settle();announce();}return;
  }
  if(e.type==='keydown'&&!['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key))return;
  userUntil=now()+800;if(e.type==='keydown'&&['PageUp','Home','ArrowUp'].includes(e.key)){following=false;settle();announce();}
 };
 const scrolled=()=>{
  if(!visible())return;
  if(scrollTarget!==null&&Math.abs(root.scrollTop-scrollTarget)<1){scrollTarget=null;return;}
  if(now()<userUntil){following=bottom()-root.scrollTop<=4;announce();}
 };
 for(const name of ['wheel','pointerdown','touchstart','keydown'])root.addEventListener(name,input,{passive:true});root.addEventListener('scroll',scrolled,{passive:true});
 const flushThought=part=>{
  if(part.thought?.attached&&part.visible!==part.text){part.thought.update(part.text);part.visible=part.text;}
 };
 let pendingThought=null;
 const scheduleRestore=()=>{if(!frame)frame=win.requestAnimationFrame(()=>{
  frame=0;
  const part=pendingThought;pendingThought=null;
  if(part&&visible()&&nodes.get(part.node.dataset.workId)===part)flushThought(part);
  restore();
 });};
 const resize=new win.ResizeObserver(entries=>{
  for(const entry of entries)if(entry.target===root)sized=entry.contentRect.width>0&&entry.contentRect.height>0;
  // A newly mounted thought may still need its first text. With reduced
  // motion or a pinned reader this write resizes the observed row immediately.
  // Use the existing frame and recheck the live row after any journal change.
  if(visible())for(const entry of entries){
   const part=nodes.get(entry.target.dataset.workId);
   if(part?.thought?.attached&&part.visible!==part.text){pendingThought=part;scheduleRestore();break;}
  }
  // Text blocks are observed too: coalesce scroll/clipPath updates to the next
  // animation frame so wholeLines clipPath writes never loop inside RO delivery.
  scheduleRestore();
 });resize.observe(root);
 function clear(){cancelFrame();pendingThought=null;settle();for(const n of nodes.values()){n.thought?.detach();resize.unobserve(n.node);disposeThemeTree(n.node);n.node.remove();}nodes.clear();following=true;anchor=null;projection=null;scrollTarget=null;userUntil=0;if(wholeLines)root.style.clipPath=originalClip;}
 const view={
  update(value){
   if(closed||value.journal&&value.journal.key!==value.key)return;
   if(scope!==value.key){scope=value.key;clear();}
   if(value.journal&&projection&&value.journal.revision<projection.revision)return;
   lastValue=value;
   const initial=nodes.size===0&&!!value.journal;
   const rows=value.journal?(projection=value.journal).rows:model.update(value),last=rows.at(-1);
   if(value.reading){following=value.reading.following!==false;anchor=value.reading.anchor||null;if(!following)settle();}
   // The hidden owner still accumulates every delta, but Markdown is rendered
   // by the visible native view. Rebuild its retained DOM only on return.
   if(suspended)return;
   // A bounded read-only projection can retire earlier rows without changing
   // its work identity. Release those nodes and readers along the same path.
   if(value.journal){const keep=new Set(rows.map(row=>row.id));for(const [id,part]of nodes)if(!keep.has(id)){if(active===part){writer.detach();active=null;}part.thought?.detach();resize.unobserve(part.node);disposeThemeTree(part.node);part.node.remove();nodes.delete(id);}}
   // Historic Brief/thought rows precede the active body on every snapshot.
   // Settle only when the tail actually changes ownership.
   if(active&&nodes.get(last?.id)!==active)settle();
   const liveThought=value.phase==='thinking'?rows.findLast(row=>row.kind==='thinking'&&!row.endedAt):null;
   let index=0;
   for(const row of rows){
    let part=nodes.get(row.id);
    if(!part){const node=doc.createElement('section'),body=doc.createElement('div');node.className='work-transcript-block';node.dataset.kind=row.kind;node.dataset.workId=row.id;body.className='work-transcript-text';node.append(body);root.append(node);resize.observe(node);part={node,body,text:null,visible:''};nodes.set(row.id,part);parts.set(body,part);}
    if(root.children[index]!==part.node)root.insertBefore(part.node,root.children[index]||null);
    index++;
    if(row.kind==='brief'){
     if(part.text===null)part.node.classList.add('turn-tool-round');
     const live=String(activeOperation(row.state));
     if(part.node.dataset.active!==live)part.node.dataset.active=live;
     if(part.text!==row.text){part.body.textContent=row.text;part.text=row.text;}
     continue;
    }
    if(row.kind==='thinking'){
     if(part.text===null)part.body.classList.add('thinking-content');
     if(row===liveThought){
      if(!part.thought){
       part.node.dataset.thoughtSettled='false';
       part.thought=createThoughtView({doc,reduced:()=>!following});part.thought.attach(part.body);
      }
      part.text=row.text;flushThought(part);continue;
     }
     // Thinking strictly passes through once as thinking and NEVER expands as main body prose.
     // Once finished, fold cleanly into a compact duration pill ("已思考 Xs").
     if(part.thought){part.thought.detach();part.thought=null;}
     if(active===part){writer.detach();active=null;}
     if(part.node.dataset.thoughtSettled!=='true'){part.node.dataset.thoughtSettled='true';part.settledAt=Date.now();}
     const sec=row.startedAt&&Math.max(1,Math.round(((row.endedAt||part.settledAt)-row.startedAt)/1000));
     const pill=sec?`已思考 ${sec}s`:'已思考';
     if(part.visible!==pill)part.body.textContent=pill;
     part.text=row.text;part.visible=pill;
     continue;
    }
    if(part.text===row.text){if(active===part&&following)writer.show(part.body,row.text,{done:value.phase!==row.kind});continue;}
    if(active&&active!==part&&row===last)settle();
    part.text=row.text;
    if(row===last&&row.kind!=='brief'&&following&&visible()&&!initial){
     active=part;
     const done=value.phase!==row.kind;
     const from=part.visible&&row.text.startsWith(part.visible)?part.visible.length:!part.visible?revealStep({shown:0,length:row.text.length,done,dt:16,text:row.text}):row.text.length;
     writer.show(part.body,row.text,{done,from});
    }
    else{render(part,row.text);if(active===part){writer.detach();active=null;}}
   }
   if(initial||value.reading||!following)scheduleRestore();
  },
  snapshot(){return projection||model.snapshot();},
  get reading(){return read();},
  restoreReading(value){if(!value)return;following=value.following!==false;anchor=value.anchor||null;settle();restore();},
  visibility(value){if(value===false){if(!suspended){remember();cancelFrame();settle();for(const part of nodes.values())if(part.thought){part.thought.detach();part.thought=null;part.text=null;part.visible='';}suspended=true;}}else if(suspended){suspended=false;if(lastValue)view.update(lastValue);restore();}},
  suspend(){remember();settle();restore();},
  close(){if(closed)return;closed=true;lastValue=null;clear();resize.disconnect();for(const name of ['wheel','pointerdown','touchstart','keydown'])root.removeEventListener(name,input);root.removeEventListener('scroll',scrolled);root.classList.remove('work-transcript');root.removeAttribute('tabindex');root.removeAttribute('aria-label');},
 };return view;
}
