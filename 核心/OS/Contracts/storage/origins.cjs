// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/storage/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: fs; file; normalized; read; relocate
// Impact: python -B scripts/code-atlas.py show Contracts/storage/origins.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path');
const {checkPath}=require('./ownership.cjs');
const file='.aieyra-origins.json',MAX_BYTES=8*1024*1024;
const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
function normalized(v,windows){
 const raw=windows?v.replaceAll('\\','/').toLowerCase():v;
 const unc=windows&&raw.startsWith('//');
 let clean=path.posix.normalize(raw);
 if(clean.length>1&&clean.endsWith('/')&&!/^[a-zA-Z]:\/$/u.test(clean))clean=clean.slice(0,-1);
 if(unc&&clean!=='/'&&!clean.startsWith('//'))clean='/'+clean;
 return clean;
}
function readBounded(target,st){
 const fd=fs.openSync(target,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const opened=fs.fstatSync(fd,{bigint:true});
  if(!opened.isFile()||opened.nlink>1n||opened.dev!==st.dev||opened.ino!==st.ino||opened.size>BigInt(MAX_BYTES))throw Error('Migration path mapping file changed');
  const chunks=[];let total=0;
  const buf=Buffer.allocUnsafe(65536);
  for(;;){
   const n=fs.readSync(fd,buf,0,buf.length,null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_BYTES)throw Error('Migration mapping exceeds limit');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total);
 }finally{fs.closeSync(fd);}
}
const DOC_KEYS=new Set(['schema','profile_id','mappings','identity_config']);
const MAP_KEYS=new Set(['from','to','directory','windows']);
function read(root,id){
 checkPath(root);
 const target=path.join(root,file);let st;try{st=fs.lstatSync(target,{bigint:true});}catch(e){if(e.code==='ENOENT')return {mappings:[],identityConfig:''};throw e;}
 if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>BigInt(MAX_BYTES)||key(fs.realpathSync(root))!==key(root))throw Error('Invalid migration path mapping file');
 const bytes=readBounded(target,st);
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(k=>!DOC_KEYS.has(k))||d.schema!==1||d.profile_id!==id||!Array.isArray(d.mappings)||d.mappings.length>10000)throw Error('Invalid migration path mapping');
 const seen=new Set();
 for(const m of d.mappings){
  if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!MAP_KEYS.has(k))||typeof m.from!=='string'||typeof m.to!=='string'||typeof m.directory!=='boolean'||typeof m.windows!=='boolean')throw Error('Invalid migration path mapping');
  if(/[\x00-\x1f\x7f]/u.test(m.from)||/[\x00-\x1f\x7f]/u.test(m.to)||/^[\\/]\?\?(?:[\\/]|$)/.test(m.from))throw Error('Invalid migration path mapping');
  const from=normalized(m.from,m.windows);
  if(!/^(\/|[a-zA-Z]:\/)/u.test(from)||from==='/'||/^[a-zA-Z]:\/$/u.test(from)||/[\x00-\x1f\x7f]/u.test(from)||!m.to||m.to==='.'&&!m.directory||m.to==='..'||m.to.startsWith('../')||m.to.startsWith('/')||m.to.endsWith('/')||/[\\:\x00-\x1f\x7f]/u.test(m.to)||path.posix.normalize(m.to)!==m.to||seen.has(from))throw Error('Invalid migration path mapping');
  seen.add(from);Object.freeze(m);
 }
 if(d.identity_config!==undefined&&d.identity_config!==''&&(typeof d.identity_config!=='string'||!d.mappings.some(m=>!m.directory&&m.to==='Config/config.json'&&normalized(m.from,m.windows)===normalized(d.identity_config,m.windows))))throw Error('Migration config identity has no matching origin');
 return Object.freeze({mappings:Object.freeze(d.mappings.sort((a,b)=>normalized(b.from,b.windows).length-normalized(a.from,a.windows).length)),identityConfig:d.identity_config||''});
}
function relocate(root,mappings,value){
 if(typeof value!=='string')return value;
 for(const m of mappings){
  const from=normalized(m.from,m.windows),v=normalized(value,m.windows);
  const base=path.join(root,...m.to.split('/'));
  if(v===from)return base;
  if(m.directory&&v.startsWith(from+'/')){
   const rawIn=m.windows?value.replaceAll('\\','/'):value;
   const unc=m.windows&&rawIn.startsWith('//');
   let raw=path.posix.normalize(rawIn);
   if(raw.length>1&&raw.endsWith('/')&&!/^[a-zA-Z]:\/$/u.test(raw))raw=raw.slice(0,-1);
   if(unc&&raw!=='/'&&!raw.startsWith('//'))raw='/'+raw;
   const parts=raw.split('/'),prefixParts=from.split('/');
   if(parts.length<=prefixParts.length)continue;
   const suffixParts=parts.slice(prefixParts.length),suffix=suffixParts.join('/');
   if(/[:\x00-\x1f\x7f]/.test(suffix)||(!m.windows&&suffix.includes('\\')))continue;
   const dest=path.join(base,...suffixParts);
   const rel=path.relative(path.resolve(base),path.resolve(dest));
   if(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))continue;
   return dest;
  }
 }
 return value;
}
module.exports={file,read,relocate};
