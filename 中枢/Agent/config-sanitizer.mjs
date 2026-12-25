// AI-NODE: hub.config-sanitizer | 脱敏脏配置同构克隆与二次零泄露审计器 | 中枢/Agent/config-sanitizer.mjs | center.map
// AI-CHAIN: hub.config-sanitizer -> hub.agent-bridge | 将日常脏配置结构无损克隆进隔离沙箱并强制剥离全部密钥与外网终点 | center | center.map
import fs from 'node:fs';
import path from 'node:path';

const LOOPBACK_HOSTS=new Set(['127.0.0.1','localhost','::1','[::1]']);
const SECRET_KEYS=new Set([
 'api_key','apikey','token','access_token','refresh_token','id_token','secret','client_secret',
 'password','cookie','cookies','session_cookie','session_cookies','authorization','x-api-key','x-goog-api-key',
]);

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

function collectSensitiveNeedles(node,needles,parentKey=''){
 if(node===null||node===undefined)return;
 if(typeof node==='string'){
  const val=node.trim();
  const key=parentKey.toLowerCase();
  if(!val)return;
  if(SECRET_KEYS.has(key)||key.includes('key')||key.includes('token')||key.includes('secret')||key.includes('password')||key.includes('cookie')){
   if(val.length>=8&&!/^sk-sandbox-sanitized-/i.test(val))needles.add(val);
  }
  if(key==='base_url'||key==='url'||key==='endpoint'||key==='proxy'){
   const host=extractHostname(val);
   if(host&&host.length>=4)needles.add(host);
  }
  if(key==='email'&&val.includes('@')&&val.length>=6)needles.add(val);
  for(const m of val.matchAll(/\bsk-[A-Za-z0-9_-]{8,}/g))needles.add(m[0]);
  for(const m of val.matchAll(/\bBearer\s+([A-Za-z0-9._~+/=-]{8,})/gi))needles.add(m[1]);
  return;
 }
 if(Array.isArray(node)){
  for(const item of node)collectSensitiveNeedles(item,needles,parentKey);
  return;
 }
 if(typeof node==='object'){
  for(const [k,v] of Object.entries(node)){
   collectSensitiveNeedles(v,needles,k);
  }
 }
}

function scrubHeaders(headers,counters){
 if(!headers||typeof headers!=='object'||Array.isArray(headers))return {};
 const out={};
 for(const [k,v] of Object.entries(headers)){
  const lk=k.toLowerCase();
  if(SECRET_KEYS.has(lk)||lk.includes('auth')||lk.includes('key')||lk.includes('token')||lk.includes('cookie')){
   if(counters)counters.secretsRedacted++;
   continue;
  }
  if(typeof v==='string'&&extractHostname(v)){
   if(counters)counters.urlsRewritten++;
   continue;
  }
  out[k]=v;
 }
 return out;
}

function sanitizeConnection(conn,index,gatewayOrigin,counters){
 if(!conn||typeof conn!=='object')return conn;
 const copy=structuredClone(conn);
 if(typeof copy.api_key==='string'&&copy.api_key.trim()){
  copy.api_key=`sk-sandbox-sanitized-${index+1}`;
  counters.secretsRedacted++;
 }
 if(Array.isArray(copy.api_key_history)&&copy.api_key_history.length){
  counters.secretsRedacted+=copy.api_key_history.length;
  copy.api_key_history=[];
 }
 if(typeof copy.base_url==='string'&&copy.base_url.trim()){
  copy.base_url=gatewayOrigin;
  counters.urlsRewritten++;
 }
 if(copy.headers)copy.headers=scrubHeaders(copy.headers,counters);
 if(copy.custom_headers)copy.custom_headers=scrubHeaders(copy.custom_headers,counters);
 // Strip any stray token/cookie fields while keeping id/preset/enabled/name/protocol metadata intact.
 for(const k of Object.keys(copy)){
  const lk=k.toLowerCase();
  if(lk!=='api_key'&&(SECRET_KEYS.has(lk)||lk.includes('token')||lk.includes('cookie')||lk.includes('secret')||lk.includes('password'))){
   delete copy[k];
   counters.secretsRedacted++;
  }
 }
 return copy;
}

export function sanitizeConfigObject(rawConfig,{gatewayOrigin='http://127.0.0.1:18080'}={}){
 if(!rawConfig||typeof rawConfig!=='object'||Array.isArray(rawConfig)){
  throw Error('待脱敏配置必须为 JSON 对象');
 }
 const needles=new Set();
 collectSensitiveNeedles(rawConfig,needles);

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
  if(typeof p.api_key==='string'&&p.api_key.trim()){
   p.api_key=`sk-sandbox-sanitized-profile-${counters.profiles}`;
   counters.secretsRedacted++;
  }
  if(typeof p.base_url==='string'&&p.base_url.trim()){
   p.base_url=gatewayOrigin;
   counters.urlsRewritten++;
  }
  if(p.headers)p.headers=scrubHeaders(p.headers,counters);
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
 if(typeof cloned.api_key==='string'&&cloned.api_key.trim()){
  cloned.api_key='sk-sandbox-sanitized-top';
  counters.secretsRedacted++;
 }
 if(typeof cloned.base_url==='string'&&cloned.base_url.trim()){
  cloned.base_url=gatewayOrigin;
  counters.urlsRewritten++;
 }
 if(cloned.official_account&&typeof cloned.official_account==='object')cloned.official_account={};
 if(cloned.account&&typeof cloned.account==='object')cloned.account={};
 if(cloned.proxy)delete cloned.proxy;
 if(cloned.http_proxy)delete cloned.http_proxy;
 if(cloned.https_proxy)delete cloned.https_proxy;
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
 }
 if(cloned.system_prompt&&typeof cloned.system_prompt==='string')cloned.system_prompt='';
 if(cloned.custom_prompts&&typeof cloned.custom_prompts==='object')cloned.custom_prompts={};
 if(cloned.prompts&&typeof cloned.prompts==='object')cloned.prompts={};

 // Secondary reverse-scan assertion: verify ZERO original secret / non-loopback host survives anywhere in output JSON.
 const serialized=JSON.stringify(cloned,null,2);
 assertNoSecretLeaks(serialized,needles);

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

export function assertNoSecretLeaks(serializedOrObj,needles=[]){
 const serialized=typeof serializedOrObj==='string'?serializedOrObj:JSON.stringify(serializedOrObj,null,2);
 const leaked=[];
 for(const needle of needles){
  if(needle&&serialized.includes(needle))leaked.push(String(needle).slice(0,4)+'***('+String(needle).length+')');
 }
 if(leaked.length){
  const err=new Error(`SANITIZER_LEAK_DETECTED: 检测到 ${leaked.length} 处敏感片段残留，已中止沙箱克隆`);
  err.code='SANITIZER_LEAK_DETECTED';
  err.leakedCount=leaked.length;
  throw err;
 }
 return true;
}

export function cloneSanitizedConfig(liveConfigPath,{gatewayOrigin='http://127.0.0.1:18080',outPath=null}={}){
 if(!liveConfigPath||!fs.existsSync(liveConfigPath)){
  throw Error('未找到可克隆的配置文件');
 }
 const raw=JSON.parse(fs.readFileSync(liveConfigPath,'utf8'));
 const result=sanitizeConfigObject(raw,{gatewayOrigin});
 if(outPath){
  fs.mkdirSync(path.dirname(outPath),{recursive:true});
  const tmp=`${outPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp,result.serialized,'utf8');
  fs.renameSync(tmp,outPath);
 }
 return {...result,outPath};
}
