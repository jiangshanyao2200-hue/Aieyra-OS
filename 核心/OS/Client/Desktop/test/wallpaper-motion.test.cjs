'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createWallpaperMotion,selection}=require('../../../Theme/runtime/wallpaper-motion.cjs');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
test('home starts the one session read before UI imports, extensions do not request it',async()=>{
 const {mountDesktop}=await import('../host/entry.mjs');
 const calls=[],request=Promise.resolve({}),api={bootstrap(){calls.push('read');return request;}};
 await mountDesktop({api,extension:null,location:{href:'file:///home'},workspace:async()=>{
  calls.push('load');return {mountWorkspace(a,p){assert.equal(a,api);assert.equal(p,request);}};
 }});
 await mountDesktop({api,extension:null,location:{href:'file:///home?extension=settings'},settings:async()=>({mountSettings(){calls.push('settings');}})});
 assert.deepEqual(calls,['read','load','settings']);
});
test('home loads the shell and enabled programs together and mounts once with the original draft request',async()=>{
 const {mountWorkspace}=await import('../ui/app.mjs');
 const calls=[],api={},initial=Promise.resolve({}),doc={body:{dataset:{modules:'home,workspace contacts link operations'}},getElementById:()=>null};
 let ready;
 const load={
  shell(){calls.push('shell');return new Promise(resolve=>{ready=resolve;});},
  workspace(){calls.push('workspace');return 'canvas';},
  contacts(){calls.push('contacts');return 'contacts';},
  apps(){calls.push('apps');return 'apps';},
  conversation(){calls.push('conversation');return 'conversation';},
 };
 const mounted=mountWorkspace(api,initial,{doc,load});
 assert.deepEqual(calls,['shell','workspace','contacts','apps','conversation']);
 ready({mountWorkspace(a,p,parts){
  calls.push('mount');
  assert.equal(a,api);assert.equal(p,initial);
  assert.equal(parts.workspaceMod,'canvas');assert.equal(parts.conversationMod,'conversation');
  assert.equal(parts.appsMod,'apps');assert.equal(parts.contactsMod,'contacts');
  assert(!Object.hasOwn(parts,'operationsMod'));assert.equal(parts.browserMod,null);
  assert(parts.hasModule('link')&&!parts.hasModule('settings'));
 }});
 await mounted;assert.deepEqual(calls.slice(5),['mount']);
});
test('a failed enabled program prevents partial desktop setup',async()=>{
 const {mountWorkspace}=await import('../ui/app.mjs');
 const doc={body:{dataset:{modules:'home code'}},getElementById:id=>id==='dock-code'};
 let mounted=false;
 await assert.rejects(mountWorkspace({},Promise.resolve({}),{doc,load:{
  shell:async()=>({mountWorkspace(){mounted=true;}}),
  code:async()=>{throw Error('code unavailable');},
 }}),/code unavailable/);
 assert.equal(mounted,false);
});
test('typing cancels pending motion, a late transfer cannot play, and foreground changes stop playback',async()=>{
 const {setupWallpaperMotion}=await import('../ui/wallpaper-motion.mjs');
 const win=new EventTarget(),doc=new EventTarget(),listeners=[],calls=[];
 let time=0,timer,receive,visibility,played=0,stopped=0;
 Object.assign(win,{navigator:{},setTimeout:fn=>(timer=fn,1),clearTimeout:()=>timer=null,
  MutationObserver:class{constructor(fn){listeners.push(fn);}observe(){}disconnect(){}}});
 const body={dataset:{desktopPage:'home',view:'home'},classList:{contains:k=>k==='has-space-background'}};
 Object.assign(doc,{defaultView:win,body,querySelectorAll:()=>[]});
 const api={onSurfaceVisibility(fn){visibility=fn;},themeLibrary(p){
  calls.push(p.action);
  if(p.action==='motion')return new Promise(resolve=>{receive=()=>resolve({key:p.key,ok:true,bytes:new Uint8Array(2)});});
 }};
 const motion=setupWallpaperMotion(api,doc,{now:()=>time,random:()=>0,play:()=>{played++;return ()=>stopped++;}});
 motion.update({background:'poster',mediaRotation:{background:{mode:'theme',id:'official.bg-sample',digest:'c'.repeat(64)}}});
 time=2600;timer();doc.dispatchEvent(new Event('input'));receive();await new Promise(setImmediate);
 assert.deepEqual(calls,['motion','motion_cancel']);assert.equal(played,0);
 time=5400;timer();receive();await new Promise(setImmediate);assert.equal(played,1);
 body.dataset.view='workspace-module-view';listeners.forEach(fn=>fn([]));
 assert.equal(stopped,1);assert.equal(timer,null);
 body.dataset.view='home';visibility(false);assert.equal(timer,null);
 visibility(true);assert.equal(typeof timer,'function');
 motion.close();assert.equal(timer,null);win.dispatchEvent(new Event('pagehide'));
});
function make(t,variants=2){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-test-motion-'));
 const data=Array.from({length:variants},(_,i)=>{const b=Buffer.alloc(2048,i+1);b.write('ftyp',4);return b;});
 const clips=data.map(b=>({sha:hash(b),size:b.length,width:1280,height:720,fps:24,frames:240,crop:0}));
 const value={background:'selected',mediaRotation:{background:{mode:'random',id:'official.bg-abc123',digest:hash('revision')}}};
 const state={clock:100000000,signedIn:true,active:true,requests:0,downloads:0};
 let logout;
 const client={
  status:()=>({signedIn:state.signedIn}),subscribe:f=>{logout=f;return ()=>{logout=null;};},
  async themeRequest({id,clip,signal}){
   if(!clip){state.requests++;return {id,digest:hash('revision'),source:hash('source'),clips,smooth:state.smooth};}
   state.downloads++;
   if(state.transfer)return await state.transfer(clip,signal);
   return data[clips.findIndex(c=>c.sha===clip.sha)];
  }
 };
 const service=createWallpaperMotion({client,directory,profile:{read:()=>value},active:()=>state.active,now:()=>state.clock,random:()=>.25});
 const ask=options=>service.call({action:'motion',key:selection(value),...options});
 const start=token=>service.call({action:'motion_started',token});
 t.after(()=>{service.close();fs.rmSync(directory,{recursive:true,force:true});});
 return {state,value,ask,start,directory,clips,service,data,logout:()=>logout?.()};
}
test('wallpaper activity requires the committed official revision, account and foreground',async t=>{
 const f=make(t);
 f.state.signedIn=false;assert.ok((await f.ask()).retry);f.state.signedIn=true;
 f.state.active=false;assert.ok((await f.ask()).retry);f.state.active=true;
 f.value.mediaRotation.background.mode='custom';assert.ok((await f.ask()).retry);
 f.value.mediaRotation.background.mode='theme';f.value.mediaRotation.background.digest=hash('old');
 assert.ok((await f.ask()).retry);assert.equal(f.state.requests,1);assert.equal(f.state.downloads,0);
});
test('verified cache, playback receipts, full rounds and no immediate repeats',async t=>{
 const f=make(t,3),seen=[];
 for(let i=0;i<9;i++){
  const payload=await f.ask();assert.ok(payload.bytes);
  const d=hash(payload.bytes);assert.notEqual(d,seen.at(-1));seen.push(d);
  await f.start(payload.token);f.state.clock+=120000;
 }
 assert.equal(f.state.requests,1);assert.equal(f.state.downloads,3);
 for(let i=0;i<9;i+=3)assert.equal(new Set(seen.slice(i,i+3)).size,3);
 const file=path.join(f.directory,'motion-v1',seen[0]+'.mp4');
 fs.writeFileSync(file,Buffer.alloc(2048));
 assert.equal(hash((await f.ask()).bytes),seen[0]);assert.equal(f.state.downloads,4);
});
test('empty listings are remembered, invalid bytes never escape and 503 backs off',async t=>{
 const empty=make(t,0);assert.ok((await empty.ask()).retry);await empty.ask();assert.equal(empty.state.requests,1);
 const f=make(t,1);f.state.transfer=()=>Buffer.alloc(2048);assert.ok((await f.ask()).retry);
 f.state.clock+=92000;f.state.transfer=()=>{throw Object.assign(Error(),{status:503,retryAfterMs:240000});};
 assert.ok((await f.ask()).retry>=240000);
 f.state.clock+=210000;assert.ok((await f.ask()).retry);assert.equal(f.state.downloads,2);
 f.state.clock+=70000;f.state.transfer=null;assert.ok((await f.ask()).bytes);
});
test('one transfer, cancellation, late responses and switching users',async t=>{
 for(const why of ['changed','cancelled','account']){
  const f=make(t,1);let complete,ready;
  const began=new Promise(r=>{ready=r;});
  f.state.transfer=(_,signal)=>new Promise(resolve=>{complete=()=>resolve(f.data[0]);ready(signal);});
  const work=f.ask(),signal=await began;assert.ok((await f.ask()).retry);
  if(why==='changed')f.value.mediaRotation.background.mode='off';
  if(why==='account')f.logout();
  if(why==='cancelled')await f.service.call({action:'motion_cancel'});
  if(why!=='changed')assert.ok(signal.aborted);
  complete();assert.ok((await work).retry);assert.equal(f.state.downloads,1);
 }
});
test('downloads never exceed 6 in an hour with at least 90 seconds between transfers',async t=>{
 const f=make(t,7);
 for(let i=0;i<6;i++){
  const row=await f.ask();assert.ok(row.bytes);await f.start(row.token);
  const next=await f.ask();
  assert.ok(next.bytes&&f.data.slice(0,7).some(b=>hash(b)===hash(next.bytes)));
  assert.equal(f.state.downloads,i+1);
  f.state.clock+=89999;
  assert.ok((await f.ask()).bytes);assert.equal(f.state.downloads,i+1);
  f.state.clock+=1001;
 }
 assert.ok((await f.ask()).bytes);assert.equal(f.state.downloads,6);
 f.state.clock+=3600000;assert.ok((await f.ask()).bytes);assert.equal(f.state.downloads,7);
});
test('visible wallpaper is scheduled promptly with a bounded cooldown and fades finish before EOF',async()=>{
 const {motionPolicy,frameOpacity}=await import('../ui/wallpaper-motion.mjs');
 for(const rng of [0,.6,.99999]){
  const rules=motionPolicy(()=>rng);
  assert.ok(rules.initial()>=2000&&rules.initial()<=4500);
  assert.ok(rules.cooldown()>=24000&&rules.cooldown()<=46000);
 }
 assert.equal(frameOpacity(0,10),0);assert.equal(frameOpacity(1,10),1);
 assert.equal(frameOpacity(8,10),1);assert.equal(frameOpacity(.36,10),1);assert.equal(frameOpacity(9,10),1);assert.ok(frameOpacity(9.6,10)<1);assert.equal(frameOpacity(9.95,10),0);
});
test('only balanced, genuinely black margins qualify for the opening crop',async()=>{
 const {letterbox}=await import('../ui/wallpaper-motion.mjs');
 const data=new Uint8Array(96*180*4).fill(95);
 assert.equal(letterbox(data,96,180),0);
 data.fill(0,0,96*13*4);assert.equal(letterbox(data,96,180),0);
 data.fill(0,96*167*4);assert.equal(letterbox(data,96,180),14);
 data.fill(0);assert.equal(letterbox(data,96,180),0);
});

