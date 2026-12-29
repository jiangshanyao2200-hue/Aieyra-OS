'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | Verified account, growth transport and the settings repository.
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createOfficialAccount,ACCOUNT}=require('../host/official-account.cjs');
const {createCommunityClient}=require('../host/community.cjs');
const {createSettingsUpdates}=require('../host/settings-updates.cjs');
const {createRepositoryUpdates}=require('../host/repository-updates.cjs');

test('Key 目录拒绝不影响真实宿主的登录、仓库核对与读取，真正退出后旧轮次不可使用',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'repository-community-'));
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
 const file='核心/OS/Client/Desktop/ui/example.mjs',content='一份签发稿';
 fs.mkdirSync(path.join(root,'Client/Desktop/ui'),{recursive:true});
 const digest=sha(content),revision=sha(JSON.stringify([[file,digest]]));
 const release={product:'aieyra-os',channel:'stable',id:'test.2',version:'1.0.2',sequence:2,sourceRevision:revision,
  summary:'修复更新连接',publishedAt:new Date().toISOString(),artifacts:[{name:'test.zip',size:1,sha256:digest}]};
 const bytes=Buffer.from(JSON.stringify(release));
 const envelope={algorithm:'Ed25519',payload:bytes.toString('base64'),signature:crypto.sign(null,bytes,privateKey).toString('base64')};
 const origin='https://cloud.invalid',sync=[];
 const community=createCommunityClient({origin,fetchImpl:async(url,options)=>{
  if(url.endsWith('/start'))return Response.json({flow:'f',authorizationUrl:ACCOUNT+'/aieyra/os/authorize?flow=f'});
  if(url.endsWith('/exchange'))return Response.json({user:{id:'11'},accessToken:'x'.repeat(43),expiresAt:Date.now()+600000,growth:1});
  if(url.endsWith('/logout'))return Response.json({ok:true});
  assert.ok(url.endsWith('/growth/sync'));
  const p=JSON.parse(options.body);sync.push([p.action,options.headers['x-os-nonce']]);
  if(sync.length===1)throw new DOMException('timeout','TimeoutError');
  if(p.action==='repository')return Response.json({ok:true,revision,branch:'stable',files:[{path:file,digest}],total:1,envelope});
  assert.equal(p.action,'repository_file');
  return Response.json({ok:true,revision,file:{path:file,digest,content}});
 }});
 const cookies=new EventEmitter();cookies.get=async()=>[{name:'session'}];
 let expired=false;
 const api={cookies,setPermissionRequestHandler(){},setPermissionCheckHandler(){},async fetch(url){
  if(url.includes('/api/token/')||expired)return new Response(null,{status:401});
  if(url.includes('/authorize'))return Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f&code=c'});
  return Response.json({success:true,data:{id:11,status:1}});
 }};
 const account=createOfficialAccount({session:{fromPartition:()=>api},community});
 t.after(()=>{account.close();community.close();fs.rmSync(root,{recursive:true,force:true});});
 const repository=createRepositoryUpdates({root,community,publicKey});
 const settings=createSettingsUpdates({community,home:()=>({session_id:'test'})});
 const loggedIn=async()=>(await settings({action:'status'})).repositorySignedIn;
 assert.equal(await loggedIn(),false);
 assert.match((await account.refresh()).keysNotice,/401/);
 assert.equal(await loggedIn(),true);
 const r=await repository({action:'repository_check'});
 assert.equal(r.summary,release.summary);assert.equal(r.version,release.version);assert.equal(r.files[0].state,'new');
 assert.equal(sync.length,2);assert.notEqual(sync[0][1],sync[1][1]);
 const request={action:'repository_diff',round:r.round,path:file};
 assert.deepEqual(await repository(request),{ok:true,before:'',after:content});
 expired=true;await account.refresh();
 assert.equal(await loggedIn(),false);await assert.rejects(repository(request),/登录/);
 assert.equal(sync.length,3);
});
