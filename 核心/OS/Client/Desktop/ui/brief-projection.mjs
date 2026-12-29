import {activityData, activityFacts, activityOutcome} from './activity.mjs';
import {OperationTranscript} from './operation-terminal.mjs';
import {createTerminalView} from './desktop/terminal-view.mjs';
import {createToolProjection, projectionKind, projectionLabel, projectionState} from '../../../Tool/presentation/projection.mjs';
import {setupSearchView} from '../../../Tool/base/official/web_search/presentation/desktop.mjs';
import {DOCK_TABS} from './dock-agents.mjs';
import {motionAllowed} from './motion.mjs';
import {groupActivityState,activityStates,activeOperation} from '../../../Tool/presentation/state.mjs';
import {createReceiptPreview} from './receipt-preview.mjs';
import {middleEllipsis} from './tool-digest.mjs';
import {createPatchView} from '../../../Tool/base/official/apply_patch/presentation/desktop.mjs';
import {createReceiptReader} from '../../../Tool/presentation/receipt-reader.mjs';

// A partner has an independent receipt, but its program owns the visible tab.
// Only known programs can supply a navigation target, including archived names.
const handoffViews=new Map([
 ['executor',['workspace','Aria','Code']],['coding',['workspace','Code','Code']],
 ['workspace',['workspace','Mira','Code']],['center',['center','中枢','中枢']],
 ['center_lab',['center','Vex','中枢']],['settings',['settings','设置','设置']],
 ['contacts',['contacts','联系人','联系人']],['link',['link','Link','Link']],
 ['browser',['browser','浏览器','浏览器']],['iris',['iris','Iris','Workspace']],
 ['workstation',[null,'Vera']],['operations',[null,'运营']]
]);

function handoffStatus(op,data){
 if(op.action==='program_result')return projectionState(data.state||'unknown');
 if(data.queued===true)return '排队中';
 if(data.accepted===true)return op.action==='program_cancel'?'已请求停止':'已送达';
 if(data.committed===true)return '已保存，待确认送达';
 if(data.accepted===false)return '未被接收';
 return '等待回执';
}

function readingResult(op,kind){
 const raw=activityData(op),data=raw.result&&typeof raw.result==='object'?raw.result:raw;
 const envelope=typeof op.preview==='string'?parseInput(op.preview):op.preview;
 const state=op.state,code=data.exit_code;
 if(['interrupted_unknown','persistence_failed','timed_out','interrupted','cancelled','blocked'].includes(state))return {text:projectionState(state),attention:true};
 if(kind==='terminal'&&Number.isInteger(code)&&code!==0)return {text:'命令未通过',attention:true};
 if(state==='failed'||envelope?.ok===false||raw.ok===false||data.ok===false||['failed','spawn_failed','rejected'].includes(data.state))return {text:'未成功',attention:true};
 if(activeOperation(state)||state==='pending')return {text:projectionState(state)};
 if(kind==='handoff'){
  const text=handoffStatus(op,data);
  return {text,attention:['未被接收','结果待确认','未成功','已保存，待确认送达'].includes(text)};
 }
 if(kind==='terminal'){
  if(['starting','running'].includes(data.state))return {text:'命令仍在运行'};
  if(code===0)return {text:''};
 }
 if(kind==='search'){
  const rounds=Array.isArray(data.searches)?data.searches:[data];
  if(rounds.length&&rounds.every(r=>Array.isArray(r?.results)))return {text:rounds.reduce((n,r)=>n+r.results.length,0)+' 条结果'};
 }
 if(kind==='patch'||kind==='project'){
  const files=(kind==='patch'?op.patch||data:data).files;
  if(Array.isArray(files)){
   const first=files[0],path=typeof first==='string'?first:first?.new_path||first?.path||first?.name;
   const omitted=kind==='patch'?(op.patch||data).omitted_files||0:0;
   if(files.length===1&&!omitted&&path)return {text:path};
   return {text:(files.length+omitted)+' 个文件'};
  }
  if(typeof data.path==='string')return {text:data.path};
 }
 if(kind==='browser'){
  if(typeof data.title==='string'&&data.title.trim())return {text:data.title};
  try{return {text:new URL(data.url).host};}catch{}
 }
 return {text:''};
}

