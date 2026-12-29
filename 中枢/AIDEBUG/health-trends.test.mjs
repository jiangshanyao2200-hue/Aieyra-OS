import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {readHealthTrends} from './health-trends.mjs';

const now=Date.parse('2026-12-26T10:00:00Z'),windowMs=900_000;
const iso=at=>new Date(at).toISOString();
function profile(t,unified=false){
 const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'hub-trends-'));
 t.after(()=>fs.rmSync(profileDir,{recursive:true,force:true}));
 if(unified)fs.writeFileSync(path.join(profileDir,'.aieyra-userdata.json'),JSON.stringify({
  schema:'aieyra.user-data/1',id:'b'.repeat(32),state:'ready',config:'Config/config.json',
 }));
 const conversations=path.join(profileDir,unified?'Sessions':'','conversations');
 const tasks=path.join(profileDir,unified?'Sessions/tasks':'matrix','os-tasks');
 const file=path.join(conversations,'usage.jsonl');
 fs.mkdirSync(conversations,{recursive:true});
 function write(rows,target=file){
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,rows.map(usage=>JSON.stringify({session:'PRIVATE-ID',role:'PRIVATE-ROLE',usage})).join('\n')+'\n');
 }
 return {profileDir,tasks,file,write,read:(time=now)=>readHealthTrends({profileDir,now:time})};
}

function rows(values=[400,700,1000,1300],count=6){
 return values.flatMap((ms,i)=>Array.from({length:count},(_,j)=>({
  at:iso(now-(4-i)*windowMs+60_000+j*30_000),kind:'model',attempt:1,
  host:'PRIVATE-HOST',model:'PRIVATE-MODEL',outcome:'succeeded',
  timing:{first_byte_ms:ms},duration_ms:ms+500,
 })));
}

test('projects one window of comparable first-byte medians only after the holdout agrees',t=>{
 const p=profile(t);
 const samples=rows();
 samples[0].at=samples[0].at.replace('.000Z','.000000123Z');
 samples[4].timing.first_byte_ms=50_000;
 samples[4].duration_ms=60_000;
 p.write(samples.reverse());
 const result=p.read(),item=result.alerts[0];
 assert.equal(result.state,'watch');
 assert.equal(item.nodeId,'core.provider');
 assert.equal(item.metric,'firstByteMs');
 assert.deepEqual(item.windows.map(w=>w.value),[400,700,1000,1300]);
 assert.equal(item.confidence,'limited');
 assert.match(item.basis,/6、6、6、6/);
 assert.match(item.verify,/请求记录/);
 assert.equal(item.forecast.horizonMs,windowMs);
 assert.equal(item.forecast.until,now+windowMs);
 assert.equal(item.forecast.backtestError,0);
 assert(item.forecast.low<=1600&&item.forecast.high>=1600);
 assert(!JSON.stringify(result).includes('PRIVATE'));
});

test('counts terminal failure and stream errors once, ignoring cancellation, unknown outcomes and retry rows',t=>{
 const p=profile(t,true);
 const samples=rows([200,200,200,200],20);
 for(let i=0;i<samples.length;i++){
  if(i%20<2*Math.floor(i/20))samples[i].outcome=i%2?'failed':'stream_error';
 }
 const noise=['retried','unknown','cancelled'].map((outcome,i)=>({...samples[0],at:iso(now-1000-i),outcome}));
 noise.push({...samples[0],kind:'model:retry:http_429',outcome:'failed',at:iso(now-5000)});
 p.write([...samples,...noise],path.join(p.tasks,'task-1','usage.jsonl'));
 p.write(rows(),path.join(p.profileDir,'conversations','usage.jsonl'));
 const result=p.read();
 assert.equal(result.coverage.files,1,'only the declared profile layout is used');
 assert.equal(result.alerts.length,1);
 const item=result.alerts[0];
 assert.equal(item.scope,'task');
 assert.equal(item.metric,'failureRate');
 assert.deepEqual(item.windows.map(w=>[w.samples,w.failures,w.value]),[[20,0,0],[20,2,10],[20,4,20],[20,6,30]]);
 assert(item.forecast.low<=40&&item.forecast.high>=40);
 assert.equal(item.unit,'%');
});

test('isolated spikes, recovery, plateaus, erratic slopes and noisy windows do not create a forecast',t=>{
 const p=profile(t);
 for(const values of [[500,500,500,5000],[500,500,5000,500],[500,500,500,500]]){
  p.write(rows(values));
  assert.equal(p.read().state,'steady');
  assert.deepEqual(p.read().alerts,[]);
 }
 for(const values of [[500,500,1200,1200],[500,650,1000,2400],[500,800,1100,1650]]){
  p.write(rows(values));
  const item=p.read().alerts[0];
  assert.equal(item.state,'watch');
  assert.equal(item.forecast,null);
 }
 const noisy=rows([800,1100,1400,1700]);
 for(let i=0;i<noisy.length;i++)noisy[i].timing.first_byte_ms+=i%2?450:-450;
 p.write(noisy);
 assert.equal(p.read().alerts[0].forecast,null);
});

test('traffic and input-size shifts keep measured warnings but suppress forward projections',t=>{
 const p=profile(t);
 for(const samples of [
  rows().map((row,i)=>({...row,input_tokens:i<12?500:9000})),
  rows().map((row,i)=>({...row,input_tokens:i<12?undefined:9000})),
  [...rows().slice(0,18),...rows(undefined,24).slice(-24)],
 ]){
  p.write(samples);
  const item=p.read().alerts[0];
  assert.equal(item.forecast,null);
  assert.equal(item.confidence,'descriptive');
  assert(!JSON.stringify(item).includes('inputSize'));
 }
 p.write(rows().map((row,i)=>({...row,input_tokens:1000+i})));
 assert(p.read().alerts[0].forecast);
});

