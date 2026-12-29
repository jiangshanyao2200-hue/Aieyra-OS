import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCoreStatusModel,buildNodeDirectReadout,buildCenterDirectReadout,attachInsights,formatFreshness} from './insights.mjs';
import {createBoardReadout} from './board-observer.mjs';
import {createCityGuide} from './city-guide.mjs';
import {cityIndex} from './city-index.mjs';
import {assessQuality} from './node-quality.mjs';

const NOW=1_760_000_000_000;

function makeFakeDoc(){
 class FakeEl{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;
   this.dataset={};this.attrs=new Map();this.listeners=new Map();this.className='';this.hidden=false;
   this.scrollTop=0;this.textContent='';
   this.classList={
    add:(...cs)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));for(const c of cs)s.add(c);this.className=[...s].join(' ');},
    remove:(...cs)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));for(const c of cs)s.delete(c);this.className=[...s].join(' ');},
    contains:c=>this.className.split(/\s+/).includes(c)
   };
  }
  get isConnected(){let p=this;while(p){if(p===this.ownerDocument.root)return true;p=p.parentNode;}return false;}
  append(...nodes){for(const n of nodes){if(typeof n==='string'){this.textContent+=n;continue;}if(n.tagName==='FRAGMENT'){this.append(...n.children);n.children=[];continue;}n.parentNode=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this.append(...nodes);}
  remove(){if(!this.parentNode)return;this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
  setAttribute(k,v){this.attrs.set(k,String(v));}
  getAttribute(k){return this.attrs.get(k)??null;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){this.listeners.set(type,(this.listeners.get(type)||[]).filter(x=>x!==fn));}
  dispatch(type){for(const fn of this.listeners.get(type)||[])fn({target:this});}
  matchesSel(sel){
   if(sel.startsWith('.')){
    const [clsPart,...attrParts]=sel.slice(1).split('[');
    if(!this.classList.contains(clsPart))return false;
    for(const a of attrParts){
     const [k,v]=a.replace(/\]$/,'').split('=');
     const cleanV=(v||'').replace(/^"|"$/g,'');
     if(k.startsWith('data-')){
      const dk=k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
      if(this.dataset[dk]!==cleanV)return false;
     }
    }
    return true;
   }
   return this.tagName===sel.toUpperCase();
  }
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  querySelectorAll(sel){
   const out=[];
   const walk=node=>{for(const c of node.children){if(c.matchesSel(sel))out.push(c);walk(c);}};
   walk(this);return out;
  }
  allText(){
   let s=this.textContent||'';
   for(const c of this.children)s+=' '+c.allText();
   return s;
  }
 }
 const listeners=[];
 let subscribed=0;
 let snapshotData={enabled:true,invalid:false,persistent:true,rows:[],outcomes:[]};
 const fakeMonitor={
  snapshot:()=>snapshotData,
  subscribe(fn){subscribed++;listeners.push(fn);return ()=>{subscribed--;};},
  setEnabled(){},reset(){},close(){}
 };
 const fakeWin={
  [Symbol.for('aieyra.runtime.immune')]:{baseline:fakeMonitor},
  localStorage:{getItem:()=>null,setItem(){}},
  setTimeout:()=>1,
  clearTimeout(){}
 };
 const fakeDoc={
  hidden:false,defaultView:fakeWin,
  createElement(tag){return new FakeEl(tag,fakeDoc);},
  createElementNS(ns,tag){const e=new FakeEl(tag,fakeDoc);e.namespaceURI=ns;return e;},
  addEventListener(){},removeEventListener(){}
 };
 const root=new FakeEl('div',fakeDoc);
 fakeDoc.root=root;
 return {fakeDoc,root,setSnapshot(v){snapshotData=v;},getSubscribed:()=>subscribed};
}

test('five-system core status model distinguishes missing, stale, alert, recovered, steady with source and freshness',()=>{
 const senseState={
  enabled:true,
  outcomeSince:NOW-1_200_000,
  rows:[
   {node:'os.home',kind:'input',last:14,at:NOW-5_000,status:'steady',accepted:12,median:13,ceiling:25},
   {node:'hub.map',kind:'heap',last:220,at:NOW-960_000,status:'steady',accepted:12,median:210,ceiling:400},
   {node:'hub.map',kind:'busy',last:120,at:NOW-10_000,status:'steady',accepted:12,median:100,ceiling:180}
  ],
  outcomes:[
   {node:'workspace.canvas',kind:'layout',result:'ok',at:NOW-4_000,failed:'outside',failedAt:NOW-45_000}
  ]
 };
 const telemetry={
  schema:'aieyra.hub.runtime-telemetry/1',
  revision:(NOW-3_000)+'-4',
  state:'pass',
  summary:'GPT Responses · 3/4 通过',
  latest:{seq:4,protocol:'responses',at:NOW-3_000,passed:true,failed:false,completed:true,status:200,input:1000,cached:625,fields:[]},
  byProtocol:{responses:{turns:4,passed:3,failed:1,compared:2,stable:2}},
  cachePercent:62.5,
  retries:[{seq:2,status:503,protocol:'responses'}],
  nodeIds:['hub.agent-bridge','core.provider','api.models']
 };
 const activity={
  link:{office:'online',observedAt:new Date(NOW-8_000).toISOString(),sampleMs:11,seats:[{id:'executor',label:'执行者',state:'working',running:1},{id:'browser',label:'浏览器',state:'idle'}]},
  service:{label:'办公室',state:'pass'},
  tasks:{running:1,queued:0,cancelling:0},
  taskSampledAt:NOW-2_000,
  running:true,
  ledger:{total:2,unread:1,clusters:[{nodeId:'runtime.immune',count:2,lastAt:new Date(NOW-20_000).toISOString()}],byNode:{'runtime.immune':2}}
 };

 const m=buildCoreStatusModel({senseState,activity,telemetry,now:NOW});
 const byId=Object.fromEntries(m.layers.map(l=>[l.id,l]));

 // 1) sensing: actively sampling live series + ledger count, never fakes missing
 assert.equal(byId.sensing.status,'steady');
 assert.equal(byId.sensing.source,'运行期基线采样');
 assert.equal(byId.sensing.observedAt,NOW-4_000);
 assert.match(byId.sensing.freshness,/秒前/);

 // 2) models: live telemetry passed after earlier 503 retry => recovered!
 assert.equal(byId.models.status,'recovered');
 assert.equal(byId.models.statusLabel,'已恢复');
 assert.equal(byId.models.shape,'↺');
 assert.equal(byId.models.source,'模型协议遥测');
 assert.equal(byId.models.observedAt,NOW-3_000);
 assert.match(byId.models.metric,/GPT Responses 3\/4 通过/);
 assert.match(byId.models.recoveredFrom,/恢复/);

 // 3) programs: layout outcome recovered after earlier outside failure => recovered!
 assert.equal(byId.programs.status,'recovered');
 assert.equal(byId.programs.source,'界面操作核对');
 assert.equal(byId.programs.observedAt,NOW-4_000);
 assert.match(byId.programs.recoveredFrom,/恢复/);

 // 4) tasks: live Link office online + running task => steady with real timestamp!
 assert.equal(byId.tasks.status,'steady');
 assert.equal(byId.tasks.source,'Link 办公室与任务快照');
 assert.equal(byId.tasks.observedAt,NOW-2_000);
 assert.match(byId.tasks.metric,/在线.*1\/2 席工作中.*1 进行/);

 // 5) storage: fresh busy + stale heap => steady AND transparently discloses stale sibling!
 assert.equal(byId.storage.status,'steady');
 assert.equal(byId.storage.source,'运行期资源采样');
 assert.equal(byId.storage.observedAt,NOW-10_000);
 assert.match(byId.storage.staleDetail,/1 项样本已过期/);
});

