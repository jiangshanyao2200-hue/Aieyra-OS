import test from 'node:test';
import assert from 'node:assert/strict';
import {cardToolScale} from '../Program/workspace/workspace.mjs';
import {project} from '../../../中枢/UI/infinite-canvas.mjs';
import {copyFrame,createWorkspaceLens,studioFrame,studioView,workBounds} from '../Program/workspace/work-area.mjs';
import {createGallery,resizeScale} from '../Program/workspace/gallery.mjs';
import {acceptResult,addImage,cardSize,createScene,domainId,getCard,getVersion,makeFolder,
  pictureSize,placeCopy,reference,removeFromGroup,sceneHistory,slot} from '../Program/workspace/scene.mjs';

const media=(width,height)=>({width,height,name:'示例',file:width+'x'+height+'.png'});
const close=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-7,value+' != '+expected);
const point={x:324,y:222};

test('workspace tool layout is bounded during zoom and exact on settle, interruption and direct changes',()=>{
  const values=[],timers=new Set(),world={style:{setProperty(k,v){assert.equal(k,'--ws-camera');values.push(+v);}},removeAttribute(){}};
  const clock={setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}};
  const tools=cardToolScale(world,clock),camera={state:{scale:1},moving:false};
  const paint=(scale,moving=true)=>{camera.moving=moving;camera.state={scale};tools.paint(camera);};
  paint(1,false);
  for(let i=1;i<=12;i++)paint(1+i/100);
  assert.deepEqual(values,[1]);assert.equal(timers.size,1);
  paint(1.16);paint(1.19);paint(1.19,false);
  assert.deepEqual(values,[1,1.16,1.19]);assert.equal(timers.size,0);
  paint(1.15);camera.moving=false;
  const [finish]=timers;timers.delete(finish);finish();
  assert.equal(values.at(-1),1.15);assert.equal(timers.size,0);
  paint(1.12);const [early]=timers;timers.delete(early);early();
  assert.equal(timers.size,1);
  camera.moving=false;
  const [later]=timers;timers.delete(later);later();
  assert.equal(values.at(-1),1.12);assert.equal(timers.size,0);
  paint(.25,false);paint(.26);tools.clear();
  assert.equal(timers.size,0);assert.equal(values.at(-1),.25);
});

test('restoring a nearby copy keeps both cards beside the conversation without following a distant copy',()=>{
  const s=createScene('proj-reveal'),lens=createWorkspaceLens();
  const a=addImage(s,media(680,450),point,domainId);
  const [id]=placeCopy(s,[reference(s,a)],{x:point.x+385,y:point.y+30},false,domainId);
  const p=getCard(s,id),space={width:660,height:500,scale:1.8};
  const pair=copyFrame(s,p,lens,space);
  for(const card of [p,a]){
    const {width,height}=cardSize(s,card);
    assert((card.x-pair.x)*pair.scale>=-space.width/2-1e-6);
    assert((card.y-pair.y)*pair.scale>=-space.height/2-1e-6);
    assert((card.x+width-pair.x)*pair.scale<=space.width/2+1e-6);
    assert((card.y+height-pair.y)*pair.scale<=space.height/2+1e-6);
  }
  a.domainId='outside';assert.equal(copyFrame(s,p,lens,space),null);
  a.domainId=domainId;a.x-=5000;assert.equal(copyFrame(s,p,lens,space),null);
});

test('imported and generated strips fit their native ratio at all scales, including 90° rotation',()=>{
  for(const [w,h] of [[1,16384],[16384,1],[2500,300],[99,257],[512,384],[333,333]]){
    const s=createScene('proj-size');
    const imported=addImage(s,media(w,h),point);
    const generated=acceptResult(s,{id:'job',artifactId:'art',placementId:'pl',
      projectId:s.projectId,output:media(h,w),position:{x:640,y:100}});
    for(const scale of [.5,1,3.25,8]){
      imported.imageScale=generated.imageScale=scale;
      for(const [p,ratio] of [[imported,w/h],[generated,h/w]]){
        const bounds=cardSize(s,p);
        close(bounds.width/bounds.pictureHeight,ratio);
        close(bounds.height-bounds.pictureHeight,0);
        assert.ok(bounds.width<=258*scale+1e-7&&bounds.pictureHeight<=240*scale+1e-7);
        assert.ok(bounds.pictureHeight>0&&bounds.width>0);
      }
    }
  }
});

