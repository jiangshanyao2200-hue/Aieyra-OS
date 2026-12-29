'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {pressure,agentPressure,capacity,plan,rendererMemory}=require('../../../Program/official/browser/service/browser-overview.cjs');
const MiB=2**20;
function scene(count,options={}){
 const pages=Array.from({length:count},(_,i)=>({id:'tab'+i,order:i}));
 return plan({bounds:{x:0,y:0,width:1281,height:666},folded:true,active:'tab0',
  pages,total:count,level:'normal',groups:1,...options});
}
test('overview retains the target and the latest other operations in stable strip order',()=>{
 assert.deepEqual(scene(4).cells.map(c=>c.id),['tab0','tab1','tab2','tab3']);
 assert.deepEqual(scene(9).cells.map(c=>c.id),['tab0','tab6','tab7','tab8']);
 assert.deepEqual(scene(32).cells.map(c=>c.id),['tab0','tab31']);
 assert.deepEqual(scene(32,{total:64}).cells.map(c=>c.id),['tab0']);
 assert.equal(scene(3,{focus:true}).cells.length,1);
 assert.equal(scene(3,{level:'critical'}).cells.length,1);
 assert.equal(scene(4,{level:'low'}).cells.length,2);
});
test('split view budgets concurrent workspaces, including narrow and short surfaces',()=>{
 for(let groups=1;groups<=12;groups++){
  const live=capacity({total:10,groups,width:1260,height:644,level:'normal'});
  assert.ok(live>=1&&live<=4&&groups*live<=12);
 }
 assert.equal(scene(3,{bounds:{x:0,y:0,width:478,height:780}}).cells.length,2);
 assert.equal(scene(4,{bounds:{x:0,y:0,width:680,height:425}}).cells.length,1);
});
test('no overlap or lost pixel at fractional UI zoom, folded guard or odd dimensions',()=>{
 const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
 for(const zoom of [.75,1,1.25,1.5,1.75,2])for(const width of [240,337,520,700,901,1281,1949]){
  for(const height of [97,294,533,626,975,1210])for(const count of [2,3,4,12,32]){
   const bounds={x:0,y:25,width,height};
   const board=scene(count,{zoom,bounds,english:true});
   const boxes=[board.rail,...board.cells.flatMap(c=>[c.head,c.page]).filter(Boolean)];
   for(let i=0;i<boxes.length;i++){
    const a=boxes[i];assert.ok(a.width>0&&a.height>0&&a.x>=0&&a.y>=25&&a.x+a.width<=width&&a.y+a.height<=height+25);
    assert.ok(boxes.slice(i+1).every(b=>!overlap(a,b)));
   }
  }
 }
});
test('renderers are counted once, and new tabs are budgeted even before navigation',()=>{
 const sample=[{pid:10,memory:{workingSetSize:102400}},{pid:11,memory:{workingSetSize:25600}}];
 assert.equal(rendererMemory(sample,[10,10,11,12]),125);
 assert.equal(rendererMemory(sample,[0]),null);
 const total=16*1024*MiB;
 assert.equal(pressure(300*MiB,total),'critical');
 assert.equal(pressure(1570*MiB,total),'low');
 assert.equal(pressure(5500*MiB,total),'normal');
 assert.equal(agentPressure('normal',total,2,2350),'critical');
 assert.equal(agentPressure('normal',total,25,0),'critical');
 assert.equal(agentPressure('critical',total,1,40),'critical');
 assert.equal(agentPressure('normal',total,23,800),'low');
 assert.equal(agentPressure('normal',total,4,350),'normal');
});
