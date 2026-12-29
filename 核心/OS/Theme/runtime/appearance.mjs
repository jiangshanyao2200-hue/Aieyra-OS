// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/runtime/AGENTS.md | ring 1
// Chains: chat
// Regions: THINKING_STYLE; effectColor; regionStyle; applyResourceTheme; applyTextOverrides; applyAppearance; statusObservers; bindStatusMotion; appearanceFrames; applyAppearanceFrame
// Impact: python -B scripts/code-atlas.py show Theme/runtime/appearance.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {applyLayoutTheme} from './layout.mjs';
import {catalog} from '../contract/definition.mjs';
// 外观配置落成 CSS 变量（外观页本身在 look.mjs）。
// CSS variables are generated only from the host's constrained public schema.
export const THINKING_STYLE={font_latin:'system',font_cjk:'system',size:14,weight:400,line_height:1.6,letter_spacing:.2,paragraph_spacing:8,color:'#e8edf5',stroke_width:0,stroke_color:'#000000',shadow_blur:0,shadow_color:'#000000'};
// Keep black and white selectable. Bound the effect's opacity, rather than
// replacing the chosen colour with a pale preset or obscuring the glyph fill.
const effectColor=(hex,opacity)=>/^#[0-9a-f]{6}$/i.test(hex)?hex+Math.round(opacity*255).toString(16).padStart(2,'0'):hex;
export function regionStyle(value,fields){
 const v=value&&typeof value==='object'?value:{};
 const strokeWidth=v.stroke_width??0,shadowBlur=v.shadow_blur??0;
 const latinOpt=fields?.font_latin?.options?.find(x=>x.id===v.font_latin)||fields?.font_latin?.options?.[0];
 const cjkOpt=fields?.font_cjk?.options?.find(x=>x.id===v.font_cjk)||fields?.font_cjk?.options?.[0];
 const latin=(latinOpt?.css||'sans-serif').split(',').map(x=>x.trim()).filter(Boolean);
 const cjk=(cjkOpt?.css||'sans-serif').split(',').map(x=>x.trim()).filter(Boolean);
 const generic=/^(sans-serif|serif|monospace)$/;
 const font=[...new Set([...latin,...cjk].filter(x=>!generic.test(x))),latin.find(x=>generic.test(x))||'sans-serif'].join(', ');
 return {font,size:(v.size??16)+'px',weight:v.weight??400,line:v.line_height??1.6,color:v.color||'#c9ced8',letter:(v.letter_spacing??0)+'px',paragraph:(v.paragraph_spacing??12)+'px',stroke:strokeWidth+'px',strokeColor:effectColor(v.stroke_color||'#000000',.84),shadow:shadowBlur?`0 ${Math.min(3,shadowBlur*.48)}px ${shadowBlur}px ${effectColor(v.shadow_color||'#000000',.84)}, 0 0 ${shadowBlur*1.6}px ${effectColor(v.shadow_color||'#000000',.42)}`:'none'};
}
export function applyResourceTheme(doc,css){
 // 设置页始终用原样式：主题出问题时“移除主题”一定看得见、点得到。
 if(/[?&]extension=settings(?:&|$)/.test(doc.defaultView?.location?.search||''))css='';
 let theme=doc.getElementById('aieyra-resource-theme');const before=theme?.textContent||'';if(css){if(!theme){theme=doc.createElement('style');theme.id='aieyra-resource-theme';doc.head.append(theme);}if(theme.textContent!==css)theme.textContent=css;}else theme?.remove();
 if(before!==(css||''))doc.dispatchEvent?.(new Event('workspace-theme-change'));
}
export function applyTextOverrides(doc,settings){
 let node=doc.getElementById('aieyra-user-text');
 const mapping={font_latin:['font-family','font'],font_cjk:['font-family','font'],size:['font-size','size'],weight:['font-weight','weight'],color:['color','color'],line_height:['line-height','line'],letter_spacing:['letter-spacing','letter'],stroke_width:['-webkit-text-stroke-width','stroke'],stroke_color:['-webkit-text-stroke-color','strokeColor'],shadow_blur:['text-shadow','shadow'],shadow_color:['text-shadow','shadow']},rules=[];
 for(const [region,names]of Object.entries(settings.region_overrides||{})){
  if(region==='thinking'||region==='interface'||!Array.isArray(names))continue;
  const selectors=Object.hasOwn(catalog.text_regions,region)?catalog.text_regions[region]:null;if(!selectors)continue;
  const declarations=new Map();for(const name of names){if(region==='status'&&name==='line_height')continue;const pair=Object.hasOwn(mapping,name)?mapping[name]:null;if(pair)declarations.set(pair[0],name==='stroke_width'?`calc(var(--os-${region}-${pair[1]}) * 2)`:`var(--os-${region}-${pair[1]})`);}
  if(declarations.size)rules.push(selectors.join(',')+'{'+[...declarations].map(([k,v])=>k+':'+v+'!important').join(';')+'}');
  // User spacing separates blocks, not a blank tail after the final block.
  // An important override on the last paragraph defeats the shared reader's
  // boundary reset and can scroll its last whole line out of a compact view.
  if(names.includes('paragraph_spacing'))rules.push(selectors.map(s=>s+' p:not(:last-child)').join(',')+`{margin-block-end:var(--os-${region}-paragraph)!important}`);
 }
 if(!node){node=doc.createElement('style');node.id='aieyra-user-text';doc.head.append(node);}
 node.textContent='@layer aieyra-user, aieyra-theme;@layer aieyra-user{'+rules.join('\n')+'}';
}
export const UI_SCALE_PRESETS=Object.freeze({
 compact:{label:'紧凑',scale:0.92,size:12},
 standard:{label:'标准',scale:1.0,size:13},
 relaxed:{label:'宽松',scale:1.08,size:14.5},
});
export const OPTIMAL_INTERFACE_STYLE=Object.freeze({font_latin:'inter',font_cjk:'yahei',size:13,weight:400,line_height:1.5,letter_spacing:0,paragraph_spacing:12,color:'#ffffff',stroke_width:0,stroke_color:'#000000',shadow_blur:0,shadow_color:'#000000'});
// AI-SPEC: theme.system-font-scale | 系统 UI 锁定单一最佳默认字体、标准字号与标准圆角（移除系统外观自定义，避免不同字号/字体引起的布局漂移与重排开销） | 知识库/00-项目蓝图共识与认知总纲.md
export function applyAppearance(root,settings,fields){
 const doc=root.ownerDocument,win=doc.defaultView;
 applyResourceTheme(doc,settings.theme_css);
 applyLayoutTheme(doc,settings.layout_theme);
 const scaleId='standard';
 const preset=UI_SCALE_PRESETS.standard;
 for(const [region,value] of Object.entries(settings.regions||{})){
  const eff=region==='thinking'?THINKING_STYLE:region==='status'?{...value,line_height:1.5}:region==='interface'?{...value,...OPTIMAL_INTERFACE_STYLE}:value;
  for(const [key,v] of Object.entries(regionStyle(eff,fields)))root.style.setProperty(`--os-${region}-${key}`,v);
 }
 // 工具执行流与思考流统一跟随用户设置的正文字体（--os-assistant-font），避免出现杂乱异体字
 const assistantFont=root.style.getPropertyValue('--os-assistant-font');
 if(assistantFont)root.style.setProperty('--os-tools-font',assistantFont);
 const prevScale=doc.documentElement.style.getPropertyValue('--scale');
 doc.documentElement.style.setProperty('--scale',String(preset.scale));
 root.style.setProperty('--scale',String(preset.scale));
 root.style.setProperty('--os-scale','calc(var(--scale, 1) * var(--ui-scale, 1))');
 root.dataset.uiScale=scaleId;
 root.dataset.uiCorners='standard';
 root.style.setProperty('--os-first-indent',settings.first_line_indent+'em');
 applyTextOverrides(doc,settings);
 root.dataset.osAppearance='true';
 if(prevScale!==String(preset.scale)){
  doc.dispatchEvent?.(new Event('os-scale'));
  win?.dispatchEvent?.(new Event('os-scale'));
 }
 root.dataset.thoughtAnimation=settings.thinking_animation||'flow';
 root.dataset.statusAnimation=settings.status_animation||'fade';
 root.dataset.nameAnimation=settings.name_animation||'trace';
 root.dataset.workAnimation=settings.work_animation||'signal';
 root.dataset.spreadAnimation=settings.spread_animation||'ripple';
 root.dataset.innerAnimation=settings.inner_animation==='profile'?'pulse':settings.inner_animation||'pulse';
 bindStatusMotion(root);
 bindNameScramble(root);
}