test('prefer the marked cut and reuse it when downloads are restricted or offline',async t=>{
 const f=make(t,2);
 f.clips[1].preferred=true;
 const offline=service=>service.call({action:'motion',key:selection(f.value),cacheOnly:true});
 assert.ok((await offline(f.service)).retry);
 assert.equal(f.state.requests,0);
 const first=await f.ask();
 assert.equal(hash(first.bytes),f.clips[1].sha);
 await f.start(first.token);
 assert.equal(hash((await offline(f.service)).bytes),f.clips[1].sha);
 assert.equal(f.state.downloads,1);
 f.service.close();
 const restored=createWallpaperMotion({client:{status:()=>({signedIn:true}),themeRequest:()=>assert.fail('must stay offline')},
  directory:f.directory,profile:{read:()=>f.value},now:()=>f.state.clock});
 t.after(()=>restored.close());
 assert.equal(hash((await offline(restored)).bytes),f.clips[1].sha);
 f.value.mediaRotation.background.digest=hash('other');
 assert.ok((await offline(restored)).retry);
 f.value.mediaRotation.background.digest=hash('revision');
 fs.writeFileSync(path.join(f.directory,'motion-v1',f.clips[1].sha+'.mp4'),Buffer.alloc(2048));
 assert.ok((await offline(restored)).retry);
});
test('unavailable next variant uses the previous verified copy within the transfer cooldown',async t=>{
 const f=make(t,2),first=await f.ask();await f.start(first.token);
 const second=await f.ask();assert.equal(hash(first.bytes),hash(second.bytes));
 assert.equal(f.state.downloads,1);
});

