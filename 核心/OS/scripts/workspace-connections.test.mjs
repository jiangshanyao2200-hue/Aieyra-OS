// AI-CHAIN: workspace.canvas -> lib.canvas | Directed wire geometry, obstruction and scene round trips | studio | studio.assets, studio.persist
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {cable} from '../Program/workspace/connections.mjs';
import {attachmentSides,createWireRouter} from '../Program/workspace/wire-routing.mjs';
import {addImage,connectCards,linkConflict,createScene,makeFolder,disconnectCards,dissolve,moveInto,restoreCards,sceneHistory,shelve} from '../Program/workspace/scene.mjs';

const box=(x,y,w=112,h=84)=>({x,y,w,h});
const angles={left:0,right:180,top:90,bottom:-90},sides=['left','right'];
const scales=[.25,.625,1,1.375,2.2,4];
// Walk the actual SVG lines and rounded corners. A bounding box test alone
// misses curves that enter the artwork between two valid control points.
function check(wire,boxes){
  const {path,x,y,u,v,angle,fromSide,toSide}=wire;
  assert.doesNotMatch(path,/NaN|Infinity/);
  const tokens=path.match(/[MLQC]|-?[\d.]+(?:e[+-]?\d+)?/g);
  const read=()=>({x:+tokens.shift(),y:+tokens.shift()});
  assert.equal(tokens.shift(),'M');
  let p=read();
  assert.deepEqual(p,{x,y});
  const direction=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  for(let i=0;tokens.length;i++){
    const command=tokens.shift(),control=read(),cubic=command==='C',c2=cubic?read():null,q=command==='L'?control:read();
    if(!i)assert.equal(Math.abs(direction(p,control)-angles[fromSide]),180);
    if(!tokens.length)assert.equal(direction(c2||p,q),angle);
    const steps=Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/2);
    for(let n=1;n<=steps;n++){
      const t=n/steps,s=1-t,at=key=>cubic?s**3*p[key]+3*s*s*t*control[key]+3*s*t*t*c2[key]+t**3*q[key]:s*s*p[key]+2*s*t*control[key]+t*t*q[key];
      const x=at('x'),y=at('y');
      for(const b of boxes){
        if(Math.abs(x-b.x)<b.w/2-1e-6&&Math.abs(y-b.y)<b.h/2-1e-6)assert.fail('wire enters artwork: '+path);
      }
    }
    p=q;
  }
  assert.deepEqual(p,{x:u,y:v});
  assert.equal(angle,angles[toSide]);
}

test('the four horizontal port combinations keep their outward exit and arrow tangent across zoom levels',()=>{
  const a=box(-176.5,15),b=box(351,117,182,147),obstacles=[box(-4,26,97,272),box(156,170,119,174)];
  for(const k of scales)for(const from of sides)for(const to of sides){
    const wire=cable(a,b,k,from,to,obstacles);
    assert.deepEqual([wire.fromSide,wire.toSide],[from,to]);
    check(wire,[a,b,...obstacles]);
  }
});

test('legacy automatic links follow moving cards in every quadrant and avoid tiny gutters',()=>{
  const a=box(0,0);
  for(const [b,from,to] of [[box(340,0),'right','left'],[box(-340,0),'left','right'],
    [box(0,-355),'right','right'],[box(0,355),'right','right'],[box(120,0),'right','left'],[box(0,92),'right','right']]){
    const wire=cable(a,b);
    assert.deepEqual([wire.fromSide,wire.toSide],[from,to]);
    check(wire,[a,b]);
  }
  assert.deepEqual(attachmentSides(a,box(-340,0),1,'right'),['right','right']);
  assert.deepEqual(attachmentSides(a,box(0,355),1,'left'),['left','left']);
  assert.deepEqual(attachmentSides(a,box(0,-355),1,undefined,'left'),['left','left']);
});

test('adjacent members keep one horizontal anchor per side through camera and local zoom and preview',()=>{
  for(const k of [.25,.4,1,2.74,2.75,2.99,3,4])for(const local of [.5,1,1.5]){
    const member=(x,y)=>({...box(x*local,y*local,172*local,172*local),member:'G'});
    const a=member(0,0);
    for(const [b,from,to] of [[member(180,0),'right','left'],[member(0,180),'right','right']]){
      for(const [p,q,f,t] of [[a,b,from,to],[b,a,to,from]]){
        const route=createWireRouter([p,q],k),auto=route(p,q,undefined,undefined,false);
        const draft=route(p,q,f,undefined,false),final=route(p,q,f,t);
        assert.deepEqual([final.fromSide,final.toSide],[f,t]);
        assert.deepEqual(auto,final);assert.deepEqual(draft,final);
        assert.equal(Math.hypot(final.x-final.u,final.y-final.v),(p.y===q.y?8:180)*local);
        check(final,[p,q]);
      }
    }
  }
});