function parseInput(raw){try{return JSON.parse(raw)||{};}catch{return {};}}
const opSession=op=>op?.session_id||op?.session||'';
const opKey=op=>JSON.stringify([opSession(op),op?.member,op?.agent,op?.generation,op?.call_id||op?.id]);

export function createWorkDisclosure(host,entry,readers){
 if(!entry.operations)return createBriefDisclosure(host,readers);
 const doc=host.ownerDocument,win=doc.defaultView||globalThis,group=doc.createElement('details'),summary=doc.createElement('summary'),list=doc.createElement('div'),calls=new Map();
 group.className='brief-disclosure brief-batch';list.className='brief-batch-items';group.append(summary,list);host.replaceChildren(group);
 let manual=false,visible=true;
 const sync=()=>{for(const call of calls.values())call.view.visible(visible&&group.open);};
 group.addEventListener('toggle',sync);
 summary.onclick=()=>{manual=!group.open;if(manual)group.dispatchEvent(new (win.CustomEvent||CustomEvent)('aieyra:brief-reading',{bubbles:true}));};
 return {
  update({operations}){
   const caption='并行调用 · '+operations.length+' 项';
   if(summary.textContent!==caption)summary.textContent=caption;
   const ids=new Set();
   for(const [index,row] of operations.entries()){
    const op=row.operation,id=opKey(op);ids.add(id);
    let call=calls.get(id);
    if(!call){const node=doc.createElement('div');call={node,view:createBriefDisclosure(node,readers)};calls.set(id,call);call.view.visible(visible&&group.open);}
    if(list.children[index]!==call.node)list.insertBefore(call.node,list.children[index]||null);
    const signature=JSON.stringify(row);
    if(call.signature!==signature){call.signature=signature;call.view.update(row);}
   }
   for(const [id,call] of calls)if(!ids.has(id)){call.view.close();call.node.remove();calls.delete(id);}
  },
  expand(open){if(open||!manual)group.open=open;},
  visible(value){visible=value;sync();},
  close(){group.removeEventListener('toggle',sync);summary.onclick=null;for(const {view} of calls.values())view.close();calls.clear();group.remove();}
 };
}

