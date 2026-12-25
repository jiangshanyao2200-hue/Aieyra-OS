// AI-CHAIN: hub.agent-bridge -> workspace.artist | 用真实存档校验 Iris 的编号、命令与回执，仅限临时测试画布
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import storage from '../../核心/OS/Contracts/storage/paths.cjs';
import canvas from '../../核心/OS/Program/workspace/desktop-store.cjs';
import {createScene,addImage,makeFolder,domainId} from '../../核心/OS/Program/workspace/scene.mjs';
import {cardAddress} from '../../核心/OS/Program/workspace/address.mjs';

// Only product test artwork is read. Its full PNG is also a valid local preview.
function png(raw){
 if(raw.length<24||raw.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('测试图格式异常');
 return {width:raw.readUInt32BE(16),height:raw.readUInt32BE(20),data:raw};
}
export async function seedAgentCanvas({scratch,profileDir}){
 if(path.dirname(profileDir)!==scratch||!/^aieyra-agent-sandbox-/.test(path.basename(scratch))||
    !/^aieyra-foreground-\d+$/.test(path.basename(profileDir))||fs.lstatSync(profileDir).isSymbolicLink()||
    !fs.lstatSync(path.join(profileDir,'.agent-bound')).isFile())throw Error('只允许本次启动的测试画布');
 const dataRoot=path.join(storage.root(profileDir,'programs'),'workspace');
 if(!path.relative(profileDir,dataRoot)||path.relative(profileDir,dataRoot).startsWith('..')||
    path.isAbsolute(path.relative(profileDir,dataRoot)))throw Error('画布越出测试资料');
 for(const item of [path.dirname(dataRoot),dataRoot]){
  if(fs.existsSync(item)&&!fs.lstatSync(item).isDirectory())throw Error('隔离目录不可用');
 }
 const store=canvas.createCanvasStore({dataRoot,decodeImage:png});
 const {current:projectId,scene:prior,revision}=await store.open({});
 if(prior||revision!==0)throw Error('不能覆盖已有画布');
 const scene=createScene(projectId),cards=[];
 for(const name of ['os','config']){
  const image=fileURLToPath(new URL('../../核心/OS/Client/Desktop/assets/'+name+'.png',import.meta.url));
  const media=await store.importBytes(projectId,fs.readFileSync(image),name+'.png');
  cards.push(addImage(scene,media,{x:240+cards.length*180,y:120},domainId));
 }
 const folder=makeFolder(scene,cards.map(c=>c.placementId),'测试容器');
 const numbers=[...cards,folder].map(row=>cardAddress(scene,row));
 await store.save({projectId,revision,scene});
 const value='联测-'+randomUUID().slice(0,8),target=numbers.at(-1);
 return {projectId,numbers,args:{operation:'rename',targets:[target],value},
  async read(marker){
   const latest=await store.scene(projectId);
   const row=latest?.irisTurns?.at(-1),item=latest?.folders?.find(f=>f.containerId===folder.containerId);
   if(!row?.prompt?.includes(marker)||row.state!=='answered'||row.tool!=='画布操作'||
      !row.reply?.includes(target)||item?.name!==value||item.ids.length!==cards.length||
      !cards.every(c=>item.ids.includes(c.placementId))||latest.jobs.length)return null;
   return {reply:row.reply};
  }
 };
}
