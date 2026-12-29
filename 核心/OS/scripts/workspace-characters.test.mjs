import assert from 'node:assert/strict';
import test from 'node:test';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtemp,readdir,rm,unlink,readFile} from 'node:fs/promises';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {createScene,addImage,makeFolder,getVersion,connectCards,sceneHistory} from '../Program/workspace/scene.mjs';
import {castRows,matchingCharacters} from '../Program/workspace/character-browser.mjs';
import {placeCharacter,libraryAnchor,shelfPosition,drawingSlot} from '../Program/workspace/characters.mjs';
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

test('the library keeps its world position across camera changes, yields to old images and never becomes a real folder',()=>{
  const scene=createScene('project-shelf'),size={width:280,height:340};
  const left=libraryAnchor(scene,size);
  placeCharacter(scene,{name:'星',grouped:false,media:[{width:300,height:430,name:'正面'}]},
    {x:left.x+40,y:left.y+80},{...left,...size});
  assert(scene.placements[0].x>=left.x+size.width);
  assert.equal(libraryAnchor(scene,size,left),left);
  scene.camera={x:-1800,y:238,scale:.43};
  assert.equal(libraryAnchor(scene,size,left),left);
  Object.assign(scene.placements[0],{x:64,y:24});
  const moved=libraryAnchor(scene,size,left);
  assert(moved.x>left.x);assert.equal(scene.folders.length,0);assert.equal(scene.serial,1);
});

test('a thumbnail copies only the requested sample, refuses stale and unknown samples and preserves the source',async t=>{
  const {scene,call,add,save}=await project(t);
  const first=await add(sample,{prompt:'正面'}),second=await add(pngText('侧面'));
  const {containerId}=makeFolder(scene,[first.placementId,second.placementId]);await save();
  const {draft}=await call('prepare',{containerId});
  const {items:[item],revision}=await call('archive',{containerId,revision:0,signature:draft.signature,name:'星',prompt:'短发'});
  const fields={id:item.id,revision,sampleId:item.samples[1].id};
  const result=await call('place',fields);
  assert.equal(result.grouped,false);assert.equal(result.media.length,1);
  assert.equal(result.media[0].prompt,'侧面');assert.equal(result.media[0].characterPrompt,'短发');
  await assert.rejects(call('place',{...fields,sampleId:'no-such-sample'}),/已改变/);
  await assert.rejects(call('place',{...fields,revision:0}),/已更新/);
  assert.deepEqual((await call('list')).items,[item]);
});

test('moving the library uses world coordinates, survives reopening and stays local to one project',async t=>{
  const {scene,save,open}=await project(t);
  const size={width:320,height:400};
  const point=shelfPosition(libraryAnchor(scene,size),{x:-25,y:17.5},.25);
  assert.deepEqual(point,{x:-76,y:94});
  assert.deepEqual(shelfPosition(point,{x:400,y:-280},4),{x:24,y:24});
  scene.characterShelf={...point,expanded:true,list:true,folded:false};
  await save();
  const again=open(),result=await again.invoke('open');
  assert.deepEqual(result.scene.characterShelf,scene.characterShelf);
  assert.deepEqual(libraryAnchor(result.scene,size),point);
  const other=await again.invoke('open',{create:true,name:'新项目'});
  assert.equal(other.scene?.characterShelf,undefined);
  const history=sceneHistory(scene);
  history.edit(()=>placeCharacter(scene,{name:'测试',media:[{width:74,height:80}]},point));
  assert.equal(libraryAnchor(scene,size,point),point);
  history.undo();assert.equal(scene.placements.length,0);
  assert.deepEqual(libraryAnchor(scene,size),point);
  scene.characterShelf={x:null,y:'9'};
  assert.deepEqual(libraryAnchor(scene,size),{x:24,y:24});
});

