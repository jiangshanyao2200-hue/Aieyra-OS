import test from 'node:test';
import assert from 'node:assert/strict';
import {inlineWorkNotes,workingConversation} from '../ui/current-work.mjs';

test('the current Eyra explanation only appears once while earlier notes keep their own order',()=>{
  const journal={key:'one',revision:1,rows:[
    {kind:'thinking',id:'internal',text:'hidden'},
    {kind:'body',id:'first',text:'核对设置\n下一行',startedAt:7},
    {kind:'tool',id:'call',text:'read_file'},
    {kind:'body',id:'now',text:'核对设置',startedAt:9},
    {kind:'body',id:'blank',text:'  '}
  ]};
  const active=workingConversation(journal);
  assert.equal(active.rows[0].id,'now');
  assert.deepEqual(inlineWorkNotes(journal,active),[{id:'first',kind:'prose',text:'核对设置',ts:7}]);
  for(const other of [null,{...active,key:'elsewhere'}])
    assert.deepEqual(inlineWorkNotes(journal,other).map(n=>n.id),['first','now']);
  assert.equal(journal.rows.length,5);
});

test('a single announcement stays in the body without a duplicate inline note',()=>{
  const journal={key:'one',rows:[{kind:'body',id:'abc',text:'我会先读记录。'}]};
  assert.deepEqual(inlineWorkNotes(journal,workingConversation(journal)),[]);
  assert.equal(workingConversation(journal).rows[0].text,'我会先读记录。');
});
