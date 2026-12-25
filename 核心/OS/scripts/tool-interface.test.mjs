// Tool settings reflect persisted choices separately from current availability.
import test from 'node:test';
import assert from 'node:assert/strict';
import {toolSteps} from '../Program/os/tool-steps.mjs';
import {toolMatches} from '../Program/os/tool-directory.mjs';

test('declaration, live admission and execution evidence are independent',()=>{
 const base={id:'read_file',group:'系统程序',purpose:'读文件',assigned:['Vera'],enabled:true,version:'1'};
 const statuses=row=>toolSteps({...base,...row}).map(v=>v[1]);
 assert.deepEqual(statuses(),['pass','pass','pass','idle','idle','idle']);
 assert.deepEqual(statuses({active:['Vera']}),['pass','pass','pass','pass','idle','idle']);
 const last={When:'2026-12-13T02:00:01Z',State:'被拒绝',Who:'Vera'};
 assert.deepEqual(statuses({ready:true,allowed:['Vera'],active:['Vera'],last}),['pass','pass','pass','pass','pass','warn']);
 assert.deepEqual(statuses({enabled:false,ready:true,last}),['pass','pass','blocked','idle','idle','warn']);
 assert.deepEqual(statuses({blockedBy:['toolbox'],last:{...last,State:'已回执'}}),['pass','pass','blocked','idle','idle','pass']);
 assert.equal(statuses({last:{...last,State:'待核对'}}).at(-1),'idle');
 assert.equal(statuses({last:{...last,When:'bad'}}).at(-1),'idle');
 assert.equal(toolMatches(base,'  VERa  '),true);
 assert.equal(toolMatches(base,'文件'),true);
 assert.equal(toolMatches(base,'设备'),false);
 assert.equal(toolMatches({...base,active:['Mira']},'Mira'),true);
});

import {explainGrants} from '../Program/contacts/grant-hints.mjs';
test('show blocked dependencies separately without changing a role',()=>{
 const ids=['toolbox','link','read_file','another'],rows=[
  {id:'toolbox',enabled:false},{id:'link',enabled:true,blockedBy:['toolbox']},
  {id:'read_file',enabled:true}];
 const {blocked,missing}=explainGrants(ids,rows);
 assert.deepEqual([...blocked.entries()],[['toolbox',['toolbox']],['link',['toolbox']]]);
 assert.deepEqual([...missing],['another']);
 assert.deepEqual(ids,['toolbox','link','read_file','another']);
});
