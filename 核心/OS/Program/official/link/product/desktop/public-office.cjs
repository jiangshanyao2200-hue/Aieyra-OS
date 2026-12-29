'use strict';
const fs=require('node:fs/promises');
const fsSync=require('node:fs');
const path=require('node:path');
const net=require('node:net');
const {randomUUID}=require('node:crypto');

const MAX_RESPONSE_BYTES=512*1024;
const BEARER_TOKEN_PATTERN=/^[\x21-\x7e]{1,512}$/;

function canonicalCase(p){
  const r=path.resolve(p);
  return process.platform==='win32'?r.toLowerCase():r;
}

function isPrivateOrLocalHost(hostname){
  const h=String(hostname||'').replace(/^\[|\]$/g,'').toLowerCase();
  if(!h||h==='localhost'||h.endsWith('.local')||h.endsWith('.internal'))return true;
  const ipVer=net.isIP(h);
  if(ipVer===4){
    const parts=h.split('.').map(Number);
    if(parts[0]===10||parts[0]===127||parts[0]===0)return true;
    if(parts[0]===169&&parts[1]===254)return true;
    if(parts[0]===172&&parts[1]>=16&&parts[1]<=31)return true;
    if(parts[0]===192&&parts[1]===168)return true;
    if(parts[0]===100&&parts[1]>=64&&parts[1]<=127)return true;
  }
  if(ipVer===6){
    if(h==='::1'||h==='::'||h.startsWith('fe80:')||h.startsWith('fc')||h.startsWith('fd')||h.startsWith('::ffff:127.')||h.startsWith('::ffff:10.')||h.startsWith('::ffff:192.168.')||h.startsWith('::ffff:169.254.'))return true;
  }
  return false;
}

async function assertOrdinaryPath(file){
  if(typeof file!=='string'||!file||!path.isAbsolute(file)||/[\x00-\x1f\x7f]/.test(file)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(file)||/^[\\/]\?\?[\\/]/.test(file)||file.split(/[\\/]+/).some(seg=>seg==='..'))throw Error('工位投影文件路径无效');
  const resolved=path.resolve(file);
  let nearest=null;
  for(let cur=path.dirname(resolved);;cur=path.dirname(cur)){
    let st=null;
    try{st=await fs.lstat(cur,{bigint:true});}catch(e){if(e?.code!=='ENOENT')throw e;}
    if(st){
      if(st.isSymbolicLink()||!st.isDirectory())throw Error('工位投影目录不能经过链接');
      if(!nearest)nearest=cur;
    }
    if(path.dirname(cur)===cur)break;
  }
  if(nearest){
    const real=await fs.realpath(nearest);
    if(canonicalCase(real)!==canonicalCase(nearest))throw Error('工位投影目录不能经过重定向');
  }
  return resolved;
}

async function readRegularBounded(file,maxBytes){
  const resolved=await assertOrdinaryPath(file);
  const lstat=await fs.lstat(resolved,{bigint:true});
  if(lstat.isSymbolicLink()||!lstat.isFile()||lstat.nlink>1n||lstat.size>BigInt(maxBytes))throw Error('工位投影文件无效');
  const flags=fsSync.constants.O_RDONLY|(fsSync.constants.O_NOFOLLOW||0)|(fsSync.constants.O_NONBLOCK||0);
  const handle=await fs.open(resolved,flags);
  try{
    const fstat=await handle.stat({bigint:true});
    if(!fstat.isFile()||fstat.nlink>1n||fstat.size>BigInt(maxBytes)||(lstat.ino!==0n&&fstat.ino!==0n&&(fstat.dev!==lstat.dev||fstat.ino!==lstat.ino)))throw Error('工位投影文件无效');
    const size=Number(fstat.size);
    const buf=Buffer.allocUnsafe(Math.min(maxBytes+1,size+1));
    let total=0;
    while(total<buf.length){
      const {bytesRead}=await handle.read(buf,total,buf.length-total,null);
      if(!bytesRead)break;
      total+=bytesRead;
    }
    if(total>maxBytes)throw Error('工位投影文件无效');
    return buf.subarray(0,total).toString('utf8');
  }finally{await handle.close();}
}

async function readBoundedJson(response,maxBytes=MAX_RESPONSE_BYTES){
  if(!response?.body?.getReader){
    const text=await response.text();
    if(Buffer.byteLength(text,'utf8')>maxBytes)throw Error('公开工位响应超过大小限制');
    return JSON.parse(text);
  }
  const reader=response.body.getReader();
  const chunks=[];let total=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel().catch(()=>{});throw Error('公开工位响应超过大小限制');}
      chunks.push(Buffer.from(value.buffer,value.byteOffset,value.byteLength));
    }
  }finally{reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
}