test('pinned ends follow row changes inside a shared frame and avoid unrelated containers including empty space',()=>{
  const a={...box(96,121,172,172),member:'G'},b={...a,y:301};
  const frame={...box(96,198.5,192,397),folder:'G'},title=box(96,17,190,32);
  for(const k of scales){
    const wire=createWireRouter([a,b,frame,title],k)(a,b,'right','left');
    assert.deepEqual([wire.fromSide,wire.toSide],['right','left']);
    check(wire,[a,b,title]);
    const coords=wire.path.match(/-?[\d.]+(?:e[+-]?\d+)?/g).map(Number);
    assert.ok(coords.every((value,i)=>value>=0&&value<=(i%2?frame.h:frame.w)),wire.path);
    const left=box(-150,307),right=box(350,307);
    const pass=createWireRouter([left,right,frame,title],k)(left,right,'right','left');
    check(pass,[left,right,frame,title]);
  }
});

test('a link between folders leaves the resize grips clear at small and large magnifications',()=>{
  const a={...box(0,0,198,194),member:'A'},b={...a,x:630,member:'B'};
  const frames=[a,b].map(c=>({...box(c.x,-12.5,218,239),folder:c.member}));
  for(const k of [.25,.8,1,1.4,4]){
    const grips=frames.flatMap(f=>[
      {...box(f.x+108+Math.max(5,10-8*k)/k,-5,16/k,Math.max(16,Math.min(84,237*k-51))/k),grip:'x'},
      {...box(f.x,106+Math.max(5,10-8*k)/k,Math.max(16,Math.min(84,216*k-36))/k,16/k),grip:'y'}
    ]);
    const other={...box(310,-130,220,460),folder:'C'};
    const route=createWireRouter([a,b,...frames,...grips,other],k);
    const wire=route(a,b,'right','left');
    assert.deepEqual([wire.fromSide,wire.toSide],['right','left']);
    check(wire,[a,b,...grips,other]);
  }
});

test('covered handles route around overlapping artwork and return to the saved sides after separation',()=>{
  const a=box(0,0,120,120),positions=[-150,-70,-30,0,30,70,150];
  for(const x of positions)for(const y of positions){
    const b=box(x,y,120,120);
    for(const from of sides)for(const to of sides){
      const wire=cable(a,b,1,from,to);
      check(wire,[a,b]);
      if(Math.abs(x)>120||Math.abs(y)>120)assert.deepEqual([wire.fromSide,wire.toSide],[from,to]);
    }
  }
  const b=box(0,0,320,240);
  for(const side of sides){
    const wire=cable(a,b,1,side,side);
    assert.equal(wire.angle,angles[wire.toSide]);
  }
});

test('a free pointer behind the source follows the actual final segment and a moving blocker reroutes it',()=>{
  const a=box(390,100),pointer=box(10,100,0,0),obstacle=box(175,120,130,264);
  const before=cable(a,pointer,1,'right');
  const preview=cable(a,pointer,1,'right',undefined,[obstacle]);
  assert.notEqual(before.path,preview.path);
  assert.deepEqual([preview.u,preview.v],[pointer.x,pointer.y]);
  assert.notEqual(preview.angle,0);
  check(before,[a]);
  check(preview,[a,obstacle]);
});

test('dense intersecting links share one anchor and branch outside without reserving a draft twice',()=>{
  const cards=[box(0,0),box(540,0),box(0,320),box(540,320),box(265,20,180,144),box(265,314,180,132)];
  const route=createWireRouter(cards,1);
  const a=route(cards[0],cards[3]),b=route(cards[2],cards[1]);
  check(a,cards);check(b,cards);
  const preview=()=>route(cards[1],cards[3],'left','left',false);
  const draft=preview();
  assert.deepEqual(preview(),draft);
  const final=route(cards[1],cards[3],'left','left');
  assert.deepEqual(draft,final);
  assert.deepEqual([final.u,final.v],[a.u,a.v]);
  assert.deepEqual([final.x,final.y],[b.u,b.v]);
  assert.notEqual(final.path,a.path);assert.notEqual(final.path,b.path);
  check(final,cards);
  const rows=Array.from({length:56},(_,n)=>box((n%8)*120,Math.floor(n/8)*92));
  for(const k of scales){
    const lines=createWireRouter(rows,k);
    for(let i=0;i<24;i++)check(lines(rows[i],rows[55-i]),rows);
  }
});

test('legacy vertical sides use the same two sockets without rewriting history',()=>{
  const a=box(10,10),b=box(510,218);
  for(const k of scales){
    const wire=cable(a,b,k,'top','bottom');
    assert.deepEqual([wire.fromSide,wire.toSide],['right','left']);
    assert.match(wire.path,/ C/);check(wire,[a,b]);
  }
  const scene=createScene('proj-wire'),history=sceneHistory(scene);
  const [x,y,z]=[0,300,600].map(x=>addImage(scene,{width:8,height:6},{x,y:20}).placementId);
  history.edit(()=>connectCards(scene,x,y,undefined,'top'));
  history.edit(()=>connectCards(scene,y,z,'left','bottom'));
  const [first,second]=scene.links;
  assert.equal(connectCards(scene,y,x),false);
  assert.deepEqual(first,{from:x,to:y,toSide:'top'});
  history.edit(()=>disconnectCards(scene,x,y));
  assert.deepEqual(scene.links,[second]);assert.ok(history.undo());
  assert.deepEqual(scene.links,[first,second]);assert.ok(history.redo());assert.deepEqual(scene.links,[second]);
});

