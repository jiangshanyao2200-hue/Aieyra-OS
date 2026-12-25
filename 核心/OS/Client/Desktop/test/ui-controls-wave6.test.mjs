import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindTidyRange} from '../ui/tidy-range.mjs';
import {colorField} from '../ui/glass-color.mjs';

function makeDom(){
 const observers=[];
 class FakeEl extends EventTarget{
  constructor(tag,doc){
   super();
   this.tagName=tag.toUpperCase();
   this.ownerDocument=doc;
   this.children=[];
   this.parentElement=null;
   this.attributes=new Map();
   this.dataset={};
   this.disabled=false;
   this.hidden=false;
   this.value='';
   this.min='';
   this.max='';
   this.step='';
   this.textContent='';
   this.title='';
   this.className='';
   this.popoverShown=0;
   this.popoverHidden=0;
   this._styles=new Map();
   this.style={
    setProperty:(k,v)=>this._styles.set(k,String(v)),
    getPropertyValue:k=>this._styles.get(k)||'',
    removeProperty:k=>this._styles.delete(k),
   };
   this.classList={
    _set:new Set(),
    add:c=>this.classList._set.add(c),
    remove:c=>this.classList._set.delete(c),
    contains:c=>this.classList._set.has(c),
   };
  }
  get isConnected(){for(let c=this;c;c=c.parentElement)if(c===this.ownerDocument.body)return true;return false;}
  append(...ns){for(const n of ns){n.parentElement=this;this.children.push(n);}}
  replaceChildren(...ns){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...ns);}
  remove(){if(!this.parentElement)return;this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}
  contains(n){for(let c=n;c;c=c.parentElement)if(c===this)return true;return false;}
  setAttribute(k,v){this.attributes.set(k,String(v));}
  getAttribute(k){return this.attributes.has(k)?this.attributes.get(k):null;}
  removeAttribute(k){this.attributes.delete(k);}
  querySelector(sel){return this.children.find(c=>c.tagName===sel.toUpperCase())||null;}
  closest(sel){
   if(sel==='dialog[open]')return this.closest('dialog')?.open?this.closest('dialog'):null;
   for(let c=this;c;c=c.parentElement)if(c.tagName===sel.toUpperCase())return c;
   return null;
  }
  matches(sel){
   if(sel===':disabled'){
    if(this.disabled)return true;
    for(let c=this.parentElement;c;c=c.parentElement)if(c.tagName==='FIELDSET'&&c.disabled)return true;
   }
   return false;
  }
  checkVisibility(){return !this.hidden;}
  getBoundingClientRect(){return {left:100,right:140,top:40,bottom:72,width:40,height:32};}
  focus(){this.ownerDocument.activeElement=this;}
  blur(){this.onblur?.();}
  select(){}
  showPopover(){this.popoverShown++;}
  hidePopover(){this.popoverHidden++;}
 }
 class FakeMutationObserver{
  constructor(cb){this.cb=cb;this.targets=[];observers.push(this);}
  observe(t){this.targets.push(t);}
  disconnect(){this.disconnected=true;}
 }
 class FakeSimpleObserver{observe(){}disconnect(){}}
 const win=Object.assign(new EventTarget(),{
  innerWidth:800,innerHeight:600,
  MutationObserver:FakeMutationObserver,
  IntersectionObserver:FakeSimpleObserver,
  ResizeObserver:FakeSimpleObserver,
  requestAnimationFrame:fn=>{fn();return 1;},
  cancelAnimationFrame(){},
 });
 const doc=Object.assign(new EventTarget(),{
  hidden:false,activeElement:null,defaultView:win,
  createElement(tag){return new FakeEl(tag,doc);},
 });
 doc.body=new FakeEl('body',doc);
 return {doc,win,observers};
}

test('bindTidyRange preserves explicit HTML step, syncs fieldset disabled, and does not spam change on keystrokes',()=>{
 const {doc,observers}=makeDom();
 const fieldset=doc.createElement('fieldset');
 const wrap=doc.createElement('div');
 const range=doc.createElement('input');
 range.type='range';range.min='0';range.max='10';range.step='0.1';range.value='2';
 const output=doc.createElement('output');
 wrap.append(range,output);
 fieldset.append(wrap);
 doc.body.append(fieldset);

 let inputEvents=0,changeEvents=0;
 range.addEventListener('input',()=>inputEvents++);
 range.addEventListener('change',()=>changeEvents++);

 const ctl=bindTidyRange(range,{integer:false});
 // 1) Explicit HTML step="0.1" must be preserved instead of clobbered to "0.01".
 assert.equal(range.step,'0.1','bindTidyRange must preserve explicit HTML input.step');
 assert.equal(ctl.number.step,'0.1');

 // 2) Ancestor <fieldset disabled> must disable the companion number input.
 fieldset.disabled=true;
 ctl.paint();
 assert.equal(ctl.number.disabled,true,'number input must mirror fieldset :disabled state');
 assert.ok(observers.some(o=>o.targets.includes(fieldset)),'MutationObserver must observe ancestor fieldset');
 fieldset.disabled=false;
 ctl.paint();
 assert.equal(ctl.number.disabled,false);

 // 3) Typing in number input fires input (live preview) without spamming change per keystroke; blur/Enter commits change once.
 ctl.number.onfocus();
 ctl.number.value='3';ctl.number.oninput();
 ctl.number.value='3.5';ctl.number.oninput();
 assert.equal(inputEvents,2,'typing should fire live input previews');
 assert.equal(changeEvents,0,'typing must not spam change on every keystroke');
 ctl.number.onblur();
 assert.equal(changeEvents,1,'blur after typing must commit change once');
 ctl.close();
});

