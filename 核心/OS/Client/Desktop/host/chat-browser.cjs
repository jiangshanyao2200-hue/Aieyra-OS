'use strict';
const {randomUUID}=require('node:crypto');
const dns=require('node:dns');
const net=require('node:net');
const {startBrowserBridge}=require('./browser-bridge.cjs');

function isPrivateIPv4(parts){
 const [a,b,c]=parts;
 return a===0||a===10||a===127||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===0&&(c===0||c===2))||(a===192&&b===168)||(a===198&&(b===18||b===19))||(a===198&&b===51&&c===100)||(a===203&&b===0&&c===113)||a>=224;
}
function isBlockedHost(rawHost){
 const trimmed=String(rawHost||'').trim().toLowerCase();
 if(!trimmed||trimmed.endsWith('..')||trimmed.includes('..'))return true;
 let host=trimmed.replace(/\.$/,'');
 if(host.startsWith('[')&&host.endsWith(']'))host=host.slice(1,-1);
 if(!host||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal'))return true;
 if(host.includes('%'))return true;
 // Block non-canonical numeric/hex/octal IPv4 literals (e.g. 2130706433, 0x7f000001, 0177.0.0.1, 127.1).
 const labels=host.split('.');
 const last=labels[labels.length-1];
 if(/^(?:0x[0-9a-f]+|\d+)$/i.test(last)&&net.isIP(host)!==4)return true;
 const family=net.isIP(host);
 if(family===4){
  const parts=host.split('.').map(Number);
  return parts.length!==4||parts.some(n=>!Number.isInteger(n)||n<0||n>255)||isPrivateIPv4(parts);
 }
 if(family===6){
  // Expand compressed IPv6 and allow only public global unicast 2000::/3 (excluding 2001:db8::/32, Teredo 2001::/32, 6to4 2002::/16).
  let s=host;
  const lastColon=s.lastIndexOf(':');
  if(lastColon>=0&&s.slice(lastColon+1).includes('.')){
   const v4=s.slice(lastColon+1).split('.').map(Number);
   if(v4.length!==4||v4.some(n=>!Number.isInteger(n)||n<0||n>255))return true;
   s=s.slice(0,lastColon+1)+((v4[0]<<8)|v4[1]).toString(16)+':'+((v4[2]<<8)|v4[3]).toString(16);
  }
  const halves=s.split('::');
  if(halves.length>2)return true;
  const left=halves[0]?halves[0].split(':'):[],right=halves.length===2&&halves[1]?halves[1].split(':'):[];
  const missing=8-left.length-right.length;
  if(halves.length===1?missing!==0:missing<1)return true;
  const groups=[...left,...Array(Math.max(0,missing)).fill('0'),...right].map(g=>parseInt(g,16));
  if(groups.length!==8||groups.some(g=>!Number.isInteger(g)||g<0||g>0xffff))return true;
  const g0=groups[0],g1=groups[1];
  if((g0&0xe000)!==0x2000)return true;
  if(g0===0x2001&&(g1===0x0000||g1===0x0db8||g1===0x0002||(g1>=0x0010&&g1<=0x002f)))return true;
  if(g0===0x2002)return true;
  return false;
 }
 return false;
}

async function startChatBrowser({BrowserWindow,session,lookup=dns.promises.lookup}){
 const tabs=new Map(),archive=new Map(),wiredSessions=new WeakSet();
 const maxTabs=12,freeSlots=Array.from({length:maxTabs},(_,i)=>i);
 const web=value=>{
  const url=new URL(value);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||isBlockedHost(url.hostname))throw Error('仅支持公开 HTTP(S) 网页');
  return url.href;
 };
 async function verifyPublicUrl(value){
  const href=web(value);
  const host=new URL(href).hostname.replace(/^\[|\]$/g,'');
  if(net.isIP(host))return href;
  let records;
  try{records=await lookup(host,{all:true});}catch{throw Error('仅支持公开 HTTP(S) 网页');}
  if(!Array.isArray(records)||!records.length)throw Error('仅支持公开 HTTP(S) 网页');
  for(const rec of records){
   if(!rec?.address||isBlockedHost(rec.address))throw Error('仅支持公开 HTTP(S) 网页');
  }
  return href;
 }
 function dispose(tab){
  if(tab.disposed)return;
  tab.disposed=true;
  clearTimeout(tab.timer);tabs.delete(tab.id);
  try{tab.ses?.webRequest?.onBeforeRequest?.(null);}catch{}
  if(!tab.win.isDestroyed())tab.win.destroy();
  const releaseSlot=()=>{if(typeof tab.slot==='number'&&!freeSlots.includes(tab.slot))freeSlots.push(tab.slot);};
  const clears=[];
  try{if(typeof tab.ses?.clearStorageData==='function')clears.push(Promise.resolve().then(()=>tab.ses.clearStorageData()));}catch{}
  try{if(typeof tab.ses?.clearCache==='function')clears.push(Promise.resolve().then(()=>tab.ses.clearCache()));}catch{}
  if(clears.length)void Promise.allSettled(clears).finally(releaseSlot);
  else releaseSlot();
 }
 function touch(tab){clearTimeout(tab.timer);tab.timer=setTimeout(()=>dispose(tab),45000);tab.timer.unref();}
 async function capture(tab){
  const bytes=await tab.win.webContents.capturePage(undefined,{stayHidden:true});
  if(bytes.isEmpty())return null;
  const frame={ok:true,available:true,program:'browser',identity:tab.id,tab_id:tab.id,profile:tab.win.webContents.getTitle()||'网页',url:'data:image/jpeg;base64,'+bytes.resize({width:720}).toJPEG(65).toString('base64')};
  archive.set(tab.id,{owner:tab.owner,frame});while(archive.size>16)archive.delete(archive.keys().next().value);return frame;
 }
 function create(owner){
  if(tabs.size>=maxTabs||!freeSlots.length)throw Error('浏览标签已满，请先关闭闲置标签');
  const id=randomUUID(),slot=freeSlots.shift(),ses=session.fromPartition('chat-browser-slot-'+slot);
  ses.setPermissionRequestHandler((_w,_p,reply)=>reply(false));ses.setPermissionCheckHandler(()=>false);
  if(!wiredSessions.has(ses)){
   wiredSessions.add(ses);
   ses.on('will-download',event=>event.preventDefault());
  }
  ses.webRequest.onBeforeRequest((info,reply)=>{
   const raw=String(info?.url||'');
   if(raw==='about:blank'){reply({cancel:false});return;}
   if(/^data:|^blob:/i.test(raw)){
    const nav=info?.resourceType==='mainFrame'||info?.resourceType==='subFrame';
    reply({cancel:nav});
    return;
   }
   verifyPublicUrl(raw).then(()=>reply({cancel:false}),()=>reply({cancel:true}));
  });
  const win=new BrowserWindow({show:false,width:1024,height:640,webPreferences:{session:ses,sandbox:true,nodeIntegration:false,contextIsolation:true,offscreen:true}});
  const contents=win.webContents;contents.setFrameRate(8);contents.setWindowOpenHandler(()=>({action:'deny'}));
  const guardNav=(event,url)=>{const target=typeof url==='string'?url:event?.url;try{web(target);}catch{event.preventDefault();}};
  contents.on('will-navigate',guardNav);
  contents.on('will-redirect',guardNav);
  contents.on('will-frame-navigate',guardNav);
  contents.on('will-attach-webview',event=>event.preventDefault());
  const tab={id,slot,ses,owner,win,revision:'',timer:null,busy:false,disposed:false};tabs.set(id,tab);touch(tab);return tab;
 }
 async function execute(owner,a,signal){
  if(a.action==='tabs')return {ok:true,tabs:[...tabs.values()].filter(t=>t.owner===owner).map(t=>({tab_id:t.id,title:t.win.getTitle()}))};
  const url=['open','navigate'].includes(a.action)?await verifyPublicUrl(a.url):null;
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
   else if(a.action==='reload'){const reloadUrl=await verifyPublicUrl(wc.getURL());await wc.loadURL(reloadUrl);}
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
