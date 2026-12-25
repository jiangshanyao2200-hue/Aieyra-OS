import test from 'node:test';
import assert from 'node:assert/strict';
import {createScene,domainId} from '../Program/workspace/scene.mjs';
import {artworkOrigin,workBounds,studioFrame,studioView,resizeFromEdge} from '../Program/workspace/work-area.mjs';
import {shiftDomain} from '../Program/workspace/coordinates.mjs';
import {project} from '../../../中枢/UI/infinite-canvas.mjs';
import {createWorkspaceLens,artworkOffset,artworkPoint} from '../Program/workspace/work-area.mjs';

test('nested zoom preserves the saved scene, inverts a drop and leaves unrelated cards alone',()=>{
  const lens=createWorkspaceLens(),card={x:512,y:328,domainId},other={x:10,y:20};
  const frame={x:37,y:-38,offset:{x:91,y:-20}};
  lens.zoom(null,1.4);lens.zoom(card,1.5);
  assert(Math.abs(lens.scale(card)-2.1)<1e-9);
  assert.equal(lens.scale(other),1);
  const delta=artworkOffset(card,frame,lens.region);
  const p=artworkPoint({x:card.x+delta.x,y:card.y+delta.y},frame,lens.region);
  assert(Math.abs(p.x-card.x)<1e-9&&Math.abs(p.y-card.y)<1e-9);
  lens.reset();assert.equal(lens.scale(card),1);
  assert.deepEqual(card,{x:512,y:328,domainId});
});

test('the studio grows outside the existing artwork bounds and cannot rewrite them',()=>{
  const scene=createScene('project'),original=structuredClone(scene);
  const area=workBounds(scene);
  const wide=studioFrame(area,{width:1440,height:900});
  const narrow=studioFrame(area,{width:720,height:840});
  assert.equal(wide.width,area.width+wide.chat);
  assert.equal(wide.height,area.height);
  assert.equal(narrow.height,area.height+narrow.chat);
  assert.equal(narrow.width,area.width);
  assert.deepEqual(scene,original);
});

test('the composer is reachable with normal, compact and manually enlarged artboards',()=>{
  const scene=createScene('project');
  for(const size of [null,{width:2200,height:1300}]){
    scene.expert.size=size;
    for(const [width,height] of [[390,710],[475,760],[640,740],[720,836],[800,600],[960,560],[1280,768],[1920,1080]]){
      const view={width,height},frame=studioFrame(workBounds(scene,view),view);
      const camera=studioView(frame,view),origin=project(frame,camera);
      const {stacked,chatWidth,chat}=frame;
      const {x,y}=origin;
      const art=workBounds(scene,view);
      assert.equal(art.x,frame.x+(stacked?0:chat));
      assert.equal(art.y,frame.y+(stacked?chat:0));
      assert.equal(frame.chatHeight,stacked?chat:frame.height);
      assert.equal(frame.portrait.left,frame.portrait.top);
      const bottom=y+frame.chatHeight*camera.scale;
      assert.ok(x>=0&&x+chatWidth*camera.scale<=width&&y>=0&&bottom<=height-44,
        JSON.stringify({view,frame,camera,x,y,bottom}));
      assert.ok(camera.scale>=.25&&camera.scale<=1);
    }
  }
});

test('compact artboards keep the leading controls clear and grow for existing work',()=>{
  const s=createScene('project'),view={width:390,height:710},r=workBounds(s,view);
  assert.ok(r.width<workBounds(s).width);
  const point=artworkOrigin(s,{x:r.x-120,y:r.y-60});
  assert.deepEqual(point,{x:r.x+18,y:r.y+51});
  const p={x:r.x+440,y:r.y+150};
  assert.deepEqual(artworkOrigin(s,p),p);
  s.placements.push({...p,domainId});
  assert.ok(workBounds(s,view).width>=628);
  assert.equal(s.expert.size,undefined);
});

test('dragging the studio carries only the bound placements, folders and queued output',()=>{
  const s=createScene('project'),first=workBounds(s);
  const active={domainId,x:first.x+18,y:first.y+51},outside={x:35,y:70};
  s.placements.push(active,outside);
  s.folders.push({domainId,x:first.x+200,y:first.y+51});
  const position={x:first.x+480,y:first.y+288,origin:{x:s.expert.x,y:s.expert.y}};
  s.jobs.push({id:'job',state:'running',position});
  const before=workBounds(s),receipt=structuredClone(position);
  shiftDomain(s,148,-69);
  const after=workBounds(s);
  assert.deepEqual(after,{...before,x:before.x+148,y:before.y-69});
  assert.deepEqual(position,receipt);
  assert.deepEqual(outside,{x:35,y:70});
  assert.equal(active.x,after.x+18);
  assert.equal(s.folders[0].y,after.y+51);
});

test('resizing the split and hiding chat keep the outer frame and artwork in world coordinates',()=>{
 const s=createScene('p'),area=workBounds(s);
 for(const view of [{width:1400,height:760},{width:450,height:812}]){
  const a=studioFrame(area,view),b=studioFrame(area,view,{chatWidth:472,chatHeight:411});
  const c=studioFrame(area,view,{chatFolded:true});
  for(const k of ['x','y','width','height']){assert.equal(a[k],b[k]);assert.equal(b[k],c[k]);assert.equal(c.panel[k],a[k]);}
  assert.ok(b.chat>a.chat);
  assert.equal(b.panel.width+(b.stacked?0:b.chat),a.width);
  assert.equal(b.panel.height+(b.stacked?b.chat:0),a.height);
 }
});
test('the default native portrait never captures the model buttons',()=>{
 const view={width:1180,height:665,portrait:{x:0,y:475,width:191,height:190}};
 const r=studioFrame(workBounds(createScene('p')),view),camera=studioView(r,view),p=project(r,camera);
 assert.ok(p.y>=0&&(p.y+r.height*camera.scale<475||p.x>191));
});

