import test from 'node:test';
import assert from 'node:assert/strict';
import {renderNodeVisualizer} from './visualizers.mjs';

const NOW=1_760_000_000_000;

function makeDoc(){
 class El{
  constructor(tag){
   this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};
   this.className='';this.textContent='';this.hidden=false;this.title='';
   this.style={setProperty(){}};
  }
  append(...ns){for(const n of ns){if(typeof n==='string')this.textContent+=n;else this.children.push(n);}}
  replaceChildren(...ns){this.children=[];this.append(...ns);}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
  get firstElementChild(){return this.children[0]||null;}
  get lastElementChild(){return this.children.at(-1)||null;}
  querySelectorAll(sel){
   const out=[];
   const walk=n=>{for(const c of n.children){if(c.tagName===sel.toUpperCase())out.push(c);walk(c);}};
   walk(this);return out;
  }
  allTags(){
   const out=[];
   const walk=n=>{for(const c of n.children){out.push(c.tagName.toLowerCase());walk(c);}};
   walk(this);return out;
  }
  text(){return [this.textContent,...this.children.map(c=>c.text())].filter(Boolean).join(' | ');}
 }
 return {
  body:{classList:{contains:()=>false}},
  defaultView:{matchMedia:()=>({matches:false}),getComputedStyle:()=>({fontSize:'13px'}),devicePixelRatio:1},
  getElementById:()=>null,
  createElement:t=>new El(t),
  createElementNS:(_ns,t)=>new El(t)
 };
}

test('office visualizer distinguishes expired, offline, seat-error, fresh online, and missing states',()=>{
 const doc=makeDoc();

 // 1) Expired 25m link snapshot must NEVER pretend green online!
 const staleRes=renderNodeVisualizer(doc,{id:'link.presence'},{
  now:NOW,
  hubActivity:{
   stale:true,
   link:{office:'online',observedAt:new Date(NOW-1_500_000).toISOString(),seats:[{id:'executor',state:'working'}]},
   service:{label:'办公室',state:'pass'}
  }
 });
 const staleTone=staleRes.view.children[0].children[1].dataset.tone;
 assert.equal(staleTone,'watch');
 assert.match(staleRes.view.text(),/采样已过期/);
 assert(!staleRes.view.text().includes('| 在线 |'),'expired link must not display live online');

 // 2) Fresh online with an error seat MUST surface bad alert!
 const badSeat=renderNodeVisualizer(doc,{id:'link.presence'},{
  now:NOW,
  hubActivity:{
   link:{office:'online',observedAt:new Date(NOW-5_000).toISOString(),seats:[{id:'executor',state:'error'},{id:'browser',state:'idle'}]},
   service:{label:'办公室',state:'pass'}
  }
 });
 assert.equal(badSeat.view.children[0].children[1].dataset.tone,'bad');
 assert.match(badSeat.view.text(),/席位异常（1）/);

 // 3) Fresh offline MUST be bad (never downgraded to watch)
 const offlineRes=renderNodeVisualizer(doc,{id:'link.presence'},{
  now:NOW,
  hubActivity:{link:{office:'offline',observedAt:new Date(NOW-4_000).toISOString(),seats:[]},service:{label:'办公室',state:'fail'}}
 });
 assert.equal(offlineRes.view.children[0].children[1].dataset.tone,'bad');
 assert.match(offlineRes.view.text(),/办公室离线/);

 // 4) Fresh healthy online shows freshness timestamp
 const okRes=renderNodeVisualizer(doc,{id:'link.presence'},{
  now:NOW,
  hubActivity:{link:{office:'online',observedAt:new Date(NOW-6_000).toISOString(),seats:[{id:'executor',state:'working'}]},service:{label:'办公室',state:'pass'}}
 });
 assert.equal(okRes.view.children[0].children[1].dataset.tone,'good');
 assert.match(okRes.view.text(),/在线.*秒前/);

 // 5) Missing snapshot explicitly reports 缺测
 const missingRes=renderNodeVisualizer(doc,{id:'link.presence'},{now:NOW,hubActivity:{}});
 assert.match(missingRes.view.text(),/缺测/);
 for(const tag of ['button','a','details','summary','select']){
  assert(!okRes.view.allTags().includes(tag),'read-only visualizer must not contain '+tag);
 }
});

