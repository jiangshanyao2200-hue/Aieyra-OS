import test from 'node:test';
import assert from 'node:assert/strict';
import {fitImage,panImage,zoomImage,compareMode} from '../Program/workspace/comparison.mjs';
const eq=(a,b)=>assert(Math.abs(a-b)<1e-9);
test('linked zoom keeps one normalized center across different sizes and ratios',()=>{
 const view={width:533,height:653},left={width:1400,height:900},right={width:921,height:1310};
 const initial={u:.5,v:.5,zoom:1},pointer={x:319,y:251};
 const before=fitImage(view,left,initial),pose=zoomImage(initial,before,pointer,4);
 const after=fitImage(view,left,pose);
 eq((pointer.x-before.x)/before.width,(pointer.x-after.x)/after.width);
 eq((pointer.y-before.y)/before.height,(pointer.y-after.y)/after.height);
 const shifted=panImage(pose,after,{x:-26,y:18});
 for(const version of [left,right]){
   const r=fitImage(view,version,shifted);
   eq((view.width/2-r.x)/r.width,shifted.u);
   eq((view.height/2-r.y)/r.height,shifted.v);
 }
 assert.equal(shifted.zoom,4);
 assert.equal(compareMode(1080,1.25),'pair');
 assert.equal(compareMode(1440,1.5),'wipe');
 assert.equal(compareMode(2560,2),'wipe');
 assert.equal(compareMode(640,1),'wipe');
});