test('a smart edit rotates only the original; scaled copies keep the captured version, location and file',()=>{
  const s=createScene('proj-copy'),p=addImage(s,media(4,3),point,domainId);
  p.imageScale=3;
  const ref=reference(s,p),[id]=placeCopy(s,[ref],point,false,domainId),copy=getCard(s,id);
  const before=structuredClone(copy),size=cardSize(s,copy);
  assert.equal(copy.imageScale,3);assert.equal(copy.pinnedVersionId,'v1');
  assert.equal(copy.x,p.x+size.width+19);assert.equal(copy.y,p.y);
  const job={projectId:s.projectId,id:'rotate',artifactId:p.artifactId,placementId:p.placementId,
    reference:ref,output:media(3,4)};
  assert.equal(acceptResult(s,job),p);
  close(cardSize(s,p).width/cardSize(s,p).pictureHeight,.75);
  assert.deepEqual([p.x,p.y],[point.x,point.y]);assert.deepEqual(copy,before);
  assert.deepEqual(cardSize(s,copy),size);assert.equal(getVersion(s,copy).file,ref.file);
  const r=workBounds(s);
  assert.ok(r.x+r.width>copy.x+size.width&&r.y+r.height>p.y+cardSize(s,p).height);
  const next=slot(s,point);
  for(const image of [p,copy]){
    const bounds=cardSize(s,image);
    assert.ok(next.x>=image.x+bounds.width||next.y>=image.y+bounds.height);
  }
  const f=makeFolder(s,[p.placementId,copy.placementId]);f.open=true;
  const original=cardSize(s,p),pinned=cardSize(s,copy);
  close(original.width/original.height,3/4);close(pinned.width/pinned.height,4/3);
  close(Math.max(p.y+original.height,copy.y+pinned.height),f.y+f.height-10);
  removeFromGroup(s,copy);assert.deepEqual(cardSize(s,copy),size);
});

test('corner resize projects the drag along the actual image at every camera scale',()=>{
  for(const zoom of [.25,.85,1,4])for(const v of [media(1,1),media(9,16),media(2000,11)]){
    const {width,pictureHeight}=pictureSize(v);
    close(resizeScale(v,1,{x:width*zoom,y:pictureHeight*zoom},zoom),2);
    close(resizeScale(v,2,{x:-pictureHeight,y:width},zoom),2);
    close(resizeScale(v,1,{x:-1e5,y:-1e5},zoom),.5);
    close(resizeScale(v,1,{x:1e5,y:1e5},zoom),8);
  }
});

test('native portrait, outside avatar and composer fit both orientations without moving saved artwork',()=>{
  for(const [width,height] of [[320,720],[390,710],[500,790],[680,790],[810,590],[1180,665],[1440,880],[2160,1440]]){
    const s=createScene('proj-home'),view={width,height};
    if(width===1180)view.portrait={x:0,y:475,width:191,height:190};
    for(const size of [null,{width:2450,height:1580}]){
      s.expert.size=size;
      const original=structuredClone(s);
      const frame=studioFrame(workBounds(s,view),view);
      const camera=studioView(frame,view),origin=project(frame,camera),k=camera.scale;
      const {left,top,diameter,head}=frame.portrait;
      assert.ok(origin.x-left*k>=0&&origin.y-top*k>=0,JSON.stringify({width,height,size,origin}));
      assert.ok(origin.x+frame.chatWidth*k<=width&&origin.y+frame.chatHeight*k<=height-44);
      assert.ok((head+top)*k+origin.y<height);
      assert.ok(diameter>=100&&diameter<=178);
      assert.equal(left-8,diameter/2);assert.equal(top-8,diameter/2);
      assert.deepEqual(s,original);
    }
  }
});

