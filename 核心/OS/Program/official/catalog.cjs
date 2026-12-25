// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Program/official/AGENTS.md | ring 3
// Chains: native program admission -> verify installed bytes and working source
// Regions: fs; programs; find; verify; navigationSource
// Impact: python -B scripts/code-atlas.py show Program/official/catalog.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Navigation and discovery are projected from the owning program packages.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
// Entry code with a host-owned handoff. The style watcher handles the declared UI sheets.
const liveEntries=Object.freeze({servers:Object.freeze(['desktop.cjs','service.cjs'])});
function workingFile(root,name,limit=64*1024*1024){
 const filename=path.join(root,...name.split('/'));
 const info=fs.lstatSync(filename);
 if(path.relative(filename,fs.realpathSync.native(filename))||!info.isFile()||info.nlink!==1||info.size>limit)throw Error('程序源码文件类型或大小不符：'+name);
 const bytes=fs.readFileSync(filename);
 if(bytes.length>limit)throw Error('程序源码超过大小限制：'+name);
 return bytes;
}
const programs=Object.freeze(require('./catalog.json').map(folder=>{
 const root=path.join(__dirname,folder),manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const definition=JSON.parse(fs.readFileSync(path.join(root,manifest.entrypoints.program),'utf8'));
 if(manifest.id!=='aieyra.'+folder||definition.desktop.native!==folder)throw Error('官方程序身份与目录不一致');
 const {navigation}=definition.desktop;
 return Object.freeze({id:folder,packageID:manifest.id,title:manifest.name,summary:manifest.summary,order:navigation.order,tab:navigation.tab,host:navigation.host,
  ...(navigation.host==='surface'?{page:'../../Program/official/'+folder+'/'+definition.desktop.entry}:{}),
  ...(navigation.background?{background:navigation.background}:{}),root,manifest,definition,liveFiles:liveEntries[folder]??[]});
}));
const find=key=>programs.find(row=>row.id===key||row.packageID===key);
function verify(item,files,{development=false,capture=false}={}){
 const own=find(item?.manifest?.id);
 if(!own||item.origin!=='official'||item.manifest.kind!=='program'||item.enabled===false)throw Error('原生程序需要已启用且宿主认可的官方包');
 const expected=own.manifest,compatible=require('./compatibility.json')[item.manifest.id]?.find(row=>row.digest===item.digest);
 const entries=own.liveFiles;
 const {files:registered,version,...contract}=item.manifest;
 const {files:declared,version:hostVersion,...hostContract}=expected;
 // Core may omit empty optional fields when serializing its manifest. program.json
 // and all immutable files below must still match the host's exact declaration.
 if(Object.keys(registered).sort().join('\n')!==Object.keys(declared).sort().join('\n')||version!==hostVersion&&!development)throw Error('原生程序载荷与当前宿主不匹配');
 if(development){
  for(const key of ['publisher','contracts','entrypoints','permissions','capabilities','dependencies','data','clients','platforms']){
   if(!isDeepStrictEqual(contract[key]??[],hostContract[key]??[]))throw Error('原生程序契约已变化，请更新宿主：'+key);
  }
 }
 const sources={};
 for(const [name,want]of Object.entries(expected.files)){
  const previous=compatible?.documentation[name],accepted=previous&&name.endsWith('.md')?previous:want;
  const installed=typeof files==='function'?files(name):files[name];
  const stored=registered[name];
  if(!installed||installed.length!==stored.size||crypto.createHash('sha256').update(installed).digest('hex')!==stored.sha256)throw Error('原生程序安装包内容已变化：'+name);
  if(entries.includes(name)&&capture)sources[name]={registered:installed.toString('utf8'),digest:stored.sha256};
  if(development===true&&entries.includes(name)){
   if(capture){
    // The adapter executes these exact bytes. Reading the mutable file again on
    // the Electron thread would make an editor save race the verification.
    const source=sources[name];
    try{
     const bytes=workingFile(own.root,name,1024*1024);
     source.candidateDigest=crypto.createHash('sha256').update(bytes).digest('hex');
     source.candidate=bytes.toString('utf8');
    }catch(error){source.error=error.message;}
   }
   continue;
  }
  const bytes=workingFile(own.root,name);
  // The enrolled checkout supplies the renderer. Its manifest, permissions
  // and installed payload were checked above; edited views load on reopen.
  if(development===true&&name.startsWith('ui/')&&/\.(?:css|html|mjs)$/.test(name))continue;
  if(stored.sha256!==accepted.sha256||stored.size!==accepted.size)throw Error('原生程序登记版本与宿主载荷不匹配：'+name);
  if(bytes.length!==want.size||crypto.createHash('sha256').update(bytes).digest('hex')!==want.sha256)throw Error('原生程序源码与已登记版本不一致：'+name);
 }
 return capture?(entries.length?sources:null):own;
}
function navigationSource(){return '// Generated from Program official manifests by catalog.cjs --write-navigation.\nexport const programPages=Object.freeze('+JSON.stringify(programs.filter(p=>p.host==='surface').sort((a,b)=>a.order-b.order).map(p=>({key:p.id,title:p.title,tab:p.tab})))+'.map(Object.freeze));\n';}
if(require.main===module&&process.argv[2]==='--write-navigation')fs.writeFileSync(path.join(__dirname,'navigation.mjs'),navigationSource());
module.exports={programs,find,verify,navigationSource};
