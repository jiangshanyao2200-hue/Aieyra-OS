// AI-NODE: hub.config-sanitizer | 脱敏脏配置同构克隆与二次零泄露审计器 | 中枢/Agent/config-sanitizer.mjs | center.map
// AI-CHAIN: hub.config-sanitizer -> hub.agent-bridge | 将日常脏配置结构无损克隆进隔离沙箱并强制剥离全部密钥与外网终点 | center | center.map
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { isLiveResearchProfile } from './shell-client.mjs';

const LOOPBACK_HOSTS=new Set(['127.0.0.1','localhost','::1','[::1]']);
const SECRET_KEYS=new Set([
 'api_key','apikey','token','access_token','refresh_token','id_token','secret','client_secret',
 'password','cookie','cookies','session_cookie','session_cookies','authorization','x-api-key','x-goog-api-key',
]);
const ENDPOINT_KEYS=new Set(['base_url','url','endpoint']);
const PROXY_KEYS=new Set([
 'proxy','http_proxy','https_proxy','all_proxy','socks_proxy','socks5_proxy',
 'proxy_url','proxy_server','httpproxy','httpsproxy','allproxy','socksproxy','socks5proxy','proxyurl','proxyserver',
]);
const NON_SECRET_TOKEN_COUNT_KEY=/^(?:max|min|input|output|prompt|completion|cached|reasoning|total|context|target|budget)[_-].*tokens?$|^tokens?_(?:limit|budget|count|window|per_minute|used)$/;
const SECRET_KEY_SUFFIX=/(?:api|auth|access|secret|private|signing|master|encryption|client|service|bearer|session)[_-]?key$/i;

function isSecretKeyName(key){
 const lk=String(key||'').toLowerCase();
 if(!lk||NON_SECRET_TOKEN_COUNT_KEY.test(lk))return false;
 return SECRET_KEYS.has(lk)||SECRET_KEY_SUFFIX.test(lk)||lk.includes('token')||lk.includes('cookie')||lk.includes('secret')||lk.includes('password')||lk.includes('passwd')||lk.includes('passphrase')||lk.includes('credential')||lk==='proxy-authorization'||lk==='proxy_authorization'||lk==='x-auth'||lk==='x_auth'||lk==='auth_header'||lk==='authheader';
}

function isHeadersKeyName(lk){
 return lk==='headers'||lk==='custom_headers'||lk==='extra_headers'||lk==='default_headers'||lk==='request_headers'||lk==='http_headers'||lk.endsWith('_headers')||(lk.endsWith('headers')&&lk.length<=24);
}

function isStraySecretField(key,value){
 const lk=String(key||'').toLowerCase();
 if(lk==='api_key')return false;
 if(typeof value==='number'||typeof value==='boolean'||value===null||value===undefined)return false;
 return isSecretKeyName(lk);
}

function isCaseInsensitiveNeedle(needle){
 const s=String(needle||'');
 return s.includes('@')||/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$/i.test(s);
}

const INLINE_URL_RE=/[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>()[\]{}]+/gi;

function containsEmbeddedSecret(text){
 return /\bsk-[A-Za-z0-9_-]{8,}/.test(text)||
  /\bAIza[0-9A-Za-z_-]{30,}/.test(text)||
  /\bgh[pousr]_[A-Za-z0-9]{16,}/.test(text)||
  /\bgithub_pat_[A-Za-z0-9_]{20,}/.test(text)||
  /\bAKIA[0-9A-Z]{16}\b/.test(text)||
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/i.test(text)||
  /\bBasic\s+[A-Za-z0-9+/=]{8,}/i.test(text)||
  /-----BEGIN [^-]*PRIVATE KEY-----/i.test(text)||
  /[a-z][a-z0-9+.-]*:\/\/[^\s/@]+@/i.test(text);
}

const SENSITIVE_QUERY_KEYS=/^(?:key|api[_-]?key|x-(?:goog-)?api-key|token|access[_-]?token|refresh[_-]?token|id[_-]?token|secret|client[_-]?secret|password|auth)$/i;

