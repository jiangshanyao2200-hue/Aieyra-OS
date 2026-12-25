import test from 'node:test';
import assert from 'node:assert/strict';
import {menuKey,positionContextMenu,positionMenu,setMenuAction,setMenuClearance} from '../ui/interaction.mjs';

function viewport(width,height){
 const doc=new EventTarget();
 doc.defaultView={innerWidth:width,innerHeight:height};
 return doc;
}

test('context menus stay inside the visible area at fractional zoom, including a detached Agent',()=>{
 for(const factor of [1,1.25,1.5,2]){
  const w=449/factor,h=396/factor,doc=viewport(w,h);
  const menu={ownerDocument:doc,style:{},offsetWidth:236,offsetHeight:800};
  setMenuClearance(doc,{left:w-135,right:w,bottom:70});
  positionContextMenu(menu,w-2,h-1);
  const css=menu.style;
  assert.equal(css.overflowY,'auto');
  assert.equal(css.overscrollBehavior,'contain');
  assert.equal(parseFloat(css.top),8);
  assert.equal(parseFloat(css.left)+Math.min(menu.offsetWidth,parseFloat(css.maxWidth)),w-8);
  assert.equal(parseFloat(css.maxHeight),h-86);
  setMenuClearance(doc,null);
  positionContextMenu(menu,-10,-10);
  assert.equal(css.left,'8px');
  assert.equal(css.top,'8px');
  assert.equal(parseFloat(css.maxHeight),h-16);
 }
});

test('context menu can open above its trigger without reserving space for a distant Agent',()=>{
 const doc=viewport(520,360),menu={ownerDocument:doc,style:{},offsetWidth:180,offsetHeight:110};
 setMenuClearance(doc,{left:300,right:520,bottom:120});
 positionContextMenu(menu,32,330,{above:true});
 assert.equal(menu.style.left,'32px');
 assert.equal(menu.style.top,'214px');
 assert.equal(menu.style.maxHeight,'344px');
});

test('secondary list stays above the Agent even when its anchor moves underneath it',()=>{
 const doc=viewport(430,330);
 setMenuClearance(doc,{left:210,right:430,bottom:94});
 const menu={ownerDocument:doc,style:{},getBoundingClientRect:()=>({width:240,height:156})};
 const anchor={getBoundingClientRect:()=>({left:318,right:420,top:292,bottom:320})};
 positionMenu(menu,anchor);
 assert.equal(menu.style.left,'174px');
 assert.equal(parseFloat(menu.style.top)+156,330-94-16);
});

test('only public action IDs select an icon and a user label always remains text',()=>{
 const make=(tag,namespaceURI)=>({tag,namespaceURI,classList:new Set(),attributes:{},
  setAttribute(key,value){this.attributes[key]=value;},
  toggleAttribute(key,active){if(active)this.attributes[key]='';else delete this.attributes[key];},
  append(node){this.children=[node];},replaceChildren(...nodes){this.children=nodes;}});
 const b=make('button');
 b.ownerDocument={createElement:make,createElementNS:(ns,name)=>make(name,ns)};
 const label='日程 <b>重要</b>';
 setMenuAction(b,'delete',label);
 assert.equal(b.children[0].attributes['aria-hidden'],'true');
 assert.equal(b.children[0].attributes.viewBox,'0 0 16 16');
 assert.equal(b.children[1].textContent,label);
 assert.ok(Object.hasOwn(b.attributes,'data-destructive'));
 setMenuAction(b,'toString',label);
 assert.equal(b.children.length,1);
 assert.equal(b.children[0].textContent,label);
 assert.ok(!Object.hasOwn(b.attributes,'data-destructive'));
});

test('menu navigation respects native disabled, aria-disabled, hidden and composing states',()=>{
 const doc=viewport(320,240);
 let scrolled=0,closed=0;
 const rows=Array.from({length:5},(_,i)=>({
  ownerDocument:doc,disabled:i===2,getAttribute:()=>i===1?'true':null,closest:()=>i===3,
  focus(){doc.activeElement=this;},scrollIntoView(){scrolled++;}
 }));
 const key=(key,isComposing=false)=>menuKey({key,isComposing,preventDefault(){},stopPropagation(){}},
  {items:()=>rows,onEscape:()=>closed++});
 rows[0].focus();
 assert.equal(key('ArrowDown',true),false);
 assert.equal(key('Escape',true),false);
 assert.equal(closed,0);
 assert.equal(key('ArrowDown'),true);
 assert.equal(doc.activeElement,rows[4]);
 key('Home');assert.equal(doc.activeElement,rows[0]);
 key('End');assert.equal(doc.activeElement,rows[4]);
 key('ArrowDown');assert.equal(doc.activeElement,rows[0]);
 assert.equal(scrolled,4);
 key('Escape');assert.equal(closed,1);
});
