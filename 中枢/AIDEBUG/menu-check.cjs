'use strict';
// AI-CHAIN: hub.replays -> hub.map | 复用隔离回放中的联系人、设置与中枢窗口，核验弹层和键盘返回 | center | center.map
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');

// Exercise the existing appearance tokens on the live page. No application
// preference is saved. Do not inject a rule targeting a menu or its contents.
const themes={
 dark:{ink:'#f4f8ff',soft:'#dce8f5',muted:'#c7d8ed',tint:'#172538',accent:'#a4ceff'},
 light:{ink:'#142438',soft:'#243950',muted:'#3a516a',tint:'#f3f7fc',accent:'#18599a'}
};
async function themed(wc,name,run){
 const {ink,soft,muted,tint,accent}=themes[name];
 const sheet=await wc.insertCSS(`body {
  color-scheme:${name}!important;--ui-text:${ink}!important;--ui-text-2:${soft}!important;
  --ui-text-3:${muted}!important;--ui-accent:${accent}!important;
  --ui-glass:${tint}e6!important;--glass-tint:${tint}99!important;
 }`);
 try{return await run();}
 finally{if(!wc.isDestroyed())await wc.removeInsertedCSS(sheet);}
}

async function measure(wire,wc,selector,theme,picture,surface='home'){
 await delay(270);
 const value=await wire.evaluate(wc,sel=>{
  const popup=document.querySelector(sel),focused=document.activeElement;
  if(!popup?.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}))return null;
  const rect=popup.getBoundingClientRect(),style=getComputedStyle(popup),item=getComputedStyle(focused);
  const pos=focused.getBoundingClientRect(),x=pos.left+pos.width/2,y=pos.top+pos.height/2;
  const glyph=focused.querySelector(':scope>.ui-menu-icon');
  const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function rgb(color){
   context.clearRect(0,0,1,1);context.fillStyle=color;context.fillRect(0,0,1,1);
   return [...context.getImageData(0,0,1,1).data];
  }
  const destructive=popup.querySelector('[data-destructive]');
  return {size:[innerWidth,innerHeight],dpr:devicePixelRatio,
   destructive:destructive&&rgb(getComputedStyle(destructive).color),
   rect:[rect.left,rect.top,rect.right,rect.bottom].map(Math.round),
   clipped:popup.scrollWidth>popup.clientWidth+1,
   active:popup.contains(focused)&&focused.matches(sel==='#city-search'?'#city-results button':'button.ui-menu-action'),
   hit:focused.contains(document.elementFromPoint(x,y)),
   gap:parseFloat((sel==='#city-search'?style:item).columnGap),gapToken:parseFloat(style.getPropertyValue('--ui-popup-gap')),
   ring:focused.matches(':focus-visible')&&item.outlineStyle!=='none'&&parseFloat(item.outlineWidth)>0,
   radius:parseFloat(style.borderTopLeftRadius),radiusToken:parseFloat(style.getPropertyValue(sel==='#city-search'?'--ui-radius':'--ui-radius-menu')),
   background:rgb(style.backgroundColor),ink:rgb(item.color),filter:style.backdropFilter,shadow:style.boxShadow!=='none',
   icon:glyph&&{hidden:glyph.getAttribute('aria-hidden')==='true',width:glyph.getBoundingClientRect().width,
    token:parseFloat(style.getPropertyValue('--ui-icon-size'))},
   reduced:document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches,
   animation:style.animationName};
 },selector);
 assert(value,selector+' 未显示');
 value.theme=theme;value.shot=await picture(surface);
 const [l,t,r,b]=value.rect,[w,h]=value.size,info=JSON.stringify(value);
 assert(l>=-1&&t>=-1&&r<=w+1&&b<=h+1&&r>l&&b>t&&!value.clipped,selector+' 超出视口 '+info);
 assert(value.active&&value.hit&&value.ring,selector+' 键盘焦点或命中不在操作项 '+info);
 assert(value.shadow&&value.radius>0&&value.radius===value.radiusToken,selector+' 圆角与主题不符 '+info);
 assert(value.gap>0&&value.gap===value.gapToken,selector+' 间距与主题不符 '+info);
 const [bg,,,alpha]=value.background,[fg]=value.ink;
 if(value.destructive){
  const luminance=channels=>channels.slice(0,3).reduce((sum,v,i)=>{
   const c=v/255;
   return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  const a=luminance(value.background),b=luminance(value.destructive);
  assert((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,'删除项对比度不足 '+info);
 }
 assert(alpha>0&&(theme==='light'?bg>180&&fg<110:bg<110&&fg>180),selector+' 未应用主题底色或文字色 '+info);
 if(selector!=='#city-search')assert(value.icon?.hidden&&Math.abs(value.icon.width-value.icon.token)<1,selector+' 图标不合规 '+info);
 if(value.reduced)assert.equal(value.animation,'none',info);
 return value;
}

async function variants(wire,wc,selector,picture,surface){
 const result=[];
 for(const name of ['dark','light']){
  result.push(await themed(wc,name,()=>measure(wire,wc,selector,name,picture,surface)));
 }
 return result;
}

exports.contacts=async({wire,home,call,face,picture})=>{
 const menu='.sd-context:popover-open',key=key=>call({op:'key',key});
 await call({op:'context',selector:face});
 await call({op:'wait',selector:menu+' [data-aidebug="contact.edit"]'});
 await key('End');await key('Home');
 const panels=await variants(wire,home,menu,picture,'home');
 await key('Escape');
 await wire.waitFor('收起联系人右键菜单并返回原行',()=>wire.evaluate(home,s=>
  !document.querySelector('.sd-context:popover-open')&&document.activeElement===document.querySelector(s)&&
  document.getElementById('dock-sessions').getAttribute('aria-expanded')==='true',face),2400);
 return {panels,returned:true};
};

exports.settings=async({wire,pane,settings,picture})=>{
 const origin='#avatar-user-source',menu='.media-choice:popover-open';
 await settings.wait(origin);await settings.click(origin);
 await settings.wait(menu+' [data-rotation]');
 await settings.key('Home');await settings.key('ArrowDown');await settings.key('ArrowRight');
 await wire.waitFor('随机时间二级菜单显示',()=>wire.evaluate(pane,s=>
  document.querySelector(s)?.getAttribute('aria-label')==='随机时间',menu),2500);
 await settings.key('End');await settings.key('Home');await settings.key('ArrowDown');
 const panels=await variants(wire,pane,menu,picture,'settings');
 await settings.key('Escape');
 await wire.waitFor('返回图像来源的随机按钮',()=>wire.evaluate(pane,s=>
  document.activeElement===document.querySelector(s+' [data-rotation]'),menu),2500);
 await settings.key('Escape');
 await wire.waitFor('设置菜单关闭并复焦',()=>wire.evaluate(pane,s=>
  !document.querySelector('.media-choice:popover-open')&&document.activeElement===document.querySelector(s),origin),2500);
 return {panels,returned:true};
};

exports.center=async({wire,home,call,picture,size})=>{
 const initial=home.getZoomFactor(),panels=[];
 const physical=(await wire.evaluate(home,()=>devicePixelRatio))/initial;
 const originalWidth=home.getOwnerBrowserWindow?.()?.getSize()[0]??1180;
 const key=key=>call({op:'key',key});
 try{
  await size.set(680);
  for(const [theme,dpr] of [['dark',1.25],['light',2]]){
   home.setZoomFactor(dpr/physical);
   await wire.waitFor('中枢窄窗像素密度 '+dpr,()=>wire.evaluate(home,v=>Math.abs(devicePixelRatio-v)<.02,dpr),4500);
   await delay(360);
   await themed(home,theme,async()=>{
    for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'F',modifiers:['control']});
    await call({op:'wait',selector:'#city-search input'});
    await key('ArrowDown');await key('End');await key('Home');
    panels.push(await measure(wire,home,'#city-search',theme,picture));
    await key('Escape');
    await wire.waitFor('检索关闭并复焦地图',()=>wire.evaluate(home,()=>document.querySelector('#city-search').hidden&&
     document.activeElement===document.querySelector('.hub-stage')),2400);
   });
  }
 }finally{
  home.setZoomFactor(initial);
  await delay(300);
  await size.set(originalWidth);await delay(320);
 }
 return {panels,returned:true};
};
