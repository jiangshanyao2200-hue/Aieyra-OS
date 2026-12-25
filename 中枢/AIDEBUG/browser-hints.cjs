'use strict';
// Validate the merged browser icon against the actual navigation strip.
// Keep only local fixture state in the diagnostic report.
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
module.exports=async({shell,guard,call,target,captureHost,picture})=>{
 const snapshot=async()=>{
  const icon=await wire.evaluate(guard,()=>{
   const b=document.querySelector('.program-icon-button'),r=b.querySelector('.program-readout');
   return {action:b.getAttribute('aria-label'),description:b.getAttribute('aria-description'),title:b.title,
    dialog:b.hasAttribute('aria-haspopup'),expanded:b.getAttribute('aria-expanded'),readout:!r||r.hidden?'':r.textContent,
    width:innerWidth,height:innerHeight,edge:getComputedStyle(b,'::after').display,back:getComputedStyle(b).backgroundColor};
  });
  const bar=await wire.evaluate(shell,()=>{
   const nav=document.querySelector('.browser-navigation'),tab=nav.querySelector('.tab.selected [role=tab]');
   const buttons=['back','forward','new-tab','reload','address-toggle','bookmark','browser-menu'].map(id=>{
    const b=document.getElementById(id);
    return {name:b.getAttribute('aria-label'),keys:b.getAttribute('aria-keyshortcuts')||'',hint:b.dataset.tip||b.title};
   });
   return {inert:nav.inert,folded:document.body.classList.contains('navigation-folded'),
    page:tab?.querySelector('.tab-label')?.textContent,number:document.getElementById('tabs').childElementCount,buttons};
  });
  return {icon,bar};
 };
 const verify=(state,open)=>{
  const {icon,bar}=state;
  assert.equal(icon.expanded,String(open));
  assert.equal(icon.dialog,false);
  assert.equal(icon.action,open?'收起浏览器顶栏':'展开浏览器顶栏');
  assert.equal(icon.title,open?icon.action:icon.action+'\n'+bar.page);
  assert.equal(bar.page,'Navi · 本地测试');
  assert(icon.description.startsWith(bar.page+' · '));
  assert(!icon.description.includes('个标签页'));
  if(open){assert.equal(icon.readout,'');assert(icon.width<=38&&icon.width>=32&&icon.height===icon.width);}
  else{
   assert(icon.readout&&!icon.readout.includes(bar.page)&&!/[\n·]|个标签页/.test(icon.readout),JSON.stringify(icon));
   assert.equal(icon.description,bar.page+' · '+icon.readout);
   assert(icon.width>=130&&icon.width<=138&&icon.height>=54&&icon.height<=58,JSON.stringify(icon));
  }
  assert.equal(icon.edge,'none');assert.equal(icon.back,'rgba(0, 0, 0, 0)');
  assert.equal(bar.folded,!open);
  assert.equal(bar.inert,!open);
  for(const b of bar.buttons){
   assert(b.name&&b.hint.startsWith(b.name)&&!/[·\n]/.test(b.hint)&&!b.name.includes('Ctrl+'),JSON.stringify(b));
  }
  assert.deepEqual(bar.buttons.map(b=>b.keys),['Alt+ArrowLeft','Alt+ArrowRight','Control+T','Control+R F5','Control+L','Control+D','']);
 };
 const geometry=async()=>{
  const surfaces=await call({op:'surfaces'}),page=surfaces.find(s=>s.id===target.id),bar=surfaces.find(s=>s.id===shell.id);
  const gap=page?.bounds&&bar?.visible?page.bounds.y-bar.bounds.y:-1;
  const css=await wire.evaluate(shell,()=>{
   const nav=document.querySelector('.browser-navigation'),r=nav.getBoundingClientRect(),chrome=document.getElementById('chrome');
   return {height:chrome.getBoundingClientRect().height,button:document.getElementById('address-toggle').getBoundingClientRect().bottom,
    width:r.width,natural:nav.offsetHeight,expected:document.documentElement.style.getPropertyValue('--chrome-height'),motion:document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations===Infinity).map(a=>a.animationName||'loop')};
  });
  return {gap,visible:!!page?.visible,zoom:bar.zoom,...css};
 };
 const trace=[];
 const settled=open=>wire.waitFor('顶栏、图标和原生点击区域归位',async()=>{
  const s=await snapshot(),i=s.icon;
  if(i.expanded!==String(open)||s.bar.folded===open)return false;
  // ARIA changes at the start of the animation. The native view shrinks
  // only after the flying compass has reached its slot.
  return (open?i.width===i.height&&i.readout==='':i.width>i.height&&!!i.readout)&&s;
 },1500);
 const toggle=async open=>{
  const start=Date.now();
  await call({op:'click',surface:guard.id,selector:'.program-icon-button',ms:335});
  const result=await settled(open);
  verify(result,open);
  const g=await geometry();trace.push({open,t:Date.now()-start,...g});
  const delta=Math.abs(g.gap-Math.ceil(g.height*g.zoom));
  assert(delta<=1&&Math.abs(parseFloat(g.expected)-g.height)<=1,JSON.stringify(trace));
  assert(open?g.gap>=g.button*g.zoom&&g.height>=g.natural-1:g.gap===0,JSON.stringify(trace));
  assert.deepEqual(g.motion,[]);
  return result;
 };
 const initial=await snapshot();verify(initial,false);
 assert.equal((await geometry()).gap,0,'首次打开应让网页贴齐顶边');
 await toggle(true);
 // The most recent page operation is announced for 1.4 s. Compare two
 // settled idle states so a real status change isn't counted as chrome drift.
 const before=await wire.waitFor('页面读取结束，Navi 返回协作状态',async()=>{
  const s=await snapshot();
  return s.icon.description===s.bar.page+' · 协作中'&&s;
 },5000);
 verify(before,true);
 const material=await wire.evaluate(shell,()=>{
  const nav=document.querySelector('.browser-navigation'),css=getComputedStyle(nav);
  return {fill:css.backgroundColor,height:nav.offsetHeight,filter:css.backdropFilter};
 });
 assert(material.height<=46&&material.height>=40&&material.filter==='none'&&!/rgba|\//.test(material.fill),JSON.stringify(material));
 await wire.evaluate(shell,()=>{
  window.__foldTrace=[];
  const track=document.querySelector('.browser-bar-track');
  window.__foldObserver=new ResizeObserver(()=>{
   const h=track.getBoundingClientRect().height;
   const backing=getComputedStyle(document.getElementById('chrome'),'::before');
   window.__foldTrace.push({height:h,fill:backing.backgroundColor,solid:parseFloat(backing.height)>=44});
  });
  window.__foldObserver.observe(track);
 });
 const folded=await toggle(false);
 await captureHost('browser-folded.png');
 const after=await toggle(true);
 const frames=await wire.evaluate(shell,()=>{
  window.__foldObserver.disconnect();const frames=window.__foldTrace;
  delete window.__foldObserver;delete window.__foldTrace;return frames;
 });
 const moving=frames.filter(f=>f.height>0&&f.height<material.height);
 const reduced=await wire.evaluate(shell,()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion'));
 assert((reduced||moving.length>=2)&&moving.every(f=>f.solid&&f.fill===material.fill),JSON.stringify(frames));
 // Interrupt both directions. A moving view must settle at the current
 // intent, with no leftover animation or stray inset after reversal.
 for(const ms of [64,51,63,340])await call({op:'click',surface:guard.id,selector:'.program-icon-button',ms});
 const stable=await geometry();assert(stable.visible&&stable.height===material.height&&Math.abs(stable.gap-stable.height*stable.zoom)<=1,JSON.stringify(stable));
 verify(await settled(true),true);
 assert.deepEqual(after,before);
 await toggle(false);
 assert(guard.isFocused(),'collapsed program icon must retain focus');
 guard.sendInputEvent({type:'keyDown',keyCode:'F',modifiers:['control']});
 guard.sendInputEvent({type:'keyUp',keyCode:'F',modifiers:['control']});
 await wire.waitFor('折叠状态独立查找',()=>wire.evaluate(shell,()=>document.activeElement?.id==='find-query'&&document.getElementById('chrome').offsetHeight===0),4000);
 await call({op:'key',key:'Escape',surface:shell.id,ms:300});
 await wire.waitFor('查找还原图标焦点',()=>guard.isFocused(),3000);
 // Use the focused icon. The active tab's shortcut handler cannot see input sent here.
 guard.sendInputEvent({type:'keyDown',keyCode:'L',modifiers:['control']});
 guard.sendInputEvent({type:'keyUp',keyCode:'L',modifiers:['control']});
 const field=await wire.waitFor('折叠图标 Ctrl+L 聚焦原标签',async()=>{
  const g=await geometry();
  const v=await wire.evaluate(shell,()=>{
   const el=document.getElementById('address'),r=el.getBoundingClientRect();
   const settled=!document.getElementById('chrome').getAnimations({subtree:true}).some(a=>a.effect?.getTiming().iterations!==Infinity&&a.playState==='running');
   return {settled,backdrop:!document.getElementById('panel-backdrop').hidden,selected:document.activeElement===el&&!!el.value&&el.selectionEnd-el.selectionStart===el.value.length,
    bottom:r.bottom,hit:document.elementFromPoint(r.x+20,r.y+10)===el};
  });
  return shell.isFocused()&&v.settled&&v.hit&&v.selected&&!v.backdrop&&g.visible&&Math.abs(g.height-g.natural)<=1&&g.height<v.bottom&&(g.gap===-1||Math.abs(g.gap-g.height*g.zoom)<=1)&&{...g,...v};
 },2400);
 await call({op:'key',key:'Escape',surface:shell.id,ms:300});
 const closed=await geometry();
 assert(closed.visible&&Math.abs(closed.height-closed.natural)<=1&&Math.abs(closed.gap-closed.height*closed.zoom)<=1,JSON.stringify(closed));
 assert(await wire.evaluate(shell,()=>document.activeElement===document.getElementById('address-toggle')));
 assert.deepEqual(await snapshot(),before);
 const zoom=shell.getZoomFactor();
 // UI zoom and native bounds are reported by different renderers. Wait for
 // both endpoints and require a complete native transition on every cycle.
 const roundTrip=async scale=>{
  shell.setZoomFactor(scale);
  for(const open of [false,true]){
   const started=Date.now();
   await call({op:'click',surface:guard.id,selector:'.program-icon-button',ms:245});
   let last;
   const result=await wire.waitFor('原生顶栏在 '+scale+' 倍缩放归位',async()=>{
    const g=last=await geometry();
    if(!g.visible||Math.abs(g.zoom-scale)>.01||Math.abs(g.height-(open?g.natural:0))>.01||
       Math.abs(g.gap-scale*g.height)>1||Math.abs(parseFloat(g.expected)-g.height)>1)return;
    return {...g,elapsed:Date.now()-started};
   },2500).catch(e=>{throw Error(e.message+' '+JSON.stringify({open,last}));});
   if(open)return result;
  }
 };
 const scaled=await roundTrip(1.25);
 await roundTrip(1.5);
 await roundTrip(zoom);
 // Read the native popup itself. A complete aria-description in the toolbar
 // can still correspond to an unreadable, vertically clipped popup.
 const {webContents}=require('electron');
 const selector='#tabs .selected [role=tab]';
 const hoverTab=async()=>{
  const bounds=()=>wire.evaluate(shell,sel=>{
   const b=document.querySelector(sel),r=b.getBoundingClientRect();
   return {id:b.dataset.identity,x:r.x,width:r.width,close:b.nextElementSibling.getBoundingClientRect().left};
  },selector);
  const prior=await bounds();
  await call({op:'hover',surface:shell.id,selector,ms:520});
  try{
   const tip=await wire.waitFor('标签的原生提示窗',async()=>(await call({op:'surfaces'})).find(r=>r.page==='tooltip'&&r.visible&&r.opacity>0),4500);
   const read=await wire.waitFor('标签提示排版稳定',()=>wire.evaluate(webContents.fromId(tip.id),()=>{
    const el=document.getElementById('tip'),style=getComputedStyle(el),head=el.querySelector('strong');
    if(style.opacity!=='1'||!el.textContent)return;
    const lines=head?head.offsetHeight/parseFloat(getComputedStyle(head).lineHeight):0;
    return {width:el.offsetWidth,height:el.offsetHeight,lines,overflow:el.scrollHeight-el.clientHeight,
     outside:el.offsetHeight>innerHeight+1||el.offsetWidth>innerWidth+1,heading:head?.textContent,site:el.querySelector('small')?.textContent};
   }),3500);
   assert.deepEqual(await bounds(),prior);
   return {...read,shot:await picture(tip.id),bar:await picture(shell.id)};
  }finally{
   await call({op:'leave',surface:shell.id,selector,ms:320});
   await wire.waitFor('标签提示收起',async()=>!(await call({op:'surfaces'})).some(r=>r.page==='tooltip'&&r.visible),3500);
  }
 };
 const tabShort=await hoverTab();
 const changeTitle=async title=>{
  await wire.evaluate(target,v=>{document.title=v;},title);
  await wire.waitFor('本地页标题已同步到选中标签',async()=>(await snapshot()).bar.page===title,4500);
 };
 const longTitle='Navi · 本地测试 · '+('浏览器标签与窗口排版复查 '.repeat(8))+'notes';
 let tabLong;
 try{await changeTitle(longTitle);tabLong=await hoverTab();}
 finally{await changeTitle(before.bar.page);}
 assert.equal((await snapshot()).bar.number,before.bar.number);
 for(const [card,title,lines] of [[tabShort,before.bar.page,1],[tabLong,longTitle,2]]){
  assert.equal(card.heading,title);
  assert.equal(card.site,new URL(target.getURL()).host);
  assert(!card.outside&&card.overflow<=1&&Math.abs(card.lines-lines)<.1&&card.width<=310,JSON.stringify(card));
 }
 return {restored:true,trace,frames,scaled,field,closed,folded:folded.icon,expanded:before.icon,buttons:before.bar.buttons,tabShort,tabLong};
};