const nameScramblers=new WeakMap();
function bindNameScramble(root){
 if(nameScramblers.has(root))return;
 const doc=root.ownerDocument,win=doc.defaultView;
 if(!win)return;
 const GLYPHS='01#@$%&*+=/?<>[]{}~^';
 const preference=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 const allowed=()=>!doc.hidden&&root.dataset.visible!=='false'&&!root.classList.contains('reduce-motion')&&!preference?.matches;
 const selector=':is([data-work=true],.chat-layer-mini[data-active=true],body[data-working=true]) :is(.presence-identity>.chat-name,.chat-layer-name,.work-name)';
 const originals=new WeakMap();
 const running=new Map();
 const stopNode=(node,restore=true)=>{
  const entry=running.get(node);
  if(!entry)return;
  win.clearInterval(entry.timer);
  running.delete(node);
  if(restore&&node.isConnected&&node.textContent===entry.lastRendered&&originals.get(node)){
   node.textContent=originals.get(node);
  }
 };
 const stopAll=()=>{for(const node of [...running.keys()])stopNode(node,true);};
 const runBurst=node=>{
  if(!allowed()||node.tagName==='INPUT'||node.tagName==='TEXTAREA')return;
  const mode=node.closest('[data-name-animation]')?.dataset?.nameAnimation||root.dataset.nameAnimation;
  if(mode!=='relay')return;
  const base=originals.get(node)||node.textContent||'';
  if(!base.trim())return;
  originals.set(node,base);
  const chars=[...base],total=Math.min(12,Math.max(7,chars.length*2));
  let step=0;
  stopNode(node,false);
  const entry={timer:0,lastRendered:node.textContent};
  entry.timer=win.setInterval(()=>{
   if(!node.isConnected){win.clearInterval(entry.timer);running.delete(node);return;}
   if(node.textContent!==entry.lastRendered){
    // Another caller renamed or switched this element mid-burst; adopt the new text instead of reverting to stale base.
    win.clearInterval(entry.timer);running.delete(node);
    if(node.textContent)originals.set(node,node.textContent);else originals.delete(node);
    return;
   }
   if(!allowed()||(node.closest('[data-name-animation]')?.dataset?.nameAnimation||root.dataset.nameAnimation)!=='relay'){
    stopNode(node,true);
    return;
   }
   step++;
   const settled=Math.floor((step/total)*chars.length);
   if(step>=total){
    win.clearInterval(entry.timer);running.delete(node);
    node.textContent=base;
    entry.lastRendered=base;
    return;
   }
   const rendered=chars.map((ch,idx)=>{
    if(idx<settled||/\s/.test(ch))return ch;
    return GLYPHS[(idx*7+step*3+Math.floor(Math.random()*GLYPHS.length))%GLYPHS.length];
   }).join('');
   node.textContent=rendered;
   entry.lastRendered=rendered;
  },42);
  running.set(node,entry);
 };
 const pulseAll=()=>{
  if(!allowed())return;
  const nodes=root.querySelectorAll?.(selector);
  if(!nodes?.length)return;
  for(const node of nodes){
   const mode=node.closest('[data-name-animation]')?.dataset?.nameAnimation||root.dataset.nameAnimation;
   if(mode==='relay'){
    const text=node.textContent||'';
    if(!running.has(node)&&text)originals.set(node,text);
    runBurst(node);
   }else if(originals.has(node)&&!running.has(node)){
    originals.delete(node);
   }
  }
 };
 let timer=0;
 const syncTimer=()=>{
  const ok=allowed();
  if(!ok)stopAll();
  const needed=ok&&(root.dataset.nameAnimation==='relay'||!!root.querySelector?.('[data-name-animation="relay"]'));
  if(needed&&!timer)timer=win.setInterval(pulseAll,2600);
  else if(!needed&&timer){win.clearInterval(timer);timer=0;}
 };
 syncTimer();
 const Observer=win.MutationObserver||globalThis.MutationObserver;
 let obs=null,rootObs=null;
 if(Observer){
  obs=new Observer(records=>{
   let sync=false,pulse=false;
   for(const r of records){
    if(r.type==='attributes'&&r.attributeName==='data-name-animation'){sync=true;pulse=true;break;}
    if(r.type==='attributes'&&r.attributeName==='data-work'){
     sync=true;
     if(r.target?.dataset?.work==='true')pulse=true;
    }
   }
   if(sync)syncTimer();
   if(pulse)pulseAll();
  });
  obs.observe(root,{attributes:true,subtree:true,attributeFilter:['data-name-animation','data-work']});
  rootObs=new Observer(syncTimer);
  rootObs.observe(root,{attributes:true,attributeFilter:['class','data-visible']});
 }
 doc.addEventListener?.('visibilitychange',syncTimer);
 preference?.addEventListener?.('change',syncTimer);
 win.addEventListener?.('pagehide',()=>{
  if(timer){win.clearInterval(timer);timer=0;}
  stopAll();
  obs?.disconnect();rootObs?.disconnect();
  doc.removeEventListener?.('visibilitychange',syncTimer);
  preference?.removeEventListener?.('change',syncTimer);
  nameScramblers.delete(root);
 },{once:true});
 nameScramblers.set(root,()=>timer);
}

