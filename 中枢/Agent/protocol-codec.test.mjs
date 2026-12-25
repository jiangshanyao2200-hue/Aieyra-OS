import assert from 'node:assert/strict';
import test from 'node:test';
import {auditWireRequest, parseWireRequest} from './protocol-codec.mjs';

const section = (name, payload) => '[Aieyra runtime context]\nsection: ' + name + '\n' + JSON.stringify(payload);
const situation = version => section('aieyra_situation', {version});
const dynamic = version => section('aieyra_dynamic_prompt', {version});
const fixed = version => section('os_toolbox', {version});
const user = content => ({role:'user',content});
const assistant = content => ({role:'assistant',content});
const parts = (...chunks) => ({role:'user',parts:chunks.map(text=>({text}))});
const google = (...contents) => ({url:'/v1beta/models/fixture:generateContent',body:{contents}});
const anthropic = (...messages) => ({url:'/v1/messages',body:{model:'fixture',messages}});
const responses = (...input) => ({url:'/v1/responses',body:{model:'fixture',input}});
const chat = (...messages) => ({url:'/v1/chat/completions',body:{model:'fixture',messages}});
const parse = request => parseWireRequest({method:'POST',...request});
const call = {role:'model',parts:[{functionCall:{name:'inspect',id:'c',args:{}}}]};
const result = {functionResponse:{name:'inspect',id:'c',response:{output:'done'}}};
function compare(first, next, divergence = null) {
  const previous = parse(first), current = parse(next);
  const audit = auditWireRequest(current, next.body, previous);
  assert.equal(audit.checks.historyPrefixStable, divergence === null);
  assert.equal(audit.cache.firstDivergenceIndex, divergence);
  const problems = audit.issues.filter(i => i.code === 'history_prefix_diverged');
  assert.equal(problems.length, divergence === null ? 0 : 1);
  if (problems.length) {
    assert.equal(problems[0].at.index, divergence);
    assert.deepEqual(Object.keys(problems[0].at).sort(), ['currentRole','index','previousRole']);
  }
  return audit;
}

test('Google retains all 3394 fixed characters across tool continuation without changing wire estimates', () => {
  // Synthetic padding recreates the observed boundaries without any real user content.
  const padded = (name, width) => section(name, {pad:'x'.repeat(width - section(name,{pad:''}).length)});
  const stable = ['request',padded('aieyra_shell_runtime',1923),padded('capability_reference',1104),
    padded('os_toolbox',226),padded('user_display_profile',130)];
  const first = google(parts(...stable,padded('aieyra_situation',1796)));
  const next = google(parts(...stable),call,{role:'user',parts:[result,{text:situation(2)}]});
  assert.equal(parse(first).messages[0].text.length,5191);
  assert.equal(parse(next).messages[0].text.length,3394);
  const audit = compare(first,next);
  assert.equal(audit.cache.matchedMessages,0,'a partial wire message is not a full cache hit');
  const a = parse(first)._prefixBlob, b = parse(next)._prefixBlob;
  assert.equal(audit.cache.sharedPrefixChars,[...a].findIndex((char,i)=>char!==b[i]));
  for (let index=0;index<stable.length;index++) {
    const changed = stable.slice();
    changed[index] = changed[index].replace(index?'x':'r','z');
    compare(first,google(parts(...changed),call,{role:'user',parts:[result]}),0);
  }
});

test('Google and Anthropic only refresh full, adjacent dynamic parts at the end of the previous user turn', () => {
  const turn = (...texts) => user(texts.map(text=>({type:'text',text})));
  for (const request of [texts=>google(parts(...texts)),texts=>anthropic(turn(...texts))]) {
    const stable=['question',fixed(1)];
    const first=request([...stable,dynamic(1),situation(1)]);
    compare(first,request([...stable,dynamic(2),situation(2)]));
    compare(first,request(stable));
    compare(request(stable),first);
    compare(first,request([...stable,dynamic(1),'new public text']),0);
    compare(first,request(['question ',fixed(1),dynamic(1),situation(2)]),0);
    compare(first,request(['question',fixed(2),dynamic(1),situation(2)]),0);
    compare(request([situation(1),'after']),request([situation(2),'after']),0);
    compare(request(['question',situation(1),situation(2)]),request(['question',situation(3)]),0);
    compare(request(['quoted\n'+situation(1)]),request(['quoted']),0);
    compare(request([...stable,situation(1)+'\npublic']),request(stable),0);
    compare(request([...stable,situation(1)+' suffix']),request(stable),0);
  }
});

