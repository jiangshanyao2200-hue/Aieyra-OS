import test from 'node:test';
import assert from 'node:assert/strict';
import {captionClearance,followComposer} from '../ui/feedback.mjs';

test('captions avoid a visible bottom composer, never an unrelated upper panel',()=>{
 assert.equal(captionClearance(700,{top:581,bottom:673,width:400,height:92}),133);
 assert.equal(captionClearance(700,{top:25,bottom:71,width:500,height:46}),0);
 assert.equal(captionClearance(700,{top:700,bottom:780,width:400,height:80}),0);
 assert.equal(captionClearance(700,null),0);
 assert.equal(captionClearance(400,{top:20,bottom:400,width:320,height:380}),280);
});

test('caption placement releases listeners and never polls hidden text',()=>{
 let reads=0,value='',overflow=false,observer;
 const win=Object.assign(new EventTarget(),{innerHeight:700,ResizeObserver:class{
  constructor(f){this.update=f;observer=this;}observe(n){this.node=n;}disconnect(){this.node=null;}
 }});
 const bar={getBoundingClientRect(){reads++;return {top:600,bottom:680,width:320,height:80};}};
 const doc=Object.assign(new EventTarget(),{defaultView:win,getElementById:id=>id==='composer'?bar:null});
 const target={hidden:true,ownerDocument:doc,clientHeight:20,scrollHeight:80,
  style:{setProperty(k,v){value=v;}},toggleAttribute(k,v){overflow=v;}};
 const pos=followComposer(target);
 assert.equal(observer.node,bar);
 observer.update();assert.equal(reads,0);
 target.hidden=false;pos.refresh();assert.equal(value,'114px');assert.ok(overflow);
 target.scrollHeight=20;win.dispatchEvent(new Event('resize'));assert.equal(overflow,false);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(reads,2);
 doc.hidden=false;pos.dispose();assert.equal(observer.node,null);
 win.dispatchEvent(new Event('resize'));assert.equal(reads,2);
});