test('linkDetail visualizer detects expired observedAt and perception blocking anomalies',()=>{
 const doc=makeDoc();

 // 1) Expired observedAt cannot pretend fresh green
 const expired=renderNodeVisualizer(doc,{id:'link.sharing'},{
  now:NOW,
  linkView:{office:'online',observedAt:new Date(NOW-1_500_000).toISOString(),tasks:2,reservations:1,issues:0}
 });
 assert.equal(expired.view.children[0].children[1].dataset.tone,'watch');
 assert.match(expired.view.text(),/采样已过期/);

 // 2) Fresh expiredWithWork blocking MUST surface bad tone!
 const blocked=renderNodeVisualizer(doc,{id:'link.sharing'},{
  now:NOW,
  linkView:{
   office:'online',observedAt:new Date(NOW-5_000).toISOString(),
   tasks:2,reservations:1,issues:0,
   perception:{blocking:{tasks:1,expiredWithWork:1,staleAck:2}}
  }
 });
 assert.equal(blocked.view.children[0].children[1].dataset.tone,'bad');
 assert.match(blocked.view.text(),/持活任务失联（1）/);

 // 3) Isolated mode stays honest
 const iso=renderNodeVisualizer(doc,{id:'link.channel'},{now:NOW,linkView:{isolated:true}});
 assert.match(iso.view.text(),/隔离窗口/);
});

test('studio and core/tasks visualizers separate fresh, expired, and missing snapshots',()=>{
 const doc=makeDoc();

 // 1) Studio: 25m expired failure downgraded from fresh bad to watch with expiry stamp
 const expFail=renderNodeVisualizer(doc,{id:'workspace.canvas'},{
  now:NOW,
  hubActivity:{orders:{state:'失败',active:0,waiting:0,failedAt:NOW-1_500_000}}
 });
 assert.equal(expFail.view.children[0].children[1].dataset.tone,'watch');
 assert.match(expFail.view.text(),/上次失败.*已过期/);

 // 2) Studio: fresh failure stays bad!
 const freshFail=renderNodeVisualizer(doc,{id:'workspace.canvas'},{
  now:NOW,
  hubActivity:{orders:{state:'失败',active:0,waiting:0,failedAt:NOW-15_000}}
 });
 assert.equal(freshFail.view.children[0].children[1].dataset.tone,'bad');
 assert.match(freshFail.view.text(),/上次失败.*秒前/);

 // 3) os.tasks: expired task snapshot cannot show live running counts!
 const expTasks=renderNodeVisualizer(doc,{id:'os.tasks'},{
  now:NOW,
  hubActivity:{stale:true,taskSampledAt:NOW-1_500_000,running:true,tasks:{running:2,queued:1,cancelling:0}}
 });
 assert.match(expTasks.view.text(),/采样已过期/);
 assert(!expTasks.view.text().includes('2 项进行中'));

 // 4) os.tasks: missing snapshot reports 缺测
 const missingTasks=renderNodeVisualizer(doc,{id:'os.tasks'},{now:NOW,hubActivity:{}});
 assert.match(missingTasks.view.text(),/缺测/);
});

test('monitor visualizer marks retained ledger as historical, shows timestamp, blocks secret headlines, and detects stale FPS',()=>{
 const doc=makeDoc();
 const SECRET='Bearer sk-secret-monitor-leak-999';
 const res=renderNodeVisualizer(doc,{id:'runtime.immune'},{
  now:NOW,
  immune:{frameSamples:[60,58,60],memoryMB:128,sampledAt:NOW-1_500_000},
  immuneLedger:{
   total:3,unread:1,
   clusters:[{nodeId:'runtime.immune',count:3,headline:SECRET,lastAt:new Date(NOW-120_000).toISOString()}]
  }
 });
 const txt=res.view.text();
 assert.match(txt,/已过期/);
 assert.match(txt,/历史留存，非当前故障/);
 assert.match(txt,/2 分钟前/);
 assert(!txt.includes(SECRET),'secret headline must never leak into monitor visualizer');
 for(const tag of ['button','a','details','summary','select']){
  assert(!res.view.allTags().includes(tag),'read-only monitor must not contain '+tag);
 }
});

