// AI-CHAIN: workspace.artist -> desktop.ipc | No real models, workspace data or account are required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {irisOverrides} from '../Program/workspace/iris-parameters.mjs';

test('Iris distinguishes following the pool, an explicit target, and automatic compression off',()=>{
  const patch={reasoning_effort:'high',model_options:{reasoning_effort:null}};
  assert.equal(irisOverrides('a',{},undefined),undefined);
  assert.deepEqual(irisOverrides('a',null,0),{profileId:'a',compactAtTokens:0});
  assert.deepEqual(irisOverrides('a',patch),{profileId:'a',thinkingPatch:patch});
  assert.deepEqual(irisOverrides('a',patch,128000),{profileId:'a',thinkingPatch:patch,compactAtTokens:128000});
});

test('The active canvas can read only chat controls and convert a scoped thinking selection',async t=>{
  const dataRoot=await mkdtemp(join(tmpdir(),'ws-params-'));
  t.after(()=>rm(dataRoot,{recursive:true,force:true}));
  const thinking={key:'reasoning_effort',type:'enum',values:['low','high'],value:'low'};
  const chat={id:'a',kind:'chat',enabled:true,thinking,context_limit:256000,compact_at_tokens:128000,parameters:{unrelated:true}};
  const patch={reasoning_effort:'high'},calls=[];
  const pool={version:'v1',models:[chat,{...chat,id:'b',enabled:false},{...chat,id:'image',kind:'image'}]};
  const desk=createWorkspaceProgram({dataRoot,generatedRoot:dataRoot,irisPool:async()=>pool,irisThinking:async(id,draft)=>{
    calls.push([id,draft]);
    return {ok:true,patch,thinking:{...thinking,value:'high'}};
  }});
  const {current:projectId}=await desk.invoke('open');
  const read=opts=>desk.invoke('iris_params',{projectId,profileId:'a',...opts});
  const initial=await read();
  assert.equal(initial.version,'v1');
  assert.equal(initial.context_limit,256000);
  assert.equal(initial.compact_at_tokens,128000);
  assert.equal(Object.hasOwn(initial,'parameters'),false);
  for(const profileId of ['b','image','missing'])await assert.rejects(read({profileId}),/对话模型/);
  await assert.rejects(read({version:'old'}),/配置已变化/);
  await assert.rejects(read({thinking:{key:'temperature',value:'1'}}),/思考参数/);
  assert.deepEqual(calls,[]);
  const chosen=await read({version:'v1',thinking:{key:'reasoning_effort',value:'high',op:'thinking',id:'b'}});
  assert.deepEqual(chosen.patch,patch);
  const restored=await read({patch});
  assert.equal(restored.thinking.value,'high');
  assert.deepEqual(calls,[['a',{key:'reasoning_effort',value:'high'}],['a',{patch}]]);
  assert.equal(chat.thinking.value,'low');
  await desk.invoke('open',{create:true,name:'其他项目'});
  await assert.rejects(read(),/画布已切换/);
  await desk.close();
});