test('five-system core model preserves stale, missing, paused and active failure negative counterexamples',()=>{
 // Stale-only telemetry + stale-only Link + stale-only storage + completely missing programs
 const staleModel=buildCoreStatusModel({
  senseState:{
   enabled:true,
   rows:[{node:'hub.map',kind:'heap',last:240,at:NOW-1_200_000,status:'steady',accepted:10,median:200,ceiling:400}],
   outcomes:[]
  },
  telemetry:{
   schema:'aieyra.hub.runtime-telemetry/1',state:'pass',
   latest:{seq:1,protocol:'google_generate',at:NOW-1_500_000,passed:true,failed:false,completed:true,status:200,fields:[]},
   byProtocol:{google_generate:{turns:1,passed:1,failed:0}},cachePercent:null,retries:[],nodeIds:['api.models']
  },
  activity:{
   link:{office:'online',observedAt:new Date(NOW-1_800_000).toISOString(),seats:[{id:'executor',label:'执行者',state:'idle'}]},
   service:{label:'办公室',state:'pass'}
  },
  now:NOW
 });
 const staleById=Object.fromEntries(staleModel.layers.map(l=>[l.id,l]));
 assert.equal(staleById.models.status,'stale');
 assert.match(staleById.models.freshness,/已过期/);
 assert.equal(staleById.tasks.status,'stale');
 assert.match(staleById.tasks.freshness,/已过期/);
 assert.equal(staleById.storage.status,'stale');
 assert.equal(staleById.programs.status,'insufficient');
 assert.equal(staleById.programs.observedAt,null);
 assert.equal(staleById.programs.freshness,'暂无有效采样');

 // Active alerts MUST NEVER be suppressed across models, tasks, programs
 const alertModel=buildCoreStatusModel({
  senseState:{
   enabled:true,
   rows:[],
   outcomes:[{node:'browser.surface',kind:'controls',result:'overlap',at:NOW-2_000,failed:'overlap',failedAt:NOW-2_000}]
  },
  telemetry:{
   schema:'aieyra.hub.runtime-telemetry/1',state:'fail',
   latest:{seq:9,protocol:'responses',at:NOW-1_000,passed:false,failed:true,completed:false,status:503,fields:['store']},
   byProtocol:{responses:{turns:3,passed:2,failed:1}},cachePercent:null,retries:[{seq:9,status:503,protocol:'responses'}],nodeIds:['api.models']
  },
  activity:{
   link:{office:'offline',observedAt:new Date(NOW-3_000).toISOString(),seats:[{id:'executor',label:'执行者',state:'error'}]},
   service:{label:'办公室',state:'fail'}
  },
  now:NOW
 });
 const alertById=Object.fromEntries(alertModel.layers.map(l=>[l.id,l]));
 assert.equal(alertById.models.status,'alert');
 assert.match(alertById.models.metric,/HTTP 503.*store/);
 assert.equal(alertById.tasks.status,'alert');
 assert.match(alertById.tasks.metric,/办公室离线.*1 席异常/);
 assert.equal(alertById.programs.status,'alert');
 assert.equal(alertModel.state,'alert');
});

test('single-node direct readout strictly isolates node ownership and distinguishes missing vs stale vs recovered vs alert',()=>{
 const senseState={
  enabled:true,
  outcomeSince:NOW-1_500_000,
  rows:[
   {node:'os.home',kind:'input',last:14,at:NOW-5_000,status:'steady',accepted:10,median:13,ceiling:25},
   {node:'hub.map',kind:'busy',last:95,at:NOW-4_000,status:'steady',accepted:10,median:90,ceiling:180,latestAnomaly:NOW-30_000}
  ],
  outcomes:[
   {node:'os.home',kind:'navigation',from:'hub.map',result:'ok',at:NOW-1_000_000},
   {node:'settings.main',kind:'navigation',from:'os.home',result:'ok',at:NOW-1_100_000},
   {node:'workspace.canvas',kind:'layout',result:'ok',at:NOW-4_000,failed:'outside',failedAt:NOW-45_000},
   {node:'browser.surface',kind:'controls',result:'overlap',at:NOW-3_000,failed:'overlap',failedAt:NOW-3_000}
  ]
 };
 const checkRows={
  'browser.check':{id:'browser.check',node:'browser.surface',state:'fail',risk:'high',finished:NOW-10_000},
  'other.check':{id:'other.check',node:'os.home',state:'pass',finished:NOW-10_000}
 };

 // 1) Missing node (os.servers): sibling passes must NEVER certify it
 const missing=buildNodeDirectReadout({node:{id:'os.servers',checkIds:[]},checkRows,senseState,now:NOW});
 assert.equal(missing.status,'insufficient');
 assert.equal(missing.statusLabel,'缺测');
 assert.equal(missing.observedAt,null);
 assert.equal(missing.freshness,'暂无有效采样');

 // 2) Expired-only node (settings.main): MUST show stale, NOT missing!
 const expired=buildNodeDirectReadout({node:{id:'settings.main',checkIds:[]},checkRows,senseState,now:NOW});
 assert.equal(expired.status,'stale');
 assert.equal(expired.statusLabel,'已过期');
 assert.equal(expired.shape,'◷');
 assert.equal(expired.observedAt,NOW-1_100_000);
 assert.match(expired.freshness,/已过期/);

 // 3) Mixed fresh + expired on same node (os.home): steady + explicit staleDetail disclosure
 const mixed=buildNodeDirectReadout({node:{id:'os.home',checkIds:['other.check']},checkRows,senseState,now:NOW});
 assert.equal(mixed.status,'steady');
 assert.equal(mixed.source,'运行期基线采样');
 assert.match(mixed.staleDetail,/已过期/);

 // 4) Recovered UI outcome (workspace.canvas)
 const recOutcome=buildNodeDirectReadout({node:{id:'workspace.canvas',checkIds:[]},checkRows,senseState,now:NOW});
 assert.equal(recOutcome.status,'recovered');
 assert.equal(recOutcome.statusLabel,'已恢复');
 assert.equal(recOutcome.shape,'↺');
 assert.equal(recOutcome.source,'界面操作核对');

 // 5) Recovered baseline series via latestAnomaly (hub.map)
 const recSeries=buildNodeDirectReadout({node:{id:'hub.map',checkIds:[]},checkRows,senseState,now:NOW});
 assert.equal(recSeries.status,'recovered');
 assert.match(recSeries.recoveredFrom,/回稳/);

 // 6) Active alert preserved (browser.surface)
 const alertNode=buildNodeDirectReadout({node:{id:'browser.surface',checkIds:['browser.check']},checkRows,senseState,now:NOW});
 assert.equal(alertNode.status,'alert');
 assert.equal(alertNode.shape,'▲');
 assert.equal(alertNode.tone,'bad');
 assert.match(alertNode.summary,/1 项检查失败/);

 // 7) Future timestamp must be rejected (never trusted as fresh steady)
 const futureTel=buildNodeDirectReadout({
  node:{id:'api.models',checkIds:[]},
  telemetry:{
   schema:'aieyra.hub.runtime-telemetry/1',state:'pass',
   latest:{seq:1,protocol:'responses',at:NOW+60_000,passed:true,failed:false,completed:true,status:200,fields:[]},
   byProtocol:{responses:{turns:1,passed:1,failed:0}},nodeIds:['api.models']
  },
  now:NOW
 });
 assert.equal(futureTel.status,'insufficient');
 assert.equal(formatFreshness(NOW+1000,NOW),'时间异常（已忽略）');
});

