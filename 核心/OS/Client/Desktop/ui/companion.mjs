// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat
// Regions: $; reduced; replyPreview; createHomeChatProjector; setupCompanion
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/companion.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {trailingInputs,orderTurnReplies,mergeTimed,turnInputs,timeOf,carryTimes} from './turn-scope.mjs';
import {memberAvatars} from './member-avatars.mjs';
import {composerLayout} from './composer-surface.mjs';
import {recentHomeTurns} from './conversation-pages.mjs';
import {isolatedHTML} from './html-document.mjs';
import {applyBackground} from './window-theme.mjs';
import {mountChatMaterial} from './chat-material.mjs';
import {setupWallpaperMotion} from './wallpaper-motion.mjs';
import {el} from './views.mjs';
import {createHomeExecutionGate,homeThinkingSeconds,homeTurnOperations} from './home-work-turn.mjs';
import {workingConversation,inlineWorkNotes,delegatedMember,setupWorkDocuments} from './current-work.mjs';
import {renderMarkdown} from './markdown.mjs';
import {setupPresence} from './presence.mjs';
import {setupReports} from './reports.mjs';
import {failureNoticeKey} from './failure-notice.mjs';
import {redactNoticeText,noticeFailureText} from './system-notices.mjs';
import {mergePartner,pendingHomeReceipt} from './partner-chat.mjs';
import {EyraState,RoleState,latestParagraph,roleLive} from './eyra-state.mjs';
import {toolHaloEffect,haloReceipt} from './model.mjs';
import {setupToolWorkSurface,homeWorkReaders,homeOperations} from './work-surface.mjs';
import {setupShellWorkspace} from './shell-workspace.mjs';
import {activityBrief,activityLabel} from './activity.mjs';
import {setupChatColumn,chatRounds,paintModelBoundary,linkMessagePresentation,linkMessageGeneration,linkMessageAuthor} from './chat-column.mjs';
import {createAttachmentCards} from './attachments.mjs';
import {createTypewriter} from './typewriter.mjs';
import {applyChatLayout,bindChatBottomRoom} from './chat-layout.mjs';
import {roleIdentity,taskViewProfile,normalizeContactEffects} from '../../../../../中枢/UI/role-identity.mjs';
import {VoiceRotation,workingVoices,paintVoiceTabs,helperView} from './voice-rotation.mjs';
import {createThoughtView} from './thought-view.mjs';
import {SubconsciousTimeline} from './subconscious-timeline.mjs';
import {captureChatReading,restoreChatReading,serializeChatReading,createChatLayoutMotion,createChatReadingIntent} from './chat-reading.mjs';
import {setupChatLayer,compactWorkRows,compactLiveRows} from './layered-chat.mjs';
import {chatStatus,chatFailureEntry} from './chat-status.mjs';
import {createWorkTranscript,WorkTranscript} from './work-transcript.mjs';
import {createChatToolStream,isCompactionOperation} from '../../../../../中枢/UI/chat-tool-stream.mjs';

const $=id=>document.getElementById(id);
const reduced=()=>document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
export const replyPreview=latestParagraph;
export {isolatedHTML} from './html-document.mjs';




const EMPTY_SET=new Set();
function sameAuxList(a,b){
  if(a===b)return true;
  const al=a?.length||0,bl=b?.length||0;
  if(!al&&!bl)return true;
  if(al!==bl)return false;
  return JSON.stringify(a)===JSON.stringify(b);
}
function sameAuxObject(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  return JSON.stringify(a)===JSON.stringify(b);
}
function sameMessageRecord(rec,m){
  if(!m)return rec.raw===m;
  if(rec.raw===m&&rec.id===m.id&&rec.state===m.state&&rec.text===m.text&&
     rec.display_text===m.display_text&&rec.delivery===m.delivery&&rec.turn_id===m.turn_id&&
     rec.model_change===m.model_change&&rec.attachments===m.attachments&&rec.artifacts===m.artifacts){
    return true;
  }
  return rec.id===m.id&&rec.from===m.from&&rec.to===m.to&&rec.state===m.state&&
    rec.delivery===m.delivery&&rec.turn_id===m.turn_id&&rec.agent_id===m.agent_id&&
    rec.generation===m.generation&&rec.origin===m.origin&&rec.at===m.at&&
    rec.text===m.text&&rec.display_text===m.display_text&&
    sameAuxObject(rec.model_change,m.model_change)&&
    sameAuxList(rec.attachments,m.attachments)&&
    sameAuxList(rec.artifacts,m.artifacts);
}
function seededMergeTimed(ordered,extra,initialCarry=0){
  if(!extra.length)return ordered;
  let last=initialCarry;
  const rows=ordered.map((row,i)=>{
    const at=timeOf(row.at);
    if(at)last=Math.max(last,at);
    return {row,at:at||last,i};
  });
  extra.forEach((row,i)=>rows.push({row,at:timeOf(row.at),i:ordered.length+i}));
  return rows.sort((a,b)=>a.at-b.at||a.i-b.i).map(x=>x.row);
}
function windowedRecentHomeTurns(entries,prefixUserIds,extraUserIds=EMPTY_SET){
  const visible=new Set();
  let start=-1;
  for(let i=entries.length-1;i>=0;i--){
    const e=entries[i];
    if(e.from!=='user')continue;
    visible.add(e.id);
    if(visible.size===10){start=i;break;}
  }
  if(start<0||(start===0&&!prefixUserIds.size&&!extraUserIds.size))return entries;
  const localExcluded=new Set();
  for(let i=0;i<start;i++){
    const e=entries[i];
    if(e.from==='user')localExcluded.add(e.id);
  }
  return entries.slice(start).filter(e=>{
    if(e.from==='user')return true;
    const turn=e.runTurn||e.turnID;
    return !localExcluded.has(turn)&&!prefixUserIds.has(turn)&&!extraUserIds.has(turn);
  });
}

