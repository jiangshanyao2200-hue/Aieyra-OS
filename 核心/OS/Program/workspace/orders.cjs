// AI-CHAIN: workspace.canvas -> core.rpc | Write intent before dispatch. A reload only reads the original order.
// AI-NODE: workspace.receipt | 回执记录 | Program/workspace/orders.cjs | studio.persist, studio.orders, studio.recovery
// AI-CHAIN: workspace.receipt -> workspace.original | 版本与原件索引 | studio | studio.persist
'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const {readOrder,writeOrder}=require('./order-records.cjs');

const validId=id=>typeof id==='string'&&/^canvas-[a-z0-9][a-z0-9_-]{0,82}$/.test(id);
const {running,matchOrder,verifyReceipt,checkAdmission,updateIndex}=require('./order-policy.cjs');
const reason=e=>String(e?.message||e||'图像服务暂时不可用').slice(0,400);

function checkedImages(scene,ref,projectId){
  if(!ref)return [];
  if(ref.related!==undefined&&!Array.isArray(ref.related))throw Error('参考图格式不正确');
  const refs=[ref,...(ref.related||[])],seen=new Set();
  if(refs.length>8)throw Error('一次最多引用 8 张图片');
  for(const [i,r] of refs.entries()){
    const id=r&&r.placementId+'/'+r.versionId;
    if(!r||i&&r.related||seen.has(id)||r.projectId!==projectId||
      !scene?.placements.some(p=>p.placementId===r.placementId&&p.artifactId===r.artifactId)||
      !scene.artifacts?.[r.artifactId]?.versions?.some(v=>v.versionId===r.versionId&&v.file===r.file))
      throw Error('参考图位置或版本已变化，请重新选择');
    seen.add(id);
  }
  return refs;
}
function createCanvasOrders({store,imageCall,notify=()=>{}}){
  const active=new Map(),recovering=new Map(),indices=new Map();
  async function jobPath(projectId,id){
    if(!validId(id))throw Error('无法识别绘图请求');
    const dir=path.join(await store.project(projectId),'orders');
    await fs.mkdir(dir,{recursive:true});
    if((await fs.lstat(dir)).isSymbolicLink())throw Error('绘图目录已改变');
    return path.join(dir,id+'.json');
  }
  async function models(projectId,refresh=false){
    await store.project(projectId);
    const data=await imageCall({action:'models',project_id:projectId,...(refresh?{refresh:true}:{})});
    if(data?.owner?.project_id!==projectId||data.owner.actor_id!=='artist-default'||
       data.owner.region_id!=='artist-default'||!data.owner.session_id)throw Error('无法定位绘图专家');
    return data;
  }
  async function setAccess({projectId,enabled,revision}){
    await store.project(projectId);
    if(typeof enabled!=='boolean'||!Number.isSafeInteger(revision))throw Error('请重新读取工作区权限');
    return imageCall({action:'access',project_id:projectId,actor_id:'artist-default',enabled,revision});
  }
  function publicJob(job,copied=true){
    const {owner,signature,cachedImage,...rest}=job;
    if(!copied)rest.copyWarning=true;
    if(cachedImage&&job.state==='persistence_failed')rest.savable=true;
    return structuredClone(rest);
  }
  // Admission, including checks across distinct request ids, and the first
  // journal write are one short transaction. Never hold this queue while
  // sending a generation to the provider or waiting for a cancellation.
  async function reserve(job,check,agentCheck,access){
    return store.serial(async()=>{
      const {projectId,id}=job;
      const before=await read(projectId,id);
      if(before)return {joined:check(before)};
      if((await store.catalog()).current!==projectId)throw Error('画布已切换，未提交');
      let index=indices.get(projectId);
      if(!index||[...index.values()].some(j=>j.recordUnavailable)){
        index=new Map();
        const jobs=await list(projectId);
        for(const item of jobs)updateIndex(index,item);
        // Clock ties and restored ledgers can list a replacement before its parent.
        for(const item of jobs)if(item.reissueOf)updateIndex(index,item);
        if(indices.size>=8)indices.delete(indices.keys().next().value);
        indices.set(projectId,index);
      }
      const scene=job.reference||agentCheck?await store.scene(projectId):null;
      checkAdmission(index,job,!!agentCheck,scene?.irisTurns);
      if(job.reference){
        const p=scene?.placements.find(p=>p.placementId===job.reference.placementId&&p.artifactId===job.reference.artifactId);
        if(!p||p.coordRef&&p.coordRef!==job.coord||
           !scene.artifacts?.[job.reference.artifactId]?.versions?.some(v=>v.versionId===job.reference.versionId&&v.file===job.reference.file))
          throw Error('参考图位置或版本已改变，未提交');
        checkedImages(scene,job.reference,projectId);
        if(agentCheck)await agentCheck(scene,access);
      }else if(agentCheck)await agentCheck(scene,access);
      job.changed=Date.now();
      const copied=await writeOrder(await jobPath(projectId,id),job);
      active.set(projectId+'/'+id,job);updateIndex(index,job);
      return {reserved:publicJob(job,copied)};
    });
  }
  async function save(job){
    const snapshot=structuredClone(job);
    return store.serial(async()=>{
      const {projectId,id}=snapshot;
      const before=await read(projectId,id,{repair:true});
      // An earlier status query or concurrent cancel can return after recovery,
      // persistence failure, or cancellation. It may not erase bytes, drop a
      // paid cachedImage, undo a ledger repair, or restart a stopped task.
      if(before?.output&&(!snapshot.output||!before.accountingPending||snapshot.output.sha256!==before.output.sha256)||
         (before?.state==='cancelled'||before?.state==='failed')&&!snapshot.output&&!snapshot.cachedImage||
         before?.cachedImage&&!snapshot.output&&(!snapshot.cachedImage||snapshot.state!=='persistence_failed')||
         before?.state==='unknown'&&running.has(snapshot.state))
        return publicJob(before);
      if(before?.cancelRequested){
        snapshot.cancelRequested=true;
        if(running.has(snapshot.state))snapshot.state='cancelling';
      }
      snapshot.changed=Math.max(Date.now(),(before?.changed||0)+1);
      job.changed=snapshot.changed;
      const live=active.get(projectId+'/'+id);
      if(live&&live!==job){
        if(snapshot.cancelRequested)live.cancelRequested=true;
        live.changed=snapshot.changed;
      }
      const copied=await writeOrder(await jobPath(projectId,id),snapshot);
      const index=indices.get(projectId);
      if(index)updateIndex(index,snapshot);
      const result=publicJob(snapshot,copied);
      notify({projectId,job:result});
      return result;
    });
  }
  async function read(projectId,id,options){
    return readOrder(await jobPath(projectId,id),projectId,id,options);
  }
  async function list(projectId,summary=false,repair=false,onSummary){
    const dir=path.join(await store.project(projectId,summary),'orders');
    let files;
    try{
      const st=await fs.lstat(dir);
      if(!st.isDirectory()||st.isSymbolicLink())throw Error('绘图目录已改变');
      // A missing primary still has a receipt. Never forget the original id.
      files=[...new Set((await fs.readdir(dir))
        .filter(f=>f.endsWith('.json')||f.endsWith('.json.safe'))
        .map(f=>f.endsWith('.safe')?f.slice(0,-10):f.slice(0,-5)).filter(validId))];
    }catch(e){if(e.code==='ENOENT')return [];throw e;}
    const items=[];
    for(let i=0;i<files.length;i+=12){
      const rows=await Promise.all(files.slice(i,i+12).map(async id=>{
        try{
          const job=await readOrder(path.join(dir,id+'.json'),projectId,id,{summary,repair});
          if(job)return job;
          throw Error('绘图记录在读取时已改变');
        }catch(error){
          if(summary)throw error;
          // Expose no fields from an unverified record. Keep this project
          // readable while a missing payment identity blocks new submissions.
          indices.delete(projectId);
          return {id,projectId,state:'unknown',recordUnavailable:true,prompt:'',changed:0,started:0};
        }
      }));
      for(const job of rows)if(job){
        if(summary)onSummary?.(job);
        items.push(summary?shortStatus(job):publicJob(job));
      }
    }
    return items.sort((a,b)=>a.started-b.started||a.id.localeCompare(b.id));
  }
  // The hub is an observer. A missing folder, an interrupted preparation or
  // an unverified record is never repaired, queried remotely or resubmitted.
  async function activity(){
    const {current:projectId}=await store.catalog();
    if(!projectId)return {projectId:null,jobs:[]};
    let newest;
    const jobs=await list(projectId,true,false,job=>{
      if(job.state==='completed'&&(!newest||newest.changed<job.changed||newest.changed===job.changed&&
        (newest.started<job.started||newest.started===job.started&&newest.id.localeCompare(job.id)<0)))newest=job;
    });
    let last;
    const pending=[];
    const newerJob=(a,b)=>!b||b.changed<a.changed||b.changed===a.changed&&(b.started<a.started||b.started===a.started&&b.id.localeCompare(a.id)<0);
    for(const job of jobs){
      if(['completed','cancelled','failed'].includes(job.state)){
        if(newerJob(job,last))last=job;
      }else pending.push(job);
    }
    let delivery;
    if(last?.state==='completed'&&newest?.id===last.id){
      const proof=await store.inspectDelivery(newest);
      delivery={id:last.id,changed:last.changed,...proof};
    }
    if((await store.catalog()).current!==projectId)throw Error('当前项目已变化，请重新打开中枢');
    if(last)pending.push(last);
    return {projectId,jobs:pending,...(delivery?{delivery}:{})};
  }
  function shortStatus(job){
    const id=job.id;
    const state=running.has(job.state)?active.has(job.projectId+'/'+id)?job.state:'interrupted':
      ['unknown','interrupted','persistence_failed','accounting_failed','cancelled','completed','failed'].includes(job.state)?job.state:'unknown';
    const started=Number.isSafeInteger(job.started)?job.started:0;
    return {id,state,started,changed:Number.isSafeInteger(job.changed)?job.changed:started};
  }
  function control(job,action){
    return imageCall({...job.owner,action,batch_id:job.id});
  }
  async function apply(job,reply,{exiting=false}={}){
    verifyReceipt(job,reply);
    if(job.output){
      if(!job.accountingPending)return publicJob(job);
      if(reply.state==='completed'&&!reply.accounting_error&&reply.completed===1&&reply.images?.[0]?.id===job.output.sha256){
        job.usage=reply.usage||job.usage;
        job.state='completed';delete job.accountingPending;job.error='';
        return save(job);
      }
      return publicJob(job);
    }
    job.submitted=reply.submitted;
    job.usage=reply.usage||[];
    job.cancelRequested=!!(job.cancelRequested||reply.cancel_requested);
    job.state=reply.remote_unknown?'unknown':reply.state;
    if(job.state==='prepared'&&(exiting||!active.has(job.projectId+'/'+job.id)))job.state='interrupted';
    if(job.cancelRequested&&['prepared','running'].includes(job.state))job.state='cancelling';
    job.error=reply.failed?.[0]?.message||'';
    const image=reply.images?.[0];
    if(image&&reply.completed===1){
      job.accountingPending=Boolean(reply.accounting_error||reply.state==='accounting_failed');
      try{
        job.cachedImage={id:image.id,path:image.path};
        job.output=await store.importGenerated(job.projectId,job.cachedImage);
        delete job.cachedImage;
        job.state=job.accountingPending?'accounting_failed':'completed';
        job.error=job.accountingPending?'用量回执待保存':'';
      }catch(e){job.state='persistence_failed';job.error=reason(e);}
    }
    return save(job);
  }
  async function refresh(job,action='status',opts){
    let reply;
    try{
      reply=await control(job,action);
      // A stale or foreign response must not block reopening every other
      // work in the project. Keep this order uncertain until it reconciles.
      verifyReceipt(job,reply);
    }
    catch(e){
      if(job.output)return publicJob(job);
      if(!['cancelled','failed','persistence_failed'].includes(job.state))job.state='unknown';
      job.error=reason(e);
      return save(job);
    }
    return apply(job,reply,opts);
  }
  // An intent already committed to disk can never fall through to create on
  // replay, including the uncertain window between the two host processes.
  async function submit(p,admitted,checkSelection){
    const {projectId,id}=p;
    const prompt=typeof p.prompt==='string'?p.prompt.trim():'';
    if(!validId(id)||!prompt||prompt.length>24000)throw Error('请输入有效的绘图要求');
    const model=p.model;
    const ref=p.reference;
    if(p.reissueOf!==undefined&&(!validId(p.reissueOf)||p.reissueOf===id))throw Error('请核对原请求号');
    if(ref&&ref.projectId!==projectId)throw Error('不能直接使用别的项目的引用，请先复制原件');
    // A confirmed reissue inherits the original format even after a reload.
    // A renderer cannot request a different paid size via the retry path.
    const size=p.reissueOf?(await read(projectId,p.reissueOf))?.size:checkSelection?p.size:undefined;
    p={...p,size};
    const k=projectId+'/'+id;
    const check=job=>{matchOrder(job,p);return publicJob(job);};
    if(active.has(k))return check(active.get(k));
    const saved=await read(projectId,id);
    if(saved)return check(saved);
    const {owner,models:available,access}=await models(projectId);
    if(access&&!access.enabled)throw Error('当前项目已暂停绘图，草稿已保留');
    const route=available.find(m=>m.ready&&m.profile_id===model?.profile_id&&m.model_id===model?.model_id&&m.config_revision===model?.config_revision);
    if(!route)throw Error('模型连接已改变，请重新选择。草稿已保留');
    if(ref&&!route.edit)throw Error('当前模型仅支持文生图，参考图和文字已保留');
    // Only the verified Iris grant may derive a new work from a bound
    // reference. The source still goes through version and file checks.
    const independent=!!(ref&&checkSelection&&p.independent);
    const payload={...owner,action:'create',request_id:id,prompt,...(size?{size}:{}),operation:ref?'edit':'generate',
      model_binding:{profile_id:route.profile_id,model_id:route.model_id,config_revision:route.config_revision},
      coord_ref:p.coord,target_artifact_id:p.artifactId};
    if(ref){
      const scene=await store.scene(projectId);
      const version=scene?.artifacts?.[ref.artifactId]?.versions?.find(v=>v.versionId===ref.versionId);
      if(!version||version.file!==ref.file||(independent?scene.artifacts[p.artifactId]||scene.placements.some(x=>x.placementId===p.placementId):
         ref.artifactId!==p.artifactId||ref.placementId!==p.placementId)||
        !scene.placements.some(card=>card.placementId===ref.placementId&&card.artifactId===ref.artifactId))throw Error('参考图版本已变化，尚未发送');
      payload.images=[];
      for(const source of checkedImages(scene,ref,projectId)){
        await store.read(projectId,source.file);
        payload.images.push(await store.media(projectId,source.file));
      }
      payload.source_artifact_id=ref.artifactId;
      payload.source_version_id=ref.versionId;
    }
    const job={projectId,id,owner,prompt,...(size?{size}:{}),model:payload.model_binding,reference:ref||null,...(independent?{independent:true}:{}),
      coord:p.coord,artifactId:p.artifactId,placementId:p.placementId,position:p.position,
      started:Date.now(),state:'queued',submitted:0,reissueOf:p.reissueOf};
    const {reserved,joined}=await reserve(job,check,checkSelection,access);
    if(joined)return joined;
    try{
      notify({projectId,job:reserved});
      admitted?.(reserved);
      let created;
      try{created=await imageCall(payload);verifyReceipt(job,created);}
      catch(e){job.error=reason(e);job.state='failed';return await save(job);}
      if(job.cancelRequested)return await refresh(job,'cancel',{exiting:true});
      if(created.state!=='prepared')return await apply(job,created,{exiting:true});
      job.state='submitting';
      await save(job);
      if(job.cancelRequested)return await refresh(job,'cancel',{exiting:true});
      let result;
      try{result=await control(job,'run');}
      catch(e){job.error=reason(e);return await refresh(job,'status',{exiting:true});}
      try{return await apply(job,result,{exiting:true});}
      catch(e){
        // A response with an invalid binding is never imported. Preserve the
        // request as uncertain so another submit cannot cause a second charge.
        if(job.output||job.cachedImage)throw e;
        job.state='unknown';job.error=reason(e);return await save(job);
      }
    }finally{active.delete(k);}
  }
  // Double-clicks from the conversation and the canvas must share the
  // initial read too, including a local retry of already cached bytes.
  function query(p){
    if(p.action!=='recover')return queryOnce(p);
    const k=JSON.stringify([p.projectId,p.id]);
    if(!recovering.has(k))recovering.set(k,queryOnce(p).finally(()=>recovering.delete(k)));
    return recovering.get(k);
  }
  async function queryOnce(p){
    const live=active.get(p.projectId+'/'+p.id);
    // Operate on an isolated snapshot so concurrent cancel/status queries never
    // mutate submit()'s live job object across await points.
    const job=live?structuredClone(live):await read(p.projectId,p.id);
    if(!job)throw Error('未找到该任务，请核对项目');
    if(job.output){
      if(!job.accountingPending||p.action!=='recover')return publicJob(job);
      return refresh(job,'recover');
    }
    if(p.action==='cancel'){
      if(!running.has(job.state)||job.cancelRequested)return publicJob(job);
      const queued=job.state==='queued';
      job.cancelRequested=true;
      job.state='cancelling';
      if(live){
        live.cancelRequested=true;
        if(running.has(live.state))live.state='cancelling';
      }
      await save(job);
      if(queued&&active.has(p.projectId+'/'+p.id))return publicJob(job);
      return refresh(job,'cancel');
    }
    if(job.state==='persistence_failed'&&job.cachedImage){
      if(p.action!=='recover')return publicJob(job);
      try{
        job.output=await store.importGenerated(job.projectId,job.cachedImage);
        delete job.cachedImage;job.state=job.accountingPending?'accounting_failed':'completed';job.error=job.accountingPending?'用量回执待保存':'';
      }catch(e){job.error=reason(e);}
      return save(job);
    }
    if(p.action==='recover'&&job.state!=='persistence_failed'&&job.state!=='accounting_failed'&&job.state!=='unknown')throw Error('当前没有可恢复的回执');
    if(active.has(p.projectId+'/'+p.id)&&running.has(job.state))return publicJob(job);
    return refresh(job,p.action==='recover'?'recover':'status');
  }
  // Resolve the file from the original private receipt. Never run or
  // recover a model request just to export already returned bytes.
  async function rescue(projectId,id,directory){
    const job=await read(projectId,id);
    if(job?.state!=='persistence_failed'||!job.cachedImage)throw Error('原回执没有待存原图，请查看任务状态');
    return store.rescueImage(job.cachedImage,directory);
  }
  return {models,setAccess,submit,query,list,activity,active,rescue,
    async prior(projectId,id){const job=await read(projectId,id);return job&&publicJob(job);}};
}
module.exports={createCanvasOrders};
