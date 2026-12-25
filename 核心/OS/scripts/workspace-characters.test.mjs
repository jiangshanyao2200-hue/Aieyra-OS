import assert from 'node:assert/strict';
import test from 'node:test';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtemp,readdir,rm,unlink,readFile} from 'node:fs/promises';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {createScene,addImage,makeFolder,getVersion,connectCards,sceneHistory} from '../Program/workspace/scene.mjs';
import {placeCharacter} from '../Program/workspace/characters.mjs';
import {previewEdge} from '../Program/workspace/gallery.mjs';
import {cable} from '../Program/workspace/connections.mjs';

const sample=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const pngText=value=>{
  const text=Buffer.from('prompt\0'+value),header=Buffer.alloc(8);
  header.writeUInt32BE(text.length);header.write('tEXt',4);
  return Buffer.concat([sample.subarray(0,33),header,text,Buffer.alloc(4),sample.subarray(33)]);
};
async function project(t){
  const dataRoot=await mkdtemp(join(tmpdir(),'iris-library-'));
  t.after(()=>rm(dataRoot,{recursive:true,force:true}));
  const sizes=[];
  const open=()=>createWorkspaceProgram({dataRoot,generatedRoot:dataRoot,decodeImage:(data,{size})=>{
    sizes.push(size);return {data,width:1400,height:2100};
  }});
  const desk=open(),{current:projectId}=await desk.invoke('open');
  const scene=createScene(projectId);
  const invoke=(action,p)=>desk.user({action,projectId,...p}).then(r=>r.value);
  const call=(op,p)=>invoke('characters',{op,...p});
  const add=async(bytes,meta)=>addImage(scene,await invoke('import',{bytes,name:'样图.png'}),{x:25,y:36},scene.expert.id,meta);
  const save=(revision=0)=>invoke('save',{scene,revision});
  const files=()=>readdir(join(dataRoot,'characters')).then(names=>names.filter(n=>n.endsWith('.sample')));
  return {dataRoot,projectId,sizes,open,call,scene,invoke,add,save,files};
}

test('archive requires a saved canvas target, prompt and current revision. Folders move cards without dropping samples',async t=>{
  const {call,add,save,files}=await project(t);
  const {placementId}=await add(sample);await save();
  const {draft,data}=await call('prepare',{placementId});
  assert.equal(draft.prompt,'');assert.equal(draft.samples.length,1);
  const fields={name:'云',prompt:'白衣',revision:0,placementId,signature:draft.signature};
  await assert.rejects(call('archive',{...fields,placementId:undefined,samples:draft.samples}),/选择/);
  await assert.rejects(call('archive',{...fields,prompt:' '}),/提示词/);
  assert.equal((await files()).length,0);
  const group=await call('folder-create',{revision:data.revision,name:'演员'});
  const folderId=group.folders[0].id;
  await assert.rejects(call('archive',fields),/更新/);
  const library=await call('archive',{...fields,revision:1,folderId});
  const [item]=library.items;
  assert.equal(item.folderId,folderId);
  assert.equal(item.prompt,'白衣');assert.equal(item.samples[0].prompt,'');
  const pic=await call('preview',{id:item.id,sampleId:item.coverId});
  assert.equal(pic.url,'data:image/png;base64,'+sample.toString('base64'));
  const rename=await call('folder-rename',{revision:2,id:folderId,name:'主角'});
  assert.equal(rename.folders[0].name,'主角');
  const edit=await call('edit',{revision:3,id:item.id,folderId,name:'云二',prompt:'蓝衣',samples:[]});
  assert.deepEqual(edit.items[0].samples,item.samples);
  const removed=await call('folder-remove',{revision:4,id:folderId});
  assert.equal(removed.items[0].folderId,'');assert.equal(removed.items[0].prompt,'蓝衣');
  assert.equal((await files()).length,1);
  const out=await call('delete',{revision:5,id:item.id});
  assert.equal(out.items.length,0);assert.equal((await files()).length,0);
  assert.equal((await call('prepare',{placementId})).draft.samples.length,1);
});

