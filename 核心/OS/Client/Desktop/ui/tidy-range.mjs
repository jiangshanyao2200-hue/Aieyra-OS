// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: tidyValue; magneticValue; bindTidyRange
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/tidy-range.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Number entry and keyboard adjustments retain the requested hundredth.
// Only pointer dragging near a preferred value receives magnetic assistance.
export function tidyValue(value,{min=0,max=100}={}){
 const n=Number(value);return Number(Math.min(max,Math.max(min,Number.isFinite(n)?n:min)).toFixed(2));
}
export function magneticValue(value,{min=0,max=100,value:recommended}={}){
 const v=tidyValue(value,{min,max}),nearest=Math.round(v/5)*5;
 const stops=[min,max,nearest,recommended].filter(n=>Number.isFinite(n)&&n>=min&&n<=max);
 const threshold=Math.min(.4,(max-min)*.004);
 const target=stops.sort((a,b)=>Math.abs(a-v)-Math.abs(b-v))[0];
 return target!==undefined&&Math.abs(target-v)<=threshold?target:v;
}
// AI-NODE: lib.range | 滑条吸附 | export function bindTidyRange | appearance.sliders, foundation.range
export function bindTidyRange(input,options={}){
 if(typeof options!=='object')options={};
 const spec=()=>({min:Number(input.min),max:Number(input.max),value:options.value});
 let stops=options.values?.filter(Number.isFinite).sort((a,b)=>a-b);
 const rawStep=Number(input.step);
 const step=options.integer?1:Number(options.step)||(Number.isFinite(rawStep)&&rawStep>0?rawStep:.01);
 // The keyboard needs a numeric increment even when HTML allows any value.
 if(rawStep!==step&&(options.integer||options.step||!/^any$/i.test(input.step)))input.step=String(step);
 const constrain=value=>{const v=tidyValue(value,spec());return stops?.length?stops.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a):options.integer?Math.round(v):v;};
 let pointer=false,editing=false,original=null;
 const output=options.output||input.parentElement?.querySelector('output'),doc=input.ownerDocument,win=doc.defaultView;
 const number=doc.createElement('input');number.type='number';number.className='range-number';number.min=input.min;number.max=input.max;number.step=input.step;
 const name=options.label||input.parentElement?.querySelector('span')?.textContent||input.getAttribute('aria-label')||'数值';
 input.setAttribute('aria-label',name);number.setAttribute('aria-label',name+'精确值');
 const unit=doc.createElement('span');unit.className='range-unit';unit.textContent=options.unit||'';
 if(output){output.classList.add('range-value');output.replaceChildren(number,unit);}
 const locked=()=>!!(input.disabled||input.getAttribute('aria-disabled')==='true'||input.matches?.(':disabled'));
 const paint=()=>{const isLocked=locked();if(isLocked){editing=false;pointer=false;original=null;}number.disabled=isLocked;number.min=input.min;number.max=input.max;if(!editing)number.value=input.value;const {min,max}=spec(),percent=(Number(input.value)-min)/(max-min||1)*100;input.style.setProperty('--fill',percent+'%');};
 const snap=()=>{input.value=String(constrain(pointer&&options.magnetic!==false?magneticValue(input.value,spec()):input.value));paint();};
 const emitInput=()=>{input.dispatchEvent(new Event('input',{bubbles:true}));};
 const emitChange=()=>input.dispatchEvent(new Event('change',{bubbles:true}));
 number.oninput=()=>{if(locked()){paint();return;}if(number.value===''||!Number.isFinite(Number(number.value)))return;pointer=false;original??=input.value;editing=true;try{input.value=String(constrain(number.value));emitInput();}finally{editing=false;}};
 number.onfocus=()=>{pointer=false;original=null;};
 const Observer=doc.defaultView?.MutationObserver;
 const observer=Observer&&new Observer(paint);
 observer?.observe(input,{attributes:true,attributeFilter:['disabled','aria-disabled','min','max']});
 for(let field=input.closest?.('fieldset');field;field=field.parentElement?.closest?.('fieldset')){
  observer?.observe(field,{attributes:true,attributeFilter:['disabled']});
 }
 const finishNumber=(cancel=false)=>{
  if(locked()){paint();return;}
  pointer=false;
  const restore=cancel||number.value===''||!Number.isFinite(number.valueAsNumber??Number(number.value));
  const before=input.value,start=original??before;
  input.value=restore?start:String(constrain(number.value));
  original=null;paint();
  if(input.value!==before)emitInput();
  if(!restore&&input.value!==start)emitChange();
 };
 number.onchange=()=>finishNumber();
 number.onblur=()=>finishNumber();
 number.onkeydown=event=>{
  if(event.key!=='Enter'&&event.key!=='Escape')return;
  event.preventDefault();event.stopPropagation();finishNumber(event.key==='Escape');number.blur();
 };
 const down=()=>{pointer=!locked();},up=()=>{pointer=false;};
 const key=event=>{
  if(locked()||!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End','PageUp','PageDown'].includes(event.key))return;
  event.preventDefault();pointer=false;
  const direction=['ArrowLeft','ArrowDown','PageDown'].includes(event.key)?-1:1;
  const amount=stops?.length?step:event.key.startsWith('Page')?(options.integer?10:1):event.shiftKey?step*10:step,{min,max}=spec();
  const next=stops?.length?(direction>0?stops.find(n=>n>Number(input.value))??max:stops.findLast(n=>n<Number(input.value))??min):Number(input.value)+direction*amount;
  const before=input.value;
  input.value=String(constrain(event.key==='Home'?min:event.key==='End'?max:next));
  if(input.value!==before){emitInput();emitChange();}
 };
 input.addEventListener('pointerdown',down);input.addEventListener('pointerup',up);input.addEventListener('pointercancel',up);
 doc.addEventListener('pointerup',up,true);doc.addEventListener('pointercancel',up,true);win?.addEventListener('blur',up);
 input.addEventListener('input',snap,true);input.addEventListener('keydown',key);paint();
 return {paint,number,setStops(values){stops=values?.filter(Number.isFinite).sort((a,b)=>a-b);input.value=String(constrain(input.value));paint();},close(){observer?.disconnect();number.oninput=number.onfocus=number.onchange=number.onblur=number.onkeydown=null;input.removeEventListener('input',snap,true);input.removeEventListener('keydown',key);input.removeEventListener('pointerdown',down);input.removeEventListener('pointerup',up);input.removeEventListener('pointercancel',up);doc.removeEventListener('pointerup',up,true);doc.removeEventListener('pointercancel',up,true);win?.removeEventListener('blur',up);}};
}