test('privacy redaction allowlist blocks secrets and untyped strings from core, node readout, and rendered DOM',()=>{
 const SECRETS=[
  'PRIVATE_USER_PROMPT_XYZ',
  'sk-secret-99887766',
  'Bearer super-secret-jwt',
  'https://alice:hunter2@internal.example/private',
  'C:\\Users\\PrivateUser\\secret-draft.md'
 ];
 const hostileTelemetry={
  schema:'aieyra.hub.runtime-telemetry/1',
  state:'fail',
  summary:SECRETS.join(' | '),
  latest:{
   seq:5,protocol:'responses',at:NOW-2_000,passed:false,failed:true,completed:false,status:503,
   fields:['store',SECRETS[0],SECRETS[1]],
   prompt:SECRETS[0],url:SECRETS[3]
  },
  byProtocol:{responses:{turns:2,passed:1,failed:1}},
  retries:[{seq:5,status:503,protocol:'responses',detail:SECRETS[2]}],
  nodeIds:['api.models']
 };
 const hostileActivity={
  link:{
   office:'online',observedAt:new Date(NOW-4_000).toISOString(),
   seats:[{id:'executor',label:'执行者',state:'working',running:1,brief:SECRETS[0],path:SECRETS[4]}]
  },
  ledger:{
   total:3,unread:2,
   clusters:[{nodeId:'runtime.immune',count:3,headline:SECRETS[2],lastAt:new Date(NOW-6_000).toISOString()}],
   byNode:{'runtime.immune':3}
  }
 };

 const m=buildCoreStatusModel({senseState:{enabled:true,rows:[],outcomes:[]},activity:hostileActivity,telemetry:hostileTelemetry,now:NOW});
 const nodeApi=buildNodeDirectReadout({node:{id:'api.models'},telemetry:hostileTelemetry,activity:hostileActivity,now:NOW});
 const nodeImmune=buildNodeDirectReadout({node:{id:'runtime.immune'},telemetry:hostileTelemetry,activity:hostileActivity,now:NOW});

 const {fakeDoc,root}=makeFakeDoc();
 const ctrl=attachInsights({
  root,api:null,
  data:{buildId:'b1',network:{nodes:[{id:'hub.sensing',module:'hub-dev'},{id:'api.models',module:'api'}]},checkRows:{},hubActivity:hostileActivity,telemetry:hostileTelemetry},
  node:{id:'hub.sensing'}
 });
 const serialized=JSON.stringify([m,nodeApi,nodeImmune])+' '+root.allText();
 for(const secret of SECRETS){
  assert(!serialized.includes(secret),'secret leaked into readout: '+secret);
 }
 // Single-page read-only DOM contract on attachInsights
 assert.equal(root.querySelectorAll('.hq-sys-row').length,5);
 assert.equal(root.querySelectorAll('.hq-moment').length,5);
 assert.equal(root.querySelectorAll('svg').length,5);
 assert.equal(root.querySelectorAll('.hq-observed > span').length || root.querySelector('.hq-observed').children.length,4);
 for(const tag of ['button','a','details','summary','select']){
  assert(!root.querySelector(tag),'interactive tag forbidden in read-only insights: '+tag);
 }
 // Live updateTelemetry updates models row without adding interactive nodes
 ctrl.updateTelemetry({
  schema:'aieyra.hub.runtime-telemetry/1',state:'pass',
  latest:{seq:6,protocol:'responses',at:Date.now()-1000,passed:true,failed:false,completed:true,status:200,input:500,cached:250,fields:[]},
  byProtocol:{responses:{turns:3,passed:2,failed:1}},cachePercent:50,retries:[{seq:5,status:503,protocol:'responses'}],nodeIds:['api.models']
 });
 assert.equal(root.querySelector('.hq-sys-row[data-system="models"]').dataset.status,'recovered');
 ctrl.close();
});

test('bounded sampling overhead stays fast even with oversized seats, ledger clusters, and retries',()=>{
 const bigActivity={
  link:{
   office:'online',observedAt:new Date(NOW-2_000).toISOString(),
   seats:Array.from({length:600},(_,i)=>({id:'seat-'+i,label:'席'+i,state:i%2?'working':'idle'}))
  },
  ledger:{
   total:500,unread:100,
   clusters:Array.from({length:300},(_,i)=>({nodeId:'runtime.immune',count:2,lastAt:new Date(NOW-i*1000).toISOString()})),
   byNode:Object.fromEntries(Array.from({length:200},(_,i)=>['n.'+i,1]))
  }
 };
 const bigTelemetry={
  schema:'aieyra.hub.runtime-telemetry/1',state:'pass',
  latest:{seq:500,protocol:'responses',at:NOW-1_000,passed:true,failed:false,completed:true,status:200,input:1000,cached:500,fields:[]},
  byProtocol:{responses:{turns:500,passed:499,failed:1}},cachePercent:50,
  retries:Array.from({length:300},(_,i)=>({seq:i,status:503,protocol:'responses'})),
  nodeIds:['api.models']
 };
 const t0=performance.now();
 for(let i=0;i<20;i++){
  buildCoreStatusModel({senseState:{enabled:true,rows:[],outcomes:[]},activity:bigActivity,telemetry:bigTelemetry,now:NOW});
  buildNodeDirectReadout({node:{id:'api.models'},activity:bigActivity,telemetry:bigTelemetry,now:NOW});
 }
 const elapsed=performance.now()-t0;
 assert(elapsed<250,'20x projection took too long: '+elapsed.toFixed(1)+'ms');
});