test('wallpaper keeps original pixel grid, respects chosen blur and does not overrun profile storage',async()=>{
 const {paintBackground}=await import('../ui/background.mjs');
 const vars=new Map(),body={style:{setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)},classList:{toggle(){}}};
 paintBackground(body,{background:'local',backgroundBlur:0});
 assert.equal(vars.get('--space-bleed'),'0px');assert.equal(vars.get('--space-film-blur'),'none');
 paintBackground(body,{background:'local',backgroundBlur:5.5,backgroundOpacity:.22});
 assert.equal(vars.get('--space-bleed'),'-11px');assert.equal(vars.get('--space-still-filter'),'blur(5.5px)');
 assert.equal(vars.get('--space-film-blur'),'blur(5.5px)');assert.equal(vars.get('--space-video-filter'),'none');
 assert.equal(vars.get('--space-veil'),'0.22');
 for(const [value,expected] of [[0,'0'],['.74','0.74'],[9,'1'],[-1,'0'],['invalid','0']]){
  paintBackground(body,{background:'local',backgroundBlur:0,backgroundOpacity:value});
  assert.equal(vars.get('--space-veil'),expected);
  assert.equal(vars.get('--space-still-filter'),'none');
 }
 paintBackground(body,{background:'',backgroundBlur:0});
 assert.equal(vars.has('--space-background'),false);
 assert.equal(vars.get('--space-veil'),'0');
 const {imageDecoder,backgroundJPEG}=require('../../../Theme/runtime/official-library.cjs');
 const calls=[];
 const native={isEmpty:()=>false,getSize:()=>({width:1920,height:1080}),resize:()=>assert.fail('avoid resampling'),toJPEG:q=>{calls.push(q);return Buffer.alloc(q>82?2000001:2048);}};
 const decode=imageDecoder({createFromBuffer:()=>native});
 const value=decode(Buffer.alloc(1),{category:'background',width:1920,height:1080});
 assert.deepEqual(calls,[89,82]);assert.ok(value.startsWith('data:image/jpeg;base64,')&&value.length<2800000);
 assert.throws(()=>backgroundJPEG({toJPEG:()=>Buffer.alloc(2000001)}));
});

