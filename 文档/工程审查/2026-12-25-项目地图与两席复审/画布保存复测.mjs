// 仅使用本轮专建的临时目录和合成的版本记录。无图像解码、无联网、无桌面进程。
import {mkdtemp,realpath,writeFile,readFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {addImage,createScene,makeFolder,shelve,restoreCards,sceneHistory,connectCards,redirectCards} from '../../../核心/OS/Program/workspace/scene.mjs';
import storeAPI from '../../../核心/OS/Program/workspace/desktop-store.cjs';
const files=['Program/workspace/scene.mjs','Program/workspace/snapshots.cjs','Program/workspace/desktop-store.cjs','Client/Desktop/host/project-index.cjs'];
const hash=b=>createHash('sha256').update(b).digest('hex');
const inputs=async()=>Object.fromEntries(await Promise.all(files.map(async f=>[f,hash(await readFile(new URL('../../../核心/OS/'+f,import.meta.url)))])));
const result={time:new Date(),sources:await inputs()};
function sample(project){
 const s=createScene(project);
 for(const [i,name] of ['甲','乙','丙','丁','戊'].entries()){
  const sha256=hash(name);
  addImage(s,{name,file:sha256+'.png',sha256,width:96,height:96},{x:100+i*360,y:360},'',{artifactId:'art'+i,placementId:name});
 }
 makeFolder(s,['甲','乙','丙','丁','戊'],'同一组');
 assert(connectCards(s,'甲','丙','top','left'));assert(connectCards(s,'乙','丁','bottom','right'));
 return s;
}
function* permutations(items){
 if(!items.length){yield [];return;}
 for(const item of items)for(const rest of permutations(items.filter(x=>x!==item)))yield [item,...rest];
}
const original=sample('synthetic');
const order=original.folders[0].ids;
const cases=[];
for(const group of [false,true])for(const restored of permutations(order)){
 const s=structuredClone(original);
 if(group)shelve(s,order);
 else for(const id of ['丁','乙','丙','甲','戊'])shelve(s,[id]);
 assert.equal(s.folders.length,0);
 assert.equal(s.placements.length,0);
 for(const item of restored)restoreCards(s,[item]);
 assert.deepEqual(s.links,original.links);
 assert.deepEqual(s.folders[0].ids,order);
 assert.equal(s.bin.length,0);
 cases.push(restored);
}
result.restoration={modes:['whole','successive'],tested:cases.length,orderAndPorts:'preserved'};
const temp=await realpath(tmpdir());
const dir=await mkdtemp(path.join(temp,'os-map-round2-'));
try{
 const openStore=()=>storeAPI.createCanvasStore({dataRoot:dir});
 const store=openStore(),session=await store.open({name:'临时画布'});
 const id=session.current,s=sample(id);
 const save=(revision,scene,cb)=>store.serial(()=>store.save({revision,projectId:id,scene},cb));
 const r1=await save(0,s);
 const h=sceneHistory(s),old=s.links[0];
 assert(h.edit(()=>redirectCards(s,old,true)));
 const reversed=structuredClone(s.links);
 assert.equal(redirectCards(s,old,true),false);
 assert(h.undo());assert.deepEqual(s.links,original.links);
 assert(h.redo());assert.deepEqual(s.links,reversed);
 h.edit(()=>shelve(s,['丙','丁']));
 const writes=await Promise.allSettled([save(r1.revision,s),save(r1.revision,session.scene||sample(id))]);
 assert.deepEqual(writes.map(w=>w.status),['fulfilled','rejected']);
 assert.match(writes[1].reason.message,/阻止覆盖/);
 const r2=await openStore().open({projectId:id});
 assert.equal(r2.revision,2);assert.deepEqual(r2.scene.links,reversed);
 assert.equal(r2.scene.bin.length,2);
 const reloaded=r2.scene;
 restoreCards(reloaded,['丁','丙']);
 assert.deepEqual(reloaded.folders[0].ids,order);
 await assert.rejects(save(2,reloaded,()=>{throw Error('合成撤销');}),/合成撤销/);
 const cancel=await openStore().open({projectId:id});
 assert.equal(cancel.revision,2);assert.equal(cancel.scene.bin.length,2);
 await save(2,reloaded);
 const projectDir=await store.project(id);
 assert.equal(path.dirname(path.dirname(await realpath(projectDir))),dir);
 // 只对本脚本创建的临时样本模拟写入中断。
 await writeFile(path.join(projectDir,'scene.json'),'{');
 const read=await openStore().open({projectId:id});
 assert.equal(read.revision,3);assert.equal(read.recovered,'delta');
 assert.deepEqual(read.scene.links,reversed);
 assert.deepEqual(read.scene.folders[0].ids,order);
 assert.deepEqual(read.scene.bin,[]);
 result.persistence={undoRedo:'preserved',obsoleteMenu:'refused',queuedWrites:writes.map(w=>w.status),
  revisionAfterCancel:cancel.revision,afterReopen:read.revision,recovered:read.recovered,ports:read.scene.links};
}finally{
 const real=await realpath(dir);
 assert(real===dir&&path.dirname(real)===temp&&path.basename(real).startsWith('os-map-round2-'));
 await rm(real,{recursive:true});
}
assert.deepEqual(await inputs(),result.sources);
console.log(JSON.stringify(result,null,2));
