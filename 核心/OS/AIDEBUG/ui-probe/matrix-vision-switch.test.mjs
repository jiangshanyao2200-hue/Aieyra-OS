import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkProfileEdit,requestParameters,checkEffort} from './matrix-vision-params.mjs';
import {alternate,checkDefaults,hasDialogue,switchScenario,usageStamp,checkUsage} from './matrix-vision-switch.mjs';

for (const responses of [false,true]) {
  const kind = responses ? 'responses' : 'chat';
  test(kind+' returns to the original connection and explicitly requests another version',()=>{
    const protocol = responses ? 'responses' : 'chat_completions';
    const other = responses ? 'chat_completions' : 'responses';
    const {routes,turns} = switchScenario('primary',protocol,true);
    assert.deepEqual(turns.map(s=>s.route.protocol),[protocol,other,other,protocol,protocol,protocol]);
    assert.deepEqual(turns.map(s=>s.version??null),['v2',null,'v2',null,'v1',null]);
    assert.deepEqual(turns.filter(s=>s.select).map(s=>s.route.model),[alternate,'primary']);
    assert.equal(turns[4].route,routes[0]);
    const same = switchScenario('primary',protocol,false);
    assert.equal(same.turns.length,4);
    assert(same.routes.every(r=>r.protocol===protocol));
  });
  const stamps = ['gpt-6.3-astra',alternate,alternate].map((m,i)=>usageStamp(i+1,m,responses,i===0));
  const expected = stamps.map(s=>s.expected);
  const rows = expected.map(e=>({...e,reported:true,session:'one'}));
  test(kind+' accounts for both models and counts cache only once',()=>{
    for(const {usage,expected:e} of stamps) {
      assert.equal(usage.total_tokens,e.input+e.output);
      assert.equal((usage.prompt_tokens_details??usage.input_tokens_details).cached_tokens,e.cached);
    }
    const totals = checkUsage(rows.toReversed(),expected);
    assert.deepEqual(totals.map(r=>r.requests),[1,2]);
    assert.equal(totals[1].total,402+403+17+17);
  });
  test(kind+' rejects a wrong connection, repeated request, missing row or split session',()=>{
    for(const patch of [{model:alternate},{input:402},{input:474},{session:'two'},{reported:false},{cached:0},{kind:'model'}]) {
      assert.throws(()=>checkUsage([{...rows[0],...patch},...rows.slice(1)],expected));
    }
    assert.throws(()=>checkUsage(rows.slice(1),expected));
    assert.throws(()=>checkUsage([...rows,rows[0]],expected));
  });
}

test('a change to either default, its transport or its model cannot pass',()=>{
  const initial = {id:'a',model:'primary',protocol:'responses'};
  const main = {id:'a',enabled:true,model:'primary',api_protocol:'responses'};
  const settings = {api_profiles:[main],active_profile:'a',matrix_profile:'a',model:'primary',api_protocol:'responses'};
  assert.equal(checkDefaults(settings,initial).matrix,'primary');
  for (const change of [{active_profile:'b'},{matrix_profile:'b'},{model:'secondary'},
    {api_protocol:'chat_completions'},{api_profiles:[]},{api_profiles:[{...main,enabled:false}]},
    {api_profiles:[{...main,api_protocol:'chat_completions'}]}]) {
    assert.throws(()=>checkDefaults({...settings,...change},initial));
  }
});

test('earlier questions and answers must come from their own roles, including after returning',()=>{
  const messages = [
    {role:'user',content:[{type:'input_text',text:'case-1'}]},
    {role:'assistant',content:'answer1'},
    {role:'user',content:'case-2'},
    {role:'assistant',content:[{type:'output_text',text:'answer2'}]}
  ];
  const matches = items=>hasDialogue(items,'case',['answer1','answer2']);
  assert(matches(messages));
  assert(!matches(messages.slice(1)));
  assert(!matches([...messages.slice(0,3),{role:'tool',content:'answer2'}]));
  assert(!matches([{role:'system',content:JSON.stringify(messages)}]));
});

test('only the edited profile adopts the effort and compact target, preserving both windows',()=>{
  const a = {model:'primary',effort:null,compact:200000,window:300000};
  const b = {...a,model:alternate}, edited = {...b,effort:'high',compact:128000};
  checkProfileEdit([a,b],[a,b],false);
  checkProfileEdit([a,b],[a,edited],true);
  for (const actual of [[a,b],[a,{...edited,window:128000}],[{...a,effort:'high'},edited],
    [a,{...edited,compact:200000}],[a,{...edited,effort:null}]]) {
    assert.throws(()=>checkProfileEdit([a,b],actual,true));
  }
});

test('effort follows the selected protocol and local compaction stays local',()=>{
  const chat = {reasoning_effort:'high'}, responses = {reasoning:{effort:'high'}};
  for (const [protocol,body,other] of [['responses',responses,chat],['chat_completions',chat,responses]]) {
    assert.equal(requestParameters(body,protocol),'high');
    assert.equal(requestParameters({},protocol),null);
    assert.throws(()=>requestParameters(other,protocol));
    assert.throws(()=>requestParameters({...body,...other},protocol));
    assert.throws(()=>requestParameters({...body,compact_at_tokens:128000},protocol));
  }
});

test('the first request after following Eyra must lose the override',()=>{
  const a = {turn:1,model:'primary',effort:null}, b = {turn:2,model:alternate,effort:'high'};
  const again = {...a,turn:4};
  checkEffort([a,b,{...b,turn:0,effort:null},again]);
  assert.throws(()=>checkEffort([a,{...b,effort:null},again]));
  assert.throws(()=>checkEffort([a,b,{...again,effort:'high'}]));
});
