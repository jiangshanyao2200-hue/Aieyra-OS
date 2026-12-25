'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createLibrary}=require('../../../Program/official/browser/service/browser-library.cjs');
const {createPluginWorkspace,compile}=require('../../../Program/official/browser/service/browser-plugins.cjs');
const {program}=require('../../../AIDEBUG/settings-controls/navi-page.cjs');
const origin='https://fixture.invalid',profile='navi-'+'1'.repeat(24);
const source=program(origin),{digest}=compile(source,origin);
function fixture(t){
 const storage=fs.mkdtempSync(path.join(os.tmpdir(),'navi-library-'));
 t.after(()=>fs.rmSync(storage,{recursive:true,force:true}));
 const library=()=>createLibrary(storage,(file,data)=>fs.writeFileSync(file,JSON.stringify(data)));
 return {storage,library,store:library().forSite(profile,origin)};
}
test('saved declarations survive restart but approvals, trial data, workspaces and origins are separate',async t=>{
 const {storage,store,library}=fixture(t);
 store.save(source,digest);store.save(source,digest);
 const later=library().forSite(profile,origin);
 assert.equal(later.list().length,1);
 assert.equal(later.load(digest),source);
 const data=JSON.parse(fs.readFileSync(path.join(storage,fs.readdirSync(storage)[0])));
 assert.deepEqual(data,{version:1,items:[{source,digest}]});
 for(const other of [library().forSite('navi-'+'2'.repeat(24),origin),library().forSite(profile,origin+':8080')]){
  assert.deepEqual(other.list(),[]);assert.throws(()=>other.load(digest),/not_saved/);
 }
 const ws=createPluginWorkspace({task:'next',origin,documentId:1});
 const staged=await ws.execute('plugin_create',later.load(digest),null,()=>{});
 assert(!staged.active&&!staged.approved&&!staged.verified);
 assert.throws(()=>ws.exportActive(digest),/stale_active/);
 await assert.rejects(ws.execute('plugin_trial',digest,null,()=>{}),/approval_required/);
 later.remove(digest);assert.deepEqual(store.list(),[]);
});
test('changed declarations, stale digests and corrupt storage never replace a saved version',t=>{
 const {store,storage}=fixture(t);
 assert.throws(()=>store.save(source,'f'.repeat(64)),/stale_digest/);
 store.save(source,digest);
 const different=source+' ';
 assert.throws(()=>store.save(different,compile(different,origin).digest),/version_conflict/);
 const file=path.join(storage,fs.readdirSync(storage)[0]),data=JSON.parse(fs.readFileSync(file));
 data.items[0].source=different;
 fs.writeFileSync(file,JSON.stringify(data));
 assert.throws(()=>store.load(digest),/invalid_digest/);
 fs.writeFileSync(file,'invalid');
 assert.throws(()=>store.save(source,digest),/unreadable/);
 assert.equal(fs.readFileSync(file,'utf8'),'invalid');
});
test('library refuses a thirteenth declaration until the user removes one',t=>{
 const {store}=fixture(t);
 const add=i=>{
  const text=program(origin,'1.0.'+i),v=compile(text,origin);return store.save(text,v.digest);
 };
 for(let i=1;i<=12;i++)add(i);
 assert.throws(()=>add(13),/remove_a_version_first/);
 store.remove(store.list()[0].digest);
 assert(add(13).digest);assert.equal(store.list().length,12);
});
