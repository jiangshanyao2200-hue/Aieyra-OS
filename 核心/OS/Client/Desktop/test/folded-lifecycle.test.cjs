'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createFoldedOverlay}=require('../host/folded-overlay.cjs');
function harness(){
 const seen=[],handlers=new Map(),views=[];
 const win=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isVisible:()=>true,isMinimized:()=>false,getContentSize:()=>[980,646],
  contentView:{children:[],addChildView(v){this.children.push(v);},removeChildView(v){this.children=this.children.filter(x=>x!==v);}},
  webContents:{getZoomFactor:()=>1,send:(...a)=>seen.push(a),isDestroyed:()=>false}
 });
 class View{
  constructor(){
   this.webContents=Object.assign(new EventEmitter(),{
    id:views.length+1,isDestroyed:()=>this.disposed,close:()=>{this.disposed=true;},setWindowOpenHandler(){},
    loadURL:()=>new Promise((resolve,reject)=>{this.cancel=reject;}),
    setZoomMode:mode=>{assert(!this.disposed);this.mode=mode;},setZoomFactor(){},
    send:(...a)=>{assert(!this.disposed);this.frames.push(a);}
   });
   this.frames=[];this.disposed=false;views.push(this);
  }
  setBackgroundColor(){}
  setVisible(value){assert(!this.disposed);this.visible=value;}
  setBounds(value){this.bounds=value;}
 }
 const ipcMain={handle:(k,fn)=>handlers.set(k,fn),removeHandler:k=>handlers.delete(k)};
 const open=()=>{
  const overlay=createFoldedOverlay({win,electron:{ipcMain,WebContentsView:View}});
  overlay.surface({visible:true,bounds:{x:0,y:300,width:190,height:190},content:{program:'hub',layered:true}});
  return {overlay,view:views.at(-1)};
 };
 return {seen,handlers,open,win};
}
test('closing during load cannot deliver late callbacks to a replacement overlay',async()=>{
 const {open,seen,handlers,win}=harness();
 const old=open(),wc=old.view.webContents;
 const complete=wc.listeners('did-finish-load')[0];
 const gone=wc.listeners('render-process-gone')[0];
 old.overlay.close();
 const next=open();
 // A callback already queued by Chromium can outlive listener removal.
 assert.doesNotThrow(()=>complete());
 gone();old.view.cancel(new Error('navigation cancelled'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(wc.listenerCount('did-finish-load'),0);
 assert.equal(wc.listenerCount('render-process-gone'),0);
 assert.deepEqual(seen,[]);
 assert.equal(next.view.frames.length,0);
 assert.equal(next.view.mode,undefined);
 next.view.webContents.emit('did-finish-load');
 assert.equal(next.view.mode,'isolated');
 assert.equal(next.view.frames.filter(a=>a[0]==='folded:frame').length,1);
 assert.ok(handlers.size);
 next.overlay.close();next.overlay.close();
 assert.equal(handlers.size,0);
 assert.equal(win.contentView.children.length,0);
});
test('late load from a destroyed renderer is ignored even before owner teardown',()=>{
 const {open,seen}=harness(),{overlay,view}=open();
 view.webContents.close();
 view.webContents.emit('did-finish-load');
 assert.equal(view.mode,undefined);
 assert.deepEqual(seen,[]);overlay.close();
});
test('live renderer failure is still reported, and its reload paints the frame',()=>{
 const {open,seen}=harness(),{overlay,view}=open();
 view.webContents.emit('render-process-gone');
 assert.deepEqual(seen.at(-1),['workspace:foldedReady',{ready:false,reason:'unavailable'}]);
 view.webContents.emit('did-finish-load');
 assert.equal(view.frames.at(-1)[0],'folded:frame');
 overlay.close();
});
