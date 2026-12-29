'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {createRepositoryUpdates}=require('../host/repository-updates.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const a='核心/OS/Client/Desktop/ui/settings.css',b='核心/OS/Client/Desktop/ui/settings.mjs';
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'repository-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 const local=p=>path.join(root,p.slice('核心/OS/'.length));
 fs.mkdirSync(path.dirname(local(a)),{recursive:true});
 for(const p of [a,b])fs.writeFileSync(local(p),'start');
 let change;
 const x={calls:[],sent:[],user:77,signout(){x.user=null;change(false);},local,root};
 function set(sequence,values){
  const files=Object.entries(values).map(([path,text])=>({path,digest:sha(text)}));
  const revision=sha(JSON.stringify(files.map(f=>[f.path,f.digest])));
  const payload=Buffer.from(JSON.stringify({id:'os.'+sequence,version:'1.0.'+sequence,channel:'stable',sequence,product:'aieyra-os',
    publishedAt:new Date().toISOString(),sourceRevision:revision,artifacts:[{name:'test.zip',size:10,sha256:sha('test')}]}));
  x.values=values;x.manifest={revision,files,total:files.length,branch:'stable',
   envelope:{algorithm:'Ed25519',payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')}};
 }
 const community={status:()=>({signedIn:!!x.user,user:{id:x.user}}),subscribe:fn=>change=fn,
  async growth(p){x.calls.push(p);await x.onQuery?.(p);
   if(p.action==='repository')return {ok:true,...x.manifest};
   return {ok:true,revision:x.manifest.revision,file:{path:p.path,digest:p.digest,content:x.values[p.path]}};}};
 const call=createRepositoryUpdates({root,publicKey,community,home:()=>({session_id:'home'}),
  conversation:async p=>{x.sent.push(p);return {ok:true,session:{id:'settings'}};}});
 x.set=set;x.call=call;x.check=()=>call({action:'repository_check'});
 x.apply=(r,paths)=>call({action:'repository_apply',round:r.round,paths});
 x.diff=(r,path)=>call({action:'repository_diff',round:r.round,path});
 x.restore=(r,backup_id=r.rollback?.id)=>call({action:'repository_rollback',round:r.round,backup_id});
 set(1,{[a]:'start',[b]:'start'});return x;
}
test('登录前不请求仓库，清单与更新来源逐项验签，拒绝错误摘要和回退',async t=>{
 const x=fixture(t);x.user=null;await assert.rejects(x.check(),/登录/);assert.equal(x.calls.length,0);
 x.user=77;await x.check();x.manifest.files[0].digest=sha('bad');await assert.rejects(x.check(),/摘要/);
 x.set(2,{[a]:'start'});x.manifest.envelope.signature='bad';await assert.rejects(x.check(),/签名/);
 x.set(2,{[a]:'start'});await x.check();x.set(1,{[a]:'start'});await assert.rejects(x.check(),/回退/);
 x.set(3,{'核心/OS/../settings.js':'bad'});await assert.rejects(x.check(),/文件名/);
});
test('逐文件三方核对，已选择文件可更新，保留本地改动，冲突只交给设置会话',async t=>{
 const x=fixture(t);await x.check();fs.writeFileSync(x.local(b),'mine');
 x.set(2,{[a]:'new',[b]:'incoming'});
 const r=await x.check();assert.deepEqual(r.files.map(v=>v.state),['update','conflict']);
 await assert.rejects(x.apply(r,[a,b]),/冲突/);
 const result=await x.call({action:'repository_assist',paths:[b],round:r.round,request_id:crypto.randomUUID(),session_id:'home'});
 assert(result.accepted);assert(x.sent[1].message.includes(b));assert(!x.sent[1].message.includes(a));
 const saved=await x.apply(r,[a]);assert.equal(saved.applied,1);
 assert.equal(fs.readFileSync(path.join(saved.backup,'0.before'),'utf8'),'start');
 assert.equal(fs.readFileSync(x.local(a),'utf8'),'new');assert.equal(fs.readFileSync(x.local(b),'utf8'),'mine');
 await assert.rejects(x.apply(r,[a]),/重新核对/);
});
test('拉取时退出、账号变更、候选正文被替换都不写入',async t=>{
 const x=fixture(t);await x.check();x.set(2,{[a]:'updated'});
 const r=await x.check();x.values[a]='tampered';await assert.rejects(x.apply(r,[a]),/摘要/);
 x.values[a]='updated';x.onQuery=p=>{if(p.action==='repository_file')x.signout();};
 await assert.rejects(x.apply(r,[a]),/登录/);x.user=88;
 await assert.rejects(x.apply(r,[a]),/重新核对/);assert.equal(fs.readFileSync(x.local(a),'utf8'),'start');
});
test('第二个文件被并发改写时回滚第一个，目录链接禁止读写',async t=>{
 const x=fixture(t);await x.check();x.set(2,{[a]:'next',[b]:'other'});const r=await x.check();
 fs.writeFileSync(x.local(b),'live');await assert.rejects(x.apply(r,[a,b]),/变化/);
 assert.equal(fs.readFileSync(x.local(a),'utf8'),'start');assert.equal(fs.readFileSync(x.local(b),'utf8'),'live');
 const dir=path.dirname(x.local(b));fs.renameSync(dir,dir+'-real');fs.symlinkSync(dir+'-real',dir,'junction');
 assert((await x.check()).files.every(row=>row.state==='blocked'));
});
test('未发布主干与站点文件只供核对，无内容写入权限',async t=>{
 const x=fixture(t);x.set(1,{[a]:'new','官网/后台/a.js':'remote'});
 x.manifest.branch='main';x.manifest.envelope=null;
 const r=await x.check();assert.deepEqual(r.files.map(row=>row.state),['preview','external']);
 await assert.rejects(x.apply(r,[a]),/重新核对/);assert.equal(x.calls.length,1);
});

test('只拉取部分文件时按各自签发版本保留基线，下一版不误报冲突',async t=>{
 const x=fixture(t);await x.check();
 x.set(2,{[a]:'A2',[b]:'B2'});
 const second=await x.check();await x.apply(second,[a]);
 x.set(3,{[a]:'A3',[b]:'B3'});
 const third=await x.check();
 assert.deepEqual(third.files.map(f=>f.state),['update','update']);
 assert.deepEqual(third.files.map(f=>f.base),[sha('A2'),sha('start')]);
 await x.apply(third,[b]);
 fs.writeFileSync(x.local(a),'user changes');
 x.set(4,{[a]:'A4',[b]:'B4'});
 const fourth=await x.check();
 assert.deepEqual(fourth.files.map(f=>f.state),['conflict','update']);
 assert.deepEqual(fourth.files.map(f=>f.base),[sha('A2'),sha('B3')]);
 await x.apply(fourth,[b]);assert.equal(fs.readFileSync(x.local(a),'utf8'),'user changes');
});
test('部分应用和未应用时均拒绝低版本或同序号换稿，损坏的历史清单不能作为写入基线',async t=>{
 const x=fixture(t);await x.check();
 x.set(3,{[a]:'A3',[b]:'B3'});await x.check();
 x.set(2,{[a]:'A2',[b]:'B2'});await assert.rejects(x.check(),/回退/);
 x.set(3,{[a]:'tamper',[b]:'B3'});await assert.rejects(x.check(),/替换/);
 x.set(3,{[a]:'A3',[b]:'B3'});await x.apply(await x.check(),[a]);
 x.set(2,{[a]:'A2',[b]:'B2'});await assert.rejects(x.check(),/回退/);
 const dir=path.join(x.root,'.aieyra-updates','repository');
 const old=fs.readdirSync(dir).find(file=>/^base-[a-f0-9]{64}\.json$/.test(file));assert(old);
 const filename=path.join(dir,old),tree=JSON.parse(fs.readFileSync(filename,'utf8'));
 tree.files[0].digest=sha('tampered');fs.writeFileSync(filename,JSON.stringify(tree));
 x.set(4,{[a]:'A4',[b]:'B4'});await assert.rejects(x.check(),/记录|清单/);
 assert.equal(fs.readFileSync(x.local(b),'utf8'),'start');
});

test('最新备份恢复原文件、撤销新增，保留版本上限且支持再更新',async t=>{
 const x=fixture(t),c='核心/OS/Client/Desktop/ui/extra.mjs';
 assert.equal((await x.check()).rollback,null);
 x.set(2,{[a]:'changed',[b]:'start',[c]:'added'});
 const ready=await x.check();
 assert.ok(ready.ok&&ready.canDiff);assert.equal(ready.version,'1.0.2');
 assert.match(ready.summary,/可更新 2/);assert.equal(ready.counts.same,1);
 assert.deepEqual(await x.diff(ready,c),{ok:true,before:'',after:'added'});
 const result=await x.apply(ready,[a,c]);
 const checked=await x.check();
 assert.deepEqual(checked.rollback,{id:path.basename(result.backup),count:2,version:'1.0.2'});
 await assert.rejects(x.restore(checked,'../old'),/备份/);
 assert.deepEqual(await x.restore(checked),{ok:true,restored:2,version:'1.0.2'});
 assert.equal(fs.readFileSync(x.local(a),'utf8'),'start');assert.equal(fs.existsSync(x.local(c)),false);
 await assert.rejects(x.restore(checked),/重新核对/);
 const again=await x.check();assert.equal(again.rollback,null);
 assert.deepEqual(again.files.map(r=>r.state),['update','same','new']);
 x.set(1,{[a]:'start'});await assert.rejects(x.check(),/回退/);
});

test('逐文件差异只读取本轮已签发的文本，本地改动与账号切换均拒绝旧预览',async t=>{
 const x=fixture(t);await x.check();
 x.set(2,{[a]:'远端',[b]:'start','官网/后台/a.js':'外部'});
 fs.writeFileSync(x.local(a),'本地');
 const review=await x.check();assert.equal(review.counts.conflict,1);
 assert.deepEqual(await x.diff(review,a),{ok:true,before:'本地',after:'远端'});
 const calls=x.calls.length;
 for(const name of [b,'../outside','官网/后台/a.js'])await assert.rejects(x.diff(review,name),/清单/);
 assert.equal(x.calls.length,calls);
 x.values[a]='changed';await assert.rejects(x.diff(review,a),/摘要/);
 x.values[a]='远端';x.onQuery=()=>fs.writeFileSync(x.local(a),'later');
 await assert.rejects(x.diff(review,a),/本机文件/);
 x.onQuery=()=>x.signout();await assert.rejects(x.diff(review,a),/登录/);
});

test('恢复复查整批快照，拒绝后续编辑、换号、替换原稿与过期轮次',async t=>{
 const x=fixture(t);await x.check();x.set(2,{[a]:'A2',[b]:'B2'});
 const installed=await x.apply(await x.check(),[a,b]);
 const r=await x.check();
 x.user=88;await assert.rejects(x.restore(r),/账号/);assert.equal((await x.check()).rollback,null);
 x.user=77;const again=await x.check();
 await assert.rejects(x.restore(r),/重新核对/);
 fs.writeFileSync(x.local(b),'later');
 await assert.rejects(x.restore(again),/已变化/);
 assert.equal(fs.readFileSync(x.local(a),'utf8'),'A2');assert.equal(fs.readFileSync(x.local(b),'utf8'),'later');
 fs.writeFileSync(x.local(b),'B2');
 fs.writeFileSync(path.join(installed.backup,'1.before'),'changed');
 await assert.rejects(x.restore(again),/备份/);
 assert.equal(fs.readFileSync(x.local(a),'utf8'),'A2');assert.equal((await x.check()).rollback,null);
});

test('只检查更高版本仍能恢复最近一批，并保留未选文件的独立基线',async t=>{
 const x=fixture(t);await x.check();x.set(2,{[a]:'A2',[b]:'B2'});
 await x.apply(await x.check(),[a]);
 x.set(3,{[a]:'A3',[b]:'B3'});const r=await x.check();
 assert.equal(r.rollback.version,'1.0.2');await x.restore(r);
 const current=await x.check();
 assert.equal(current.version,'1.0.3');
 assert.deepEqual(current.files.map(row=>row.base),[sha('start'),sha('start')]);
 assert.ok(current.files.every(row=>row.state==='update'));
});

test('恢复途中写入被拒时恢复已移动文件，原备份可再次核对',async t=>{
 const x=fixture(t);await x.check();x.set(2,{[a]:'A2',[b]:'B2'});
 await x.apply(await x.check(),[a,b]);
 const r=await x.check();
 const copy=fs.copyFileSync;
 let failed=false;
 t.mock.method(fs,'copyFileSync',function(from,to,flags){
  if(!failed&&to===x.local(b)&&from.endsWith('1.before')){failed=true;throw Error('系统拒绝写入');}
  return copy(from,to,flags);
 });
 await assert.rejects(x.restore(r),/系统拒绝写入/);
 assert.ok(failed);assert.equal(fs.readFileSync(x.local(a),'utf8'),'A2');assert.equal(fs.readFileSync(x.local(b),'utf8'),'B2');
 assert.equal((await x.check()).rollback.count,2);
});