const statusObservers=new WeakMap();
function bindStatusMotion(root){
 if(statusObservers.has(root))return;
 const doc=root.ownerDocument,win=doc.defaultView,Observer=win?.MutationObserver||globalThis.MutationObserver;
 if(!Observer)return;
 const selector='.presence-work-status,.chat-work-status,.chat-layer-status,.presence-summary-state',seen=new WeakMap(),active=new Map();
 const preference=win?.matchMedia?.('(prefers-reduced-motion: reduce)');
 const allowed=()=>!doc.hidden&&root.dataset.visible!=='false'&&!root.classList.contains('reduce-motion')&&!preference?.matches;
 const cancel=node=>{active.get(node)?.cancel();active.delete(node);};
 const refresh=()=>{if(!allowed())for(const node of active.keys())cancel(node);};
 const paint=(node,replay=false)=>{
  const mode=node.closest('[data-status-animation]')?.dataset.statusAnimation||root.dataset.statusAnimation;
  const text=node.textContent,prior=seen.get(node);
  if(prior?.text===text&&(!replay||prior.mode===mode))return;
  seen.set(node,{text,mode});cancel(node);
  if(!text||!node.animate||!allowed()||node.checkVisibility?.({checkVisibilityCSS:true})===false||mode==='none')return;
  if(!prior&&!replay)return;
  const frames={
   fade:[{opacity:0,transform:'scale(.96)',letterSpacing:'0.12em'},{opacity:1,transform:'scale(1)',letterSpacing:'inherit',offset:.76}],
   slide:[{opacity:0,transform:'translateY(.58em)',clipPath:'inset(0 0 42% 0)'},{opacity:1,transform:'translateY(-.06em)',clipPath:'inset(0)',offset:.72}],
   settle:[{opacity:0,transform:'translateX(-.62em) scale(.94)'},{opacity:1,transform:'translateX(.09em) scale(1.02)',offset:.66}],
   reveal:[{opacity:.25,clipPath:'inset(0 100% 0 0)',transform:'translateX(-4px)'},{opacity:1,clipPath:'inset(0 0 0 0)',transform:'none',offset:.72}],
   pivot:[{opacity:0,transform:'perspective(260px) rotateX(68deg) translateY(.32em)',transformOrigin:'50% 60%'},{opacity:1,transform:'perspective(260px) rotateX(-8deg) translateY(0)',offset:.72}],
  };
  const animation=node.animate([...(frames[mode]||frames.fade),{opacity:1,transform:'none',clipPath:'inset(0)',letterSpacing:'inherit'}],{duration:380,easing:'cubic-bezier(.2,.82,.24,1)'});
  active.set(node,animation);
  const settle=()=>{if(active.get(node)===animation)active.delete(node);};
  animation.finished.then(settle,settle);
 };
 const observer=new Observer(records=>{
  if(!allowed()&&!records.some(r=>r.type==='attributes'))return;
  const dirty=new Map();for(const row of records){
   if(row.type==='characterData'){
    const parent=row.target.parentElement;
    if(!parent||!parent.matches?.(selector))continue;
    if(!dirty.has(parent))dirty.set(parent,false);
    continue;
   }
   const target=row.target.nodeType===1?row.target:row.target.parentElement;
   if(row.type==='attributes'){
    if(row.attributeName!=='data-status-animation'){refresh();continue;}
    for(const node of target.querySelectorAll(selector)){
     if(node.closest('[data-status-animation]')===target)dirty.set(node,true);
    }
    continue;
   }
   const mark=node=>{if(!dirty.has(node))dirty.set(node,false);};
   const status=target?.matches?.(selector)?target:target?.closest?.(selector);if(status)mark(status);
   for(const added of row.addedNodes||[])if(added.nodeType===1){if(added.matches?.(selector))mark(added);else if(added.childElementCount)for(const node of added.querySelectorAll?.(selector)||[])mark(node);}
  }
  for(const [node,replay] of dirty)if(root.contains(node))paint(node,replay);
 });
 for(const node of root.querySelectorAll?.(selector)||[])paint(node);
 observer.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-status-animation','data-visible']});statusObservers.set(root,observer);
 const rootObserver=new Observer(refresh);rootObserver.observe(root,{attributes:true,attributeFilter:['class']});
 doc.addEventListener?.('visibilitychange',refresh);preference?.addEventListener?.('change',refresh);
 win?.addEventListener?.('pagehide',()=>{observer.disconnect();rootObserver.disconnect();doc.removeEventListener?.('visibilitychange',refresh);preference?.removeEventListener?.('change',refresh);for(const node of active.keys())cancel(node);statusObservers.delete(root);},{once:true});
}

// Native surfaces receive the same public configuration, without profile data.
// Skip repeated content frames; a changed version still updates already open UI.
const appearanceFrames=new WeakMap();
export function applyAppearanceFrame(root,value){
 if(!value?.settings||!value.fields)return;
 const key=value.version||JSON.stringify(value.settings);
 if(appearanceFrames.get(root)===key)return;
 applyAppearance(root,value.settings,value.fields);appearanceFrames.set(root,key);
}