function extractUrlSecretNeedles(rawUrl,needles,ciNeedles){
 try{
  const u=new URL(String(rawUrl||'').trim());
  if(u.password){
   needles.add(decodeURIComponent(u.password));
   needles.add(u.password);
  }
  if(u.username&&!u.password&&u.username.length>=8){
   needles.add(decodeURIComponent(u.username));
   needles.add(u.username);
  }
  for(const [k,v] of u.searchParams.entries()){
   if(SENSITIVE_QUERY_KEYS.test(k)&&v&&v.length>=8){
    needles.add(v);
   }
  }
  const host=u.hostname.toLowerCase();
  if(host&&!LOOPBACK_HOSTS.has(host)&&host.length>=4){
   needles.add(host);
   if(ciNeedles)ciNeedles.add(host);
  }
 }catch{}
}

function scrubInlineUrls(text,gatewayOrigin,counters){
 if(typeof text!=='string'||!text.includes('://'))return text;
 return text.replace(INLINE_URL_RE,match=>scrubUrlString(match,gatewayOrigin,counters));
}

function scrubUrlString(rawUrl,gatewayOrigin,counters){
 let gwOrigin='';
 try{gwOrigin=new URL(String(gatewayOrigin||'').trim()).origin;}catch{}
 try{
  const u=new URL(String(rawUrl||'').trim());
  let changed=false;
  if(u.username||u.password){u.username='';u.password='';changed=true;if(counters)counters.secretsRedacted++;}
  for(const k of [...u.searchParams.keys()]){
   if(SENSITIVE_QUERY_KEYS.test(k)){u.searchParams.delete(k);changed=true;if(counters)counters.secretsRedacted++;}
  }
  const host=u.hostname.toLowerCase();
  if(host&&!LOOPBACK_HOSTS.has(host)){
   if(counters)counters.urlsRewritten++;
   return gatewayOrigin;
  }
  if(host&&LOOPBACK_HOSTS.has(host)&&gwOrigin&&/^(?:https?|wss?):$/.test(u.protocol)&&u.origin!==gwOrigin){
   if(counters)counters.urlsRewritten++;
   return gatewayOrigin;
  }
  return changed?u.toString():rawUrl;
 }catch{
  const s=String(rawUrl||'');
  if(s.includes('://')){
   if(counters){
    if(/@/.test(s))counters.secretsRedacted++;
    counters.urlsRewritten++;
   }
   return gatewayOrigin;
  }
  return rawUrl;
 }
}

function extractHostname(rawUrl){
 try{
  const u=new URL(String(rawUrl||'').trim());
  const host=u.hostname.toLowerCase();
  if(!host||LOOPBACK_HOSTS.has(host))return '';
  return host;
 }catch{
  return '';
 }
}

function collectSensitiveNeedles(node,needles,parentKey='',ciNeedles=null,depth=0,inSecretSubtree=false){
 if(depth>24)throw Error('配置嵌套深度超过 24 层，已中止脱敏克隆');
 if(node===null||node===undefined)return;
 if(typeof node==='string'){
  const val=node.trim();
  const key=parentKey.toLowerCase();
  if(!val)return;
  if(inSecretSubtree||isSecretKeyName(key)){
   if(val.length>=8&&!/^sk-sandbox-sanitized-/i.test(val))needles.add(val);
  }
  if(ENDPOINT_KEYS.has(key)||PROXY_KEYS.has(key)){
   extractUrlSecretNeedles(val,needles,ciNeedles);
  }
  if(val.includes('://')){
   for(const m of val.matchAll(INLINE_URL_RE))extractUrlSecretNeedles(m[0],needles,ciNeedles);
  }
  if(key==='email'&&val.includes('@')&&val.length>=6){
   needles.add(val);
   if(ciNeedles)ciNeedles.add(val);
  }
  for(const m of val.matchAll(/\bsk-[A-Za-z0-9_-]{8,}/g))needles.add(m[0]);
  for(const m of val.matchAll(/\bAIza[0-9A-Za-z_-]{30,}/g))needles.add(m[0]);
  for(const m of val.matchAll(/\bgh[pousr]_[A-Za-z0-9]{16,}/g))needles.add(m[0]);
  for(const m of val.matchAll(/\bgithub_pat_[A-Za-z0-9_]{20,}/g))needles.add(m[0]);
  for(const m of val.matchAll(/\bAKIA[0-9A-Z]{16}\b/g))needles.add(m[0]);
  for(const m of val.matchAll(/\bBearer\s+([A-Za-z0-9._~+/=-]{8,})/gi))needles.add(m[1]);
  for(const m of val.matchAll(/\bBasic\s+([A-Za-z0-9+/=]{8,})/gi))needles.add(m[1]);
  if(/-----BEGIN [^-]*PRIVATE KEY-----/i.test(val))needles.add(val);
  return;
 }
 if(Array.isArray(node)){
  for(const item of node)collectSensitiveNeedles(item,needles,parentKey,ciNeedles,depth+1,inSecretSubtree);
  return;
 }
 if(typeof node==='object'){
  for(const [k,v] of Object.entries(node)){
   collectSensitiveNeedles(v,needles,k,ciNeedles,depth+1,inSecretSubtree||isSecretKeyName(k));
  }
 }
}

