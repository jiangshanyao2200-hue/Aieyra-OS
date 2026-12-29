// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: path; DockableView
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/dockable-view.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {EventEmitter}=require('node:events');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {moduleWindowSpec,restoreModuleBounds}=require('./module-window.cjs');
const alive=win=>!!win&&!win.isDestroyed?.();

// A page has one WebContentsView. Docking changes its native container, never
// the renderer, editor state or IPC identity. The detached window has no parent.
class DockableView extends EventEmitter {
 constructor({electron,owner,options,shellPreload}) {
  super();this.electron=electron;this.owner=owner;this.options=options;this.shellPreload=shellPreload;
  this.view=new electron.WebContentsView({webPreferences:options.webPreferences});
  this.webContents=this.view.webContents;this.view.setBackgroundColor('#00000000');
  this.inset=0;this.host=null;this.placement='attached';this.visible=false;this.preparing=false;this.destroyed=false;this.barHeight=moduleWindowSpec().barHeight;
  const [width,height]=owner.getContentSize();this.rect={x:0,y:56,width,height:Math.max(1,height-56)};
  owner.contentView.addChildView(this.view);this.view.setVisible(false);this.layout();
  // Attached pages receive their measured rectangle through setSurface.
 }
 layout(){
  if(this.isDestroyed())return;
  if(this.host&&(!alive(this.host)||this.host.webContents?.isDestroyed?.()))return;
  const [width,height]=this.host?this.host.getContentSize():[this.rect.width,this.rect.height];
  const bar=this.host?Math.round(this.barHeight*(this.host.webContents.getZoomFactor?.()||1)):0;
  const attached={...this.rect,x:this.rect.x+this.inset};
  const preparing=this.preparing&&!this.host&&!this.visible;
  // Chromium does not allocate a viewport for a fully clipped view. Keep the
  // editor in the resize edge while it prepares its first full-size frame.
  if(preparing){
   if(!alive(this.owner))return;
   const [w,h]=this.owner.getContentSize();attached.x=w-1;attached.y=h-1;
  }
  this.view.setBounds(this.host?{x:0,y:bar,width:Math.max(1,width),height:Math.max(1,height-bar)}:attached);
  this.view.setVisible(this.visible||preparing);
 }
 prepareSurface(value){this.preparing=value;this.layout();}
 setInset(x){
  if(x===this.inset)return;
  this.inset=x;
  if(this.placement==='attached'&&this.visible)this.layout();
 }
 setSurface(bounds){if(Object.keys(bounds).every(key=>this.rect[key]===bounds[key]))return;this.rect={...bounds};if(this.placement==='attached'){this.layout();this.emit('resize');}}
 setPlacement(next,bounds,minimumSize){
  if(next===this.placement||this.isDestroyed())return;
  if(next==='detached'&&!alive(this.owner))return;
  if(next!=='detached'&&!this.host)return;
  this.emit('host-changing');
  if(this.isDestroyed())return;
  if(next==='detached'){
   if(!alive(this.owner))return;
   const {session,partition,...shellPreferences}=this.options.webPreferences;
   const host=new this.electron.BrowserWindow({...this.options,...minimumSize,webPreferences:{...shellPreferences,preload:this.shellPreload||this.options.webPreferences.preload,additionalArguments:['--aieyra-extension-kind=shell']},parent:undefined,backgroundColor:'#08090b'});
   this.owner.contentView.removeChildView(this.view);host.contentView.addChildView(this.view);
   this.host=host;this.placement='detached';if(bounds)restoreModuleBounds(host,bounds);
   // Docking can destroy this shell while loadURL/native events are in flight.
   // Only its current live owner may publish readiness or mutate the shared view.
   const current=()=>!this.isDestroyed()&&this.host===host&&alive(host)&&!host.webContents.isDestroyed();
   this.hostURL=pathToFileURL(path.join(__dirname,'../ui/settings-window.html')).href;
   host.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   const blockNav=event=>event.preventDefault();
   host.webContents.on('will-navigate',blockNav);
   host.webContents.on('will-redirect',blockNav);
   host.webContents.on('will-frame-navigate',blockNav);
   host.webContents.on('render-process-gone',()=>{if(this.host===host&&alive(host))host.destroy();});
   host.webContents.once('did-finish-load',()=>{if(!current())return;
    host.webContents.setZoomMode?.('isolated');
    host.webContents.setZoomFactor?.(this.webContents.getZoomFactor?.()||1);
    this.layout();host.webContents.send('extension:state',{barHeight:this.barHeight});this.emit('host-ready');});
   host.webContents.setZoomFactor?.(this.webContents.getZoomFactor?.()||1);
   void host.loadURL(this.hostURL).catch(error=>{if(current())this.emit('host-error',error);});
   host.on('close',event=>{if(current())this.emit('close',event);});
   host.on('resize',()=>{if(current()){this.layout();this.emit('resize');}});
   for(const event of ['move','show','hide','minimize','restore'])host.on(event,()=>{if(current())this.emit(event);});
   // 只有用户亲手拖完大小才触发。
   host.on('resized',()=>{if(current())this.emit('user-resized');});
   host.on('closed',()=>{if(this.host===host)this.destroy();});
  }else{
   const host=this.host;
   if(alive(host))host.contentView.removeChildView(this.view);
   if(!alive(this.owner)){
    this.host=null;this.placement='attached';
    if(alive(host))host.destroy();
    this.destroy();
    return;
   }
   this.owner.contentView.addChildView(this.view);this.host=null;this.placement='attached';
   if(alive(host))host.destroy();
  }
  this.layout();this.emit('resize');
 }
 loadURL(url){return this.webContents.loadURL(url);}
 getBounds(){
  if(alive(this.host))return this.host.getBounds();
  if(!alive(this.owner))return {...this.rect};
  const p=this.owner.getContentBounds();return {...this.rect,x:p.x+this.rect.x+this.inset,y:p.y+this.rect.y};
 }
 setBounds(bounds){if(alive(this.host))this.host.setBounds(bounds);}
 getContentSize(){return alive(this.host)?this.host.getContentSize():[this.rect.width,this.rect.height];}
 isDestroyed(){return this.destroyed||this.webContents.isDestroyed();}
 isVisible(){return this.visible;}
 isMinimized(){const target=this.host||this.owner;return alive(target)?!!target.isMinimized?.():false;}
 isMaximized(){return alive(this.host)?!!this.host.isMaximized?.():false;}
 isFocused(){return !this.isDestroyed()&&!!this.webContents.isFocused?.();}
 // Let Chromium lay out the room at its final size while the new shell is hidden.
 stageDetached(){if(!this.isDestroyed()&&alive(this.host)){this.visible=true;this.layout();}}
 show(){if(this.isDestroyed())return;this.visible=true;this.layout();if(alive(this.host)){if(this.host.isMinimized?.())this.host.restore();this.host.show();}this.emit('show');}
 showInactive(){if(this.isDestroyed()||(this.visible&&!this.host))return;this.visible=true;this.layout();if(alive(this.host))this.host.showInactive();this.emit('show');}
 hide(){if(this.isDestroyed()||(!this.visible&&!this.host))return;this.visible=false;this.layout();if(alive(this.host))this.host.hide();this.emit('hide');}
 // 缩到左上角：窗口藏起来，页面还挂着，预览能截到。
 park(){if(alive(this.host))this.host.hide();}
 focus(){if(this.isDestroyed())return;const target=this.host||this.owner;if(alive(target))target.focus?.();this.webContents.focus?.();}
 minimize(){const target=this.host||this.owner;if(alive(target))target.minimize?.();}
 maximize(){if(alive(this.host))this.host.maximize?.();}
 unmaximize(){if(alive(this.host))this.host.unmaximize?.();}
 setIgnoreMouseEvents(...args){if(alive(this.host))this.host.setIgnoreMouseEvents?.(...args);}
 destroy(){
  if(this.destroyed)return;this.destroyed=true;this.emit('destroying');
  const container=this.host||this.owner;if(alive(container))container.contentView.removeChildView(this.view);
  if(!this.webContents.isDestroyed())this.webContents.close();
  const host=this.host;this.host=null;if(alive(host))host.destroy();this.emit('closed');
 }
}
module.exports={DockableView};
