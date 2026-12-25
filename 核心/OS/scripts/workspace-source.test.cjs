// AI-CHAIN: workspace.canvas -> desktop.ipc | Verify project read consent stays bound to the original canvas. | partners | partners.navigation
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createWorkspaceProgram}=require('../Program/workspace/desktop.cjs');

test('structure grants do not authorize excerpts, and grants cannot cross canvas switches',async t=>{
  const dataRoot=await fs.mkdtemp(path.join(os.tmpdir(),'workspace-source-'));
  t.after(()=>fs.rm(dataRoot,{recursive:true,force:true}));
  let consent=false, switched=false, prompts=0;
  const calls=[];
  const host=createWorkspaceProgram({dataRoot,chooseSource:async()=>'/chosen',
    confirmProjectRead:async name=>{
      assert.equal(name,'sample');
      prompts++;
      if(switched)await host.invoke('open',{create:true});
      return consent;
    },
    navigation:async p=>{
      calls.push(p);
      return {connected:true,binding:'bound',name:'sample',read_content:p.action==='allow_content'};
    }});
  const {current:projectId}=await host.invoke('open');
  const source=(operation,params={})=>host.invoke('source',{projectId,operation,binding:'bound',...params});
  await source('attach',{read_content:true,root:'/payload'});
  assert.deepEqual(calls[0],{action:'attach',root:'/chosen',project_id:projectId});
  await assert.rejects(source('allow_content',{binding:'other'}),/目录已改变/);
  assert.equal(prompts,0);
  assert.deepEqual(await source('allow_content'),{cancelled:true});
  assert.equal(calls.some(p=>p.action==='allow_content'),false);
  consent=true;
  assert.equal((await source('allow_content')).read_content,true);
  assert.deepEqual(calls.at(-1),{action:'allow_content',project_id:projectId,binding:'bound'});
  await source('restrict_content');
  assert.equal(prompts,2);
  switched=true;
  await assert.rejects(source('allow_content'),/原来的画布/);
  assert.equal(calls.filter(p=>p.action==='allow_content').length,1);
});

test('plan review and clearing require fresh confirmation for the current project',async t=>{
  const dataRoot=await fs.mkdtemp(path.join(os.tmpdir(),'ws-plan-'));
  t.after(()=>fs.rm(dataRoot,{recursive:true,force:true}));
  const calls=[];
  let choice=false,switched=false,grant;
  const host=createWorkspaceProgram({
    dataRoot,confirmPlanAction:async (op,version)=>{
      assert.equal(version,2);
      if(switched)await host.invoke('open',{create:true});
      return choice;
    },
    navigation:async args=>{calls.push(args);return {revision:2,sections:{},binding:grant};}
  });
  const {current:projectId}=await host.invoke('open');
  const plan=(operation,revision=2,binding)=>host.invoke('plan',{projectId,operation,binding,expected_revision:revision,request_id:'once',root:'forged',authority:'user_quote',actor:'workspace'});
  assert.equal((await plan('review',1)).conflict,true);
  assert.equal((await plan('review')).cancelled,true);
  assert.equal((await plan('clear')).cancelled,true);
  assert.ok(calls.every(c=>c.plan.operation==='read'));
  choice=true;
  await plan('review');
  const last=calls.at(-1);
  assert.equal(last.action,'plan');assert.equal(last.project_id,projectId);
  assert.deepEqual(JSON.parse(JSON.stringify(last.plan)),{operation:'review',request_id:'once',expected_revision:2});
  grant='after-reattach';
  assert.equal((await plan('review',2,'old-grant')).conflict,true);
  assert.equal(calls.at(-1).plan.operation,'read');
  await plan('review',2,grant);
  assert.equal(calls.at(-1).plan.binding,grant);
  switched=true;
  await assert.rejects(plan('clear'),/原来的画布/);
  assert.equal(calls.some(c=>c.plan.operation==='clear'),false);
  await assert.rejects(plan('record'),/原来的画布/);
  await assert.rejects(plan('trigger_agent'),/未知计划/);
});
