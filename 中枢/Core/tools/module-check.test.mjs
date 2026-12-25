import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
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
