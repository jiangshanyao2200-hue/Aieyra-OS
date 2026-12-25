import test from 'node:test';
import assert from 'node:assert/strict';
import {
 createRoleRing,paintRoleRing,roleIdentity,normalizeContactEffects,applyContactEffects
} from './role-identity.mjs';
import {pageNumbers,bindPageNumbers} from './pagination.mjs';
import {createSessionReturn} from './session-return.mjs';
import {cropBounds} from './image-crop.mjs';
import {animateUI,cancelMotion,setupMotion} from '../../核心/OS/Client/Desktop/ui/motion.mjs';
import {positionMenu,menuKey} from '../../核心/OS/Client/Desktop/ui/interaction.mjs';
import {tipPlacement} from '../../核心/OS/Client/Desktop/ui/tooltip.mjs';

test('paintRoleRing avoids redundant style/attribute writes, pauses halo-code when hidden/reduced and falls back on broken avatar',()=>{
 let attrWrites=0,styleWrites=0;
 class HaloEl{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;
   this.className='';this.dataset={};this.attributes=new Map();this._text='';
   this.classList={
    contains:c=>this.className.split(/\s+/).includes(c),
    add:c=>{if(!this.classList.contains(c))this.className=(this.className+' '+c).trim();},
   };
   const props=new Map();
   this.style={
    getPropertyValue:k=>props.get(k)||'',
    setProperty:(k,v)=>{styleWrites++;props.set(k,String(v));},
   };
  }
  get textContent(){return this._text;}
  set textContent(v){this._text=String(v??'');}
  setAttribute(k,v){attrWrites++;this.attributes.set(k,String(v));}
  getAttribute(k){return this.attributes.get(k)??null;}
  append(...ns){for(const n of ns){n.parentNode=this;this.children.push(n);}}
  remove(){if(!this.parentNode)return;const i=this.parentNode.children.indexOf(this);if(i>=0)this.parentNode.children.splice(i,1);this.parentNode=null;}
  replaceWith(n){if(!this.parentNode)return;const p=this.parentNode,i=p.children.indexOf(this);n.parentNode=p;p.children[i]=n;this.parentNode=null;}
  insertAdjacentHTML(_pos,html){
   if(html.includes('class="halo"')){
    const svg=new HaloEl('svg',this.ownerDocument);svg.className='halo';
    if(html.includes('halo-code')){const code=new HaloEl('text',this.ownerDocument);code.className='halo-code';code.textContent='>_01';svg.append(code);}
    this.children.unshift(svg);svg.parentNode=this;
   }else if(html.includes('halo-code')){
    const code=new HaloEl('text',this.ownerDocument);code.className='halo-code';code.textContent='>_01';this.append(code);
   }
  }
  querySelector(sel){
   if(sel===':scope > .halo')return this.children.find(c=>c.className==='halo')||null;
   if(sel===':scope > .role-face')return this.children.find(c=>c.className==='role-face')||null;
   if(sel==='.halo-code'){
    const halo=this.children.find(c=>c.className==='halo');
    return halo?.children.find(c=>c.className==='halo-code')||null;
   }
   return null;
  }
 }
 const doc={
  hidden:false,
  body:{dataset:{visible:'true'},classList:{contains:()=>false}},
  defaultView:{matchMedia:()=>({matches:false})},
  createElement(t){return new HaloEl(t,doc);},
 };

 const id=roleIdentity({eyraName:'Eyra',eyraAvatar:'https://invalid.local/avatar.png',eyraRingColor:'#ffffff'},'matrix');
 const ring=createRoleRing(id,{doc,state:'tool',toolEffect:'terminal'});
 const firstAttrWrites=attrWrites,firstStyleWrites=styleWrites;

 // Repeated identical snapshot produces zero style or aria-label writes.
 paintRoleRing(ring,id,'tool',doc,{toolEffect:'terminal',now:1000});
 assert.equal(styleWrites,firstStyleWrites);
 assert.equal(attrWrites,firstAttrWrites);

 // Hidden surface passes reduced=true so .halo-code stays fixed instead of cycling frames in background.
 doc.body.dataset.visible='false';
 const codeNode=ring.querySelector('.halo-code');
 codeNode.textContent='>_01';
 paintRoleRing(ring,id,'tool',doc,{toolEffect:'terminal',now:1500});
 assert.equal(codeNode.textContent,'>_01');

 // Broken avatar image gracefully falls back to initial glyph instead of leaving a blank circle.
 const imgFace=ring.querySelector(':scope > .role-face');
 assert.equal(imgFace.tagName,'IMG');
 imgFace.onerror();
 const fallbackFace=ring.querySelector(':scope > .role-face');
 assert.equal(fallbackFace.tagName,'SPAN');
 assert.equal(fallbackFace.textContent,'E');

 // normalizeContactEffects and applyContactEffects filter unknown values and dirty-check dataset.
 assert.deepEqual(normalizeContactEffects({inner_animation:'orbit',work_animation:'invalid-val'}),{inner_animation:'orbit'});
 const host={dataset:{}};
 applyContactEffects(host,{inner_animation:'wave'});
 assert.equal(host.dataset.innerAnimation,'wave');
 applyContactEffects(host,{});
 assert.equal('innerAnimation' in host.dataset,false);
});

