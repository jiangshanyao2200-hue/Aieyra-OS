import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraftPersistence} from '../ui/draft-persistence.mjs';

const emptyDraft=value=>({value,pastes:'',attachments:[]});

test('createDraftPersistence initialize cancels old timer/pending and isolates in-flight old-epoch saves from clobbering new session',async()=>{
 const saved=[];
 let resolveOld=null,rejectOld=null;
 const draft=createDraftPersistence(body=>{
  saved.push(body);
  if(body.token==='tok-A'&&body.draft.value==='inflight-A'){
   return new Promise((res,rej)=>{resolveOld=res;rejectOld=rej;});
  }
  return Promise.resolve({ok:true});
 },{delay:20});

 // 1) Pending debounced timer from session A must NOT fire under session B token after initialize(B).
 draft.initialize({token:'tok-A',draft:emptyDraft('')});
 draft.schedule(emptyDraft('stale-timer-A'));
 draft.initialize({token:'tok-B',draft:emptyDraft('fresh-B')});
 await new Promise(r=>setTimeout(r,50));
 assert.equal(saved.length,0,'session A debounced timer must never overwrite session B');

 // 2) Stale in-flight failure from session A must NOT inject session A draft into session B or poison drain().
 draft.initialize({token:'tok-A',draft:emptyDraft('')});
 draft.schedule(emptyDraft('inflight-A'));
 const pOld=draft.flush();
 await Promise.resolve();await Promise.resolve();
 assert.equal(typeof rejectOld,'function','session A save should be in-flight before switch');
 draft.initialize({token:'tok-B',draft:emptyDraft('clean-B')});
 rejectOld(new Error('old network error'));
 await pOld.catch(()=>{});
 await draft.drain();
 assert.equal(saved.filter(x=>x.token==='tok-B').length,0,'failed old-epoch save must not inject pending draft into new epoch');

 // 3) Stale in-flight success from session A must NOT overwrite new epoch last-saved snapshot.
 resolveOld=null;rejectOld=null;
 draft.initialize({token:'tok-A',draft:emptyDraft('')});
 draft.schedule(emptyDraft('inflight-A'));
 const pOld2=draft.flush();
 await Promise.resolve();await Promise.resolve();
 assert.equal(typeof resolveOld,'function','session A second save should be in-flight before switch');
 draft.initialize({token:'tok-C',draft:emptyDraft('initial-C')});
 resolveOld({ok:true});
 await pOld2;
 // Typing 'inflight-A' inside session C must still save because session C's baseline is 'initial-C'.
 draft.schedule(emptyDraft('inflight-A'));
 await draft.drain();
 const cSaves=saved.filter(x=>x.token==='tok-C');
 assert.equal(cSaves.length,1);
 assert.equal(cSaves[0].draft.value,'inflight-A');
 assert.equal(cSaves[0].sequence,1);
});

test('createDraftPersistence resets rejected tail cleanly on re-initialize while preserving failure retry within same epoch',async()=>{
 let failOnce=true;
 const saved=[];
 const draft=createDraftPersistence(async body=>{
  saved.push(body);
  if(failOnce){failOnce=false;throw new Error('transient disk error');}
  return {ok:true};
 },{delay:5});

 draft.initialize({token:'tok-1',draft:emptyDraft('')});
 draft.schedule(emptyDraft('unsaved-text'));
 await assert.rejects(draft.drain(),/transient disk error/);

 // Re-initializing to a new session clears the rejected tail so drain() succeeds immediately.
 draft.initialize({token:'tok-2',draft:emptyDraft('clean')});
 await assert.doesNotReject(draft.drain());

 // Within the same epoch, a failure preserves pending so next drain() retries and succeeds.
 failOnce=true;
 draft.schedule(emptyDraft('retry-me'));
 await assert.rejects(draft.flush(),/transient disk error/);
 await draft.drain();
 const tok2=saved.filter(x=>x.token==='tok-2');
 assert.equal(tok2.length,2);
 assert.equal(tok2[1].draft.value,'retry-me');
});