function alternate(f,patch={}){
 const cut=f.clips[0],data=Buffer.from(f.data[0]);data[0]=42;
 const alt={...cut,sha:hash(data),fps:48,frames:480,...patch};
 f.state.smooth={[cut.sha]:alt};
 f.state.transfer=c=>c.sha===alt.sha?data:f.data[f.clips.findIndex(x=>x.sha===c.sha)];
 return alt;
}
test('48 fps takes one slot, uses one transfer and replays from a verified disk cache',async t=>{
 const f=make(t),alt=alternate(f),row=await f.ask({smooth:true});
 assert.equal(row.fps,48);assert.equal(hash(row.bytes),alt.sha);await f.start(row.token);
 assert.equal((await f.ask({smooth:true,cacheOnly:true})).fps,48);
 assert.ok((await f.ask({cacheOnly:true})).retry);
 assert.equal(f.state.downloads,1);
 f.state.clock+=92000;
 assert.equal(hash((await f.ask({smooth:true})).bytes),f.clips[1].sha);
});
test('optional alternates cannot break or replace a usable native cut',async t=>{
 for(const patch of [{fps:60},{frames:240},{size:2253},{sha:'x'},{crop:100},{width:1920},{height:1280}]){
  const f=make(t,1);alternate(f,patch);
  assert.equal(hash((await f.ask({smooth:true})).bytes),f.clips[0].sha);
 }
 const f=make(t,1);alternate(f);
 assert.equal((await f.ask()).fps,24);
 f.state.clock+=120000;
 assert.equal((await f.ask({smooth:true})).fps,24);assert.equal(f.state.downloads,1);
});
test('broken smooth media falls back next time without a second transfer in the same attempt',async t=>{
 for(const status of [404,0]){
  const f=make(t,1),alt=alternate(f);
  f.state.transfer=c=>{
   if(c.sha!==alt.sha)return f.data[0];
   if(status)throw Object.assign(Error(),{status});
   return Buffer.alloc(2048);
  };
  assert.ok((await f.ask({smooth:true})).retry);
  assert.equal(f.state.downloads,1);
  f.state.clock+=91000;
  assert.equal((await f.ask({smooth:true})).fps,24);
  assert.equal(f.state.downloads,2);
 }
});
test('restarting a single-slot film skips the network only until the original listing expires',async t=>{
 const f=make(t,1),alt=alternate(f);await f.ask({smooth:true});f.service.close();
 let reads=0;
 const restored=createWallpaperMotion({client:{status:()=>({signedIn:true}),themeRequest:()=>{reads++;throw Error();}},
  directory:f.directory,profile:{read:()=>f.value},now:()=>f.state.clock});
 t.after(()=>restored.close());
 const ask=p=>restored.call({action:'motion',key:selection(f.value),smooth:true,...p});
 assert.equal(hash((await ask()).bytes),alt.sha);
 assert.ok((await ask({cacheOnly:true,smooth:false})).retry);assert.equal(reads,0);
 f.state.clock+=6*3600000;
 assert.equal((await ask()).fps,48);assert.equal(reads,1);
 f.state.clock+=7*86400000;
 assert.ok((await ask({cacheOnly:true})).retry);
});
test('rolling 24 MiB cap survives restarts, accounts for old attempts and prefers a fitting cut',async t=>{
 for(const remaining of [0,2048]){
  const f=make(t,1),dir=path.join(f.directory,'motion-v1'),at=f.state.clock-100000;
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'transfers.json'),JSON.stringify([at,at,{at,size:8*1024*1024-remaining}]));
  alternate(f,{size:2210});
  const result=await f.ask({smooth:true});
  if(remaining)assert.equal(result.fps,24);
  else{
   assert.ok(result.retry>=3500000);assert.equal(f.state.downloads,0);
   f.state.clock+=3500000;
   assert.equal((await f.ask()).fps,24);
  }
  assert.equal(f.state.downloads,1);
 }
});
test('network restrictions and decoder pressure are independent and temporary',async()=>{
 const {setupWallpaperMotion}=await import('../ui/wallpaper-motion.mjs');
 const win=new EventTarget(),doc=new EventTarget(),requests=[],connection={saveData:true};
 let time=0,timer,finish,pressure;
 Object.assign(win,{navigator:{connection},HTMLVideoElement:class{requestVideoFrameCallback(){}},
  setTimeout:fn=>(timer=fn,1),clearTimeout:()=>timer=null,MutationObserver:class{observe(){}disconnect(){}}});
 const body={dataset:{desktopPage:'home'},classList:{contains:k=>k==='has-space-background'}};
 Object.assign(doc,{defaultView:win,body,querySelectorAll:()=>[]});
 const motion=setupWallpaperMotion({themeLibrary(p){
  requests.push(p);return {key:p.key,ok:true,fps:p.smooth?48:24,bytes:new Uint8Array(4)};
 }},doc,{now:()=>time,play:(_d,_p,_begin,end,slow)=>{finish=end;pressure=slow;return ()=>{};}});
 motion.update({background:'poster',mediaRotation:{background:{mode:'theme',id:'official.bg-sample',digest:'c'.repeat(64)}}});
 const next=async delta=>{time+=delta;timer();await new Promise(setImmediate);return requests.at(-1);};
 assert.ok((await next(5000)).cacheOnly);assert.equal(requests.at(-1).smooth,true);
 pressure();finish(true);connection.saveData=false;
 assert.equal((await next(60000)).smooth,false);assert.equal(requests.at(-1).cacheOnly,false);finish(true);
 assert.equal((await next(1800000)).smooth,true);finish(true);
 win.navigator.deviceMemory=2;connection.effectiveType='3g';
 assert.equal((await next(60000)).smooth,false);assert.ok(requests.at(-1).cacheOnly);
 motion.close();win.dispatchEvent(new Event('pagehide'));
});

