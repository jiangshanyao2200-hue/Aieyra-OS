'use strict';
const path=require('node:path');
const wiredDialogSessions=new WeakSet();

function wellFormed(value){
 const s=String(value??'');
 if(typeof s.toWellFormed==='function')return s.toWellFormed();
 return s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD');
}

function askPageDialog(BrowserWindow,parent,{kind,message,value,offscreen}){
 const owner=parent?.host||parent;
 if(!owner||owner.isDestroyed())return Promise.resolve(null);
 const publishing=kind==='public-feedback';
 let hash;
 try{
  hash=encodeURIComponent(JSON.stringify({
   kind:wellFormed(kind),
   message:wellFormed(message),
   value:wellFormed(value),
  }));
 }catch{
  return Promise.resolve(null);
 }
 return new Promise(resolve=>{
  const box=new BrowserWindow({parent:owner,modal:!offscreen,width:publishing?500:440,height:publishing?330:kind==='prompt'?210:170,
   frame:false,resizable:false,minimizable:false,maximizable:false,title:publishing?'提交到众创讨论':'输入',backgroundColor:'#12151c',autoHideMenuBar:true,show:false,
   webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,partition:'aieyra-preview-prompt',spellcheck:false,offscreen}});
  let done=false;
  const cancel=()=>finish(null);
  function finish(result){
   if(done)return;done=true;owner.removeListener('closed',cancel);
   resolve(owner.isDestroyed()?null:result);if(!box.isDestroyed())box.close();
  }
  try{
   owner.once('closed',cancel);
   box.on('page-title-updated',(event,title)=>{
    event.preventDefault();
    if(title==='aieyra:cancel')cancel();
    else if(publishing){if(title==='aieyra:publish')finish(true);}
    else if(title.startsWith('aieyra:ok:')){try{finish(decodeURIComponent(title.slice(10)));}catch{cancel();}}
   });
   box.on('closed',cancel);box.webContents.on('render-process-gone',cancel);
   box.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   const blockNav=event=>event.preventDefault();
   box.webContents.on('will-navigate',blockNav);
   box.webContents.on('will-redirect',blockNav);
   box.webContents.on('will-frame-navigate',blockNav);
   box.webContents.on('will-attach-webview',blockNav);
   const ses=box.webContents.session;
   if(ses&&!wiredDialogSessions.has(ses)){
    wiredDialogSessions.add(ses);
    ses.setPermissionRequestHandler?.((_w,_p,reply)=>reply(false));
    ses.setPermissionCheckHandler?.(()=>false);
    ses.on?.('will-download',event=>event.preventDefault());
   }
   if(!offscreen)box.once('ready-to-show',()=>box.show());
   void box.loadFile(path.join(__dirname,'../ui/page-dialog.html'),{hash}).catch(cancel);
  }catch{
   cancel();
  }
 });
}
module.exports={askPageDialog,wellFormed};
