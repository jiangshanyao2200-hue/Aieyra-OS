'use strict';
const {randomUUID}=require('node:crypto');
const {startBrowserBridge}=require('./browser-bridge.cjs');

async function startChatBrowser({BrowserWindow,session}){
 const tabs=new Map(),archive=new Map();
 const web=value=>{const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('仅支持 HTTP(S) 网页');return url.href;};
 function dispose(tab){
  clearTimeout(tab.timer);tabs.delete(tab.id);
  if(!tab.win.isDestroyed())tab.win.destroy();
 }
 function touch(tab){clearTimeout(tab.timer);tab.timer=setTimeout(()=>dispose(tab),45000);tab.timer.unref();}
 async function capture(tab){
  const bytes=await tab.win.webContents.capturePage(undefined,{stayHidden:true});
  if(bytes.isEmpty())return null;
  const frame={ok:true,available:true,program:'browser',identity:tab.id,tab_id:tab.id,profile:tab.win.webContents.getTitle()||'网页',url:'data:image/jpeg;base64,'+bytes.resize({width:720}).toJPEG(65).toString('base64')};
  archive.set(tab.id,{owner:tab.owner,frame});while(archive.size>16)archive.delete(archive.keys().next().value);return frame;
 }
 function create(owner){
  if(tabs.size>=12)throw Error('浏览标签已满，请先关闭闲置标签');
  const id=randomUUID(),ses=session.fromPartition('chat-browser-'+id);
  ses.setPermissionRequestHandler((_w,_p,reply)=>reply(false));ses.setPermissionCheckHandler(()=>false);
  ses.on('will-download',event=>event.preventDefault());
  ses.webRequest.onBeforeRequest((info,reply)=>reply({cancel:!/^https?:|^data:|^blob:|^about:blank$/.test(info.url)}));
  const win=new BrowserWindow({show:false,width:1024,height:640,webPreferences:{session:ses,sandbox:true,nodeIntegration:false,contextIsolation:true,offscreen:true}});
  const contents=win.webContents;contents.setFrameRate(8);contents.setWindowOpenHandler(()=>({action:'deny'}));
  contents.on('will-navigate',(event,url)=>{try{web(url);}catch{event.preventDefault();}});
  const tab={id,owner,win,revision:'',timer:null,busy:false};tabs.set(id,tab);touch(tab);return tab;
 }
 async function execute(owner,a,signal){
  if(a.action==='tabs')return {ok:true,tabs:[...tabs.values()].filter(t=>t.owner===owner).map(t=>({tab_id:t.id,title:t.win.getTitle()}))};
  const url=['open','navigate'].includes(a.action)?web(a.url):null;
  const tab=a.action==='open'?create(owner):tabs.get(a.tab_id);
  if(!tab||tab.owner!==owner)throw Error('网页已释放，请重新打开');
  if(tab.busy)throw Error('页面操作尚未完成');
  tab.busy=true;clearTimeout(tab.timer);
  const wc=tab.win.webContents;
  const abort=()=>{if(tabs.has(tab.id))dispose(tab);};
  signal?.addEventListener('abort',abort,{once:true});
  const run=(fn,args)=>wc.executeJavaScriptInIsolatedWorld(887,[{code:'('+fn.toString()+')('+JSON.stringify(args)+')'}]);
  try{
   if(signal?.aborted)throw Error('操作已取消');
   if(url)await wc.loadURL(url);
   else if(a.action==='close'){dispose(tab);return {ok:true,tab_id:tab.id};}
   else if(a.action==='reload')await wc.loadURL(wc.getURL());
   else if(['click','fill','select','scroll'].includes(a.action)){
    if(a.revision!==tab.revision)throw Error('页面已变化，请重新读取');
    await run(p=>{
     const target=globalThis.chatElements?.[Number(p.element_id)];
     if(p.action==='scroll'){(target||window).scrollBy(Number(p.delta_x)||0,Number(p.delta_y)||0);return;}
     if(!target?.isConnected||target.disabled)throw Error('控件不可用');
     if(p.action==='click'){if(target.type==='file')throw Error('此处不能选择文件');target.click();return;}
     if(!['INPUT','TEXTAREA','SELECT'].includes(target.tagName)||target.type==='file'||target.readOnly)throw Error('无法填写当前控件');
     target.value=String(p.value??p.text??'');target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}));
    },a);
   }else if(!['snapshot','read','screenshot','activate'].includes(a.action))throw Error('此聊天浏览器不支持该操作');
   const snapshot=await run(()=>{
    globalThis.chatElements=[...document.querySelectorAll('a[href],button,input,textarea,select,[role=button]')].filter(el=>el.getClientRects().length).slice(0,150);
    return {url:location.href,title:document.title,text:(document.body?.innerText||'').slice(0,12000),elements:globalThis.chatElements.map((el,i)=>({id:String(i),tag:el.localName,name:(el.getAttribute('aria-label')||el.innerText||el.placeholder||'').slice(0,100)}))};
   },{});
   tab.revision=randomUUID();await capture(tab);
   return {...snapshot,ok:true,tab_id:tab.id,revision:tab.revision};
  }finally{signal?.removeEventListener('abort',abort);tab.busy=false;if(tabs.has(tab.id))touch(tab);}
 }
 const bridge=await startBrowserBridge({execute,close(){for(const tab of tabs.values())dispose(tab);archive.clear();}});
 return {...bridge,execute,async frame(owner,id){
  const tab=tabs.get(id);
  if(tab?.owner===owner){
   try{const frame=await capture(tab);if(frame)return frame;}
   catch(error){if(tabs.has(id)&&!tab.win.isDestroyed())throw error;}
  }
  const saved=archive.get(id);
  return saved?.owner===owner?{...saved.frame,profile:'最后一次画面 · '+saved.frame.profile}:{ok:true,available:false};
 }};
}
module.exports={startChatBrowser};
