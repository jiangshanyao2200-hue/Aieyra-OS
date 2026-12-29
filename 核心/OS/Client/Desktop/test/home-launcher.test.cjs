'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const tools=import('../../../Program/os/launcher.mjs');
const launcherCss=fs.readFileSync(path.resolve(__dirname,'../../../Program/os/launcher.css'),'utf8');
const shellCss=fs.readFileSync(path.resolve(__dirname,'../../../../../中枢/UI/os-window-shell.css'),'utf8');
test('programs land in the visible world even after deep zoom and pan',async()=>{
 const {desktopDrop}=await tools;
 for(const width of [330,640,1280,2200])for(const scale of [.3,.86,1,3]){
  const view={width,height:700},cam={x:-1472.5,y:2765.25,scale};
  const size={width:620,height:432},pos=desktopDrop(view,cam,size);
  const x=pos.x*scale+cam.x,y=pos.y*scale+cam.y;
  assert(x>=9.99&&y>=9.99&&x<width-40&&y<view.height-40);
  if(width-size.width*scale>=20)assert(x+size.width*scale<=width-9.99);
 }
});
test('a new window leaves the clock and all previous windows untouched',async()=>{
 const {desktopDrop}=await tools,view={width:1720,height:980},cam={x:0,y:0,scale:1};
 const clock={width:220,height:106},w={width:580,height:370};
 const peers=[Object.freeze({...clock,...desktopDrop(view,cam,clock)})];
 const first=desktopDrop(view,cam,w,peers);
 assert(peers[0].x>=first.x+w.width||first.x>=peers[0].x+clock.width||
  peers[0].y>=first.y+w.height||first.y>=peers[0].y+clock.height);
 peers.push(Object.freeze({...w,...first}));
 const second=desktopDrop(view,cam,w,Object.freeze(peers));
 assert(Math.hypot(first.x-second.x,first.y-second.y)>38);
 assert.deepEqual(second,desktopDrop(view,cam,w,peers));
});
test('the navigation and the movable time have separate hit targets',()=>{
 assert.match(launcherCss,/#os-tasks\[hidden\]/);
 assert.match(launcherCss,/#os-time/);
 assert.match(launcherCss,/#os-home \.os-clock\[hidden\]/);
 assert.doesNotMatch(launcherCss,/\.task-switch|\.launcher-slot/);
});
test('shared glass keeps a clean cutout and respects reduced motion',()=>{
 // outer non-maximized spatial-card MUST clear backdrop-filter so no square halo appears outside quarter-circle cutout
 assert.match(launcherCss,/\.os-float\[data-spatial-card\]:not\(\[data-maximized=true\]\)\{[\s\S]*backdrop-filter:none/);

 // #3: shared program shell translucent frosted glass, single-layer thin white border, reduced-motion pause
 assert.match(shellCss,/\.os-float\{[\s\S]*backdrop-filter:[^;]*blur\(/);
 assert.match(shellCss,/\.os-float\{[\s\S]*border:1px solid rgba\(255,255,255,\.18\)/);
 assert.match(shellCss,/prefers-reduced-motion:reduce[\s\S]*\.os-float\{transition:none!important/);
 assert.match(launcherCss,/\.os-card-surface\{[\s\S]*backdrop-filter:[^;]*blur\(/);
 assert.match(launcherCss,/\.os-card-surface\{[\s\S]*border:1px solid rgba\(255,255,255,\.18\)/);
 assert.match(launcherCss,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(launcherCss+shellCss,/color-mix\(in srgb,var\(--glass-surface/);
 assert.match(launcherCss,/#os-launcher button span,#system-windows \.os-caption-icon\{[^}]*background:var\(--os-window-glass\)[^}]*backdrop-filter:/);
 assert.match(launcherCss,/\.os-card-surface\{[^}]*background:var\(--os-window-glass\)/);
});

test('首页滚轮在空白桌面缩放画布，在程序窗口和下拉菜单内保留自然滚动，无焦点冲突',async t=>{
 const {bindDesktopZoom}=await tools,doc=Object.assign(new EventTarget(),{querySelector:()=>null});
 function node(tag,parent){
  const attrs=new Set();
  return Object.assign(new EventTarget(),{ownerDocument:doc,parent,parentElement:parent,nodeType:1,
   closest(s){return s.split(',').some(sel=>sel.trim()===tag)?this:parent?.closest(s)||null;},
   contains(n){return n===this||!!n?.parent&&this.contains(n.parent);},
   setAttribute:k=>attrs.add(k),removeAttribute:k=>attrs.delete(k),hasAttribute:k=>attrs.has(k)
  });
 }
 const root=node('main'),frame=node('.os-float',root),title=node('strong',frame),dropdown=node('.glass-select-list',root);
 const events=new AbortController(),world=[];
 const camera={state:{x:12,y:18,scale:.5},cancel(){},zoom:(...args)=>world.push(args)};
 const focus=bindDesktopZoom(root,{camera,point:({x,y})=>({x:x-20,y:y-70}),signal:events.signal});
 t.after(()=>events.abort());
 function emit(type,target,options={}){
  const e=Object.assign(new Event(type,{cancelable:true}),{button:0,pointerId:1,clientX:132,clientY:138,deltaY:-80},options);
  Object.defineProperty(e,'target',{value:target});root.dispatchEvent(e);return e.defaultPrevented;
 }
 // Clicking inside a window never sets canvas focus.
 emit('click',title,{detail:1});
 assert.equal(focus.target,null);
 assert(!frame.hasAttribute('data-canvas-focus'));
 // Normal wheel inside floating app window or dropdown must NOT be intercepted.
 assert.equal(emit('wheel',title),false);
 assert.equal(emit('wheel',dropdown),false);
 assert.equal(world.length,0);
 // Wheel on blank desktop background zooms the canvas smoothly.
 assert.equal(emit('wheel',root),true);
 assert.equal(world.length,1);
 // Explicit Ctrl+wheel zooms the canvas even over a floating window.
 assert.equal(emit('wheel',title,{ctrlKey:true}),true);
 assert.equal(world.length,2);
 events.abort();
 assert.equal(emit('wheel',root),false);
});

test('相册保留主动入口与附件预览，不挂载浮动圆或轮询生成状态',()=>{
 const ui=f=>fs.readFileSync(path.resolve(__dirname,'../ui',f),'utf8');
 const gallery=ui('image-gallery.mjs');
 assert.doesNotMatch(gallery+ui('image-gallery.css'),/image-(?:orb|ball|count)|image_gen|aieyra\.drawing|\bpoll\b/);
 assert.match(gallery,/previewAttachment:/);assert.match(gallery,/eyra-attachment/);
 assert.match(ui('composer-menu.mjs'),/\['album','相册'/);
 assert.match(ui('attachments.mjs'),/bindComposerMenu\(button\.ownerDocument,\{[^}]*album/);
});
