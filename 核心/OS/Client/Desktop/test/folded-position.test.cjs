'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const layer=()=>import('../ui/layered-chat.mjs');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);

test('an empty caption reserves no space and both pointer endpoints are reachable',async()=>{
 const {chatLayerBounds,chatLayerMovePosition}=await layer();
 const g={width:1180,height:720,top:56,avatarSize:143,left:57,details:false};
 const begin=chatLayerBounds(g);
 assert.equal(begin.width,191);near(begin.x,57);
 for(const n of [1,35,240,731,932,1119]){
  const position=chatLayerMovePosition(g,n,-12),next=chatLayerBounds({...g,position});
  near(next.x,Math.min(begin.x+n,g.width-next.width));near(next.y,begin.y-12);
 }
 const min=chatLayerMovePosition(g,-4000,-4000),max=chatLayerMovePosition(g,4000,4000);
 assert.deepEqual(min,{x:0,y:0});assert.deepEqual(max,{x:1,y:1});
});

test('home, native compact and expanded layouts agree on the avatar when text changes side',async()=>{
 const {chatLayerBounds,chatCompactPlacement,chatMiniPosition}=await layer();
 for(const width of [462,640,1190,1874])for(const left of [0,102])for(const avatarSize of [88,143.5,180]){
  for(const x of [0,.2,.5,.62,.99,1])for(const y of [0,.42,1]){
   const g={width,height:615,left,top:57,avatarSize,position:{x,y},contentExtra:69,previewHeight:174};
   const idle=chatLayerBounds({...g,details:false}),p=chatCompactPlacement({...g,details:true});
   assert.deepEqual(idle,p.anchor);assert.equal(p.flipped,x>.5);
   for(const bounds of [p.bounds,chatLayerBounds({...g,full:true})]){
    const mini=chatMiniPosition(p,bounds);
    near(bounds.x+mini.x,idle.x+16);near(bounds.y+bounds.height-mini.bottom,idle.y+idle.height-16);
    assert.ok(bounds.x>=left-1e-7&&bounds.y>=g.top-1e-7);
    assert.ok(bounds.x+bounds.width<=width+1e-7&&bounds.y+bounds.height<=g.height+1e-7);
   }
  }
 }
});

test('saving once on release wins over a slow preference read',async()=>{
 const {chatLayerPreferences}=await layer();
 let resolve;const writes=[];
 const store=chatLayerPreferences(q=>q.position?writes.push(q):new Promise(r=>{resolve=r;}));
 const initial=store.read('home',false);
 store.move('home',{x:.2,y:1},{save:false});store.move('home',{x:1,y:0});
 resolve({position:{x:0,y:1},open:false});await initial;
 assert.equal(writes.length,1);assert.deepEqual(store.position('home'),{x:1,y:0});
 assert.equal(store.position('workspace'),undefined);
});

test('chat portrait has one continuous path with exact reversal and no endpoint overshoot',async()=>{
 const {relocateHalo}=await import('../../../Halo/runtime/transition.mjs');
 const compact={left:24,top:530,width:104,height:104},full={left:260,top:160,width:82,height:82};
 const node={ownerDocument:{},querySelector:()=>true};
 let frames,options;
 const motion={motionAllowed:()=>true,animateUI:(_node,f,o)=>{frames=f;options=o;return {finished:Promise.resolve(),cancel(){}};}};
 for(const [from,to] of [[compact,full],[full,compact],[{left:181,top:200,width:90,height:90},full]]){
  const stop=relocateHalo(node,from,to,{motion,anchor:compact,duration:320});
  await stop.finished;
  assert.equal(frames.length,2);
  assert.equal(options.fill,'both');
  for(const [index,rect] of [from,to].entries()){
   const [dx,dy]=frames[index].translate.split(' ').map(parseFloat);
   assert.equal(compact.left+compact.width/2+dx,rect.left+rect.width/2);
   assert.equal(compact.top+compact.height/2+dy,rect.top+rect.height/2);
   assert.equal(compact.width*frames[index].scale,rect.width);
  }
  stop();
 }
});

test('tool receipts only extend the text column and never lift the portrait',async()=>{
 const {chatCompactPlacement,chatMiniPosition}=await layer();
 for(const x of [0,.5,1])for(const y of [0,.25,1]){
  const g={width:965,height:620,avatarSize:116,top:56,position:{x,y},details:true,contentExtra:8,previewHeight:96};
  const idle=chatCompactPlacement(g),busy=chatCompactPlacement({...g,toolLineHeight:38});
  assert.deepEqual(busy.anchor,idle.anchor);
  assert.equal(busy.contentExtra,46);
  const pos=chatMiniPosition(busy,busy.bounds);
  near(busy.bounds.y+busy.bounds.height-pos.bottom,idle.anchor.y+idle.anchor.height-16);
  assert.ok(busy.bounds.y>=56&&busy.bounds.y+busy.bounds.height<=620.001);
 }
});
