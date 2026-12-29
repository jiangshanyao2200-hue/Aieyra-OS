import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptEntries} from '../Program/workspace/receipt-log.mjs';
import {artistActivity} from '../Program/workspace/artist.mjs';
import {composerMention,userMessageReference,settleDraft} from '../Program/workspace/studio.mjs';

const identity={role:'conversation',name:'画师',effects:{name_animation:'trace'}};
const ask='用角色库中的角色画一张横屏壁纸';
const answer='我先用参考图生成一张横屏壁纸。';
const operation={id:'canvas-1',call_id:'canvas-1',member:'iris',tool:'image_gen',brief:'生成横屏壁纸'};

test('only user attachments are attributed to a message or restored to its draft',()=>{
  const first={placementId:'p1',artifactId:'a1',versionId:'v1'};
  const five={...first,related:[2,3,4,5].map(n=>({placementId:'p'+n,artifactId:'a'+n,versionId:'v1'}))};
  const turn={dialogue:true,reference:five,prompt:'上一轮效果不够好，请再试一次。'};
  for(const source of [
    {automatic:'画布概览'},{automatic:'角色建模'},{character:{index:1,sample:0}},
    {batch:{id:'legacy',index:1,total:5}},{userReference:null},{notice:true}
  ]){
    const saved=JSON.parse(JSON.stringify({...turn,...source}));
    assert.equal(userMessageReference(saved),null);
    assert.deepEqual(saved.reference,five,'the tool still owns its actual reference list');
  }
  assert.equal(userMessageReference(undefined),null);
  assert.equal(userMessageReference({dialogue:true,reference:first}),first);
  assert.equal(userMessageReference({...turn,userReference:first}),first);
  assert.equal(userMessageReference({...turn,reference:first,batch:{id:'pair'},userReference:five}),five);
});

test('an address mentioned in prose cannot be silently consumed as an attachment',()=>{
  const lookup=value=>composerMention({value,selectionStart:value.length,selectionEnd:value.length});
  assert.equal(lookup('请描述 A-023'),null);
  assert.equal(lookup('上次讨论过 A-023，C-012'),null);
  assert.equal(lookup('请描述 @A-023').explicit,true);
  assert.equal(lookup('请描述 ＠C-012').query,'C-012');
  assert.equal(lookup('A-023').query,'A-023');
});

test('Iris retains one user and one speaker from planning to a finished tool receipt',()=>{
  const rows=(state,id='turn-1',who=identity)=>receiptEntries([{id,state}],new Map([[id,{
    turnId:'turn-1',prompt:ask,answer:state==='thinking'?'':answer,operation:state==='thinking'?null:operation
  }]]),who);
  const plan=rows('thinking'),order=rows('drawing');
  assert.equal(plan[1].work.phase,'thinking');
  assert.equal(plan[1].work.text,'');
  assert.equal(order[1].work.text,answer);
  const ids=plan.map(row=>row.id);
  for(const state of ['queued','prepared','submitting','running','cancelling']){
    const active=rows(state,'canvas-1');
    assert.deepEqual(active.map(row=>row.id),ids);
    const [user,agent]=active;
    assert.equal(user.text,ask);
    assert.equal(agent.identity,identity);
    assert.equal(agent.work.text,answer);
    assert.equal(agent.work.phase,state==='cancelling'?'waiting':'tool');
    assert.equal(agent.live,true);
    // Only the accessory below the body owns the disclosure.
    assert.equal(agent.operation,undefined);
    assert.equal(agent.work.briefs,undefined);
    assert.deepEqual(agent.recent,order[1].recent);
  }
  const changed={...identity,name:'新名字'};
  for(const state of ['completed','failed','cancelled','unknown','interrupted']){
    const final=rows(state,'canvas-1',changed);
    assert.deepEqual(final.map(row=>row.id),ids);
    assert.equal(final[1].live,false);
    assert.equal(final[1].haloState,'idle');
    assert.equal(final[1].work,undefined);
    assert.equal(final[1].identity,changed);
    assert.equal(final[1].text,answer);
  }
});

test('batch orders, another message and a later review have independent rows',()=>{
  const jobs=[{id:'a',state:'running'},{id:'b',state:'thinking'},
    {id:'c',state:'completed'},{id:'review-c',notice:true,state:'reviewed'}];
  const records=new Map([
    ['a',{batch:'pair',prompt:ask,answer,operation}],['b',{prompt:'进展如何？',answer:''}],
    ['c',{batch:'pair',prompt:ask,answer:'第二张'}],['review-c',{turnId:'c',answer:'已核对构图。'}]
  ]);
  const rows=receiptEntries(jobs,records,identity);
  assert.deepEqual(rows.map(r=>r.id),['user-a','iris-a','user-b','iris-b','iris-c','iris-review-c']);
  assert.deepEqual(rows.filter(r=>r.live).map(r=>r.work.phase),['tool','thinking']);
  assert.equal(rows.at(-1).text,'已核对构图。');
  assert.equal(receiptEntries(jobs.slice(2),records,identity)[0].text,ask);
});

test('folded Iris tracks concurrent image clocks, pending admission and a new question',()=>{
  const s={jobs:[],irisTurns:[{state:'drawing',orderId:operation.id}]};
  const pending=artistActivity(s,false);
  assert.equal(pending.phase,'tool');
  assert.match(pending.status,/准备/);
  s.jobs.push({id:operation.id,state:'running'});
  const running=artistActivity(s,false);
  assert.equal(running.timed,true);
  assert.deepEqual(running.halo,pending.halo);
  assert.equal(running.halo.effect,'editor');
  s.jobs.push({id:'second',state:'queued'},{id:'third',state:'completed'});
  const parallel=artistActivity(s,true);
  assert.equal(parallel.phase,'thinking');
  assert.match(parallel.status,/思考中.*2/);
  assert.deepEqual(parallel.jobs.map(j=>j.id),[operation.id,'second']);
  s.jobs[0].state='completed';
  assert.equal(artistActivity(s,false).status,'排队中');
  s.jobs[1].state='cancelling';
  assert.equal(artistActivity(s,false).phase,'waiting');
  s.jobs[1].state='cancelled';
  assert.equal(artistActivity(s,false).phase,'idle');
});


test('a multiline acknowledgement collapses the composer without recreating the draft or touching later input',()=>{
  const old='一\n二\n三\n四',drafts={image:old,other:'下一张'},input={value:old,scrollTop:83};
  let layouts=0;
  const layout=()=>{layouts++;assert.equal(input.value,'');assert.equal(input.scrollTop,0);};
  assert.equal(settleDraft(drafts,'image',old,'image',input,layout),true);
  assert.equal(layouts,1);
  assert.deepEqual(drafts,{other:'下一张'});
  assert.equal(settleDraft(drafts,'image',old,'image',input,layout),false);
  drafts.image='后续输入';
  input.value='后续输入';
  assert.equal(settleDraft(drafts,'image',old,'image',input,layout),false);
  assert.equal(drafts.image,input.value);
  drafts.image=old;
  input.value='下一张';
  assert.equal(settleDraft(drafts,'image',old,'other',input,layout),true);
  assert.equal(input.value,'下一张');
  assert.equal(layouts,1);
});