test('future, stale, duplicate, too sparse, incompatible and unmeasured samples provide no comparable series',t=>{
 const p=profile(t);
 p.write(rows());
 const stale=p.read(now+4*windowMs),future=p.read(now-4*windowMs);
 assert.equal(stale.coverage.stale,24);
 assert.equal(future.coverage.future,24);
 assert.equal(stale.state,'insufficient');
 assert.equal(future.state,'insufficient');
 for(const samples of [
  rows(undefined,4),rows().slice(6),rows().map((x,i)=>({...x,model:'route-'+(i%2)})),
  rows().map((x,i)=>({...x,host:'host-'+(i%2)})),
  rows().map((x,i)=>({...x,kind:i%2?'model':'iris_chat'})),
  rows().map((x,i)=>({...x,adapter:{base:'adapter-'+(i%2)}})),
  rows().map(x=>({...x,host:undefined})),rows().map(x=>({...x,attempt:2})),
  rows().map(x=>({...x,duration_ms:10})),rows().map(x=>({...x,timing:{first_byte_ms:'42'}})),
  rows().map((x,i)=>({...x,at:iso(now-(4-Math.floor(i/6))*windowMs+1+i)})),
  rows(undefined,1).flatMap(row=>Array(20).fill(row)),
 ]){
  p.write(samples);
  const result=p.read();
  assert.equal(result.state,'insufficient');
  assert.deepEqual(result.series,[]);
  assert.deepEqual(result.alerts,[]);
 }
});

test('rejects undeclared, redirected, linked or malformed sources without falling back to another profile',t=>{
 const active=profile(t),empty=profile(t);
 active.write(rows());
 assert.equal(active.read().state,'watch');
 assert.equal(empty.read().state,'unavailable');
 for(const profileDir of [undefined,'','relative','//invalid-host/share',active.profileDir+path.sep+'..']){
  assert.equal(readHealthTrends({profileDir,now}).state,'unavailable');
 }
 fs.linkSync(active.file,empty.file);
 assert.equal(empty.read().state,'unavailable');
 fs.unlinkSync(empty.file);
 fs.rmdirSync(path.dirname(empty.file));
 fs.symlinkSync(path.dirname(active.file),path.dirname(empty.file),process.platform==='win32'?'junction':'dir');
 assert.equal(empty.read().state,'unavailable');
 fs.writeFileSync(path.join(active.profileDir,'.aieyra-userdata.json'),'{bad marker');
 assert.equal(active.read().state,'unavailable');
});

test('limits disclosure to five alerts, refuses a partially covered baseline and tolerates incomplete appends',t=>{
 const p=profile(t);
 const groups=Array.from({length:8},(_,i)=>rows().map(x=>({...x,model:'PRIVATE-'+i}))).flat();
 p.write(groups);
 fs.appendFileSync(p.file,'{"usage":{"at":"PRIVATE');
 const result=p.read();
 assert.equal(result.series.length,8);
 assert.equal(result.alerts.length,5);
 assert.equal(new Set(result.alerts.map(a=>a.route)).size,5);
 assert(!JSON.stringify(result).includes('PRIVATE'));
 fs.writeFileSync(p.file,'\n'.repeat(500)+'x'.repeat(140_000)+'\n');
 fs.appendFileSync(p.file,rows().map(usage=>JSON.stringify({usage})).join('\n'));
 assert.equal(p.read().state,'insufficient','clipped oldest window is not a fair baseline');
});

test('bounded reads on many oversized files and short rows, including a complete hour in the tail',t=>{
 const p=profile(t);
 const filler='{}\n'.repeat(50_000);
 const active=Array.from({length:10},(_,i)=>rows().map(x=>({...x,model:'PRIVATE-'+i}))).flat();
 const recent=[{at:iso(now-5*windowMs)},...active].map(usage=>JSON.stringify({usage})).join('\n');
 fs.writeFileSync(p.file,filler+recent);
 for(let i=0;i<24;i++){
  const sub=path.join(p.tasks,'task-'+i);
  fs.mkdirSync(sub,{recursive:true});
  fs.writeFileSync(path.join(sub,'usage.jsonl'),filler+recent);
 }
 let bytes=0,opens=0;
 const original=fs.readSync,open=fs.openSync;
 t.mock.method(fs,'readSync',(...args)=>{const n=original(...args);bytes+=n;return n;});
 t.mock.method(fs,'openSync',(target,...args)=>{
  assert.equal(path.basename(target),'usage.jsonl');
  opens++;
  return open(target,...args);
 });
 const start=performance.now(),result=p.read(),elapsed=performance.now()-start;
 assert.equal(result.state,'watch');
 assert.equal(opens,4);
 assert.equal(result.coverage.files,4);
 assert.equal(result.coverage.eligible,960);
 assert.equal(result.series.length,10);
 assert.equal(result.alerts.length,5);
 assert.equal(result.coverage.limited,true);
 assert(result.coverage.rows<=4*256);
 assert.equal(result.coverage.bytesRead,bytes);
 assert.equal(bytes,4*128*1024);
 t.diagnostic('Synthetic upper-bound read '+bytes+' bytes, '+result.coverage.rows+' rows in '+elapsed.toFixed(2)+' ms');
});
