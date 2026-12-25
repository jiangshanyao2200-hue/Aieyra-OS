import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createShutdown} from '../host/shutdown.cjs';
import {readSettingsBootstrap} from '../ui/settings.mjs';

function host(){
 const events=[];
 const shutdown=createShutdown({
  request:async action=>{events.push(action);return {phase:'stopped',failures:{}};},
  release:async()=>{events.push('release');},
  exit:code=>events.push('exit '+code),
 });
 const bootstrap=read=>readSettingsBootstrap({settingsBootstrap:()=>shutdown.initializeView(read)});
 return {shutdown,bootstrap,events};
}

test('an admitted settings read finishes before shutdown and cannot start the next read',async()=>{
 const {shutdown,bootstrap,events}=host();
 const gate=Promise.withResolvers();
 const read=bootstrap(async()=>{
  events.push('reading');
  await gate.promise;
  events.push('read');
  return {ok:true,appearance:{}};
 });
 const closing=shutdown.start();
 assert.equal(shutdown.start(),closing);
 assert.deepEqual(events,['reading']);
 assert.equal(await bootstrap(()=>assert.fail('new read after shutdown')),null);
 gate.resolve();
 assert.equal(await read,null);
 await closing;
 assert.deepEqual(events,['reading','read','workspace.shutdown','release','exit 0']);
});

test('prewarm delayed by package admission and late renderer bootstrap stop at shutdown',async()=>{
 const {shutdown,bootstrap,events}=host();
 const admission=Promise.withResolvers();
 const prewarm=admission.promise.then(()=>shutdown.initializeView(()=>events.push('open')));
 await shutdown.start();
 admission.resolve();
 assert.equal((await prewarm).cancelled,'shutdown');
 assert.equal(await bootstrap(()=>assert.fail('settings service is closed')),null);
 assert.deepEqual(events,['workspace.shutdown','release','exit 0']);
});

test('normal settings results and errors, including closed-service failures, still reach the caller',async()=>{
 const {bootstrap}=host();
 const result={ok:true,profile:{},appearance:{}};
 assert.equal(await bootstrap(()=>result),result);
 await assert.rejects(bootstrap(()=>({ok:false,error:'settings service is closed'})),/settings service is closed/);
 await assert.rejects(bootstrap(()=>Promise.reject(Error('read failed'))),/read failed/);
 await assert.rejects(bootstrap(()=>null),/未返回结果/);
});

test('an admitted read that fails during shutdown still reports its error and releases the host',async()=>{
 const {shutdown,bootstrap,events}=host();
 const gate=Promise.withResolvers();
 const read=bootstrap(()=>gate.promise);
 const closing=shutdown.start();
 gate.reject(Error('read failed'));
 await assert.rejects(read,/read failed/);
 await closing;
 assert.deepEqual(events,['workspace.shutdown','release','exit 0']);
});
