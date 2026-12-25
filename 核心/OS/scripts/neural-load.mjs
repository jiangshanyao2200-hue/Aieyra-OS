// The renderer records only graph coordinates and catalogue IDs. No workspace text.
import fs from 'node:fs';
import {projectScene} from '../../../中枢/AIDEBUG/neural-space.mjs';
import assert from 'node:assert/strict';
const observations=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const check=observations.report.replays[0].checks.find(e=>e.id==='center.neural');
assert.equal(check.status,'pass');
const {snapshot:{nodes,w,h}}=check.value;
for(const copies of [1,3,10]){
 const points=new Map();
 const cols=Math.ceil(Math.sqrt(copies)),rows=Math.ceil(copies/cols);
 for(let i=0;i<copies;i++)for(const [name,p] of nodes){
  const [x,y,radius,z]=p.split(',').map(Number);
  points.set(i+'/'+name,{x,y,radius,z,tile:i});
 }
 {
  const ms=[];let outside=0,covered=0,crowded=0;
  for(let yaw=0;yaw<32;yaw+=2){
   const t=performance.now(),scene=projectScene(points,w/2,h/2,{yaw,pitch:14});
   // Match the post-projection viewports used in the Electron stress test.
   for(const [id,p] of scene){
    const i=points.get(id).tile;
    p.x=(p.x+i%cols*w)/cols;
    p.y=(p.y-h/2)/cols+(Math.floor(i/cols)+.5)*h/rows;
    p.scale/=cols;
   }
   ms.push(performance.now()-t);
   assert.equal(scene.size,points.size);
   if(yaw!==0)continue;
   for(const p of scene.values()){
    if(!(p.x>=0&&p.y>=0&&p.x<=w&&p.y<=h))outside++;
    let blocked=false,touch=false;
    for(const q of scene.values()){
     if(q===p)continue;
     const d=Math.hypot(q.x-p.x,q.y-p.y);
     if(d<q.radius*q.scale)blocked=true;
     if(d<q.radius*q.scale+p.radius*p.scale)touch=true;
    }
    if(blocked)covered++;
    if(touch)crowded++;
   }
  }
  console.log(JSON.stringify({nodes:points.size,outside,covered,crowded,medianMs:+ms.sort((a,b)=>a-b)[8].toFixed(2),maxMs:+ms.at(-1).toFixed(2)}));
  assert.equal(outside+covered+crowded,0);
 }
}
