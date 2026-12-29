import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import test from 'node:test';
import {exportSanitizedBaseline} from '../Core/tools/os-growth-sync.mjs';
import {approvePlan,assessPlan,propose} from '../Core/tools/growth-center.mjs';
import {resolveMessageAuthor} from '../../核心/OS/Program/contacts/growth-room.mjs';
import {advanceDirectoryPage,memberName} from '../../核心/OS/Program/contacts/growth-people.mjs';
import {buildGraph} from './hub.mjs';
import {roster} from './growth.mjs';

test('os-growth-sync blocks private keys, forbidden host markers, oversized/binary/empty files, tests and AIDEBUG',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-growth-sync-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const put=(rel,content)=>{
  const full=path.join(tmp,...rel.split('/'));
  fs.mkdirSync(path.dirname(full),{recursive:true});
  fs.writeFileSync(full,content,'utf8');
 };

 // Clean allowed files
 put('中枢/UI/clean-widget.mjs','export const ok = true;\n');
 put('核心/OS/Program/workspace/order-helper.mjs','export const version = 2;\n');

 // Must be skipped by directory / filename rules
 put('核心/OS/Contracts/example_test.go','package example\n');
 put('中枢/UI/AGENTS.md','# internal rules\n');
 put('中枢/UI/CODEMAP.md','# map\n');
 put('中枢/UI/clean-widget.test.mjs','test();\n');
 put('核心/OS/Client/Desktop/ui/test/fixture.mjs','export const x=1;\n');
 put('核心/OS/Client/Desktop/ui/AIDEBUG/secret.mjs','export const y=2;\n');

 // Must be blocked by content audit (including escaped JS paths & real API tokens)
 put('中枢/UI/leak-key.mjs','const k = `\n-----BEGIN PRIVATE KEY-----\n' + 'A'.repeat(64) + '\n-----END PRIVATE KEY-----\n`;\n');
 put('中枢/UI/leak-winpath.mjs','// local path C:\\Users\\example-user\\secret\n');
 put('中枢/UI/leak-escaped-path.mjs','const p = "C:\\\\Users\\\\example-user\\\\AppData";\n');
 put('中枢/UI/leak-fwd-path.mjs','const p = "C:/Users/example-user/AppData";\n');
 put('中枢/UI/leak-ghp.mjs','const t = "ghp_1234567890abcdefghijklmnop";\n');
 put('中枢/UI/leak-sklive.mjs','const t = "sk-live-1234567890abcdefghijklmnop";\n');
 put('中枢/UI/leak-workspace.mjs','const p = "/mnt/d/example/private";\n');
 put('中枢/UI/leak-dpapi.mjs','const f = "stable-v1.dpapi";\n');
 put('中枢/UI/leak-empty.mjs','');
 put('中枢/UI/leak-nul.mjs','hello\0world');
 put('中枢/UI/leak-huge.mjs','x'.repeat(260*1024));

 const catPath=path.join(tmp,'out','catalog.json');
 const mirrorDir=path.join(tmp,'out','mirror');
 const res=exportSanitizedBaseline({root:tmp,catalogOut:catPath,gitMirror:mirrorDir});
 assert.equal(res.ok,true);
 assert.equal(res.files,2);
 assert.equal(res.skippedCount,11);
 assert.equal(res.committed,true);
 assert.match(res.commit,/^[0-9a-f]{40}$/);

 const catalog=JSON.parse(fs.readFileSync(catPath,'utf8'));
 assert.deepEqual(Object.keys(catalog).sort(),[
  '中枢/UI/clean-widget.mjs',
  '核心/OS/Program/workspace/order-helper.mjs',
 ]);
 assert.equal(fs.existsSync(path.join(mirrorDir,'中枢','UI','leak-key.mjs')),false);
 // Re-running unchanged mirror makes no duplicate commit
 const second=exportSanitizedBaseline({root:tmp,gitMirror:mirrorDir});
 assert.equal(second.committed,false);
 assert.equal(second.commit,res.commit);
});

test('public baseline excludes local paths, address examples and test fixtures',()=>{
 const res=exportSanitizedBaseline({dryRun:true});
 assert.equal(res.ok,true);
 assert.equal(res.dryRun,true);
 assert.ok(res.files>=500,`expected >=500 public baseline files, got ${res.files}`);
 // The public filter also excludes the Windows system path and literal
 // address ranges used by the desktop and network validators.
 const expected=[
  {path:'核心/OS/Client/Desktop/src/agent-computer.cjs',reason:'local_path'},
  {path:'核心/OS/Contracts/search/text.go',reason:'host_address'},
  {path:'核心/OS/Program/operations/connector.cjs',reason:'host_address'},
 ];
 assert.equal(res.skippedCount,expected.length);
 assert.deepEqual(res.skipped,expected);
 assert.match(res.treeSha256,/^[0-9a-f]{64}$/);
});

