// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: runtime; fs; electron; dpapiPrefix; credentialStorage
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/browser-runtime.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Client assembly: the Program owns browsing; Desktop supplies platform services.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const browserRuntimePath=path.resolve(__dirname,'../../../Program/official/browser/service/browser-runtime.cjs');
const runtime=fs.existsSync(browserRuntimePath)?require(browserRuntimePath):{createBrowserRuntime(){throw Error('当前研发版未包含浏览器运行时');}};
const officialServices=require('../../../Contracts/official-services.json');
const electron=require('electron');
const dpapiPrefix=Buffer.from('AieyraDPAPI1\0');
function credentialStorage(executable){
 if(process.platform!=='win32')return electron.safeStorage;
 const worker=executable||path.join(__dirname,'../../../Aieyra OS.exe');
 const isSafeWorker=()=>{
  if(typeof worker!=='string'||!worker||!path.isAbsolute(worker)||/[\x00-\x1f\x7f]/.test(worker)||/^[\\/]{2}/.test(worker))return false;
  try{
   const st=fs.lstatSync(worker,{bigint:true});
   return !st.isSymbolicLink()&&st.isFile()&&st.nlink<=1n;
  }catch{return false;}
 };
 const available=()=>isSafeWorker();
 const workerEnv=()=>Object.fromEntries(Object.entries(process.env).filter(([k])=>!['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','AIEYRA_WORKSPACE_BRIDGE','AIEYRA_UPDATE_HEALTH'].includes(k)&&!k.startsWith('NODE_TEST_')&&!k.startsWith('AIEYRA_OS_OWNER_')));
 const transform=(flag,input)=>{
  if(!isSafeWorker())throw Error('Windows credential storage unavailable');
  const result=spawnSync(worker,[flag],{input,timeout:3500,maxBuffer:128*1024,windowsHide:true,env:workerEnv(),stdio:['pipe','pipe','ignore']});
  if(result.error||result.status!==0||!result.stdout?.length)throw Error('Windows credential storage failed');
  return result.stdout;
 };
 return {
  isEncryptionAvailable:available,
  encryptString:text=>Buffer.concat([dpapiPrefix,transform('-browser-secret-seal',Buffer.from(text,'utf8'))]),
  decryptString:bytes=>bytes.subarray(0,dpapiPrefix.length).equals(dpapiPrefix)?
   transform('-browser-secret-open',bytes.subarray(dpapiPrefix.length)).toString('utf8'):electron.safeStorage.decryptString(bytes),
 };
}
// Guard remote http(s) loadURL against infinite hangs when the default homepage
// or a remote host stalls with 0 bytes received. Loopback test/local URLs and
// already-committed navigations are never interrupted.
const REMOTE_LOAD_TIMEOUT_MS=10000;
function isRemoteHttp(target){
 try{
  const u=new URL(String(target||''));
  if(u.protocol!=='http:'&&u.protocol!=='https:')return false;
  const h=u.hostname.toLowerCase();
  return h!=='localhost'&&h!=='127.0.0.1'&&h!=='[::1]'&&h!=='::1';
 }catch{return false;}
}
function wrapBrowserElectron(rawElectron,{timeoutMs=REMOTE_LOAD_TIMEOUT_MS}={}){
 const BaseView=rawElectron.WebContentsView;
 const normalizeUrl=raw=>{try{return new URL(String(raw||'')).href;}catch{return String(raw||'');}};
 class GuardedWebContentsView extends BaseView{
  constructor(...args){
   super(...args);
   const wc=this.webContents;
   if(wc&&typeof wc.loadURL==='function'){
    const origLoadURL=wc.loadURL.bind(wc);
    let navSeq=0,cancelActiveGuard=null;
    wc.loadURL=(target,options)=>{
     const seq=++navSeq;
     if(cancelActiveGuard){const prev=cancelActiveGuard;cancelActiveGuard=null;prev();}
     if(!isRemoteHttp(target))return origLoadURL(target,options);
     const targetNorm=normalizeUrl(target);
     let ses=null;
     try{ses=wc.session||null;}catch{}
     return new Promise((resolve,reject)=>{
      let settled=false,committed=false,targetNavStarted=false;
      const detach=()=>{
       clearTimeout(timer);
       try{
        wc.removeListener('did-start-navigation',onStartNav);
        wc.removeListener('did-navigate',onCommit);
        wc.removeListener('dom-ready',onCommit);
        wc.removeListener('did-finish-load',onCommit);
        wc.removeListener('did-fail-load',onFailLoad);
        wc.removeListener('destroyed',onDestroyed);
       }catch{}
       try{ses?.removeListener?.('will-download',onDownload);}catch{}
      };
      const done=(fn,val)=>{
       if(settled)return;
       settled=true;
       if(cancelActiveGuard===cancelGuard)cancelActiveGuard=null;
       detach();
       fn(val);
      };
      const onCommit=()=>{committed=true;clearTimeout(timer);};
      const onStartNav=(_e,url,_isInPlace,isMainFrame)=>{
       if(isMainFrame!==false&&(!url||url===target||normalizeUrl(url)===targetNorm))targetNavStarted=true;
      };
      const onFailLoad=(_e,errorCode,_errorDescription,validatedURL,isMainFrame)=>{
       if(isMainFrame===false)return;
       // A superseded prior navigation emits ERR_ABORTED (-3) right as origLoadURL(target) starts.
       if(errorCode===-3&&validatedURL&&validatedURL!==target&&normalizeUrl(validatedURL)!==targetNorm&&!targetNavStarted)return;
       onCommit();
      };
      const onDestroyed=()=>{done(reject,Object.assign(Error('ERR_ABORTED (-3) loading \''+target+'\''),{code:'ERR_ABORTED',errno:-3}));};
      const onDownload=(_e,item)=>{
       const chain=typeof item?.getURLChain==='function'?item.getURLChain():null;
       const itemUrl=item?.getURL?.();
       if(itemUrl===target||normalizeUrl(itemUrl)===targetNorm||(Array.isArray(chain)&&chain.some(u=>u===target||normalizeUrl(u)===targetNorm))){committed=true;clearTimeout(timer);}
      };
      wc.on('did-start-navigation',onStartNav);
      wc.on('did-navigate',onCommit);
      wc.on('dom-ready',onCommit);
      wc.on('did-finish-load',onCommit);
      wc.on('did-fail-load',onFailLoad);
      wc.once?.('destroyed',onDestroyed);
      ses?.on?.('will-download',onDownload);
      const timer=setTimeout(()=>{
       if(settled||committed||seq!==navSeq||wc.isDestroyed?.())return;
       try{wc.stop();}catch{}
       done(reject,Object.assign(Error('ERR_TIMED_OUT (-118) loading \''+target+'\''),{code:'ERR_TIMED_OUT',errno:-118}));
      },timeoutMs);
      timer.unref?.();
      const cancelGuard=()=>{committed=true;detach();};
      cancelActiveGuard=cancelGuard;
      Promise.resolve(origLoadURL(target,options)).then(v=>done(resolve,v),e=>done(reject,e));
     });
    };
   }
  }
 }
 return new Proxy(rawElectron,{get(target,prop,receiver){return prop==='WebContentsView'?GuardedWebContentsView:Reflect.get(target,prop,receiver);}});
}
module.exports={createBrowserRuntime:options=>runtime.createBrowserRuntime({...options,
 electron:wrapBrowserElectron(electron),credentialStorage:credentialStorage(options.secretExecutable),presentation:require('./window-presentation.cjs'),
 connectSocks:options=>require('socks').SocksClient.createConnection(options),
 zoomService:require('./interface-zoom.cjs'),atomicWriteJson:require('../host/json-storage.cjs').atomicWriteJson,
 preloadDir:__dirname,defaultSite:officialServices.site,legacyHomepage:officialServices.os,
}),wrapBrowserElectron,isRemoteHttp,credentialStorage};