test('pageNumbers sanitizes malformed bounds and bindPageNumbers preserves focus inside dialogs',()=>{
 assert.deepEqual(pageNumbers(1,0),[]);
 assert.deepEqual(pageNumbers(NaN,NaN),[]);
 assert.deepEqual(pageNumbers(NaN,4),[1,2,3,4]);
 assert.deepEqual(pageNumbers(99,12),[3,4,5,6,7,8,9,10,11,12]);

 const dialog={contains(n){return n===root||root.children.includes(n);}};
 const doc={
  activeElement:null,body:{},documentElement:{},
  createElement(){
   return {
    type:'',className:'',textContent:'',attributes:new Map(),parentNode:null,
    get nextElementSibling(){const p=this.parentNode;if(!p)return null;const i=p.children.indexOf(this);return p.children[i+1]||null;},
    setAttribute(k,v){this.attributes.set(k,String(v));},
    getAttribute(k){return this.attributes.get(k)??null;},
    hasAttribute(k){return this.attributes.has(k);},
    removeAttribute(k){this.attributes.delete(k);},
    remove(){const p=this.parentNode;if(!p)return;p.children.splice(p.children.indexOf(this),1);this.parentNode=null;if(doc.activeElement===this)doc.activeElement=dialog;},
    focus(){doc.activeElement=this;},
   };
  }
 };
 const root={ownerDocument:doc,children:[],get firstElementChild(){return this.children[0]||null;},
  insertBefore(n,ref){n.remove();n.parentNode=this;const i=ref?this.children.indexOf(ref):-1;if(i<0)this.children.push(n);else this.children.splice(i,0,n);}};
 const pager=bindPageNumbers(root,()=>{});
 pager.paint({page:1,count:15});
 root.children[0].focus();
 assert.equal(doc.activeElement.textContent,'1');

 // Jump window to 6..15 inside a modal dialog where activeElement falls back to dialog (not body).
 pager.paint({page:11,count:15});
 assert.equal(doc.activeElement.textContent,'6','sliding out the focused page inside a dialog still recovers nearest page focus');
});

test('createSessionReturn seeds initial active input, restores selection and guards non-selectable or disabled inputs',()=>{
 const listeners=[];
 const input={
  isConnected:true,disabled:false,selectionStart:2,selectionEnd:6,selectionDirection:'forward',
  getClientRects:()=>[1],closest:()=>null,
  focus(){doc.activeElement=this;},
  setSelectionRange(a,b,dir){this.restored=[a,b,dir];},
 };
 const panel={inert:false,dataset:{},contains:n=>n===input,
  addEventListener(t,fn){listeners.push({t,fn});},removeEventListener(t,fn){const i=listeners.findIndex(l=>l.t===t&&l.fn===fn);if(i>=0)listeners.splice(i,1);}};
 const doc={activeElement:input,defaultView:{addEventListener(){},removeEventListener(){}}};

 const session=createSessionReturn(doc,panel);
 session.hold('workspace','workspace','工作区',panel,false);
 assert.equal(panel.inert,true);
 assert.equal(panel.dataset.sessionOverlay,'true');

 const page=session.release();
 assert.equal(panel.inert,false);
 assert.equal(panel.dataset.sessionOverlay,undefined);
 session.focus(page);
 assert.deepEqual(input.restored,[2,6,'forward']);

 // Disabled or non-selectable inputs never throw on focus restoration.
 input.setSelectionRange=()=>{throw new Error('InvalidStateError');};
 assert.doesNotThrow(()=>session.focus(page));
 session.dispose();
 assert.equal(listeners.length,0);
});