// Incremental and windowed projection for Home's long conversation history.
// Reuses projected durable rows across 150ms/240ms streaming frames and runs
// per-frame tail merges only on the active window while preserving 100% of
// chatRounds / mapResponseEntries / mergePartner / recentHomeTurns semantics.
export function createHomeChatProjector(){
  let rawRef=null,pairedKey='',records=[],allIds=new Set(),hasCompletedMatrix=false;
  let seenRowIds=new Set(),orderedRows=[],retainedTurns=new Set();
  let rawAt=[],prefixMaxRawAt=[],carry=[],prefixMaxCarry=[],suffixMinCarry=[],suffixMinOrphanFirst=[];
  let userIndices=[],userPosById=new Map(),userIndexById=new Map(),orphanFirstIndex=new Map();
  let defaultSplitIndex=0,defaultTail=orderedRows,defaultPrefixMeta={idx:0,tail:orderedRows,prefixUserIds:EMPTY_SET,prefixEntryIds:EMPTY_SET,prefixUserTimes:new Map(),exitStamp:0};
  const turnInputsCache=new Map(),trailingBaseCache=new Map(),splitMetaCache=new Map();

  function buildSplitMeta(idx){
    if(idx<=0)return {idx:0,tail:orderedRows,prefixUserIds:EMPTY_SET,prefixEntryIds:EMPTY_SET,prefixUserTimes:new Map(),exitStamp:0};
    let cached=splitMetaCache.get(idx);
    if(cached)return cached;
    const prefixUserIds=new Set(),prefixEntryIds=new Set(),prefixUserTimes=new Map();
    let exitStamp=0;
    for(let i=0;i<idx;i++){
      const e=orderedRows[i];
      prefixEntryIds.add(e.id);
      if(e.from==='user'){
        prefixUserIds.add(e.id);
        const at=Date.parse(e.at);
        if(Number.isFinite(at)){
          prefixUserTimes.set(e.id,Math.min(prefixUserTimes.get(e.id)??Infinity,at));
          exitStamp=at;
        }
      }else{
        const at=prefixUserTimes.get(e.runTurn||e.turnID)??Date.parse(e.runStart||e.at);
        if(Number.isFinite(at))exitStamp=at;
      }
    }
    cached={idx,tail:orderedRows.slice(idx),prefixUserIds,prefixEntryIds,prefixUserTimes,exitStamp};
    if(splitMetaCache.size>8)splitMetaCache.clear();
    splitMetaCache.set(idx,cached);
    return cached;
  }

  function validSplitCandidate(candidate){
    if(candidate<=0)return true;
    const at=Date.parse(orderedRows[candidate].at);
    return Number.isFinite(at)&&
      prefixMaxCarry[candidate-1]<suffixMinCarry[candidate]&&
      prefixMaxCarry[candidate-1]<at&&
      suffixMinOrphanFirst[candidate]>=candidate;
  }

  function resolveSplit(maxPos){
    for(let uPos=Math.min(maxPos,userIndices.length-1);uPos>0;uPos--){
      const candidate=userIndices[uPos];
      if(validSplitCandidate(candidate))return candidate;
    }
    return 0;
  }

  function makeRecord(m,pairedTurns){
    const row=!m||m.state==='withdrawn'?null:(chatRounds([{...m,text:m.display_text||m.text}],[],{limit:Infinity,commentary:null,talk:[],pairedTurns})[0]||null);
    return {
      raw:m,id:m?.id,from:m?.from,to:m?.to,state:m?.state,delivery:m?.delivery,
      turn_id:m?.turn_id,agent_id:m?.agent_id,generation:m?.generation,origin:m?.origin,
      at:m?.at,text:m?.text,display_text:m?.display_text,model_change:m?.model_change,
      attachments:m?.attachments,artifacts:m?.artifacts,row
    };
  }

  function rebuildDerived(pairedTurns){
    turnInputsCache.clear();
    trailingBaseCache.clear();
    splitMetaCache.clear();
    allIds=new Set();
    seenRowIds=new Set();
    hasCompletedMatrix=false;
    const deduped=[];
    for(let i=0;i<records.length;i++){
      const rec=records[i],m=rec.raw;
      allIds.add(m?.id);
      if(m?.from==='matrix'&&m?.state==='completed')hasCompletedMatrix=true;
      if(!m||m.state==='withdrawn'||!m.id||seenRowIds.has(m.id))continue;
      seenRowIds.add(m.id);
      if(rec.row)deduped.push(rec.row);
    }
    let list=deduped;
    if(pairedTurns?.size){
      const stopped=new Set();
      for(const e of list)if(e.state==='stopped')stopped.add(e.turnID);
      if(stopped.size){
        list=list.map(e=>e.from==='user'&&stopped.has(e.id)&&e.state==='cancelled'?{...e,state:'',delivery:''}:e);
      }
    }
    orderedRows=orderTurnReplies(list);
    const len=orderedRows.length;
    retainedTurns=new Set();
    rawAt=new Array(len);
    prefixMaxRawAt=new Array(len);
    userIndices=[];
    userPosById=new Map();
    userIndexById=new Map();
    for(let i=0;i<len;i++){
      const e=orderedRows[i];
      retainedTurns.add(e.from==='user'?e.id:e.turnID);
      const t=Date.parse(e.at)||0;
      rawAt[i]=t;
      prefixMaxRawAt[i]=i===0?t:Math.max(prefixMaxRawAt[i-1],t);
      if(e.from==='user'){
        userPosById.set(e.id,userIndices.length);
        userIndexById.set(e.id,i);
        userIndices.push(i);
      }
    }
    carry=carryTimes(orderedRows);
    prefixMaxCarry=new Array(len);
    for(let i=0;i<len;i++)prefixMaxCarry[i]=i===0?carry[0]:Math.max(prefixMaxCarry[i-1],carry[i]);
    suffixMinCarry=new Array(len);
    for(let i=len-1;i>=0;i--)suffixMinCarry[i]=i===len-1?carry[i]:Math.min(carry[i],suffixMinCarry[i+1]);
    orphanFirstIndex=new Map();
    for(let i=0;i<len;i++){
      const e=orderedRows[i];
      if(e.from!=='user'&&e.turnID&&!userIndexById.has(e.turnID)&&!orphanFirstIndex.has(e.turnID)){
        orphanFirstIndex.set(e.turnID,i);
      }
    }
    suffixMinOrphanFirst=new Array(len);
    let minOrphan=len;
    for(let i=len-1;i>=0;i--){
      const e=orderedRows[i];
      if(e.from!=='user'&&e.turnID&&orphanFirstIndex.has(e.turnID)){
        minOrphan=Math.min(minOrphan,orphanFirstIndex.get(e.turnID));
      }
      suffixMinOrphanFirst[i]=minOrphan;
    }
    defaultSplitIndex=userIndices.length>16?resolveSplit(userIndices.length-16):0;
    defaultPrefixMeta=buildSplitMeta(defaultSplitIndex);
    defaultTail=defaultPrefixMeta.tail;
  }

  function syncMessages(messages=[],{pairedTurns=null}={}){
    messages=Array.isArray(messages)?messages:[];
    const nextPairedKey=pairedTurns?.size?[...pairedTurns].join('\0'):'';
    const len=messages.length;
    let dirtyFrom=rawRef!==null&&nextPairedKey===pairedKey?0:-1;
    if(dirtyFrom===0){
      const limit=Math.min(records.length,len);
      while(dirtyFrom<limit&&sameMessageRecord(records[dirtyFrom],messages[dirtyFrom]))dirtyFrom++;
      if(dirtyFrom===len&&records.length===len){
        rawRef=messages;
        return;
      }
    }else{
      dirtyFrom=0;
    }
    const nextRecords=dirtyFrom>0?records.slice(0,dirtyFrom):[];
    for(let i=dirtyFrom;i<len;i++)nextRecords.push(makeRecord(messages[i],pairedTurns));
    records=nextRecords;
    rawRef=messages;
    pairedKey=nextPairedKey;
    rebuildDerived(pairedTurns);
  }

  function turnInputsFor(messages,role){
    if(!role)return [];
    messages=Array.isArray(messages)?messages:[];
    const key=`${role.id||''}\0${role.role||''}\0${role.generation??''}`;
    let value=turnInputsCache.get(key);
    if(!value){
      value=turnInputs(messages,role);
      turnInputsCache.set(key,value);
    }
    return value;
  }

  function trailingInputsFor(messages,pending,role,turnID){
    messages=Array.isArray(messages)?messages:[];
    const key=`${role?.id||''}\0${role?.role||''}\0${role?.generation??''}\0${turnID||''}`;
    let base=trailingBaseCache.get(key);
    if(!base){
      base=trailingInputs(messages,[],role,turnID);
      trailingBaseCache.set(key,base);
    }
    if(!pending?.length)return base;
    const out=new Set(base);
    for(const m of pending)out.add(m.id);
    return out;
  }

  function projectWindow({
    columnShown=true,pending=[],talks=[],linked=[],hasLink=false,tailIds=EMPTY_SET,
    turnID='',shownTurnID='',onlyInputID='',responseRows,homeRunIds,matrix=null,pairedTurns=null
  }={}){
    if(!columnShown){
      return {
        roundsTail:[],
        last:undefined,
        hasTurn:()=>false,
        recentTurns:(entries,partner)=>recentHomeTurns(mergePartner(entries,partner)),
      };
    }
    let idx=defaultSplitIndex;
    if(idx>0){
      const neededUsers=12+(tailIds?.size||0);
      if(userIndices.length<=neededUsers)idx=0;
      else{
        let maxIndex=idx;
        const capCandidate=userIndices[userIndices.length-neededUsers];
        if(capCandidate<maxIndex)maxIndex=capCandidate;
        for(const tid of [turnID,shownTurnID,onlyInputID]){
          if(!tid)continue;
          if(userIndexById.has(tid))maxIndex=Math.min(maxIndex,userIndexById.get(tid));
          if(orphanFirstIndex.has(tid))maxIndex=Math.min(maxIndex,orphanFirstIndex.get(tid));
        }
        if(tailIds?.size){
          for(const tid of tailIds){
            if(userIndexById.has(tid))maxIndex=Math.min(maxIndex,userIndexById.get(tid));
            if(orphanFirstIndex.has(tid))maxIndex=Math.min(maxIndex,orphanFirstIndex.get(tid));
          }
        }
        if(matrix?.id&&pairedTurns?.size&&homeRunIds?.size){
          const activeRun=matrix.id+':'+matrix.generation;
          for(const [tid,run] of homeRunIds){
            if(run===activeRun&&userIndexById.has(tid))maxIndex=Math.min(maxIndex,userIndexById.get(tid));
          }
        }
        for(const p of pending){
          if(p?.id&&orphanFirstIndex.has(p.id))maxIndex=Math.min(maxIndex,orphanFirstIndex.get(p.id));
        }
        for(const t of talks){
          if(!t?.id||!String(t.brief||'').trim())continue;
          const at=Date.parse(t.at)||0;
          if(at>0){
            while(maxIndex>0&&prefixMaxRawAt[maxIndex-1]>at)maxIndex--;
          }
        }
        if(hasLink&&linked.length){
          let minLinkAt=Infinity;
          for(const msg of linked){const at=timeOf(msg.at);if(at<minLinkAt)minLinkAt=at;}
          while(maxIndex>0&&carry[maxIndex-1]>minLinkAt)maxIndex--;
        }
        if(maxIndex<=0)idx=0;
        else if(maxIndex<idx){
          let uPos=userIndices.length-1;
          while(uPos>0&&userIndices[uPos]>maxIndex)uPos--;
          while(uPos>0&&tailIds?.has(orderedRows[userIndices[uPos]].id))uPos--;
          idx=userIndices[uPos]<=maxIndex?resolveSplit(uPos):0;
        }else if(tailIds?.has(orderedRows[idx].id)){
          const pos=userPosById.get(orderedRows[idx].id)??0;
          idx=pos>0?resolveSplit(pos-1):0;
        }
      }
    }
    const meta=idx===defaultSplitIndex&&defaultPrefixMeta?defaultPrefixMeta:buildSplitMeta(idx);
    let roundsTail=meta.tail;
    let extraTurns=null;
    if(pending.length||talks.length||(hasLink&&linked.length)){
      let list=[...roundsTail];
      const localSeen=new Set();
      for(const e of list)localSeen.add(e.id);
      if(pending.length){
        const freshPending=pending.filter(m=>m?.id&&!seenRowIds.has(m.id)&&!localSeen.has(m.id));
        if(freshPending.length){
          const appended=chatRounds([],freshPending,{limit:Infinity,commentary:null,talk:[],pairedTurns});
          for(const row of appended){localSeen.add(row.id);(extraTurns??=new Set()).add(row.from==='user'?row.id:row.turnID);}
          list.push(...appended);
          if(pairedTurns?.size){
            const stopped=new Set();
            for(const e of list)if(e.state==='stopped')stopped.add(e.turnID);
            if(stopped.size){
              list=list.map(e=>e.from==='user'&&stopped.has(e.id)&&e.state==='cancelled'?{...e,state:'',delivery:''}:e);
            }
          }
          list=orderTurnReplies(list);
        }
      }
      if(talks.length){
        for(const t of talks){
          if(!t?.id||!String(t.brief||'').trim()||seenRowIds.has('talk:'+t.id)||localSeen.has('talk:'+t.id))continue;
          localSeen.add('talk:'+t.id);
          const row={id:'talk:'+t.id,from:'eyra',role:t.from,to:t.to,text:String(t.brief).trim(),at:t.at||'',talk:true,brief:true,generation:t.generation,kind:t.kind||''};
          (extraTurns??=new Set()).add(row.turnID);
          const at=Date.parse(row.at)||0,insertAt=at?list.findIndex(e=>(Date.parse(e.at)||0)>at):-1;
          if(insertAt<0)list.push(row);else list.splice(insertAt,0,row);
        }
      }
      if(hasLink&&linked.length){
        for(const msg of linked)(extraTurns??=new Set()).add(msg.turnID);
        list=orderTurnReplies(seededMergeTimed(list,linked,idx>0?carry[idx-1]:0));
      }
      roundsTail=list;
    }

    function recentTurns(entries,partner,mapPrefixEntries){
      if(idx===0)return recentHomeTurns(mergePartner(entries,partner));
      if(!partner?.rows?.length)return windowedRecentHomeTurns(entries,meta.prefixUserIds);
      const turns=new Map();
      for(const e of entries){
        if(e.from!=='user')continue;
        const at=Date.parse(e.at);
        if(Number.isFinite(at))turns.set(e.id,Math.min(turns.get(e.id)??Infinity,at));
      }
      for(const e of partner.rows){
        if(e.from!=='user')continue;
        const at=Date.parse(e.at);
        if(Number.isFinite(at)){
          const prior=turns.get(e.id)??meta.prefixUserTimes.get(e.id)??Infinity;
          turns.set(e.id,Math.min(prior,at));
        }
      }
      const seen=new Set(meta.prefixEntryIds);
      if(responseRows?.size){
        for(const [turn,rowId] of responseRows)if(meta.prefixUserIds.has(turn))seen.add(rowId);
      }
      const rows=[];
      let stamp=meta.exitStamp,minEntryStamp=Infinity,userCount=0,index=idx;
      for(const e of entries){
        const at=turns.get(e.from==='user'?e.id:e.runTurn||e.turnID)??Date.parse(e.runStart||e.at);
        if(Number.isFinite(at))stamp=at;
        if(seen.has(e.id))continue;
        seen.add(e.id);
        if(e.from==='user')userCount++;
        if(stamp<minEntryStamp)minEntryStamp=stamp;
        rows.push({e,stamp,source:0,index:index++});
      }
      const prefixCutoff=prefixMaxCarry[idx-1];
      if(userCount<10||!(minEntryStamp>prefixCutoff)){
        const prefixSlice=mapPrefixEntries?mapPrefixEntries(orderedRows.slice(0,idx)):orderedRows.slice(0,idx);
        return recentHomeTurns(mergePartner([...prefixSlice,...entries],partner));
      }
      const extraExcluded=new Set();
      stamp=0;
      for(const e of partner.rows){
        const at=turns.get(e.from==='user'?e.id:e.runTurn||e.turnID)??Date.parse(e.runStart||e.at);
        if(Number.isFinite(at))stamp=at;
        if(seen.has(e.id))continue;
        seen.add(e.id);
        if(stamp<minEntryStamp){
          if(e.from==='user')extraExcluded.add(e.id);
          index++;
          continue;
        }
        rows.push({e,stamp,source:1,index:index++});
      }
      rows.sort((a,b)=>a.stamp-b.stamp||Number(b.e.from==='user')-Number(a.e.from==='user')||a.source-b.source||a.index-b.index);
      return windowedRecentHomeTurns(rows.map(v=>v.e),meta.prefixUserIds,extraExcluded);
    }

    return {
      roundsTail,
      last:roundsTail.at(-1),
      hasTurn:turn=>retainedTurns.has(turn)||Boolean(extraTurns?.has(turn)),
      recentTurns,
    };
  }

  function reset(){
    rawRef=null;pairedKey='';records=[];allIds=new Set();hasCompletedMatrix=false;
    seenRowIds=new Set();orderedRows=[];retainedTurns=new Set();
    rawAt=[];prefixMaxRawAt=[];carry=[];prefixMaxCarry=[];suffixMinCarry=[];suffixMinOrphanFirst=[];
    userIndices=[];userPosById.clear();userIndexById.clear();orphanFirstIndex.clear();
    turnInputsCache.clear();trailingBaseCache.clear();splitMetaCache.clear();
    defaultSplitIndex=0;defaultPrefixMeta=buildSplitMeta(0);defaultTail=defaultPrefixMeta.tail;
  }

  return {
    syncMessages,
    get ids(){return allIds;},
    get hasCompletedMatrix(){return hasCompletedMatrix;},
    get orderedRows(){return orderedRows;},
    turnInputsFor,
    trailingInputsFor,
    projectWindow,
    reset,
  };
}

