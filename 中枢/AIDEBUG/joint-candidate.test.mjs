// AI-CHAIN: hub.replays -> link.sharing | 同一基线的独立变更、冲突及失败拆批 | link | link.sharing
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sha} from './project-sources.mjs';
import {openDesk,freeze,merge,split,verify,references} from './joint-candidate.mjs';

function setup(t){
 const store=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-merge-test-'));
 t.after(()=>fs.rmSync(store,{recursive:true,force:true}));
 const files={};
 for(const [file,body] of Object.entries({
  '核心/OS/a.js':'base','核心/OS/remove.js':'old','核心/OS/b.js':'untouched',
  '中枢/AIDEBUG/network.json':JSON.stringify({nodes:[{id:'settings',checkIds:['sera.settings']}],edges:[]}),
  '中枢/AIDEBUG/code-city.json':JSON.stringify({buildings:[
    {path:'核心/OS/a.js',nodes:[],consumers:['核心/OS/b.js']},
    {path:'核心/OS/b.js',nodes:['settings'],consumers:[]}]}),
 })){
  const target=path.join(store,'base',file);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,body);
  files[file]=sha(body);
 }
 const digest=sha(JSON.stringify(Object.entries(files).sort(([a],[b])=>a<b?-1:1)));
 fs.writeFileSync(path.join(store,'baseline.json'),JSON.stringify({files,digest,build:'fixture'}));
 const desk=id=>openDesk(store,id).directory;
 const save=(name,job,files,needs=[])=>freeze(store,name,job,{files,needs,proof:'unit',checks:['sera']});
 return {store,desk,save};
}
const a='核心/OS/a.js',b='核心/OS/b.js',removed='核心/OS/remove.js';
const change=(dir,key,data)=>fs.writeFileSync(path.join(dir,key),data);
test('only sealed edits enter a clean candidate, including additions and deletions',t=>{
 const {store,desk,save}=setup(t);
 const s=desk('settings'),n=desk('navi'),added='核心/OS/add.js';
 change(s,a,'saved');change(s,b,'draft');change(n,b,'unsubmitted');
 fs.unlinkSync(path.join(s,removed));change(s,added,'new');
 const patch=save('settings','s1',[a,added,removed]);
 change(s,a,'later');
 const r=merge(store,'trial',[patch.file]);
 assert.ok(r.ok);assert.ok(r.checks.includes('sera.settings'));
 assert.equal(fs.readFileSync(path.join(r.directory,a),'utf8'),'saved');
 assert.equal(fs.readFileSync(path.join(r.directory,b),'utf8'),'untouched');
 assert.equal(fs.readFileSync(path.join(r.directory,added),'utf8'),'new');
 assert.ok(!fs.existsSync(path.join(r.directory,removed)));
 assert.ok(verify(r.file,r.directory).ok);
 change(r.directory,b,'drift');
 assert.deepEqual(verify(r.file,r.directory).files,[{file:b,kind:'modified'}]);
 assert.throws(()=>merge(store,'trial',[patch.file]),/EEXIST/);
});
test('incompatible edits are returned to the two jobs before candidate materialization',t=>{
 const {store,desk,save}=setup(t);
 change(desk('left'),a,'first');change(desk('right'),a,'second');
 const one=save('left','one',[a]),two=save('right','two',[a]);
 assert.deepEqual(merge(store,'both',[one.file,two.file]).conflicts,[{file:a,job:'two',against:'one'}]);
 assert.ok(!fs.existsSync(path.join(store,'batches','both')));
 assert.equal(fs.readFileSync(path.join(store,'base',a),'utf8'),'base');
});
test('failed batches can be split without dropping a pinned dependency',t=>{
 const {store,desk,save}=setup(t);
 change(desk('left'),a,'first');change(desk('right'),b,'second');
 const one=save('left','one',[a]),two=save('right','two',[b],[one.id]);
 assert.throws(()=>merge(store,'missing',[two.file]),/缺少依赖/);
 assert.deepEqual(split([one.file,two.file]).map(r=>r.files.length),[1,2]);
 assert.ok(merge(store,'together',[one.file,two.file]).ok);
});
test('reject unexpected paths, changed files and forged manifests',t=>{
 const {store,desk,save}=setup(t);
 change(desk('left'),a,'first');
 for(const [i,p] of ['../secret','核心/../secret','核心/OS/../b.js','核心/OS/b.js:stream','核心/OS\\a.js','中枢/AIDEBUG/network.json'].entries())
  assert.throws(()=>save('left','bad'+i,[p]),/源码范围|图谱/);
 const one=save('left','one',[a]);
 change(path.join(path.dirname(one.file),'files'),a,'changed');
 assert.throws(()=>merge(store,'trial',[one.file]),/已改变/);
 fs.writeFileSync(one.file,'{}');
 assert.throws(()=>merge(store,'trial',[one.file]),/已变化/);
});
test('changed baselines and duplicate checkout names fail without replacing existing work',t=>{
 const {store,desk}=setup(t);
 const first=desk('shared');
 change(first,a,'work');
 assert.throws(()=>desk('shared'),/EEXIST/);
 assert.equal(fs.readFileSync(path.join(first,a),'utf8'),'work');
 change(path.join(store,'base'),a,'drift');
 assert.throws(()=>desk('new'),/摘要不符/);
});
test('module plans travel with the source but their progress does not expire binaries',t=>{
 const {store,desk,save}=setup(t);
 const name='文档/AIDEBUG与共用UI执行日志.md',reference='W09';
 fs.mkdirSync(path.join(store,'base','文档'));
 change(path.join(store,'base'),name,reference);
 const file=path.join(store,'baseline.json');
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 data.references={[name]:sha(reference)};
 data.referenceDigest=sha(JSON.stringify(Object.entries(data.references)));
 fs.writeFileSync(file,JSON.stringify(data));
 const working=desk('hub');
 assert.equal(fs.readFileSync(path.join(working,name),'utf8'),reference);
 change(working,a,'changed');
 change(working,name,'unsubmitted');
 assert.throws(()=>save('hub','bad',[name]),/源码范围/);
 const r=merge(store,'copy',[save('hub','one',[a]).file]);
 assert.equal(fs.readFileSync(path.join(r.directory,name),'utf8'),reference);
 assert.ok(!r.missingReferences.includes(name));
 assert.ok(verify(r.file,r.directory).referenceChanges.includes('文档/基建计划.md'));
 change(r.directory,name,'record additional evidence');
 const result=verify(r.file,r.directory);
 assert.ok(result.ok);
 assert.ok(result.referenceChanges.includes(name));
});