test('request telemetry visualizer renders fresh Core request metrics, rejects future/stale samples, never fabricates 0M/0ms and blocks secrets',()=>{
 const doc=makeDoc();
 const SECRET='sk-req-vis-leak999 C:\\Users\\alice\\prompt.txt';

 // 1) Fresh outage with all-unknown usage and missing TTFT -> bad tone, 未报告 (never 0M / 0ms), zero secret leak
 const failRes=renderNodeVisualizer(doc,{id:'core.provider'},{
  now:NOW,
  requestTelemetry:{
   freshness:'fresh',
   state:'fail',
   latestAt:new Date(NOW-12_000).toISOString(),
   sampleCount:4,
   outcomes:{succeeded:1,retried:1,stream_error:1,cancelled:0,failed:1,unknown:0},
   usage:{reportedCount:0,estimatedCount:0,unknownCount:4},
   ttft:{firstByteMs:{p50:null,missing:4},firstEventMs:{p50:null,missing:4}},
   summary:SECRET,
  }
 });
 assert.equal(failRes.view.dataset.scene,'request-telemetry');
 assert.equal(failRes.view.children[0].children[1].dataset.tone,'bad');
 const failTxt=failRes.view.text();
 assert.match(failTxt,/异常|失败|断流/);
 assert.match(failTxt,/未报告/);
 assert(!failTxt.includes('0ms'),'missing TTFT must never display 0ms');
 assert(!failTxt.includes('0M'),'all-unknown usage must never display 0M');
 assert(!failTxt.includes('sk-req-vis-leak999'),'untrusted summary must never leak');
 assert(!failTxt.includes('Users\\alice'));
 for(const tag of ['button','a','details','summary','select']){
  assert(!failRes.view.allTags().includes(tag),'read-only request visualizer must not contain '+tag);
 }

 // 2) Incremental live update transitions cleanly to healthy with real TTFT and reported count
 assert.equal(typeof failRes.updateRuntimeTelemetry,'function');
 failRes.updateRuntimeTelemetry({
  requestTelemetry:{
   freshness:'fresh',
   state:'pass',
   latestAt:new Date(NOW-4_000).toISOString(),
   sampleCount:6,
   outcomes:{succeeded:6,retried:0,stream_error:0,cancelled:0,failed:0,unknown:0},
   usage:{reportedCount:5,estimatedCount:1,unknownCount:0},
   ttft:{firstByteMs:{p50:185,missing:0},firstEventMs:{p50:210,missing:0}},
  }
 });
 assert.equal(failRes.view.children[0].children[1].dataset.tone,'good');
 assert.match(failRes.view.text(),/185ms/);
 assert.match(failRes.view.text(),/实报 5/);

 // 3) Future-dated sample (> now + 60s) -> watch + 时间异常 (never fresh green!)
 const futureRes=renderNodeVisualizer(doc,{id:'topbar.usage'},{
  now:NOW,
  requestTelemetry:{
   freshness:'fresh',
   state:'pass',
   latestAt:new Date(NOW+180_000).toISOString(),
   sampleCount:3,
   outcomes:{succeeded:3,retried:0,stream_error:0,cancelled:0,failed:0,unknown:0},
   usage:{reportedCount:3,estimatedCount:0,unknownCount:0},
   ttft:{firstByteMs:{p50:90,missing:0}},
  }
 });
 assert.equal(futureRes.view.dataset.scene,'request-telemetry');
 assert.equal(futureRes.view.children[0].children[1].dataset.tone,'watch');
 assert.match(futureRes.view.text(),/时间异常/);

 // 4) Stale & empty samples stay honest
 const staleRes=renderNodeVisualizer(doc,{id:'api.models'},{
  now:NOW,
  requestTelemetry:{freshness:'stale',state:'unknown',latestAt:new Date(NOW-7200_000).toISOString(),sampleCount:0}
 });
 assert.equal(staleRes.view.children[0].children[1].dataset.tone,'watch');
 assert.match(staleRes.view.text(),/已过期/);

 const emptyRes=renderNodeVisualizer(doc,{id:'hub.runtime-telemetry'},{now:NOW});
 assert.equal(emptyRes.view.dataset.scene,'request-telemetry');
 assert.match(emptyRes.view.text(),/缺测/);
});