test('a struggling player drops sharpening first and reports sustained 48 fps overload only once',async()=>{
 const {playOnce}=await import('../ui/wallpaper-motion.mjs');
 let stats={totalVideoFrames:30,droppedVideoFrames:0},signals=0;
 const win={navigator:{},URL:{createObjectURL(){},revokeObjectURL(){}},Blob,setTimeout(){},clearTimeout(){}};
 const video={style:{},readyState:4,duration:10,currentTime:.7,clientWidth:1280,clientHeight:720,
  getVideoPlaybackQuality:()=>stats,requestVideoFrameCallback(){},cancelVideoFrameCallback(){},
  play:async()=>{},pause(){},load(){},removeAttribute(){}};
 const div={style:{},append(){},setAttribute(){},remove(){}};
 const doc={defaultView:win,body:{prepend(){}},createElement:tag=>({video,div,canvas:{getContext:()=>null}}[tag])};
 const stop=playOnce(doc,{bytes:new Uint8Array(1),fps:48},()=>{},()=>{},()=>signals++);
 video.ontimeupdate();assert.match(video.style.filter,/space-video-filter/);
 const sample=lost=>{
  stats={totalVideoFrames:stats.totalVideoFrames+30,droppedVideoFrames:stats.droppedVideoFrames+lost};
  video.currentTime+=.625;video.ontimeupdate();
 };
 sample(1);assert.match(video.style.filter,/space-video-filter/);
 sample(2);assert.equal(video.style.filter,'none');assert.equal(signals,0);
 sample(2);sample(2);assert.equal(signals,1);stop();
});