test('center direct readout aggregates each center honestly without cross-center leakage',()=>{
 const senseState={
  enabled:true,outcomeSince:NOW-1_500_000,
  rows:[
   {node:'os.home',kind:'input',last:14,at:NOW-5_000,status:'steady',accepted:10,median:13,ceiling:25},
   {node:'hub.map',kind:'busy',last:95,at:NOW-6_000,status:'steady',accepted:10,median:90,ceiling:180},
   {node:'hub.map',kind:'heap',last:210,at:NOW-1_000_000,status:'steady',accepted:10,median:200,ceiling:400}
  ],
  outcomes:[
   {node:'settings.main',kind:'navigation',from:'os.home',result:'ok',at:NOW-1_100_000},
   {node:'workspace.canvas',kind:'layout',result:'ok',at:NOW-4_000,failed:'outside',failedAt:NOW-45_000},
   {node:'browser.surface',kind:'controls',result:'overlap',at:NOW-3_000,failed:'overlap',failedAt:NOW-3_000}
  ]
 };
 const telemetry={
  schema:'aieyra.hub.runtime-telemetry/1',state:'pass',
  latest:{seq:4,protocol:'responses',at:NOW-3_000,passed:true,failed:false,completed:true,status:200,input:1000,cached:625,fields:[]},
  byProtocol:{responses:{turns:4,passed:3,failed:1}},cachePercent:62.5,
  retries:[{seq:2,status:503,protocol:'responses'}],
  nodeIds:['core.provider','api.models','hub.agent-bridge']
 };

 // 1) runtime.shell: active alert on browser.surface MUST surface as center alert!
 const shell=buildCenterDirectReadout({
  center:{id:'runtime.shell',label:'桌面外壳',region:true},
  members:[
   {id:'browser.surface',label:'浏览器'},
   {id:'workspace.canvas',label:'工作区'},
   {id:'ui.entry',label:'桌面入口'}
  ],
  senseState,telemetry,now:NOW
 });
 assert.equal(shell.scope,'center');
 assert.equal(shell.status,'alert');
 assert.equal(shell.leadNodeId,'browser.surface');
 assert.equal(shell.counts.alert,1);
 assert.equal(shell.counts.recovered,1);
 assert.equal(shell.counts.insufficient,1);
 assert.match(shell.summary,/1 异常.*1 已恢复.*1 缺测/);
 assert.match(shell.source,/浏览器/);

 // 2) runtime.settings: api.models recovered + settings.main expired => recovered + explicit staleDetail!
 const settings=buildCenterDirectReadout({
  center:{id:'runtime.settings',label:'设置与模型',region:true},
  members:[
   {id:'api.models',label:'模型目录'},
   {id:'settings.main',label:'设置页'},
   {id:'settings.look',label:'外观'}
  ],
  senseState,telemetry,now:NOW
 });
 assert.equal(settings.status,'recovered');
 assert.equal(settings.counts.recovered,1);
 assert.equal(settings.counts.stale,1);
 assert.equal(settings.counts.insufficient,1);
 assert.match(settings.staleDetail,/设置页/);

 // 3) Expired-only center MUST report stale, NOT insufficient!
 const expiredOnly=buildCenterDirectReadout({
  center:{id:'runtime.settings',label:'设置与模型',region:true},
  members:[{id:'settings.main',label:'设置页'},{id:'settings.look',label:'外观'}],
  senseState,now:NOW
 });
 assert.equal(expiredOnly.status,'stale');
 assert.equal(expiredOnly.shape,'◷');
 assert.match(expiredOnly.freshness,/已过期/);

 // 4) Empty/unmeasured center (dev.library): cross-center alerts must NOT contaminate it!
 const library=buildCenterDirectReadout({
  center:{id:'hub.library',label:'基建库',region:true},
  members:[{id:'hub.library',label:'基建库'},{id:'lib.canvas',label:'画布基建'}],
  senseState,telemetry,now:NOW
 });
 assert.equal(library.status,'insufficient');
 assert.equal(library.observedAt,null);
 assert.equal(library.counts.alert,0);

 // 5) Macro OS overview aggregates across all centers
 const macro=buildCenterDirectReadout({
  center:{id:'os.root',label:'Aieyra OS',isMacro:true},
  members:[{id:'browser.surface',label:'浏览器'},{id:'api.models',label:'模型目录'},{id:'settings.main',label:'设置页'},{id:'lib.canvas',label:'画布基建'}],
  senseState,telemetry,now:NOW
 });
 assert.equal(macro.scope,'macro');
 assert.equal(macro.status,'alert');
 assert.equal(macro.counts.total,4);
 assert.equal(macro.counts.alert,1);
 assert.equal(macro.counts.recovered,1);
 assert.equal(macro.counts.stale,1);
 assert.equal(macro.counts.insufficient,1);
});