function scrubHeaders(headers,counters){
 if(!headers||typeof headers!=='object'||Array.isArray(headers))return {};
 const out={};
 for(const [k,v] of Object.entries(headers)){
  const lk=k.toLowerCase();
  if(isSecretKeyName(lk)||lk.includes('auth')||lk.includes('key')||lk.includes('token')||lk.includes('cookie')||lk.includes('secret')||lk.includes('password')){
   if(counters)counters.secretsRedacted++;
   continue;
  }
  const vals=Array.isArray(v)?v:[v];
  if(vals.some(item=>typeof item==='string'&&containsEmbeddedSecret(item))){
   if(counters)counters.secretsRedacted++;
   continue;
  }
  if(vals.some(item=>typeof item==='string'&&(extractHostname(item)||INLINE_URL_RE.test(item)))){
   INLINE_URL_RE.lastIndex=0;
   if(counters)counters.urlsRewritten++;
   continue;
  }
  out[k]=v;
 }
 return out;
}

function scrubEndpointsAndProxies(obj,gatewayOrigin,counters){
 for(const k of Object.keys(obj)){
  const lk=k.toLowerCase();
  if(ENDPOINT_KEYS.has(lk)&&typeof obj[k]==='string'&&obj[k].trim()){
   obj[k]=gatewayOrigin;
   counters.urlsRewritten++;
   continue;
  }
  if(PROXY_KEYS.has(lk)){
   if(obj[k])counters.urlsRewritten++;
   delete obj[k];
  }
 }
}

function scrubStraySecrets(obj,counters){
 for(const k of Object.keys(obj)){
  if(isStraySecretField(k,obj[k])){
   delete obj[k];
   counters.secretsRedacted++;
  }
 }
}

function sanitizeConnection(conn,index,gatewayOrigin,counters){
 if(!conn||typeof conn!=='object')return conn;
 const copy=structuredClone(conn);
 if(typeof copy.api_key==='string'&&copy.api_key.trim()){
  copy.api_key=`sk-sandbox-sanitized-${index+1}`;
  counters.secretsRedacted++;
 }else if(copy.api_key&&typeof copy.api_key==='object'){
  copy.api_key=`sk-sandbox-sanitized-${index+1}`;
  counters.secretsRedacted++;
 }
 if(Array.isArray(copy.api_key_history)&&copy.api_key_history.length){
  counters.secretsRedacted+=copy.api_key_history.length;
  copy.api_key_history=[];
 }
 scrubEndpointsAndProxies(copy,gatewayOrigin,counters);
 for(const k of Object.keys(copy)){
  if(isHeadersKeyName(k.toLowerCase())&&copy[k]&&typeof copy[k]==='object'){
   copy[k]=scrubHeaders(copy[k],counters);
  }
 }
 // Strip any stray token/cookie fields while keeping id/preset/enabled/name/protocol metadata intact.
 scrubStraySecrets(copy,counters);
 return copy;
}

