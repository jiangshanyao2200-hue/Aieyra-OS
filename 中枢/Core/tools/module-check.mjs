// Development candidates only. The installed build and its signed receipt are never rewritten here.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import edition from '../../../核心/OS/Client/Desktop/host/edition.cjs';
import {collectFileStaticRefs,resolveStaticReference} from './stage-edition.mjs';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const editions=path.join(root,'中枢/Core/editions');
const registry=edition.loadRegistry(editions),recipe=edition.resolveEdition('research',editions);
const match=edition.buildModuleMatcher(editions);
const prefix='核心/OS/Program/settings/',desktop='核心/OS/Client/Desktop/ui/';
const sharedSettings=['settings.css','settings-extension.css','prompts.mjs'].map(file=>desktop+file);
const apiRoot='核心/OS/SDK/examples/';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function relative(file){
 const p=file.replaceAll('\\','/');
 if(!p||p.includes(':')||p.includes('\0')||p.startsWith('/')||p.split('/').some(n=>!n||n==='.'||n==='..'))throw Error('请输入工程内文件路径');
 return p;
}
function apiModule(file){
 const match=/^核心\/OS\/SDK\/examples\/([a-z0-9-]+)\/(adapter|manifest)\.json$/.exec(file);
 return match?'api/'+match[1]:null;
}
export function plan(changes){
 const direct=new Set(),affected=new Set();let assembly=false;
 for(const raw of changes){
  const file=relative(raw);
  if(file.startsWith(prefix)||sharedSettings.includes(file)){direct.add('settings');continue;}
  const adapter=apiModule(file);
  if(adapter){direct.add(adapter);continue;}
  const owner=match({source:{file}}).module;
  direct.add(owner||'core');assembly=true;
 }
 for(const id of direct)affected.add(id);
 // Reverse dependencies are included even if the recipe has not been topologically sorted.
 for(let previous=-1;previous!==affected.size;){
  previous=affected.size;
  for(const m of registry.modules)if(recipe.moduleSet.has(m.id)&&m.requires?.some(id=>affected.has(id)))affected.add(m.id);
 }
 return {direct:[...direct].sort(),affected:[...affected].sort(),assembly,
  entry:assembly?'中枢/Core/build.ps1':direct.has('settings')?'Aieyra OS.exe -module settings':'settings.adapters'};
}
const MAX_MODULE_INPUT_BYTES=4*1024*1024;
const MAX_CACHE_COMPRESSED_BYTES=16*1024*1024;
const MAX_CACHE_DECOMPRESSED_BYTES=32*1024*1024;

function readRegularBounded(location,maxBytes,label){
 const st=fs.lstatSync(location,{bigint:true});
 if(!st.isFile()||st.isSymbolicLink()||st.size>BigInt(maxBytes))throw Error(label);
 const flags=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0);
 const fd=fs.openSync(location,flags);
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.dev!==st.dev||fst.ino!==st.ino||fst.size>BigInt(maxBytes))throw Error(label);
  const buf=fs.readFileSync(fd);
  if(buf.length>maxBytes)throw Error(label);
  return buf;
 }finally{fs.closeSync(fd);}
}

function assertNoSymlinkSegments(baseDir,relPosix){
 let cur=path.resolve(baseDir);
 for(const seg of relPosix.split('/')){
  if(!seg)continue;
  cur=path.join(cur,seg);
  const st=fs.lstatSync(cur);
  if(st.isSymbolicLink())throw Error('模块输入不能经过符号链接 '+relPosix);
 }
 return cur;
}

export function candidate(id,base=root){
 const started=performance.now(),files={},imports={};
 function checked(file){
  const rel=relative(file);
  const location=assertNoSymlinkSegments(base,rel);
  const r=path.relative(fs.realpathSync(base),fs.realpathSync(location));
  if(r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))throw Error('文件超出模块');
  return readRegularBounded(location,MAX_MODULE_INPUT_BYTES,'模块输入无效 '+file);
 }
 let names;
 if(id==='settings'){
  names=[...fs.readdirSync(path.join(base,prefix)).filter(n=>/\.(mjs|css)$/.test(n)&&!n.endsWith('.test.mjs')).map(n=>prefix+n),...sharedSettings];
  if(!names.includes(prefix+'settings-controller.mjs'))throw Error('设置入口缺失');
 }else if(/^api\/[a-z0-9-]+$/.test(id)){
  const dir=apiRoot+id.slice(4)+'/';
  const m=JSON.parse(checked(dir+'manifest.json'));
  if(!m||typeof m!=='object'||Array.isArray(m)||m.kind!=='api'||m.entrypoints?.adapter!=='adapter.json')throw Error('仅支持已声明的 API 适配包');
  names=[dir+'manifest.json',dir+'adapter.json'];
 }else throw Error('需要整体装配');
 for(const file of names.sort()){
  const text=checked(file).toString('utf8');
  if(file.endsWith('.json'))JSON.parse(text);
  for(const ref of collectFileStaticRefs(file,text,{includeDynamic:true,onSyntaxError:e=>{throw e;}})){
   const dep=resolveStaticReference(file,ref,{linkRoutes:{},hasFile:n=>fs.statSync(path.resolve(base,n),{throwIfNoEntry:false})?.isFile(),hasDirectory:()=>false});
   if(!dep)continue;
   if(!dep.available)throw Error(file+' 缺少依赖 '+ref.raw);
   if(!names.includes(dep.to))imports[dep.to]=sha(checked(dep.to));
  }
  files[file]=text;
 }
 const receipt={schema:1,id,requires:registry.moduleMap.get(id)?.requires||[],imports,files};
 const bytes=gzipSync(JSON.stringify(receipt),{level:6});
 return {id,digest:sha(bytes),sources:names.length,imports:Object.keys(imports).length,size:bytes.length,ms:Math.round(performance.now()-started),bytes};
}
export function emit(bundle,out){
 const {bytes,...summary}=bundle;
 fs.mkdirSync(out,{recursive:true});
 const file=path.join(out,bundle.id.replaceAll('/','-')+'-'+bundle.digest+'.json.gz');
 let cached=false;
 if(fs.existsSync(file)){
  cached=true;
 }else{
  const temp=file+'.'+crypto.randomUUID()+'.tmp';
  try{
   const fd=fs.openSync(temp,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL,0o600);
   try{
    fs.writeFileSync(fd,bytes);
    fs.fsyncSync(fd);
   }finally{fs.closeSync(fd);}
   try{
    fs.linkSync(temp,file);
   }catch(error){
    if(error?.code==='EEXIST'){cached=true;}
    else{fs.renameSync(temp,file);}
   }
  }finally{
   if(fs.existsSync(temp))try{fs.unlinkSync(temp);}catch{}
  }
 }
 const check=readRegularBounded(file,MAX_CACHE_COMPRESSED_BYTES,'构建缓存校验失败');
 if(sha(check)!==bundle.digest)throw Error('构建缓存校验失败');
 let decoded;
 try{
  decoded=JSON.parse(gunzipSync(check,{maxOutputLength:MAX_CACHE_DECOMPRESSED_BYTES}));
 }catch{
  throw Error('构建缓存校验失败');
 }
 if(!decoded||typeof decoded!=='object'||Array.isArray(decoded)||decoded.id!==bundle.id)throw Error('构建缓存校验失败');
 return {...summary,cached};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [, ,out,...changes]=process.argv;
 if(!out||!changes.length)throw Error('node module-check.mjs <临时产物目录> <改动文件...>');
 const result=plan(changes);
 if(!result.assembly)result.bundles=result.direct.map(id=>emit(candidate(id),out));
 console.log(JSON.stringify(result));
}
