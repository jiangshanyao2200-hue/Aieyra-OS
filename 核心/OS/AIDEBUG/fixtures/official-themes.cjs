// <AI-CHAIN v1>
// Map: ../../../文档/计划/桌面-执行计划.md
// Owner: AGENTS.md | ring 3
// Chains: module-local; query impact before editing
// Regions: http; hash; table; chunk; png; webp; start
// Impact: python -B scripts/code-atlas.py show AIDEBUG/fixtures/official-themes.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Synthetic account and catalogue served only on a run-owned localhost port.
// Real WebP display media, PNG originals and independent native signatures.
const http=require('node:http'),crypto=require('node:crypto'),zlib=require('node:zlib');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data){const bytes=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const b of bytes)crc=table[(crc^b)&255]^(crc>>>8);const header=Buffer.alloc(4),tail=Buffer.alloc(4);header.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([header,bytes,tail]);}
function png(width,height,seed){
 const raw=Buffer.alloc((width*3+1)*height),palette=[[65,104,145],[100,81,137],[56,120,114],[151,105,84]],base=palette[seed%palette.length];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const at=y*(width*3+1)+1+x*3,u=x/width,v=y/height,glow=Math.max(0,1-Math.hypot(u-.3-(seed%5)*.06,v-.35)*1.5),wave=Math.sin((u*3+v+seed*.23)*Math.PI)*14;
  for(let c=0;c<3;c++)raw[at+c]=Math.max(0,Math.min(255,Math.round(base[c]+glow*70+wave-v*28+seed)));
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
function webp(sample,label){
 const source=Buffer.from(sample,'base64'),data=Buffer.from(label),head=Buffer.alloc(8);head.write('JUNK');head.writeUInt32LE(data.length,4);
 const bytes=Buffer.concat([source,head,data,...(data.length&1?[Buffer.alloc(1)]:[])]);bytes.writeUInt32LE(bytes.length-8,4);return bytes;
}
async function start({handleRequest=null,includeThemes=true}={}){
 if((handleRequest!==null&&typeof handleRequest!=='function')||typeof includeThemes!=='boolean')throw Error('Invalid owned fixture extension');
 const samples=require('./theme-webp.json');
 const records=[],assets=new Map(),events=[],sessions=new Map(),flows=new Map(),nonces=new Set(),mediaFaults=new Map(),mediaHolds=new Map();let offline=false,accountAvailable=false,holdNextFile=false,holdNextRead=false,held=null,listFailures=0;
 for(const category of (includeThemes?['background','avatar']:[]))for(let i=1;i<=28;i++){
  const id='official.'+(category==='background'?'bg-':'avatar-')+String(i).padStart(2,'0'),width=category==='background'?1920:512,height=category==='background'?1080:512;
  const original=png(width,height,i),preview=webp(samples[category].preview,id+':preview'),image=webp(samples[category].image,id+':image'),sha=hash(original),thumb=hash(preview),digest=hash(id+':'+sha);
  assets.set(id,{file:original,image,preview});
  records.push({id,digest,category,...(category==='background'?{orientation:'landscape'}:{}),width,height,title:(category==='background'?'背景 ':'头像 ')+String(i).padStart(2,'0'),author:{name:'主题作者 '+i},official:i<=26,status:i<=26?'approved':'pending',likes:i<=26?i%5:2,liked:false,preview:'/api/v1/themes/items/'+id+'/preview?v='+thumb,image:'/api/v1/themes/items/'+id+'/image?v='+hash(image),artifact:{name:id+'.png',sha256:sha,size:original.length}});
 }
 function json(res,data,status=200){res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify(data));}
 const server=http.createServer(async(req,res)=>{
  try{
   if(events.length>=600)throw Error('theme fixture request budget');
   const url=new URL(req.url,'http://127.0.0.1'),scope=url.pathname.split('/')[1],route=url.pathname.slice(scope.length+1);
   const event={scope,route,method:req.method,at:Date.now()};events.push(event);
   let bytes=0,parts=[];for await(const b of req){bytes+=b.length;if(bytes>65536)throw Error('fixture request too large');parts.push(b);}
   const raw=Buffer.concat(parts).toString(),body=raw?JSON.parse(raw):{};
   const token=String(req.headers.authorization||'').replace(/^Bearer /,''),identity=sessions.get(token);
   if(handleRequest&&await handleRequest({req,res,url,scope,route,body,identity,event}))return;
   if(scope==='account'){
    if(!accountAvailable)return json(res,{error:'fixture signed out'},401);
    if(route==='/api/aieyra/session')return json(res,{success:true,data:{id:9001,status:1}});
    if(route==='/api/user/self')return json(res,{success:true,data:{id:9001,status:1,username:'theme-fixture',display_name:'主题验收',quota:0}});
    if(route==='/api/token/')return json(res,{success:true,data:{items:[],total:0}});
    if(route==='/aieyra/os/authorize'){
     const flow=url.searchParams.get('flow');if(!flows.has(flow))return json(res,{error:'flow'},400);
     return json(res,{callbackUrl:'https://osupdate.aieyra.cn/auth/desktop-callback?state='+flow+'&code=fixture-code'});
    }
    return json(res,{error:'unsupported fixture account route'},404);
   }
   if(scope!=='cloud')return json(res,{error:'scope'},404);
   if(route==='/api/v1/auth/start'){
    const flow=crypto.randomUUID();flows.set(flow,body);return json(res,{flow,authorizationUrl:'https://api.aieyra.cn/aieyra/os/authorize?flow='+flow});
   }
   if(route==='/api/v1/auth/exchange'){
    const flow=flows.get(body.flow);if(!flow||body.code!=='fixture-code'||crypto.createHash('sha256').update(body.verifier).digest('base64url')!==flow.challenge)return json(res,{error:'PKCE mismatch'},401);
    const accessToken=crypto.randomBytes(32).toString('base64url');sessions.set(accessToken,flow);return json(res,{accessToken,expiresAt:Date.now()+3600000,user:{id:'9001'}});
   }
   if(route==='/api/v1/auth/logout'){sessions.delete(token);return json(res,{ok:true});}
   if(route==='/api/v1/matrix/events')return json(res,{events:[],nextCursor:0,hasMore:false});
   if(route==='/api/v1/matrix/topics'){if(!['latest','hot','recommended'].includes(url.searchParams.get('sort')||'latest'))return json(res,{error:'排序无效'},400);if(offline)return json(res,{error:'发布同步离线'},503);return json(res,{items:[{id:'96000000-0000-4000-8000-000000000001',type:'update',official:true,title:'OS 精密界面发布',summary:'排版与动画更新',created:1794117600},{id:'96000000-0000-4000-8000-000000000002',type:'update',official:false,title:'非官方帖子',summary:'不能冒充发布'}],nextCursor:null});}
   if(route==='/api/v1/matrix/topics/96000000-0000-4000-8000-000000000001')return json(res,{item:{id:'96000000-0000-4000-8000-000000000001',type:'update',official:true,title:'OS 精密界面发布',content:'发布内容：统一界面。<script>throw new Error("must remain text")</script>'}});
   if(route==='/api/v1/matrix/status')return json(res,{ok:true});
   if(route==='/api/v1/center/items')return json(res,{items:[],nextCursor:null});
   if(route==='/api/v1/releases/stable')return json(res,{error:'no fixture release'},404);
   if(offline&&route.startsWith('/api/v1/themes/')){event.offline=true;return json(res,{error:'本机主题离线夹具'},503);}
   if(route==='/api/v1/themes/items'){
    if(listFailures){listFailures--;return json(res,{error:'本机主题目录暂不可用'},503);}
    const category=url.searchParams.get('category'),sort=url.searchParams.get('sort'),q=url.searchParams.get('q')||'',cursor=url.searchParams.get('cursor')||'0';
    if(category==='background'&&(url.searchParams.get('orientation')!=='landscape'||url.searchParams.get('platform')!=='windows'))return json(res,{error:'Windows landscape contract'},400);
    const pool=records.filter(r=>r.category===category&&(sort==='pending'?r.status==='pending':r.status==='approved')&&(!q||(r.title+' '+r.author.name).includes(q)));
    const offset=Number(cursor);if(!Number.isInteger(offset)||offset<0)return json(res,{error:'cursor'},400);
    return json(res,{items:pool.slice(offset,offset+24),nextCursor:offset+24<pool.length?String(offset+24):null});
   }
   const match=/^\/api\/v1\/themes\/items\/([^/]+)(?:\/(preview|image|file|likes))?$/.exec(route),item=match&&records.find(r=>r.id===match[1]);
   if(!item)return json(res,{error:'unsupported fixture cloud route'},404);
   if(!match[2]){if(holdNextRead){holdNextRead=false;event.held=true;event.heldStage='metadata';await new Promise(resolve=>{held=resolve;});}return json(res,{item});}
   if(match[2]==='likes'){
    if(!identity)return json(res,{error:'login required'},401);
    const h=req.headers,nonce=h['x-os-nonce'],payload=['aieyra-os-proof-v2',hash(token),'POST',route,h['x-os-time'],nonce,hash(raw)].join('\n');
    if(req.method!=='POST'||h['x-os-proof']!=='2'||!nonce||nonces.has(nonce)||!crypto.verify(null,Buffer.from(payload),identity.publicKey,Buffer.from(h['x-os-signature']||'','base64url')))return json(res,{error:'native proof'},403);
    if(body.expectedDigest!==item.digest||typeof body.liked!=='boolean')return json(res,{error:'revision'},409);
    nonces.add(nonce);event.verifiedProof=true;
    if(item.liked!==body.liked){item.likes+=body.liked?1:-1;item.liked=body.liked;}
    if(item.likes>=3)item.status='approved';return json(res,{ok:true,item});
   }
   if(match[2]==='file'){
    if(!identity)return json(res,{error:'login required'},401);
    if(holdNextFile){holdNextFile=false;event.held=true;await new Promise(resolve=>{held=resolve;});}
   }
   const content=assets.get(item.id)[match[2]],version=url.searchParams.get('v');if(version&&version!==hash(content))return json(res,{error:'media revision'},409);
   event.id=item.id;event.variant=match[2];const key=item.id+':'+match[2],gate=mediaHolds.get(key),fault=mediaFaults.get(key);
   if(gate){event.held=true;await gate.promise;}
   if(fault){event.fault=fault;if(fault==='unavailable')return json(res,{error:'本机主题图片暂不可用'},503);if(fault==='missing')return json(res,{error:'本机主题图片不存在'},404);return res.writeHead(200,{'content-type':'image/webp'}).end('corrupt theme image');}
   res.writeHead(200,{'content-type':content.toString('ascii',0,4)==='RIFF'?'image/webp':'image/png','content-length':content.length}).end(content);
  }catch(error){json(res,{error:error.message},500);}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {origin:'http://127.0.0.1:'+server.address().port,records,assets,events,signIn(){accountAvailable=true;},offline(value){offline=value;},failList(count=1){listFailures=count;},failMedia(id,variant,fault='unavailable'){const key=id+':'+variant;if(fault)mediaFaults.set(key,fault);else mediaFaults.delete(key);},holdMedia(id,variant){const key=id+':'+variant;let release;const promise=new Promise(resolve=>release=resolve);mediaHolds.set(key,{promise,release});},releaseMedia(id,variant){const key=id+':'+variant;mediaHolds.get(key)?.release();mediaHolds.delete(key);},holdFile(){holdNextFile=true;},holdRead(){holdNextRead=true;},release(){held?.();held=null;},async close(){held?.();held=null;for(const gate of mediaHolds.values())gate.release();mediaHolds.clear();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
module.exports={start,png,webp};
