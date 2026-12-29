// Native session switching and usage checks for disposable Matrix profiles.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const alternate = 'gpt-6.2-astra';

// Both routes are independent, even when the transport is the same.
// Revisit v1 on return to prove we didn't reuse v2 from the other model.
export function switchScenario(primary,protocol,cross) {
  const other = protocol==='responses' ? 'chat_completions' : 'responses';
  const a = {model:primary,protocol}, b = {model:alternate,protocol:cross?other:protocol};
  const turns = [
    {route:a,version:'v2'}, {route:b,select:true}, {route:b,version:'v2'},
    ...(cross ? [{route:a,select:true},{route:a,version:'v1'},{route:a}] : [{route:b}])
  ];
  return {routes:[a,b],turns};
}

// Read only routing fields from the temporary profile. No credentials or
// conversation identifiers are copied into the evidence.
export function checkDefaults(settings,initial) {
  assert(initial.id && initial.model && initial.protocol);
  assert.equal(settings.active_profile,initial.id,'Session changed the active profile');
  assert.equal(settings.matrix_profile,initial.id,'Session changed the Matrix default');
  const main = settings.api_profiles.find(p=>p.id===initial.id);
  assert(main && main.enabled,'Default connection was removed or disabled');
  assert.deepEqual([main.model,main.api_protocol],[initial.model,initial.protocol]);
  assert.deepEqual([settings.model,settings.api_protocol],[initial.model,initial.protocol]);
  return {active:settings.model,matrix:main.model,protocol:main.api_protocol};
}

export function hasDialogue(items,tag,answers) {
  const has = (role,text)=>items.some(item=>item.role===role && JSON.stringify(item.content??'').includes(text));
  return answers.every((answer,i)=>has('user',tag+'-'+(i+1)) && has('assistant',answer));
}

export async function openSessionMenu(send) {
  const home = cmd=>send({surface:'home',...cmd});
  const menu = cmd=>send({surface:'surface-menu',...cmd});
  await home({op:'wait',selector:'#model-display:enabled',ms:5000});
  await home({op:'click',selector:'#model-display',ms:300});
  await menu({op:'wait-surface',ms:6000});
  return {home,menu};
}

export async function selectSessionModel(send,target,edit) {
  const {home,menu} = await openSessionMenu(send);
  const option = await menu({op:'wait',selector:'.surface-model-name',name:target,ms:4500});
  await menu({op:'click',ref:option.ref,ms:350});
  const apply = '.surface-model-drawer:not([hidden]) .sm-btn-confirm';
  await menu({op:'wait',selector:apply,ms:3500});
  if (edit) await edit(menu);
  const menuFrame = (await menu({op:'capture'})).images[0].file;
  await menu({op:'click',selector:apply,ms:350});
  await menu({op:'wait-surface',visible:false,ms:5000});
  await home({op:'wait',selector:'#model-display[data-tip="'+target+'"]',ms:8000});
  const switchedFrame = (await home({op:'capture'})).images[0].file;
  return {menuFrame,switchedFrame};
}

// Each fixture request has its own input count so a duplicated, missing
// or wrongly assigned ledger entry cannot be hidden by matching totals.
export function usageStamp(sequence,model,responses,probe=false) {
  const input = 400+sequence, output = model===alternate ? 17 : 11, cached = 72+sequence;
  const usage = responses
    ? {input_tokens:input,output_tokens:output,input_tokens_details:{cached_tokens:cached}}
    : {prompt_tokens:input,completion_tokens:output,prompt_tokens_details:{cached_tokens:cached}};
  return {usage:{...usage,total_tokens:input+output},expected:{model,input,output,cached,kind:probe?'vision_probe':'model'}};
}

export function readUsage(dir) {
  const tmp = fs.realpathSync(os.tmpdir()), base = fs.realpathSync(dir);
  assert.equal(path.dirname(path.dirname(base)),tmp);
  assert.match(path.basename(path.dirname(base)),/^aieyra-ui-session-/);
  assert.match(path.basename(base),/^aieyra-foreground-\d+$/);
  const records = [];
  for (const name of fs.globSync('**/usage.jsonl',{cwd:base})) {
    const file = path.join(base,name);
    assert.equal(fs.realpathSync(file),file);
    const lines = fs.readFileSync(file,'utf8').split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      const {usage:u,session} = JSON.parse(line);
      if (!u || u.host!=='127.0.0.1') continue;
      records.push({session,model:u.model,kind:u.kind,input:u.input_tokens,output:u.output_tokens,
        cached:u.cached_tokens,reported:u.usage_reported});
    }
  }
  return records;
}

export function checkUsage(records,expected) {
  const sessions = new Set(), totals = new Map();
  assert(expected.length && new Set(expected.map(x=>x.input)).size===expected.length);
  assert.equal(records.length,expected.length,'Unexpected local usage record count');
  for (const {model,input,output,cached,kind} of expected) {
    const matches = records.filter(r=>r.input===input);
    assert.equal(matches.length,1,'Missing or repeated fixture usage '+input);
    const r = matches[0];
    assert.equal(r.kind,kind,'Wrong request category for '+input);
    assert(r.reported && r.session,'Expected reported usage in a session');
    assert.deepEqual([r.model,r.output,r.cached],[model,output,cached],'Wrong model or token counts for '+input);
    sessions.add(r.session);
    const total = totals.get(model) ?? {model,requests:0,input:0,output:0,cached:0,total:0};
    total.requests++;
    total.input+=input;
    total.output+=output;
    total.cached+=cached;
    total.total+=input+output;
    totals.set(model,total);
  }
  assert.equal(sessions.size,1,'Model selection should preserve the conversation');
  return [...totals.values()];
}