test('board hover readout renders read-only directReadout for nodes and centers and clears cleanly',()=>{
 const {fakeDoc,root}=makeFakeDoc();
 // Minimal innerHTML support matching board-observer.mjs createBoardReadout structure
 const origCreate=fakeDoc.createElement.bind(fakeDoc);
 const makeRich=tag=>{
  const el=origCreate(tag);
  el.toggleAttribute=(k,force)=>{if(force)el.setAttribute(k,'');else el.attrs.delete(k);};
  el.style={setProperty(){},removeProperty(){}};
  const origQS=el.querySelector.bind(el);
  el.querySelector=sel=>{
   if(sel==='.hub-flow-in b')return el.querySelectorAll('.hub-flow-in')[0]?.children[0]||null;
   if(sel==='.hub-flow-out b')return el.querySelectorAll('.hub-flow-out')[0]?.children[0]||null;
   if(sel==='circle.hub-in')return el.querySelectorAll('.hub-in')[0]||null;
   return origQS(sel);
  };
  return el;
 };
 fakeDoc.createElement=tag=>{
  const el=makeRich(tag);
  Object.defineProperty(el,'innerHTML',{set(){
   const head=makeRich('div');
   const svg=makeRich('svg');svg.append(makeRich('path'));
   const h2=makeRich('h2'),st=makeRich('span'),cnt=makeRich('span');cnt.className='hub-readout-count';
   head.append(svg,h2,st,cnt);
   const moments=makeRich('dl'),demo=makeRich('div'),plot=makeRich('div');
   const inBox=makeRich('div');inBox.className='hub-flow-in';inBox.append(makeRich('b'));
   const outBox=makeRich('div');outBox.className='hub-flow-out';outBox.append(makeRich('b'));
   const psvg=makeRich('svg');
   const cIn=makeRich('circle');cIn.className='hub-in';
   const txt=makeRich('text');
   psvg.append(cIn,txt);
   plot.append(inBox,psvg,outBox);
   el.replaceChildren(head,moments,demo,plot);
  }});
  return el;
 };
 const ro=createBoardReadout(root);
 const dr=buildCenterDirectReadout({
  center:{id:'runtime.settings',label:'设置与模型',region:true},
  members:[{id:'settings.main',label:'设置页'}],
  senseState:{enabled:true,outcomeSince:NOW-1_500_000,rows:[],outcomes:[{node:'settings.main',kind:'navigation',from:'os.home',result:'ok',at:NOW-1_100_000}]},
  now:NOW
 });
 ro.show({
  id:'runtime.settings',type:'zone',kind:'运行区',name:'设置与模型',accent:'#93e0a8',
  incoming:2,outgoing:3,verification:{state:'unknown',label:'待验证',detail:''},directReadout:dr
 });
 const panel=root.querySelector('.hub-readout');
 const directEl=panel.querySelector('.hub-readout-direct');
 assert.equal(panel.inert,true);
 assert.equal(directEl.hidden,false);
 assert.equal(directEl.dataset.status,'stale');
 assert.equal(directEl.dataset.scope,'center');
 assert.match(directEl.allText(),/已过期/);
 assert.match(directEl.allText(),/来源：/);
 for(const tag of ['button','a','details','summary','select'])assert(!directEl.querySelector(tag),tag);
 // Program node with seat moments MUST still show its active directReadout alert!
 const browserAlert=buildNodeDirectReadout({
  node:{id:'browser.surface',label:'浏览器'},
  senseState:{enabled:true,outcomeSince:NOW-60_000,rows:[],outcomes:[{node:'browser.surface',kind:'controls',result:'overlap',at:NOW-2_000,failed:'overlap',failedAt:NOW-2_000}]},
  now:NOW
 });
 const preview={
  id:'browser.surface',type:'node',kind:'运行区',name:'浏览器',accent:'#7cb8ff',
  incoming:1,outgoing:1,moments:[{id:'browser',label:'浏览器',value:'待命',tone:'quiet',icon:'team'}],
  verification:{state:'unknown',label:'待验证',detail:''},directReadout:{...browserAlert,dailyLabel:'日用未核对'}
 };
 ro.show(preview);
 assert.equal(directEl.hidden,false);
 assert.equal(directEl.dataset.status,'alert');
 assert.match(directEl.allText(),/按钮互相遮挡/);
 assert.match(directEl.allText(),/日用未核对/);
 preview.directReadout.dailyLabel='日用记录 · 切换页面正常';
 ro.show(preview);
 assert.match(directEl.allText(),/切换页面正常/);
 assert.doesNotMatch(directEl.allText(),/日用未核对/);
 assert.equal(directEl.dataset.status,'alert');
 ro.clear();
 assert.equal(directEl.hidden,true);
 assert.equal(directEl.dataset.status,undefined);
});

test('macro and center rollups preserve all 113 real nodes behind kb-doc/lib-comp catalogs and deduplicate alias and shared-source events',()=>{
 const net=JSON.parse(fs.readFileSync(new URL('./network.json',import.meta.url),'utf8'));
 const reg=JSON.parse(fs.readFileSync(new URL('./知识库/素材库/registry.json',import.meta.url),'utf8'));
 const kbDocs=Array.from({length:60},(_,i)=>({id:'kb:doc-'+i+'.md',label:'Doc '+i,kind:'kb-doc',zone:'dev.knowledge'}));
 const libComps=(reg.components||[]).map(c=>({id:'lib:comp:'+c.id,label:c.name,kind:'lib-comp',zone:'dev.library'}));
 const allMembers=[...kbDocs,...libComps,...net.nodes];
 const runtimeMembers=net.nodes.filter(n=>!n.id.startsWith('hub.')&&!n.id.startsWith('lib.')&&!n.id.startsWith('ui.halo')&&!n.id.startsWith('ui.crop')&&!n.id.startsWith('ui.chat-stream')&&!n.id.startsWith('halo.'));

 const senseState={
  enabled:true,outcomeSince:NOW-1_500_000,
  rows:[
   {node:'os.home',kind:'input',last:14,at:NOW-5_000,status:'steady',accepted:10,median:13,ceiling:25},
   {node:'hub.map',kind:'busy',last:104,at:NOW-8_000,status:'steady',accepted:10,median:100,ceiling:180},
   {node:'hub.map',kind:'heap',last:195,at:NOW-950_000,status:'steady',accepted:10,median:188,ceiling:320}
  ],
  outcomes:[
   {node:'os.home',kind:'navigation',from:'hub.map',result:'ok',at:NOW-1_000_000},
   {node:'settings.main',kind:'navigation',from:'os.home',result:'ok',at:NOW-1_100_000},
   {node:'workspace.canvas',kind:'layout',result:'ok',at:NOW-4_000,failed:'outside',failedAt:NOW-45_000},
   {node:'browser.surface',kind:'controls',result:'overlap',at:NOW-3_000,failed:'overlap',failedAt:NOW-3_000}
  ]
 };
 const telemetry={
  schema:'aieyra.hub.runtime-telemetry/1',state:'pass',
  latest:{seq:4,protocol:'responses',at:NOW-3_000,passed:true,failed:false,completed:true,status:200,input:1000,cached:625,fields:[]},
  byProtocol:{responses:{turns:4,passed:3,failed:1}},cachePercent:62.5,
  retries:[{seq:2,status:503,protocol:'responses'}],
  nodeIds:['hub.agent-bridge','core.provider','core.codec','api.providers','api.records','topbar.usage']
 };

 // 1) OS macro MUST preserve all real nodes (113/113, NEVER truncated to 68/79!) even with 100+ catalog items ahead of them
 const osMacro=buildCenterDirectReadout({center:{id:'os.root',label:'Aieyra OS',isMacro:true},members:allMembers,senseState,telemetry,now:NOW});
 assert.equal(osMacro.counts.total,net.nodes.length);
 assert.equal(osMacro.counts.alert,1,'browser.entry + browser.surface must NOT double-count 1 alert as 2');
 assert.equal(osMacro.counts.recovered,2,'1 layout recovery + 1 shared telemetry recovery must NOT inflate to 13');
 assert.equal(osMacro.counts.stale,1,'settings.main expired must remain visible in full 113-node OS macro');
 assert.match(osMacro.summary,new RegExp('共 '+net.nodes.length+' 节点'));

 // 2) Runtime domain macro without telemetry: 1 alert (NOT 2), 1 recovery (NOT 2), 1 stale!
 const rtMacro=buildCenterDirectReadout({center:{id:'domain.runtime',label:'运行区',isMacro:true},members:runtimeMembers,senseState,now:NOW});
 assert.equal(rtMacro.counts.total,runtimeMembers.length);
 assert.equal(rtMacro.counts.alert,1,'runtime macro must count browser.surface alert ONCE');
 assert.equal(rtMacro.counts.recovered,1,'runtime macro must count workspace.canvas recovery ONCE');
 assert.equal(rtMacro.counts.stale,1);

 // 3) Two genuinely independent node alerts STILL count as 2!
 const twoAlerts=buildCenterDirectReadout({
  center:{id:'runtime.shell',label:'桌面外壳',region:true},
  members:[{id:'browser.surface',label:'浏览器'},{id:'browser.entry',label:'浏览器入口'},{id:'os.home',label:'首页'}],
  senseState:{
   enabled:true,outcomeSince:NOW-60_000,rows:[],
   outcomes:[
    {node:'browser.surface',kind:'controls',result:'overlap',at:NOW-3_000,failed:'overlap',failedAt:NOW-3_000},
    {node:'os.home',kind:'navigation',from:'hub.map',result:'wrong',at:NOW-2_000,failed:'wrong',failedAt:NOW-2_000}
   ]
  },
  now:NOW
 });
 assert.equal(twoAlerts.counts.alert,2,'two independent failing nodes must both be counted');

 // 4) dev.aidebug expired heap on hub.map must NOT be double-counted onto hub.entry
 const devAidebug=buildCenterDirectReadout({
  center:{id:'dev.aidebug',label:'AIDEBUG',region:true},
  members:[{id:'hub.map',label:'中枢运行态势'},{id:'hub.entry',label:'顶栏中枢'}],
  senseState,now:NOW
 });
 assert.match(devAidebug.staleDetail,/含 1 项过期记录（中枢运行态势）/);
});

