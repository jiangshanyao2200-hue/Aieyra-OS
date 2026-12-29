// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: PRESETS; TEXT_COLORS; hsl; toHex; validHex; colorField
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/glass-color.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 自绘取色：色块按钮 + 浮层（色相条、预设色、十六进制）。系统取色面板的样式我们管不了。
import {positionMenu} from './interaction.mjs';
const PRESETS=['#000000','#525866','#9aa3b2','#ffffff','#a9c0ec','#9fd8b4','#e3c19c','#c9a9ec'];
const TEXT_COLORS={'#ffffff':'白色','#e8edf5':'柔白','#a9c0ec':'浅蓝','#9fd8b4':'浅绿','#e3c19c':'暖金','#c9a9ec':'浅紫','#9de5ef':'青色','#f3b8d1':'浅粉'};
const hsl=hex=>{const n=parseInt(hex.slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;let h=0;if(d){h=max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4;}return {h:Math.round(h*60),s:d?d/(1-Math.abs(2*l-1)):0,l};};
const toHex=(h,s,l)=>{const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round((l-a*Math.max(-1,Math.min(k-3,9-k,1)))*255).toString(16).padStart(2,'0');};return '#'+f(0)+f(8)+f(4);};
export const validHex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
// AI-NODE: lib.color | 玻璃取色器 | export function colorField | foundation.color
export function colorField(doc,{value,label,onChange,dropdown=false,disabled=false}){
 let current=validHex(value)?value.toLowerCase():'#000000',panel=null,sync=null,release=null;
 const button=doc.createElement('button');button.type='button';button.disabled=!!disabled;button.className=dropdown?'glass-color glass-color-dropdown glass-select':'glass-color';button.setAttribute('aria-label',label);button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');button.style.setProperty('--swatch',current);
 let caption;if(dropdown){const swatch=doc.createElement('i');swatch.className='glass-color-dot';swatch.setAttribute('aria-hidden','true');caption=doc.createElement('span');caption.className='glass-select-value';button.append(swatch,caption);}
 const display=()=>{if(caption)caption.textContent=TEXT_COLORS[current]||current.toUpperCase();button.title=current.toUpperCase();};display();
 const locked=()=>button.matches(':disabled')||button.getAttribute('aria-disabled')==='true'||button.getAttribute('aria-busy')==='true';
 function close(restore=false){
  if(!panel)return;
  release?.();release=null;
  try{panel.hidePopover?.();}catch{}
  panel.remove();panel=null;sync=null;button.removeAttribute('aria-controls');button.setAttribute('aria-expanded','false');
  if(restore&&button.isConnected&&!locked())button.focus({preventScroll:true});
 }
 function open(){
  if(locked())return;
  panel=doc.createElement('div');panel.id='color-'+crypto.randomUUID();panel.className='glass-color-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',label);panel.setAttribute('popover','manual');
  const session=panel,dialog=button.closest('dialog[open]');
  const set=(next,fromInput=false)=>{
   if(panel!==session||!session.isConnected||!button.isConnected||dialog&&!dialog.open||locked())return;
   current=next;button.style.setProperty('--swatch',next);display();onChange(next);
   if(panel===session)sync?.(fromInput);
  };
  const ranges={};let channels=hsl(current);
  for(const [key,label,max]of [['h','色相',360],['s','饱和度',100],['l','明度',100]]){
   const row=doc.createElement('label'),text=doc.createElement('span'),input=doc.createElement('input');row.className='glass-color-channel';text.textContent=label;input.type='range';input.min='0';input.max=String(max);input.step='1';input.className=key==='h'?'glass-color-hue':'';input.setAttribute('aria-label',label);ranges[key]=input;
   input.oninput=()=>{channels[key]=Number(input.value)/(key==='h'?1:100);set(toHex(channels.h,channels.s,channels.l));};row.append(text,input);panel.append(row);
  }
  const presets=doc.createElement('div');presets.className='glass-color-presets';
  presets.append(...(dropdown?Object.keys(TEXT_COLORS):PRESETS).map(color=>{const b=doc.createElement('button');b.type='button';b.style.setProperty('--swatch',color);b.setAttribute('aria-label',TEXT_COLORS[color]||(color==='#000000'?'黑色':color));b.onclick=()=>{channels=hsl(color);set(color);};return b;}));
  const hex=doc.createElement('input');hex.type='text';hex.spellcheck=false;hex.setAttribute('aria-label','十六进制颜色');
  const error=doc.createElement('span');error.className='glass-color-error';error.id=panel.id+'-error';error.setAttribute('role','status');error.hidden=true;
  const validate=confirm=>{
   const valid=validHex(hex.value),incomplete=hex.value===''||/^#[\da-f]{0,5}$/i.test(hex.value);
   const invalid=!valid&&(confirm||!incomplete);
   if(invalid){
    hex.setAttribute('aria-invalid','true');hex.setAttribute('aria-describedby',error.id);
    if(error.hidden){error.hidden=false;error.textContent='请输入 6 位颜色值，如 #A9C0EC';}
   }else{
    hex.removeAttribute('aria-invalid');hex.removeAttribute('aria-describedby');
    if(!error.hidden){error.hidden=true;error.textContent='';}
   }
   return valid;
  };
  hex.oninput=()=>{if(validate(false)){channels=hsl(hex.value);set(hex.value.toLowerCase(),true);}};
  sync=fromInput=>{for(const [key,input]of Object.entries(ranges))input.value=String(Math.round(channels[key]*(key==='h'?1:100)));if(!fromInput){hex.value=current;validate(false);}for(const b of presets.children)b.setAttribute('aria-pressed',String(b.style.getPropertyValue('--swatch')===current));};sync();
  // A body sibling remains inert while the owning dialog is modal, even in the top layer.
  panel.append(presets,hex,error);
  (dialog||doc.body).append(panel);
  try{panel.showPopover?.();}catch{panel.removeAttribute('popover');}
  button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','true');
  const win=doc.defaultView,abort=new AbortController(),{signal}=abort;
  const place=()=>positionMenu(panel,button,{align:'end',edge:8});
  const anchorVisible=()=>!locked()&&(!dialog||dialog.open)&&button.isConnected&&button.checkVisibility({visibilityProperty:true})&&doc.body.dataset.visible!=='false'&&!doc.hidden;
  let frame=0;
  const schedule=()=>{if(!frame&&panel===session)frame=win.requestAnimationFrame(()=>{frame=0;if(panel!==session)return;if(anchorVisible())place();else close();});};
  const outside=event=>{if(!panel.contains(event.target)&&!button.contains(event.target))close();};
  const observer=new win.MutationObserver(()=>{if(panel===session&&!anchorVisible())close();});
  observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-visible','data-view']});
  if(dialog)observer.observe(dialog,{attributes:true,attributeFilter:['open','hidden']});
  observer.observe(button,{attributes:true,attributeFilter:['disabled','aria-disabled','aria-busy','hidden']});
  for(let field=button.closest('fieldset');field;field=field.parentElement?.closest('fieldset')){
   observer.observe(field,{attributes:true,attributeFilter:['disabled','hidden']});
  }
  const intersection=new win.IntersectionObserver(([entry])=>{if(panel===session&&!entry.isIntersecting)close();});
  intersection.observe(button);
  const size=new win.ResizeObserver(schedule);size.observe(panel);
  doc.addEventListener('pointerdown',outside,{capture:true,signal});doc.addEventListener('focusin',outside,{signal});
  doc.addEventListener('scroll',event=>{if(!panel.contains(event.target))schedule();},{capture:true,passive:true,signal});
  win.addEventListener('resize',schedule,{signal});win.addEventListener('blur',()=>close(),{signal});
  doc.addEventListener('workspace-menu-clearance',schedule,{signal});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)close();},{signal});
  doc.addEventListener('workspace-view-before-change',()=>close(),{signal});
  release=()=>{abort.abort();observer.disconnect();intersection.disconnect();size.disconnect();win.cancelAnimationFrame(frame);};
  panel.onkeydown=event=>{
   if(panel!==session||locked()||event.isComposing)return;
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
   else if(event.key==='Tab'&&(event.shiftKey?event.target===ranges.h:event.target===hex)){
    // Native Tab should resume from the field that opened the floating panel.
    close(true);
   }else if(event.key==='Enter'&&event.target===hex){
    event.preventDefault();event.stopPropagation();if(validate(true))close(true);else hex.select();
   }
  };
  place();hex.focus({preventScroll:true});hex.select();
 }
 button.onclick=()=>panel?close():open();
 return button;
}