export function createBriefDisclosure(text, readers = {}) {
 const doc = text.ownerDocument, win = doc.defaultView || globalThis;
 const make = (tag, cls, value) => {
  const node = doc.createElement(tag);
  node.className = cls || '';
  if (value != null) node.textContent = value;
  return node;
 };
 const details = make('details', 'brief-disclosure');
 const summary = make('summary'), title = make('span'), panel = make('section', 'brief-panel');
 const mark=make('span','brief-dot');mark.setAttribute('aria-hidden','true');
 const label = make('header', 'brief-label'), body = make('div', 'brief-content');
 const outcome=make('span','brief-outcome'),toolName=make('strong','brief-tool'),status=make('span','brief-state');
 label.append(toolName,status);
 summary.append(mark,title,outcome); panel.append(label, body); details.append(summary, panel);
 let manuallyOpened=false;
 const onSummaryClick=()=>{
  manuallyOpened=!details.open;
  if(manuallyOpened)details.dispatchEvent(new (win.CustomEvent||CustomEvent)('aieyra:brief-reading',{bubbles:true}));
 };
 summary.addEventListener('click',onSummaryClick);
 text.replaceChildren(details);
 let entryText, item, itemKey = '', kind, view, search, transcript, timer = 0, closed = false, visible = true, reader = null;
 const clearTimer=()=>{if(timer){win.clearTimeout(timer);timer=0;}};
 const canRead=()=>!closed&&details.open&&visible&&!doc.hidden;
 const preview=createReceiptPreview({readReceipt:readers.readReceipt,visible:canRead,onChange:paint,requireVersion:false,win});
 const pane = {node: panel, body};
 const fillPatch=createPatchView({make,activityData,activityOutcome,groupState:groupActivityState,STATES:activityStates,middleEllipsis});
 const args = op => {const session=opSession(op);return {role:op.member,agent:op.agent, call_id:op.call_id || op.id, generation:op.generation, ...(session?{session_id:session}:{})};};
 function mountReader(){
  if(reader){reader.dispose();reader.element.remove();reader=null;}
  if(!readers.rawReceipts||!readers.readReceipt)return;
  reader=createReceiptReader(doc,{
   summary:make('summary','','查看原始回执'),readPage:offsets=>readers.readReceipt({...args(item),...offsets}),
   isCurrent:()=>!closed&&!!item&&details.open&&details.isConnected
  });
  reader.element.classList.add('raw-receipt');panel.append(reader.element);
 }
 mountReader();
 function release() {
  preview.reset();
  clearTimer();
  view?.close(); search?.close(pane); view = search = transcript = null;
  pane.groups?.clear(); pane.searchScope = null; pane.searchList = null; pane.searchObserver = null;
  pane.signature='';delete body.dataset.handoff;
  body.replaceChildren();
 }
 function handoff(current){
  const data=activityData(current),args=typeof current.input_preview==='string'?parseInput(current.input_preview):current.input_preview||{};
  const program=String(args.program||data.program||data.result?.program||'').toLowerCase();
  const [page,name,label]=handoffViews.get(program)||[null,'程序 Agent'];
  const opener=page&&doc.getElementById(DOCK_TABS[page]);
  const state=readingResult(current,kind).text;
  const brief=String(args.brief||current.brief||entryText);
  if(title.textContent!==brief)title.textContent=brief;
  const key=JSON.stringify([name,state,program,!!opener]);
  if(body.dataset.handoff===key)return;
  body.dataset.handoff=key;
  const face=make('span','handoff-face',Array.from(name)[0]);
  const by=make('div','handoff-owner');by.append(make('strong','handoff-name',name),make('span','handoff-state',state));
  body.replaceChildren(face,by);
  if(opener){const button=make('button','handoff-open','打开'+(page==='workspace'||page==='link'||page==='iris'?' ':'')+label);button.type='button';
   const arrow=make('span','handoff-arrow','↗');arrow.setAttribute('aria-hidden','true');button.append(arrow);button.onclick=()=>opener.click();body.append(button);}
 }

 function paint() {
  clearTimer();
  if(!item||closed)return;
  const current=preview.resolve(item,kind),result=readingResult(current,kind);
  if(outcome.textContent!==result.text)outcome.textContent=result.text;
  outcome.hidden=!result.attention||!result.text||entryText.includes(result.text);
  details.dataset.attention=String(!!result.attention);
  if (!details.open || !visible || doc.hidden) { release(); return; }
  const state=(result.attention||kind==='terminal'&&result.text)?result.text:projectionState(current.state);
  if(kind==='handoff'){handoff(current);return;}
  const name=projectionLabel(current);
  if(toolName.textContent!==name)toolName.textContent=name;
  if(status.textContent!==state)status.textContent=state;
  status.hidden=!result.attention&&current.state==='completed';
  if (kind === 'terminal') {
   const scopeId = (opSession(item) ? opSession(item) + ':' : '') + details.dataset.call;
   if (!view) {
    transcript = new OperationTranscript();
    view = createTerminalView({doc, transcript, textOnly:true, who:{name:item.name || item.member || '终端'},
     getScope:() => ({task_id:(opSession(item) ? opSession(item) + ':' : '') + details.dataset.call, agent_id:item.agent || item.member || 'terminal', generation:item.generation || 1})});
    body.append(view.element);
   }
   view.update({scope_id:scopeId,operations:[current]});
   const owner = view;
   const journal=transcript;
   if (!readers.readReceipt) return;
   void transcript.refreshReceipts(readers.readReceipt,{readTerminal:readers.readTerminal,
    isCurrent:() => canRead()&&view===owner, onChange:() => owner.refresh()}).finally(()=>{
     if(view!==owner||!canRead())return;
     const row=journal.rows()[0];
     if(row && !row.readError && (row.needsRead || row.page || row.active))timer=win.setTimeout(paint,400);
    });
  } else if(kind==='patch'){
   fillPatch(pane,[current]);
  } else if(kind==='project'){
   const raw=activityData(current),data=raw.result||raw,files=Array.isArray(data.files)?data.files:null;
   const simpleFiles=files?.every(file=>typeof file==='string'||file&&Object.keys(file).every(key=>['name','path'].includes(key)));
   if(simpleFiles||typeof data.content==='string'){
    const signature=JSON.stringify([data.path,files,data.content]);
    if(pane.signature===signature)return;
    pane.signature=signature;view?.close();view=null;
    const nodes=[];
    if(data.path)nodes.push(make('strong','project-receipt-path',data.path));
    if(files){const list=make('ul','project-receipt-files');for(const file of files){const name=typeof file==='string'?file:file?.path||file?.name;if(name)list.append(make('li','',name));}nodes.push(list);}
    if(typeof data.content==='string')nodes.push(make('pre','project-receipt-source',data.content));
    body.replaceChildren(...nodes);return;
   }
   pane.signature='';
   if(!view){view=createToolProjection(doc,{kind,facts:activityFacts});body.replaceChildren(view.element);}
   view.update(current);
  } else if (kind === 'search') {
   search ||= setupSearchView({doc,make,reduced:()=>!motionAllowed(doc),motionAllowed,activityOutcome});
   const data = activityData(current);
   const projection = Array.isArray(data.results) && !data.searches ? {...current, preview:{searches:[data]}} : current;
   search.fill(pane,[projection],details.dataset.call);
  } else {
   if (!view) {
    view = createToolProjection(doc,{kind, facts:activityFacts,
     loadProgram: readers.readProgram && (op => readers.readProgram(args(op))),
     loadImage: readers.readImage && ((id, op) => readers.readImage({...args(op),image_id:id})),
     loadArtifact: readers.readArtifact && ((path, op) => readers.readArtifact({...args(op),path}))});
    body.append(view.element);
   }
   view.update(current);
  }
  
 }
 function load() {
  reader?.setVisible(canRead());
  paint();
 }
 function toggle(){
  if(details.open||!visible||doc.hidden){load();return;}
  clearTimer();
  reader?.setVisible(false);preview.reset();
  // Keep the painted receipt until the closing transition finishes.
  const effects=typeof details.getAnimations==='function'?details.getAnimations({subtree:true}).filter(a=>a.transitionProperty==='block-size'):[];
  if(effects.length)Promise.allSettled(effects.map(a=>a.finished)).then(()=>{if(!closed&&!details.open)release();});
  else release();
 }
 details.addEventListener('toggle',toggle);
 doc.addEventListener('visibilitychange',load);
 return {
  update(entry) {
   const op = entry.operation, nextKind = ['core_link','agents'].includes(op.tool)&&['program_send','program_result','program_cancel'].includes(op.action)?'handoff':projectionKind(op);
   const nextKey = opKey(op);
   if (kind !== nextKind || (itemKey && itemKey !== nextKey)) {
    release();
    if (itemKey && itemKey !== nextKey && reader) mountReader();
   }
   item = {...op,call_id:op.call_id || op.id}; itemKey = nextKey; kind = nextKind;
   const input=typeof op.input_preview==='string'?parseInput(op.input_preview):op.input_preview;
   entryText=String((kind==='handoff'&&input?.brief)||entry.text||op.brief||projectionLabel(op));
   if(title.textContent!==entryText)title.textContent=entryText;
   if(details.dataset.kind!==kind){details.dataset.kind=kind;panel.dataset.kind=kind;}
   if(details.dataset.call!==item.call_id)details.dataset.call=item.call_id;
   load();
  },
  expand(open) { if(open||!manuallyOpened)details.open=open; },
  visible(value) { if (value !== visible) { visible = value; load(); } },
  close() {closed=true;reader?.dispose();release();details.removeEventListener('toggle',toggle);summary.removeEventListener('click',onSummaryClick);doc.removeEventListener('visibilitychange',load);details.remove();}
 };
}
