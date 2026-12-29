'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('a second writer waits for the active draft owner and can retry',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {acquireDraftWriteLock}=require('../host/draft-write-lock.cjs');
 const lock=path.join(dir,'draft.lock');
 const release=await acquireDraftWriteLock(lock);
 try{await assert.rejects(acquireDraftWriteLock(lock,{timeout:25}),{code:'draft_busy'})}
 finally{await release()}
 const next=await acquireDraftWriteLock(lock);
 await next();
});

test('equivalent unnormalized lock paths serialize through the same kernel gate',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-lock-norm-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {acquireDraftWriteLock}=require('../host/draft-write-lock.cjs');
 const canonicalLock=path.join(dir,'draft.lock');
 const altLock=path.join(dir,'.','sub','..','draft.lock').replaceAll('\\','/');
 const release=await acquireDraftWriteLock(canonicalLock);
 try{
  await assert.rejects(acquireDraftWriteLock(altLock,{timeout:40}),{code:'draft_busy'});
 }finally{
  await release();
 }
 const release2=await acquireDraftWriteLock(altLock);
 await release2();
});
