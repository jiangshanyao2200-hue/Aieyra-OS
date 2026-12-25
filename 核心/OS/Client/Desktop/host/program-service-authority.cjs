// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: program
// Regions: createProgramServiceAuthority
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/program-service-authority.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';

// Only Core's registered, currently running program instance may use its own
// durable identity at the desktop service. Names and model arguments confer no
// authority; each call re-reads the public binding without creating a session.
function createProgramServiceAuthority(conversation){
 return async (session,operation)=>{
  if(typeof session!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(session))return false;
  const rows=await conversation({action:'programs'});
  const running=row=>row?.id===session&&row.state==='running'&&!row.deletion_pending;
  if(!Array.isArray(rows))return false;
  if(operation?.action==='lino_office')return rows.some(row=>row.program==='link'&&!row.deleted&&running(row.program_session)&&
    row.toolsMode!=='none'&&Array.isArray(row.tool_grants)&&['toolbox','link'].every(id=>row.tool_grants.includes(id)));
  const required=({server:'server',office_registry:'link',office_knowledge:'link',link_status:'link'})[operation?.action];
  if(rows.some(row=>row.program&&!row.deleted&&(!required||row.tools?.includes(required))&&(running(row.program_session)||row.sessions?.some(running))))return true;
  if(operation?.action!=='program'||operation.operation!=='invoke'||operation.arguments?.id!=='aieyra.coding'||operation.arguments.operation!=='canvas')return false;
  const coding=await conversation({action:'program',program:'coding'});
  return coding?.binding?.program==='coding'&&coding.binding.members.some(member=>member.session_id===session&&member.configured&&member.enabled&&member.state==='running'&&member.can_use_canvas===true);
 };
}
module.exports={createProgramServiceAuthority};
