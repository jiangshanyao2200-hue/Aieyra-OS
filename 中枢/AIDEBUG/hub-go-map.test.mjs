// goMap 残缺缓存工具链自动回退、显式 GOTOOLCHAIN 尊重与错误路径脱敏回归
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {findHealthyGoToolchain,goMap,sanitizeGoError} from './hub.mjs';
import {project} from './project-sources.mjs';

function makeToolchainCache(t){
 const cache=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-gomodcache-'));
 t.after(()=>fs.rmSync(cache,{recursive:true,force:true}));
 const org=path.join(cache,'golang.org');
 fs.mkdirSync(org,{recursive:true});

 // 残缺的 1.26.8：仅有 bin/go.exe，缺少 VERSION 与 src/bufio
 const broken=path.join(org,'toolchain@v0.0.1-go1.26.8.windows-amd64');
 fs.mkdirSync(path.join(broken,'bin'),{recursive:true});
 fs.writeFileSync(path.join(broken,'bin','go.exe'),'stub');

 // 过旧但完整的 1.26.2：低于 go.mod 最低版本 1.26.8
 const tooOld=path.join(org,'toolchain@v0.0.1-go1.26.2.windows-amd64');
 fs.mkdirSync(path.join(tooOld,'bin'),{recursive:true});
 fs.mkdirSync(path.join(tooOld,'src','bufio'),{recursive:true});
 fs.writeFileSync(path.join(tooOld,'VERSION'),'go1.26.2');
 fs.writeFileSync(path.join(tooOld,'bin','go.exe'),'stub');

 // 完整且满足版本要求的 1.26.12
 const healthy=path.join(org,'toolchain@v0.0.1-go1.26.12.windows-amd64');
 fs.mkdirSync(path.join(healthy,'bin'),{recursive:true});
 fs.mkdirSync(path.join(healthy,'src','bufio'),{recursive:true});
 fs.writeFileSync(path.join(healthy,'VERSION'),'go1.26.12');
 fs.writeFileSync(path.join(healthy,'bin','go.exe'),'stub');

 return {cache,broken,tooOld,healthy};
}

test('findHealthyGoToolchain 跳过残缺与过旧工具链并选出完整候选',t=>{
 const {cache,healthy}=makeToolchainCache(t);
 const found=findHealthyGoToolchain({modCache:cache,platform:'win32',arch:'x64',minVersion:'1.26.8'});
 assert.ok(found);
 assert.equal(found.version,'go1.26.12');
 assert.equal(found.dir,healthy);
 assert.equal(found.bin,path.join(healthy,'bin','go.exe'));
 // 平台不匹配或版本门槛过高时返回 null
 assert.equal(findHealthyGoToolchain({modCache:cache,platform:'linux',arch:'x64',minVersion:'1.26.8'}),null);
 assert.equal(findHealthyGoToolchain({modCache:cache,platform:'win32',arch:'x64',minVersion:'1.27.0'}),null);
});

test('goMap 在默认工具链残缺时自动回退完整缓存，且显式 GOTOOLCHAIN 时不越权回退并脱敏错误',t=>{
 const {cache,healthy}=makeToolchainCache(t);
 const calls=[];
 const samplePkg=JSON.stringify({
  Dir:project('中枢/Core/cmd/aieyra-os'),
  ImportPath:'github.com/aieyra/aieyra-os/assembly/cmd/aieyra-os',
  Imports:[],
  Module:{GoMod:project('中枢/Core/go.mod')},
  GoFiles:['main.go']
 });
 const fakeSpawn=(cmd,args,opts)=>{
  calls.push({cmd,args,env:opts.env});
  if(cmd==='go'&&args[0]==='env'&&args[1]==='GOMODCACHE'){
   assert.equal(opts.env.GOTOOLCHAIN,'local','查询 GOMODCACHE 时必须用 local 避免再次触发残缺工具链');
   return {status:0,stdout:cache+'\n',stderr:''};
  }
  if(cmd==='go'){
   return {status:1,stdout:'',stderr:'cmd\\aieyra-os\\main.go:4:2: package bufio is not in std (D:\\example\\cache\\go-mod\\golang.org\\toolchain@v0.0.1-go1.26.8.windows-amd64\\src\\bufio)\n'.repeat(50)};
  }
  if(cmd===path.join(healthy,'bin','go.exe')){
   assert.equal(opts.env.GOROOT,healthy);
   assert.equal(opts.env.GOTOOLCHAIN,'local');
   return {status:0,stdout:samplePkg+'\n',stderr:''};
  }
  return {status:1,stdout:'',stderr:'unexpected command'};
 };

 const ok=goMap({spawn:fakeSpawn,env:{},platform:'win32',arch:'x64',minVersion:'1.26.8'});
 assert.equal(ok.error,undefined);
 assert.equal(ok.entry,'github.com/aieyra/aieyra-os/assembly/cmd/aieyra-os');
 assert.ok(ok.inputs>=2);
 assert.equal(calls.length,3);

 // 反例：用户显式锁定 GOTOOLCHAIN 时不回退，且错误首行截断并脱敏本机盘符路径
 calls.length=0;
 const pinned=goMap({spawn:fakeSpawn,env:{GOTOOLCHAIN:'go1.26.8'},platform:'win32',arch:'x64',minVersion:'1.26.8'});
 assert.equal(calls.length,1);
 assert.ok(pinned.error);
 assert.ok(pinned.error.length<=220);
 assert.doesNotMatch(pinned.error,/[A-Za-z]:\\/,'错误详情不得泄漏本机盘符路径');
 assert.match(pinned.error,/<local-path>/);
});

test('sanitizeGoError 截断超长错误并隐藏本机驱动器与 UNC 路径',()=>{
 const longErr='cmd\\a.go:1: package bufio is not in std (D:\\Secret\\Path\\src\\bufio) and \\\\server\\share\\file ' + 'x'.repeat(400) + '\nsecond line';
 const clean=sanitizeGoError(longErr);
 assert.ok(clean.length<=220);
 assert.doesNotMatch(clean,/D:\\Secret/);
 assert.doesNotMatch(clean,/\\\\server\\share/);
 assert.doesNotMatch(clean,/second line/);
});