test('the role viewport stays bounded across ten thousand entries and a sample strip on any row',()=>{
  for(const width of [210,312,514,704])for(const list of [false,true]){
    for(const selected of [-1,0,5020,9999]){
      const grid=castRows(10000,width,list,selected),rows=Math.ceil(10000/grid.columns);
      assert.equal(grid.total,rows*grid.height+(selected>=0?80:0));
      assert.equal(grid.rowAt(0),0);
      assert.equal(grid.rowAt(grid.total-1),rows-1);
      for(const y of [0,450,grid.total/2,grid.total-470]){
        const [lo,hi]=grid.range(y,470);
        assert(lo>=0&&hi<=rows&&hi>lo);
        assert(grid.top(lo)<=y&&grid.top(hi)>=y+470);
        assert(hi-lo<=Math.ceil(470/grid.height)+3);
      }
      if(grid.open>=0){
        assert.equal(grid.rowAt(grid.top(grid.open+1)-1),grid.open);
        assert.equal(grid.rowAt(grid.top(grid.open)),grid.open);
      }
    }
  }
  assert.deepEqual(castRows(0,300,true).range(0,400),[0,0]);
});

test('role search respects the active folder and matches names, groups, prompts and sample drafts',()=>{
  const data={folders:[{id:'g',name:'未来城市'}],items:[
    {name:'小岚',folderId:'g',prompt:'蓝眼睛',samples:[{name:'半身.jpg',promptDraft:'黄外套'}]},
    {name:'Rin',folderId:'',samples:[{name:'侧面',prompt:'蓝眼睛'}]}
  ]};
  const names=(q,f='*')=>matchingCharacters(data,f,q).map(i=>i.name);
  assert.deepEqual(names('  RIN '),['Rin']);
  assert.deepEqual(names('城市'),['小岚']);
  assert.deepEqual(names('蓝眼睛'),['小岚','Rin']);
  assert.deepEqual(names('眼睛',''),['Rin']);
  assert.deepEqual(names('.JPG','g'),['小岚']);
  assert.deepEqual(names('外套'),['小岚']);
  assert.deepEqual(names('Rin','g'),[]);
  assert.deepEqual(names('  '),['小岚','Rin']);
});

test('a new Iris request clears the shelf while the right sidebar stays open',()=>{
 const scene={folders:[],placements:[],jobs:[]},camera={x:0,scale:1},size={width:348,height:355};
 const shelf=libraryAnchor(scene,size);
 for(const width of [640,787,911,1160]){
  const at=drawingSlot(scene,{x:width/2,y:360},{...shelf,...size},camera,width);
  assert.ok(at.x>=shelf.x+size.width+16&&at.x+186<width);
  scene.placements=[at];
  assert.equal(libraryAnchor(scene,size,shelf),shelf);
  scene.placements=[];
 }
 const moved={x:342,y:16,width:280,height:500};
 const at=drawingSlot(scene,{x:320,y:320},moved,camera,640);
 assert.ok(at.x>=0&&at.x+186<=moved.x-16);
});

test('drawing reservations use visible space above a folder without overlapping a pending job',()=>{
  const camera={x:8,y:-40,scale:1.25},size={width:180,height:150};
  const scene={placements:[],folders:[{x:-10,y:220,width:720,height:300}],jobs:[]};
  const reserve=()=>drawingSlot(scene,{x:300,y:300},null,camera,800,size,720);
  const first=reserve();
  assert.ok(first.y+size.height+8<=scene.folders[0].y);
  assert.ok(first.y*camera.scale+camera.y>=16);
  scene.jobs.push({state:'running',id:'pending',position:first});
  const second=reserve();
  assert.ok(Math.abs(first.x-second.x)>=size.width+8);
  assert.ok(second.y+size.height+8<=scene.folders[0].y);
  assert.ok(second.x*camera.scale+camera.x>=16&&(second.x+size.width)*camera.scale+camera.x<=784);
  assert.deepEqual(camera,{x:8,y:-40,scale:1.25});
});

test('a character group yields to an existing image without disappearing under the chat sidebar',()=>{
 const scene=createScene('project-shelf'),library={x:24,y:24,width:330,height:355};
 scene.fullCanvas=true; // board.start migrates the legacy split before editing.
 const sample={width:600,height:740,name:'角色'};
 placeCharacter(scene,{name:'一张',grouped:false,media:[sample]},{x:486,y:360},library);
 const group=placeCharacter(scene,{name:'整组',grouped:true,media:[sample,sample]},{x:599,y:492},library,
  {left:16,top:16,right:771,bottom:680});
 assert.ok(group.x>=16&&group.x+group.width<=771&&group.y>=16&&group.y+group.height<=680);
 assert.equal(group.ids.length,2);
});
