// AI-CHAIN: desktop.ipc -> workspace.canvas | Native file clipboard, with bounded user-initiated imports only.
'use strict';
const fs=require('node:fs/promises');
const fsc=require('node:fs').constants;
const path=require('node:path');
const MAX_CLIPBOARD_IMAGE=64*1024*1024;
const MAX_CLIPBOARD_FILES=64;
const MAX_CLIPBOARD_IMAGE_DIM=16384;
const MAX_CLIPBOARD_IMAGE_PIXELS=32_000_000;
async function assertPlainLocalAncestors(file){
  const resolved=path.resolve(file);
  for(let cur=path.dirname(resolved);;cur=path.dirname(cur)){
    const parent=path.dirname(cur);
    if(parent===cur)break;
    const st=await fs.lstat(cur);
    if(st.isSymbolicLink()||!st.isDirectory())throw Error('暂只接收本机普通目录图片');
  }
  const real=await fs.realpath(resolved);
  const same=process.platform==='win32'?real.toLowerCase()===resolved.toLowerCase():real===resolved;
  if(!same)throw Error('暂只接收本机普通目录图片');
}
async function readBoundedLocalImage(file){
  if(typeof file!=='string'||!/^[A-Za-z]:\\/.test(file)||/[\x00-\x1f\x7f]/.test(file)||file.indexOf(':',2)>=0||file.split(/[\\/]/).includes('..')||!/\.(jpe?g|png|webp)$/i.test(file))
    throw Error('暂只接收本机图片');
  await assertPlainLocalAncestors(file);
  const st=await fs.lstat(file,{bigint:true});
  if(!st.isFile()||st.isSymbolicLink()||st.size>BigInt(MAX_CLIPBOARD_IMAGE))throw Error('无法读取或文件过大');
  const handle=await fs.open(file,fsc.O_RDONLY|(fsc.O_NOFOLLOW||0));
  try{
    const fst=await handle.stat({bigint:true});
    if(!fst.isFile()||fst.dev!==st.dev||fst.ino!==st.ino||fst.size>BigInt(MAX_CLIPBOARD_IMAGE))throw Error('无法读取或文件过大');
    const chunks=[];let total=0;const buf=Buffer.alloc(65536);
    while(true){
      const {bytesRead}=await handle.read(buf,0,buf.length,null);
      if(!bytesRead)break;
      total+=bytesRead;
      if(total>MAX_CLIPBOARD_IMAGE)throw Error('无法读取或文件过大');
      chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
    }
    const post=await fs.lstat(file,{bigint:true});
    if(!post.isFile()||post.isSymbolicLink()||post.dev!==fst.dev||post.ino!==fst.ino)throw Error('无法读取或文件过大');
    return Buffer.concat(chunks,total);
  }finally{await handle.close();}
}
function createClipboardBridge({clipboard,rpc,owner}){
  function call(project_id,action,paths){
    const win=owner?.();
    if(!win||win.isDestroyed?.())throw Error('画布窗口已关闭');
    const raw=win.getNativeWindowHandle();
    const handle=raw.length===8?raw.readBigUInt64LE():raw.readUInt32LE();
    return rpc({project_id,action,owner:handle.toString(),paths});
  }
  return {
    copyFiles:(id,files)=>call(id,'copy',files.map(item=>item.path)),
    readClipboard:async(id,sequenceOnly,importBytes,expectedSequence)=>{
      if(sequenceOnly)return call(id,'sequence');
      const {paths=[],sequence}=await call(id,'paste');
      const changed=()=>Error('剪贴板已改变，请重新粘贴');
      if(expectedSequence!==undefined&&expectedSequence!==sequence)throw changed();
      const items=[],errors=[];
      if(paths.length){
        if(paths.length>MAX_CLIPBOARD_FILES)throw Error(`单次最多粘贴 ${MAX_CLIPBOARD_FILES} 个图片文件`);
        // Copy one at a time to keep large multi-file pastes bounded. A Windows
        // "cut" never removes a source file when the destination is a project.
        for(const file of paths){
          try{
            const bytes=await readBoundedLocalImage(file);
            items.push(await importBytes(id,bytes,path.basename(file)));
          }catch(e){errors.push({name:path.basename(String(file||'')),error:e.message});}
        }
      }else{
        const image=clipboard.readImage();
        if((await call(id,'sequence')).sequence!==sequence)throw changed();
        if(!image.isEmpty()){
          const size=typeof image.getSize==='function'?image.getSize():null;
          if(size&&(size.width>MAX_CLIPBOARD_IMAGE_DIM||size.height>MAX_CLIPBOARD_IMAGE_DIM||size.width*size.height>MAX_CLIPBOARD_IMAGE_PIXELS)){
            throw Error('剪贴板图片尺寸过大');
          }
          items.push(await importBytes(id,image.toPNG(),'剪贴板.png'));
        }
      }
      return {sequence,items,errors};
    }
  };
}
module.exports={createClipboardBridge};