// NetworkInformation can dispatch change for bandwidth or RTT alone. Drive
// only the wallpaper timer so accidental rescheduling is observable.
async function motionFixture(t,{limited=false,request}={}){
 const {setupWallpaperMotion}=await import('../ui/wallpaper-motion.mjs');
 const connection=Object.assign(new EventTarget(),{effectiveType:limited?'3g':'4g',downlink:7});
 const win=new EventTarget(),doc=new EventTarget(),calls=[],plays=[];
 let clock=0,job,visibility,stops=0;
 Object.assign(win,{navigator:{connection,onLine:true},MutationObserver:class{observe(){}disconnect(){}},
  setTimeout(fn,delay){assert(!job);return job={fn,at:clock+delay};},
  clearTimeout(id){if(job===id)job=null;}
 });
 Object.assign(doc,{defaultView:win,body:{dataset:{desktopPage:'home',view:'home'},
  classList:{contains:k=>k==='has-space-background'}},querySelectorAll:()=>[]});
 const controller=setupWallpaperMotion({
  onSurfaceVisibility(fn){visibility=fn;},
  themeLibrary(p){calls.push({...p,at:clock});if(p.action==='motion')return request?.(p)??clip(p);}
 },doc,{random:()=>.4,now:()=>clock,play(_doc,payload,started){
  plays.push(payload.key);started();return ()=>stops++;
 }});
 function clip(p){return {ok:true,key:p.key,token:'receipt',bytes:new Uint8Array(8)};}
 function choose(id){controller.update({background:'still',mediaRotation:{background:{
  mode:'theme',id:'official.bg-'+id,digest:'a'.repeat(64)}}});}
 choose('one');
 t.after(()=>{controller.close();win.dispatchEvent(new Event('pagehide'));});
 async function advance(ms){
  const end=clock+ms;
  while(job&&job.at<=end){clock=job.at;const {fn}=job;job=null;fn();await new Promise(setImmediate);}
  clock=end;
 }
 function change(patch){Object.assign(connection,patch);connection.dispatchEvent(new Event('change'));}
 return {calls,plays,advance,change,choose,visibility,clip,stops:()=>stops};
}