test('multi-image character survives source removal and restart. Preserve original prompts, drafts, ordering and cover across projects',async t=>{
  const {dataRoot,projectId,open,scene,call,add,save}=await project(t);
  const a=await add(sample,{prompt:'冬天'}),b=await add(pngText('夏日 薄衫'));
  getVersion(scene,a).promptDraft='冬天，手套';
  const {containerId}=makeFolder(scene,[b.placementId,a.placementId],'同一角色');await save();
  const {draft}=await call('prepare',{containerId});
  assert.equal(draft.prompt,'');assert.deepEqual(draft.samples.map(s=>s.prompt),['夏日 薄衫','冬天']);
  assert.equal((await call('prepare',{placementId:a.placementId})).draft.prompt,'冬天，手套');
  const lib=await call('archive',{containerId,signature:draft.signature,revision:0,name:draft.name,prompt:'短发',coverIndex:1});
  const [item]=lib.items;assert.equal(item.coverId,item.samples[1].id);
  for(const media of draft.samples)await unlink(join(dataRoot,'projects',projectId,'assets',media.file));
  const desk=open(),{current:other}=await desk.invoke('open',{create:true,name:'另一部作品'});
  await assert.rejects(call('list'),/切换/);
  const payload=await desk.invoke('characters',{projectId:other,op:'place',revision:1,id:item.id});
  const target=createScene(other),history=sceneHistory(target);
  const f=history.edit(()=>placeCharacter(target,payload,{x:500,y:250}));
  assert.equal(f.name,'同一角色');assert.equal(f.ids.length,2);
  const media=target.placements.map(p=>getVersion(target,p));
  assert.deepEqual(media.map(v=>[v.prompt,v.promptDraft,v.characterPrompt]),[['夏日 薄衫','','短发'],['冬天','冬天，手套','短发']]);
  assert.deepEqual(await readFile(join(dataRoot,'projects',other,'assets',media[1].file)),sample);
  history.undo();assert.equal(target.folders.length,0);assert.equal(target.placements.length,0);
  history.redo();assert.equal(target.placements.length,2);
  await desk.invoke('save',{projectId:other,scene:target,revision:0});
});

test('stale prompt and partial sample failure never publish an incomplete archive',async t=>{
  const {dataRoot,projectId,scene,call,add,save,files}=await project(t);
  const a=await add(sample),b=await add(pngText('B'));
  const {containerId}=makeFolder(scene,[a.placementId,b.placementId]);await save();
  const {draft}=await call('prepare',{containerId});
  const req={name:'换装',prompt:'共用',revision:0,containerId,signature:draft.signature};
  getVersion(scene,a).promptDraft='改过';await save(1);
  await assert.rejects(call('archive',req),/变化/);
  const fresh=await call('prepare',{containerId});
  await unlink(join(dataRoot,'projects',projectId,'assets',getVersion(scene,b).file));
  await assert.rejects(call('archive',{...req,signature:fresh.draft.signature}));
  assert.deepEqual(await files(),[]);assert.equal((await call('list')).items.length,0);
});

test('preview ladder uses display pixels and bounded desktop sizes, full quality near native',async t=>{
  assert.deepEqual([222,513,1024,1200,2200].map(edge=>previewEdge(4096,edge)),[512,1024,1024,2048,0]);
  assert.equal(previewEdge(990,840),0);assert.equal(previewEdge(240,1200),512);
  const {add,scene,sizes,invoke}=await project(t);
  const p=await add(pngText('{"workflow":"skip"}'));
  assert.equal(getVersion(scene,p).prompt,undefined);
  for(const edge of [512,1024,2048,28000])await invoke('preview',{edge,file:getVersion(scene,p).file});
  assert.deepEqual(sizes,[512,1024,2048]);
});
test('both ports survive scene undo and stay on their own side when cards cross',()=>{
  const scene=createScene('proj-l'),a=addImage(scene,{},{x:0,y:0}),b=addImage(scene,{},{x:10,y:20});
  const history=sceneHistory(scene);
  history.edit(()=>connectCards(scene,a.placementId,b.placementId,'left','right'));
  history.undo();history.redo();
  assert.equal(scene.links[0].fromSide,'left');assert.equal(scene.links[0].toSide,'right');
  for(const x of [-200,30,200]){
    const wire=cable({x:0,y:0,w:60,h:80},{x,y:20,w:120,h:40},2,'left','right');
    assert.equal(wire.x,-30);assert.equal(wire.u,x+60);assert(!wire.path.includes('NaN'));
  }
});