function scrubNested(node,gatewayOrigin,counters,depth=0){
 if(!node||typeof node!=='object')return;
 if(depth>24)throw Error('配置嵌套深度超过 24 层，已中止脱敏克隆');
 if(Array.isArray(node)){
  for(let i=0;i<node.length;i++){
   const item=node[i];
   if(typeof item==='string'){
    if(containsEmbeddedSecret(item)){node[i]='[REDACTED]';counters.secretsRedacted++;}
    else if(item.includes('://')){node[i]=scrubInlineUrls(item,gatewayOrigin,counters);}
   }else{
    scrubNested(item,gatewayOrigin,counters,depth+1);
   }
  }
  return;
 }
 for(const k of Object.keys(node)){
  const lk=k.toLowerCase();
  const v=node[k];
  if(lk==='api_key'&&typeof v==='string'&&/^sk-sandbox-sanitized-/i.test(v))continue;
  if(lk==='api_key'&&((typeof v==='string'&&v.trim())||(v&&typeof v==='object'))){
   node[k]='sk-sandbox-sanitized-nested';
   counters.secretsRedacted++;
   continue;
  }
  if(isStraySecretField(k,v)){
   delete node[k];
   counters.secretsRedacted++;
   continue;
  }
  if(PROXY_KEYS.has(lk)){
   if(v)counters.urlsRewritten++;
   delete node[k];
   continue;
  }
  if(ENDPOINT_KEYS.has(lk)&&typeof v==='string'&&v.trim()){
   node[k]=scrubUrlString(v,gatewayOrigin,counters);
   if(node[k]!==gatewayOrigin&&extractHostname(v)){node[k]=gatewayOrigin;counters.urlsRewritten++;}
   continue;
  }
  if(isHeadersKeyName(lk)&&v&&typeof v==='object'){
   node[k]=scrubHeaders(v,counters);
   continue;
  }
  if(lk==='email'&&typeof v==='string'&&v.includes('@')){
   node[k]='';
   counters.secretsRedacted++;
   continue;
  }
  if(typeof v==='string'){
   if(containsEmbeddedSecret(v)){node[k]='[REDACTED]';counters.secretsRedacted++;}
   else if(v.includes('://')){node[k]=scrubInlineUrls(v,gatewayOrigin,counters);}
  }else if(v&&typeof v==='object'){
   scrubNested(v,gatewayOrigin,counters,depth+1);
  }
 }
}