test('standalone dynamic tails may expire or precede a real tool exchange in Chat and Responses', () => {
  for (const request of [chat,responses]) {
    const first = request(user('question'),user(dynamic(1)),user(situation(1)));
    compare(first,request(user('question'),user(dynamic(2)),user(situation(2))));
    compare(first,request(user('question')));
    compare(first,request(user('question'),user(dynamic(2)),user('public')),2);
    compare(first,request(user('question'),assistant(situation(1))),1);
    compare(first,request(user('question'),assistant('answer')),1);
  }
  const invocation = {type:'function_call',call_id:'c',name:'inspect',arguments:'{}'};
  const output = {type:'function_call_output',call_id:'c',output:'done'};
  const first = responses(user('question'),user(situation(1)));
  compare(first,responses(user('question'),invocation,output,user(situation(2))));
  compare(first,responses(user('question'),invocation,{...output,call_id:'other'}),1);
});

test('static, malformed or quoted sections and already committed history cannot suppress a warning', () => {
  for (const text of [fixed(1),section('aieyra_clock',{version:1}),section('aieyra_situation_backup',{}),
    'question\n'+situation(1),situation(1)+'\nquestion',situation(1)+'\n'+fixed(1),
    '[Aieyra runtime context]\nsection: aieyra_situation\n{broken}']) {
    compare(chat(user(text)),chat(user(situation(2))),0);
  }
  compare(chat(user(situation(1)),assistant('old')),chat(user(situation(2)),assistant('changed')),0);
  compare(chat(user(situation(1)),assistant('old')),chat(user(situation(1)),assistant('changed')),1);
  compare(chat(user('question'),user(fixed(1))),chat(user('question')),1);
  compare(chat(assistant(situation(1))),chat(assistant(situation(2))),0);
  compare(google(parts('question',situation(1))),google({role:'model',parts:[{text:'question'}]}),0);
});

test('tool identity, arguments, output, role and association stay part of the immutable prefix', () => {
  const first = google(parts('question',situation(1)));
  compare(first,google({role:'user',parts:[{text:'question'},...call.parts]}),0);
  const exchange = (...rows) => google(parts('question'),...rows,parts(situation(1)));
  const change = fields=>({role:'user',parts:[{functionResponse:{...result.functionResponse,...fields}}]});
  for(const fields of [{id:'other'},{name:'different'},{response:{output:'changed'}}]) {
    compare(exchange(call,change({})),exchange(call,change(fields)),2);
  }
  const changed = {role:'model',parts:[{functionCall:{name:'inspect',id:'c',args:{n:1}}}]};
  compare(exchange(call,change({})),exchange(changed,change({})),1);
  compare(chat({role:'tool',tool_call_id:'tool',content:situation(1)}),chat({role:'tool',tool_call_id:'tool',content:situation(2)}),0);
});

test('dynamic exceptions never change system or tool schema checks', () => {
  const first = responses(user(situation(1))), next = responses(user(situation(2)));
  next.body.instructions='changed';
  next.body.tools=[{type:'function',name:'inspect',parameters:{type:'object'}}];
  const audit=auditWireRequest(parse(next),next.body,parse(first));
  assert.deepEqual(audit.issues.map(i=>i.code),['system_prefix_mutated','tool_schema_mutated']);
  assert.equal(audit.checks.historyPrefixStable,false);
  assert.equal(audit.cache.estimatedCachedTokens,0);
});