test('bandwidth updates within the same policy neither starve the first film nor bypass host retry',async t=>{
 const f=await motionFixture(t,{request:()=>({ok:true,retry:90000})});
 for(let i=0;i<10;i++){await f.advance(1000);f.change({downlink:5+i/10});}
 assert.deepEqual(f.calls.map(c=>c.at),[3000]);
 for(let i=0;i<5;i++){await f.advance(6000);f.change({rtt:100+i*10});}
 assert.equal(f.calls.length,1);
 await f.advance(53000);assert.deepEqual(f.calls.map(c=>c.at),[3000,93000]);
});

test('restricted network fluctuations preserve a cache-only wallpaper read and its first frame',async t=>{
 let finish;
 const f=await motionFixture(t,{limited:true,request:p=>new Promise(resolve=>{finish=()=>resolve(f.clip(p));})});
 await f.advance(3000);assert.equal(f.calls[0].cacheOnly,true);
 f.change({effectiveType:'2g'});f.change({saveData:true});finish();await new Promise(setImmediate);
 assert.deepEqual(f.calls.map(c=>c.action),['motion','motion_started']);
 assert.equal(f.plays.length,1);
 f.visibility(false);assert.equal(f.stops(),1);
 await f.advance(100000);assert.equal(f.calls.length,2);
});

test('a cache miss after reconnect uses the normal idle delay, a late hit still plays once',async t=>{
 for(const hit of [true,false]){
  let finish;
  const f=await motionFixture(t,{limited:true,request:p=>p.cacheOnly?new Promise(resolve=>{
   finish=()=>resolve(hit?f.clip(p):{ok:true,retry:30000});
  }):undefined});
  await f.advance(3000);f.change({effectiveType:'4g'});finish();await new Promise(setImmediate);
  await f.advance(2999);assert.equal(f.calls.filter(c=>c.action==='motion').length,1);
  await f.advance(1);
  assert.deepEqual(f.calls.filter(c=>c.action==='motion').map(c=>c.cacheOnly),hit?[true]:[true,false]);
  assert.equal(f.plays.length,1);
 }
});

