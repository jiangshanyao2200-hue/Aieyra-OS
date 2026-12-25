// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ROTATION_PRESETS; el; period; mediaMenu; rotationControl
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/media-options.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupChoicePopover,positionMenu,setMenuAction} from './interaction.mjs';
export const ROTATION_PRESETS=Object.freeze([[300,'5 分钟'],[600,'10 分钟'],[1800,'30 分钟'],[3600,'1 小时'],[10800,'3 小时'],[18000,'5 小时'],[36000,'10 小时'],[86400,'1 天'],[259200,'3 天'],[604800,'7 天']]);
const el=(doc,tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const period=seconds=>ROTATION_PRESETS.find(([s])=>s===seconds)?.[1]||Math.round(seconds/60)+' 分钟';
export function mediaMenu(anchor,{theme,random,custom,remove,value=()=>({}),error=()=>{}}){
 const doc=anchor.ownerDocument,menu=el(doc,'div','ui-menu media-choice');let level='source',closed=false;
 menu.id='media-choice-'+Math.random().toString(36).slice(2);menu.popover='auto';menu.setAttribute('role','listbox');menu.setAttribute('aria-label','图像来源');anchor.setAttribute('aria-haspopup','listbox');doc.body.append(menu);
 const choose=fn=>{menu.hidePopover();Promise.resolve().then(fn).catch(e=>{if(!closed)error(e.message);});};
 function option(icon,label,fn,selected=false){
  const b=el(doc,'button','');b.type='button';b.setAttribute('role','option');
  b.setAttribute('aria-selected',String(selected));setMenuAction(b,icon,label);b.onclick=fn;
  return b;
 }
 function showLevel(next){
  level=next;paint();positionMenu(menu,anchor);
  const target=level==='source'?menu.querySelector('[data-rotation]'):
   menu.querySelector('[aria-selected=true]')||menu.children[1];
  target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',container:'nearest'});
 }
 function paint(){
  const pref=value()||{},mode=pref.mode||'off';
  anchor.textContent=mode==='random'?'随机 · '+period(pref.intervalSeconds||900):({theme:'来自主题',custom:'自定义头像',off:'默认头像'}[mode]||'默认头像');
  menu.setAttribute('aria-label',level==='random'?'随机时间':'图像来源');
  if(level==='random'){
   menu.replaceChildren(option('','‹ 返回',()=>showLevel('source')),
    ...ROTATION_PRESETS.map(([seconds,label])=>option('clock',label,()=>choose(()=>random(seconds)),mode==='random'&&pref.intervalSeconds===seconds)));
  }else{
   const rotate=option('shuffle','随机 ›',()=>showLevel('random'),mode==='random');
   rotate.dataset.rotation='';
   menu.replaceChildren(option('image','更换图片',()=>choose(custom),mode==='custom'),rotate,
    option('theme','从主题应用',()=>choose(theme),mode==='theme'),option('delete','移除',()=>choose(remove),mode==='off'));
  }
 }
 const stop=setupChoicePopover(anchor,menu);
 anchor.onclick=()=>{if(menu.matches(':popover-open')){menu.hidePopover();return;}level='source';paint();menu.showPopover();positionMenu(menu,anchor);};
 menu.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing)return;
  if(level==='random'&&['ArrowLeft','Escape'].includes(event.key)){
   event.preventDefault();event.stopPropagation();showLevel('source');
  }else if(event.key==='ArrowRight'&&event.target.matches('[data-rotation]')){
   event.preventDefault();event.stopPropagation();showLevel('random');
  }
 },true);
 paint();return {paint,close(){closed=true;stop();anchor.onclick=null;menu.remove();}};
}
export function rotationControl(host,{value,change}){
 const doc=host.ownerDocument,button=el(doc,'button','quiet'),list=el(doc,'div','ui-menu media-choice');
 button.type='button';button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');
 list.id=host.id+'-choices';list.popover='auto';list.setAttribute('role','listbox');list.setAttribute('aria-label','随机时间');
 host.append(button,list);
 const stop=setupChoicePopover(button,list);
 function paint(){
  const seconds=value()?.intervalSeconds||900;
  button.textContent='随机时间 · '+period(seconds);
 }
 button.onclick=()=>{
  if(list.matches(':popover-open')){list.hidePopover();return;}
  const seconds=value()?.intervalSeconds||900;
  const choices=ROTATION_PRESETS.some(([s])=>s===seconds)?ROTATION_PRESETS:[[seconds,period(seconds)],...ROTATION_PRESETS];
  list.replaceChildren(...choices.map(([interval,label])=>{
   const option=el(doc,'button','');setMenuAction(option,'clock',label);option.type='button';option.setAttribute('role','option');
   option.setAttribute('aria-selected',String(interval===seconds));
   option.onclick=()=>{list.hidePopover();change(interval);paint();button.focus({preventScroll:true});};
   return option;
  }));
  list.showPopover();positionMenu(list,button);
 };
 paint();return {paint,close(){stop();button.remove();list.remove();}};
}