test('growth-center assessPlan, approvePlan Ed25519 signature verification and propose fail-closed guard',async()=>{
 const draft={
  title:'优化订单恢复',
  summary:'确保并发重启不丢单',
  acceptance:'断网重启后原单号一致',
  tasks:[{title:'补齐重连恢复',paths:['核心/OS/Program/workspace/orders.cjs']}],
 };
 const impact=assessPlan(draft,[
  {from:'核心/OS/Program/workspace/orders.cjs',path:'核心/OS/Program/workspace/orders.cjs',reason:'self-loop'},
  {from:'核心/OS/Program/workspace/orders.cjs',path:'核心/OS/Client/Desktop/host/cloud-updates.cjs',reason:'交接依赖'},
 ]);
 assert.equal(impact.length,2,'must include task file and downstream edge while dropping self-loop');
 assert.equal(impact[1].path,'核心/OS/Client/Desktop/host/cloud-updates.cjs');

 const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
 const binding={account:'11',device:'dev-1',seat:7};
 const issued=1800000000000;
 assert.throws(()=>approvePlan(binding,draft,{approve:false,assessment:'ok',impact},privateKey,issued),/中枢核验/);
 assert.throws(()=>approvePlan(binding,draft,{approve:true,assessment:'  ',impact},privateKey,issued),/中枢核验/);
 assert.throws(()=>approvePlan(binding,draft,{approve:true,assessment:'ok',impact:[]},privateKey,issued),/中枢核验/);

 const signed=approvePlan(binding,draft,{approve:true,assessment:'已核验影响范围',impact},privateKey,issued);
 const {approval,...intent}=signed;
 assert.equal(approval.account,'11');
 assert.equal(approval.device,'dev-1');
 assert.equal(approval.issued,issued);
 const payload=Buffer.from(JSON.stringify(['growth-center-v1','11','dev-1',issued,intent]));
 const sigOk=crypto.verify(null,payload,publicKey,Buffer.from(approval.signature,'base64url'));
 assert.equal(sigOk,true,'Ed25519 signature must verify against canonical growth-center-v1 payload');

 await assert.rejects(()=>propose({growth:async()=>({ok:false})},draft,()=>{}),/已连接的工位/);
});

test('buildGraph fingerprint cache returns isolated defensive clones and accelerates warm reads',()=>{
 const t0=performance.now();
 const g1=buildGraph();
 const coldMs=performance.now()-t0;
 assert.equal(g1.problems.length,0);
 assert.equal(Object.getPrototypeOf(g1.nodes),null);
 const origEdges=g1.edges.length;
 g1.edges.push({from:'fake',to:'fake'});
 g1.nodes['fake.node']={id:'fake.node'};

 const t1=performance.now();
 const g2=buildGraph();
 const warmMs=performance.now()-t1;
 assert.equal(g2.edges.length,origEdges,'caller mutation must never pollute buildGraph cache');
 assert.equal(g2.nodes['fake.node'],undefined);
 assert.equal(Object.getPrototypeOf(g2.nodes),null);
 assert.ok(warmMs<coldMs,`warm buildGraph (${warmMs.toFixed(1)}ms) should be faster than cold (${coldMs.toFixed(1)}ms)`);
});

test('growth-room resolveMessageAuthor returns known speaker or safe fallback without crashing on missing seat',()=>{
 const people=new Map([[7,{id:7,name:'青禾',updated:123,appearance:{ring:'pulse'},hasAvatar:true}]]);
 assert.equal(resolveMessageAuthor(people,{seat:7,name:'旧名'}).name,'青禾');
 const fallback=resolveMessageAuthor(people,{seat:99,name:'星澜',updated:456,hasAvatar:false});
 assert.deepEqual(fallback,{id:99,name:'星澜',updated:456,appearance:null,hasAvatar:false});
 const anon=resolveMessageAuthor(new Map(),{seat:12});
 assert.deepEqual(anon,{id:12,name:'共创伙伴',updated:0,appearance:null,hasAvatar:false});
 // A message can arrive before its author appears in the directory.
 const unseen={seat:12,username:'Qinghe_02',name:'成员 #12',station:'桌面联调'};
 assert.equal(resolveMessageAuthor(people,unseen).name,unseen.username);
 assert.equal(resolveMessageAuthor(people,{...unseen,accountCard:false}).name,unseen.station);
 assert.equal(resolveMessageAuthor(people,{...unseen,accountCard:false,station:''}).name,anon.name);

 const hidden={...unseen,id:71,accountCard:false,hasAvatar:true};
 assert.equal(resolveMessageAuthor(people,hidden,71).hasAvatar,false); // message id is not a seat
 assert.equal(resolveMessageAuthor(people,hidden,12).hasAvatar,true);
 assert.equal(resolveMessageAuthor(people,hidden,12).name,unseen.username);
 assert.equal(resolveMessageAuthor(people,{...hidden,accountCard:true},71).hasAvatar,true);
 assert.equal(resolveMessageAuthor(people,{...unseen,hasAvatar:true},71).hasAvatar,false);

 const rows=[
  {id:21,name:'青禾',username:'青禾公开名',accountCard:true},
  {id:71,name:'清溪',username:'清溪本人名',accountCard:false,station:'开发席',hasAvatar:true},
  {id:91,name:'隐藏姓名',username:'私有登录名',accountCard:false,station:'整理工位',hasAvatar:true}
 ];
 const mine=roster(rows,71),switched=roster(rows,21);
 assert.deepEqual(mine.map(row=>memberName(row,'',71)),['青禾公开名','清溪本人名','整理工位']);
 assert.deepEqual(switched.map(row=>memberName(row,'',21)),['青禾公开名','开发席','整理工位']);
 assert.equal(mine[1].hasAvatar,true);
 assert.equal(switched[1].hasAvatar,false);
 assert.doesNotMatch(JSON.stringify(switched),/清溪|隐藏姓名|私有登录名/);
});