test('folder endpoints survive shelving, remove relationships only on dissolution or containment and support undo',()=>{
  const scene=createScene('proj-wire');
  const [x,y,z]=[0,300,600].map(x=>addImage(scene,{width:8,height:6},{x,y:20}).placementId);
  const f=makeFolder(scene,[x]),g=makeFolder(scene,[y]),a=f.containerId,b=g.containerId;
  assert.equal(connectCards(scene,a,a),false);
  assert.equal(connectCards(scene,a,x),false);
  assert.equal(connectCards(scene,a,b,'right','left'),true);
  assert.equal(connectCards(scene,b,a),false);
  assert.equal(connectCards(scene,z,b),true);
  assert.equal(connectCards(scene,b,'unknown'),false);
  const before=structuredClone(scene.links),history=sceneHistory(scene);
  history.edit(()=>shelve(scene,[x,y]));
  assert.deepEqual(scene.links,before);assert.equal(scene.folders.length,0);
  history.edit(()=>restoreCards(scene,[y,x]));
  assert.deepEqual(scene.links,before);assert.equal(scene.folders.length,2);
  history.edit(()=>moveInto(scene,scene.folders.find(f=>f.containerId===b),[z]));
  assert.deepEqual(scene.links,[before[0]]);
  history.edit(()=>dissolve(scene,scene.folders.find(f=>f.containerId===a)));
  assert.deepEqual(scene.links,[]);
  history.undo();history.undo();assert.deepEqual(scene.links,before);
});

test('desktop scene store reopens old, pinned vertical and partially pinned links, rejecting invalid sides',async t=>{
  const dataRoot=await mkdtemp(join(tmpdir(),'workspace-links-'));
  t.after(()=>rm(dataRoot,{recursive:true,force:true}));
  const open=()=>createWorkspaceProgram({dataRoot,decodeImage:data=>({data,width:1,height:1})});
  const desk=open(),{current:projectId}=await desk.invoke('open'),s=createScene(projectId);
  const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const {value:media}=await desk.user({action:'import',projectId,bytes,name:'test.png'});
  const [a,b,c,d]=[0,320,640,960].map(x=>addImage(s,media,{x,y:50}).placementId);
  connectCards(s,a,b);connectCards(s,b,c,'bottom','top');connectCards(s,c,a,undefined,'right');
  connectCards(s,c,d,'right','left');
  const f=makeFolder(s,[c,d]),g=makeFolder(s,[a]);
  assert.ok(connectCards(s,f.containerId,g.containerId,'right','left'));
  assert.ok(connectCards(s,f.containerId,b));
  await desk.invoke('save',{projectId,scene:s,revision:0});
  const reopened=(await open().invoke('open')).scene;
  assert.deepEqual(reopened.links,s.links);
  assert.deepEqual(reopened.folders[0].ids,[c,d]);
  reopened.links[1].toSide='elsewhere';
  await assert.rejects(desk.invoke('save',{projectId,scene:reopened,revision:1}),/连线方向无效/);
});

test('association preview rejects only invalid relationships and allows many links and a closed path',()=>{
  const s=createScene('rules');
  const ids=[0,1,2].map(i=>addImage(s,{width:100,height:80,file:'item'+i+'.png'},{x:i*200,y:0}).placementId);
  const [a,b,c]=ids;
  assert.equal(linkConflict(s,a,a),'self');
  assert.equal(linkConflict(s,a,'missing'),'missing');
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
    assert.equal(linkConflict(s,u,v),null);
    assert.ok(connectCards(s,u,v,'left','left'));
    assert.equal(linkConflict(s,u,v),'duplicate');
    assert.equal(linkConflict(s,v,u),'duplicate');
    assert.equal(connectCards(s,v,u),false);
  }
  const group=makeFolder(s,[a]);
  assert.equal(linkConflict(s,a,group.containerId),'contained');
  assert.equal(linkConflict(s,group.containerId,a),'contained');
  assert.equal(s.links.length,3);
});

test('clear same-edge branches curve in a single sweep and revert to detours when obstructed',()=>{
  for(const k of scales)for(const side of sides){
    const a=box(0,0),b=box(0,310),obstacle=box((side==='left'?-1:1)*65,140,100,55);
    const clear=cable(a,b,k,side,side);
    assert.match(clear.path,/ C/);check(clear,[a,b]);
    check(cable(a,b,k,side,side,[obstacle]),[a,b,obstacle]);
  }
});