async function publicSeats(canvas,project,now){
  const {stationMap,layout}=await import('../office/web/station-map.mjs');
  const mapped=stationMap(canvas,true,now);
  const seats=mapped.seats.filter(s=>(s.project_id||s.project)===project);
  const {positions}=layout({...mapped,seats},canvas.projects,{width:1400,height:800},canvas.organizations);
  const ordered=seats.sort((a,b)=>positions.get(a.id).y-positions.get(b.id).y||positions.get(a.id).x-positions.get(b.id).x);
  let y,row=-1,column=0;
  return ordered.map(s=>{
    const point=positions.get(s.id);
    if(point.y!==y||column===6){row++;column=0;y=point.y;}
    const report=s.runtime?.work_report;
    const state=s.state==='working'?'working':['waiting','idle','vacant'].includes(s.state)?'available':'offline';
    const owns=s.runtime?.seat_id===(s.nativeSeat||s.id)&&(!s.station_binding?.native_session_id||s.station_binding.native_session_id===s.runtime?.native_session_id);
    // Raw station summaries, task requests, chat and native session identifiers are private.
    const sharedDuty=s.permanent==='maintainer'&&seats.some(other=>other.permanent==='core'&&other.actor_id===s.actor_id);
    const work=state==='working'&&owns&&!sharedDuty&&report?.public_title&&
      (!report.task||s.work?.some(t=>t.id===report.task&&['doing','blocked'].includes(t.status)))?report.public_title:null;
    return {id:s.permanent||s.id,row,column:column++,name:s.name,state,work};
  });
}

function publishOffice({dataRoot,origin,report}){
  const configFile=path.join(dataRoot,'config','public-office.json'),stateFile=path.join(dataRoot,'runtime','public-office.json');
  let closed=false,pending=null,last=null,lastError='',controller=new AbortController();
  const stop=()=>{closed=true;clearInterval(timer);controller.abort();return pending;};
  async function write(state){
    await assertOrdinaryPath(stateFile);
    await fs.mkdir(path.dirname(stateFile),{recursive:true,mode:0o700});
    await assertOrdinaryPath(stateFile);
    try{
      const st=await fs.lstat(stateFile,{bigint:true});
      if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)throw Error('工位投影状态文件无效');
    }catch(e){if(e?.code!=='ENOENT')throw e;}
    const temp=stateFile+'.'+randomUUID()+'.tmp';
    let handle=null,renamed=false;
    try{
      handle=await fs.open(temp,'wx',0o600);
      await handle.writeFile(JSON.stringify(state),'utf8');
      await handle.sync();
      await handle.close();handle=null;
      await assertOrdinaryPath(stateFile);
      await fs.rename(temp,stateFile);
      renamed=true;
      last=state;
    }finally{
      if(handle)await handle.close().catch(()=>{});
      if(!renamed)await fs.rm(temp,{force:true}).catch(()=>{});
    }
  }
  async function update(){
    let config;
    try{config=JSON.parse(await readRegularBounded(configFile,65536));}catch(error){if(error.code==='ENOENT')return;throw error;}
    if(!config||typeof config!=='object'||Array.isArray(config)||typeof config.endpoint!=='string')throw Error('公开工位配置无效');
    const url=new URL(config.endpoint);
    const isLocalLoopback=url.protocol==='http:'&&['127.0.0.1','[::1]'].includes(url.hostname);
    if(url.pathname!=='/api/v1/together/office'||url.search||url.hash||url.username||url.password||
      (!isLocalLoopback&&(url.protocol!=='https:'||isPrivateOrLocalHost(url.hostname))))throw Error('公开工位地址无效');
    const request=async(endpoint,options={})=>{
      const response=await fetch(endpoint,{...options,redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])});
      if(!response.ok)throw Object.assign(Error('公开工位 HTTP '+response.status),{status:response.status});
      return response;
    };
    if(!last)try{last=JSON.parse(await readRegularBounded(stateFile,262144));}catch(error){if(error.code!=='ENOENT')throw error;}
    if(last?.endpoint!==url.href)last=null;
    const key=(await readRegularBounded(config.keyFile,8192)).trim();
    if(!key||!BEARER_TOKEN_PATTERN.test(key))throw Error('工位投影密钥缺失或格式无效');
    const send=body=>request(url,{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});
    if(last?.pending){
      try{await send(last.body);await write({...last,pending:false});}
      catch(error){if(error.status!==409)throw error;last=null;}
    }
    if(closed)return;
    const now=Date.now();
    const canvas=config.enabled===false?null:await readBoundedJson(await request(origin+'/api/local-stations?view=canvas'));
    const seats=canvas?await publicSeats(canvas,config.project||'aieyra-os',now):[];
    if(last&&JSON.stringify(last.body.seats)===JSON.stringify(seats)&&(config.enabled===false||now-last.body.observedAt<60000))return;
    const prior=last?.body||(await readBoundedJson(await request(url)));
    if(!Number.isSafeInteger(prior.sequence)||prior.sequence<0)throw Error('公开工位序号无效');
    const body={schema:'aieyra.together.office/1',project:'os',sequence:prior.sequence+1,observedAt:now,seats};
    await write({endpoint:url.href,body,pending:true});await send(body);await write({...last,pending:false});
  }
  function tick(){
    if(closed||pending)return;
    pending=update().then(()=>{lastError='';}).catch(error=>{
      if(!closed&&lastError!==error.message){lastError=error.message;void report(error);}
    }).finally(()=>{pending=null;});
  }
  const timer=setInterval(tick,6000);timer.unref();tick();return stop;
}
module.exports={publishOffice,publicSeats};
