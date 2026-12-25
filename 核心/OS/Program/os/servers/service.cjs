'use strict';
// 服务器管理：基于 ssh2（MIT）。列表和指纹存本机，密码只用 safeStorage 加密落盘，从不交给模型。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
// 探针只读 /proc，不装服务、不开端口、不要 root；status 和部署用的是同一段脚本。
const PROBE=String.raw`#!/bin/sh
# Aieyra OS probe: read-only system facts, no service, no port, no root.
clean(){ printf '%s' "$1" | tr -d '\000-\037"\\' | cut -c1-120; }
num(){ case "$1" in ''|*[!0-9.]*) printf 0;; *) printf '%s' "$1";; esac; }
mem(){ awk -v k="$1:" '$1==k{print $2; exit}' /proc/meminfo; }
c1=$(awk '/^cpu /{print $2+$3+$4+$5+$6+$7+$8+$9, $5+$6}' /proc/stat)
sleep 0.5
c2=$(awk '/^cpu /{print $2+$3+$4+$5+$6+$7+$8+$9, $5+$6}' /proc/stat)
cpu=$(printf '%s %s' "$c1" "$c2" | awk '{t=$3-$1; i=$4-$2; if(t>0) printf "%.1f",(t-i)*100/t; else print 0}')
root=$(df -Pk / 2>/dev/null | awk 'NR==2{print $2, $3}')
disks=$(df -Pk 2>/dev/null | awk 'NR>1 && $1 ~ /^\// && !seen[$1]++ {gsub(/["\\]/,"",$6); printf "%s{\"mount\":\"%s\",\"total_kb\":%s,\"used_kb\":%s}",(n++?",":""),$6,$2,$3}')
iface=$(awk '$2=="00000000"{print $1; exit}' /proc/net/route 2>/dev/null)
net=$(sed 's/^ *//; s/:/ /' /proc/net/dev | awk -v i="$iface" 'NR>2 && $1!="lo" && (i=="" || $1==i){r+=$2; t+=$10} END{printf "%.0f %.0f",r,t}')
io=$(awk '$3 ~ /^(sd[a-z]+|vd[a-z]+|xvd[a-z]+|nvme[0-9]+n[0-9]+)$/{r+=$6; w+=$10} END{printf "%.0f %.0f",r*512,w*512}' /proc/diskstats 2>/dev/null)
conns=$(cat /proc/net/tcp /proc/net/tcp6 2>/dev/null | awk '$4=="01"{n++} END{print n+0}')
procs=$(awk '{split($4,a,"/"); print a[2]}' /proc/loadavg)
top=$(ps -eo pid=,pcpu=,pmem=,comm= --sort=-pcpu 2>/dev/null | head -8 | awk '{gsub(/["\\]/,"",$4); printf "%s{\"pid\":%s,\"cpu\":%s,\"mem\":%s,\"name\":\"%s\"}",(n++?",":""),$1,$2,$3,$4}')
boxes=$(timeout 3 docker ps --format '{{.Names}}|{{.Status}}' 2>/dev/null | head -40 | awk -F'|' '{gsub(/["\\]/,""); printf "%s{\"name\":\"%s\",\"status\":\"%s\"}",(n++?",":""),$1,$2}')
os=$(awk -F= '$1=="PRETTY_NAME"{gsub(/"/,"",$2); print $2}' /etc/os-release 2>/dev/null)
model=$(awk -F': ' '/model name/{print $2; exit}' /proc/cpuinfo)
printf '{"cpu":%s,"cores":%s,"mem_total_kb":%s,"mem_avail_kb":%s,"mem_cached_kb":%s,"swap_total_kb":%s,"swap_free_kb":%s,"disk_total_kb":%s,"disk_used_kb":%s,"disks":[%s],"load":"%s","uptime_s":%s,"net_rx":%s,"net_tx":%s,"io_read":%s,"io_write":%s,"iface":"%s","conns":%s,"procs":%s,"top":[%s],"containers":[%s],"host":"%s","kernel":"%s","os":"%s","model":"%s"}\n' "$(num "$cpu")" "$(num "$(grep -c '^processor' /proc/cpuinfo)")" "$(num "$(mem MemTotal)")" "$(num "$(mem MemAvailable)")" "$(num "$(mem Cached)")" "$(num "$(mem SwapTotal)")" "$(num "$(mem SwapFree)")" "$(num "$(echo "$root" | cut -d' ' -f1)")" "$(num "$(echo "$root" | cut -d' ' -f2)")" "$disks" "$(cut -d' ' -f1-3 /proc/loadavg)" "$(num "$(cut -d' ' -f1 /proc/uptime)")" "$(num "$(echo "$net" | cut -d' ' -f1)")" "$(num "$(echo "$net" | cut -d' ' -f2)")" "$(num "$(echo "$io" | cut -d' ' -f1)")" "$(num "$(echo "$io" | cut -d' ' -f2)")" "$(clean "$iface")" "$(num "$conns")" "$(num "$procs")" "$top" "$boxes" "$(clean "$(hostname)")" "$(clean "$(uname -r)")" "$(clean "$os")" "$(clean "$model")"
`;
const IDLE_MS=120000,IMAGE_MAX=3*1024*1024;
const text=(v,max,label)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\x00-\x1f]/.test(v))throw Error(label+'无效');return v.trim();};
const CONNECT_ERRORS={ECONNREFUSED:'连接被拒绝：检查地址、端口和 SSH 服务',ETIMEDOUT:'连接超时：服务器没有响应',ENOTFOUND:'找不到这个地址',EHOSTUNREACH:'网络到不了这台服务器',ECONNRESET:'连接被对方断开'};
const connectError=e=>CONNECT_ERRORS[e.code]||String(e.message||e);
function parseSSHConfig(raw,base=os.homedir()){
 const rows=[];let block=null;
 for(const line of String(raw).split(/\r?\n/)){
  const m=/^\s*([A-Za-z]+)\s*[= ]\s*(.+?)\s*$/.exec(line);if(!m||line.trim().startsWith('#'))continue;
  const key=m[1].toLowerCase(),value=m[2].replace(/^"|"$/g,'');
  if(key==='host'){block={aliases:value.split(/\s+/).filter(a=>!/[*?!]/.test(a))};if(block.aliases.length)rows.push(block);continue;}
  if(key==='match'){block=null;continue;}
  if(block&&!(key in block))block[key]=value;
 }
 const expand=p=>p&&(p.startsWith('~')?path.join(base,p.slice(1)):p);
 return rows.flatMap(b=>b.aliases.map(alias=>({alias,host:b.hostname||alias,port:Number(b.port)||22,user:b.user||'',key_path:expand(b.identityfile)||'',proxy:!!b.proxyjump||!!b.proxycommand})));
}
function createServers({dataDir,safeStorage,Client=()=>{throw Error('SSH transport is unavailable in this host');},emit=()=>{},configFiles=()=>[path.join(os.homedir(),'.ssh','config')],now=Date.now}){
 const dir=require('../../../Contracts/storage/paths.cjs').root(dataDir,'servers'),file=path.join(dir,'servers.json'),secretFile=path.join(dir,'secrets.json');
 const read=(f,fallback)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw Error('无法读取服务器资料，原件已保留');}};
 const write=(f,value,raw=false)=>{fs.mkdirSync(dir,{recursive:true,mode:0o700});const tmp=f+'.'+crypto.randomUUID()+'.tmp';fs.writeFileSync(tmp,raw?value:JSON.stringify(value,null,1),{mode:0o600});fs.renameSync(tmp,f);};
 let state=read(file,{servers:[]}),closed=false,lifecycle=0;if(!Array.isArray(state?.servers)||state.servers.some(row=>!row||!/^[a-zA-Z0-9_-]{1,100}$/.test(row.id)))throw Error('服务器索引异常，原件已保留');
 const pending=new Map();
 const save=()=>write(file,state),live=new Map(),terminals=new Map(),openingShells=new Map(),samples=new Map();
 const assertCurrent=(ticket=lifecycle)=>{if(closed||ticket!==lifecycle)throw Error('服务器连接已关闭，请重新操作');};
 const assertServer=(s,ticket)=>{assertCurrent(ticket);if(!state.servers.includes(s))throw Error('服务器已移除');};
 const find=id=>{const s=state.servers.find(x=>x.id===id);if(!s)throw Error('服务器不存在');return s;};
 const imageFile=id=>path.join(dir,id+'.image');
 const image=id=>{try{return fs.readFileSync(imageFile(id),'utf8');}catch{return '';}};
 const pub=s=>({id:s.id,group:s.group||'',notes:s.notes||'',revision:s.revision,connected:live.get(s.id)?.readyNow===true,name:s.name,host:s.host,port:s.port,user:s.user,auth:s.auth,key_path:s.key_path||'',ssh_alias:s.ssh_alias||'',fingerprint:s.fingerprint||'',probe:!!s.probe,facts:s.facts||null,last:samples.get(s.id)||s.last||null,error:s.error||'',image:image(s.id)});
 // 每台服务器自己的图：只收真实图片，存成 data URL，页面的 CSP 只放行这种。
 function setImageData(id,data){
  find(id);const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(data||''));
  if(!m)throw Error('只支持 PNG、JPG 和 WebP');if(Buffer.byteLength(m[2],'base64')>IMAGE_MAX)throw Error('图片太大，最多 3 MB');
  write(imageFile(id),data,true);return {ok:true,image:image(id)};
 }
 function rename(id,name){const s=find(id);s.name=text(name,60,'名称');save();return {ok:true,server:pub(s)};}
 function secret(id,value){
  const all=read(secretFile,{});
  if(value===undefined){if(!all[id])return '';if(!safeStorage?.isEncryptionAvailable())throw Error('系统加密不可用，无法读取密码');return safeStorage.decryptString(Buffer.from(all[id],'base64'));}
  if(value===null){delete all[id];}
  else{if(!safeStorage?.isEncryptionAvailable())throw Error('系统加密不可用，不能保存密码；请改用密钥');all[id]=safeStorage.encryptString(value).toString('base64');}
  write(secretFile,all);
 }
 function rememberConnectionFailure(s,error){
  s.error=String(error.message||error);
  try{save();return error;}catch(saveError){return new AggregateError([error,saveError],s.error+'；连接状态保存失败，原资料已保留');}
 }
 function connectOptions(s,isCurrent=()=>true,fail=()=>{}){
  const options={host:s.host,port:s.port,username:s.user,readyTimeout:15000,keepaliveInterval:20000,keepaliveCountMax:3,hostHash:'sha256',
   hostVerifier:key=>{
    if(!isCurrent())return false;
    if(!s.fingerprint){
     pending.set(s.id,{row:s,key,expires:now()+120000});
     fail(Object.assign(Error('请核对服务器主机指纹'),{firstKey:key}));
     return false;
    }
    if(s.fingerprint!==key){fail(Error('主机指纹已变化，连接已拒绝。请向服务器管理员核实。'));return false;}
    return true;
   }};
  if(s.auth==='password')options.password=secret(s.secretId||s.id);
  else if(s.key_path){let key;try{if(!fs.statSync(s.key_path).isFile()||fs.statSync(s.key_path).size>262144)throw Error();key=fs.readFileSync(s.key_path);}catch{throw Error('读不到密钥文件：'+s.key_path);}options.privateKey=key;const phrase=secret(s.secretId||s.id);if(phrase)options.passphrase=phrase;}
  else if(process.env.SSH_AUTH_SOCK)options.agent=process.env.SSH_AUTH_SOCK;
  else if(process.platform==='win32')options.agent='pageant';
  return options;
 }
 function open(s){
  assertServer(s,lifecycle);
  const held=live.get(s.id);if(held){idle(s.id,held);return held.ready;}
  const client=Client(),ticket=lifecycle,entry={client,idle:null,reject:null};
  const fail=error=>{entry.reject?.(error);drop(s.id,entry);};
  entry.ready=new Promise((resolve,reject)=>{
   entry.reject=reject;
   client.once('ready',()=>{try{assertServer(s,ticket);if(live.get(s.id)!==entry)throw Error('服务器连接已关闭');entry.readyNow=true;s.error='';save();resolve(client);}catch(e){fail(e);}});
   client.on('error',e=>{if(live.get(s.id)!==entry)return;fail(rememberConnectionFailure(s,Error(e.level==='client-authentication'?'认证失败，检查用户名、密钥或密码':connectError(e))));});
   client.once('close',()=>drop(s.id,entry));
  });
  live.set(s.id,entry);idle(s.id,entry);
  try{client.connect(connectOptions(s,()=>!closed&&ticket===lifecycle&&live.get(s.id)===entry&&state.servers.includes(s),fail));}catch(e){fail(e);}
  return entry.ready;
 }
 function idle(id,entry){clearTimeout(entry.idle);entry.idle=null;if(live.get(id)===entry&&![...terminals.values()].some(t=>t.server===id))entry.idle=setTimeout(()=>drop(id,entry),IDLE_MS);}
 function drop(id,entry=live.get(id)){if(!entry||live.get(id)!==entry)return;live.delete(id);clearTimeout(entry.idle);entry.reject?.(Error('服务器连接已关闭'));try{entry.client.end();}catch{}}
 const exec=(client,command,input,timeout=20000)=>new Promise((resolve,reject)=>{
  client.exec(command,(err,stream)=>{
   if(err)return reject(err);
   let out='',errOut='',settled=false,timer;
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(out);};
   timer=setTimeout(()=>{finish(Error('服务器响应超时'));try{stream.close();}catch{}},timeout);
   stream.on('data',d=>{if(out.length<1<<20)out+=d;});stream.stderr.on('data',d=>{if(errOut.length<1<<16)errOut+=d;});
   stream.on('error',finish);stream.stderr.on('error',finish);
   stream.on('close',(code,signal)=>{if(signal)finish(Error('服务器命令被信号 '+signal+' 中断，执行结果未确认'));else if(code===0)finish();else finish(Error(errOut.trim()||(Number.isInteger(code)?'命令退出码 '+code:'服务器命令未返回退出码，执行结果未确认')));});
   try{if(input!==undefined)stream.end(input);}catch(error){finish(error);try{stream.close();}catch{}}
  });
 });
 async function sample(s){
  const ticket=lifecycle,client=await open(s),before=samples.get(s.id);assertServer(s,ticket);
  const raw=await exec(client,'sh -s',PROBE);
  if(live.get(s.id)?.client!==client)throw Error('连接已关闭');
  assertServer(s,ticket);
  const v=JSON.parse(raw.trim().split('\n').pop());
  const at=now(),rate=(k)=>before?.at&&v[k]>=before[k]&&at>before.at?Math.round((v[k]-before[k])/((at-before.at)/1000)):null;
  const pct=(used,total)=>total?Math.round(used*1000/total)/10:null;
  const row={...v,at,rx_rate:rate('net_rx'),tx_rate:rate('net_tx'),read_rate:rate('io_read'),write_rate:rate('io_write'),mem_used_pct:pct(v.mem_total_kb-v.mem_avail_kb,v.mem_total_kb),swap_used_pct:pct(v.swap_total_kb-v.swap_free_kb,v.swap_total_kb),disk_used_pct:pct(v.disk_used_kb,v.disk_total_kb)};
  samples.set(s.id,row);s.last=row;s.facts={host:v.host,kernel:v.kernel,cores:v.cores,os:v.os,model:v.model};s.error='';save();
  return row;
 }
 function importable(){
  const seen=new Set(),rows=[];
  for(const f of configFiles()){let raw;try{raw=fs.readFileSync(f,'utf8');}catch{continue;}
   for(const row of parseSSHConfig(raw))if(!seen.has(row.alias)){seen.add(row.alias);rows.push({...row,source:f,added:state.servers.some(s=>s.ssh_alias===row.alias||s.host===row.host&&s.user===row.user)});}}
  return rows;
 }
 function release(id){
  for(const [key,t] of terminals)if(t.server===id)closeTerminal(key);
  for(const [cancel,server] of openingShells)if(server===id)cancel();
  drop(id);
  pending.delete(id);
 }
 function change(p){
  const old=p.id?find(p.id):null;
  if(old&&old.revision!==undefined&&old.revision!==p.revision)throw Error('资料已更新，请重新打开');
  const host=text(p.host,255,'地址').replace(/^\[([^\]]+)\]$/,'$1'),user=text(p.user,80,'用户名'),port=Number(p.port),auth=p.auth;
  if(/[\s/@\\?#]/.test(host)||host.startsWith('-'))throw Error('请填写服务器的主机名或 IP');
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('端口无效');
  if(!['password','key','agent'].includes(auth))throw Error('请选择认证方式');
  const key_path=auth==='key'?text(p.key_path,1024,'密钥路径'):'';
  if(key_path&&(!path.isAbsolute(key_path)||key_path.startsWith('\\\\')))throw Error('请选择本机密钥文件');
  if(state.servers.some(s=>s!==old&&s.host===host&&s.user===user&&s.port===port))throw Error('这台服务器和用户已经在列表里');
  const same=old&&old.host===host&&old.port===port;
  const keep=same&&old.user===user&&old.auth===auth&&(old.key_path||'')===key_path&&!p.clear;
  const value=auth==='agent'?'':p.secret||'';
  if(typeof value!=='string'||value.length>8192)throw Error('凭据过长');
  if(auth==='password'&&!value&&!keep)throw Error('请填写此账号的 SSH 密码');
  const item={id:old?.id||crypto.randomUUID(),revision:crypto.randomUUID(),
   name:text(p.name||host,60,'名称'),host,user,port,auth,key_path,
   group:p.group?text(p.group,60,'分组'):'',notes:String(p.notes||'').slice(0,1200),
   fingerprint:same?old.fingerprint||'':'',probe:same&&old.probe||false};
  const prevKey=old&&(old.secretId||old.id);
  if(value){item.secretId=crypto.randomUUID();secret(item.secretId,value);}
  else if(keep&&old.secretId)item.secretId=old.secretId;
  else if(!keep&&old)item.secretId=crypto.randomUUID();
  const next={...state,servers:old?state.servers.map(s=>s===old?item:s):[...state.servers,item]};
  try{write(file,next);}catch(e){if(value)secret(item.secretId,null);throw e;}
  if(old){release(old.id);samples.delete(old.id);}
  state=next;
  if(prevKey&&prevKey!==item.secretId&&item.secretId)secret(prevKey,null);
  return {ok:true,server:pub(item)};
 }
 function remove(id){
  const s=find(id),next={...state,servers:state.servers.filter(x=>x!==s)};
  write(file,next);release(id);state=next;samples.delete(id);
  secret(s.secretId||s.id,null);fs.rmSync(imageFile(id),{force:true});
  return {ok:true};
 }
 async function connect(p){
  const s=find(p.id);
  if(p.trust){
   const check=pending.get(s.id);
   if(!check||check.key!==p.trust||check.row!==s||now()>check.expires||s.fingerprint)throw Error('本次确认已过期，请重新连接');
   s.fingerprint=check.key;
   try{save();}catch(e){s.fingerprint='';throw e;}
   pending.delete(s.id);
  }
  try{await open(s);return {ok:true,server:pub(s)};}
  catch(e){if(e.firstKey)return {ok:true,challenge:e.firstKey};throw e;}
 }
 function closeTerminal(key){const t=terminals.get(key);if(!t)return;terminals.delete(key);t.owner?.removeListener?.('destroyed',t.stop);try{t.stream.close();}catch{}const held=live.get(t.server);if(held)idle(t.server,held);}
 async function openTerminal(id,cols,rows,owner){
  const ticket=lifecycle,s=find(id);if(!live.get(id)?.readyNow)throw Error('请先连接服务器');
  const client=await open(s),key=crypto.randomUUID();assertServer(s,ticket);
  if(owner?.isDestroyed?.())throw Error('终端页面已关闭');
  const stream=await new Promise((resolve,reject)=>{
   let settled=false;
   const clear=()=>{openingShells.delete(cancel);owner?.removeListener?.('destroyed',ownerClosed);};
   const cancel=(reason='服务器连接已关闭')=>{if(settled)return;settled=true;clear();reject(Error(reason));};
   const ownerClosed=()=>cancel('终端页面已关闭');openingShells.set(cancel,id);owner?.once?.('destroyed',ownerClosed);
   const finish=(error,value)=>{if(settled){try{value?.close();}catch{}return;}settled=true;clear();error?reject(error):resolve(value);};
   try{client.shell({term:'xterm-256color',cols:cols||100,rows:rows||30},finish);}catch(error){finish(error);}
  });
  try{assertServer(s,ticket);if(owner?.isDestroyed?.())throw Error('终端页面已关闭');}catch(e){try{stream.close();}catch{}throw e;}
  const stop=()=>closeTerminal(key);terminals.set(key,{stream,server:id,owner,stop});owner?.once?.('destroyed',stop);
  const held=live.get(id);if(held)clearTimeout(held.idle);
  stream.on('data',d=>emit(owner,{type:'terminal',key,data:d.toString('utf8')}));
  stream.stderr?.on('data',d=>emit(owner,{type:'terminal',key,data:d.toString('utf8')}));
  stream.on('close',()=>{terminals.delete(key);owner?.removeListener?.('destroyed',stop);const held=live.get(id);if(held)idle(id,held);emit(owner,{type:'terminal_closed',key});});
  return {ok:true,key};
 }
 async function call(p={},owner){
  if(p.action?.startsWith('terminal_')&&p.action!=='terminal_open'&&terminals.get(p.key)?.owner!==owner)throw Error('终端已关闭');
  assertCurrent();
  switch(p.action){
   case 'list':return {ok:true,servers:state.servers.map(pub)};
   case 'importable':return {ok:true,items:importable()};
   case 'save':return change(p);
   case 'connect':return connect(p);
   case 'disconnect':release(find(p.id).id);return {ok:true};
   case 'status':{
    const s=find(p.id);
    if(!live.get(s.id)?.readyNow)throw Error('请先连接服务器');
    return {ok:true,sample:await sample(s)};
   }
   case 'remove':return remove(p.id);
   case 'image_data':return setImageData(p.id,p.data);
   case 'rename':return rename(p.id,p.name);
   case 'image_clear':find(p.id);fs.rmSync(imageFile(p.id),{force:true});return {ok:true,image:''};
   case 'terminal_open':return openTerminal(p.id,p.cols,p.rows,owner);
   case 'terminal_input':{const t=terminals.get(p.key);if(!t)throw Error('终端已关闭');t.stream.write(String(p.data||''));return {ok:true};}
   case 'terminal_resize':{const t=terminals.get(p.key);if(t)t.stream.setWindow(p.rows,p.cols,0,0);return {ok:true};}
   case 'terminal_close':closeTerminal(p.key);return {ok:true};
   default:throw Error('未知的 server 操作');
  }
 }
 function suspend(){lifecycle++;pending.clear();for(const cancel of [...openingShells.keys()])cancel();for(const key of [...terminals.keys()])closeTerminal(key);for(const id of [...live.keys()])drop(id);}
 return {call,suspend,close(){if(closed)return;closed=true;suspend();}};
}
module.exports={createServers,parseSSHConfig,PROBE};
