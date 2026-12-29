// AI-CHAIN: workspace.canvas -> lib.canvas | Directed wire geometry, obstruction and scene round trips | studio | studio.assets, studio.persist
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createWorkspaceProgram} from '../Program/workspace/desktop.cjs';
import {cable,createConnections} from '../Program/workspace/connections.mjs';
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
    check(wire,[a,b]);
    assert.deepEqual(wire,cable(a,b,k,from,to));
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

test('pinned ends follow row changes inside a shared frame and ignore unrelated containers including empty space',()=>{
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
    check(pass,[left,right]);
    assert.deepEqual(pass,cable(left,right,k));
  }
});

test('folder grips never drive the route at small or large magnifications',()=>{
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
    check(wire,[a,b]);
    assert.deepEqual(wire,cable(a,b,k));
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

test('a free pointer behind the source follows the actual final segment and a moving blocker leaves it unchanged',()=>{
  const a=box(390,100),pointer=box(10,100,0,0),obstacle=box(175,120,130,264);
  const before=cable(a,pointer,1,'right');
  const preview=cable(a,pointer,1,'right',undefined,[obstacle]);
  assert.deepEqual(before,preview);
  assert.deepEqual([preview.u,preview.v],[pointer.x,pointer.y]);
  assert.notEqual(preview.angle,0);
  check(before,[a]);
  check(preview,[a]);
});

test('dense intersecting links share one anchor and branch outside without reserving a draft twice',()=>{
  const cards=[box(0,0),box(540,0),box(0,320),box(540,320),box(265,20,180,144),box(265,314,180,132)];
  const route=createWireRouter(cards,1);
  const a=route(cards[0],cards[3]),b=route(cards[2],cards[1]);
  check(a,[cards[0],cards[3]]);check(b,[cards[2],cards[1]]);
  const preview=()=>route(cards[1],cards[3],'left','left',false);
  const draft=preview();
  assert.deepEqual(preview(),draft);
  const final=route(cards[1],cards[3],'left','left');
  assert.deepEqual(draft,final);
  assert.deepEqual([final.u,final.v],[a.u,a.v]);
  assert.deepEqual([final.x,final.y],[b.u,b.v]);
  assert.notEqual(final.path,a.path);assert.notEqual(final.path,b.path);
  check(final,[cards[1],cards[3]]);
  const rows=Array.from({length:56},(_,n)=>box((n%8)*120,Math.floor(n/8)*92));
  for(const k of scales){
    const lines=createWireRouter(rows,k);
    for(let i=0;i<24;i++){
      const a=rows[i],b=rows[55-i],wire=lines(a,b);
      check(wire,[a,b]);
      assert.deepEqual(wire,cable(a,b,k));
    }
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

test('same-edge branches keep a single sweep when an unrelated card crosses them',()=>{
  for(const k of scales)for(const side of sides){
    const a=box(0,0),b=box(0,310),obstacle=box((side==='left'?-1:1)*65,140,100,55);
    const clear=cable(a,b,k,side,side);
    assert.match(clear.path,/ C/);check(clear,[a,b]);
    assert.deepEqual(cable(a,b,k,side,side,[obstacle]),clear);
  }
});

test('a clear short hop, offset side loop and cursor use smooth socket tangents at all scales',()=>{
  const a=box(0,0);
  for(const k of scales)for(const sign of [-1,1]){
    const from=sign<0?'left':'right',to=sign<0?'right':'left';
    for(const [b,side] of [[box(sign*115,9),to],[box(sign*54,286),from],[box(sign*248,122,0,0),to]]){
      const wire=cable(a,b,k,from,side);
      assert.deepEqual([wire.fromSide,wire.toSide],[from,side]);
      assert.match(wire.path,/ C/);assert.doesNotMatch(wire.path,/ [LQ]/);
      check(wire,[a,b]);
    }
    const behind=box(-sign*340,0);
    const reverse=cable(a,behind,k,from,to);
    assert.match(reverse.path,/ C/);
    assert.deepEqual([reverse.fromSide,reverse.toSide],[from,to]);
    check(reverse,[a,behind]);
  }
});

test('a diagonal sweep ignores both empty corners and a small control directly on the curve',()=>{
  const a=box(0,0),b=box(512,260),spare=box(115,210,46,48),onPath=box(256,130,3,5);
  const direct=cable(a,b);
  assert.equal(cable(a,b,1,undefined,undefined,[spare]).path,direct.path);
  check(direct,[a,b,spare]);
  assert.deepEqual(cable(a,b,1,undefined,undefined,[spare,onPath]),direct);
});

test('shared socket sweeps fan out in screen pixels without consuming a preview lane',()=>{
  const a=box(0,0),b=box(712,0),c=box(712,144);
  const offsets=[];
  for(const k of scales){
    const route=createWireRouter([a,b,c],k);
    const first=route(a,b,'right','left');
    const preview=()=>route(a,c,'right','left',false);
    const wire=preview();
    assert.deepEqual(preview(),wire);
    assert.deepEqual(route(a,c,'right','left'),wire);
    assert.deepEqual([wire.x,wire.y],[first.x,first.y]);
    assert.equal(wire.path.match(/ C/g)?.length,2);
    const [, , , ,sx,sy,mx,my,ex,ey]=wire.path.match(/-?[\d.]+(?:e[+-]?\d+)?/g).map(Number);
    assert.ok(Math.abs(sx+ex-2*mx)<1e-6&&Math.abs(sy+ey-2*my)<1e-6);
    offsets.push(Math.abs(my-(wire.y+wire.v)/2)*k);
    check(first,[a,b,c]);check(wire,[a,b,c]);
  }
  assert.ok(Math.min(...offsets)>12&&Math.max(...offsets)-Math.min(...offsets)<1e-6);
});

test('a branched preview crosses the horizontal socket axis without a lane jump',()=>{
  const a=box(0,0),b=box(520,180);
  for(const k of scales){
    const route=createWireRouter([a,b],k);
    route(a,b);
    for(const y of [-.25/k,0,.25/k]){
      const q=box(392,y,0,0),wire=route(a,q,'right',undefined,false);
      const coords=wire.path.match(/-?[\d.]+(?:e[+-]?\d+)?/g).map(Number);
      assert.ok(coords.every((n,i)=>i%2===0||Math.abs(n*k)<1),wire.path);
      assert.match(wire.path,/ C/);check(wire,[a,b]);
    }
  }
});

// Exercise port and menu gestures on the same renderer as the board. Move a
// neighbour between frames without editing the model, as a layout tween can.
function portFixture(t){
  const old=new Map(),frames=new Map(),cards=new Map(),notes=[],cuts=[];
  let sequence=0,menu;
  const override=(key,v)=>{old.set(key,globalThis[key]);globalThis[key]=v;};
  const win=new EventTarget();
  class Element extends EventTarget{
    constructor(x=0){super();this.x=x;this.dataset={};this.isConnected=true;this.style={setProperty(){}};
      this.classList={add(){},remove(){},toggle(){}};this.children=[];this.ownerDocument=doc;}
    append(...children){for(const child of children){child.parentNode=this;this.children.push(child);}}
    remove(){this.isConnected=false;}
    setAttribute(key,v){this[key]=String(v);}
    getAttribute(key){return this[key];}
    hasAttribute(){return false;}
    setPointerCapture(){}
    hasPointerCapture(){return false;}
    matches(){return false;}
    getBoundingClientRect(){return {left:this.x,top:0,width:100,height:70};}
    querySelector(selector){return this.children.find(c=>selector.includes('"'+c.dataset.side+'"'));}
    closest(selector){return selector==='.ws-link-port'?this:this.parentNode;}
  }
  const doc={defaultView:win,createElement:()=>new Element(),createElementNS:()=>new Element()};
  override('document',doc);
  override('requestAnimationFrame',fn=>{frames.set(++sequence,fn);return sequence;});
  override('cancelAnimationFrame',id=>frames.delete(id));
  t.after(()=>{
    try{renderer.close();}
    finally{for(const [key,v] of old)if(v===undefined)delete globalThis[key];else globalThis[key]=v;}
  });
  const world=new Element(),viewport=new Element(),scene=createScene('test');
  world.querySelectorAll=()=>[...cards.values()];
  const camera={state:{scale:1},cancel(){}};
  const renderer=createConnections({world,doc,viewport,win,scene,camera,
    signal:new AbortController().signal,change:fn=>fn(),tell:text=>notes.push(text),
    wireRemoved:n=>cuts.push(n),popup:(_,rows)=>{menu=rows;}},id=>cards.get(id));
  for(const [id,x] of [['a',300],['b',0],['c',850]]){
    const card=new Element(x);cards.set(id,card);scene.placements.push({placementId:id});
    Object.assign(card.dataset,{placement:id,number:'A-00'+cards.size});
    card.append(renderer.port(id,'left'),renderer.port(id,'right'));
  }
  const right=cards.get('a').children[1];
  doc.elementFromPoint=()=>right;
  function tick(now=performance.now()){
    for(const [id,fn] of [...frames]){frames.delete(id);fn(now);}
  }
  function draw(){renderer.sync();tick();}
  return {world,cards,scene,notes,cuts,right,draw,menu:()=>menu,renderer,camera,tick};
}
test('a settled camera zoom reuses world bounds but never hides a drag or reflow in the same frame',t=>{
  const {scene,draw,cards,right,world,renderer,camera,tick}=portFixture(t);
  let reads=0,ports=0;
  for(const card of cards.values()){
    const query=card.querySelector;
    card.querySelector=selector=>{ports++;return query.call(card,selector);};
    card.getBoundingClientRect=()=>{
      reads++;
      const k=camera.state.scale;
      return {left:card.x*k,top:0,width:100*k,height:70*k};
    };
  }
  const zoom=k=>{camera.state.scale=k;renderer.paint(k);};
  connectCards(scene,'a','b');draw();
  const group=world.children[0].children[0];
  assert.equal(reads,cards.size);
  for(const k of [1.1,1.3,1.55,2]){
    zoom(k);tick();
    assert.equal(group.transform,'scale('+k+')');
    assert.equal(group.children[0].children[3].r,String(3.6/k));
  }
  assert.deepEqual([reads,ports],[cards.size,2]);
  zoom(1.8);cards.get('b').x=600;renderer.sync();tick();
  assert.equal(right.dataset.connected,'1');
  assert.equal(reads,2*cards.size);
  renderer.rebuild();zoom(1.6);tick(0);
  cards.get('b').x=0;zoom(1.4);tick(performance.now()+500);
  assert.equal(right.dataset.connected,undefined);
  assert.equal(reads,4*cards.size);
  zoom(1.2);tick();
  assert.equal(reads,4*cards.size);
});
test('reflow cannot reinterpret a click on an empty port as deleting an automatic link',t=>{
  const {scene,draw,right,cards,cuts,notes}=portFixture(t);
  connectCards(scene,'a','b');draw();
  assert.equal(right.dataset.connected,undefined);
  const press={button:0,currentTarget:right,pointerId:1,isPrimary:true,stopPropagation(){},timeStamp:performance.now()};
  right.onpointerdown(press);
  cards.get('b').x=610;draw();
  assert.equal(right.dataset.connected,'1');
  right.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:1}));
  right.dispatchEvent(Object.assign(new Event('click'),{pointerId:1,detail:1}));
  assert.equal(scene.links.length,1);assert.deepEqual(cuts,[]);
  assert.match(notes.at(-1),/重新选择/);
});
test('a shared port offers individual branches, refuses stale choices and arms a visible draft',t=>{
  const {scene,draw,right,cuts,notes,menu,world}=portFixture(t);
  connectCards(scene,'a','b','right','right');connectCards(scene,'a','c','right','left');draw();
  right.onkeydown(Object.assign(new Event('keydown'),{key:'F10',shiftKey:true}));
  const rows=menu();assert.ok(rows,'the occupied port must offer a keyboard menu');
  assert.deepEqual(rows.map(r=>r[0]),['从此点新建连线','断开 A-001 → A-002','断开 A-001 → A-003']);
  rows[2][1]();draw();assert.deepEqual(scene.links.map(l=>l.to),['b']);
  rows[1][1]();assert.deepEqual(cuts,[1]);assert.match(notes.at(-1),/重新选择/);
  right.oncontextmenu(new Event('contextmenu'));menu()[0][1]();draw();
  assert.equal(scene.links.length,1);
  assert.ok(world.children.some(layer=>layer.children.some(group=>group.children.some(g=>g.class?.includes('is-draft')))));
});

test('a shared container supersedes internal wires without destroying anchors or bulk-cutting them',t=>{
  const {scene,draw,right,cards,menu,cuts}=portFixture(t);
  connectCards(scene,'a','b','right','right');connectCards(scene,'a','c','right','left');draw();
  const old=scene.links[0];
  assert.equal(right.dataset.connected,'2');
  right.oncontextmenu(new Event('contextmenu'));
  const pending=menu()[1];
  const group=(id,parent)=>{
    scene.placements.find(p=>p.placementId===id).containerId=parent;
    cards.get(id).dataset.member=parent;
  };
  group('a','one');group('b','one');group('c','two');
  pending[1]();assert.equal(scene.links.length,2);
  draw();
  assert.equal(right.dataset.connected,'1');
  right.oncontextmenu(new Event('contextmenu'));
  assert.deepEqual(menu().map(r=>r[0]),['从此点新建连线','断开 A-001 → A-003']);
  right.dispatchEvent(new Event('click'));draw();
  assert.deepEqual(cuts,[1]);assert.deepEqual(scene.links,[old]);
  assert.equal(right.dataset.connected,undefined);
  assert.equal(linkConflict(scene,'a','b'),'siblings');
  assert(!connectCards(scene,'b','a'));
  group('b',undefined);draw();
  assert.equal(right.dataset.connected,'1');
  assert.deepEqual(scene.links,[old]);
});
test('new siblings cannot link, and external links survive grouping, undo and redo',()=>{
  const s=createScene('pair'),[a,b,c]=[0,1,2].map(i=>addImage(s,{width:8,height:8},{x:i*200,y:0}).placementId);
  const history=sceneHistory(s);
  history.edit(()=>makeFolder(s,[a,b]));
  assert.equal(linkConflict(s,a,b),'siblings');assert(!connectCards(s,a,b));
  assert(history.undo());assert.equal(linkConflict(s,a,b),null);
  assert(history.redo());assert.equal(linkConflict(s,b,a),'siblings');
  assert(connectCards(s,a,c));assert(connectCards(s,c,b));
  assert.equal(s.links.length,2);
});
test('opposing projected frame links stay separated on the same sides under occlusion',()=>{
  for(const k of scales)for(const reverse of [false,true]){
    const f={...box(0,0,200,160),folder:'left'},g={...box(500,0,200,160),folder:'right'};
    const [a,b]=reverse?[g,f]:[f,g];
    const offset=(reverse?1:-1)*Math.min(26/k,72);
    for(const blocked of [false,true]){
      const nodes=[a,b];
      if(blocked)nodes.push(box(250,offset,16,6));
      const route=createWireRouter(nodes,k),out=route(a,b);
      const draft=route(b,a,undefined,undefined,false),back=route(b,a);
      assert.deepEqual(draft,back);
      check(out,[a,b]);check(back,[a,b]);
      const first=back.path.split('C')[1].trim().split(/[ ,]+/).map(Number);
      assert.equal(first.at(-2),250);
      assert.equal(first.at(-1),offset);
    }
  }
});

test('a third frame crossing either socket, a title, a card and a different lane cannot reroute a wire',()=>{
  const f={...box(140,330,220,190),folder:'F'},g={...box(980,330,180,160),folder:'G'};
  for(const k of scales)for(const b of [g,box(980,330,180,160)]){
    const expected=cable(f,b,k,'right','left');
    for(let x=10;x<=1100;x+=10){
      const other={...box(x,340,352,510),folder:'other'};
      const route=createWireRouter([f,b,other,box(x,330,150,145),box(x,327,200,24)],k);
      route(box(x,40),box(x+70,620));
      assert.deepEqual(route(f,b,'right','left',false),expected);
      assert.deepEqual(route(f,b,'right','left'),expected);
    }
  }
});
test('unrelated coincident sockets are not shared branches',()=>{
  const p=box(0,0),q=box(560,186),a={...p},b={...q};
  const route=createWireRouter([p,q,a,b],1);
  route(a,b);
  assert.deepEqual(route(p,q),cable(p,q));
  const reverse=createWireRouter([a,b],1);reverse(a,b);
  assert.deepEqual(route(b,a),reverse(b,a));
});