test('city-guide liveStatus surfaces active runtime alerts ahead of stale nodes in 关注 filter without breaking static mode',()=>{
 const {fakeDoc,root}=makeFakeDoc();
 const origCreate=fakeDoc.createElement.bind(fakeDoc);
 const makeGuideEl=tag=>{
  const el=origCreate(tag);
  el.value='';el.placeholder='';el.focus=()=>{};el.select=()=>{};
  el.closest=()=>null;
  el.contains=t=>t===el||el.children.some(c=>c.contains?.(t));
  return el;
 };
 fakeDoc.createElement=tag=>{
  const el=makeGuideEl(tag);
  Object.defineProperty(el,'innerHTML',{set(){
   const panel=makeGuideEl('section');panel.hidden=true;
   const inp=makeGuideEl('input'),bar=makeGuideEl('div'),list=makeGuideEl('div'),foot=makeGuideEl('small');
   panel.replaceChildren(inp,bar,list,foot);
   const area=makeGuideEl('div');area.hidden=true;
   const b1=makeGuideEl('button'),b2=makeGuideEl('button');b2.append(makeGuideEl('span'));
   area.replaceChildren(b1,b2);
   el.replaceChildren(panel,area);
  }});
  return el;
 };
 fakeDoc.createDocumentFragment=()=>makeGuideEl('fragment');
 const stage=makeGuideEl('div');
 root.append(stage);

 const idx=cityIndex({blocks:[],buildings:[],components:[],edges:[]},[
  {id:'settings.main',label:'设置页',zone:'runtime.settings',state:'unknown'},
  {id:'browser.surface',label:'浏览器',zone:'runtime.shell',state:'unknown'},
  {id:'os.home',label:'首页',zone:'runtime.chat',state:'unknown'}
 ]);
 const liveMap=new Map([['settings.main','stale'],['browser.surface','alert']]);
 const guide=createCityGuide({
  stage,select(){},prepare(){},back(){},onClose(){},
  liveStatus:()=>liveMap
 });
 guide.update(idx,{snapshot:{state:'pass',detail:'ok'}});
 const filterBtns=stage.querySelectorAll('.city-filters')[0]?.children || stage.children[0].children[0].children[1].children;
 const attBtn=filterBtns.find(b=>b.dataset.mode==='关注');
 assert.equal(attBtn.textContent,'关注 2','live alert + stale must appear in 关注 count');
 attBtn.onclick();
 const resList=stage.children[0].children[0].children[2];
 const items=resList.children.filter(c=>c.className==='city-result');
 assert.equal(items.length,2);
 assert.equal(items[0].dataset.cityId,'browser.surface','live alert must sort ahead of stale');
 assert.match(items[0].allText(),/实时异常/);
 assert.equal(items[1].dataset.cityId,'settings.main');
 assert.match(items[1].allText(),/已过期/);
});

