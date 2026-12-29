'use strict';
// 独立于登录会话。按安装目录及账号分别保存，私钥只在主进程中解封。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const MAX_KEY_BYTES=16384;
function writeKeyAtomic(file,bytes){
 const tmp=file+'.'+process.pid+'.'+crypto.randomUUID()+'.tmp';
 let fd=null;
 try{
  fd=fs.openSync(tmp,'wx',0o600);
  fs.writeSync(fd,bytes,0,bytes.length,0);
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  fd=null;
  try{fs.linkSync(tmp,file);}
  catch(error){
   if(error.code==='EEXIST')return;
   if(['EXDEV','EPERM','ENOTSUP'].includes(error.code)){
    // Atomic exclusive creation directly on target: never check-then-rename.
    let direct=null;
    try{
     direct=fs.openSync(file,'wx',0o600);
     fs.writeSync(direct,bytes,0,bytes.length,0);
     fs.fsyncSync(direct);
    }catch(ex){
     if(ex?.code==='EEXIST')return;
     throw ex;
    }finally{
     if(direct!==null)try{fs.closeSync(direct);}catch{}
    }
    return;
   }
   throw error;
  }
 }finally{
  if(fd!==null)try{fs.closeSync(fd);}catch{}
  try{fs.unlinkSync(tmp);}catch{}
 }
}
function readKeyRegular(file){
 const st=fs.lstatSync(file,{bigint:true});
 if(st.isSymbolicLink()||!st.isFile()||st.nlink!==1n||st.size<=0n||st.size>BigInt(MAX_KEY_BYTES))throw Error('安装凭据文件无效');
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink!==1n||fst.dev!==st.dev||fst.ino!==st.ino||fst.size!==st.size||fst.size<=0n||fst.size>BigInt(MAX_KEY_BYTES))throw Error('安装凭据文件无效');
  const expected=Number(fst.size);
  const buf=Buffer.allocUnsafe(expected+1);
  let offset=0;
  while(offset<buf.length){
   const n=fs.readSync(fd,buf,offset,buf.length-offset,null);
   if(!n)break;
   offset+=n;
  }
  if(offset!==expected)throw Error('安装凭据文件无效');
  return buf.subarray(0,expected);
 }finally{fs.closeSync(fd);}
}
function installationKeys(root,safeStorage){
 const dir=path.join(root,'growth-identity');
 return function key(account){
  if(!safeStorage.isEncryptionAvailable()||safeStorage.getSelectedStorageBackend?.()==='basic_text')throw Error('系统凭据保护不可用，暂停议程提交');
  checkPath(dir);
  const name=crypto.createHash('sha256').update(String(account)).digest('hex')+'.key';
  const file=path.join(dir,name);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  checkPath(dir);
  let exists=true;
  try{fs.lstatSync(file);}catch(e){if(e.code==='ENOENT')exists=false;else throw e;}
  if(!exists){
   const {privateKey}=crypto.generateKeyPairSync('ed25519');
   const encrypted=safeStorage.encryptString(privateKey.export({type:'pkcs8',format:'pem'}));
   writeKeyAtomic(file,encrypted);
  }
  const privateKey=crypto.createPrivateKey(safeStorage.decryptString(readKeyRegular(file)));
  if(privateKey.asymmetricKeyType!=='ed25519')throw Error('安装凭据不可用');
  return {privateKey,publicKey:crypto.createPublicKey(privateKey)};
 };
}
// OS 每次启动都更换 Electron 会话目录。Windows 安装签名使用既有的系统凭据服务，
// 与会话绑定的旧文件分开保留。读取失败必须停下，不能覆盖、重新生成或改用明文。
function desktopInstallationKeys(root,sessionStorage,executable,platform=process.platform,openStorage){
 if(platform!=='win32')return installationKeys(root,sessionStorage);
 const persistent=path.join(root,'os-installation-v2');
 const storage=(openStorage||require('../src/browser-runtime.cjs').credentialStorage)(executable);
 return installationKeys(persistent,storage);
}
module.exports={installationKeys,desktopInstallationKeys};
