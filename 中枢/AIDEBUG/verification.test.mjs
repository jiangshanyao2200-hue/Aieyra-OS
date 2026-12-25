import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {verification,nextCheck} from './verification.mjs';

test('a small sample of passes cannot claim full coverage',()=>{
 const sample=[...Array(5).fill({status:'pass'}),...Array(58).fill({status:'expired'}),{status:'na'}];
 const v=verification(sample);
 assert.equal(v.total,63);
 assert.equal(v.decidedPassRate,100);
 assert.equal(v.score,8);
 assert.equal(v.pending,58);
});
test('blocked, stale, unrecognized and failed results stay distinct',()=>{
 const v=verification(['blocked','fail','expired','unknown','unavailable'].map(status=>({status})));
 assert.equal(v.pending,4);assert.equal(v.unknown,2);assert.equal(v.failed,1);
 assert.equal(v.score,0);
 assert.equal(verification([{status:'na'}]).score,null);
});

test('recommend a reproducible current failure and hide stale evidence',()=>{
 const stale={id:'browser.entry',status:'expired',scene:'browser',phase:'before',failureSource:'old',captures:[{url:'old'}]};
 const failure={id:'link.live',status:'fail',scene:'link',risk:'high',phase:'open',failureSource:'link.cjs:5:6'};
 const staticCheck={id:'edition.integrity',basis:'static',status:'blocked'};
 assert.equal(nextCheck([stale]).source,null);
 assert.equal(nextCheck([stale]).capture,null);
 assert.equal(nextCheck([stale,failure]).command,'node ./中枢/AIDEBUG/hub.mjs replay link --isolated');
 assert.equal(nextCheck([failure,staticCheck]).command,'node ./中枢/AIDEBUG/hub.mjs edition all');
 assert.equal(nextCheck([{status:'na'},{status:'pass'}]),null);
});

test('library text and JSON views work independently of the full audit',()=>{
 const cli=fileURLToPath(new URL('./hub.mjs',import.meta.url));
 const library=(...args)=>execFileSync(process.execPath,[cli,'library','box.native-tip',...args],{
  encoding:'utf8',windowsHide:true
 });
 const plain=library();
 assert.match(plain,/box\.native-tip/);
 const result=JSON.parse(library('--json'));
 assert.equal(result.matched,1);
 assert.ok(result.components[0].exports.includes('setTooltipRows'));
});
