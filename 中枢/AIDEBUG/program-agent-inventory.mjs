// AI-CHAIN: hub.agent-bridge -> core.rpc | 对照程序目录、隔离 Core 注册与同一会话的收发回执
import fs from 'node:fs';
import edition from '../../核心/OS/Client/Desktop/host/edition.cjs';
import team from '../../核心/OS/Program/official/link/product/desktop/os-team.cjs';
import {osRoot,project} from './project-sources.mjs';

const stages=['open','read','response','confirmed'];
// Core/modules/manifest.go. Only Core's current programs list may add an installed identity.
const packageId=/^[a-z][a-z0-9_-]{0,47}(?:\.[a-z][a-z0-9_-]{0,63})+$/;
const bool=value=>typeof value==='boolean'?value:null;
const present=value=>typeof value==='string'&&value.trim().length>0;
const toolsOf=list=>Array.isArray(list)?[...new Set(list.filter(id=>typeof id==='string'&&/^[a-z][a-z0-9_.-]{0,63}$/.test(id)))]:null;

// Mirror Agent/program/catalog.go's edition filter. The tools here are factory
// declarations. The contact's grants and the tools offered on a turn can differ.
export function programAgentCatalog(){
 const {moduleSet,capabilitySet,id}=edition.resolveEdition('research',project('中枢/Core/editions'));
 const definitions=JSON.parse(fs.readFileSync(project(osRoot+'/Agent/program/catalog.json'),'utf8'));
 return definitions.filter(row=>capabilitySet.has('program-agent.'+row.id)||
  (moduleSet.size?!row.module||moduleSet.has(row.module):!row.edition||row.edition===id))
  .map(({id,name,module,tools=[],pages=[]})=>({id,name,module,tools,pages,source:'catalog'}));
}

// One row represents one complete attempt. Never join partial or conflicting
// attempts by role. Session and reply markers belong to the caller, not the report.
function receipt(id,observations){
 const rows=observations.filter(row=>row?.id===id);
 const attempt=rows.length===1?rows[0]:null;
 const proof=Object.fromEntries(stages.map(key=>[key,bool(attempt?.[key])]));
 if(attempt&&('sessionId' in attempt||'confirmedSessionId' in attempt)){
  if(!present(attempt.sessionId)||attempt.sessionId!==attempt.confirmedSessionId||
    observations.some(other=>other?.id!==id&&other?.sessionId===attempt.sessionId))proof.confirmed=false;
 }
 const missing=stages.filter(key=>proof[key]!==true);
 if(rows.length>1)missing.push('duplicate');
 return {...proof,missing,covered:!missing.length};
}

// registered is the unmodified array from workspace.conversation/programs, or
// its program IDs. The caller verifies this run's markers before supplying booleans.
export function programAgentCoverage({catalog=programAgentCatalog(),registered,observations=[]}={}){
 const definitions=new Map(catalog.map(row=>[row.id,row]));
 if(!definitions.size||definitions.size!==catalog.length)throw Error('程序 Agent 目录为空或身份重复');
 const contacts=new Map();
 for(const item of registered??[]){
  const row=typeof item==='string'?{program:item}:item;
  const id=row?.program;
  if(!present(id)||row.archived_contact||row.enabled===false)continue;
  if(!definitions.has(id)&&packageId.test(id)){
   definitions.set(id,{id,name:id,module:id,tools:[],pages:[],source:'installed'});
  }
  // Ambiguous identity cannot attest a particular program.
  contacts.set(id,contacts.has(id)?null:row);
 }
 const agents=Array.from(definitions.values(),({id,name,module,source='catalog',tools=[],pages=[]})=>{
  const contact=contacts.get(id);
  const registeredHere=registered==null?null:!!contact;
  const proof=receipt(id,observations);
  if(!registeredHere)proof.missing.unshift('registered');
  if(contact===null)proof.missing.push('duplicate-registration');
  return {id,name,module,source,tools,pages,registered:registeredHere,
   grants:toolsOf(contact?.tool_grants??contact?.tools),...proof,covered:!proof.missing.length};
 });
 const summary={total:agents.length};
 for(const key of ['registered',...stages,'covered'])summary[key]=agents.filter(row=>row[key]===true).length;
 if(registered==null)summary.registered=null;
 return {schema:'aieyra.program-agent-coverage/1',agents,summary,
  gaps:agents.filter(row=>!row.covered).map(({id,missing})=>({id,missing}))};
}

// Public Link desks aggregate paired and project sessions. They cannot establish
// the binding of an unscoped program session, nor that a new turn was delivered.
function deskState(row){
 const states=['idle','running','queued','waiting_user','cancelling','completed','failed','error',
  'cancelled','interrupted','interrupted_unknown','sync','disabled','unconfigured'];
 return states.includes(row?.state)?row.state:null;
}

export async function programAgentInventory({core,desktop,observations=[]}={}){
 const issues=[];
 const isolated=core!=null||desktop!=null;
 let registered,board;
 if(isolated){
  if(core?.isLive!==false||!Number.isSafeInteger(core.pid)||core.pid<1||
    (await desktop?.describe())?.isolated_sandbox!==true||(await desktop.identity())?.corePid!==core.pid){
   throw Error('程序清单只读同一隔离实例的 Core 和桌面');
  }
  try{
   const rows=await core.call('workspace.conversation',{action:'programs'});
   if(Array.isArray(rows))registered=rows;
  }catch{}
  if(!registered)issues.push('programs');
  try{board=await core.call('workspace.snapshot',{view:'internal_link'});}catch{}
  if(!Array.isArray(board?.programs))issues.push('internal_link');
 }
 const result=programAgentCoverage({registered,observations});
 const desks=new Map((Array.isArray(board?.programs)?board.programs:[]).map(row=>[row.program,row]));
 for(const row of result.agents){
  row.linkState=deskState(desks.get(row.id));
  row.configured=null;
  row.bound=null;
  if(!row.registered)continue;
  try{
   const info=await core.call('workspace.conversation',{action:'program',program:row.id});
   if(info?.ok===true&&info.contact?.program===row.id){
    row.configured=bool(info.configured);
    row.bound=info.session==null?false:present(info.session.id)?true:null;
   }
  }catch{}
  if(row.configured===null||row.bound===null)issues.push('program:'+row.id);
 }
 for(const key of ['configured','bound']){
  result.summary[key]=registered?result.agents.filter(row=>row[key]===true).length:null;
 }
 // A separate UI doesn't imply another identity. In particular Iris uses the
 // canvas but is already registered in the program catalog.
 const known=new Set(result.agents.map(row=>row.id));
 const companions=team.offlineSeats().filter(row=>!known.has(row.id)&&row.id==='core')
  .map(({id,name})=>({id,name,linkState:deskState(id==='core'?board?.mother:desks.get(id)),...receipt(id,observations)}));
 return {...result,mode:isolated?'isolated':'catalog',companions,issues};
}
