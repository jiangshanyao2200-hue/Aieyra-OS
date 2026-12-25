import test from 'node:test';
import assert from 'node:assert/strict';
import team from '../../核心/OS/Program/official/link/product/desktop/os-team.cjs';
import {programAgentCatalog,programAgentCoverage,programAgentInventory} from './program-agent-inventory.mjs';

const catalog=programAgentCatalog();
const ids=catalog.map(row=>row.id);
const completed=id=>({id,open:true,read:true,response:true,confirmed:true,
 sessionId:'private-'+id,confirmedSessionId:'private-'+id});

test('official program IDs agree with Link, independent desks and page aliases are not additional sessions',async()=>{
 const result=await programAgentInventory();
 assert.deepEqual(result.companions.map(row=>row.id),['core']);
 assert.equal(ids.filter(id=>id==='iris').length,1);
 assert.deepEqual([...ids,'core'].sort(),team.offlineSeats().map(row=>row.id).sort());
 assert.equal(catalog.find(row=>row.id==='workspace').module,'code');
 assert.deepEqual(catalog.find(row=>row.id==='center').pages,['contacts']);
 assert.ok(!ids.includes('contacts')&&!ids.includes('servers'));
 assert.equal(result.mode,'catalog');
 assert.equal(result.summary.registered,null);
 assert.equal(result.summary.covered,0);
 assert.equal(result.gaps.length,ids.length);
 assert.ok(result.agents.every(row=>row.open===null&&row.bound===null&&row.configured===null));
});

test('a complete attempt for every current identity is counted without exposing session or contact data',()=>{
 const registered=ids.map(program=>({program,id:'private-contact',name:'private-name',
  tool_grants:['link','link'],workdir:'private-workdir',sessions:[{last:'private-message'}]}));
 const result=programAgentCoverage({catalog,registered,observations:ids.map(completed)});
 assert.equal(result.summary.covered,ids.length);
 assert.equal(result.summary.registered,ids.length);
 assert.deepEqual(result.gaps,[]);
 assert.deepEqual(result.agents[0].grants,['link']);
 assert.doesNotMatch(JSON.stringify(result),/private-/);
});

test('no success from missing registration, conflicting attempts, mismatched or reused sessions or truthy strings',()=>{
 const observations=[completed('workspace'),completed('link'),{id:'link',confirmed:true},
  {...completed('browser'),confirmedSessionId:'stale'},
  {...completed('settings'),read:'true'},
  completed('center'),{...completed('center'),id:'center_lab'}];
 const result=programAgentCoverage({catalog,registered:ids.filter(id=>id!=='workspace'),observations});
 assert.equal(result.summary.covered,0);
 const row=id=>result.agents.find(agent=>agent.id===id);
 assert.deepEqual(row('workspace').missing,['registered']);
 assert.ok(row('link').missing.includes('duplicate'));
 assert.equal(row('settings').read,null);
 for(const id of ['center','center_lab','browser'])assert.equal(row(id).confirmed,false);
 assert.throws(()=>programAgentCoverage({catalog:[catalog[0],catalog[0]]}),/重复/);
});

test('installed programs come only from current contacts, never arbitrary observations, archived rows or calls by display name',()=>{
 const registered=[...ids,'link',{program:'vendor.extra',name:'private-name'},
  {program:'vendor.archived',archived_contact:true},{program:'vendor.disabled',enabled:false},
  {program:'private-message'},{id:'vendor.other'}];
 const result=programAgentCoverage({catalog,registered,observations:[completed('vendor.unknown'),completed('link')]});
 assert.equal(result.summary.total,ids.length+1);
 assert.equal(result.agents.at(-1).source,'installed');
 assert.equal(result.agents.at(-1).id,'vendor.extra');
 assert.deepEqual(result.agents.at(-1).missing,['open','read','response','confirmed']);
 assert.equal(result.summary.covered,0);
 assert.doesNotMatch(JSON.stringify(result),/private-|archived|disabled|vendor.unknown/);
});

function isolated(){
 const calls=[];
 const desktop={describe:async()=>({isolated_sandbox:true}),identity:async()=>({corePid:42})};
 const core={pid:42,isLive:false,async call(action,args){
  calls.push([action,args]);
  if(action==='workspace.snapshot')return {mother:{state:'idle'},briefs:[{text:'private-brief'}],
   programs:[{program:'iris',state:'idle'},{program:'workspace',session:true,state:'running'}]};
  if(args.action==='programs')return ['workspace','settings','link','vendor.installed'].map(program=>({program}));
  if(args.program==='link')throw Error('private-error');
  return {ok:true,contact:{program:args.program},configured:args.program!=='settings',
   session:args.program==='vendor.installed'?{id:'private-session'}:undefined};
 }};
 return {core,desktop,calls};
}

test('isolated probes only read public desks and current program bindings, keeping partial failures independent',async()=>{
 const shell=isolated();
 const result=await programAgentInventory({...shell,observations:[completed('iris')]});
 assert.deepEqual(shell.calls,[['workspace.conversation',{action:'programs'}],
  ['workspace.snapshot',{view:'internal_link'}],
  ...['workspace','settings','link','vendor.installed'].map(program=>['workspace.conversation',{action:'program',program}])]);
 assert.equal(result.summary.registered,4);
 assert.equal(result.summary.configured,2);
 assert.equal(result.summary.bound,1);
 const mira=result.agents.find(row=>row.id==='workspace');
 assert.equal(mira.linkState,'running');
 assert.equal(mira.bound,false);
 assert.equal(result.agents.find(row=>row.id==='link').configured,null);
 assert.equal(result.agents.find(row=>row.id==='settings').configured,false);
 assert.equal(result.summary.covered,0);
 const iris=result.agents.find(row=>row.id==='iris');
 assert.equal(iris.confirmed,true);
 assert.equal(iris.covered,false);
 assert.deepEqual(iris.missing,['registered']);
 assert.deepEqual(result.issues,['program:link']);
 assert.doesNotMatch(JSON.stringify(result),/private-/);
});

test('no Core reads on a live profile, unknown isolation, or mismatched desktop',async()=>{
 for(const modify of [
  s=>{s.core.isLive=true;},s=>{delete s.core.isLive;},s=>{delete s.core.pid;},
  s=>{s.desktop.describe=async()=>({isolated_sandbox:false});},s=>{s.core.pid=91;}
 ]){
  const shell=isolated();
  modify(shell);
  await assert.rejects(programAgentInventory(shell),/隔离/);
  assert.equal(shell.calls.length,0);
 }
});
