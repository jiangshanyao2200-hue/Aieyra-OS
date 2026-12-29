// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: http; startBrowserBridge
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/browser-bridge.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const http=require('node:http'),crypto=require('node:crypto');
function equalSecretPath(actual,expected){
 if(typeof actual!=='string'||typeof expected!=='string')return false;
 const a=Buffer.from(actual,'utf8'),b=Buffer.from(expected,'utf8');
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
async function startBrowserBridge(browser){
 const secret=crypto.randomBytes(32).toString('hex'),secretPath='/'+secret,pending=new Set();let authority='',closed=false;
 const server=http.createServer(async(req,res)=>{
  res.setHeader('cache-control','no-store');res.setHeader('content-type','application/json');
  if(!authority||req.headers.host!==authority||req.headers.origin||req.headers['sec-fetch-site']||!equalSecretPath(req.url,secretPath)||req.method!=='POST'){res.writeHead(403);res.end('{"ok":false}');return;}
  const images=req.headers['x-aieyra-canvas']==='image';
  const controller=new AbortController();pending.add(controller);
  const abort=()=>{if(!res.writableEnded)controller.abort();};res.on('close',abort);req.on('aborted',abort);
  const timer=setTimeout(()=>controller.abort(),images?605000:45000);timer.unref();
  try{let size=0,parts=[];const limit=(images?3:1)<<20;for await(const chunk of req){size+=chunk.length;if(size>limit){if(!res.writableEnded&&!res.destroyed){res.writeHead(413);res.end(JSON.stringify(images?{ok:false,unknown:true}:{ok:false,error:'Browser request too large'}));}req.destroy();return;}parts.push(chunk);}
   const p=JSON.parse(Buffer.concat(parts));if(!p||typeof p.owner!=='string'||!p.owner||p.owner.length>256||!p.arguments||typeof p.arguments!=='object'||Array.isArray(p.arguments))throw Error('Invalid browser request');
   if(images!==(p.channel==='canvas-image'))throw Error('无效的画布请求');
   const result=images?await browser.images(p.owner,p.arguments,controller.signal)
    :p.channel==='canvas-order'
    ?await browser.canvas(p.owner,p.arguments,controller.signal)
    :await browser.execute(p.owner,p.arguments,controller.signal,p.navi===true,p.navi===true?p.browser_task:undefined);
   if(!res.writableEnded&&!res.destroyed)res.end(JSON.stringify(result));
  }catch(e){if(!res.writableEnded&&!res.destroyed)res.end(JSON.stringify(images?{ok:false,unknown:true}:{ok:false,error:String(e.message)}));}
  finally{clearTimeout(timer);pending.delete(controller);res.removeListener('close',abort);req.removeListener('aborted',abort);}
 });server.requestTimeout=50000;server.headersTimeout=10000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{authority='127.0.0.1:'+server.address().port;resolve();});});
 let closing;
 return {url:'http://'+authority+secretPath,close(){if(closed)return closing;closed=true;for(const controller of pending)controller.abort();server.close();server.closeAllConnections();closing=browser.close();return closing;}};
}
module.exports={startBrowserBridge};
