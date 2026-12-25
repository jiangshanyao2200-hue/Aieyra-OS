import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {createWorkspaceProgram} from '../../../Program/workspace/desktop.cjs';
import {duplicateOrder} from '../../../Program/workspace/studio-status.mjs';
import {checkAdmission,updateIndex} from '../../../Program/workspace/order-policy.cjs';
import {projectIndex} from '../host/project-index.cjs';
import {createCanvasStore} from '../../../Program/workspace/desktop-store.cjs';
import {programForView} from '../ui/program-agent-surface.mjs';
import {containerGrid} from '../../../Program/workspace/scene.mjs';
import {irisWorkflowFor} from '../../../Program/workspace/image-workflow.mjs';

test('Code retains Mira’s session key and the drawing app has its own Iris route',()=>{
 assert.equal(programForView('code-module-view'),'workspace');
 assert.equal(programForView('workspace-module-view'),'iris');
});

test('first use of Code and Iris serializes a single legacy project without sharing scene data',async t=>{
 const dataRoot=await mkdtemp(path.join(tmpdir(),'aieyra-code-project-'));
 t.after(()=>rm(dataRoot,{recursive:true,force:true}));
 const code=projectIndex(dataRoot),iris=createCanvasStore({dataRoot});
 const [c,w]=await Promise.all([code.open(),iris.open({})]);
 assert.equal(c.id,w.current);
 assert.deepEqual(Object.keys(c).sort(),['id','name']);
 assert.equal((await code.catalog()).projects.length,1);
 const next=await iris.open({create:true,name:'旧作品'});
 const file=path.join(dataRoot,'projects',next.current,'scene.json');
 await writeFile(file,'{"incomplete":');
 await assert.rejects(iris.open({}));
 assert.deepEqual(await code.open(),{id:next.current,name:'旧作品'});
 assert.equal(await readFile(file,'utf8'),'{"incomplete":');
 assert.equal((await iris.open({projectId:c.id})).current,c.id);
 assert.equal((await code.open()).id,c.id);
 await assert.rejects(code.open({projectId:next.current,expectedCurrent:next.current}),/已变化/);
 assert.equal((await code.open()).id,c.id);
 const [first,second]=await Promise.allSettled(['一','二'].map(name=>code.open({create:true,name,expectedCurrent:c.id})));
 assert.equal(first.status,'fulfilled');assert.equal(second.status,'rejected');
 assert.equal((await code.catalog()).projects.length,3);
 assert.equal(await readFile(file,'utf8'),'{"incomplete":');
});

test('resized image containers preserve aspect, margins and source order without overlaps',()=>{
 const samples=[{width:1600,height:900},{width:400,height:800},{width:100,height:100},null];
 const media=n=>Array.from({length:n},(_,i)=>samples[i%samples.length]);
 assert.deepEqual(containerGrid([]).tiles,[]);
 for(const count of [1,2,3,4,7,8,13,33,99,200]){
  const images=media(count);
  for(const size of [undefined,{width:560,height:970},{width:1450,height:330},{width:100,height:120}]){
   const g=containerGrid(images,size);
   assert.equal(g.tiles.length,count);
   if(size){
    assert.equal(g.width,Math.max(218,size.width));
    assert.equal(g.height,Math.max(190,size.height));
   }
   for(const [i,tile] of g.tiles.entries()){
    const {x,y,width,height}=tile,prev=g.tiles[i-1],image=images[i];
    assert(width>0&&height>0&&x>=10&&y>=35&&x+width<=g.width-9.99&&y+height<=g.height-9.99);
    assert(Math.abs(width/height-(image?image.width/image.height:1))<1e-6);
    if(prev)assert(y===prev.y?x>prev.x+prev.width:y>prev.y+prev.height);
    if(g.tiles[i+1]?.y!==y){
     const start=g.tiles.find(t=>t.y===y);
     assert(Math.abs(start.x-(g.width-x-width))<1e-6,'equal side margins after independent resizing');
    }
   }
  }
 }
 assert(containerGrid(media(7),{width:1450,height:330}).rows<containerGrid(media(7),{width:560,height:970}).rows);
});

test('only Iris can start new orders and changing the model rewrite does not bypass an uncertain receipt',async()=>{
 const desktop=createWorkspaceProgram({dataRoot:tmpdir()});
 await assert.rejects(desktop.user({action:'submit'}),/Iris/);
 const first={id:'canvas-a',state:'unknown',prompt:'A warm and glowing sky'};
 const next={id:'canvas-b',state:'queued',prompt:'Orange sunset'};
 const turns=[first,next].map(o=>({orderId:o.id,prompt:'画夕阳'}));
 const index=new Map();
 updateIndex(index,first);
 assert.equal(duplicateOrder({jobs:[first],irisTurns:turns,ignored:{'canvas-a':true}},'画夕阳',null),first);
 assert.throws(()=>checkAdmission(index,next,true,turns),/核对/);
 updateIndex(index,{...first,state:'completed'});
 assert.doesNotThrow(()=>checkAdmission(index,next,true,turns));
});

test('Iris interprets batch, reading and composite requests without a workflow picker',()=>{
 for(const [prompt,mode] of [
  ['批量美化每张图','batch'],['分别修改图片标题','batch'],
  ['不要批量修改，只比较两张图','sheet'],['只看画布布局，不要编辑','layout'],
  ['把图 A 的树换成图 B 的树','compose'],['逐张看看哪张更合适','sheet']
 ])assert.equal(irisWorkflowFor(prompt),mode,prompt);
});
