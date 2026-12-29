// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; resources; createRuntimePromptEditor
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/runtime-prompts.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{isUtf8}=require('node:buffer');
const {withWriteLock,version}=require('../src/config.cjs');
const {replaceConfigFile}=require('../../../Core/platform/config-file.cjs');
const resources=require('../src/resources.cjs');
function createRuntimePromptEditor(root){
  const base=path.resolve(root),digest=b=>crypto.createHash('sha256').update(b).digest('hex');
  function catalog(){
    const index=resources.promptIndex(root);
    return index.names().filter(file=>!index.lookup(file).readOnly).map(file=>({file}));
  }
  function safe(root,target,missing=false){
    const relative=path.relative(root,target);
    if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('提示词位置无效');
    let current=path.parse(root).root;for(const part of path.relative(current,target).split(path.sep)){current=path.join(current,part);try{if(fs.lstatSync(current).isSymbolicLink())throw Error('请直接编辑链接目标');}catch(e){if(missing&&e.code==='ENOENT')continue;throw e;}}
    if(missing&&!fs.existsSync(target))return target;
    const real=fs.realpathSync(target),actual=path.relative(fs.realpathSync(root),real);
    if(actual.startsWith('..')||path.isAbsolute(actual)||fs.lstatSync(target).isSymbolicLink())throw Error('请直接编辑链接目标');
    return target;
  }
  function withinDir(parent,target){
    const a=path.resolve(parent),b=path.resolve(target);
    const rel=path.relative(process.platform==='win32'?a.toLowerCase():a,process.platform==='win32'?b.toLowerCase():b);
    return rel!==''&&!rel.startsWith('..')&&!path.isAbsolute(rel);
  }
  function readRegularUtf8(target,sizeMessage,utf8Message=sizeMessage){
    const stat=fs.lstatSync(target,{bigint:true});
    if(!stat.isFile()||stat.isSymbolicLink()||stat.size>256n*1024n)throw Error(sizeMessage);
    const fd=fs.openSync(target,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
    try{
      const fst=fs.fstatSync(fd,{bigint:true});
      if(!fst.isFile()||fst.dev!==stat.dev||fst.ino!==stat.ino||fst.size>256n*1024n)throw Error(sizeMessage);
      const chunks=[];let total=0;const buf=Buffer.allocUnsafe(65536);
      for(;;){
        const n=fs.readSync(fd,buf,0,buf.length,null);
        if(n<=0)break;
        total+=n;
        if(total>256*1024)throw Error(sizeMessage);
        chunks.push(Buffer.from(buf.subarray(0,n)));
      }
      const bytes=Buffer.concat(chunks,total);
      if(!isUtf8(bytes)||bytes.length>256*1024)throw Error(utf8Message);
      return bytes;
    }finally{fs.closeSync(fd);}
  }
  function resolve(file,write=false){
    if(typeof file!=='string'||!catalog().some(r=>r.file===file))throw Error('请选择提示词目录中登记的文件');
    const privateRoot=resources.runtimeOverrideRoot(base);
    const target=write?path.join(privateRoot,resources.promptIndex(base).lookup(file).path):resources.promptPath(file,base);
    const privateFile=withinDir(privateRoot,target);
    const profile=require('../../../Contracts/storage/profile.cjs').active();
    const legacyPrivate=!!profile?.unified&&withinDir(profile.overrides,target);
    return safe(privateFile?privateRoot:legacyPrivate?profile.overrides:base,target,write);
  }
  function read(file){
    const target=resolve(file);
    const bytes=readRegularUtf8(target,'提示词须为最多 256 KiB 的普通 UTF-8 文件','提示词不是有效 UTF-8');
    return {ok:true,file,path:target,text:bytes.toString('utf8'),version:digest(Buffer.concat([Buffer.from(target+'\0'),bytes])),content_version:digest(bytes)};
  }
  const editor={call(p={}){
    if(p.action==='list'||!p.action)return {ok:true,root:base,files:catalog()};
    if(p.action==='read')return read(p.file);
    if(p.action!=='save'||typeof p.text!=='string'||Buffer.byteLength(p.text)>256*1024||typeof p.version!=='string')throw Error('提示词操作或内容无效');
    const target=resolve(p.file,true);
    const before=read(p.file);
    if(before.version!==p.version)throw Error('提示词或位置已变化，请重新读取；当前编辑仍保留');
    if(before.text===p.text)return before;
    fs.mkdirSync(path.dirname(target),{recursive:true,mode:0o700});resolve(p.file,true);
    return withWriteLock(target,version(target),()=>{
      const current=read(p.file);if(current.path!==before.path||current.version!==p.version||resolve(p.file,true)!==target)throw Error('提示词或位置已变化，请重新读取；当前编辑仍保留');
      const backup=target+'.backup.'+current.content_version;
      if(!fs.lstatSync(backup,{throwIfNoEntry:false})){
        const payload=Buffer.from(current.text,'utf8');
        if(digest(payload)!==current.content_version)throw Error('提示词备份校验失败');
        const btmp=backup+'.tmp.'+crypto.randomUUID();let bfd=null;
        try{
          bfd=fs.openSync(btmp,'wx',0o600);
          fs.writeFileSync(bfd,payload);fs.fsyncSync(bfd);fs.closeSync(bfd);bfd=null;
          try{fs.linkSync(btmp,backup);}
          catch(err){
            if(err?.code==='EEXIST'){/* immutable backup already published */}
            else if(['EXDEV','EPERM','ENOTSUP'].includes(err?.code)){
              let direct=null;
              try{direct=fs.openSync(backup,'wx',0o600);fs.writeFileSync(direct,payload);fs.fsyncSync(direct);}
              catch(ex){if(ex?.code!=='EEXIST')throw ex;}
              finally{if(direct!==null)try{fs.closeSync(direct);}catch{}}
            }else throw err;
          }
        }finally{if(bfd!==null)try{fs.closeSync(bfd);}catch{}try{fs.unlinkSync(btmp);}catch{}}
      }
      const backupBytes=readRegularUtf8(backup,'提示词备份校验失败');
      if(digest(backupBytes)!==current.content_version)throw Error('提示词备份校验失败');
      const liveVersion=version(target),tmp=target+'.tmp.'+crypto.randomUUID();let fd;
      try{fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,p.text);fs.fsyncSync(fd);fs.closeSync(fd);fd=null;replaceConfigFile(tmp,target,liveVersion);}
      finally{if(fd!=null){try{fs.closeSync(fd);}catch{}}try{fs.unlinkSync(tmp);}catch{}}
      return read(p.file);
    });
  },saveForTransaction(p){
    const before=read(p.file),result=editor.call(p);
    return {result,rollback(){
      if(before.version===result.version)return read(p.file);
      if(before.path===result.path)return editor.call({...p,text:before.text,version:result.version});
      // A failed multi-store save must resume the original default/legacy
      // lookup, rather than pinning its former bytes as a private override.
      const target=resolve(p.file,true);
      return withWriteLock(target,result.content_version,()=>{
        const current=read(p.file);
        if(target!==result.path||current.version!==result.version)throw Error('提示词已变化，不能覆盖后来的编辑');
        try{fs.unlinkSync(target);}catch(e){if(e?.code!=='ENOENT')throw e;}
        return read(p.file);
      });
    }};
  }};
  return editor;
}
module.exports={createRuntimePromptEditor};