export function sanitizeConfigObject(rawConfig,{gatewayOrigin='http://127.0.0.1:18080'}={}){
 if(!rawConfig||typeof rawConfig!=='object'||Array.isArray(rawConfig)){
  throw Error('待脱敏配置必须为 JSON 对象');
 }
 gatewayOrigin=assertLoopbackGatewayOrigin(gatewayOrigin);
 const needles=new Set();
 const ciNeedles=new Set();
 collectSensitiveNeedles(rawConfig,needles,'',ciNeedles);

 const cloned=structuredClone(rawConfig);
 const counters={secretsRedacted:0,urlsRewritten:0,connections:0,profiles:0};
 let connIndex=0;

 for(const listKey of ['provider_connections','user_connections','api_connections']){
  if(Array.isArray(cloned[listKey])){
   cloned[listKey]=cloned[listKey].map(c=>sanitizeConnection(c,connIndex++,gatewayOrigin,counters));
   counters.connections+=cloned[listKey].length;
  }else if(cloned[listKey]&&typeof cloned[listKey]==='object'){
   for(const [k,v] of Object.entries(cloned[listKey])){
    cloned[listKey][k]=sanitizeConnection(v,connIndex++,gatewayOrigin,counters);
    counters.connections++;
   }
  }
 }

 // Preserve api_profiles structure & dirty parameters verbatim, only rewriting secrets/base_url on profile overrides.
 const sanitizeProfile=p=>{
  if(!p||typeof p!=='object')return p;
  counters.profiles++;
  if((typeof p.api_key==='string'&&p.api_key.trim())||(p.api_key&&typeof p.api_key==='object')){
   p.api_key=`sk-sandbox-sanitized-profile-${counters.profiles}`;
   counters.secretsRedacted++;
  }
  if(Array.isArray(p.api_key_history)&&p.api_key_history.length){
   counters.secretsRedacted+=p.api_key_history.length;
   p.api_key_history=[];
  }
  scrubEndpointsAndProxies(p,gatewayOrigin,counters);
  for(const k of Object.keys(p)){
   if(isHeadersKeyName(k.toLowerCase())&&p[k]&&typeof p[k]==='object')p[k]=scrubHeaders(p[k],counters);
  }
  scrubStraySecrets(p,counters);
  return p;
 };
 if(Array.isArray(cloned.api_profiles)){
  cloned.api_profiles=cloned.api_profiles.map(sanitizeProfile);
 }else if(cloned.api_profiles&&typeof cloned.api_profiles==='object'){
  for(const [k,v] of Object.entries(cloned.api_profiles)){
   cloned.api_profiles[k]=sanitizeProfile(v);
  }
 }

 // Scrub top-level legacy credentials, external endpoints, account tokens, personal info & media blobs.
 if((typeof cloned.api_key==='string'&&cloned.api_key.trim())||(cloned.api_key&&typeof cloned.api_key==='object')){
  cloned.api_key='sk-sandbox-sanitized-top';
  counters.secretsRedacted++;
 }
 if(Array.isArray(cloned.api_key_history)&&cloned.api_key_history.length){
  counters.secretsRedacted+=cloned.api_key_history.length;
  cloned.api_key_history=[];
 }
 scrubEndpointsAndProxies(cloned,gatewayOrigin,counters);
 for(const k of Object.keys(cloned)){
  if(isHeadersKeyName(k.toLowerCase())&&cloned[k]&&typeof cloned[k]==='object')cloned[k]=scrubHeaders(cloned[k],counters);
 }
 scrubStraySecrets(cloned,counters);
 if(cloned.official_account&&typeof cloned.official_account==='object')cloned.official_account={};
 if(cloned.account&&typeof cloned.account==='object')cloned.account={};
 if(typeof cloned.user_name==='string')cloned.user_name='SandboxUser';
 if(typeof cloned.email==='string')cloned.email='';
 if(typeof cloned.background==='string'&&cloned.background.length>128)cloned.background='';
 if(typeof cloned.avatar==='string'&&cloned.avatar.length>128)cloned.avatar='';
 if(typeof cloned.eyraAvatar==='string'&&cloned.eyraAvatar.length>128)cloned.eyraAvatar='';
 if(cloned.profile&&typeof cloned.profile==='object'){
  if(typeof cloned.profile.name==='string')cloned.profile.name='SandboxUser';
  if(typeof cloned.profile.email==='string')cloned.profile.email='';
  if(typeof cloned.profile.avatar==='string'&&cloned.profile.avatar.length>128)cloned.profile.avatar='';
  if(typeof cloned.profile.background==='string'&&cloned.profile.background.length>128)cloned.profile.background='';
  scrubEndpointsAndProxies(cloned.profile,gatewayOrigin,counters);
  scrubStraySecrets(cloned.profile,counters);
 }
 if(cloned.system_prompt&&typeof cloned.system_prompt==='string')cloned.system_prompt='';
 if(cloned.custom_prompts&&typeof cloned.custom_prompts==='object')cloned.custom_prompts={};
 if(cloned.prompts&&typeof cloned.prompts==='object')cloned.prompts={};

 // Recursive pass over all remaining nested sections (mcp_servers, matrix, auth, extra_body, etc.).
 scrubNested(cloned,gatewayOrigin,counters,0);

 // Secondary reverse-scan assertion: verify ZERO original secret / non-loopback host survives anywhere in output JSON.
 const serialized=JSON.stringify(cloned,null,2);
 assertNoSecretLeaks(serialized,needles,{caseInsensitiveNeedles:ciNeedles,obj:cloned});

 return {
  ok:true,
  config:cloned,
  serialized,
  stats:{
   ...counters,
   redacted_keys:counters.secretsRedacted,
   needlesChecked:needles.size,
   zeroLeakVerified:true,
  },
 };
}

function collectLeafStrings(node,out,depth=0){
 if(node===null||node===undefined||depth>32)return;
 if(typeof node==='string'){if(node)out.push(node);return;}
 if(Array.isArray(node)){for(const item of node)collectLeafStrings(item,out,depth+1);return;}
 if(typeof node==='object'){for(const v of Object.values(node))collectLeafStrings(v,out,depth+1);}
}

export function assertNoSecretLeaks(serializedOrObj,needles=[],{caseInsensitiveNeedles=null,obj=null}={}){
 const serialized=typeof serializedOrObj==='string'?serializedOrObj:JSON.stringify(serializedOrObj,null,2);
 const lower=serialized.toLowerCase();
 const ciSet=caseInsensitiveNeedles?new Set(caseInsensitiveNeedles):null;
 const leaves=[];
 const tree=obj||(typeof serializedOrObj==='object'&&serializedOrObj!==null?serializedOrObj:null);
 if(tree)collectLeafStrings(tree,leaves,0);
 const lowerLeaves=leaves.map(s=>s.toLowerCase());
 const leaked=[];
 for(const needle of needles){
  if(!needle)continue;
  const str=String(needle);
  const jsonEscaped=JSON.stringify(str).slice(1,-1);
  const ci=isCaseInsensitiveNeedle(str)||Boolean(ciSet&&ciSet.has(str));
  const hitRaw=serialized.includes(str)||serialized.includes(jsonEscaped)||leaves.some(s=>s.includes(str));
  const hitCI=ci&&(lower.includes(str.toLowerCase())||lower.includes(jsonEscaped.toLowerCase())||lowerLeaves.some(s=>s.includes(str.toLowerCase())));
  if(hitRaw||hitCI)leaked.push(str.slice(0,4)+'***('+str.length+')');
 }
 if(leaked.length){
  const err=new Error(`SANITIZER_LEAK_DETECTED: 检测到 ${leaked.length} 处敏感片段残留，已中止沙箱克隆`);
  err.code='SANITIZER_LEAK_DETECTED';
  err.leakedCount=leaked.length;
  throw err;
 }
 return true;
}

