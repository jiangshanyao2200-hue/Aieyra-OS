// Session picker checks for two disposable loopback profiles. Do not save
// provider details or transcript data in the evidence.
import assert from 'node:assert/strict';
import caps from '../../Client/Desktop/src/model-capabilities.cjs';
import {alternate,openSessionMenu} from './matrix-vision-switch.mjs';

const effort = 'high', compact = 128000, follow = '跟随 Eyra';
const drawer = '.surface-model-drawer:not([hidden]) ';
const chosen = 'button[aria-checked="true"] .surface-model-name';

export function profileParameters(settings) {
  return settings.api_profiles.map(p=>({
    model:p.model,effort:caps.get(p,'reasoning_effort')??null,
    compact:p.compact_at_tokens,window:p.context_window
  }));
}

export function checkProfileEdit(before,after,edited) {
  assert.equal(before.length,2);
  const expected = before.map(p=>p.model===alternate && edited ? {...p,effort,compact} : p);
  assert(before.some(p=>p.model===alternate && p.effort!==effort && p.compact!==compact));
  assert.deepEqual(after,expected,'Unexpected model pool change');
}

// The compaction threshold is local. Only the chosen effort can appear on
// the wire, in the active protocol's own field. A probe is not a chat turn.
export function requestParameters(body,protocol) {
  for (const key of ['compact_at_tokens','context_window','compact_preset']) {
    assert(!Object.hasOwn(body,key),'Leaked local option '+key);
  }
  if (protocol==='responses') {
    assert(!Object.hasOwn(body,'reasoning_effort'),'Chat effort on a Responses request');
    return body.reasoning?.effort??null;
  }
  assert(!Object.hasOwn(body.reasoning??{},'effort'),'Responses effort on a Chat request');
  return body.reasoning_effort??null;
}

export function checkEffort(calls) {
  const turns = calls.filter(c=>c.turn);
  assert(turns.length && turns[0].model!==alternate && turns[0].effort!==effort);
  for (const row of turns) {
    assert.equal(row.effort,row.model===alternate?effort:turns[0].effort,
      'Reasoning effort mismatch on turn '+row.turn);
  }
}

async function checkEditor(menu) {
  await menu({op:'wait',selector:drawer+'.sm-seg-btn[data-value="high"][aria-pressed="true"]',ms:3000});
  const value = await menu({op:'wait',selector:drawer+'.sm-ctx-val[aria-label="压缩目标 128K"]',ms:3000});
  assert.equal(value.text,'128K');
}

export async function editSessionParams(menu) {
  await menu({op:'click',selector:drawer+'.sm-seg-btn[data-value="high"]',ms:120});
  await menu({op:'click',selector:drawer+'.sm-ctx-val',ms:100});
  const selector = drawer+'.sm-ctx-edit';
  await menu({op:'type',selector,text:'128K',ms:120});
  await menu({op:'key',selector,key:'Enter',ms:140});
  await checkEditor(menu);
}

export async function followEyra(send,primary,evidence) {
  const {home,menu} = await openSessionMenu(send);
  const selected = await menu({op:'wait',selector:chosen,name:alternate,ms:3500});
  await menu({op:'click',ref:selected.ref,ms:250});
  await checkEditor(menu);
  evidence.menuFrame = (await menu({op:'capture'})).images[0].file;
  const option = await menu({op:'wait',selector:'.surface-model-name',name:follow,ms:3500});
  await menu({op:'click',ref:option.ref,ms:350});
  await menu({op:'wait-surface',visible:false,ms:5000});
  await home({op:'wait',selector:'#model-display[data-tip="'+primary+'"]',ms:8000});
  evidence.switchedFrame = (await home({op:'capture'})).images[0].file;
  // A fixed selection of the primary model has the same header. Confirm
  // that the selected row really means inheritance before sending again.
  await openSessionMenu(send);
  await menu({op:'wait',selector:chosen,name:follow,ms:3500});
  evidence.inheritFrame = (await menu({op:'capture'})).images[0].file;
  await menu({op:'key',key:'Escape',ms:250});
  await menu({op:'wait-surface',visible:false,ms:5000});
}