test('the active module designs and knowledge sources travel with a new workspace',()=>{
 const base=new URL('../../',import.meta.url),kb=new URL('知识库/',import.meta.url);
 const read=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
 const {ledger}=JSON.parse(read(new URL('中枢/Core/editions/modules.json',base)));
 const required=new Set(Object.values(ledger.designs).filter(file=>file.startsWith('文档/')));
 for(const item of fs.readdirSync(kb,{recursive:true})){
  if(!item.endsWith('.md'))continue;
  const doc=new URL(item.replaceAll('\\','/'),kb);
  for(const [,href] of read(doc).matchAll(/\]\(([^\s)]+\.md(?:#[^\s)]*)?)\)/g)){
   if(!href.startsWith('../'))continue;
   const dest=new URL(href,doc);
   if(!dest.pathname.startsWith(base.pathname))continue;
   const relative=decodeURIComponent(dest.pathname.slice(base.pathname.length));
   if(relative.startsWith('文档/'))required.add(relative);
  }
 }
 assert.equal(new Set(references).size,references.length);
 for(const ref of required)assert.ok(references.includes(ref),'missing handoff source '+ref);
 for(const ref of references){
  // Dated acceptance records are linked by the shared knowledge base.
  assert.match(ref,/^文档\/(?:工程审查\/(?:\d{4}-\d{2}-\d{2}-[\p{L}\d_-]+\/)?)?[^/\\]+\.md$/u);
  if(ref.split('/').length===4)assert.ok(required.has(ref),'unreferenced evidence '+ref);
  assert.ok(fs.existsSync(new URL(ref,base)),ref);
 }
});

test('merge rejects stale cross-baseline changes and allows delete+add case-only rename cleanly',t=>{
 const fp=files=>sha(JSON.stringify(Object.entries(files).sort(([x],[y])=>x<y?-1:x>y?1:0)));
 const {store,desk,save}=setup(t);
 // 1) Freeze change against baseline A, then advance baseline.json validly (modify unrelated file b) -> merge must reject stale baseline!
 const d1=desk('stale-job');
 change(d1,a,'edited-on-old-base');
 const stale=save('stale-job','job-stale',[a]);
 change(path.join(store,'base'),b,'unrelated-base-update');
 const baseFile=path.join(store,'baseline.json');
 const baseData=JSON.parse(fs.readFileSync(baseFile,'utf8'));
 baseData.files[b]=sha('unrelated-base-update');
 baseData.digest=fp(baseData.files);
 fs.writeFileSync(baseFile,JSON.stringify(baseData));
 assert.throws(()=>merge(store,'stale-trial',[stale.file]),/基线已变更/);

 // 2) Fresh setup: job-del deletes 核心/OS/Case.js and job-add creates 核心/OS/case.js -> merge clears canonical name on delete so no false case conflict occurs!
 const s2=setup(t);
 const upper='核心/OS/Case.js',lower='核心/OS/case.js';
 const baseFile2=path.join(s2.store,'baseline.json');
 change(path.join(s2.store,'base'),upper,'export const v = 1;\n');
 const bd2=JSON.parse(fs.readFileSync(baseFile2,'utf8'));
 bd2.files[upper]=sha('export const v = 1;\n');
 bd2.digest=fp(bd2.files);
 fs.writeFileSync(baseFile2,JSON.stringify(bd2));
 const dDel=s2.desk('del-job');
 fs.unlinkSync(path.join(dDel,upper));
 const delSaved=s2.save('del-job','job-del',[upper]);
 const dAdd=s2.desk('add-job');
 fs.unlinkSync(path.join(dAdd,upper));
 change(dAdd,lower,'export const v = 2;\n');
 const addSaved=s2.save('add-job','job-add',[lower],[delSaved.id]);
 const merged=merge(s2.store,'rename-trial',[delSaved.file,addSaved.file]);
 assert.equal(merged.ok,true,`case-only rename across jobs should merge cleanly: ${JSON.stringify(merged)}`);
 assert.equal(fs.existsSync(path.join(merged.directory,lower)),true);
});