test('range keeps authored any and decimal steps on both controls',()=>{
 const {doc}=makeDom();
 for(const step of ['any','.01','0.10']){
  const range=Object.assign(doc.createElement('input'),{min:'0',max:'10',step,value:'1'});
  const ctl=bindTidyRange(range);
  assert.equal(range.step,step);
  assert.equal(ctl.number.step,step);
  range.dispatchEvent(Object.assign(new Event('keydown'),{key:'ArrowUp'}));
  assert.equal(range.value,step==='0.10'?'1.1':'1.01');
  ctl.close();
 }
});

test('disabling a fieldset abandons the pending commit and re-enabling does not save on a clean blur',()=>{
 const {doc,observers}=makeDom();
 const field=doc.createElement('fieldset');
 const range=Object.assign(doc.createElement('input'),{min:'0',max:'10',step:'0.1',value:'1'});
 field.append(range,doc.createElement('output'));doc.body.append(field);
 const ctl=bindTidyRange(range),{number}=ctl,events=[];
 for(const kind of ['input','change'])range.addEventListener(kind,()=>events.push(kind));
 const observer=observers.find(o=>o.targets.includes(field));
 number.onfocus();number.value='2';number.oninput();
 field.disabled=true;observer.cb();number.onblur();
 field.disabled=false;observer.cb();number.onfocus();number.onblur();
 assert.deepEqual(events,['input']);
 number.onfocus();number.value='3';number.oninput();
 number.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});
 assert.deepEqual(events,['input','input','change']);
 number.onfocus();number.value='4';number.oninput();
 number.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(range.value,'3');
 assert.deepEqual(events,['input','input','change','input','input']);
 ctl.close();
 assert.equal(observer.disconnected,true);
});

test('colorField normalizes invalid initial --swatch and lifts panel into top-layer manual popover',()=>{
 const {doc}=makeDom();
 const changes=[];
 const btn=colorField(doc,{value:'not-a-color',label:'强调色',onChange:v=>changes.push(v)});
 doc.body.append(btn);
 // 1) Invalid initial value must normalize --swatch to #000000, never raw invalid text.
 assert.equal(btn.style.getPropertyValue('--swatch'),'#000000');

 // 2) Opening picker must configure popover="manual" and call showPopover() so modal <dialog> never covers it.
 btn.onclick();
 const panel=doc.body.children.find(n=>n.className==='glass-color-panel');
 assert.ok(panel,'expected glass-color-panel in document.body');
 assert.equal(panel.getAttribute('popover'),'manual');
 assert.equal(panel.popoverShown,1,'panel must call showPopover() to enter top layer');
 btn.onclick();
 assert.equal(panel.popoverHidden,1,'closing panel must call hidePopover()');
});

test('color picker stays in the active modal and ignores non-string initial colors',()=>{
 const {doc,observers}=makeDom(),dialog=doc.createElement('dialog');
 doc.body.append(dialog);dialog.open=true;
 const btn=colorField(doc,{value:['#aa33ee'],label:'color',onChange:()=>assert.fail('initial display must not save')});
 dialog.append(btn);btn.onclick();
 const panel=dialog.children.find(el=>el.className==='glass-color-panel');
 assert.ok(panel,'a body sibling is inert while showModal() is active');
 assert.equal(btn.style.getPropertyValue('--swatch'),'#000000');
 assert.equal(panel.popoverShown,1);
 assert.ok(panel.contains(doc.activeElement));
 panel.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(panel.popoverHidden,1);
 assert.equal(doc.activeElement,btn);
 assert.equal(dialog.open,true);
 btn.onclick();dialog.open=false;
 // The closing animation can leave the anchor visible after the modal loses its open state.
 const observer=observers.find(o=>!o.disconnected&&o.targets.includes(dialog));
 observer.cb();
 assert.equal(btn.getAttribute('aria-expanded'),'false');
 assert.equal(dialog.children.length,1);
});