function assertLoopbackGatewayOrigin(rawOrigin){
 let u;
 try{u=new URL(String(rawOrigin||'').trim());}catch{throw Error('gatewayOrigin 格式无效');}
 if(u.protocol!=='http:'||u.username||u.password||!LOOPBACK_HOSTS.has(u.hostname.toLowerCase())){
  throw Error('gatewayOrigin 必须为无凭据的本地 http:// 回环地址');
 }
 return u.origin;
}

function assertOrdinaryLocalAncestors(targetPath){
 if(typeof targetPath!=='string'||!targetPath||/[\x00-\x1f\x7f]/.test(targetPath)||/^[\\/]{2}/.test(targetPath)||/^[\\/]\?\?[\\/]/.test(targetPath)){
  throw Error('配置路径无效');
 }
 const resolved=path.resolve(targetPath);
 const {root}=path.parse(resolved);
 let cur=root;
 for(const seg of resolved.slice(root.length).split(/[\\/]+/).filter(Boolean)){
  cur=path.join(cur,seg);
  try{
   const st=fs.lstatSync(cur,{bigint:true});
   if(st.isSymbolicLink())throw Error('配置路径包含符号链接或重定向');
  }catch(e){
   if(e?.code==='ENOENT')break;
   throw e;
  }
 }
}

function readBoundedConfigJson(filePath,maxBytes=16*1024*1024){
 assertOrdinaryLocalAncestors(filePath);
 const lst=fs.lstatSync(filePath,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes)){
  throw Error('待克隆配置文件必须是最多 16 MiB 的普通文件');
 }
 const fd=fs.openSync(filePath,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.dev!==lst.dev||fst.ino!==lst.ino||fst.size>BigInt(maxBytes)){
   throw Error('待克隆配置文件身份异常');
  }
  const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,Number(fst.size)+1));
  let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)throw Error('待克隆配置文件超过 16 MiB 上限');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
 }finally{fs.closeSync(fd);}
}

export function cloneSanitizedConfig(liveConfigPath,{gatewayOrigin='http://127.0.0.1:18080',outPath=null}={}){
 if(!liveConfigPath||!fs.existsSync(liveConfigPath)){
  throw Error('未找到可克隆的配置文件');
 }
 const safeOrigin=assertLoopbackGatewayOrigin(gatewayOrigin);
 const raw=readBoundedConfigJson(liveConfigPath);
 const result=sanitizeConfigObject(raw,{gatewayOrigin:safeOrigin});
 if(outPath){
  if(isLiveResearchProfile(outPath)){
   throw Error('安全护栏：禁止将脱敏沙箱配置写入在线日常资料目录');
  }
  assertOrdinaryLocalAncestors(outPath);
  try{
   const ost=fs.lstatSync(outPath,{bigint:true});
   if(ost.isSymbolicLink()||!ost.isFile()||ost.nlink>1n)throw Error('目标输出路径不可为符号链接或硬链接');
  }catch(e){
   if(e?.code!=='ENOENT')throw e;
  }
  fs.mkdirSync(path.dirname(outPath),{recursive:true});
  const tmp=`${outPath}.${process.pid}.${randomUUID().slice(0,8)}.tmp`;
  let fd=null,renamed=false;
  try{
   fd=fs.openSync(tmp,'wx',0o600);
   fs.writeFileSync(fd,result.serialized,'utf8');
   fs.fsyncSync(fd);
   fs.closeSync(fd);fd=null;
   fs.renameSync(tmp,outPath);renamed=true;
  }finally{
   if(fd!==null){try{fs.closeSync(fd);}catch{}}
   if(!renamed){try{fs.unlinkSync(tmp);}catch{}}
  }
 }
 return {...result,outPath};
}
