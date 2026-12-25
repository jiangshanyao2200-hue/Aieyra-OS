import assert from 'node:assert/strict';
import test from 'node:test';
import {toolbarPoint,noticePoint} from '../Program/workspace/toolbar-point.mjs';

const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;

test('The selected art toolbar yields to the live corner grip, without changing its anchor',()=>{
 const card=Object.freeze({x:328,y:247,width:184,height:196});
 const grip={x:490,y:445,width:30,height:30},size={width:265,height:37};
 const p=toolbarPoint(card,size,{width:800,height:640},[grip]);
 assert.deepEqual(p,{x:218,y:450});
 assert(!overlaps({...p,...size},grip));
 assert.deepEqual(toolbarPoint(card,size,{width:800,height:640},[]),{x:287.5,y:450});
});

test('The toolbar stays in the non-chat surface at every UI scale, above the image near the bottom edge',()=>{
 let cases=0;
 for(const width of [300,345,412,720,1450])for(const height of [390,515,720,980]){
  const edges=[{x:12,y:12,width:238,height:36},{x:width-132,y:height-47,width:120,height:36}];
  for(const scale of [.25,.75,1,1.5,2,4])for(const ratio of [.1,.5,.92]){
    const card={x:width*ratio-92*scale,y:height-196*scale-23,width:184*scale,height:196*scale};
    const size={width:Math.min(263,width-14),height:36};
    const p=toolbarPoint(card,size,{width,height},edges);
    assert(p.x>=7&&p.y>=7&&p.x+size.width<=width-7&&p.y+size.height<=height-7);
    assert(edges.every(r=>!overlaps({...size,...p},r)),JSON.stringify({p,edges,card,size}));
    cases++;
  }
 }
 assert.equal(cases,360);
});

test('Location and reference notices leave the toolbar, zoom, grip and dock interactive at 200%',()=>{
 const fixed=[{x:16,y:14,width:236,height:41},{x:596,y:341,width:127,height:41},
  {x:99,y:308,width:207,height:36},{x:314,y:304,width:30,height:30},{x:439,y:61,width:246,height:273}];
 const card={x:138,y:104,width:184,height:192};
 for(const size of [{width:273,height:46},{width:148,height:35},{width:396,height:63}]){
   const p=noticePoint(size,{width:737,height:395},fixed,card);
   assert(fixed.every(r=>!overlaps({...size,...p},r)),JSON.stringify({size,p}));
   assert(p.x>=7&&p.y>=7&&p.x+size.width<=730&&p.y+size.height<=388);
 }
});
