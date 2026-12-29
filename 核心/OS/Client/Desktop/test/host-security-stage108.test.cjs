'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');

test('Stage 108: agent-template-export rejects UNC and device export targets',async()=>{
 const {exportAgentTemplate}=require('../host/agent-template-export.cjs');
 const archive=Buffer.from('PK\x05\x06'+'\0'.repeat(18));
 const sha256=crypto.createHash('sha256').update(archive).digest('hex');
 for(const badPath of ['\\\\evil.host\\share\\out.zip','//evil.host/share/out.zip','\\\\.\\CON']){
  await assert.rejects(
   exportAgentTemplate({
    core:async()=>({filename:'demo.zip',archive:archive.toString('base64'),sha256,package:'demo@1.0.0'}),
    dialog:{showSaveDialog:async()=>({canceled:false,filePath:badPath})},
    parent:{},id:'a1'
   }),
   /网络共享|设备路径/
  );
 }
});

test('Stage 108: forum-sync uses single-fd O_NOFOLLOW bounded read and rejects oversized files',()=>{
 const {createForumSync}=require('../host/forum-sync.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'forum-stage108-'));
 try{
  const id='user-108';
  const file=path.join(dir,crypto.createHash('sha256').update(id).digest('hex')+'.json');
  const client={status:()=>({signedIn:true,user:{id}}),subscribe:()=>()=>{}};
  fs.writeFileSync(file,'x'.repeat(70000));
  const sync=createForumSync({client,directory:dir});
  assert.throws(()=>sync.digest(),/无效/);
  sync.close();

  fs.writeFileSync(file,JSON.stringify({version:1,cursor:3,events:[],syncedAt:null,hasMore:false,preferences:{sync:true,participation:'read_only'}}));
  const sync2=createForumSync({client,directory:dir});
  assert.equal(sync2.digest().cursor,3);
  sync2.close();
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('Stage 108: image-library bounded rejects UNC/device paths and handles normal files with bigint stat',async()=>{
 const {bounded}=require('../host/image-library.cjs');
 for(const bad of ['\\\\evil.host\\share\\a.png','//evil.host/share/a.png','\\\\.\\PhysicalDrive0']){
  await assert.rejects(bounded(bad),/路径无效/);
 }
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'imglib-stage108-'));
 try{
  const f=path.join(dir,'ok.bin');
  fs.writeFileSync(f,Buffer.from('hello-image'));
  const data=await bounded(f);
  assert.equal(data.toString('utf8'),'hello-image');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('Stage 108: program-wallpaper validates null request and returns default corner when sender view is absent',()=>{
 const {programWallpaper,corner}=require('../host/program-wallpaper.cjs');
 assert.throws(()=>programWallpaper({read:()=>({})},null,()=>{}),/格式无效/);
 const c=corner({
  isDestroyed:()=>false,
  getContentSize:()=>[1280,800],
  contentView:{children:[{webContents:{isDestroyed:()=>false,getURL:()=>'file:///folded-overlay.html'},getVisible:()=>true,getBounds:()=>({x:1000,y:600,width:280,height:200})}]}
 },{isDestroyed:()=>false,getZoomFactor:()=>1});
 assert.deepEqual(c,{ok:true,right:14,bottom:14});
});

test('Stage 108: file-drop-router handles null payload cleanly and rejects UNC/device paths at IPC gate',async()=>{
 const {createFileDropRouter}=require('../host/file-drop-router.cjs');
 const handlers=new Map();
 const router=createFileDropRouter({
  ipcMain:{handle:(ch,fn)=>handlers.set(ch,fn),removeHandler:(ch)=>handlers.delete(ch)},
  send(){}
 });
 const wc={once(){},on(){},removeListener(){},mainFrame:{url:'file:///app/index.html'}};
 router.register(wc,()=>true);
 const handler=handlers.get('workspace:dropFiles');
 const nullRes=await handler({sender:wc,senderFrame:wc.mainFrame},null);
 assert.equal(nullRes.ok,false);
 const uncRes=await handler({sender:wc,senderFrame:wc.mainFrame},{paths:['\\\\evil.host\\share\\secret.txt']});
 assert.equal(uncRes.ok,false);
 assert.match(uncRes.error,/有效本地文件/);
 router.close();
});

test('Stage 108: image-library createImageCodec rejects JPEG/BMP/WebP decompression bombs before nativeImage decode',()=>{
 const {createImageCodec}=require('../host/image-library.cjs');
 let decoded=0;
 const codec=createImageCodec({createFromBuffer(){decoded++;return {isEmpty:()=>false,getSize:()=>({width:1,height:1}),toPNG:()=>Buffer.alloc(0)};}});
 // Minimal JPEG with SOF0 claiming 20000x20000
 const jpegBomb=Buffer.from([0xff,0xd8,0xff,0xc0,0x00,0x0b,0x08,0x4e,0x20,0x4e,0x20,0x01,0x01,0x11,0x00,0xff,0xd9]);
 assert.throws(()=>codec(jpegBomb),/3200 万像素/);
 // Minimal BMP claiming 20000x20000
 const bmpBomb=Buffer.alloc(26);
 bmpBomb.write('BM',0,'ascii');
 bmpBomb.writeInt32LE(20000,18);
 bmpBomb.writeInt32LE(20000,22);
 assert.throws(()=>codec(bmpBomb),/3200 万像素/);
 // Minimal WebP VP8X claiming 16385x16385
 const webpBomb=Buffer.alloc(30);
 webpBomb.write('RIFF',0,'ascii');
 webpBomb.write('WEBP',8,'ascii');
 webpBomb.write('VP8X',12,'ascii');
 webpBomb[24]=0x00;webpBomb[25]=0x40;webpBomb[26]=0x00; // 16384+1 = 16385
 webpBomb[27]=0x00;webpBomb[28]=0x40;webpBomb[29]=0x00;
 assert.throws(()=>codec(webpBomb),/3200 万像素/);
 assert.equal(decoded,0,'nativeImage.createFromBuffer must never be invoked for oversized headers');
});

test('Stage 108: request-records session rejects NTFS ADS and invalid characters',()=>{
 const {session}=require('../host/request-records.cjs');
 assert.throws(()=>session(os.tmpdir(),{session:'sess:ads'}),/会话编号无效/);
 assert.throws(()=>session(os.tmpdir(),{session:'../escape'}),/会话编号无效/);
});