test('manual divider follows the region size with independent portrait and landscape ratios',()=>{
 for(const [view,prefs] of [[{width:1400,height:800},{splitX:.45}],[{width:450,height:800},{splitY:.36}]]){
  let previous=0;
  for(const size of [{width:405,height:316},{width:645,height:460},{width:880,height:690}]){
   const r=studioFrame({x:112,y:-38,...size},view,prefs);
   assert(r.chat>previous);previous=r.chat;
   const expected=r.stacked?r.height*prefs.splitY:r.width*prefs.splitX;
   assert(Math.abs(r.chat-Math.max(r.min,Math.min(r.max,expected)))<=.5);
   assert.equal(r.panel.x+r.panel.width,112+size.width);
   assert.equal(r.panel.y+r.panel.height,-38+size.height);
  }
 }
});

test('eight edge drags freeze the opposite sides through scaling, limits, folded chat and portrait',()=>{
 for(const view of [{width:720,height:900},{width:1400,height:790}]){
  for(const chatFolded of [true,false])for(const scale of [.32,1,2.75]){
   const scene=createScene('edges'),prefs={...scene.expert,chatFolded,splitX:.42,splitY:.37};
   const start=workBounds(scene,view),frame=studioFrame(start,view,prefs);
   for(const edge of ['n','s','e','w','nw','ne','sw','se'])for(const d of [31,-22,99999,-99999]){
    const {size,x,y}=resizeFromEdge(start,frame,edge,d/scale,-d/scale);
    const r=studioFrame({...start,...size,x:start.x+x,y:start.y+y},view,prefs);
    assert.equal(edge.includes('w')?r.x+r.width:r.x,edge.includes('w')?frame.x+frame.width:frame.x);
    assert.equal(edge.includes('n')?r.y+r.height:r.y,edge.includes('n')?frame.y+frame.height:frame.y);
    assert(size.width>=340&&size.height>=306&&size.width<=64000&&size.height<=64000);
    if(Math.abs(d)<100){
     assert(Math.abs((r.width-frame.width)*scale-(edge.includes('w')?-d:edge.includes('e')?d:0))<.04);
     assert(Math.abs((r.height-frame.height)*scale-(edge.includes('n')?d:edge.includes('s')?-d:0))<.04);
    }
   }
  }
 }
});
test('the larger inset portrait keeps a readable conversation in small docks',()=>{
 const view={width:1180,height:720},r=studioFrame({x:0,y:0,width:631,height:457},view);
 assert(r.portrait.diameter>=120&&r.portrait.head<96);
 const small=studioFrame({x:0,y:0,width:340,height:306},view);
 assert(small.portrait.diameter>=90&&small.chatHeight-small.portrait.head>=236);
});

import {overview,mapWindow} from '../Program/workspace/canvas-map.mjs';
test('map includes distant positions and local container zoom keeps all members on the same pivot',()=>{
  const frame=overview([{x:-2900,y:400,width:20,height:20},{x:6040,y:-800,width:60,height:20}]);
  for(const p of [{x:0,y:0,scale:.25},{x:160000,y:-33000,scale:.85},{x:-300000,y:51000,scale:4}]){
    const [x,y,w,h]=mapWindow(frame,p,{width:2200,height:1080});
    assert(x>=3&&y>=3&&w>=6&&h>=6&&x+w<=229&&y+h<=135);
  }
  assert.equal(frame.width,9000);assert.equal(frame.height,1220);
  assert(Math.abs((116-frame.left)/frame.scale-1600)<1e-8);
  const lens=createWorkspaceLens(),group={x:100,y:70,containerId:'g',domainId};
  const p={x:130,y:120,artifactId:'a',containerId:'g',domainId},copy=structuredClone(p);
  lens.zoom(null,1.5);lens.zoom(group,2);
  assert.equal(lens.scale(group),3);assert.equal(lens.scale(p),3);
  assert.deepEqual(lens.memberOffset(p,group),{x:45,y:75});
  assert.equal(lens.scale({domainId}),1.5);
  lens.reset();assert.equal(lens.scale(p),1);assert.deepEqual(p,copy);
});

test('large image containers expand the artwork while keeping the conversation reachable',()=>{
  const s=createScene('project'),view={width:1260,height:780};
  const initial=studioFrame(workBounds(s,view),view);
  s.folders.push({domainId,containerId:'group',x:initial.panel.x+24,y:initial.panel.y+60,width:1250,height:9600});
  const grown=studioFrame(workBounds(s,view),view),camera=studioView(grown,view);
  assert(grown.panel.height>=9660&&grown.panel.width>=1274);
  assert.equal(grown.chatHeight,initial.chatHeight);assert.equal(grown.chatWidth,initial.chatWidth);
  const head=project(grown,camera);
  assert(head.y>=0&&head.y+grown.chatHeight*camera.scale<=view.height-44);
  s.folders[0].domainId='';assert.deepEqual(studioFrame(workBounds(s,view),view),initial);
});
