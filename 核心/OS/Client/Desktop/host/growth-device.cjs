'use strict';
// 独立于登录会话。按安装目录及账号分别保存，私钥只在主进程中解封。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function installationKeys(root,safeStorage){
 const dir=path.join(root,'growth-identity');
 return function key(account){
  if(!safeStorage.isEncryptionAvailable()||safeStorage.getSelectedStorageBackend?.()==='basic_text')throw Error('系统凭据保护不可用，暂停议程提交');
  const name=crypto.createHash('sha256').update(String(account)).digest('hex')+'.key';
  const file=path.join(dir,name);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  if(!fs.existsSync(file)){
   const {privateKey}=crypto.generateKeyPairSync('ed25519');
   const encrypted=safeStorage.encryptString(privateKey.export({type:'pkcs8',format:'pem'}));
   try{fs.writeFileSync(file,encrypted,{flag:'wx',mode:0o600});}
   catch(error){if(error.code!=='EEXIST')throw error;}
  }
  const privateKey=crypto.createPrivateKey(safeStorage.decryptString(fs.readFileSync(file)));
  if(privateKey.asymmetricKeyType!=='ed25519')throw Error('安装凭据不可用');
  return {privateKey,publicKey:crypto.createPublicKey(privateKey)};
 };
}
module.exports={installationKeys};