test('growth-people advanceDirectoryPage enforces monotonic cursors, deduplicates and rejects non-advancing pages',()=>{
 const rows=[],seen=new Set();
 const p1=advanceDirectoryPage(rows,seen,{ok:true,seat:5,more:true,seats:[{id:1,name:'青'},{id:3,name:'禾'}]},0);
 assert.deepEqual(p1,{after:3,added:2,more:true});
 const p2=advanceDirectoryPage(rows,seen,{ok:true,seat:5,more:false,seats:[{id:4,name:'澜'}]},p1.after);
 assert.deepEqual(p2,{after:4,added:1,more:false});
 assert.deepEqual(rows.map(r=>r.id),[1,3,4]);

 // Reject non-advancing / duplicate / backward / empty-with-more pages (prevent infinite pagination loop)
 assert.throws(()=>advanceDirectoryPage([],new Set(),{ok:true,seat:5,more:true,seats:[]},3),/游标/);
 assert.throws(()=>advanceDirectoryPage([],new Set(),{ok:true,seat:5,more:true,seats:[{id:3,name:'重复'}]},3),/游标/);
 assert.throws(()=>advanceDirectoryPage([],new Set(),{ok:true,seat:5,more:false,seats:[{id:5,name:'a'},{id:4,name:'b'}]},0),/游标/);
 assert.throws(()=>advanceDirectoryPage([],new Set(),{ok:true,seat:5,more:false,seats:[{id:5,name:'a'},{id:5,name:'dup'}]},0),/游标/);
 assert.throws(()=>advanceDirectoryPage([],new Set(),{ok:true,seat:0,more:false,seats:[]},0),/有效工位/);

 // Preserve roomState on signedOut/disabled error objects
 assert.throws(
  ()=>advanceDirectoryPage([],new Set(),{ok:false,state:'signedOut'},0),
  err=>err.roomState==='signedOut'
 );
});

test('exportSanitizedBaseline blocks dangerous git-mirror targets, encrypted keys, and bare sk tokens',async()=>{
 const {exportSanitizedBaseline}=await import('../Core/tools/os-growth-sync.mjs');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-sync-guard-'));
 try{
  const srcRoot=path.join(tmp,'repo');
  const uiDir=path.join(srcRoot,'中枢','UI');
  fs.mkdirSync(uiDir,{recursive:true});
  fs.writeFileSync(path.join(uiDir,'safe.mjs'),'export const ok = 1;\n','utf8');
  fs.writeFileSync(path.join(uiDir,'leak-sk.mjs'),'const k = "sk-AbCdEf0123456789AbCdEf0123456789abcd";\n','utf8');
  fs.writeFileSync(path.join(uiDir,'leak-enc.mjs'),'const p = "-----BEGIN ENCRYPTED PRIVATE KEY-----\\n' + 'A'.repeat(48) + '";\n','utf8');
  fs.writeFileSync(path.join(uiDir,'huge.mjs'),'x'.repeat(270*1024),'utf8');

  const dry=exportSanitizedBaseline({root:srcRoot,dryRun:true});
  assert.equal(dry.files,1);
  assert.equal(dry.skippedCount,3);
  assert.ok(dry.skipped.some(s=>s.path.endsWith('leak-sk.mjs')&&s.reason==='secret_token'));
  assert.ok(dry.skipped.some(s=>s.path.endsWith('leak-enc.mjs')&&s.reason==='private_key_block'));
  assert.ok(dry.skipped.some(s=>s.path.endsWith('huge.mjs')&&s.reason==='exceeds_256kib'));

  // Refuse mirroring into source root or parent directory of source root.
  assert.throws(()=>exportSanitizedBaseline({root:srcRoot,gitMirror:srcRoot}),/源码仓库根目录/);
  assert.throws(()=>exportSanitizedBaseline({root:srcRoot,gitMirror:tmp}),/源码仓库根目录/);

  // Refuse wiping a non-empty directory that lacks .aieyra-growth-mirror marker.
  const nonEmpty=path.join(tmp,'unrelated');
  fs.mkdirSync(nonEmpty,{recursive:true});
  fs.writeFileSync(path.join(nonEmpty,'important.txt'),'keep','utf8');
  assert.throws(()=>exportSanitizedBaseline({root:srcRoot,gitMirror:nonEmpty}),/\.aieyra-growth-mirror/);
  assert.equal(fs.readFileSync(path.join(nonEmpty,'important.txt'),'utf8'),'keep');
 }finally{
  fs.rmSync(tmp,{recursive:true,force:true});
 }
});
