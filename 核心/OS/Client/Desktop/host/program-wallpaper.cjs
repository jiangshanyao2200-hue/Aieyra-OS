// AI-CHAIN: settings.profile -> os.home | A program can override either wallpaper channel. No image or profile crosses this bridge. | appearance | appearance.corners
'use strict';
const ranges=Object.freeze({blur:32,veil:1});
const programs=['home','browser','hub','code','workspace','operations','settings','link','contacts','conversation','document','servers','executor','coding','together','market','development'];
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const checkProgram=id=>{
 if(!programs.includes(id))throw Error('不支持此程序的背景调节');
};
function checkField(key,value){
 if(!Object.hasOwn(ranges,key)||value!==null&&(!Number.isFinite(value)||value<0||value>ranges[key]))throw Error('模糊或遮罩数值越界');
}
function mergeWalls(current,patch){
 if(!record(patch))throw Error('程序背景需要按程序提供');
 const result={...current};
 for(const [id,fields] of Object.entries(patch)){
  checkProgram(id);
  if(fields===null){delete result[id];continue;}
  if(!record(fields))throw Error('程序背景格式无效');
  const entry={...result[id]};
  for(const [key,value] of Object.entries(fields)){
   checkField(key,value);
   if(value===null)delete entry[key];else entry[key]=value;
  }
  if(Object.keys(entry).length)result[id]=entry;else delete result[id];
 }
 return result;
}
const pinKeys=['backgroundBlur','backgroundOpacity','chatBlur','chatOpacity',...require('../ui/chat-layout-schema.mjs').default.filter(f=>!f.legacy).map(f=>'chatLayout.'+f.key)];
function checkPins(values){
 if(!Array.isArray(values)||values.length>24||values.some(f=>!pinKeys.includes(f))||new Set(values).size!==values.length)throw Error('请使用不同的可展示设置项，最多 24 项');
 return [...values];
}
function projection(p,program){
 return {ok:true,program,values:{...p.programBackgrounds?.[program]},defaults:{blur:p.backgroundBlur,veil:p.backgroundOpacity}};
}
function programWallpaper(store,request,notify){
 if(!record(request))throw Error('背景请求格式无效');
 const {program,key,value,action}=request;
 checkProgram(program);
 if(action==='read')return projection(store.read(),program);
 if(!['preview','set','cancel'].includes(action))throw Error('背景操作无效');
 if(action==='cancel'){notify({program,action});return {ok:true};}
 checkField(key,value);
 if(action==='preview'){notify({program,key,value,action});return {ok:true};}
 // Read at commit, not pointerdown. Competing windows may have changed a
 // different program, slider, or the global profile during the gesture.
 const p=store.read();
 if(p.warning)throw Error(p.warning);
 const next=mergeWalls(p.programBackgrounds,{[program]:{[key]:value}});
 if((p.programBackgrounds?.[program]?.[key]??null)===value){
  notify({program,action:'cancel'});return projection(p,program);
 }
 const saved=store.save({...p,programBackgrounds:next},p.version,{initialize:false});
 const result=projection(saved,program);
 notify({...result,action:'set'});
 return result;
}
// Native avatar views own their entire hit rectangle, including transparent
// pixels. Return the free corner in the requesting renderer's CSS coordinates.
function corner(owner,sender){
 const result={ok:true,right:14,bottom:14};
 const shell=owner?.host||owner;
 if(!shell||shell.isDestroyed?.()||!sender||sender.isDestroyed?.())return result;
 const views=shell.contentView?.children||[],pageIndex=views.findIndex(v=>v.webContents===sender),page=pageIndex>=0?views[pageIndex]:null;
 if(pageIndex<0)return result;
 const [width,height]=shell.getContentSize();
 const area=page?.getBounds()||{x:0,y:0,width,height},z=sender.getZoomFactor?.()||1;
 for(const view of views.slice(pageIndex+1)){
  const wc=view.webContents;
  if(!view.getVisible?.()||!wc||wc.isDestroyed()||!wc.getURL().endsWith('/folded-overlay.html'))continue;
  const r=view.getBounds(),left=(area.x+area.width-r.x)/z,top=(area.y+area.height-r.y)/z;
  if(left<=0||top<=0||left-r.width/z>=200||top-r.height/z>=66)continue;
  if(top+210<area.height/z)result.bottom=Math.max(14,Math.ceil(top)+8);
  else if(left+186<area.width/z)result.right=Math.max(14,Math.ceil(left)+8);
 }
 return result;
}
module.exports={corner,programs,ranges,pinKeys,checkPins,mergeWalls,programWallpaper};
