'use strict';
// AI-CHAIN: os.desktop -> os.tasks | Fixed controls reopen the same movable world object. | workspace | workspace.tasks
const assert=require('node:assert/strict');
module.exports=async function checkLauncher({home,wire,click,waitView,delay,picture,phase,call}){
 const inspect=()=>wire.evaluate(home,()=>{
  const world=document.querySelector('#os-home .os-world'),pane=document.getElementById('system-windows');
  const clock=world.querySelector('.os-clock'),toggle=document.getElementById('os-time');
  const f=pane.querySelector('[data-window=environment]'),icon=f?.querySelector('.os-caption-icon');
  const box=n=>{
   if(!n?.checkVisibility())return null;
   const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
   return {x,y,w:Math.round(r.width),h:Math.round(r.height),hit:n.contains(document.elementFromPoint(x,y))};
  };
  const dock=document.getElementById('os-launcher'),items=[toggle,...dock.querySelectorAll('button[data-app]')];
  const surface=n=>n&&[getComputedStyle(n).backgroundColor,getComputedStyle(n).backdropFilter];
  return {k:pane.canvasScale||1,nav:items.map(box),fixed:items.every(n=>!world.contains(n)),
   focused:f?.hasAttribute('data-canvas-focus'),orb:!!document.querySelector('#image-orb,#image-ball'),
   glass:[surface(document.querySelector('#launch-environment span')),surface(icon)],
   bareClock:[toggle,clock].filter(Boolean).every(n=>{
    const s=getComputedStyle(n);
    return s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.backgroundImage==='none'&&s.boxShadow==='none'&&s.backdropFilter==='none';
   }),
   smooth:[document.querySelector('#launch-environment span'),icon].filter(Boolean).every(n=>{
    const s=getComputedStyle(n),rim=getComputedStyle(n,'::after');
    return rim.backgroundImage.includes('radial-gradient')&&rim.pointerEvents==='none'&&s.maskImage==='none'&&s.boxShadow==='none'&&s.width===s.height;
   }),
   clockFont:parseFloat(getComputedStyle(toggle).fontSize),
   empty:!world.querySelector('.os-float-layer:not([hidden])'),clock:box(clock),time:toggle.firstChild.textContent,
   margin:innerWidth-dock.getBoundingClientRect().right,clockOn:toggle.getAttribute('aria-expanded'),
   icon:box(icon),card:box(f),header:f?.querySelector('.os-caption').offsetHeight,world:world.contains(pane)};
 });
 phase('空桌面仅保留两角固定入口，时钟可放入、拖动并收起');
 const before=await inspect();
 assert(!before.orb);
 assert(before.empty&&!before.clock&&before.fixed&&before.world&&before.nav.length===5&&before.nav.every(b=>b?.hit)&&
   before.nav[0].x<135&&before.margin>=0&&before.margin<=30&&/^\d\d:\d\d$/.test(before.time),JSON.stringify(before));
 const emptyShot=await picture();
 await click('#os-time',315);
 const shown=await inspect();
 assert(shown.clock?.hit&&shown.clockOn==='true',JSON.stringify(shown));
 const drag=(type,dx=0,dy=0)=>home.sendInputEvent({type,button:'left',clickCount:1,x:shown.clock.x+dx,y:shown.clock.y+dy,
  modifiers:type==='mouseUp'?[]:['leftButtonDown']});
 drag('mouseMove');drag('mouseDown');drag('mouseMove',-54,26);drag('mouseUp',-54,26);
 await delay(160);
 const moved=await inspect();
 assert(Math.abs(moved.clock.x-shown.clock.x+54)<=1&&Math.abs(moved.clock.y-shown.clock.y-26)<=1,JSON.stringify({shown,moved}));
 await call({op:'scroll',x:72,y:142,dy:130,ms:330});
 const zoom=await inspect();
 assert(zoom.k<.95&&zoom.clock.w<moved.clock.w,JSON.stringify({zoom,moved}));
 assert.deepEqual(zoom.nav,before.nav);
 const clockShot=await picture();
 assert(before.bareClock&&shown.bareClock&&zoom.bareClock&&before.smooth);
 await click('#os-time',315);
 assert.equal((await inspect()).clock,null);
 phase('缩放后从固定入口展开，原图标仍可用，画布保留独立窗口与薄标题栏');
 await click('#launch-environment',430);await waitView('[data-window=environment] .os-caption');
 const open=await inspect();
 assert(open.smooth,'落位后保持单圈描边');
 assert(open.icon?.hit&&open.card?.w>220&&open.header<49&&open.icon.x<open.card.x&&open.icon.y<open.card.y&&
  open.nav.every(b=>b?.hit)&&Math.abs(open.k-zoom.k)<.001,JSON.stringify(open));
 const boundShot=await picture();
 phase('点击程序才接管滚轮，复点回到整图，固定入口不缩放');
 const title='[data-window=environment] .os-caption';
 await click(title,135);assert((await inspect()).focused);
 const localWheel=async dy=>{
  const {card}=await inspect();
  await call({op:'scroll',x:card.x,y:card.y,dy,ms:260});return inspect();
 };
 const selected=await localWheel(74);
 assert(selected.focused&&selected.k===open.k&&selected.card.w<open.card.w-2,JSON.stringify({open,selected}));
 await localWheel(-74);await click(title,135);assert(!(await inspect()).focused);
 const overCard=await localWheel(72);
 assert(overCard.k<open.k&&overCard.card.w<open.card.w,JSON.stringify(overCard));
 await localWheel(-72);
 const motion=await wire.evaluate(home,async()=>{
  const btn=document.getElementById('launch-environment'),f=document.querySelector('[data-window=environment]');
  const tick=()=>new Promise(r=>requestAnimationFrame(r));
  f.querySelector('.os-caption-icon').click();await tick();await tick();
  const interrupted=f.hasAttribute('data-folding');
  btn.click();await new Promise(r=>setTimeout(r,340));
  return {interrupted,same:f===document.querySelector('[data-window=environment]'),count:document.querySelectorAll('[data-window=environment]').length};
 });
 const again=await inspect();
 assert(motion.same&&motion.count===1&&again.icon?.hit&&Math.abs(again.icon.w-open.icon.w)<2,JSON.stringify({motion,again}));
 phase('减少动效时键盘收起并重新打开，恢复图标和相机');
 const reduced=await wire.evaluate(home,async()=>{
  const cls=document.body.classList,prior=cls.contains('reduce-motion'),tick=()=>new Promise(r=>requestAnimationFrame(r));
  const pane=document.getElementById('system-windows'),f=pane.querySelector('[data-window=environment]');
  const b=document.getElementById('launch-environment'),icon=f.querySelector('.os-caption-icon');
  try{
   cls.add('reduce-motion');await tick();
   icon.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
   const closed=b.getAttribute('aria-expanded')==='false'&&!f.checkVisibility()&&document.activeElement===b;
   const scale=pane.canvasScale||1;
   b.click();
   return {closed,scale,reopened:f.checkVisibility()&&!f.closest('[inert]')&&b.getAttribute('aria-expanded')==='true',
    count:pane.querySelectorAll('[data-window=environment]').length,
    animating:f.hasAttribute('data-revealing')||f.hasAttribute('data-folding')};
  }finally{cls.toggle('reduce-motion',prior);}
 });
 const restored=await inspect();
 assert(reduced.closed&&Math.abs(zoom.k-reduced.scale)<.001&&reduced.reopened&&!reduced.animating&&reduced.count===1&&
  restored.icon?.hit,JSON.stringify({open,reduced,restored}));
 return {before,emptyShot,shown,moved,zoom,clockShot,open,boundShot,selected,overCard,motion,again,reduced,restored};
};