test('host resource telemetry visualizer renders storage & desktop-host facts safely with freshness and future guards',()=>{
 const doc=makeDoc();
 const SECRET='sk-host-vis-999 C:\\Users\\bob\\vault.db';

 // 1) core.storage critical disk -> bad tone, numeric % shown, hostile anomaly detail blocked
 const diskRes=renderNodeVisualizer(doc,{id:'core.storage'},{
  now:NOW,
  hostTelemetry:{
   freshness:'fresh',
   state:'fail',
   sampledAt:new Date(NOW-15_000).toISOString(),
   storage:{state:'fail',diskTotalBytes:100*1024**3,diskAvailableBytes:512*1024**2,diskUsedPercent:99.5},
   network:{state:'pass',externalInterfaces:1},
   resources:{state:'pass',cpuPercent:30,memoryUsedPercent:55,processCount:4},
   anomalies:[{code:'disk_critical',category:'storage',severity:'critical',detail:SECRET}],
   summary:SECRET,
  }
 });
 assert.equal(diskRes.view.dataset.scene,'host-telemetry');
 assert.equal(diskRes.view.children[0].children[1].dataset.tone,'bad');
 const diskTxt=diskRes.view.text();
 assert.match(diskTxt,/99\.5%/);
 assert(!diskTxt.includes('sk-host-vis-999'));
 assert(!diskTxt.includes('Users\\bob'));

 // 2) hub.desktop-host healthy -> good tone, CPU/Mem/Processes rendered
 const hostRes=renderNodeVisualizer(doc,{id:'hub.desktop-host'},{
  now:NOW,
  hostTelemetry:{
   freshness:'fresh',
   state:'pass',
   sampledAt:new Date(NOW-8_000).toISOString(),
   storage:{state:'pass',diskUsedPercent:42},
   network:{state:'pass',externalInterfaces:2},
   resources:{state:'pass',cpuPercent:24,memoryUsedPercent:52,processCount:4},
   anomalies:[],
  }
 });
 assert.equal(hostRes.view.dataset.scene,'host-telemetry');
 assert.equal(hostRes.view.children[0].children[1].dataset.tone,'good');
 assert.match(hostRes.view.text(),/24%/);
 assert.match(hostRes.view.text(),/52%/);
 assert.match(hostRes.view.text(),/4/);

 // 3) Stale (> 5m) and future-dated host samples never claim good/live
 const staleHost=renderNodeVisualizer(doc,{id:'hub.desktop-host'},{
  now:NOW,
  hostTelemetry:{
   freshness:'fresh',
   state:'pass',
   sampledAt:new Date(NOW-600_000).toISOString(),
   resources:{state:'pass',cpuPercent:12,memoryUsedPercent:30,processCount:2},
  }
 });
 assert.equal(staleHost.view.children[0].children[1].dataset.tone,'watch');
 assert.match(staleHost.view.text(),/已过期/);
 assert(!staleHost.view.text().includes('12%'),'expired host metrics must not display as live');

 const futureHost=renderNodeVisualizer(doc,{id:'core.storage'},{
  now:NOW,
  hostTelemetry:{
   freshness:'fresh',
   state:'pass',
   sampledAt:new Date(NOW+180_000).toISOString(),
   storage:{state:'pass',diskUsedPercent:20},
  }
 });
 assert.equal(futureHost.view.children[0].children[1].dataset.tone,'watch');
 assert.match(futureHost.view.text(),/时间异常/);
 for(const tag of ['button','a','details','summary','select']){
  assert(!hostRes.view.allTags().includes(tag),'read-only host visualizer must not contain '+tag);
 }
});

