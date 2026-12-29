// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; createInteraction
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/agent-interaction.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),net=require('node:net');
const {spawn}=require('node:child_process');
const MAX_LINE_BYTES=2*1024*1024;
function tokensEqual(a,b){
 if(typeof a!=='string'||typeof b!=='string')return false;
 const ba=Buffer.from(a,'utf8'),bb=Buffer.from(b,'utf8');
 return ba.length===bb.length&&crypto.timingSafeEqual(ba,bb);
}
function createInteraction(configFile){
 const storage=require('./paths.cjs').privatePath(configFile,'browser');
 let child,ready,server,socket;const pending=new Map();
 function close(){const previous=child;child=null;ready=null;if(socket){socket.destroy();socket=null;}if(server){server.close();server=null;}if(previous)previous.kill();for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Browser closed; interrupted operation outcome unknown'));}pending.clear();}
 async function ensure(){
  if(ready)return ready;
  const hostEntry=path.join(__dirname,'agent-browser-host.cjs');
  if(!fs.existsSync(hostEntry)){
   throw Error('Standalone browser host is retired; use the Desktop embedded browser bridge');
  }
  ready=new Promise((resolve,reject)=>{
   const runtime=require('./runtime-paths.cjs').electronPath(),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
   try{env.AIEYRA_BROWSER_LANGUAGE=JSON.parse(fs.readFileSync(configFile,'utf8').replace(/^\uFEFF/,'')).language||'zh-CN';}catch{env.AIEYRA_BROWSER_LANGUAGE='zh-CN';}
   env.AIEYRA_UI_CONFIG=path.resolve(configFile);
   const token=crypto.randomBytes(32).toString('hex');
   const timer=setTimeout(()=>{reject(Error('Browser startup timed out'));close();},15000);
   timer.unref?.();
   server=net.createServer(client=>{
    const authTimer=setTimeout(()=>client.destroy(),2000);
    authTimer.unref?.();
    let authenticated=false,buf=Buffer.alloc(0);
    client.on('error',()=>{});
    client.on('data',chunk=>{
     if(buf.length+chunk.length>MAX_LINE_BYTES){client.destroy();return;}
     buf=Buffer.concat([buf,chunk]);
     for(;;){
      const nl=buf.indexOf(10);
      if(nl<0)break;
      const line=buf.subarray(0,nl).toString('utf8').replace(/\r$/,'');
      buf=buf.subarray(nl+1);
      if(!line)continue;
      let r;try{r=JSON.parse(line);}catch{client.destroy();return;}
      if(!authenticated){if(r&&r.ready===true&&tokensEqual(r.token,token)&&!socket){authenticated=true;clearTimeout(authTimer);socket=client;clearTimeout(timer);resolve();}else{client.destroy();return;}continue;}
      const p=pending.get(r?.id);if(p){if(r.progress){p.phase=r.progress;return;}pending.delete(r.id);clearTimeout(p.timer);p.resolve(r);}
     }
    });
    client.on('close',()=>{clearTimeout(authTimer);if(socket===client)close();});
   });
   server.once('error',()=>{clearTimeout(timer);reject(Error('Browser bridge unavailable'));close();});
   server.listen(0,'127.0.0.1',()=>{
    env.AIEYRA_BROWSER_BRIDGE=JSON.stringify({port:server.address().port,token});
    const processChild=spawn(runtime,[hostEntry,storage],{env,stdio:'ignore',windowsHide:false});child=processChild;
    processChild.once('error',()=>{clearTimeout(timer);reject(Error('Browser runtime unavailable'));if(child===processChild)close();});
    processChild.once('exit',code=>{clearTimeout(timer);reject(Error(code===73?'Browser profile store is in use by another Aieyra window; finish and close its browser service before retrying.':'Browser exited'));if(child===processChild)close();});
   });
  });return ready;
 }
 async function browser(owner,args,signal){
  if(signal?.aborted)throw Error('Browser operation cancelled before dispatch');
  await ensure();if(pending.size>=16)throw Error('Too many browser requests');
  if(signal?.aborted)throw Error('Browser operation cancelled before dispatch');
  if(!socket||socket.destroyed)throw Error('Browser bridge closed');
  const id=crypto.randomBytes(12).toString('hex');
  return new Promise((resolve,reject)=>{
   const abort=()=>{if(socket&&!socket.destroyed){try{socket.write(JSON.stringify({cancel:id,owner})+'\n');}catch{}}};
   signal?.addEventListener('abort',abort,{once:true});
   const finish=fn=>value=>{signal?.removeEventListener('abort',abort);fn(value);};
   const timer=setTimeout(()=>{const phase=pending.get(id)?.phase||'dispatch';pending.delete(id);finish(reject)(Error('Browser operation timed out at '+phase+'; outcome unknown. Inspect before retrying.'));close();},45000);
   pending.set(id,{resolve:finish(resolve),reject:finish(reject),timer});
   try{
    if(!socket||socket.destroyed)throw Error('Browser bridge closed');
    socket.write(JSON.stringify({id,owner,arguments:args})+'\n');
   }catch(err){
    clearTimeout(timer);
    pending.delete(id);
    finish(reject)(err);
   }
  });
 }
 return {browser,close};
}
module.exports={createInteraction};