// Project the queue without mutating the conversation snapshot. Keep the
// original timestamp when an accepted send is still being reconciled.
function pendingMessages(previous,attempts,accepted,session,delivered){
  if(!attempts)return previous.filter(m=>!delivered.has(m.id));
  const shown=new Map(previous.map(m=>[m.id,m.at]));
  return [...attempts,...accepted]
    .filter(e=>e.session_id===session&&!delivered.has(e.request_id))
    .map(e=>({
      id:e.request_id,from:'user',text:e.text,attachments:e.attachments||[],
      at:e.at||shown.get(e.request_id)||new Date().toISOString(),state:'queued',
      delivery:e.rejection?'prepared':e.delivery||'pending',rejected:!!e.rejection
    }));
}

export function setupCompanion(api,check,{openSettings,openHistory,navigation,onFlow,beforeLayout,dailyConversation}){
  const wallpaperMotion=setupWallpaperMotion(api);
  const caption=$('presence-caption');caption.hidden=true;
  let captionFull='';
  const stoppedProgress=el('small','中断前进度','task-stopped-progress');stoppedProgress.hidden=true;$('answer-stage').insertBefore(stoppedProgress,$('voice'));
  const chatLayer=setupChatLayer({nodes:[$('conversation'),$('bottom-bar')],container:$('screen'),portraitRoot:$('conversation-content'),onHistory:openHistory,
    initialOpen:false,preference:api.chatLayerPreference,allowFold:()=>!navigation.sessionActive,
    // Opening changes the editor reserve. Settle the reading position before
    // the portrait measures its destination, then account for late layout.
    onBeforeOpen:()=>restoreLayerReading(true),
    onSettled:()=>{if(followChat)scheduleLayerReading();},
    onChange:open=>{
      document.dispatchEvent(new CustomEvent('workspace-chat-layer-change',{detail:{open}}));
      if(open)requestAnimationFrame(()=>{if(!closed&&!navigation.current){scheduleInput();refreshLatest();}});
    }
  });
  const chatMaterial=mountChatMaterial(document,$('screen').querySelector('.chat-layer-veil'),
    api.chatLayerPreference&&(q=>api.chatLayerPreference({...q,key:'material:home'})));
  const chooseEyra=event=>chatLayer.set(event.detail.open,{animate:!navigation.sessionActive,notify:!navigation.sessionActive});
  document.addEventListener('workspace-eyra-layer',chooseEyra);
  const layerVisibility=()=>chatLayer.enable(!navigation.current);
  document.addEventListener('workspace-view-change',layerVisibility);layerVisibility();
  let profile={name:'',initialized:false},lastSnapshot=null,lastPresentation=null,lastDisconnected=false,pending=[],flow=null,overlayEntries=[],compactRows=[],compactLive=[],compactTools=[],closed=false;
  const viewProfile=()=>taskViewProfile(profile,lastSnapshot);
  let activeMember=null;
  const workReaders=homeWorkReaders(api,()=>lastSnapshot,()=>activeMember);
  const stage=$('stage'),projection=setupToolWorkSurface(stage,{...workReaders,browserSurface:undefined,recent:true});
  const shellStage=document.createElement('section');
  shellStage.id='shell-work-stage';
  stage.after(shellStage);
  const shellWorkspace=setupShellWorkspace(shellStage,api,{
    ...workReaders,
    who:{name:profile.eyraName||'Eyra'},
    onStateChange:({visible})=>{
      document.body.dataset.shellWork=visible?'true':'false';
      scheduleInput();
    },
  });
  window.__aieyraShellWorkspace=shellWorkspace;
  const documents=document.createElement('section');documents.id='home-work-documents';documents.hidden=true;
  stage.before(documents);
  // 首页不再左上角常驻固定计划条（避免下压 Eyra 视觉重心）；计划进度改由工具流内联胶囊呈现。
  const paintDocuments=setupWorkDocuments(documents,h=>reports.open(h),{showPlan:false});
  const avatars=memberAvatars(m=>api.conversation({action:'contact_avatar',id:m.contact_id}),()=>{if(lastSnapshot)paint(lastSnapshot,lastPresentation,lastDisconnected);});
  const acceptedSends=new Map();
  const homeRunIds=new Map();
  const chatProjector=createHomeChatProjector();
  let firstFrame=null;
  let question=null,booted=false;
  const state=new EyraState({storage:sessionStorage});
  const roleStates=new Map();
  const chat=setupChatColumn($('conversation-content'),{attachmentCards:createAttachmentCards,workReaders,getProfile:()=>taskViewProfile(profile,lastSnapshot,{history:true})}),subTimeline=new SubconsciousTimeline();
  const trailing=document.createElement('div');trailing.id='conversation-queued';trailing.className='shared-chat-messages';trailing.hidden=true;$('emergence').after(trailing);
  const homeToolStream=createChatToolStream({scroller:$('conversation'),anchorNode:$('emergence'),mountAfter:$('emergence'),doc:document,followOuter:false,following:()=>followChat});
  window.__aieyraHomeToolStream=homeToolStream;
  const partnerLine=document.createElement('div');partnerLine.className='turn-assistant';partnerLine.hidden=true;$('voice').after(partnerLine);
  const thinkingTime=document.createElement('span');thinkingTime.className='presence-thinking-time';thinkingTime.hidden=true;$('eyra-work-status').after(thinkingTime);
  let memberKey='',memberBusy=false,memberNext=0,memberItem=null,memberItems=[];
  function readMember(member,task,epoch,turn,visible){
    const key=member?JSON.stringify([task,epoch,turn,member.id,member.generation]):'';
    if(key!==memberKey){memberKey=key;memberItem=null;memberItems=[];memberBusy=false;memberNext=0;}
    if(!member||!visible||memberBusy||Date.now()<memberNext||!api.activity)return;
    memberNext=Date.now()+900;memberBusy=true;
    Promise.resolve(api.activity({task_id:task,id:member.id})).then(page=>{
      if(closed||memberKey!==key)return;
      const list=(page?.items||[]).filter(i=>!i.hidden&&i.generation===member.generation&&i.tool&&!['ask_user','human','load_tool','unload_tool','toolbox'].includes(i.tool)).map(i=>({...i,call_id:i.call_id||i.id,member:member.id,member_name:member.name,name:member.name,assistant:true}));
      memberItems=list;
      const item=list.at(-1)||null;
      if(item)memberItem=item;
      if(member.result&&item)memberNext=Infinity;
    }).catch(()=>{}).finally(()=>{if(memberKey===key)memberBusy=false;});
  }
  let shownConversation;
  // 正文打字机（UI设计知识库 形态 §5）：光圈旁的行进中正文一份；回复落进聊天列时另一份接着打完。
  // 工作形态与折叠态的正文条只有光圈高：跟着打字滚到最新；你用滚轮往上翻时不打扰，翻回底部再恢复跟随。
  // 聊天列同理：在底部时一直跟着长高（包括回复落下后继续打字）；你用滚轮往上翻就停下，翻回底部再恢复（Codex A1 发现长回复不跟随）。
  let followStrip=true,followChat=true,heldId=null,readerAnchor=null,responseRows=new Map();
  const workJournal=new WorkTranscript(),homeExecution=createHomeExecutionGate();
  let journalOwner='',followFrame=0;
  // The background never owns the foreground reader's width or scroll anchor.
  const columnForm=()=>['chat','work'].includes(document.body.dataset.form);
  // navigation 隐藏首页时浏览器就可能把 scrollTop 归零，必须在切页前保存阅读位置。
  const rememberReading=()=>{if(!nativeChat&&columnForm()&&!followChat)readerAnchor=captureChatReading($('conversation'))||readerAnchor;};
  document.addEventListener('workspace-view-before-change',rememberReading);
  document.addEventListener('workspace-form-before-change',rememberReading);
  function follow(){
    const form=document.body.dataset.form;
    if(form==='folded'&&followStrip){const box=$('answer-stage');box.scrollTo({top:box.scrollHeight,behavior:'instant'});}
    if(!nativeChat&&columnForm()&&followChat){
      if(!homeToolStream.ceilingLocked)chatMotion.follow();
    }
  }
  function scheduleFollow(){
    if(!closed&&!followFrame)followFrame=requestAnimationFrame(()=>{followFrame=0;follow();});
  }
  // 换形态先恢复正文、聊天列和滚动位置，再让 desktop-shell 测光圈终点。
  // 不能等下一次 150ms 重绘：隐藏的聊天列展开会把已经开始滑行的光圈拉到屏外（seq78）。
  const uiListeners=new AbortController();
  const signal=uiListeners.signal;
  document.addEventListener('workspace-form-settle',()=>{if(!closed&&lastSnapshot)paint(lastSnapshot,lastPresentation,lastDisconnected,undefined,{settle:true});},{signal});
  $('answer-stage').addEventListener('scroll',()=>{const box=$('answer-stage');followStrip=box.scrollHeight-box.scrollTop-box.clientHeight<6;},{passive:true,signal});
  // 聊天列跟底（用户 2026-10-13：往上滚经常被拉回去）。只有用户自己的滚动（滚轮、触控板、拖滚动条、键盘）才改变"跟不跟"：
  // 往上动一下就停止跟随；回到最底（差 12px 以内）才恢复。程序自己滚到底、内容长高产生的 scroll 事件一律不算。
  // 旧做法在"离底 40px 内"就恢复跟随，触控板一点点往上滚时还没出这 40px 就被判回跟随，下一次重绘又拽回底部。
  const chatScroller=$('conversation'),readingIntent=createChatReadingIntent();
  const latest=el('button','↓','ui-icon-button');latest.id='home-return-bottom';latest.type='button';latest.hidden=true;latest.title='回到底部';latest.setAttribute('aria-label','回到底部');$('add-attachment').parentElement.append(latest);
  const refreshLatest=()=>{latest.hidden=!chatLayer.expanded||!!navigation.current||followChat||chatScroller.scrollHeight-chatScroller.scrollTop-chatScroller.clientHeight<=12;};
  latest.onclick=()=>{
    followChat=true;readingIntent.reset();readerAnchor=null;
    chatScroller.scrollTo({top:chatScroller.scrollHeight,behavior:reduced()?'instant':'smooth'});refreshLatest();chatScroller.focus({preventScroll:true});
  };
  let chatStructure='',motionTurn='';const chatMotion=createChatLayoutMotion(chatScroller,{onUnread:count=>{
    const text=count?'↓ 有 '+count+' 条新进展':'↓';
    latest.title=count?text:'回到底部';
    latest.toggleAttribute('data-unread',!!count);latest.setAttribute('aria-label',count?text:'回到底部');refreshLatest();
  },live:()=>$('emergence'),persistentLive:true,following:()=>followChat&&!homeToolStream.ceilingLocked,onSettled:()=>{if(homeToolStream.active)homeToolStream.checkCeilingLock();document.dispatchEvent(new CustomEvent('workspace-chat-layout-settled'));}});
  // The fixed work reader owns its scroll. Its contained wheel/key events do
  // not detach the surrounding conversation or recapture its history anchor.
  const workReading=e=>e?.type!=='aieyra:brief-reading'&&!!e?.target?.closest?.('.work-transcript,.brief-content,.raw-receipt pre,.aieyra-tool-stream');
  let layerFrame=0;
  const markUser=e=>{
    readingIntent.following=followChat;
    if(workReading(e)||!readingIntent.input(e))return;
    // An explicit gesture supersedes the position captured while expanding.
    if(layerFrame){cancelAnimationFrame(layerFrame);layerFrame=0;}
    followChat=readingIntent.following;
  };
  chatScroller.addEventListener('aieyra:brief-reading',markUser,{signal});
  chatScroller.addEventListener('wheel',markUser,{passive:true,signal});
  chatScroller.addEventListener('pointerdown',e=>{if(e.target===chatScroller)markUser(e);},{passive:true,signal});
  chatScroller.addEventListener('touchstart',markUser,{passive:true,signal});
  chatScroller.addEventListener('keydown',e=>{if(['PageUp','PageDown','ArrowUp','ArrowDown','Home','End',' '].includes(e.key))markUser(e);},{signal});
  chatScroller.addEventListener('scroll',()=>{
    if(nativeChat||!columnForm())return;
    if(readingIntent.scrolled(chatScroller.scrollHeight-chatScroller.scrollTop-chatScroller.clientHeight<=12))followChat=readingIntent.following;
    refreshLatest();
  },{passive:true,signal});
  // Follow actual layout growth too: font loading, wrapping and settled messages
  // can change height after the last text delta. Respect the reader's scroll.
  const followLayout=new ResizeObserver(scheduleFollow);
  followLayout.observe(chatScroller);followLayout.observe($('conversation-content'));followLayout.observe($('emergence'));followLayout.observe(trailing);
  const typer=createTypewriter({render:(node,text)=>{renderMarkdown(node,text);scheduleFollow();}}),landing=createTypewriter({render:(node,text)=>{renderMarkdown(node,text);scheduleFollow();}});
  // AI-CHAIN: os.home -> desktop.notifier | 首页伴随层装配通知队列
  const reports=setupReports(api,check,isolatedHTML,navigation);
  const presence=setupPresence({presence:$('presence'),signal:$('presence-glyphs'),brand:document.querySelector('.brand'),status:$('brand-status'),voice:$('voice'),thought:$('thought'),work:$('work')});
  const voiceRotation=new VoiceRotation();let overlayVoice=null,identityKey='',portalRole='matrix';
  const thoughtView=createThoughtView({reduced});
  let workTranscript=null,nativeChat=false,readingRevision=0,readingSequence=0,readingScope='';
  const readingKey=()=>JSON.stringify([lastSnapshot?.session_id,lastSnapshot?.core_epoch,lastSnapshot?.history_segment]);
  function nativeChatVisibility(value){
    if(nativeChat===value)return;
    if(value){rememberReading();chatMotion.suspend();workTranscript?.visibility(false);}
    readingIntent.reset(followChat);
    nativeChat=value;readingRevision++;readingSequence=0;
    if(!value){chatMotion.resume();workTranscript?.visibility(true);if(followChat)follow();else restoreChatReading(chatScroller,readerAnchor);}
  }
  const portalReading=()=>({key:readingKey(),revision:readingRevision,sequence:readingSequence,history:{following:followChat,anchor:serializeChatReading(readerAnchor)},work:workTranscript?{key:workTranscript.snapshot().key,...workTranscript.reading}:null});
  function acceptPortalReading(value){
    if(!nativeChat||value?.key!==readingKey()||value.revision!==readingRevision||!Number.isSafeInteger(value.sequence)||value.sequence<=readingSequence)return false;
    if(value.history){followChat=value.history.following!==false;readingIntent.following=followChat;readerAnchor=value.history.anchor||null;}
    if(value.work&&value.work.key===workTranscript?.snapshot().key)workTranscript.restoreReading(value.work);
    readingSequence=value.sequence;return true;
  }
  $('live-details').onclick=()=>openHistory();
  // 收起（UI设计知识库 形态 §15 F10，设置 E3）：折叠态里点光圈头顶的按钮，收起右侧的思考与正文；一直收着，直到再点一次。回到首页（聊天形态）时复位。
  const stripLabel=dismissed=>{const b=$('strip-hide');b.setAttribute('aria-pressed',String(dismissed));b.title=dismissed?'展开右侧的思考与正文':'收起右侧的思考与正文';b.setAttribute('aria-label',b.title);};
  const restoreStrip=()=>{document.body.classList.remove('strip-dismissed');stripLabel(false);};
  $('strip-hide').onclick=event=>{event.stopPropagation();if(document.body.classList.contains('strip-dismissed')){restoreStrip();return;}
    document.body.classList.add('strip-dismissed');stripLabel(true);};
  $('startup-settings').onclick=openSettings;

  const scaleProfile=()=>{applyChatLayout(document.body.style,profile.chatLayout);scheduleInput();};
  bindChatBottomRoom(document);
  window.addEventListener('os-scale',scaleProfile);
  // 光圈只有一个：其他页面轮到谁，就显示谁的头像和名字。
  function paintIdentity(role){
    const id=roleIdentity(viewProfile(),role),fx=normalizeContactEffects(id.effects,id.inner||'');
    const key=[role,id.name,id.glyph,id.avatar,id.ring,id.innerColor,fx.inner_animation||'',fx.spread_animation||'',fx.work_animation||''].join('|');
    if(key===identityKey)return;identityKey=key;
    const node=$('presence'),avatar=$('presence-avatar'),glyph=$('presence-glyph');
    node.style.setProperty('--eyra-inner-color',id.innerColor||'');
    node.dataset.name=id.name;node.dataset.haloLive='true';if(role==='matrix')delete node.dataset.role;else node.dataset.role=role;
    $('eyra-name').textContent=id.name;document.body.dataset.ringEffect=id.ring;node.dataset.ringEffect=id.ring;
    for(const [k,attr] of [['inner_animation','innerAnimation'],['spread_animation','spreadAnimation'],['work_animation','workAnimation']]){
      if(fx[k])node.dataset[attr]=fx[k];else delete node.dataset[attr];
    }
    if(id.avatar)avatar.src=id.avatar;else avatar.removeAttribute('src');avatar.hidden=!id.avatar;
    const face=role!=='matrix'&&!id.avatar?id.glyph:'';glyph.textContent=face;glyph.hidden=!face;
  }
  function applyProfile(){
    scaleProfile();
    document.body.dataset.ringEffect=profile.roles?.matrix?.ring||'pulse';
    $('eyra-name').textContent=profile.eyraName||'Eyra';
    // 光圈静止时就是 Eyra 的头像（UI设计知识库 形态 §2）。
    identityKey='';paintIdentity('matrix');
    // 首页背景：图片、模糊、遮罩（desktop-shell.css 的 has-space-background）。
    applyBackground(document.body,profile);
    chatMaterial.paint({program:'home',layered:true,profile,identity:{name:profile.eyraName}});
    wallpaperMotion.update(profile);
    if(lastSnapshot)paint(lastSnapshot,lastPresentation,lastDisconnected);
  }
  let resizeFrame=0,measuredInput=null;
  // Geometry is measured on real input/layout events. A stream snapshot only
  // compares DOM state; even composerLayout's cache would otherwise read sizes.
  const inputState=()=>[$('message').value,$('composer').hidden,$('stop').hidden,$('composer').classList.contains('first-input'),document.body.dataset.form,navigation.current,document.body.dataset.chatExpanded];
  const inputChanged=()=>!measuredInput||inputState().some((value,index)=>value!==measuredInput[index]);
  function resizeInput(){if(closed)return;if(resizeFrame){cancelAnimationFrame(resizeFrame);resizeFrame=0;}composerLayout();measuredInput=inputState();}
  function scheduleInput(){if(!closed&&!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resizeInput();});}
  function restoreLayerReading(snap=false){
    if(closed||nativeChat||navigation.current||!chatLayer.expanded||!columnForm())return;
    if(followChat)chatMotion.follow({snap});else restoreChatReading(chatScroller,readerAnchor);
  }
  // An immediate keyboard open settles inside keydown. Share the next frame
  // with the attribute observer so focus and the first character arrive first.
  function scheduleLayerReading(){
    if(closed||layerFrame)return;
    layerFrame=requestAnimationFrame(()=>{layerFrame=0;restoreLayerReading(true);});
  }
  // Focus and the first input can arrive together. Read scrollHeight once
  // for the committed value, not once for the empty editor and once per key.
  for(const event of ['input','focus','blur'])$('message').addEventListener(event,scheduleInput);window.addEventListener('resize',scheduleInput);
  for(const event of ['workspace-view-change','workspace-inset-change','workspace-theme-change'])document.addEventListener(event,scheduleInput);
  document.fonts?.addEventListener('loadingdone',scheduleInput);
  // 换页面形态、输入框变宽变窄（矮窗口里和光圈并排）时按新布局重算，不等下一次输入。宽度变化放到下一帧处理，避免在 ResizeObserver 回调里改尺寸。
  const inputAttributes=new MutationObserver(records=>{if(inputChanged())scheduleInput();if(records.some(r=>r.attributeName==='data-chat-expanded'))scheduleLayerReading();});
  inputAttributes.observe(document.body,{attributes:true,attributeFilter:['data-form','data-chat-expanded']});
  const inputResize=new ResizeObserver(scheduleInput);inputResize.observe($('message'));inputResize.observe($('composer'));
  // scope() can settle synchronously, so the reader must already exist.
  chatLayer.scope('home:desktop');
  let partner=null;
  function paint(next,presentation,disconnected=false,attempts,{settle=false,peer=partner}={}){
    partner=peer?.scope?.home_session===next.session_id?peer:null;
    if(!settle&&!navigation.current&&!$('conversation-content').hidden)rememberReading();
    if(next.link?.members){const visual=members=>members.map(m=>({...m,avatar:m.contact_id?avatars.get(m):''}));next={...next,link:{...next.link,members:visual(next.link.members),authors:visual(next.link.authors||[])}};}
    lastSnapshot=next;lastPresentation=presentation;lastDisconnected=disconnected;
    const readingChanged=readingScope!==readingKey();
    if(readingChanged){readingScope=readingKey();readingRevision++;readingSequence=0;responseRows.clear();homeRunIds.clear();chatProjector.reset();chatMotion.reset();motionTurn='';}
    if(settle){const previous=landing.progress();landing.detach();if(previous.el?.isConnected)renderMarkdown(previous.el,previous.full);}
    const pairedTurns=partner?.rows.length?new Set(partner.rows.filter(e=>e.from==='user').map(e=>e.id)):null;
    chatProjector.syncMessages(next.messages||[],{pairedTurns});
    const ids=chatProjector.ids;
    for(const [id,entry]of acceptedSends)if(entry.session_id!==next.session_id||ids.has(id))acceptedSends.delete(id);
    pending=pendingMessages(pending,attempts,acceptedSends.values(),next.session_id,ids);
    const matrixActivity=presentation?.liveActivities?.('matrix')||[];
    const running=matrixActivity.findLast(i=>i.state==='running')||(presentation?.current?.()||[]).findLast(i=>i.state==='running');
    // 场景只留最近三条且只算最后一段正文之后的调用；被挤出场景的长命令仍在跑，也要算“正在操作”。
    // 压缩记忆走独立的 compacting 状态，不算工具执行。
    const toolRunning=!!running&&running.tool!=='update_plan'&&!isCompactionOperation(running)||(presentation?.liveActivities?.()||[]).some(i=>i.state==='running'&&i.tool!=='update_plan'&&!isCompactionOperation(i));
    flow=state.project(next,{items:presentation?.terminal?.()||[],workItems:presentation?.liveActivities?.('matrix')||[],pending,disconnected,toolRunning});
    const matrix=next.roles?.find(r=>r.role==='matrix');
    for(const item of pending)if(item.rejected)homeExecution.rejected(item.id);
    const activeExecution=homeExecution.current(JSON.stringify([next.core_epoch,next.session_id]),flow,matrix);
    const streamScope=JSON.stringify([flow.workKey,matrix?.id,matrix?.generation,matrix?.chat_retry_attempt||0]);
    const activities=activeExecution?homeTurnOperations(homeOperations(next,roleIdentity(viewProfile(),'matrix').name,presentation?.liveActivities?.('matrix',{process:true,plan:true}),{tools:true}),flow.turnID,matrix,next.messages||[]):[];
    const workingTurn=activities.length>0;
    const parent=matrix?.id,member=parent?delegatedMember(activities,parent):null;
    activeMember=member;
    const visibleHome=!navigation.current&&!document.hidden&&document.body.dataset.visible!=='false';
    const shellActive=shellWorkspace.update({
      snapshot:next,
      operations:activities,
      active:activeExecution,
      hidden:!visibleHome,
      flowKey:streamScope,
    });
    flow.mode=shellActive?'work':'chat';flow.worked=workingTurn||shellActive;
    readMember(member,next.session_id,next.core_epoch,flow.turnID,visibleHome&&activeExecution);
    stage.dataset.exposed=Number(viewProfile().chatLayout?.position??25)>50?'left':'right';
    const mergedOps=[...activities,...(member&&memberItem?[memberItem]:[])];
    beforeLayout?.(flow);
    const roleFlows={matrix:flow};
    for(const row of next.roles||[]){
      if(row.role==='matrix')continue;
      if(!roleStates.has(row.role))roleStates.set(row.role,new RoleState({role:row.role,storage:sessionStorage}));
      const items=presentation?.liveActivities?.(row.role)||[];
      roleFlows[row.role]=roleStates.get(row.role).project(next,{items,disconnected,toolRunning:items.some(i=>i.state==='running'&&i.tool!=='update_plan')});
    }
    for(const name of roleStates.keys())if(!roleFlows[name])roleStates.delete(name);
    reports.paint(next);
    const currentPlan=paintDocuments(presentation?.plan()||null,reports.handles(),readingKey(),!navigation.current);
    document.body.dataset.conversationMode=flow.mode;document.body.dataset.eyraCompact=String(flow.compact);document.body.dataset.canvasMode=flow.active?'live':'settled';
    // 其他页面左下角：协同时轮到谁就显示谁（voice-rotation.mjs）。
    const voices=navigation.current?workingVoices(next,roleFlows):[],voice=voiceRotation.pick(voices,performance.now()),guest=voice&&voice.role!=='matrix'?voice:null,guestFlow=guest?roleFlows[guest.role]:null;
    const guestRunning=guest?(presentation?.liveActivities?.(guest.role)||[]).findLast(i=>i.state==='running'):null,shownRunning=guest?guestRunning:running;
    const rotated=!!navigation.current&&(guest?.role||'matrix')!==portalRole;portalRole=guest?.role||'matrix';
    paintIdentity(portalRole);
    const pendingAsk=(next.ask_requests||[]).some(q=>q.state==='pending'),waitingForAnswer=pendingAsk&&!flow.active&&!guest;
    const showingInput=firstFrame && firstFrame.session===next.session_id && firstFrame.id===flow.turnID && !guest;
    const displayState=showingInput?'idle':waitingForAnswer?'waiting_user':guest?guestFlow.state:flow.state;
    const stateName=waitingForAnswer?'waiting_user':flow.state;
    onFlow?.({state:stateName,identity:roleIdentity(viewProfile(),'matrix')});
    const toolEffect=shownRunning?toolHaloEffect(shownRunning):'generic';
    const lastReceipt=haloReceipt((guest?(presentation?.liveActivities?.(guest.role)||[]):matrixActivity).at(-1));
    presence.paint(displayState,toolEffect,{recent:lastReceipt,reduced:reduced(),content:!!guest||!!flow.preview||flow.state==='thinking'});
    const voiceName=roleIdentity(viewProfile(),portalRole).name;
    const workStatus=$('eyra-work-status'),shownFlow=guestFlow||flow;
    const ordinaryStatus=showingInput?'':waitingForAnswer?'有问题等你补充':chatStatus({state:shownFlow.state,phase:shownFlow.state,label:$('presence-label').textContent,caption:shownFlow.caption,active:!!shownFlow.active,activities:(presentation?.liveActivities?.(portalRole)||[]).filter(i=>!isCompactionOperation(i))});
    const currentBrief=workingTurn&&!guest&&activities.length?(activityBrief(activities.at(-1))||activityLabel(activities.at(-1))):'';
    const step=!guest&&flow.active&&currentPlan?.current?.state==='in_progress'?currentPlan.current.text:'';
    const captionError=flow.state==='error',captionDetails=captionError?noticeFailureText(next,flow.caption):redactNoticeText(flow.caption);
    const settledDone=!guest&&!flow.active&&!showingInput&&!waitingForAnswer&&!captionError&&!!(flow.preview||chatProjector.hasCompletedMatrix);
    const statusText=waitingForAnswer?ordinaryStatus:step||currentBrief||ordinaryStatus||(settledDone?'说完了':'');
    const byline=step&&currentBrief&&step!==currentBrief?statusText+' · '+currentBrief:statusText;
    if(workStatus.textContent!==byline)workStatus.textContent=byline;workStatus.hidden=!byline;
    const seconds=(guest?shownFlow.active:activeExecution)&&!showingInput?homeThinkingSeconds(shownFlow.live,Date.now()):0;
    const duration=seconds?(byline.includes('思考')?'':'· 思考 ')+seconds+'s':'';
    if(thinkingTime.textContent!==duration)thinkingTime.textContent=duration;
    thinkingTime.hidden=!duration;
    workStatus.dataset.settledLabel=settledDone&&statusText==='说完了'?'true':'false';
    $('eyra-trigger').removeAttribute('title');$('eyra-trigger').dataset.tip='单击收放对话，双击查看历史';
    captionFull=captionDetails;caption.hidden=true;
    // The original failure is retained in notifications/history, never opened
    // automatically above the avatar or appended to a partial reply.
    const failureKey=captionError?failureNoticeKey(next,captionDetails):'';
    if(failureKey)void reports.notice(captionDetails,true,{quiet:readingChanged,eventKey:failureKey});
    // 等待用户决定：问题优先于正文，直接浮现在 Eyra 旁边。
    question=(next.roles||[]).flatMap(r=>r.human_requests||[]).find(q=>q.state==='waiting_user')||null;
    // 聊天形态（UI设计知识库 形态 §4）：首页且 Eyra 没在干活。结尾正文已经并入聊天列，光圈旁只放思考和行进中的正文。
    const chatForm=!navigation.current&&flow.mode!=='work',columnShown=!navigation.current,scroller=$('conversation'),emergence=$('emergence'),root=$('conversation-content');
    const restoring=columnShown&&root.hidden;
    if(!columnShown&&!root.hidden&&columnForm())rememberReading();
    $('answer-stage').dataset.name=voiceName;
    $('answer-stage').dataset.identity=String(next.session_id===next.root_id&&next.identity?.phase==='active');
    const handoff=typer.progress();
    const thoughtText=question?'':guest?guestFlow.thought:flow.thought;
    // 工作形态（UI设计知识库 形态 §6）：正文条里的正文停留到下一次思考。其他页面也一样。
    const foldedForm=!!navigation.current,thought=(guestFlow||flow).state==='thinking';
    // 开场问候作为 Eyra 的一句话放进聊天列（不再按展示期消散）；结尾正文同理，所以聊天形态里它们不再留在光圈旁。
    const landed=p=>p?.kind==='final';
    // 光圈托着最后一句（UI设计知识库 形态 §15 C1）：聊天形态里最后一条是 Eyra 的回复（或开场问候）时，它留在光圈旁，光圈不动；
    // 你发出下一句时它才落进聊天列、原位留下头像，光圈移到你的消息下面。
    // 工作形态：本轮已经说过的过程正文像普通消息一样留在列里往上走，光圈旁只放正在写的那一段（不重复）；任务结束回到聊天形态时它们退场。
    const currentRole=next.roles?.find(r=>r.role==='matrix');
    const tailIds=flow.active?chatProjector.trailingInputsFor(next.messages||[],pending,currentRole,flow.turnID):EMPTY_SET;
    trailing.hidden=!columnShown||!tailIds.size;
    const inputs=matrix?chatProjector.turnInputsFor(next.messages||[],matrix):[];
    const onlyInput=inputs.length===1&&inputs[0].id===flow.turnID?inputs[0]:null;
    const ownsCommunication=msg=>msg.turn_id?msg.turn_id===flow.turnID:!!onlyInput&&Date.parse(msg.at)>=Date.parse(onlyInput.at);
    const talks=workingTurn?(next.team_talk||[]).filter(ownsCommunication).map(msg=>({...msg,to:roleIdentity(viewProfile(),msg.to).name})):[];
    if(columnShown){
      const identity=JSON.stringify([next.session_id,next.core_epoch,next.history_segment]);
      if(identity!==shownConversation){shownConversation=identity;followChat=true;readerAnchor=null;}
    }
    const hasLink=Boolean(columnShown&&workingTurn&&next.link?.messages?.length);
    let linked=[];
    if(hasLink){
      const members=next.link.members||[];
      const actor=next.roles?.find(r=>r.role===portalRole),lead=members.find(m=>m.id===next.link.lead),current=next.link.actor_id===actor?.id&&next.link.actor_generation===actor?.generation;
      linked=current?next.link.messages.filter(msg=>ownsCommunication(msg)&&lead?.generation>0&&linkMessageGeneration(msg,next.link.lead)===lead.generation).map(msg=>{
       const member=linkMessageAuthor(next.link,msg),recipient=linkMessageAuthor(next.link,{from:msg.to}),base=roleIdentity(viewProfile(),member?.lead?'matrix':member?.role||'conversation');
       return {id:'link:'+next.link.scope+':'+msg.seq,from:'eyra',role:base.role,identity:{...base,name:member?.name||msg.name||base.name,avatar:member?.avatar||base.avatar},
        ...linkMessagePresentation(msg),to:recipient?.name,receipt:msg.text||'',turnID:shownFlow.turnID,at:msg.at,talk:true};
      }):[];
    }
    const chatWindow=chatProjector.projectWindow({
      columnShown,pending,talks,linked,hasLink,tailIds,
      turnID:flow.turnID,shownTurnID:shownFlow.turnID,onlyInputID:onlyInput?.id||'',
      responseRows,homeRunIds,matrix,pairedTurns
    });
    const rounds=chatWindow.roundsTail;

    subTimeline.ingest(next);
    const retryingTurn=!!currentRole?.chat_retry_attempt&&!!shownFlow.turnID&&!guest&&!question;
    const last=chatWindow.last,held=!partner?.rows?.length&&chatForm&&!retryingTurn&&!flow.active&&!flow.submitted&&!question&&!thoughtText&&last?.from==='eyra'&&(!last.role||last.role==='matrix')?last:null;
    const released=heldId&&heldId!==held?.id?heldId:null;heldId=held?.id||null;
    const chatEntries=held?rounds.slice(0,-1):rounds;
    // 折叠态只在 Eyra 工作中带着正文（UI设计知识库 形态 §15 F9）；没在工作时换页，不带正文，免得遮挡别的页面。
    // 成员还没写正文时显示它正在做的事，和首页工作时一样。
    const guestLast=guest?(presentation?.liveActivities?.(guest.role)||[]).at(-1):null;
    const guestView=guest?helperView({active:guestFlow.active,phase:guestFlow.state,thought:guestFlow.thought,body:guestFlow.body?.text,label:guestFlow.caption||(guestLast?activityLabel(guestLast):'')}):null;
    const guestText=guestView?.body||guestView?.label||'';
    const guestBody=guestFlow?.body||(guestText?{id:'guest:'+guest.role,kind:'progress',text:guestText,full:guestText,signature:'guest:'+guest.role+':'+guestText}:null);
    const preview=captionError&&!flow.active?null:foldedForm?(guest?guestBody:flow.active?flow.preview:null):held?{id:held.id,originId:held.originId,kind:'final',text:held.text,full:held.text,signature:'held:'+held.id}:chatForm&&landed(flow.preview)?null:flow.preview;
    const showingReceipt=chatForm&&!guest&&!question&&!retryingTurn&&preview&&preview===flow.preview;
    paintModelBoundary($('answer-stage'),held?held.model_change:showingReceipt?flow.receiptChange:undefined);
    const problem=chatFailureEntry(currentRole,next.session_id,roleIdentity(viewProfile(),'matrix'));
    // Joint replies belong in the same ordered list from their first paint.
    // A separate trailing portrait would put Eyra below Vera until completion.
    const sharedInput=!!(matrix?.id&&flow.turnID&&pairedTurns?.has(flow.turnID));
    const paired=sharedInput&&columnShown&&!guest&&!question&&!problem&&flow.active;
    const stableWork=paired||!showingInput&&!question&&!problem&&(workingTurn||guestFlow?.active);
    const journalValue={key:shownFlow.workKey,phase:shownFlow.state,live:shownFlow.live,thought:thoughtText,text:shownFlow.active&&preview?.kind!=='final'?(preview?.full||preview?.text||''):'',briefs:guest?[]:activities,status:statusText};
    const owner=guest?JSON.stringify([shownFlow.workKey,shownFlow.live?.generation]):streamScope;
    if(journalOwner!==owner){journalOwner=owner;workJournal.update({key:''});}
    if(guest?shownFlow.active:activeExecution){
      workJournal.update({...journalValue,text:shownFlow.live?.new_body?'':shownFlow.live?.text||journalValue.text});
    }
    const journal=workJournal.snapshot();
    const conversationSlot=workingConversation(journal);
    const streamNotes=activeExecution&&visibleHome&&journal.key===flow.workKey&&activities.length
      ?inlineWorkNotes(journal,stableWork?conversationSlot:null):[];
    // Retire the inline tools in the same layout update as the final answer.
    // Removing their height after a fade clamps the outer scroll a second time.
    if(!activeExecution&&homeToolStream.active)homeToolStream.clear();
    const homeDelegates=member&&activeExecution?[{
      id:member.id,
      name:member.name||'协作成员',
      leader_name:roleIdentity(viewProfile(),'matrix').name,
      role_label:'协作成员',
      identity:{role:'conversation',name:member.name||'协作成员',ring:'orbit',effects:{},avatar:''},
      generation:member.generation,
      state:member.result?'completed':(member.state||'running'),
      active:!member.result&&['queued','running','cancelling','waiting_user'].includes(member.state||'running'),
      phase:memberItems.some(i=>i.state==='running'||i.state==='queued')?'tool':(member.result?'completed':'running'),
      handoff:member.task?`${member.name||'助手'}，这项交给你协同处理，我来同步跟进。`:'',
      status:member.result?'已完成交付':'正在执行',
      started_at:memberItems[0]?.started_at||0,
      updated_at:memberItems.at(-1)?.started_at||0,
      tool_count:memberItems.length,
      operations:memberItems,
    }]:[];
    const inlineStreamActive=homeToolStream.update({scope:streamScope,active:visibleHome&&activeExecution,operations:activities,notes:streamNotes,delegates:homeDelegates});
    projection.update({core_epoch:next.core_epoch,scope_id:next.session_id,flow_key:streamScope,active:activeExecution,hidden:!visibleHome||shellActive||inlineStreamActive,operations:mergedOps});
    const workKey=shownFlow.workKey,workEntryId=retryingTurn&&responseRows.get(shownFlow.turnID)||'home-work:'+workKey;
    if(problem&&shownFlow.turnID){problem.id=responseRows.get(shownFlow.turnID)||workEntryId;problem.response=true;responseRows.set(shownFlow.turnID,problem.id);}
    const workValue={...journalValue,key:workKey,journal:conversationSlot};
    if(stableWork&&shownFlow.turnID)responseRows.set(shownFlow.turnID,workEntryId);
    if(paired)homeRunIds.set(flow.turnID,matrix.id+':'+matrix.generation);
    const mapResponseEntries=list=>{
      const claimed=new Set();
      return list.map(e=>{
        if(e.from==='eyra'&&!e.talk&&e.turnID&&responseRows.has(e.turnID)&&!claimed.has(e.turnID)){
          claimed.add(e.turnID);
          const runId=homeRunIds.get(e.turnID);
          return {...e,id:responseRows.get(e.turnID),...(runId?{runId}:{}),identity:e.identity||roleIdentity(viewProfile(),e.role||'matrix'),response:true};
        }
        return e;
      });
    };
    const historyRows=mapResponseEntries(chatEntries);
    const awaitingReceipt=columnShown&&!guest&&!question&&!problem&&!stableWork&&
      pendingHomeReceipt(matrix,historyRows,pairedTurns,homeRunIds,responseRows);
    if(awaitingReceipt)historyRows.push(awaitingReceipt);
    const pairedEntry=paired?{id:workEntryId,runId:matrix.id+':'+matrix.generation,
      from:'eyra',role:'matrix',turnID:flow.turnID,identity:roleIdentity(viewProfile(),'matrix'),
      response:true,text:'',streaming:true,phase:flow.state,
      work:{key:workKey,phase:workValue.phase,status:statusText,journal:workValue.journal}}:null;
    if(pairedEntry){
      const prior=historyRows.findIndex(e=>e.id===workEntryId);
      if(prior<0)historyRows.push(pairedEntry);else historyRows[prior]=pairedEntry;
    }
    const historyEntries=chatWindow.recentTurns(historyRows,partner,mapResponseEntries),currentDisplayId=stableWork?workEntryId:responseRows.get(held?.turnID)||held?.id||workEntryId;
    const working=!!(columnShown&&stableWork&&!retryingTurn);
    const animateLayout=columnShown&&!nativeChat&&!settle&&!restoring&&columnForm();
    const handoffKind=stableWork&&shownFlow.turnID!==motionTurn?'send':'brief';motionTurn=shownFlow.turnID||held?.turnID||motionTurn;
    const structure=JSON.stringify([next.core_epoch,next.session_id,historyEntries.map(e=>e.id),currentDisplayId]);
    const layoutBefore=animateLayout&&chatStructure&&structure!==chatStructure?chatMotion.capture():null;chatStructure=structure;
    chatScroller.dataset.working='false';
    partnerLine.hidden=!(working&&member);
    if(!partnerLine.hidden){
      const latest=member.result||(memberItem&&(activityBrief(memberItem)||activityLabel(memberItem)))||member.task||'已派工';
      const text=member.name+' · '+latest;
      if(partnerLine.textContent!==text)partnerLine.textContent=text;
    }

    for(const turn of responseRows.keys())if(turn!==shownFlow.turnID&&!chatWindow.hasTurn(turn)){responseRows.delete(turn);homeRunIds.delete(turn);}
    if((emergence.dataset.paired==='true')!==paired)emergence.dataset.paired=String(paired);
    emergence.dataset.work=String(!!stableWork&&!paired);
    emergence.dataset.response=String(!!stableWork||!!held&&responseRows.has(held.turnID));
    emergence.dataset.readingId=stableWork?workEntryId:responseRows.get(held?.turnID)||held?.id||workEntryId;
    // Match the retained DOM: history, the current work row, then inputs
    // submitted during that work. Both renderers keep the original row ids.
    const trailingRounds=stableWork?rounds.filter(e=>tailIds.has(e.id)):[];
    overlayEntries=mapResponseEntries(stableWork?rounds.filter(e=>!tailIds.has(e.id)):rounds);
    if(awaitingReceipt)overlayEntries.push(awaitingReceipt);
    if(problem){
      for(const entries of [historyEntries,overlayEntries]){
        const prior=entries.findIndex(e=>e.id===problem.id);
        if(prior<0)entries.push(problem);else entries[prior]=problem;
      }
    }
    const interruptedProgress=captionError&&!guest&&!!preview&&preview.kind!=='final';
    stoppedProgress.hidden=true;$('answer-stage').classList.toggle('interrupted-progress',interruptedProgress);
    const tabs=voices.map(v=>({role:v.role,name:roleIdentity(viewProfile(),v.role).name}));
    paintVoiceTabs($('voice-tabs'),tabs,portalRole,{pinned:voiceRotation.pinned,onPick:role=>pinVoice(role)});
    overlayVoice={role:portalRole,voices:tabs,pinned:voiceRotation.pinned,kind:thoughtText?'thinking':'body',text:guest?thoughtText||guestText:''};
    $('answer-stage').hidden=(navigation.current||!['unconfigured','offline'].includes(flow.state))&&!preview&&!question&&!thought&&!flow.active&&!flow.submitted&&!showingInput&&!(captionError&&!navigation.current);
    // 收起按钮：折叠态里 Eyra 在工作、或右侧有内容、或已经收起时都在（悬停光圈出现），两段之间不闪掉。
    const dismissed=document.body.classList.contains('strip-dismissed');
    $('strip-hide').hidden=!(foldedForm&&(dismissed||flow.active||!!preview||!!thoughtText||!!question));
    if(chatForm&&dismissed)restoreStrip();
    if(!preview)typer.detach();
    if(!thought||question)thoughtView.detach();
    const completedWork=(!stableWork||paired)&&!!workTranscript;
    if(completedWork){
      $('voice').hidden=false;workTranscript.close();workTranscript=null;$('voice').replaceChildren();
      // Smooth work-to-chat completion repaint: reset ceiling lock and settle scroll cleanly.
      if(followChat&&!nativeChat)requestAnimationFrame(()=>{follow();refreshLatest();});
    }
    if(pairedEntry){
      typer.detach();thoughtView.detach();
      const prior=overlayEntries.findIndex(e=>e.id===workEntryId);
      if(prior<0)overlayEntries.push(pairedEntry);else overlayEntries[prior]=pairedEntry;
      overlayEntries.push(...trailingRounds);
    }else if(stableWork){
      typer.detach();thoughtView.detach();
      if(!workTranscript){$('voice').replaceChildren();workTranscript=createWorkTranscript($('voice'));}
      workTranscript.visibility(!nativeChat);
      workTranscript.update(workValue);
      $('voice').dataset.signature='work:'+workKey;
      $('voice').hidden=!workValue.journal.rows.length;
      const workEntry={id:workEntryId,runId:matrix?.id+':'+matrix?.generation,from:'eyra',role:portalRole,turnID:shownFlow.turnID,identity:roleIdentity(viewProfile(),portalRole),response:true,text:'',streaming:true,phase:shownFlow.state,work:{key:workKey,phase:workValue.phase,status:statusText,journal:workTranscript.snapshot(),reading:workTranscript.reading}};
      if(retryingTurn&&!historyEntries.some(e=>e.id===workEntryId))historyEntries.push(workEntry);
      if(!retryingTurn||!overlayEntries.some(e=>e.id===workEntryId))overlayEntries.push(workEntry);
      overlayEntries.push(...trailingRounds);
      $('answer-stage').dataset.kind='work';$('answer-stage').hidden=false;
      $('answer-stage').setAttribute('aria-label',voiceName+' 的工作过程');
    }
    else if(question){
      const voice=$('voice'),signature='ask:'+question.id+':'+question.version;
      if(voice.dataset.signature!==signature){typer.detach();voice.dataset.signature=signature;renderMarkdown(voice,[question.question,question.recommendation].filter(Boolean).join('\n\n'));}
      $('answer-stage').dataset.kind='question';$('answer-stage').setAttribute('aria-label',voiceName+' 在等你的决定');
    }
    else if(thought){
      // 思维的涌现（thought-view.mjs）：标题 + 最新一两行，新字浮现，旧行平滑上推。
      const voice=$('voice');
      if(voice.dataset.signature!=='thinking'||!thoughtView.attached){typer.detach();voice.dataset.signature='thinking';thoughtView.attach(voice);}
      thoughtView.update(thoughtText);
      $('answer-stage').dataset.kind='thinking';$('answer-stage').setAttribute('aria-label',voiceName+' 的思考');
    }
    else if(preview){
      const voice=$('voice'),shown=preview.full||preview.text,shownFlow=guestFlow||flow,streaming=shownFlow.active&&shownFlow.state==='body'&&preview.kind!=='final';
      // 返回页面时已完成的回复原样显示，不能重新打字并再次改变光圈的落点。
      // 轮到另一个角色时直接显示，不从头打字。
      const still=completedWork||captionError||rotated||settle&&!streaming;
      if(still)typer.detach();
      voice.dataset.signature=preview.signature;typer.show(voice,shown,{done:!streaming,from:still?shown.length:null});
      voice.dataset.bodyId=preview.originId||preview.id;$('answer-stage').dataset.kind=preview.kind;$('answer-stage').setAttribute('aria-label',preview.kind==='final'?'结尾正文':'行进中正文');
      $('live-details').hidden=true;$('live-details').textContent='在历史中阅读';
    }
    else{
      const voice=$('voice');
      if(voice.textContent)voice.textContent='';
      voice.dataset.signature='state:'+flow.state;
      $('answer-stage').dataset.kind='status';$('answer-stage').setAttribute('aria-label',voiceName+' 的状态');
    }
    // 正文区域绝不写入工具信息；没有思考或正文时留空。
    overlayEntries=chatWindow.recentTurns(overlayEntries,partner,mapResponseEntries);
    compactTools=shownFlow.active?mergedOps:[];
    compactRows=shownFlow.active?compactWorkRows(overlayEntries,shownFlow.turnID):[];
    compactLive=shownFlow.active?compactLiveRows(overlayEntries,shownFlow.turnID):[];
    if(!navigation.current)chatLayer.update({identity:roleIdentity(viewProfile(),'matrix'),state:stateName,
      active:!!shownFlow.active,label:ordinaryStatus,workScope:shownFlow.workKey,rows:compactRows,liveRows:compactLive,compactTools});
    const emergenceHidden=paired||!!problem&&columnShown&&!guest&&!question||!!partner?.rows?.length&&!stableWork&&!question&&!guest&&columnShown&&!flow.active;
    const user=flow.user;root.hidden=!columnShown;let added=[];
    if(columnShown){
      added=chat.paint(historyEntries,{tailRoot:trailing,tailIds,motion:false,hasLiveTail:!emergenceHidden});
      // 回复落进聊天列：从光圈旁已经打出的位置接着打完（没见过的回复从头快速打出），250ms 内结束。
      // 光圈托着的那一句早已完整显示，落下时原样留下，不再重打。
      const reply=added.findLast(e=>e.from==='eyra'),target=reply&&reply.id!==released&&root.querySelector('.chat-entry[data-id="'+CSS.escape(reply.id)+'"] .chat-text');
      // The receipt owns its body and retry action. Typing it as prose would remove the live controls.
      if(target&&!reply.brief&&!reply.problem&&!reply.streaming&&!settle&&!restoring&&!reduced())landing.show(target,reply.text,{done:true,from:handoff.full&&reply.text.startsWith(handoff.text)?handoff.text.length:reply.text.length});
    }
    $('live-current').hidden=true;$('live-actions').hidden=true;$('live-body-history').hidden=true;$('thought-stream').hidden=true;$('work').hidden=true;$('startup').hidden=true;emergence.hidden=emergenceHidden;
    const stopHidden=!flow.active||disconnected;if($('stop').hidden!==stopHidden)$('stop').hidden=stopHidden;
    $('composer').classList.toggle('first-input',!user&&!flow.preview);
    if(settle||inputChanged())resizeInput();
    if(layoutBefore)chatMotion.commit(layoutBefore,{kind:handoffKind});
    if(columnShown&&!nativeChat){
      if(followChat){
        chatMotion.follow({snap:settle||restoring||readingChanged,reserve:!!layoutBefore&&handoffKind==='send'});
      }else if(!homeToolStream.ceilingLocked)restoreChatReading(scroller,readerAnchor);
    }
    refreshLatest();
    dailyConversation?.paint(next,historyEntries,responseRows,columnShown&&!nativeChat&&!disconnected);
  }
  function pinVoice(role){voiceRotation.pin(role);if(lastSnapshot)paint(lastSnapshot,lastPresentation,lastDisconnected);}
  return {paint,resizeInput,toggleChat:()=>chatLayer.toggle(),toggleFromTab:()=>chatLayer.toggleFromTab(),expandChat:options=>chatLayer.set(true,options),get chatExpanded(){return chatLayer.expanded;},get chatPosition(){return chatLayer.position;},moveChat(position,options){chatLayer.move(position,options);},get compactRows(){return compactRows;},get compactLive(){return compactLive;},get compactTools(){return compactTools;},get nativeBackground(){return false;},get chatEntries(){return overlayEntries;},get portalReading(){return portalReading();},nativeChatVisibility,acceptPortalReading,get currentPlan(){return lastPresentation?.plan()||null;},get reportHandles(){return reports.handles();},openDocument:(...a)=>reports.open(...a),notice:(...a)=>reports.notice(...a),
    close(){if(closed)return;closed=true;wallpaperMotion.close();uiListeners.abort();chatProjector.reset();document.removeEventListener('workspace-eyra-layer',chooseEyra);homeToolStream.close();latest.remove();projection.close();shellWorkspace.close();shellStage.remove();documents.remove();cancelAnimationFrame(resizeFrame);cancelAnimationFrame(layerFrame);cancelAnimationFrame(followFrame);inputAttributes.disconnect();inputResize.disconnect();for(const event of ['input','focus','blur'])$('message').removeEventListener(event,scheduleInput);window.removeEventListener('resize',scheduleInput);for(const event of ['workspace-view-change','workspace-inset-change','workspace-theme-change'])document.removeEventListener(event,scheduleInput);document.fonts?.removeEventListener('loadingdone',scheduleInput);reports.dispose();chatMaterial.close();chatLayer.close();workTranscript?.close();document.removeEventListener('workspace-view-change',layerVisibility);followLayout.disconnect();thinkingTime.remove();partnerLine.remove();trailing.remove();chatMotion.close();chat.close();avatars.close();typer.detach();landing.detach();thoughtView.detach();window.removeEventListener('os-scale',scaleProfile);document.removeEventListener('workspace-view-before-change',rememberReading);document.removeEventListener('workspace-form-before-change',rememberReading);},
    get pendingQuestion(){return question;},
    get lastBody(){return lastSnapshot?.messages?.findLast(m=>m.text&&(m.from==='user'||m.from==='matrix'&&m.to==='user'&&m.state==='completed'));},get profile(){return {...profile};},
    get viewProfile(){return viewProfile();},
    get subconsciousState(){return subTimeline.active;},
    get overlayState(){const v=overlayVoice,other=!!v&&v.role!=='matrix',kind=other?v.kind:flow?.state==='thinking'?'thinking':'body';const active=!!flow?.active||other;const body=active?(other?v.text:flow?.state==='thinking'?flow.thought:flow?.state==='body'?flow?.preview?.full||flow?.preview?.text||'':''):'';return {active,kind,body,name:roleIdentity(viewProfile(),v?.role||'matrix').name,label:[$('eyra-work-status').textContent,thinkingTime.textContent].filter(Boolean).join(' '),caption:captionFull,voices:v?.voices||[],voice:v?.role||'matrix',pinned:v?.pinned||''};},
    pinVoice,
    updateProfile(p){if(p){profile=p;applyProfile();}},
    get conversationMode(){return flow?.mode||'chat';},get compact(){return flow?.compact||false;},get worked(){return flow?.worked||false;},
    get needsAnimation(){return !!flow?.active||typer.active||landing.active||!booted;},
    async initialize(p){profile=p||profile;applyProfile();if(profile.warning)reports.notice(profile.warning,true);booted=true;document.body.classList.add('awakened');},
    beginSend(text,id,attachments=[],at=new Date().toISOString()){
      readingIntent.reset();followChat=followStrip=true;readerAnchor=null;
      if(!flow?.active){homeExecution.submitted(id);homeToolStream.clear();}
      // Reject delayed reading acknowledgements from the preceding native turn.
      readingRevision++;readingSequence=0;
      const first={session:lastSnapshot?.session_id,id};
      firstFrame=first;
      // Allow a painted user row before exposing the new turn's live status.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(closed||firstFrame!==first)return;
        firstFrame=null;
        if(lastSnapshot?.session_id===first.session)paint(lastSnapshot,lastPresentation,lastDisconnected);
      }));
      pending.push({id,from:'user',text,attachments,at,state:'queued',delivery:'pending'});if(lastSnapshot)paint(lastSnapshot,lastPresentation,lastDisconnected);return id;
    },
    acceptSend(entry){if(entry.session_id===lastSnapshot?.session_id)acceptedSends.set(entry.request_id,{...entry,delivery:'accepted'});},
    sendFailed(id){homeExecution.rejected(id);pending=pending.filter(m=>m.id!==id);}
  };
}
