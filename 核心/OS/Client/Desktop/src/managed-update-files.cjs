// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; path; hash; BOOTSTRAP; LEGACY_BOOTSTRAP; protectedName; moduleExecutables; spreadsheetTheme; promptSidecar; moduleLayout; moduleSource; developmentLayout; developmentDocuments; protectedPath; publicConfig; promptResource; mediaResource; safeName; plainPath; fileHash; read; validateFiles; expandBootstrap; verifySigned; inventory; fileIdentity; inventoryAsync; sourceNames; same; compare; atomicJSON; requireSpace
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/managed-update-files.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Signed ASAR payloads are regular files on disk, even inside Electron.
const fs=process.versions.electron?require('original-fs'):require('node:fs');
const path=require('node:path'),crypto=require('node:crypto');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const BOOTSTRAP=Object.freeze({
 'Client/Desktop/update-bootstrap/cli.exe':'Aieyra CLI.exe',
 'Client/Desktop/update-bootstrap/LICENSE':'LICENSE',
 'Client/Desktop/update-bootstrap/create-launchers.ps1':'scripts/create-launchers.ps1',
 'Client/Desktop/update-bootstrap/CLI-README.md':'scripts/CLI-README.md'
});
// Read the original signed inventory after a full-package layout migration.
// New packages only produce BOOTSTRAP; legacy mappings grant no new targets.
const LEGACY_BOOTSTRAP=Object.freeze(Object.fromEntries(Object.entries(BOOTSTRAP).map(([source,destination])=>[source.replace(/^Client\//,''),destination])));
const protectedName=/(^|\/)(?:\.git|\.env(?:\..*)?|config\.json|auth\.json|companion-profile\.json|workspace-desktop|\.aieyra-updates|sessions|memory|Data)(\/|$)|\.(?:sqlite(?:3)?|db)(?:-(?:wal|shm|journal))?$/i;
const moduleExecutables=new Set(Object.values(require('../host/module-launchers.json')).map(name=>name+'.exe'));
const spreadsheetTheme='Program/official/workspace/node_modules/exceljs/lib/doc/data/theme1.json';
const {toolManualSidecar}=require('../../../Contracts/resources/prompts.cjs');
const promptSidecar=name=>toolManualSidecar(name)||/(?:^|\/)prompts\/.*\.(?:backup\.[a-f0-9]{64}|tmp\.[^/]+|write-lock|restore\.json)$/.test(name);
const moduleLayout=require('../../../Contracts/product-layout.json');
const declaredFiles=new Set([...moduleLayout.source_files,...moduleLayout.legacy_update_files]);
const moduleSource=name=>declaredFiles.has(name)||moduleLayout.source_trees.some(tree=>name.startsWith(tree+'/'));
const developmentLayout=require('../../../Contracts/development-documents.json');
const developmentDocuments=new Set([...developmentLayout.documents,...Object.keys(developmentLayout.templates)]);
// Special names are allowed only at their declared product locations. Never
// grant a nested private directory access because an ancestor is product code.
function protectedPath(name,directory=false){
 if(name!==spreadsheetTheme&&protectedName.test(name))return true;
 const parts=name.split('/');
 return parts.some((part,index)=>{
  const lower=part.toLowerCase(),prefix=parts.slice(0,index+1).join('/');
  if(lower==='history')return prefix!=='Agent/context/history'||!moduleLayout.source_trees.includes(prefix);
  if(lower==='cloud')return !developmentDocuments.has(name)&&!(prefix==='Link/cloud'&&(declaredFiles.has(name)||directory&&[...declaredFiles].some(file=>file.startsWith(name+'/'))));
  if(lower==='docs'||lower==='aidebug')return !developmentDocuments.has(name);
  return false;
 });
}
const publicConfig=new Set(['默认设置.json','模型目录.json','模型资料.json','OpenCode模型.json','终端配色.json','提示词索引.json','运行参数.json','official-baseline.json','release.pub.pem','release.json']);
const promptResource=name=>/^Prompt\/(?:Matrix\/(?:默认|运行协定|工具说明|辅助指令|记忆|连接检测|问候)\/.+\.txt|(?:Vaya|Cota|Nova|莹|潜意识)\/(?:[^/]+\/)*[^/]+\.txt|子代\/模板\/(?:提示词|Eyra会话|对话|看图|工作|群聊|群主持|群工具|附件未观察)\.txt)$/.test(name);
const mediaResource=/^(?:runtime\/media\/(?:runtime-manifest\.json|README\.txt|LICENSE|ffprobe\.exe|ffmpeg\.exe)|scripts\/(?:provision-media\.py|media-runtime\.lock\.json))$/;
function safeName(value){
 if(typeof value==='string'&&mediaResource.test(value))return value;
 if(typeof value!=='string'||!value||value.length>512||/[\\:\x00-\x1f\x7f]/.test(value)||value.startsWith('/')||protectedPath(value)||promptSidecar(value)||value.split('/').some(p=>!p||p==='.'||p==='..'||/[. ]$/.test(p)||/^(con|conin\$|conout\$|prn|aux|nul|com[0-9]|lpt[0-9])(?:\s*\.|\s*$)/i.test(p)))throw Error('更新文件路径无效或属于个人数据');
 if(!(value.startsWith('Config/')&&publicConfig.has(value.slice(7)))&&!promptResource(value)&&!moduleSource(value)&&!developmentDocuments.has(value)&&!moduleExecutables.has(value)&&!/^(Core\/|Desktop\/|Client\/Desktop\/|Aieyra (?:OS|CLI)\.exe$|README\.md$|LICENSE$|Control\/app\/(?:service\/|web\/|scripts\/|runtime\/python\/|config\/release-public\.pem$|LICENSE$)|Link\/app\/(?:link-core\/|runtime\/link\/aieyra-link\.exe$|LICENSE$)|runtime\/search\/|scripts\/(?:build\-provenance\.py|development\-docs\.py|build\-cli\.py|build\-linux\.py|build\-macos\.py|build\-module\-launchers\.ps1|check\-modules\.py|CLI\-README\.md|create\-launchers\.ps1|sync\-cli\-entry\.ps1|create\-module\-shortcuts\.ps1|export\-source\.py|install\-cli\.sh|install\-linux\.sh|link_product\.py|LINUX\-README\.md|package\-link\.py|package\-release\.py|plugins\.py|PLUGINS\.md|provision\-search\.py|public\-privacy\-policy\.json|public\-privacy\.py|PUBLIC\-README\.md|release\-metadata\.json|resources\.py|runtime\-files\.py|search\-runtime\.lock\.json|sign\-link\.cjs|smoke\-macos\.cjs|update\-model\-reference\.py|winres\.py)$)/.test(value))throw Error('更新路径不属于产品');return value;
}
function plainPath(root,name,missing=false){
 safeName(name);root=path.resolve(root);let current=root;
 if(fs.lstatSync(root).isSymbolicLink())throw Error('更新根目录不能是链接');
 for(const part of name.split('/')){current=path.join(current,part);try{const st=fs.lstatSync(current);if(st.isSymbolicLink()||st.isFile()&&st.nlink>1)throw Error('更新文件不能通过链接读写');}catch(e){if(e.code==='ENOENT'&&missing)return path.join(root,...name.split('/'));throw e;}}
 return current;
}
const OPEN_NOFOLLOW_RDONLY=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0);
function fileMeta(file){
 const st=fs.lstatSync(file,{bigint:true});
 if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)throw Error('更新目标须为没有链接的普通文件');
 const fd=fs.openSync(file,OPEN_NOFOLLOW_RDONLY);
 const h=crypto.createHash('sha256'),b=Buffer.allocUnsafe(1024*1024);
 let size=0;
 try{
  const opened=fs.fstatSync(fd,{bigint:true});
  if(!opened.isFile()||opened.nlink>1n||(st.ino!==0n&&(opened.dev!==st.dev||opened.ino!==st.ino)))throw Error('更新目标在核对期间已变化');
  let n;while((n=fs.readSync(fd,b,0,b.length,null))>0){size+=n;h.update(b.subarray(0,n));}
  const after=fs.lstatSync(file,{bigint:true});
  if(!after.isFile()||after.isSymbolicLink()||after.nlink>1n||(st.ino!==0n&&(after.dev!==st.dev||after.ino!==st.ino)))throw Error('更新目标在核对期间已变化');
  return {sha256:h.digest('hex'),size};
 }finally{fs.closeSync(fd);}
}
function fileHash(file){return fileMeta(file).sha256;}
function read(file,maximum=32*1024*1024){
 const st=fs.lstatSync(file,{bigint:true});
 if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>BigInt(maximum))throw Error('文件类型或大小不支持');
 const fd=fs.openSync(file,OPEN_NOFOLLOW_RDONLY);
 try{
  const opened=fs.fstatSync(fd,{bigint:true});
  if(!opened.isFile()||opened.nlink>1n||opened.size>BigInt(maximum)||(st.ino!==0n&&opened.ino!==0n&&(opened.dev!==st.dev||opened.ino!==st.ino)))throw Error('文件类型或大小不支持');
  const chunks=[];let total=0;const buf=Buffer.alloc(Math.min(65536,maximum+1));
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,maximum+1-total),null);
   if(!n)break;
   total+=n;
   if(total>maximum)throw Error('文件类型或大小不支持');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total);
 }finally{fs.closeSync(fd);}
}
function validateFiles(files){
 if(!files||typeof files!=='object'||Array.isArray(files)||Object.keys(files).length>10000)throw Error('文件清单无效');const seen=new Set();
 for(const [name,value]of Object.entries(files)){safeName(name);const lower=name.toLowerCase();if(seen.has(lower))throw Error('更新文件大小写冲突');seen.add(lower);if(!value||!/^[a-f0-9]{64}$/.test(value.sha256)||!Number.isSafeInteger(value.size)||value.size<0||value.size>1024**3)throw Error('文件摘要无效');}
 for(const name of seen){const parts=name.split('/');while(parts.length>1){parts.pop();if(seen.has(parts.join('/')))throw Error('更新文件与目录冲突');}}
 return files;
}
function expandBootstrap(p){
 if(p.bootstrap===undefined)return p;
 if(!Array.isArray(p.bootstrap)||p.bootstrap.length!==Object.keys(BOOTSTRAP).length)throw Error('启动补全清单无效');
 const seen=new Set(),files={...p.files},texts={...p.texts};
 for(const row of p.bootstrap){
  const destination=row&&(Object.hasOwn(BOOTSTRAP,row.source)?BOOTSTRAP[row.source]:Object.hasOwn(LEGACY_BOOTSTRAP,row.source)?LEGACY_BOOTSTRAP[row.source]:null);
  if(!row||!destination||destination!==row.destination||seen.has(row.destination)||Object.hasOwn(p.files,row.destination)||Object.keys(p.files).some(n=>n.toLowerCase()===row.destination.toLowerCase())||!same(row,p.files[row.source]))throw Error('启动补全映射或摘要无效');
  seen.add(row.destination);files[row.destination]={sha256:row.sha256,size:row.size};
  if(Object.hasOwn(texts,row.destination))throw Error('启动补全文本存在冲突');
  if(typeof texts[row.source]==='string'){
   if(Buffer.byteLength(texts[row.source])!==row.size||hash(Buffer.from(texts[row.source]))!==row.sha256)throw Error('启动补全文本摘要无效');
   texts[row.destination]=texts[row.source];
  }
 }
 validateFiles(files);return {...p,files,texts};
}
function verifySigned(envelope,key,kind){
 if(envelope?.algorithm!=='Ed25519'||typeof envelope.payload!=='string'||envelope.payload.length>24*1024*1024||typeof envelope.signature!=='string')throw Error('缺少签名发布信息');
 const data=Buffer.from(envelope.payload,'base64'),signature=Buffer.from(envelope.signature,'base64');if(data.toString('base64')!==envelope.payload||signature.length!==64||signature.toString('base64')!==envelope.signature||!crypto.verify(null,data,key,signature))throw Error('官方签名验证失败');const p=JSON.parse(data);
 if(!p||typeof p!=='object'||Array.isArray(p)||p.product!=='aieyra-os'||!Number.isSafeInteger(p.sequence)||p.sequence<1||!/^\d+\.\d+\.\d+$/.test(p.version))throw Error('发布身份不正确');
 if(kind==='baseline'){if(p.schema!=='aieyra-os-baseline-v1')throw Error('基线结构不兼容');validateFiles(p.files);return expandBootstrap(p);}
 else {if(p.channel!=='stable'||!Array.isArray(p.artifacts)||!p.artifacts.length||p.artifacts.length>12||!/^[a-z0-9][a-z0-9.-]{0,99}$/.test(p.id)||!Number.isFinite(Date.parse(p.publishedAt)))throw Error('发布清单无效');const names=new Set();for(const a of p.artifacts){if(!a||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,179}$/.test(a.name)||names.has(a.name.toLowerCase())||!Number.isSafeInteger(a.size)||a.size<1||a.size>2**31||!/^[a-f0-9]{64}$/.test(a.sha256))throw Error('下载清单无效');names.add(a.name.toLowerCase());}}
 if(p.sourceCommit!==undefined&&(typeof p.sourceCommit!=='string'||!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(p.sourceCommit)))throw Error('发布源码编号无效');
 return p;
}
function inventory(root,names){
 const files={};for(const name of [...new Set(names)].sort()){try{const file=plainPath(root,name);files[name]=fileMeta(file);}catch(e){if(e.code!=='ENOENT')throw e;}}
 return files;
}

