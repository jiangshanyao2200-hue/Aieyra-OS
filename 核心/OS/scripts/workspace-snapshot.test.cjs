'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const os=require('node:os');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createWorkspaceProgram}=require('../Program/workspace/desktop.cjs');

async function setup(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'canvas-snapshot-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const open=()=>createWorkspaceProgram({dataRoot:root,downloads:root,generatedRoot:root,
  imageCall:async()=>assert.fail('opening a snapshot must not dispatch')});
 const desk=open(),{current:projectId}=await desk.invoke('open');
 const dir=path.join(root,'projects',projectId);
 const scene={canvasSchemaVersion:1,projectId,camera:{x:4,y:0,scale:1},placements:[],folders:[],artifacts:{},drafts:{original:'draft'}};
 const save=revision=>desk.invoke('save',{projectId,scene,revision});
 await save(0);
 return {root,projectId,scene,dir,open,save,desk,main:path.join(dir,'scene.json'),delta:path.join(dir,'scene.delta.json')};
}
test('damage after a successful write replays only the matching revision and preserves the incident',async t=>{
 const {scene,main,dir,open,save}=await setup(t);
 scene.camera.x=20;scene.expert={id:'artist-default',x:40,y:80,open:false};delete scene.drafts;
 await save(1);
 const broken='{"revision":2,"scene":';
 await fs.writeFile(main,broken);
 const recovered=await open().invoke('open');
 assert.equal(recovered.recovered,'delta');assert.equal(recovered.revision,2);
 assert.deepEqual(recovered.scene,scene);
 const backup=(await fs.readdir(dir)).find(f=>f.startsWith('scene.damaged-'));
 assert.equal(await fs.readFile(path.join(dir,backup),'utf8'),broken);
 const next=await open().invoke('open');
 assert(!next.recovered);assert.deepEqual(next.scene,scene);
 await save(2);
});
test('unapproved mutations of a valid-looking snapshot block both editing and image lookup until recovery',async t=>{
 const {scene,main,desk,open,projectId,save}=await setup(t);
 scene.drafts.original='second';await save(1);
 const altered=JSON.parse(await fs.readFile(main,'utf8'));
 altered.scene.camera.x=256;
 await fs.writeFile(main,JSON.stringify(altered));
 await assert.rejects(save(2),/校验|恢复/);
 await assert.rejects(desk.invoke('references',{project_id:projectId,projectId}),/校验|恢复/);
 const recovered=await open().invoke('open');
 assert.equal(recovered.recovered,'delta');
 assert.deepEqual(recovered.scene,scene);
});
test('a corrupt or unrelated delta cannot be applied, and restoring an earlier snapshot invalidates stale writers',async t=>{
 const {scene,delta,main,save,open}=await setup(t);
 const before=structuredClone(scene);
 scene.drafts.original='later';await save(1);
 await fs.writeFile(delta,'{"projectId":"proj-unrelated","revision":4}');
 await fs.rm(main);
 const restored=await open().invoke('open');
 assert.equal(restored.recovered,'previous');assert.deepEqual(restored.scene,before);
 assert(restored.revision>2);
 await assert.rejects(save(1),/阻止覆盖/);await assert.rejects(save(2),/阻止覆盖/);
});
test('a damaged first save can recover without previous.json, but an unknown newer schema is never rolled back',async t=>{
 const {scene,main,open}=await setup(t);
 await fs.writeFile(main,'{');
 const data=await open().invoke('open');assert.deepEqual(data.scene,scene);
 scene.canvasSchemaVersion=2;
 const raw=JSON.stringify({revision:6,scene});await fs.writeFile(main,raw);
 await assert.rejects(open().invoke('open'),/新版|版本/);
 assert.equal(await fs.readFile(main,'utf8'),raw);
});
test('old unsealed snapshots stay readable, including files not yet containing camera history',async t=>{
 const {scene,main,open}=await setup(t);
 const raw=JSON.stringify({revision:6,scene});
 await fs.writeFile(main,raw);
 const data=await open().invoke('open');
 assert.equal(data.revision,6);assert.deepEqual(data.scene,scene);assert(!data.recovered);
 assert.equal(await fs.readFile(main,'utf8'),raw);
});
test('malformed snapshot missing scene or containing null scene entries throws domain errors instead of TypeError',async t=>{
 const {main,projectId,desk,save}=await setup(t);
 await fs.writeFile(main,JSON.stringify({revision:2,scene_sha256:'abc'}));
 await assert.rejects(save(2),/画布快照校验失败/);
 await assert.rejects(desk.invoke('save',{
  projectId,revision:1,
  scene:{canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},artifacts:{a:null},placements:[],folders:[]}
 }),/画布快照校验失败|作品缺少版本/);
 // Restore valid scene then test null entries inside artifacts/placements/folders during save().
 const valid=await desk.invoke('open');
 for(const badScene of [
  {canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},artifacts:[],placements:[],folders:[]},
  {canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},artifacts:{a:null},placements:[],folders:[]},
  {canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},artifacts:{a:{artifactId:'a',versions:[null]}},placements:[],folders:[]},
  {canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},artifacts:{},placements:[null],folders:[]},
  {canvasSchemaVersion:1,projectId,camera:{x:0,y:0,scale:1},artifacts:{},placements:[],folders:[null]},
 ]){
  await assert.rejects(desk.invoke('save',{projectId,revision:valid.revision,scene:badScene}),err=>{
   assert(!(err instanceof TypeError),`expected domain Error, got TypeError: ${err.message}`);
   return true;
  });
 }
});