test('request telemetry visualizer renders recovered-after-failure, retries, partial_output and real summarizeCoreRequests output',async()=>{
 const {summarizeCoreRequests}=await import('./runtime-telemetry.mjs');
 const doc=makeDoc();
 const iso=ms=>new Date(NOW-ms).toISOString();
 const realRecovered=summarizeCoreRequests([
  {at:iso(7000),host:'api.example.test',model:'gpt-5',kind:'model:retry:http_503',outcome:'retried',error_category:'http_503',http_status:503,attempt:1,usage_status:'unknown',input:0,output:0,duration_ms:190},
  {at:iso(6000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'stream_error',error_category:'unexpected_eof',attempt:1,partial_output:true,usage_status:'estimated',estimated:true,input:600,output:45,duration_ms:820,timing:{first_byte_ms:160}},
  {at:iso(4000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:2,usage_status:'reported',reported:true,input:1000,output:120,cached:500,duration_ms:910,timing:{first_byte_ms:140,first_event_ms:180}},
  {at:iso(3000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',reported:true,input:900,output:110,cached:450,duration_ms:860,timing:{first_byte_ms:130,first_event_ms:170}},
  {at:iso(2000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',reported:true,input:950,output:115,cached:475,duration_ms:880,timing:{first_byte_ms:135,first_event_ms:175}},
 ],{now:NOW});

 const res=renderNodeVisualizer(doc,{id:'core.provider'},{now:NOW,requestTelemetry:realRecovered});
 const txt=res.view.text();
 assert.match(txt,/失败后已恢复/);
 assert.match(txt,/部分输出 1/);
 assert.match(txt,/实报 3/);
 assert.match(txt,/估 1/);
 assert.match(txt,/未 1/);
 assert.match(txt,/135ms/);
});

test('collaboration uses current, complete, anonymous directory samples and drops old numbers',()=>{
 const doc=makeDoc(),s={state:'live',observedAt:new Date(NOW).toISOString(),visible:12,joined:7,joinUnknown:2,
  online:4,active:3,expired:1,offline:2,unknown:1,people:[{name:'private-member'}]};
 const {view,updateActivity}=renderNodeVisualizer(doc,{id:'contacts.groups'},{now:NOW,hubActivity:{growthObservation:s}});
 assert.match(view.text(),/7.*参与共创.*4.*在线.*3.*在线且工作中/);
 assert.match(view.text(),/目录可见 12.*离线 2.*工作租期已过 1/);
 assert.doesNotMatch(view.text(),/private-member/);
 for(const state of ['partial','offline','unknown','disabled','seatChanged','signedOut','stale']){
  updateActivity({growthObservation:{...s,state}});
  assert.match(view.text(),/—/);assert.doesNotMatch(view.text(),/目录可见/);
 }
 for(const observedAt of [NOW+1,NOW-20000,null]){
  updateActivity({growthObservation:{...s,observedAt}});
  assert.match(view.text(),/过期/);
 }
 updateActivity({growthObservation:{...s,online:1}});
 assert.match(view.text(),/—/);
 updateActivity({growthObservation:{...s,joined:0,online:0,active:0,offline:0,unknown:0,expired:0}});
 assert.match(view.text(),/0.*参与共创/);assert.doesNotMatch(view.text(),/—/);
 // Aged non-live error states must expire to stale rather than persisting forever
 for(const agedState of ['seatChanged','disabled','offline','partial']){
  updateActivity({growthObservation:{...s,state:agedState,observedAt:NOW-20000}});
  assert.match(view.text(),/采样已过期/);
 }
 updateActivity();assert.doesNotMatch(view.text(),/目录可见/);
});

test('link.sharing visualizer never turns green when over600Seats > 0 even after staleAck drops to 0',()=>{
 const doc=makeDoc();
 const {view}=renderNodeVisualizer(doc,{id:'link.sharing'},{
  now:NOW,
  linkView:{
   office:'online',observedAt:new Date(NOW-1000).toISOString(),members:2,tasks:0,reservations:0,issues:0,
   perception:{
    awaitingAck:{messages:1,seats:1,delayed:0,over600Seats:1},
    blocking:{tasks:0,issues:0,unscoped:0,staleAck:0,expiredWithWork:0,dependencies:null},
   },
  },
 });
 const headingInfo=view.children[0].children[1];
 assert.equal(headingInfo.dataset.tone,'watch');
 assert.match(headingInfo.textContent,/未签收超 600 秒（1 席）/);
 assert.match(view.text(),/1\s*\|\s*待关注/);
});
