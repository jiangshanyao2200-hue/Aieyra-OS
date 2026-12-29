// The same small tool rows belong to a single speaking turn in Home and program chat.
import {activityData} from './activity.mjs';
import {animateUI} from './motion.mjs';
import {activeOperation} from '../../../Tool/presentation/state.mjs';
import {planModel,renderPlanPage} from './plan-view.mjs';

const turns=new WeakMap();
export function workingConversation(journal){
 if(turns.has(journal))return turns.get(journal);
 // 正文区域实行「单槽现在进行时」：多轮工具工作期间绝不竖向叠堆历史中间播报，
 // 只保留最新一段正文（或尚未输出正文时的最新思考），无正文时干净留空，
 // 完整历史保留在聊天记录抽屉；工具执行过程由纯白工具流与状态栏呈现。
 const latest=journal.rows.findLast(r=>r.kind==='body'&&String(r.text||'').trim());
 const rows=[];
 if(latest){
  rows.push({id:latest.id,kind:latest.kind,text:latest.text,state:latest.state});
 }else{
  const thought=journal.rows.findLast(r=>r.kind==='thinking'&&String(r.text||'').trim());
  if(thought)rows.push({id:thought.id,kind:thought.kind,text:thought.text,state:thought.state,startedAt:thought.startedAt,...(thought.endedAt?{endedAt:thought.endedAt}:{})});
 }
 const result={key:journal.key,revision:journal.revision,rows};
 turns.set(journal,result);return result;
}


// The latest body is already rendered by the current-work transcript. Keep
// earlier progress lines in their original place between tool calls.
export function inlineWorkNotes(journal, displayed){
 const body=displayed&&displayed.key===journal.key?displayed.rows.find(r=>r.kind==='body'):null;
 const notes=[];
 for(const row of journal.rows){
  if(row.kind!=='body'||body&&body.id===row.id)continue;
  const text=row.text.trim().split(/\r?\n/)[0].slice(0,120);
  if(text)notes.push({id:row.id,kind:'prose',text,ts:row.startedAt||0});
 }
 return notes;
}

export function paintWorkLines(host,groups){
 const signature=JSON.stringify(groups);
 if(host._workSignature===signature)return;
 host._workSignature=signature;host.hidden=!groups.length;
 const doc=host.ownerDocument,old=new Map([...host.children].map(n=>[n.dataset.round,n]));
 for(const [index,group] of groups.entries()){
  let row=old.get(group.key);
  if(!row){
   row=doc.createElement('div');row.className='turn-tool-round';row.dataset.round=group.key;host.append(row);
   animateUI(row,[{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{kind:'fast',key:'tool-row'});
  }
  old.delete(group.key);
  if(host.children[index]!==row)host.insertBefore(row,host.children[index]||null);
  const parallel=group.calls.length>1;
  row.toggleAttribute('data-parallel',parallel);
  for(const [i,call] of group.calls.entries()){
   let label=row.children[i];
   if(!label){label=doc.createElement('span');label.className='turn-tool-call';row.append(label);}
   if(label.textContent!==call.text)label.textContent=call.text;
   const active=String(activeOperation(call.state));
   if(label.dataset.active!==active)label.dataset.active=active;
  }
  while(row.children.length>group.calls.length)row.lastChild.remove();
  row.removeAttribute('title');
  const active=String(group.calls.some(c=>activeOperation(c.state)));
  if(row.dataset.active!==active)row.dataset.active=active;
 }
 for(const row of old.values())row.remove();
}

export function setupWorkDocuments(host,openReport,{showPlan=true}={}){
 const doc=host.ownerDocument,details=doc.createElement('details'),title=doc.createElement('summary'),page=doc.createElement('div'),list=doc.createElement('div');
 host.classList.add('work-documents');host.hidden=true;details.append(title,page);host.append(details,list);
 let previousScope='',planKey='',reportKey='',model=null;
 const reportButtons=new Map();
 return (item,handles,scope,visible)=>{
  if(previousScope!==scope){previousScope=scope;details.open=false;planKey='';reportKey='';reportButtons.clear();list.replaceChildren();}
  const nextPlan=JSON.stringify(item||null);
  if(planKey!==nextPlan){
   planKey=nextPlan;model=item?planModel(item):null;details.hidden=!showPlan||!model?.steps.length;
   if(!details.hidden){title.textContent='计划 · '+model.done+' / '+model.total+'　'+model.summary;renderPlanPage(page,model);}
  }
  const nextReports=JSON.stringify(handles.map(h=>[h.key,h.id,h.title]));
  if(reportKey!==nextReports){
   reportKey=nextReports;
   const keep=new Set();
   for(const [index,h] of handles.entries()){
    keep.add(h.key);
    let button=reportButtons.get(h.key);
    if(!button){
     button=doc.createElement('button');button.type='button';button.className='quiet';
     reportButtons.set(h.key,button);
    }
    const label='报告 · '+h.title;
    if(button.textContent!==label)button.textContent=label;
    button.dataset.reportId=h.id;button.dataset.reportKey=h.key;
    button._handle=h;button.onclick=()=>openReport(button._handle);
    if(list.children[index]!==button)list.insertBefore(button,list.children[index]||null);
   }
   for(const [key,button] of reportButtons){
    if(!keep.has(key)){button.remove();reportButtons.delete(key);}
   }
  }else{
   for(const h of handles){const button=reportButtons.get(h.key);if(button)button._handle=h;}
  }
  host.hidden=!visible||details.hidden&&!handles.length;
  return model;
 };
}

// Only direct, named descendants reported by the current turn may supply another activity stream.
export function delegatedMember(items,parent){
 let latest=null;
 for(const item of items){
  if(!['agents','core_link','team','manage_agents','delegate_task'].includes(item.tool))continue;
  const data=activityData(item),record=data.id?data:data.record||data.agent||data.result?.record||data.result?.agent||data.result||{};
  if(!record.id||record.parent!==parent||!record.generation)continue;
  latest={id:record.id,generation:record.generation,name:record.spec?.title||record.title||record.name||'助手',
   task:record.spec?.task||record.task||'',result:record.result||'',state:record.state};
 }
 return latest;
}