test('a real network downgrade cancels once; stale bytes cannot start after changing wallpaper or hiding',async t=>{
 const releases=[];
 const f=await motionFixture(t,{request:p=>new Promise(resolve=>releases.push(()=>resolve(f.clip(p))))});
 await f.advance(3000);f.change({saveData:true});f.change({effectiveType:'3g'});
 assert.deepEqual(f.calls.map(c=>c.action),['motion','motion_cancel']);
 await f.advance(3000);assert.equal(f.calls.at(-1).cacheOnly,true);
 f.choose('two');await f.advance(3000);f.visibility(false);
 for(const release of releases.reverse())release();
 await new Promise(setImmediate);await f.advance(60000);
 assert.equal(f.plays.length,0);assert.equal(f.calls.filter(c=>c.action==='motion_cancel').length,3);
 f.visibility(true);await f.advance(3000);releases.at(-1)();await new Promise(setImmediate);
 assert.equal(f.plays.length,1);assert.match(f.plays[0],/^official\.bg-two\//);
});

test('cached 24fps and 48fps encodings for the same slot never crash chosen()/fallback() after restart',async t=>{
 const f=make(t,1),alt=alternate(f);
 const first=await f.ask({smooth:true});
 assert.equal(first.fps,48);
 await f.start(first.token);
 // Also cache the 24fps cut for the same slot by dropping smooth.
 f.state.clock+=92000;
 f.state.transfer=c=>c.sha===f.clips[0].sha?f.data[0]:alt;
 // Force download of 24fps cut by opening a fresh service that asks smooth:false.
 f.service.close();
 const secondService=createWallpaperMotion({client:{
  status:()=>({signedIn:true}),
  async themeRequest({id,clip}){
   if(!clip)return {id,digest:hash('revision'),source:hash('source'),clips:f.clips,smooth:f.state.smooth};
   return f.data[0];
  }
 },directory:f.directory,profile:{read:()=>f.value},now:()=>f.state.clock,random:()=>0});
 t.after(()=>secondService.close());
 const r24=await secondService.call({action:'motion',key:selection(f.value),smooth:false});
 assert.equal(r24.fps,24);
 secondService.close();

 // Restart offline with both 48fps and 24fps entries in recent.json sharing the same slot.
 const offline=createWallpaperMotion({client:{
  status:()=>({signedIn:true}),themeRequest:()=>assert.fail('must stay offline')
 },directory:f.directory,profile:{read:()=>f.value},now:()=>f.state.clock,random:()=>0});
 t.after(()=>offline.close());
 const p1=await offline.call({action:'motion',key:selection(f.value),smooth:true,cacheOnly:true});
 assert.ok(p1.bytes);
 await offline.call({action:'motion_started',token:p1.token});
 const p2=await offline.call({action:'motion',key:selection(f.value),smooth:true,cacheOnly:true});
 assert.ok(p2.bytes,'second cacheOnly replay for single slot with dual fps encodings must not throw TypeError');
});

test('wallpaper-motion refuses symlinked/junctioned cache directory without creating motion-v1 inside target',async t=>{
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-motion-outer-'));
 const target=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-motion-target-'));
 t.after(()=>{fs.rmSync(outer,{recursive:true,force:true});fs.rmSync(target,{recursive:true,force:true});});
 const linked=path.join(outer,'cache-link');
 fs.symlinkSync(target,linked,process.platform==='win32'?'junction':'dir');
 const data=Buffer.alloc(2048,7);data.write('ftyp',4);
 const clip={sha:hash(data),size:data.length,width:1280,height:720,fps:24,frames:240,crop:0};
 const value={background:'selected',mediaRotation:{background:{mode:'theme',id:'official.bg-link',digest:hash('rev')}}};
 const svc=createWallpaperMotion({
  client:{
   status:()=>({signedIn:true}),
   async themeRequest({id,clip:req}){return req?data:{id,digest:hash('rev'),source:hash('src'),clips:[clip]};}
  },
  directory:linked,profile:{read:()=>value},now:()=>100000000
 });
 t.after(()=>svc.close());
 await svc.call({action:'motion',key:selection(value)});
 assert.deepEqual(fs.readdirSync(target),[],'must not create motion-v1 or write files through symlink/junction');
});
