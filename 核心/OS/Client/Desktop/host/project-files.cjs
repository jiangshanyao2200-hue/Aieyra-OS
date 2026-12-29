// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; LIMIT; failure; createProjectFiles
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/project-files.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Filesystem capability injected into Coding. The caller supplies Core's bound
// project; the renderer supplies only a relative path and an observed version.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {replaceConfigFile,version:fileVersion}=require('../../../Core/platform/config-file.cjs');
const LIMIT=1024*1024,hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const META_LIMIT=8*1024,INDEX_LIMIT=2*1024*1024,DRAFT_LIMIT=LIMIT*2+65536;
const RESERVED_NAME=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const isUnsafePath=value=>typeof value!=='string'||!value||/[\x00-\x1f\x7f]/.test(value)||/^(?:\\\\|\/\/)/.test(value);
const failure=(code,message)=>Object.assign(Error(message),{code});
const normPath=p=>process.platform==='win32'?p.toLowerCase():p;
const samePath=(a,b)=>normPath(a)===normPath(b);
const underPath=(p,prefix)=>{const np=normPath(p),nb=normPath(prefix);return np===nb||np.startsWith(nb+path.sep);};
function readPrivateText(file,maxBytes){
 if(isUnsafePath(file))throw failure('project_path','文件记录路径无效');
 const pre=fs.lstatSync(file);
 if(!pre.isFile()||pre.isSymbolicLink())throw failure('project_link','文件记录不可用');
 if(pre.size>maxBytes)throw failure('project_large','文件记录过大');
 const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);
 let fd;
 try{fd=fs.openSync(file,flags);}catch(e){if(e?.code==='ELOOP')throw failure('project_link','文件记录不可用');throw e;}
 try{
  const st=fs.fstatSync(fd);
  if(!st.isFile()||(pre.ino&&st.ino!==pre.ino)||(pre.dev&&st.dev!==pre.dev))throw failure('project_link','文件记录不可用');
  if(st.size>maxBytes)throw failure('project_large','文件记录过大');
  const chunks=[];let total=0;
  const buf=Buffer.allocUnsafe(65536);
  for(;;){
   const n=fs.readSync(fd,buf,0,buf.length,null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)throw failure('project_large','文件记录过大');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total).toString('utf8');
 }finally{fs.closeSync(fd);}
}
function writeDurable(target,content,mode=0o600,suffix='.tmp'){
 const expected=fileVersion(target),temp=target+'.'+crypto.randomUUID()+suffix;
 try{
  const fd=fs.openSync(temp,'wx',mode);
  try{fs.writeFileSync(fd,content);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  replaceConfigFile(temp,target,expected);
 }finally{try{fs.unlinkSync(temp);}catch{}}
}
function moveFileExclusive(from,to,linkFn=fs.linkSync){
 if(process.platform==='win32'&&from.toLowerCase()===to.toLowerCase()&&from!==to){
  fs.renameSync(from,to);return;
 }
 try{
  linkFn(from,to);
 }catch(error){
  if(!['EPERM','ENOTSUP','EXDEV','EOPNOTSUPP'].includes(error?.code))throw error;
  fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL);
 }
 try{fs.unlinkSync(from);}catch(error){try{fs.unlinkSync(to);}catch{}throw error;}
}
function createProjectFiles({dataRoot,trashItem,linkSync=fs.linkSync}){
 const deleting=new Set();
 function resolve(root,relative='',directory=false){
  if(isUnsafePath(root)||!path.isAbsolute(root))throw failure('project_missing','当前项目尚未就绪');
  if(typeof relative!=='string'||/[\x00-\x1f\x7f]/.test(relative)||relative.includes(':')||path.isAbsolute(relative)||relative.split(/[\\/]/).includes('..'))throw failure('project_path','文件不在当前项目内');
  if(fs.lstatSync(root).isSymbolicLink())throw failure('project_link','项目链接不能直接编辑');
  const base=fs.realpathSync(root);
  const parts=relative.split(/[\\/]/).filter(p=>p&&p!=='.');let file=base;
  for(const part of parts){file=path.join(file,part);if(fs.lstatSync(file).isSymbolicLink())throw failure('project_link','链接文件请从真实项目打开');}
  const canonical=fs.realpathSync(file),inside=path.relative(base,canonical);
  if(path.isAbsolute(inside)||inside==='..'||inside.startsWith('..'+path.sep))throw failure('project_path','文件不在当前项目内');
  for(const pending of deleting)if(underPath(canonical,pending)||underPath(pending,canonical))throw failure('project_busy','此项目条目正在移入回收站');
  const stat=fs.lstatSync(file);
  if(stat.isSymbolicLink())throw failure('project_link','链接文件请从真实项目打开');
  if(directory!==null&&(directory?!stat.isDirectory():!stat.isFile()))throw failure('project_kind',directory?'目录不可用':'请选择文本文件');
  if(stat.isFile()&&stat.nlink!==1)throw failure('project_link','关联文件仅能在原位置处理');
  return {file,base,relative:parts.join('/'),stat};
 }
 function textFile(root,relative){
  const f=resolve(root,relative);if(f.stat.size>LIMIT)throw failure('project_large','文件较大，请在外部编辑器查看');
  const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0);
  let fd;
  try{fd=fs.openSync(f.file,flags);}catch(e){if(e?.code==='ELOOP')throw failure('project_link','链接文件请从真实项目打开');throw e;}
  let raw,after;
  try{
   const opened=fs.fstatSync(fd);
   if(!opened.isFile())throw failure('project_kind','请选择文本文件');
   if(opened.nlink!==1)throw failure('project_link','关联文件仅能在原位置处理');
   if(opened.size>LIMIT)throw failure('project_large','文件较大，请在外部编辑器查看');
   if(opened.mtimeMs!==f.stat.mtimeMs||opened.size!==f.stat.size||opened.ino!==f.stat.ino)throw failure('project_changed','文件正在变化，请重试');
   const chunks=[];let total=0;
   const buf=Buffer.allocUnsafe(65536);
   for(;;){
    const n=fs.readSync(fd,buf,0,buf.length,null);
    if(n<=0)break;
    total+=n;
    if(total>LIMIT)throw failure('project_large','文件较大，请在外部编辑器查看');
    chunks.push(Buffer.from(buf.subarray(0,n)));
   }
   raw=Buffer.concat(chunks,total);
   after=fs.fstatSync(fd);
   if(after.mtimeMs!==opened.mtimeMs||after.size!==opened.size||after.ino!==opened.ino)throw failure('project_changed','文件正在变化，请重试');
  }finally{fs.closeSync(fd);}
  if(raw.length>LIMIT||raw.includes(0))throw failure('project_binary','此文件不能作为文本编辑');
  let text;try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw);}catch{throw failure('project_encoding','当前仅支持 UTF-8 文本，原文件保持不变');}
  return {...f,text,version:hash(raw)+':'+after.mtimeMs+':'+after.ino};
 }
 const folder=(root,relative)=>path.join(dataRoot,'versions',hash(root),hash(relative));
 const metaPath=dir=>path.join(dir,'meta.json');
 function ensureRecordMeta(dir,relative){
  const target=metaPath(dir);
  try{
   const existing=JSON.parse(readPrivateText(target,META_LIMIT));
   if(existing?.path===relative)return;
  }catch{}
  writeDurable(target,JSON.stringify({path:relative}),0o600);
 }
 function readRecordMeta(dir){
  try{
   const parsed=JSON.parse(readPrivateText(metaPath(dir),META_LIMIT));
   return typeof parsed?.path==='string'&&parsed.path?parsed.path:null;
  }catch{return null;}
 }
 function remember(f,origin){
  const dir=folder(f.base,f.relative);fs.mkdirSync(dir,{recursive:true});ensureRecordMeta(dir,f.relative);const index=path.join(dir,'index.json');
  let rows=[];
  try{
   const parsed=JSON.parse(readPrivateText(index,INDEX_LIMIT));
   if(Array.isArray(parsed))rows=parsed.filter(r=>r&&typeof r==='object'&&!Array.isArray(r));
  }catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e;}
  if(rows.at(-1)?.version===f.version)return rows;
  const id=hash(f.version),record={id,version:f.version,at:new Date().toISOString(),source:origin?.source||'observed',member:origin?.member||'',call_id:origin?.call_id||'',generation:origin?.generation||0,receipt_version:origin?.receipt_version||''};
  const content=path.join(dir,id+'.txt');
  if(!fs.lstatSync(content,{throwIfNoEntry:false})){
   const fd=fs.openSync(content,'wx',0o600);
   try{fs.writeFileSync(fd,f.text);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  }
  rows.push(record);const obsolete=rows.splice(0,Math.max(0,rows.length-100));
  writeDurable(index,JSON.stringify(rows),0o600);
  for(const row of obsolete)try{fs.unlinkSync(path.join(dir,row.id+'.txt'));}catch{}
  return rows;
 }
 const draftPath=f=>path.join(folder(f.base,f.relative),'draft.json');
 const draftOf=f=>{try{return JSON.parse(readPrivateText(draftPath(f),DRAFT_LIMIT));}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return null;throw e;}};
 const view=(f,origin)=>({path:f.relative,text:f.text,version:f.version,draft:draftOf(f),history:remember(f,origin).map(({version,...row})=>row)});
 function destination(root,parent,name){
  const dir=resolve(root,parent,true);
  if(typeof name!=='string'||!name||name.length>255||/[<>:"/\\\\|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw failure('project_name','请输入有效的文件名');
  return {file:path.join(dir.file,name),relative:[dir.relative,name].filter(Boolean).join('/')};
 }
 const stamp=stat=>[stat.dev,stat.ino,stat.size,stat.mtimeMs].join(':');
 function entry(root,relative,token){
  const source=resolve(root,relative,null);
  if(!source.relative)throw failure('project_path','请选择项目内的条目');
  if(!token||stamp(source.stat)!==token)throw failure('project_changed','条目已变化，请刷新目录后重试');
  return source;
 }
 // History is keyed by the relative path. Move the private records together
 // with their files, including drafts beneath a renamed or deleted folder.
 function relocateRecords(source,target){
  const projectVersions=path.join(dataRoot,'versions',hash(source.base));
  let entries;
  try{entries=fs.readdirSync(projectVersions);}catch(e){if(e?.code==='ENOENT')return ()=>{};throw e;}
  if(!entries.length)return ()=>{};
  const existingHashes=new Set(entries);
  const knownRecords=[];
  let hasLegacyUnknown=false;
  for(const dirHash of entries){
   const rel=readRecordMeta(path.join(projectVersions,dirHash));
   if(rel&&hash(rel)===dirHash)knownRecords.push({dirHash,rel});
   else hasLegacyUnknown=true;
  }
  const moved=[],archive=path.join(dataRoot,'removed',crypto.randomUUID());
  function rollback(){
   for(const {from,to,oldRel,hadMeta} of moved.reverse()){
    try{fs.renameSync(to,from);if(hadMeta&&oldRel)ensureRecordMeta(from,oldRel);}catch{}
   }
  }
  function moveOne(relative,suffix){
   const fromHash=hash(relative),from=path.join(projectVersions,fromHash);
   if(!existingHashes.has(fromHash)||!fs.existsSync(from))return;
   const destRel=target?target.relative+suffix:null;
   const toHash=destRel?hash(destRel):fromHash;
   const to=target?path.join(projectVersions,toHash):path.join(archive,fromHash);
   if(target&&existingHashes.has(toHash)&&fs.existsSync(to))throw failure('project_exists','目标位置已有文件记录');
   fs.mkdirSync(path.dirname(to),{recursive:true});
   const hadMeta=!!readRecordMeta(from);
   fs.renameSync(from,to);
   if(destRel&&hadMeta)ensureRecordMeta(to,destRel);
   moved.push({from,to,oldRel:relative,hadMeta});
  }
  if(!hasLegacyUnknown){
   const prefix=source.relative+'/';
   const matched=knownRecords.filter(({rel})=>rel===source.relative||(source.stat.isDirectory()&&rel.startsWith(prefix)));
   try{
    for(const {rel} of matched)moveOne(rel,rel.slice(source.relative.length));
   }catch(error){rollback();throw error;}
   return rollback;
  }
  function visit(relative,suffix,dir,depth=0){
   if(depth>64)return;
   moveOne(relative,suffix);
   if(dir)for(const child of fs.readdirSync(path.join(source.base,relative),{withFileTypes:true})){
    if(['.git','node_modules','.cache'].includes(child.name))continue;
    if(!child.isSymbolicLink())visit(relative+'/'+child.name,suffix+'/'+child.name,child.isDirectory(),depth+1);
   }
  }
  try{visit(source.relative,'',source.stat.isDirectory());}catch(error){rollback();throw error;}
  return rollback;
 }
 function move(source,target){
  if(source.file===target.file)return {path:source.relative};
  const caseOnly=process.platform==='win32'&&source.file.toLowerCase()===target.file.toLowerCase();
  const rel=path.relative(source.file,target.file);
  if(source.stat.isDirectory()&&!caseOnly&&(!rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))))throw failure('project_path','文件夹不能移动到自身或其子目录');
  if(!caseOnly&&fs.lstatSync(target.file,{throwIfNoEntry:false}))throw failure('project_exists','目标位置已有同名条目');
  const undo=relocateRecords(source,target);
  try{
   if(source.stat.isDirectory())fs.renameSync(source.file,target.file);
   else moveFileExclusive(source.file,target.file,linkSync);
  }catch(error){undo();throw error;}
  return {path:target.relative};
 }
 return {
  add(root,parent,name,directory){
   const target=destination(root,parent,name);
   if(directory)fs.mkdirSync(target.file);else fs.writeFileSync(target.file,'',{flag:'wx'});
   return {path:target.relative};
  },
  rename(root,relative,name,version){
   const source=textFile(root,relative),target=destination(root,path.posix.dirname(source.relative),name);
   if(source.version!==version)throw failure('project_conflict','文件已变化，请重新打开后改名');
   if(source.file===target.file)return {path:source.relative};
   const caseOnly=process.platform==='win32'&&source.file.toLowerCase()===target.file.toLowerCase();
   if(!caseOnly&&fs.lstatSync(target.file,{throwIfNoEntry:false}))throw failure('EEXIST','目标位置已有同名条目');
   const from=folder(source.base,source.relative),to=folder(source.base,target.relative);
   if(fs.existsSync(to))throw failure('project_exists','目标名称已有文件历史，请选择其他名称');
   let moved=false,hadMeta=false;
   try{
    if(fs.existsSync(from)){hadMeta=!!readRecordMeta(from);fs.renameSync(from,to);if(hadMeta)ensureRecordMeta(to,target.relative);moved=true;}
    moveFileExclusive(source.file,target.file,linkSync);
   }catch(error){if(moved)try{fs.renameSync(to,from);if(hadMeta)ensureRecordMeta(from,source.relative);}catch{}throw error;}
   return {path:target.relative};
  },
  relocate(root,relative,parent,name,token){
   const source=entry(root,relative,token);
   return move(source,destination(root,parent,name));
  },
  async remove(root,relative,token){
   const source=entry(root,relative,token);
   if(!trashItem)throw failure('project_trash','系统回收站不可用');
   const canonical=fs.realpathSync(source.file);
   const undo=relocateRecords(source,null);
   deleting.add(canonical);
   try{await trashItem(source.file);}catch(error){undo();throw error;}finally{deleting.delete(canonical);}
   return {path:source.relative};
  },
  create(selected){
   if(isUnsafePath(selected)||!path.isAbsolute(selected))throw failure('project_path','请选择新项目的位置');
   const parent=resolve(path.dirname(selected),'',true).base,name=path.basename(selected);
   if(!name||name==='.'||name==='..'||/[<>:"|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||RESERVED_NAME.test(name))throw failure('project_name','项目名称无效');
   const target=path.join(parent,name);
   try{fs.mkdirSync(target);}catch(error){if(error.code==='EEXIST')throw failure('project_exists','该位置已存在，请使用打开项目');throw error;}
   return {root:target,path:''};
  },
  selection(root,selected,kind){
   if(isUnsafePath(selected)||!path.isAbsolute(selected))throw failure('project_path','请选择本地项目或文件');
   if(kind==='directory')return {root:resolve(selected,'',true).base,path:''};
   // Validate the file before committing a new workspace. Reuse the same
   // link, encoding and size checks as ordinary project reads.
   let base=path.dirname(selected);
   if(root){try{const current=fs.realpathSync(root),rel=path.relative(current,selected);if(rel&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))base=current;}catch{}}
   const file=textFile(base,path.relative(base,selected));return {root:file.base,path:file.relative};
  },
  list(root,relative=''){
   const f=resolve(root,relative,true),entries=fs.readdirSync(f.file,{withFileTypes:true}).filter(e=>!['.git','node_modules','.cache'].includes(e.name));
   entries.sort((a,b)=>Number(b.isDirectory())-Number(a.isDirectory())||a.name.localeCompare(b.name));
   const listed=entries.slice(0,500).flatMap(e=>{
    const stat=fs.lstatSync(path.join(f.file,e.name),{throwIfNoEntry:false});
    return stat?[{name:e.name,path:[f.relative,e.name].filter(Boolean).join('/'),directory:stat.isDirectory(),link:stat.isSymbolicLink(),token:stamp(stat)}]:[];
   });
   return {path:f.relative,name:path.basename(f.base),entries:listed,truncated:entries.length>500};
  },
  read:(root,relative,origin)=>view(textFile(root,relative),origin),
  observe(root,relative,origin){
   if(!origin||typeof origin!=='object'||!/^[a-f0-9]{64}$/.test(origin.after_sha256||''))return false;
   const f=textFile(root,relative);
   if(f.version.split(':')[0]!==origin.after_sha256)return false;
   remember(f,origin);return true;
  },
  draft(root,relative,value){
   const f=resolve(root,relative),target=draftPath(f),dir=path.dirname(target);fs.mkdirSync(dir,{recursive:true});
   if(!value){try{fs.unlinkSync(target);}catch(e){if(e?.code!=='ENOENT')throw e;}return {ok:true};}
   if(typeof value.text!=='string'||typeof value.baseText!=='string'||typeof value.baseVersion!=='string'||Buffer.byteLength(value.text)+Buffer.byteLength(value.baseText)>LIMIT*2)throw failure('project_draft','编辑草稿格式无效');
   ensureRecordMeta(dir,f.relative);
   writeDurable(target,JSON.stringify({text:value.text,baseText:value.baseText,baseVersion:value.baseVersion}),0o600);
   return {ok:true};
  },
  history(root,relative,id){
   const f=resolve(root,relative);if(!/^[a-f0-9]{64}$/.test(id||''))throw failure('project_version','历史版本无效');
   const dir=folder(f.base,f.relative);
   let parsed,text;
   try{parsed=JSON.parse(readPrivateText(path.join(dir,'index.json'),INDEX_LIMIT));}catch{throw failure('project_version','历史版本不可用');}
   const rows=Array.isArray(parsed)?parsed:[];
   const record=rows.find(row=>row&&row.id===id);
   if(!record)throw failure('project_version','该版本不属于当前文件');
   try{text=readPrivateText(path.join(dir,id+'.txt'),LIMIT);}catch{throw failure('project_version','历史版本内容不可用');}
   return {path:f.relative,text,record};
  },
  save(root,relative,text,version){
   if(typeof text!=='string'||Buffer.byteLength(text)>LIMIT||text.includes('\0'))throw failure('project_text','文本格式或大小不适合保存');
   const before=textFile(root,relative);if(!version||version!==before.version)throw failure('project_conflict','文件已被修改，草稿已保留，请先比较变化');
   remember(before);const expected=fileVersion(before.file),temp=before.file+'.aieyra-'+crypto.randomUUID()+'.tmp';
   try{
    const fd=fs.openSync(temp,'wx',(before.stat.mode&0o777)|0o200);
    try{fs.writeFileSync(fd,text);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    if(textFile(root,relative).version!==version)throw failure('project_conflict','文件已被修改，草稿已保留，请先比较变化');
    replaceConfigFile(temp,before.file,expected);
   }finally{try{fs.unlinkSync(temp);}catch{}}
   return view(textFile(root,relative),{source:'user'});
  },
 };
}
module.exports={createProjectFiles};