test('insights and map wire real Core requestTelemetry and hostTelemetry into 5-dim status, single-node and center readouts with dedup and privacy',()=>{
 const reqFail={
  schema:'aieyra.hub.core-request-telemetry/1',
  freshness:'fresh',
  state:'fail',
  latestAt:new Date(NOW-10_000).toISOString(),
  observedAt:new Date(NOW).toISOString(),
  totalRequests:12,
  outcomes:{succeeded:9,failed:2,cancelled:1,stream_error:0,retried:1,unknown:0},
  usage:{reportedCount:9,estimatedCount:1,unknownCount:2,reported:{cacheRate:42}},
  ttft:{firstByteMs:{p50:280},firstEventMs:{p50:340}},
  retries:{total:1},
  recovery:{recovered:false},
  nodeIds:['core.provider','core.usage','api.models','api.records','desktop.records'],
  summary:'should-not-forward-untrusted-prompt-SECRET_XYZ',
 };
 const hostWarn={
  schema:'aieyra.hub.host-resource-telemetry/1',
  freshness:'fresh',
  state:'watch',
  sampledAt:new Date(NOW-8_000).toISOString(),
  observedAt:new Date(NOW).toISOString(),
  storage:{state:'watch',diskUsedPercent:88},
  resources:{state:'pass',memoryUsedPercent:54,cpuPercent:19},
  network:{state:'pass',externalInterfaces:1},
  anomalies:[{code:'disk_high',severity:'warn',category:'storage',summary:'C:\\Users\\alice\\secret.key'}],
  nodeIds:['hub.desktop-host','core.storage','hub.sensing'],
 };

 // 1) Five-dim core status model surfaces models alert + storage watch from real telemetry.
 const model=buildCoreStatusModel({
  senseState:{enabled:true,rows:[],outcomes:[]},
  requestTelemetry:reqFail,
  hostTelemetry:hostWarn,
  now:NOW,
 });
 const modelsLayer=model.layers.find(l=>l.id==='models');
 const storageLayer=model.layers.find(l=>l.id==='storage');
 assert.equal(modelsLayer.status,'alert');
 assert.equal(modelsLayer.source,'本机模型请求账本');
 assert.match(modelsLayer.metric,/12 次请求/);
 assert.match(modelsLayer.metric,/失败 2/);
 assert.match(modelsLayer.metric,/340ms/);
 assert.ok(!modelsLayer.metric.includes('SECRET_XYZ'));
 assert.equal(storageLayer.status,'watch');
 assert.equal(storageLayer.source,'桌面宿主资源采样');
 assert.match(storageLayer.metric,/磁盘 88%/);
 assert.ok(!storageLayer.metric.includes('secret.key'));

 // 2) Single-node readout respects ownership & center readout deduplicates shared evidenceKey.
 const provNode=buildNodeDirectReadout({node:{id:'core.provider',label:'请求响应'},requestTelemetry:reqFail,hostTelemetry:hostWarn,now:NOW});
 assert.equal(provNode.status,'alert');
 assert.equal(provNode.source,'本机模型请求账本');
 const storNode=buildNodeDirectReadout({node:{id:'core.storage',label:'存储持久化'},requestTelemetry:reqFail,hostTelemetry:hostWarn,now:NOW});
 assert.equal(storNode.status,'watch');
 assert.equal(storNode.source,'桌面宿主资源采样');
 const browserNode=buildNodeDirectReadout({node:{id:'browser.surface',label:'浏览器'},requestTelemetry:reqFail,hostTelemetry:hostWarn,now:NOW});
 assert.equal(browserNode.status,'insufficient','unrelated node must never inherit request/host telemetry');

 const center=buildCenterDirectReadout({
  center:{id:'runtime.core',label:'核心层',region:true},
  members:[{id:'core.provider',label:'请求响应'},{id:'core.usage',label:'用量计量'},{id:'core.storage',label:'存储持久化'}],
  requestTelemetry:reqFail,
  hostTelemetry:hostWarn,
  now:NOW,
 });
 assert.equal(center.counts.alert,1,'two model nodes sharing one Core ledger must deduplicate to 1 alert');
 assert.equal(center.counts.watch,1,'host resource watch counts once');

 // 3) Empty, unknown-only, stale, and future-dated telemetry never fabricate steady/pass.
 const reqUnknown={...reqFail,state:'unknown',outcomes:{succeeded:0,failed:0,cancelled:0,stream_error:0,retried:0,unknown:5}};
 const unkNode=buildNodeDirectReadout({node:{id:'core.provider',label:'请求响应'},requestTelemetry:reqUnknown,now:NOW});
 assert.equal(unkNode.status,'learning','unknown-only Core ledger must not fabricate steady/pass');
 const reqFuture={...reqFail,state:'pass',latestAt:new Date(NOW+3600_000).toISOString()};
 const futNode=buildNodeDirectReadout({node:{id:'core.provider',label:'请求响应'},requestTelemetry:reqFuture,now:NOW});
 assert.equal(futNode.status,'insufficient','future-dated Core telemetry must be ignored');
 const hostStale={...hostWarn,freshness:'stale',state:'unknown'};
 const staleStor=buildNodeDirectReadout({node:{id:'core.storage',label:'存储持久化'},hostTelemetry:hostStale,now:NOW});
 assert.equal(staleStor.status,'stale');

 // 4) map.mjs forwards requestTelemetry and hostTelemetry into insights & live refresh.
 const mapSrc=fs.readFileSync(new URL('./map.mjs',import.meta.url),'utf8');
 assert.match(mapSrc,/requestTelemetry:\s*last\?\.requestTelemetry/);
 assert.match(mapSrc,/hostTelemetry:\s*last\?\.hostTelemetry/);
 assert.match(mapSrc,/updateRuntimeTelemetry/);
});

