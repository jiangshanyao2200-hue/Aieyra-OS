import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {candidate,emit,plan} from './module-check.mjs';
const settings='核心/OS/Program/settings/',ui='核心/OS/Client/Desktop/ui/',gateway='核心/OS/SDK/examples/api-local-gateway/';
test('single resource changes do not invalidate independent artifacts',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'snow-build-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 function put(name,value){const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,value);}
 put(settings+'settings-controller.mjs',"import './look.mjs';");
 put(settings+'look.mjs','export const version=1;');
 put(gateway+'manifest.json','{"kind":"api","entrypoints":{"adapter":"adapter.json"}}');
 put(gateway+'adapter.json','{"protocol":"responses"}');
 put(ui+'prompts.mjs','export const prompts=true;');
 put(ui+'settings-extension.css','');put(ui+'settings.css','body{}');
 const build=id=>emit(candidate(id,root),path.join(root,'out'));
 const s=build('settings'),adapter=build('api/api-local-gateway');
 assert.equal(build('settings').cached,true);
 put(ui+'settings.css','body{color:red}');
 const after=build('settings');assert.notEqual(after.digest,s.digest);
 assert.equal(build('api/api-local-gateway').digest,adapter.digest);
 put(gateway+'adapter.json','{"protocol":"responses","path":"/local"}');
 assert.notEqual(build('api/api-local-gateway').digest,adapter.digest);
 assert.equal(build('settings').digest,after.digest);
 put(settings+'look.mjs','const invalid=;');
 assert.throws(()=>build('settings'));
});
test('shared inputs include downstream modules, unknown paths require assembly',()=>{
 const full=plan(['核心/OS/Contracts/context/types.go']);
 assert(full.assembly);for(const id of ['core','settings','home','shell','link','workspace','executor'])assert(full.affected.includes(id));
 assert.equal(plan(['中枢/Core/desktop/module_runtime.go']).assembly,true);
 assert.deepEqual(plan([settings+'look.css']).affected,['settings']);
 assert.deepEqual(plan([gateway+'adapter.json']).affected,['api/api-local-gateway']);
 assert.throws(()=>plan(['../file']));
});
test('emit rejects corrupted cache files and sanitizes multi-slash bundle ids cleanly',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'snow-emit-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const out=path.join(root,'out');
 const bundle={id:'api/nested/adapter',digest:'a'.repeat(64),sources:1,imports:0,size:3,ms:1,bytes:Buffer.from('bad')};
 assert.throws(()=>emit(bundle,out),/构建缓存校验失败/);
 // Verify temp files are cleaned up on failure and multi-slash ID never creates subdirectories.
 const entries=fs.readdirSync(out);
 assert.equal(entries.some(n=>n.endsWith('.tmp')),false);
 assert.equal(entries.includes('api-nested-adapter-'+'a'.repeat(64)+'.json.gz'),true);
});
test('candidate rejects JSON null manifest and symlinked parent segments; emit rejects null JSON cache payload',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'snow-sec-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const put=(name,value)=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,value);};
 put(gateway+'manifest.json','null');
 put(gateway+'adapter.json','{"protocol":"responses"}');
 assert.throws(()=>candidate('api/api-local-gateway',root),/仅支持已声明的 API 适配包/);

 // Symlinked/junctioned ancestor directory inside module must be rejected.
 const outside=fs.mkdtempSync(path.join(os.tmpdir(),'snow-out-'));
 t.after(()=>fs.rmSync(outside,{recursive:true,force:true}));
 fs.writeFileSync(path.join(outside,'manifest.json'),'{"kind":"api","entrypoints":{"adapter":"adapter.json"}}');
 fs.writeFileSync(path.join(outside,'adapter.json'),'{"protocol":"responses"}');
 const symDir=path.join(root,'核心/OS/SDK/examples/api-sym-gateway');
 fs.mkdirSync(path.dirname(symDir),{recursive:true});
 fs.symlinkSync(outside,symDir,process.platform==='win32'?'junction':'dir');
 assert.throws(()=>candidate('api/api-sym-gateway',root),/符号链接/);

 // Cached gzip containing JSON null must fail with domain error instead of TypeError.
 const out=path.join(root,'out');
 const nullGz=gzipSync('null');
 const badDigest=crypto.createHash('sha256').update(nullGz).digest('hex');
 assert.throws(()=>emit({id:'api/null-test',digest:badDigest,sources:1,imports:0,size:nullGz.length,ms:1,bytes:nullGz},out),/构建缓存校验失败/);
});