// Use the same gallery pointer callbacks as the renderer. No native windows,
// clipboard, generated files or real data are needed for these interactions.
function harness(t,media){
  class Node extends EventTarget {
    ownerDocument=globalThis.document;
    children=[];dataset={};style={};classList={toggle(){},add(){},remove(){}};
    append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
    replaceChildren(...nodes){this.children=[];this.append(...nodes);}
    setAttribute(name,value){this[name]=value;}
    getBoundingClientRect(){return {x:0,y:0,width:150,height:35};}
    focus(){} closest(){return null;} querySelector(){return null;} querySelectorAll(){return [];}
    setPointerCapture(){} hasPointerCapture(){return false;}
    remove(){this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
    fire(type,x,y,extra={}){
      this.dispatchEvent(Object.assign(new Event(type),{pointerId:42,clientX:x,clientY:y,button:0,...extra}));
    }
  }
  const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver};
  globalThis.document={defaultView:new EventTarget(),createElement:()=>new Node()};
  globalThis.IntersectionObserver=class{observe(){} unobserve(){}};
  t.after(()=>{for(const [key,value] of Object.entries(saved))if(value)globalThis[key]=value;else delete globalThis[key];});
  const s=createScene('proj-gesture'),p=addImage(s,media,point),history=sceneHistory(s);
  s.camera.scale=.5;
  const ctx={scene:s,lens:createWorkspaceLens(),doc:document,root:new Node(),world:new Node(),overlay:new Node(),viewport:new Node(),
    bounds:{width:1024,height:720,left:0},camera:{state:s.camera,cancel(){}},mark(){},queueNotice(){},ruler:{track(){}},
    eventPoint:e=>({x:e.clientX,y:e.clientY}),change:fn=>{history.edit(fn);gallery.render();},
    artist:{},transfer:{pending(){}},run:fn=>fn};
  const gallery=createGallery(ctx);gallery.render();
  const card=gallery.item(p.placementId),grip=card.children[0].children[1].children[0].children.find(n=>n.className==='ws-image-grip');
  return {s,p,card,grip,history,gallery,viewport:ctx.viewport,toolbar:ctx.overlay.children.find(n=>n.className==='ws-toolbar ws-glass')};
}
test('a corner drag previews without saving, releases once, and cancels cleanly after a background edit',t=>{
  const {s,p,card,grip,gallery,history,toolbar}=harness(t,media(2,1));
  const start=()=>grip.onpointerdown({currentTarget:grip,pointerId:42,button:0,clientX:0,clientY:0});
  const base=parseFloat(card.style.width),dx=base/2,dy=base/4;
  start();grip.fire('pointermove',dx,dy);
  close(parseFloat(card.style.width),base*2);assert.equal(p.imageScale,undefined);assert.equal(gallery.moving,true);
  grip.fire('pointercancel',93,46.5);
  close(parseFloat(card.style.width),base);assert.equal(gallery.moving,false);assert.equal(p.imageScale,undefined);
  start();grip.fire('pointermove',dx,dy);grip.fire('pointerup',dx,dy);
  assert.equal(p.imageScale,2);assert.equal(gallery.moving,false);
  assert.equal(toolbar.hidden,true);
  assert.equal(card.children[0].children[1].children[0].className,'ws-card-tools');
  assert.ok(history.undo());assert.equal(p.imageScale,undefined);assert.ok(!history.undo());assert.ok(history.redo());
  start();grip.fire('pointermove',93,46.5);
  acceptResult(s,{id:'job-replace',projectId:s.projectId,artifactId:p.artifactId,placementId:p.placementId,
    reference:reference(s,p),output:media(1,2)});
  grip.fire('pointerup',93,46.5);
  assert.equal(p.imageScale,2);assert.equal(p.activeVersionId,'v2');
  close(parseFloat(gallery.item(p.placementId).style.width),240);
});
test('marquee hits only the visible strip even after scaling; old empty corners no longer select it',t=>{
  const {s,p,viewport,gallery}=harness(t,media(1,10));
  const hit=(x,y)=>{
    const left=(point.x+x)*.5,top=(point.y+y)*.5;
    viewport.fire('pointerdown',left,top,{shiftKey:true});
    viewport.fire('pointermove',left+6,top+6);viewport.fire('pointerup',left+6,top+6);
    return s.selected.length;
  };
  assert.equal(hit(6,130),1);assert.equal(hit(26,70),0);assert.equal(hit(6,245),0);
  p.imageScale=3;gallery.render();
  assert.equal(hit(42,455),1);assert.equal(hit(74,455),0);
});
test('marquee updates selection live and lays out the actions just once at release or cancel',t=>{
  const {s,p,viewport,gallery,toolbar}=harness(t,media(1,1));
  const second=addImage(s,media(1,1),{x:p.x+240,y:p.y});
  gallery.render();
  let reads=0,builds=0;
  const rect=toolbar.getBoundingClientRect,replace=toolbar.replaceChildren;
  toolbar.getBoundingClientRect=()=>{reads++;return rect();};
  toolbar.replaceChildren=(...items)=>{builds++;replace.call(toolbar,...items);};
  viewport.fire('pointerdown',0,0,{shiftKey:true});
  for(let x=510;x<=620;x+=10)viewport.fire('pointermove',x,440);
  assert.deepEqual(s.selected,[p.placementId,second.placementId]);
  assert.deepEqual([toolbar.hidden,reads,builds],[true,0,0]);
  viewport.fire('pointerup',620,440);
  assert.deepEqual([toolbar.hidden,reads,builds],[false,1,1]);
  viewport.fire('pointerdown',0,0,{shiftKey:true});
  viewport.fire('pointermove',20,20);
  assert.deepEqual(s.selected,[]);assert.equal(toolbar.hidden,true);
  viewport.fire('pointercancel',20,20);
  assert.deepEqual(s.selected,[p.placementId,second.placementId]);
  assert.deepEqual([toolbar.hidden,reads],[false,2]);
});
test('card drag samples stationary targets before applying movement and uses the release point',t=>{
  const {s,p,card,gallery}=harness(t,media(1,1));
  const second=addImage(s,media(1,1),{x:p.x+300,y:p.y});
  gallery.render();
  const seen=[];
  gallery.item(second.placementId).getBoundingClientRect=()=>{
    seen.push(card.style.transform||'');
    return {left:310,right:410,top:110,bottom:210};
  };
  card.onpointerdown({target:card,currentTarget:card,pointerId:42,button:0,clientX:170,clientY:125});
  card.fire('pointermove',210,125);
  card.fire('pointermove',260,125);
  assert.deepEqual(seen,['','translate(80px,0px)']);
  assert.equal(card.style.transform,'translate(180px,0px)');
  card.fire('pointerup',325,125);
  assert.equal(s.folders.length,1);
  assert.deepEqual(s.folders[0].ids,[second.placementId,p.placementId]);
});