test('real summarizeCoreRequests output drives insights 5-dim status & node readout for reported/estimated/unknown/retry/recovered and partial_output/stale counterexamples',async()=>{
 const {summarizeCoreRequests}=await import('./runtime-telemetry.mjs');
 const iso=ms=>new Date(NOW-ms).toISOString();
 const realRows=[
  {at:iso(7000),host:'api.example.test',model:'gpt-5',kind:'model:retry:http_503',outcome:'retried',error_category:'http_503',http_status:503,attempt:1,usage_status:'unknown',input:0,output:0,duration_ms:190},
  {at:iso(6000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'failed',error_category:'http_502',http_status:502,attempt:1,usage_status:'unknown',input:0,output:0,duration_ms:220},
  {at:iso(5000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'stream_error',error_category:'unexpected_eof',attempt:1,partial_output:true,usage_status:'estimated',estimated:true,input:600,output:45,duration_ms:820,timing:{first_byte_ms:160}},
  {at:iso(4000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:2,usage_status:'reported',reported:true,input:1000,output:120,cached:500,duration_ms:910,timing:{first_byte_ms:140,first_event_ms:180}},
  {at:iso(3000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',reported:true,input:900,output:110,cached:450,duration_ms:860,timing:{first_byte_ms:130,first_event_ms:170}},
  {at:iso(2000),host:'api.example.test',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',reported:true,input:950,output:115,cached:475,duration_ms:880,timing:{first_byte_ms:135,first_event_ms:175}},
 ];
 const realReq=summarizeCoreRequests(realRows,{now:NOW});
 const core=buildCoreStatusModel({senseState:{enabled:true,rows:[],outcomes:[]},requestTelemetry:realReq,now:NOW});
 const models=core.layers.find(l=>l.id==='models');
 assert.equal(models.status,'recovered','real recovered Core ledger must drive models layer to recovered');
 assert.match(models.metric,/6 次请求/,'must read sampleCount from real summarizeCoreRequests output');
 assert.match(models.metric,/实报 3/);
 assert.match(models.metric,/估算 1/);
 assert.match(models.metric,/未知 2/);
 assert.match(models.metric,/重传 1/);
 assert.match(models.metric,/部分输出 1/);
 assert.match(models.metric,/失败后已恢复/);

 const node=buildNodeDirectReadout({node:{id:'core.provider',label:'请求响应'},requestTelemetry:realReq,now:NOW});
 assert.equal(node.status,'recovered');
 assert.match(node.summary,/失败后已恢复/);

 // Stale counterexample from real summarizeCoreRequests -> status=stale, never recovered
 const staleReq=summarizeCoreRequests(realRows,{now:NOW+48*3600*1000});
 const staleNode=buildNodeDirectReadout({node:{id:'core.provider',label:'请求响应'},requestTelemetry:staleReq,now:NOW+48*3600*1000});
 assert.equal(staleNode.status,'stale');
});

test('insights cultivation panel renders verifiedShare and cacheRate alongside honest pending fallback for unknown source',async()=>{
 const {fakeDoc,root}=makeFakeDoc();
 const snapshot={
  fleet:{acceptedProposals:4,pendingProposals:2,activeSuppliers:3},
  summary:[{source:'metered',requests:5,input:1000,output:200,cached:600,cacheKnown:5}],
  missing:0,
  efficiency:[
   {source:'metered',accepted:4,rejected:1,reverted:0,attribution:80,acceptance:80,regression:0,cost:300,verifiedShare:72.5,cacheRate:60},
   {source:'unknown',accepted:0,rejected:0,reverted:0,attribution:null,acceptance:null,regression:null,cost:null,verifiedShare:null,cacheRate:null},
  ],
  attribution:[],
  sources:[],
  work:[],
  history:[],
  selected:null,
 };
 const api={hub:async req=>req.action==='cultivation'?{ok:true,data:snapshot}:{ok:false}};
 const panel=attachInsights({
  root,api,
  data:{buildId:'b1',network:{nodes:[{id:'hub.map',label:'中枢地图',module:'hub-dev'}]},checkRows:{}},
  node:{id:'hub.map',label:'中枢地图'}
 });
 await new Promise(r=>setTimeout(r,20));
 const text=root.allText();
 assert.match(text,/有效占比 72\.5%/,'must display metered verifiedShare');
 assert.match(text,/缓存 60%/,'must display metered cacheRate');
 assert.match(text,/有效占比 待测/,'unknown source verifiedShare must stay 待测');
 assert.match(text,/缓存 待测/,'unknown source cacheRate must stay 待测');
 panel?.close?.();
});

test('real summarizeHostResources disk_low and loopback_unavailable anomalies surface in 5-dim status & node readout',async()=>{
 const {summarizeHostResources}=await import('./runtime-telemetry.mjs');
 const hostTele=summarizeHostResources({
  host:{
   observedAt:new Date(NOW-1500).toISOString(),
   hardware:{
    cpu:{utilizationPercent:25,logicalCores:8},
    memory:{totalBytes:16*1024**3,freeBytes:8*1024**3,usedPercent:50},
    disk:{totalBytes:100*1024**3,availableBytes:8*1024**3,usedPercent:92},
   },
   network:{externalInterfaces:1,ipv4Up:true,ipv6Up:false,loopbackUp:false},
   processCount:5,
   totalResidentBytes:256*1024**2,
  },
 },{now:NOW});
 assert.equal(hostTele.state,'fail');
 const core=buildCoreStatusModel({senseState:{enabled:true,rows:[],outcomes:[]},hostTelemetry:hostTele,now:NOW});
 const storageLayer=core.layers.find(l=>l.id==='storage');
 assert.equal(storageLayer.status,'alert');
 assert.match(storageLayer.metric,/磁盘偏低/,'disk_low must render in storage layer metric');
 assert.match(storageLayer.metric,/本机回环不可用/,'loopback_unavailable must render in storage layer metric');
 const nodeView=buildNodeDirectReadout({node:{id:'core.storage',label:'存储持久化'},hostTelemetry:hostTele,now:NOW});
 assert.equal(nodeView.status,'alert');
 assert.match(nodeView.summary,/磁盘偏低/);
 assert.match(nodeView.summary,/本机回环不可用/);
});

test('静态绑定不能代替实窗，评级汇总和直接读取使用相同来源',()=>{
 const node={id:'core.launch',total:4,checkIds:['map.disk-build','map.core-build','map.runtime-build','foundation.launch']};
 const checkRows=Object.fromEntries(node.checkIds.map((id,i)=>[id,{id,state:i===3?'unknown':'pass',source:i===3?'registered':'static'}]));
 const quality=assessQuality({nodes:[node]},checkRows,{buildId:'a',time:NOW});
 for(const input of [{checkRows},{quality},{quality:{nodes:{'core.launch':{evidence:{}}}},checkRows}]){
  const r=buildNodeDirectReadout({node,now:NOW,...input});
  assert.equal(r.status,'insufficient');
  assert.equal(r.source,'本版静态检查');
  assert.match(r.summary,/静态.*3.*暂无隔离回放通过记录/);
  assert.equal(r.statusLabel,'待补证');
  const center=buildCenterDirectReadout({center:'test',members:[{id:'unknown'},node],now:NOW,...input});
  assert.equal(center.status,'insufficient');
  assert.equal(center.statusLabel,'待补证');
  assert.equal(center.counts.coveredNodes,0);
  assert.equal(center.counts.insufficient,2);
  assert.equal(center.counts.partialChecks,1);
  assert.match(center.summary,/1 待补证.*1 缺测.*静态通过 3 项/);
  assert.doesNotMatch(center.summary,/暂无运行采样与本版检查/);
 }
 checkRows['map.core-build'].state='fail';
 const bad=buildNodeDirectReadout({node,checkRows,now:NOW});
 assert.equal(bad.status,'alert');
 assert.equal(bad.source,'本版静态检查');
});
test('未知来源、错版和只测一部分均不宣称实窗正常',()=>{
 const node={id:'hub.map',total:2,checkIds:['center.map','center.wheel']};
 const checkRows={'center.map':{state:'pass',source:'isolated-window'},'center.wheel':{state:'unknown'}};
 const run=()=>buildNodeDirectReadout({node,checkRows,now:NOW,buildId:'same'});
 assert.equal(run().status,'insufficient');
 checkRows['center.wheel']={state:'pass',source:'isolated-window',buildId:'other'};
 assert.equal(run().status,'stale');
 checkRows['center.wheel'].buildId='same';
 assert.equal(run().source,'本版隔离回放');
 assert.match(run().summary,/隔离回放 2/);
 assert.equal(run().status,'insufficient');
 assert.match(run().summary,/独立场景/);
 assert.doesNotMatch(run().freshness,/静态/);
 checkRows['center.map'].source='registered';
 assert.notEqual(run().source,'本版隔离回放');
 const legacy=buildNodeDirectReadout({node:{id:'hub.map',state:'pass',passed:1,total:1},now:NOW});
 assert.notEqual(legacy.source,'本版隔离回放');
 assert.notEqual(legacy.status,'steady');
});

test('隔离回放覆盖充分时只显示检查通过，不计入其他节点的回执',()=>{
 const checkIds=['center.map','center.wheel','center.library','center.reading','center.city','center.module-evidence','center.readonly','center.domains','topbar.program-usage'];
 const node={id:'hub.map',checkIds,total:checkIds.length};
 const checkRows=Object.fromEntries(checkIds.map(id=>[id,{id,state:'pass',scene:id.split('.')[0],source:'isolated-window'}]));
 const read=()=>buildNodeDirectReadout({node,checkRows,now:NOW});
 assert.equal(read().status,'steady');
 assert.equal(read().statusLabel,'检查通过');
 assert.equal(read().source,'本版隔离回放');
 checkRows['topbar.program-usage'].nodeId='other';
 assert.equal(read().status,'insufficient');
});
