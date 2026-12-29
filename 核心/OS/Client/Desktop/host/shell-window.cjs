// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: path; BAR; listening; listen; ShellWindow
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/shell-window.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {EventEmitter}=require('node:events');
const path=require('node:path');
// 装外部内容（登录页、预览、中心程序）的窗口。内容在 WebContentsView 里，碰不到外壳；
// 标题栏由 OS 自己画，不出现系统标题栏和默认菜单。对外的用法和 BrowserWindow 一样。
const {publicAppearance}=require('../../../Theme/runtime/projection.cjs');
const BAR=40,SLOW_LOAD_MS=10000,shells=new Set();
let listening=false;
function listen(ipcMain){
 if(listening)return;listening=true;
 ipcMain.handle('shell-window:action',(event,p={})=>{
  const shell=[...shells].find(s=>!s.host.isDestroyed()&&s.host.webContents===event.sender);if(!shell)return {ok:false};
  if(p.action==='describe')return {ok:true,title:shell.title,bar:BAR,resizable:shell.resizable,loadState:shell.loadState};
  if(p.action==='theme')return publicAppearance(shell.theme?.read())||{ok:true};
  if(p.action==='minimize')shell.host.minimize();
  else if(p.action==='maximize'&&shell.resizable)shell.host.isMaximized()?shell.host.unmaximize():shell.host.maximize();
  else if(p.action==='close')shell.host.close();
  else if(p.action==='reload'&&shell.lastURL)void shell.loadURL(shell.lastURL).catch(()=>{});
  return {ok:true};
 });
}
class ShellWindow extends EventEmitter {
 constructor({electron,title='',width=1100,height=760,minWidth=360,minHeight=320,parent,modal=false,resizable=true,offscreen=false,theme=null,icon,backgroundColor='#0b0d12',webPreferences={}}){
  super();listen(electron.ipcMain);this.title=title;this.resizable=resizable;this.theme=theme;this.lastURL='';this.loadState={status:'idle',url:'',detail:''};
  const {BrowserWindow,WebContentsView}=electron;
  this.host=new BrowserWindow({title,width,height,minWidth,minHeight,parent,modal,resizable,maximizable:resizable,minimizable:!modal,show:false,frame:false,backgroundColor:'#08090b',autoHideMenuBar:true,...(icon?{icon}:{}),webPreferences:{preload:path.join(__dirname,'shell-window-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,offscreen}});
  const blockHostNav=event=>event?.preventDefault?.();
  this.host.webContents.setWindowOpenHandler?.(()=>({action:'deny'}));
  this.host.webContents.on('will-navigate',blockHostNav);
  this.host.webContents.on('will-redirect',blockHostNav);
  this.host.webContents.on('will-frame-navigate',blockHostNav);
  this.host.webContents.on('will-attach-webview',blockHostNav);
  this.view=new WebContentsView({webPreferences:{...webPreferences,offscreen}});this.view.setBackgroundColor(backgroundColor);
  this.webContents=this.view.webContents;this.host.contentView.addChildView(this.view);shells.add(this);
  let slowTimer=null,hostLoaded=false,failedLoad=false;
  const pushLoadState=(status,detail='')=>{
   this.loadState={status,url:this.lastURL,detail};
   if(!this.host.isDestroyed()){
    const showView=status==='ready'||status==='idle';
    if(this.view.getVisible?.()!==showView)this.view.setVisible(showView);
    if(hostLoaded&&!this.host.webContents.isDestroyed())this.host.webContents.send('shell-window:status',this.loadState);
   }
  };
  this._pushLoadState=pushLoadState;
  this._resetFailed=()=>{failedLoad=false;};
  this._clearSlow=()=>{if(slowTimer){clearTimeout(slowTimer);slowTimer=null;}};
  this._armSlow=url=>{
   this._clearSlow();failedLoad=false;
   let host='';try{host=new URL(url).hostname;}catch{}
   pushLoadState('loading',host?'正在打开 '+host+'，请稍候…':'正在加载页面，请稍候…');
   slowTimer=setTimeout(()=>{
    slowTimer=null;
    if(!this.host.isDestroyed()&&this.loadState.status==='loading'){
     pushLoadState('slow',(host?host+' ':'')+'响应超时，服务器可能暂时不可达');
    }
   },SLOW_LOAD_MS);
   slowTimer.unref?.();
  };
  const layout=()=>{if(this.host.isDestroyed())return;const [w,h]=this.host.getContentSize();const bar=Math.ceil(BAR*this.host.webContents.getZoomFactor());this.view.setBounds({x:0,y:bar,width:w,height:Math.max(1,h-bar)});};
  this.layout=layout;layout();this.host.on('resize',layout);
  for(const name of ['close','move','resize','show','hide','minimize','restore','maximize','unmaximize','focus','blur'])this.host.on(name,(...args)=>this.emit(name,...args));
  const paintTheme=()=>{hostLoaded=true;if(!this.host.isDestroyed()){this.host.webContents.send('shell-window:theme',publicAppearance(theme?.read()));this.host.webContents.send('shell-window:status',this.loadState);}};
  const stopTheme=theme?.watch(paintTheme);this.host.webContents.on('did-finish-load',paintTheme);
  this.host.once('closed',()=>{this._clearSlow();stopTheme?.();shells.delete(this);if(!this.webContents.isDestroyed())this.webContents.close();this.emit('closed');});
  this.webContents.on('did-start-navigation',(_e,url,inPlace,isMain)=>{
   if(!isMain||inPlace)return;
   this._clearSlow();failedLoad=false;this.lastURL=url;
   if(/^https?:\/\//i.test(url))this._armSlow(url);
  });
  this.webContents.on('did-fail-load',(_e,code,desc,url,isMain)=>{
   if(!isMain)return;
   if(code===-3){
    this._clearSlow();
    if(this.loadState.status==='loading')pushLoadState('ready','');
    return;
   }
   this._clearSlow();failedLoad=true;
   let host='';try{host=new URL(url||this.lastURL).hostname;}catch{}
   pushLoadState('error',(host?host+' ':'')+'暂时无法连接（'+(desc||('ERR '+code))+'）');
  });
  this.webContents.on('did-finish-load',()=>{
   this._clearSlow();
   if(!failedLoad){pushLoadState('ready','');this.emit('ready-to-show');}
  });
  this.webContents.on('page-title-updated',(event,next)=>this.emit('page-title-updated',event,next));
  void this.host.loadFile(path.join(__dirname,'../ui/window-shell.html')).catch(()=>{});
 }
 get id(){return this.host.id;}
 loadURL(url){
  this._clearSlow();this._resetFailed();
  this.lastURL=url;
  if(/^https?:\/\//i.test(String(url||'')))this._armSlow(url);
  return this.webContents.loadURL(url);
 }
 isDestroyed(){return this.host.isDestroyed();}
 isVisible(){return this.host.isVisible();}
 isMinimized(){return this.host.isMinimized();}
 isMaximized(){return this.host.isMaximized();}
 getBounds(){return this.host.getBounds();}
 setBounds(bounds){this.host.setBounds(bounds);}
 getContentSize(){return this.host.getContentSize();}
 setMinimumSize(w,h){this.host.setMinimumSize(w,h);}
 show(){this.host.show();}
 hide(){this.host.hide();}
 focus(){this.host.focus();this.webContents.focus();}
 minimize(){this.host.minimize();}
 restore(){this.host.restore();}
 close(){if(!this.host.isDestroyed())this.host.close();}
 destroy(){if(!this.host.isDestroyed())this.host.destroy();}
}
module.exports={ShellWindow,SHELL_BAR:BAR};
