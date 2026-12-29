// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; readOptional; installationSettings; ensureDesktopShortcut
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/first-run.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path');
const {atomicWriteJson}=require('./json-storage.cjs');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const OPEN_NOFOLLOW_RDONLY=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0);
function readOptional(file){
 checkPath(file);
 let st;
 try{st=fs.lstatSync(file,{bigint:true});}
 catch(error){if(error.code==='ENOENT')return null;throw error;}
 if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>8192n)throw Error('安装记录无效');
 const fd=fs.openSync(file,OPEN_NOFOLLOW_RDONLY);
 let raw;
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size>8192n||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('安装记录无效');
  const chunks=[],buf=Buffer.allocUnsafe(Math.min(8193,Number(fst.size)+1));let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,8193-total),null);
   if(n<=0)break;
   total+=n;
   if(total>8192)throw Error('安装记录无效');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  raw=Buffer.concat(chunks,total).toString('utf8');
 }finally{fs.closeSync(fd);}
 const parsed=JSON.parse(raw);
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('安装角色配置无效');
 return parsed;
}
function installationSettings(config,root){
 const value=readOptional(path.join(path.dirname(config),'installation.json'));
 if(value===null)return {schema:1,role:'user'};
 if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==1||!['user','development'].includes(value.role)||Object.keys(value).some(k=>!['schema','role'].includes(k)))throw Error('安装角色配置无效');
 if(root&&value.role==='development'){
  const binding=readOptional(path.join(root,'.aieyra-installation.json'));
  if(binding?.schema===1&&typeof binding.dataRoot==='string'&&path.isAbsolute(binding.dataRoot)){
   checkPath(binding.dataRoot);
   const profile=require('../src/paths.cjs').profile(config);
   // An installed copy can receive a profile that was previously used to develop the OS.
   if(profile.unified&&binding.profileId===profile.id&&path.relative(binding.dataRoot,profile.root)===''&&
      require('../../../Contracts/storage/migration.cjs').receivedProfile(profile.root,profile.id))return {schema:1,role:'user'};
  }
 }
 return value;
}
function ensureDesktopShortcut({root,config,desktop,shell}){
 if(installationSettings(config,root).role==='development')return {status:'development'};
 const p=require('../src/paths.cjs').profile(config);
 if(!p.unified)return {status:'legacy'};
 const name=require('../assets/programs/identity.json').home.name;
 const record=path.join(path.dirname(config),'windows-first-run.json'),target=require('./windows-program-identity.cjs').programEntry('home',path.resolve(root));
 const prior=readOptional(record);
 if(prior?.schema===1&&prior.target===target&&['created','existing','preserved-other'].includes(prior.status))return prior;
 const installedShortcut=path.join(desktop,name,name+'.lnk');
 const shortcut=fs.existsSync(installedShortcut)?installedShortcut:path.join(desktop,name+'.lnk');
 if(prior?.schema===1&&prior.target===path.join(root,name+'.exe')&&prior.shortcut&&!fs.existsSync(prior.shortcut)&&['created','existing','preserved-other'].includes(prior.status))return prior;
 let status='created';
 if(fs.existsSync(shortcut)){
  const old=shell.readShortcutLink(shortcut);
  status=path.resolve(old.target).toLowerCase()===target.toLowerCase()?'existing':'preserved-other';
 }else{
  fs.mkdirSync(desktop,{recursive:true});
  const icon=path.join(root,'Client/Desktop/assets/programs/home.ico');
  if(!shell.writeShortcutLink(shortcut,'create',{target,cwd:path.resolve(root),args:'',icon,iconIndex:0,description:name}))throw Error('Windows 未确认快捷方式写入');
  const saved=shell.readShortcutLink(shortcut);
  if(path.resolve(saved.target).toLowerCase()!==target.toLowerCase()||saved.args||path.resolve(saved.cwd).toLowerCase()!==path.resolve(root).toLowerCase())throw Error('快捷方式读回校验失败');
 }
 const result={schema:1,status,target,shortcut};atomicWriteJson(record,result);return result;
}
module.exports={installationSettings,ensureDesktopShortcut};
