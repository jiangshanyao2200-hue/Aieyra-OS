// AI-CHAIN: workspace.canvas -> desktop.ipc | The desktop owns project bytes and atomic scene commits | workspace | workspace.canvas
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash,randomUUID} = require('node:crypto');

const {projectIndex,plainDirectory,readJSON,atomic,clean}=require('../../Client/Desktop/host/project-index.cjs');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const asset = /^[0-9a-f]{64}\.(png|jpg|webp)$/;
const maxImage = 64*1024*1024;
const text = (s,n=140) => typeof s==='string' && s.length<=n && s.length>0;

async function intact(file,expected){
  const st=await fs.lstat(file);
  if(!st.isFile()||st.isSymbolicLink()||st.size>maxImage)throw Error('图片不再可用');
  const raw=await fs.readFile(file);
  if(sha(raw)!==expected)throw Error('原图校验未通过，请从来源恢复');
  return raw;
}
// Plain, bounded PNG metadata only. Do not ingest workflow JSON, compressed
// fields or arbitrary text into a prompt. The archive form remains editable.
function embeddedPrompt(raw){
  let description='';
  for(let i=8,n=0;i+12<=raw.length&&n<4096;n++){
    const length=raw.readUInt32BE(i),type=raw.toString('ascii',i+4,i+8);
    const start=i+8,end=start+length;
    if(end+4>raw.length||type==='IEND')break;
    i=end+4;
    if(length>96080||!['tEXt','iTXt'].includes(type))continue;
    const chunk=raw.subarray(start,end),split=chunk.indexOf(0);
    if(split<1||split>32)continue;
    const key=chunk.toString('ascii',0,split).toLowerCase();
    if(!['description','prompt','parameters'].includes(key))continue;
    let offset=split+1;
    if(type==='iTXt'){
      if(chunk[offset]!==0)continue;
      const lang=chunk.indexOf(0,offset+2);
      if(lang<0)continue;
      offset=chunk.indexOf(0,lang+1)+1;
      if(!offset)continue;
    }
    let value=chunk.toString('utf8',offset).trim();
    if(value.includes('�')&&type==='tEXt')value=chunk.toString('latin1',offset).trim();
    if(!value||/^[{[]/.test(value)||value.includes('\0')||value.length>24000)continue;
    if(key==='description')description=value;
    else return value;
  }
  return description;
}
function imageKind(bytes){
  if(bytes.length>=24 && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';
  if(bytes.length>=12&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'jpg';
  if(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP')return 'webp';
  throw Error('请使用 PNG、JPEG 或 WebP 图片');
}
function validateScene(scene,projectId,{saving=false}={}){
  if(!scene||scene.canvasSchemaVersion!==1||scene.projectId!==projectId||
     !Array.isArray(scene.placements)||!scene.artifacts||!Array.isArray(scene.folders)||
     !Number.isFinite(scene.camera?.x)||!Number.isFinite(scene.camera?.y)||
     !(scene.camera.scale>=.25&&scene.camera.scale<=4))throw Error('画布记录或项目标识无效');
  const ids=new Set();
  for(const [id,item] of Object.entries(scene.artifacts)){
    if(!text(id)||item.artifactId!==id||!Array.isArray(item.versions)||!item.versions.length)throw Error('作品缺少版本');
    const versions=new Set();
    for(const v of item.versions){
      if(!text(v.versionId)||versions.has(v.versionId)||typeof v.file!=='string'||!asset.test(v.file)||v.sha256!==v.file.split('.')[0]||
         !(v.width>0&&v.height>0))throw Error('作品版本无效');
      if(v.score!==undefined&&(!Number.isInteger(v.score)||v.score<1||v.score>100))throw Error('评分须为 1 到 100 的整数');
      if(v.grade!==undefined&&!['C','B','A','S','SR','SSR'].includes(v.grade))throw Error('满意度无效');
      if(v.rating!==undefined&&(!Number.isInteger(v.rating)||v.rating<1||v.rating>10))throw Error('评分为 1 到 10 分');
      if(v.promptDraft!==undefined&&(typeof v.promptDraft!=='string'||v.promptDraft.length>24000))throw Error('提示词过长');
      if(v.comment!==undefined&&(typeof v.comment!=='string'||v.comment.length>500))throw Error('评价最多 500 字');
      versions.add(v.versionId);
    }
    if(item.adoptedVersionId&&!versions.has(item.adoptedVersionId))throw Error('定稿版本不存在');
  }
  if(scene.bin!==undefined){
    if(!Array.isArray(scene.bin))throw Error('回收站无效');
    const known=new Set(scene.placements.map(p=>p.placementId));
    for(const entry of scene.bin){
      const p=entry?.card;
      if(!p||!text(p.placementId)||known.has(p.placementId)||![p.x,p.y].every(Number.isFinite)||
        !scene.artifacts[p.artifactId]?.versions?.some(v=>v.versionId===p.activeVersionId))throw Error('回收站作品无效');
      known.add(p.placementId);
    }
  }
  if(scene.templates!==undefined&&(!Array.isArray(scene.templates)||scene.templates.length>100||
    scene.templates.some(t=>!t||!text(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>80||
    typeof t.prompt!=='string'||!t.prompt.trim()||t.prompt.length>24000||!Array.isArray(t.refs)||t.refs.length>8||
    t.refs.some(r=>!r||r.projectId!==scene.projectId||!text(r.placementId)||!text(r.versionId)||!text(r.artifactId)||!asset.test(r.file)))))throw Error('提示词模板无效');
  const folders=new Set(scene.folders.map(f=>f.containerId));
  if(folders.size!==scene.folders.length)throw Error('图片容器重复');
  for(const f of scene.folders){
    if(f.size&&(!Number.isFinite(f.size.width)||!Number.isFinite(f.size.height)||f.size.width<218||f.size.height<190||f.size.width>12000||f.size.height>64000))throw Error('图片容器尺寸无效');
  }
  for(const p of scene.placements){
    const item=scene.artifacts[p.artifactId];
    if(!item?.versions?.some(v=>v.versionId===p.activeVersionId)||
       (p.containerId&&!folders.has(p.containerId))||!text(p.placementId)||ids.has(p.placementId)||
       !Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error('画布摆放失去来源');
    ids.add(p.placementId);
  }
  if(scene.links!==undefined){
    if(!Array.isArray(scene.links))throw Error('图片连线无效');
    // Historical snapshots stay readable. A new write must not introduce
    // a direct wire between a folder and one of its own active pictures.
    const parent=saving?new Map(scene.placements.map(p=>[p.placementId,p.containerId])):null;
    const endpoints=new Set(folders);
    for(const {card,folder} of scene.bin||[]){
      ids.add(card.placementId);
      if(folder)endpoints.add(folder.containerId);
    }
    for(const id of endpoints){
      if(!text(id)||ids.has(id))throw Error('画布端点编号无效');
      ids.add(id);
    }
    const seen=new Set();
    for(const link of scene.links){
      if(!link||!ids.has(link.from)||!ids.has(link.to)||link.from===link.to)throw Error('图片连线失去端点');
      if(parent&&(parent.get(link.from)===link.to||parent.get(link.to)===link.from))throw Error('容器和自己的图片无需连接');
      for(const side of [link.fromSide,link.toSide])if(side!==undefined&&!['left','right','top','bottom'].includes(side))throw Error('图片连线方向无效');
      const key=JSON.stringify([link.from,link.to].sort());
      if(seen.has(key))throw Error('图片连线重复');
      seen.add(key);
    }
  }
  return scene;
}

// Single writer per desktop. The renderer only gets opaque project/asset identifiers.
function createCanvasStore({dataRoot,decodeImage,downloads,generatedRoot,chooseExport,trashItem}){
  const {catalog,project,open:select}=projectIndex(dataRoot);
  const snapshots=require('./snapshots.cjs')(validateScene,atomic,asset);
  const trash=require('./trash.cjs')({dataRoot,trashItem,project,catalog,snapshots,plainDirectory,intact,imageKind});
  let jobs=Promise.resolve();
  function serial(fn){const next=jobs.then(fn);jobs=next.catch(()=>{});return next;}
  const open=p=>select(p,(...args)=>snapshots.load(...args));
  async function scene(id){return (await snapshots.load(await project(id),id))?.scene;}
  async function save(p,beforeCommit){
    const dir=await project(p.projectId);
    return snapshots.save(dir,p,beforeCommit);
  }
  // Reading a receipt must never open or repair a project. Reuse the real
  // snapshot validator, and verify only the original named by that order.
  // Remember one reference from a real open, never a prompt or image.
  let reopened;
  function rememberOpen(result,jobs){
    reopened=null;
    let last;
    for(const job of jobs)if(job.state==='completed'&&job.output&&(!last||job.changed>=last.changed))last=job;
    if(!last)return;
    const s=result.scene,r=s?.placed?.[last.id];
    if(!r||r.artifactId!==last.artifactId||!s.placements.some(p=>p.placementId===r.placementId&&p.artifactId===r.artifactId))return;
    const v=s.artifacts[r.artifactId]?.versions.find(x=>x.versionId===r.versionId);
    if(v?.requestId!==last.id||v.file!==last.output.file||v.sha256!==last.output.sha256)return;
    reopened={projectId:result.current,id:last.id,at:last.changed,placement:r.placementId,version:r.versionId};
  }
  async function inspectDelivery(job){
    const {projectId,id,output}=job;
    if(!output||!job.artifactId)return {stage:'receipt'};
    let dir,s;
    try{
      dir=await project(projectId,true);
      s=(await snapshots.load(dir,projectId))?.scene;
    }catch{return {stage:'snapshot'};}
    const iris=Array.isArray(s?.irisTurns)&&s.irisTurns.some(t=>t?.orderId===id&&
      t.id==='iris-'+id.slice(7)&&['ordered','drawing'].includes(t.state));
    const result=stage=>({stage,iris});
    const r=s?.placed?.[id];
    if(!r)return result('unplaced');
    if(r.artifactId!==job.artifactId||!r.versionId||!r.placementId)return result('mismatch');
    const card=s.placements.find(p=>p.placementId===r.placementId);
    if(!card){
      const b=s.bin?.find(row=>row.card?.placementId===r.placementId)?.card;
      // A placement marker intentionally survives removal to prevent re-insertion.
      return result(b?.artifactId===r.artifactId?'recycled':b?'mismatch':'detached');
    }
    if(card.artifactId!==r.artifactId)return result('mismatch');
    const art=s.artifacts[r.artifactId],version=art?.versions.find(v=>v.versionId===r.versionId);
    if(!version||version.requestId!==id||version.file!==output.file||version.sha256!==output.sha256||
       !asset.test(version.file)||job.reference&&version.parentVersionId!==job.reference.versionId)return result('mismatch');
    try{
      const assets=path.join(dir,'assets');
      await plainDirectory(assets,true);
      await intact(path.join(assets,version.file),version.sha256);
    }catch{return result('original');}
    const opened=reopened?.projectId===projectId&&reopened.id===id&&reopened.at===job.changed&&
      reopened.placement===r.placementId&&reopened.version===r.versionId;
    return {...result(opened?'reopened':'saved'),otherVersion:(card.pinnedVersionId||card.activeVersionId)!==r.versionId};
  }
  async function media(id,file){
    if(!asset.test(file))throw Error('图片标识无效');
    const dir=await project(id);
    await plainDirectory(path.join(dir,'assets'));
    return path.join(dir,'assets',file);
  }
  async function read(id,file){return intact(await media(id,file),file.split('.')[0]);}
  async function importBytes(id,bytes,name){
    if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>maxImage)throw Error('每张图片须小于等于 64 MiB');
    const raw=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const ext=imageKind(raw),hash=sha(raw),file=hash+'.'+ext;
    const target=await media(id,file);
    const thumb=decodeImage(raw,{size:512,thumbnail:false});
    try{await intact(target,hash);}
    catch(e){if(e.code!=='ENOENT')throw e;await atomic(target,raw);}
    await atomic(target+'.preview',thumb.data);
    const prompt=ext==='png'&&embeddedPrompt(raw);
    return {file,sha256:hash,name:clean(name)||'图片.'+ext,width:thumb.width,height:thumb.height,bytes:raw.length,...(prompt?{prompt}:{})};
  }
  async function importGenerated(id,image){
    const raw=await generated(image);
    // Receipt import and a last-reference removal must never race over one hash.
    return serial(()=>importBytes(id,raw,'作品.'+imageKind(raw)));
  }
  async function generated(image){
    if(!image||!/^[0-9a-f]{64}$/.test(image.id)||path.dirname(image.path)!==path.resolve(generatedRoot))throw Error('生成结果来源不一致');
    return intact(image.path,image.id);
  }
  async function preview(id,file,full,edge){
    const src=await media(id,file);
    let data;
    if(!full&&(edge===1024||edge===2048))data=decodeImage(await read(id,file),{size:edge,thumbnail:false}).data;
    else if(!full){
      // A cache file cannot stand in for a recycled original.
      const original=await fs.lstat(src);
      if(!original.isFile()||original.isSymbolicLink())throw Error('图片不再可用');
      try{
        const st=await fs.lstat(src+'.preview');
        if(st.isFile()&&!st.isSymbolicLink()&&st.size<=4*1024*1024)data=await fs.readFile(src+'.preview');
      }catch(e){if(e.code!=='ENOENT')throw e;}
      if(!data){
        data=decodeImage(await read(id,file),{size:512,thumbnail:false}).data;
        await atomic(src+'.preview',data);
      }
    }else data=await read(id,file);
    const type=full?file.split('.')[1]:'png';
    return {url:'data:image/'+(type==='jpg'?'jpeg':type)+';base64,'+data.toString('base64')};
  }
  async function exportClipboard(id,refs){
    const base=path.join(await project(id),'clipboard');
    await plainDirectory(base);
    const dir=path.join(base,randomUUID()),files=[];
    await fs.mkdir(dir);
    try{
      // CF_HDROP flattens the list into one destination directory.
      for(const ref of refs)files.push(await writeExport(await read(id,ref.file),ref,dir,false));
      return files;
    }catch(error){
      // Never remove a published batch or an unrelated file.
      for(const f of files)await fs.unlink(f.path).catch(()=>{});
      await fs.rmdir(dir).catch(()=>{});
      throw error;
    }
  }
  async function exportImage(id,ref,{directory,replace=false}={}){
    const raw=await read(id,ref.file);
    let dir=directory;
    if(!dir){
      let base;
      try{base=typeof downloads==='function'?downloads():downloads;}catch{}
      if(base&&path.isAbsolute(base))dir=path.join(base,'Aieyra OS');
      else{
        if(!chooseExport)throw Error('未找到下载目录，请另选保存位置');
        dir=directory=await chooseExport();
        if(!dir)return {cancelled:true};
      }
    }
    // Only a deliberate command in the viewer may replace an export in
    // Downloads. Clipboard, alternate folders and rescues always use wx.
    return writeExport(raw,ref,dir,replace&&!directory);
  }
  async function rescueImage(image,directory){
    const raw=await generated(image);
    return writeExport(raw,{name:'作品',versionId:'原回执'},directory,false);
  }
  async function writeExport(raw,ref,dir,replace){
    const hash=sha(raw);
    await plainDirectory(dir);
    const ext='.'+imageKind(raw);
    let base=clean(ref.name).replace(/\.(png|jpeg|jpg|webp)$/i,'')||'作品';
    if(/^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(base))base='_'+base;
    const version=clean(ref.versionId)||'v1';
    if(replace){
      const name=base+ext,file=path.join(dir,name);
      const original=await fs.lstat(file).catch(e=>{if(e.code!=='ENOENT')throw e;});
      if(original){
        if(!original.isFile()||original.isSymbolicLink()||original.size>maxImage)throw Error('同名项无法安全替换，请另存');
        const old=await fs.readFile(file),previous=sha(old);
        if(hash===previous)return {name,path:file,sha256:hash,unchanged:true};
        if(imageKind(old)!==imageKind(raw))throw Error('同名文件与图片格式不同，请另存');
        const kept=await writeExport(old,{name:base.slice(0,106)+'_替换前',versionId:'原件'},dir,false);
        await intact(file,previous);
        await atomic(file,raw);
        await intact(file,hash);
        return {name,path:file,sha256:hash,retained:kept.name};
      }
    }
    for(let n=0;n<10000;n++){
      const name=base+(n?'_'+version+(n>1?'_'+n:''):'')+ext;
      const file=path.join(dir,name);
      let target;
      try{target=await fs.open(file,'wx',0o600);}catch(e){if(e.code==='EEXIST')continue;throw e;}
      try{
        try{await target.writeFile(raw);await target.sync();}finally{await target.close();}
        await intact(file,hash);
        return {name,path:file,sha256:hash,renamed:n>0};
      }catch(e){await fs.unlink(file).catch(()=>{});throw e;}
    }
    throw Error('同名版本太多，请修改作品名');
  }
  return {open,save,scene,rememberOpen,inspectDelivery,trash,importBytes,importGenerated,media,read,preview,exportImage,exportClipboard,rescueImage,catalog,project,serial,flush:()=>jobs};
}
module.exports={createCanvasStore,readJSON,atomic,clean};
