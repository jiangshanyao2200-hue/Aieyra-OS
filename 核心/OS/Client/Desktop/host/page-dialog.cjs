'use strict';
const path=require('node:path');

function askPageDialog(BrowserWindow,parent,{kind,message,value,offscreen}){
 const owner=parent?.host||parent;
 if(!owner||owner.isDestroyed())return Promise.resolve(null);
 const publishing=kind==='public-feedback';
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
  owner.once('closed',cancel);
  box.on('page-title-updated',(event,title)=>{
   event.preventDefault();
   if(title==='aieyra:cancel')cancel();
   else if(publishing){if(title==='aieyra:publish')finish(true);}
   else if(title.startsWith('aieyra:ok:'))finish(decodeURIComponent(title.slice(10)));
  });
  box.on('closed',cancel);box.webContents.on('render-process-gone',cancel);
  box.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  box.webContents.on('will-navigate',event=>event.preventDefault());
  if(!offscreen)box.once('ready-to-show',()=>box.show());
  void box.loadFile(path.join(__dirname,'../ui/page-dialog.html'),{hash:encodeURIComponent(JSON.stringify({kind,message,value}))}).catch(cancel);
 });
}
module.exports={askPageDialog};
