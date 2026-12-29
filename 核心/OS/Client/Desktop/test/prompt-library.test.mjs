import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historyItems,promptLibraryCall} from '../ui/prompt-library.mjs';
import {setupPromptSettings} from '../ui/prompts.mjs';

test('history preserves the current revision, empty snapshots and original archived text',()=>{
  const record=Object.freeze({id:'a',text:'first\r\n',at:1});
  const rows=historyItems([record,{id:'b',text:'',at:2}],'live');
  assert.deepEqual(rows.map(r=>[r.id,r.text]),[['current','live'],['a','first\r\n'],['b','']]);
  rows[1].text='work in progress';
  assert.equal(record.text,'first\r\n');
  assert.equal(historyItems([],undefined).length,0);
  assert.equal(historyItems([],'').length,1);
});

test('template operations remain separate from the role save action and reject stale hosts',async()=>{
  const received=[];
  const api={builtinRole:async p=>{received.push(p);return {ok:true,library_scope:'local'};}};
  await promptLibraryCall(api,'put',{action:'save',op:'delete',section:'work',name:'editing',text:'draft'});
  assert.deepEqual(received,[{action:'prompt_library',op:'put',section:'work',name:'editing',text:'draft'}]);
  for(const reply of [{ok:true},{ok:false,error:'账号已切换'},null]){
    await assert.rejects(promptLibraryCall({builtinRole:async()=>reply},'list'),/账号已切换|新版桌面/);
  }
});

test('the three settings areas can edit independently and preserve text typed during a save',async()=>{
  const html=readFileSync(new URL('../ui/index.html',import.meta.url),'utf8');
  const section=html.split('<section id="prompt-settings"')[1].split('</section>')[0];
  assert.doesNotMatch(section,/上一版|恢复默认|id="(?:undo|reset)-/);
  const nodes=new Map([...section.matchAll(/\bid="([\w-]+)"/g)].map(([,id])=>[id,{
    id,setAttribute(){},addEventListener(){},querySelector(){return {};},hidden:false
  }]));
  nodes.set('prompt-settings',{hidden:false});
  const doc={getElementById:id=>nodes.get(id)};
  const rows=['self','work','boundary'].map(id=>({id,text:id+'\r\n',version:'rev-'+id}));
  let save,submitted;
  const api={builtinRole:async p=>{
    if(p.action==='read')return {ok:true,prompts:rows,prompt_directory:'one',library_scope:'scope'};
    submitted=p;
    return new Promise(resolve=>{save=()=>resolve({ok:true,prompts:[{id:'self',version:'updated',text:p.prompts[0].text}]});});
  }};
  const ui=setupPromptSettings(api,value=>value,{doc});
  const tick=()=>new Promise(r=>setImmediate(r));
  await tick();
  const field=nodes.get('prompt-editor');
  field.value='unsaved';field.oninput();
  for(const [tab,prefix] of [['task','task-'],['safety','safety-'],['fixed','']]){
    nodes.get(tab+'-tab').onclick();await tick();
    for(const k of ['templates-','history-'])assert.equal(nodes.get(k+prefix+'prompt').disabled,false);
  }
  assert.equal(field.value,'unsaved');
  const pending=nodes.get('save-prompt').onclick();
  assert.equal(nodes.get('history-prompt').disabled,true);
  assert.equal(submitted.library_scope,'scope');
  assert.equal(submitted.prompt_directory,'one');
  assert.equal(submitted.prompts[0].version,'rev-self');
  field.value='typed after the click';field.oninput();save();await pending;
  assert.equal(field.value,'typed after the click');
  assert.equal(nodes.get('save-prompt').disabled,false);
  ui.close();
});
