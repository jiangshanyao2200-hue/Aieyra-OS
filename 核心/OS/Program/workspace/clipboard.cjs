// AI-CHAIN: desktop.ipc -> workspace.canvas | Native file clipboard, with bounded user-initiated imports only.
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
function createClipboardBridge({clipboard,rpc,owner}){
  function call(project_id,action,paths){
    const raw=owner().getNativeWindowHandle();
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
        // Copy one at a time to keep large multi-file pastes bounded. A Windows
        // "cut" never removes a source file when the destination is a project.
        for(const file of paths){
          try{
            if(!/^[A-Za-z]:\\/.test(file)||!/\.(jpe?g|png|webp)$/i.test(file))throw Error('暂只接收本机图片');
            const st=await fs.lstat(file);
            if(!st.isFile()||st.isSymbolicLink()||st.size>64*1024*1024)throw Error('无法读取或文件过大');
            items.push(await importBytes(id,await fs.readFile(file),path.basename(file)));
          }catch(e){errors.push({name:path.basename(file),error:e.message});}
        }
      }else{
        const image=clipboard.readImage();
        if((await call(id,'sequence')).sequence!==sequence)throw changed();
        if(!image.isEmpty())items.push(await importBytes(id,image.toPNG(),'剪贴板.png'));
      }
      return {sequence,items,errors};
    }
  };
}
module.exports={createClipboardBridge};