const fileIdentity=st=>[st.dev,st.ino,st.size,st.mtimeNs,st.ctimeNs].join(':');

async function inventoryAsync(root,names,{cache,fresh=false,signal}={}){
 root=path.resolve(root);
 const paths=[...new Set(names)].sort(),results=new Array(paths.length),parents=new Map();
 const {lstat,open}=fs.promises;
 function checkDirectory(dir){
  if(!parents.has(dir))parents.set(dir,(async()=>{
   if(dir!==root)await checkDirectory(path.dirname(dir));
   const stat=await lstat(dir);
   if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('更新目录不能是链接或普通文件');
  })());
  return parents.get(dir);
 }
 async function identify(name){
  safeName(name);
  signal?.throwIfAborted();
  const file=path.join(root,...name.split('/'));
  try{
   await checkDirectory(path.dirname(file));
   const stat=await lstat(file,{bigint:true});
   if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink>1n)throw Error('更新目标须为没有链接的普通文件：'+name);
   const identity=fileIdentity(stat),saved=cache?.get(file);
   if(!fresh&&stat.ino!==0n&&saved?.identity===identity)return saved.meta;
   const handle=await open(file,OPEN_NOFOLLOW_RDONLY);
   try{
    const opened=await handle.stat({bigint:true});
    if(!opened.isFile()||opened.nlink>1n||fileIdentity(opened)!==identity)throw Error('核对期间文件已变化：'+name);
    const digest=crypto.createHash('sha256');
    const stream=handle.createReadStream({autoClose:false,highWaterMark:1024*1024,...(signal?{signal}:{})});
    for await(const data of stream)digest.update(data);
    const after=await lstat(file,{bigint:true});
    if(!after.isFile()||after.nlink>1n||fileIdentity(after)!==identity)throw Error('核对期间文件已变化：'+name);
    const meta={sha256:digest.digest('hex'),size:Number(stat.size)};
    if(cache&&stat.ino!==0n)cache.set(file,{identity,meta});
    return meta;
   }finally{await handle.close();}
  }catch(error){if(error.code!=='ENOENT')throw error;}
 }
 let index=0;
 const scan=async()=>{while(index<paths.length){const at=index++;results[at]=await identify(paths[at]);}};
 const workers=await Promise.allSettled([scan(),scan()]);
 const failed=workers.find(result=>result.status==='rejected');
 if(failed)throw failed.reason;
 return Object.fromEntries(paths.flatMap((name,at)=>results[at]?[[name,results[at]]]:[]));
}
function verifyPlainSegments(root,rel,expectFile){
 let cur=path.resolve(root);
 const parts=rel.split('/').filter(Boolean);
 for(let i=0;i<parts.length;i++){
  cur=path.join(cur,parts[i]);
  let st;
  try{st=fs.lstatSync(cur,{bigint:true});}catch(e){if(e.code==='ENOENT')return null;throw e;}
  if(st.isSymbolicLink())throw Error('产品目录内发现链接');
  const isLast=i===parts.length-1;
  if(!isLast&&!st.isDirectory())return null;
  if(isLast){
   if(expectFile){
    if(!st.isFile()||st.nlink>1n)throw Error('产品目录内发现链接');
   }else if(!st.isDirectory()){
    return null;
   }
  }
 }
 return cur;
}
function sourceNames(root){
 const resolvedRoot=path.resolve(root);
 const rootStat=fs.lstatSync(resolvedRoot,{bigint:true});
 if(rootStat.isSymbolicLink()||!rootStat.isDirectory())throw Error('产品目录内发现链接');
 const names=[];for(const prefix of new Set(['Core','Control/app/service','Control/app/web','Control/app/scripts','Link/app/link-core',...moduleLayout.source_trees])){
  const top=verifyPlainSegments(resolvedRoot,prefix,false);
  if(!top)continue;
  const visit=(dir)=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name),name=path.relative(resolvedRoot,file).split(path.sep).join('/');if(entry.isSymbolicLink())throw Error('产品目录内发现链接');if(protectedPath(name,entry.isDirectory())||promptSidecar(name)||name==='Config/official-baseline.json'||name.startsWith('Client/Desktop/node_modules/'))continue;if(entry.isDirectory()){const dst=fs.lstatSync(file,{bigint:true});if(dst.isSymbolicLink()||!dst.isDirectory())throw Error('产品目录内发现链接');visit(file);}else{safeName(name);names.push(name);}}};visit(top);
 }for(const name of declaredFiles){if(verifyPlainSegments(resolvedRoot,name,true)){safeName(name);names.push(name);}}return names;
}
function same(a,b){return a?.sha256===b?.sha256&&a?.size===b?.size;}
function compare(base,local,incoming){return [...new Set([...Object.keys(base),...Object.keys(local),...Object.keys(incoming)])].sort().map(name=>{safeName(name);const b=base[name],l=local[name],n=incoming[name];return {name,base:b||null,local:l||null,incoming:n||null,choice:same(l,n)?'local':same(l,b)?'incoming':same(n,b)?'local':'conflict'};});}
const TRANSIENT=new Set(['EPERM','EACCES','EBUSY','ETXTBSY']);
function waitTransient(attempt){
 const delay=Math.min(160,20*2**Math.max(0,attempt));
 try{if(typeof Atomics?.wait==='function'){Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,delay);return;}}catch{}
 const deadline=Date.now()+delay;while(Date.now()<deadline){}
}
function atomicJSON(file,value){
 if(typeof file!=='string'||!file.trim()||/[\x00-\x1f\x7f]/.test(file)||/^(?:[\\/]{2}|[\\/]\?\?(?:[\\/]|$))/.test(file)||file.replaceAll('\\','/').split('/').includes('..'))throw Error('更新目标路径无效');
 const resolved=path.resolve(file);
 const dir=path.dirname(resolved);
 const parts=[];
 for(let cur=dir;;cur=path.dirname(cur)){parts.push(cur);if(path.dirname(cur)===cur)break;}
 for(let i=parts.length-1;i>=0;i--){
  try{
   const st=fs.lstatSync(parts[i],{bigint:true});
   if(st.isSymbolicLink()||!st.isDirectory())throw Error('更新目标目录不能经过链接');
  }catch(err){if(err?.code==='ENOENT')break;throw err;}
 }
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const dirStat=fs.lstatSync(dir,{bigint:true});
 if(dirStat.isSymbolicLink()||!dirStat.isDirectory())throw Error('更新目标目录不能经过链接');
 const existing=fs.lstatSync(resolved,{bigint:true,throwIfNoEntry:false});
 if(existing&&(existing.isSymbolicLink()||!existing.isFile()||existing.nlink>1n))throw Error('更新目标须为没有链接的普通文件');
 const temp=resolved+'.'+crypto.randomUUID()+'.tmp';
 const bytes=Buffer.from(JSON.stringify(value,null,2),'utf8');
 let fd=null;
 try{
  fd=fs.openSync(temp,'wx',0o600);
  fs.writeFileSync(fd,bytes);
  fs.fsyncSync(fd);
  fs.closeSync(fd);fd=null;
  for(let attempt=0;;attempt++){
   try{fs.renameSync(temp,resolved);return;}
   catch(err){if(!TRANSIENT.has(String(err?.code||'').toUpperCase())||attempt>=4)throw err;waitTransient(attempt);}
  }
 }finally{
  if(fd!==null)try{fs.closeSync(fd);}catch{}
  try{fs.unlinkSync(temp);}catch(err){if(err?.code!=='ENOENT')throw err;}
 }
}
// Reserve space before downloads, expansion and replacement backups. A later
// disk change can still fail a write; the existing journal owns that recovery.
function requireSpace(directory,bytes){
 if(!Number.isSafeInteger(bytes)||bytes<0)throw Error('更新空间预算无效');
 let existing=path.resolve(directory);
 while(!fs.existsSync(existing)){const parent=path.dirname(existing);if(parent===existing)throw Error('无法找到更新磁盘');existing=parent;}
 let stats;try{stats=fs.statfsSync(existing,{bigint:true});}catch{throw Error('无法核对更新所需磁盘空间');}
 const available=BigInt(stats.bavail)*BigInt(stats.bsize),required=BigInt(bytes)+64n*1024n*1024n;
 if(available<required)throw Object.assign(Error('磁盘空间不足，请释放空间后继续原更新；当前程序和审阅记录已保留'),{code:'update_space',shortfall:Number(required-available)});
}
module.exports={diskFS:fs,BOOTSTRAP,hash,safeName,plainPath,fileMeta,fileHash,read,validateFiles,verifySigned,inventory,inventoryAsync,sourceNames,same,compare,atomicJSON,requireSpace,fileIdentity};
