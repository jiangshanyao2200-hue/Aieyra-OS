import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {diagnosticHistory,recordHistory} from './diagnostic-history.mjs';

function fixture(t){
 const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'osb-repair-history-'));
 t.after(()=>fs.rmSync(profileDir,{recursive:true,force:true}));
 const graph={checks:{'home.test':{scene:'home'}}};
 const opts={profileDir,graph,buildId:'a'.repeat(32),now:9999};
 const receipt=(at,status='fail')=>({id:'home.test',scene:'home',basis:'isolated-window',run:'test',status,
  observedState:status,finished:new Date(at).toISOString(),result:'private payload',detail:'private text'});
 const file=path.join(profileDir,'center','repair-history.json');
 return {file,opts,receipt};
}

test('read only, repeated failures are deduplicated, a passive pass cannot resolve an incident',t=>{
 const {file,opts,receipt}=fixture(t);
 assert.equal(diagnosticHistory(opts).state,'empty');
 assert.equal(fs.existsSync(path.dirname(file)),false);
 for(const row of [receipt(12,'pass'),receipt(11,'expired'),receipt(10000),{...receipt(11),scene:'wrong'}])
  assert.equal(recordHistory({...opts,rows:[row]}).added,0);
 assert.equal(fs.existsSync(file),false);
 for(const expected of [1,0])assert.equal(recordHistory({...opts,rows:[receipt(20)]}).added,expected);
 assert.doesNotMatch(fs.readFileSync(file,'utf8'),/private|detail|result/);
 assert.equal(diagnosticHistory({...opts,rows:[receipt(32,'pass')]}).items[0].state,'unconfirmed');
});

test('only a failure after independent verification counts as recurrence, even across builds',t=>{
 const {opts,receipt}=fixture(t);
 recordHistory({...opts,rows:[receipt(10),receipt(20)]});
 assert.equal(diagnosticHistory(opts).recurring,0);
 recordHistory({...opts,rows:[receipt(30,'pass')],verified:['home.test']});
 const next={...opts,buildId:'b'.repeat(32)};
 const last=diagnosticHistory(next).items[0];
 assert.equal(last.state,'rechecked');assert.equal(last.sameBuild,false);
 const again=diagnosticHistory({...next,rows:[receipt(55),receipt(56)]});
 assert.equal(again.items[0].state,'failing');assert.equal(again.recurring,1);
 assert.equal(again.items[0].recurrences,1);assert.equal(again.entries,3);
});

test('invalid and contested history never overwrites an existing file or reports closure',t=>{
 const {file,opts,receipt}=fixture(t);
 const write=at=>recordHistory({...opts,rows:[receipt(at)]});
 write(20);
 fs.writeFileSync(file+'.pending','another writer');
 assert.throws(()=>write(25));assert.equal(fs.readFileSync(file+'.pending','utf8'),'another writer');
 assert.equal(diagnosticHistory(opts).entries,1);
 fs.unlinkSync(file+'.pending');fs.writeFileSync(file,'{bad json');
 assert.equal(diagnosticHistory(opts).state,'unavailable');
 assert.throws(()=>write(30));
 assert.equal(fs.readFileSync(file,'utf8'),'{bad json');
});

test('event retention is bounded by occurrence time, with newer evidence kept',t=>{
 const {opts,receipt}=fixture(t);
 recordHistory({...opts,rows:Array.from({length:2100},(_,i)=>receipt(2100-i))});
 const h=diagnosticHistory(opts);
 assert.equal(h.entries,2048);assert.equal(h.items[0].lastFailure,2100);
 assert.equal(diagnosticHistory({...opts,now:100}).state,'unavailable');
});