test('animateUI samples mid-flight presentation on rapid WAAPI interruption and cancels when surface hides',()=>{
 const bodyListeners=[],docListeners=[];
 let liveStyle={opacity:'0.62',translate:'0px 3.2px'};
 const doc={
  hidden:false,
  body:{dataset:{visible:'true'},classList:{contains:()=>false}},
  addEventListener(t,fn){docListeners.push({t,fn});},
  removeEventListener(t,fn){const i=docListeners.findIndex(l=>l.t===t&&l.fn===fn);if(i>=0)docListeners.splice(i,1);},
  defaultView:{
   matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),
   getComputedStyle:()=>({getPropertyValue:()=>'200ms',...liveStyle}),
   MutationObserver:class{constructor(fn){bodyListeners.push(fn);}observe(){}disconnect(){}},
   addEventListener(){},
  },
 };
 setupMotion(doc);
 const calls=[];
 const node={
  isConnected:true,ownerDocument:doc,
  animate(keyframes,opts){
   let resolveFinish,rejectFinish;
   const finished=new Promise((res,rej)=>{resolveFinish=res;rejectFinish=rej;});
   const anim={playState:'running',keyframes,opts,finished,cancel(){this.playState='idle';rejectFinish(new Error('AbortError'));}};
   calls.push(anim);return anim;
  },
 };
 const first=animateUI(node,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],{key:'card'});
 assert.equal(first.playState,'running');

 // Rapid reversal mid-flight starts from live opacity 0.62 / translate '0px 3.2px' instead of snapping to 1!
 const second=animateUI(node,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 8px'}],{key:'card'});
 assert.equal(first.playState,'idle');
 assert.equal(second.keyframes[0].opacity,'0.62');
 assert.equal(second.keyframes[0].translate,'0px 3.2px');

 // Hiding the surface cancels active owned animations immediately for zero background cost.
 doc.body.dataset.visible='false';
 for(const fn of bodyListeners)fn();
 assert.equal(second.playState,'idle');
 cancelMotion(node);
});

test('positionMenu, tipPlacement and cropBounds prevent overflow in narrow viewports and high zoom',()=>{
 const doc={defaultView:{innerWidth:220,innerHeight:260}};
 const anchor={getBoundingClientRect:()=>({left:140,right:210,top:42,bottom:74,width:70,height:32})};
 const menu={
  ownerDocument:doc,style:{},
  getBoundingClientRect:()=>({width:196,height:240}),
 };
 positionMenu(menu,anchor,{gap:8,edge:12});
 const left=parseFloat(menu.style.left),top=parseFloat(menu.style.top),maxW=parseFloat(menu.style.maxWidth),maxH=parseFloat(menu.style.maxHeight);
 assert.equal(maxW,196,'menu maxWidth clamped to innerWidth - 2*edge');
 assert(left>=12&&left+maxW<=220,'menu stays within horizontal bounds in narrow viewport');
 assert.equal(top,82,'menu places below top-anchored button where more room exists instead of covering button');
 assert.equal(maxH,166,'menu maxHeight fits remaining bottom room with internal scroll');
 assert.equal(menu.style.overflowY,'auto');

 // tipPlacement chooses the larger below space when a tall hover card cannot fully fit above a top button.
 const placed=tipPlacement({left:180,top:36,bottom:64,width:40},{width:260,height:210},{width:300,height:250},8,8);
 assert(placed.left>=8&&placed.left<=32);
 assert(placed.top>=8&&placed.top+210<=242);

 // menuKey handles Escape even when filtered option list is empty.
 let escaped=false;
 const handled=menuKey({key:'Escape',defaultPrevented:false,preventDefault(){},stopPropagation(){}},{items:()=>[],onEscape:()=>{escaped=true;}});
 assert.equal(handled,true);assert.equal(escaped,true);

 // cropBounds never exposes empty frame edges at any zoom or pan offset.
 const b=cropBounds(400,200,1.5,999,-999,200,200);
 assert.equal(b.scale,1.5);
 assert(Math.abs(b.x)<=200&&Math.abs(b.y)<=50);
});
