// AI-CHAIN: workspace.canvas -> desktop.ipc | Desktop-only, project-scoped actions. No renderer-provided disk paths.
'use strict';
const {createCanvasStore}=require('./desktop-store.cjs');
const {createCanvasOrders}=require('./orders.cjs');

async function confirmProjectRead(name){
  const {dialog}=require('electron');
  const {response}=await dialog.showMessageBox({
    type:'question',title:'Workspace · 项目正文',
    message:'允许项目成员检索「'+name+'」里的文件正文？',
    detail:'仅限读取。相关片段可能随对话发送给当前选用的模型。可在项目菜单关闭，已发送的内容无法撤回。',
    buttons:['取消','允许读取'],defaultId:0,cancelId:0,noLink:true
  });
  return response===1;
}

async function confirmPlanAction(operation,revision){
  const clear=operation==='clear';
  const {response}=await require('electron').dialog.showMessageBox({
    type:clear?'warning':'question',title:'Workspace · 共享计划',
    message:clear?'清除本画布的计划和修订历史？':'让调查成员独立复核第 '+revision+' 版计划？',
    detail:clear?'现有对话、项目原件和画布作品保留。这项操作无法撤销。':'仅将当前计划交给该成员的模型，一次请求，最多 60 秒，按当前连接计费。不会读取聊天历史或执行编辑。',
    buttons:['取消',clear?'清除计划':'开始复核'],defaultId:0,cancelId:0,noLink:true
  });
  return response===1;
}

function createWorkspaceProgram(options){
  const store=createCanvasStore(options);
  const characters=require('./character-store.cjs').createCharacterStore({...options,store});
  const orders=createCanvasOrders({...options,store});
  const iris=require('./iris-agent.cjs').createIrisAgent({store,orders,characters,imageCall:options.imageCall,decodeImage:options.decodeImage});
  async function snapshot(){return store.catalog();}
  // The canvas (including a detached window) gets the active model's public
  // controls and an agent-local override. No pool write or raw profile crosses.
  async function irisParams({projectId,profileId,thinking,patch,version}){
    const current=async()=>{
      if(!projectId||(await snapshot()).current!==projectId)throw Error('画布已切换，请重新选择');
    };
    await current();
    const pool=await options.irisPool();
    const profile=pool?.models?.find(m=>m.id===profileId&&m.enabled!==false&&m.kind==='chat');
    if(!profile)throw Error('对话模型已变化，请重新选择');
    if(version!==undefined&&version!==pool.version)throw Error('模型配置已变化，请重新打开参数');
    const {id,api_protocol,compact_at_tokens,compact_effective_tokens,compact_window,compact_follows_window,
      context_limit,thinking_always}=profile;
    const result={id,api_protocol,compact_at_tokens,compact_effective_tokens,compact_window,compact_follows_window,
      context_limit,thinking_always,thinking:profile.thinking,version:pool.version};
    if(thinking||patch){
      if(thinking&&(!profile.thinking||thinking.key!==profile.thinking.key||typeof thinking.value!=='string'))
        throw Error('请重新选择思考参数');
      const resolved=await options.irisThinking(id,thinking?{key:thinking.key,value:thinking.value}:{patch});
      if(!resolved?.ok)throw Error(resolved?.errors?.[0]||'思考参数不可用');
      if(thinking)result.patch=resolved.patch;
      else result.thinking=resolved.thinking;
    }
    await current();
    return result;
  }
  const chat=require('./project-references.cjs').createProjectReferences({store,decodeImage:options.decodeImage,
    async load(projectId){
      const state=await snapshot(),project=state.projects.find(p=>p.id===projectId);
      if(!project||state.current!==projectId)throw Error('请返回原来的画布');
      const scene=await store.scene(projectId);
      if(scene&&scene.projectId!==projectId)throw Error('画布归属有误');
      return {scene:scene??{projectId,placements:[],artifacts:{},folders:[]},project};
    }
  });
  async function references(projectId){
    const scene=await store.scene(projectId);
    const {ensureNumbers,cardAddress}=await import('./address.mjs');
    if(scene)ensureNumbers(scene);
    return (scene?.placements||[]).map(p=>{
      const item=scene.artifacts[p.artifactId];
      return {id:p.placementId,projectId,artifactId:p.artifactId,versionId:p.pinnedVersionId||item.adoptedVersionId||p.activeVersionId,
        coord:cardAddress(scene,p),name:item.name,kind:'image'};
    });
  }
  async function referenceOptions(p={}){
    const catalog=await snapshot();
    const id=p.projectId||catalog.current;
    const refs=id?await references(id):[];
    return {ok:true,projects:catalog.projects,projectId:id,references:refs,items:refs,reference:refs.find(r=>r.id===p.referenceId)};
  }
  async function composerImages(p){
    const {current}=await snapshot();
    if(!current)return {ok:true,jobs:[]};
    if(p.action==='program_image_control'){
      if(!['recover','cancel','status'].includes(p.operation))throw Error('请在绘图专家处查看原请求');
      return orders.query({action:p.operation,id:p.jobId,projectId:current});
    }
    const jobs=await orders.list(current);
    return {ok:true,jobs:jobs.map(j=>({id:j.id,status:j.state==='submitting'?'running':j.state,unknown:j.state==='unknown'?1:0}))};
  }
  async function invoke(operation,p={}){
    switch(operation){
      case 'projects':return snapshot();
      case 'orderActivity':return orders.activity();
      case 'plan':{
        const {projectId,operation}=p;
        if(!['read','record','history','review','status','cancel','pause','clear'].includes(operation))throw Error('未知计划操作');
        const current=async()=>{
          if((await snapshot()).current!==projectId)throw Error('请返回原来的画布');
          await store.project(projectId);
        };
        await current();
        const plan={operation,section:p.section,text:p.text,request_id:p.request_id,
          expected_revision:p.expected_revision,before_revision:p.before_revision};
        const invokePlan=plan=>options.navigation({project_id:projectId,action:'plan',plan});
        if(operation==='review'||operation==='clear'){
          const snapshot=await invokePlan({operation:'read'});
          if(snapshot.revision!==p.expected_revision||operation==='review'&&snapshot.binding!==p.binding)return {...snapshot,conflict:true};
          if(operation==='review')plan.binding=snapshot.binding;
          if(!await (options.confirmPlanAction||confirmPlanAction)(operation,snapshot.revision))return {cancelled:true};
          await current();
        }
        const value=await invokePlan(plan);
        await current();
        return value;
      }
      case 'source':{
        const {projectId,operation:action}=p;
        if(!['status','attach','detach','scan','allow_content','restrict_content'].includes(action))throw Error('未知地图操作');
        await store.project(projectId);
        if(action==='allow_content'||action==='restrict_content'){
          if((await snapshot()).current!==projectId)throw Error('请返回原来的画布');
          const bound=await options.navigation({project_id:projectId,action:'status'});
          if(!bound?.connected||!bound.binding||bound.binding!==p.binding)throw Error('项目目录已改变，请重新打开菜单');
          if(action==='allow_content'&&!bound.read_content){
            const confirmed=await (options.confirmProjectRead||confirmProjectRead)(bound.name);
            if(!confirmed)return {cancelled:true};
          }
          if((await snapshot()).current!==projectId)throw Error('请返回原来的画布');
          return options.navigation({project_id:projectId,action,binding:bound.binding});
        }
        const selected=action==='attach'?await options.chooseSource():undefined;
        if(action==='attach'&&!selected)return {cancelled:true};
        if((await snapshot()).current!==projectId)throw Error('请返回原来的画布');
        return options.navigation({project_id:projectId,action,root:selected});
      }
      case 'references':return referenceOptions(p);
      case 'open':{
        const {result,jobs}=await store.serial(async()=>{
          const result=await store.open(p);
          return {result,jobs:await orders.list(result.current,false,true)};
        });
        const active=[];
        for(const job of jobs){
          if(['queued','prepared','submitting','running','cancelling'].includes(job.state)){
            active.push(await orders.query({projectId:result.current,id:job.id,action:'status'}));
          }else active.push(job);
        }
        store.rememberOpen(result,jobs);
        return {...result,jobs:active};
      }
      case 'save':return store.serial(()=>store.save(p,p.cutSequence===undefined?undefined:async()=>{
        // Check AFTER staging and flushing the new bytes. The previous file
        // remains authoritative on a clipboard change or native read error.
        if((await snapshot()).current!==p.projectId)throw Error('画布已切换，剪切已取消');
        const value=await options.readClipboard(p.projectId,true);
        if(!Number.isSafeInteger(p.cutSequence)||value.sequence!==p.cutSequence)
          throw Error('剪贴板已改变，原件保留在原处');
      }));
      case 'import':return store.serial(async()=>{
        if((await snapshot()).current!==p.projectId)throw Error('画布已切换，导入已取消');
        return store.importBytes(p.projectId,p.bytes,p.name);
      });
      case 'trash':return store.serial(()=>store.trash(p,orders));
      case 'characters':return characters(p);
      case 'preview':return store.preview(p.projectId,p.file,p.full===true,p.edge);
      case 'export':return store.exportImage(p.projectId,p);
      case 'export_as':case 'rescue':{
        if((await snapshot()).current!==p.projectId)throw Error('请返回原来的画布');
        if(operation==='export_as'&&p.replace===true){
          return store.serial(()=>store.exportImage(p.projectId,p,{replace:true}));
        }
        const directory=await options.chooseExport?.();
        if(!directory)return {cancelled:true};
        if((await snapshot()).current!==p.projectId)throw Error('项目已切换，未导出图片');
        return operation==='rescue'?orders.rescue(p.projectId,p.id,directory):
          store.exportImage(p.projectId,p,{directory});
      }
      case 'copy':{
        if(!Array.isArray(p.refs)||p.refs.length<1||p.refs.length>100)throw Error('一次可复制 1 至 100 件作品');
        return store.serial(async()=>{
          if((await snapshot()).current!==p.projectId)throw Error('画布已切换，复制已取消');
          const files=await store.exportClipboard(p.projectId,p.refs);
          try{
            if((await snapshot()).current!==p.projectId)throw Error('画布已切换，复制已取消');
            const res=await options.copyFiles(p.projectId,files);
            await store.pruneClipboard?.(p.projectId,files.dir).catch(()=>{});
            return res;
          }catch(err){
            await files.cleanup?.().catch(()=>{});
            throw err;
          }
        });
      }
      case 'clipboard':{
        if((await snapshot()).current!==p.projectId)throw Error('画布已切换，请重新粘贴');
        await store.project(p.projectId);
        return options.readClipboard(p.projectId,p.sequenceOnly===true,(...args)=>store.serial(async()=>{
          if((await snapshot()).current!==p.projectId)throw Error('画布已切换，请重新粘贴');
          return store.importBytes(...args);
        }),p.expectedSequence);
      }
      case 'iris_turn':case 'iris_stop':case 'iris_submit':case 'iris_review':return iris.invoke(operation,p);
      case 'iris_usage':{
        const {projectId}=p;
        if(!projectId||(await snapshot()).current!==projectId)throw Error('请返回当前画布');
        const {owner,started_at}=await options.imageCall({action:'iris_usage',project_id:projectId});
        if(owner?.project_id!==projectId||owner.actor_id!=='artist-default'||owner.region_id!=='artist-default'||!owner.session_id)throw Error('无法定位 Iris 当前会话');
        const usage=await options.irisUsage(owner.session_id,started_at);
        if((await snapshot()).current!==projectId)throw Error('画布已切换');
        return {owner,...usage};
      }
      case 'models':return orders.models(p.projectId,p.refresh===true);
      case 'iris_params':return irisParams(p);
      case 'setImageAccess':return orders.setAccess(p);
      case 'submit':return orders.submit(p);
      case 'recover':case 'cancel':case 'status':return orders.query({...p,action:operation});
      default:throw Error('未知画布动作');
    }
  }
  async function user(p){
    // A renderer may resolve a previous unknown receipt, but new image work
    // requires a one-use grant obtained from an actual Iris turn.
    if(p.action==='submit'&&!p.reissueOf)throw Error('请通过 Iris 对话发起绘图');
    const value=await invoke(p.action,p);
    return {ok:true,value};
  }
  // Entry only on the authenticated Core channel, never in invoke/user.
  async function arrange(projectId,args,signal){
    const {id,version,coord,prompt}=args;
    if(!/^canvas-[a-f0-9]{32}$/.test(id)||signal.aborted)throw Error('请求已停止或编号无效');
    if((await snapshot()).current!==projectId)throw Error('请回到当前项目核对原图');
    const prior=await orders.prior(projectId,id);
    if(prior){
      if(prior.reference?.versionId!==version||prior.reference?.artifactId!==args.artifact||
         prior.placementId!==args.placement||prior.coord!==coord||prior.prompt!==prompt?.trim())
        throw Error('与原请求不一致，请核对原图、版本和要求');
      return {ok:true,request_id:id,state:prior.state};
    }
    const scene=await store.scene(projectId);
    const ref=scene?.reference,card=scene?.placements.find(p=>p.placementId===ref?.placementId);
    const {cardAddress}=await import('./address.mjs');
    const addressOK=(s,p)=>!args.ordinal||s.placements.filter(v=>v.coordRef===coord).indexOf(p)+1===args.ordinal;
    if(!ref||!card||!ref.file||ref.artifactId!==args.artifact||ref.placementId!==args.placement||card.artifactId!==ref.artifactId||ref.versionId!==version||card.coordRef!==coord||ref.projectId!==projectId)
      throw Error('画布选中的图像与请求不一致，请核对编号与版本');
    if(!addressOK(scene,card))throw Error('引用与原图不一致，请重新选择');
    const {models,access}=await orders.models(projectId);
    if(!access?.enabled||args.revision!==access.revision)throw Error('绘图权限已改变，未提交');
    const route=scene.model&&models.find(m=>m.profile_id===scene.model.profile_id&&m.model_id===scene.model.model_id);
    if(!route?.edit||!route.ready||!scene.model.config_revision||scene.model.config_revision!==route.config_revision)throw Error('请检查原图像模型是否支持重绘');
    const bound={...ref,coordAtSend:coord,addressAtSend:cardAddress(scene,card),readFromCoord:coord,worldXY:[card.x,card.y],regionId:card.domainId};
    if(signal.aborted||(await snapshot()).current!==projectId)throw Error('工作区已切换');
    let admit;
    const queued=new Promise(resolve=>{admit=resolve;});
    const done=orders.submit({projectId,id,model:scene.model,prompt,reference:bound,placementId:card.placementId,
      artifactId:card.artifactId,position:{x:card.x,y:card.y},coord},admit,async current=>{
        const selected=current.reference;
        if(signal.aborted||(await snapshot()).current!==projectId||selected?.placementId!==ref.placementId||
          selected.artifactId!==ref.artifactId||selected.versionId!==version||selected.file!==ref.file||
          !current.placements.some(p=>p.placementId===card.placementId&&p.coordRef===coord&&addressOK(current,p))||
          current.model?.config_revision!==route.config_revision||current.model.profile_id!==route.profile_id||current.model.model_id!==route.model_id)
          throw Error('画布选择或绘图连接已改变，未提交');
      });
    // The durable order owns execution after admission, even if the chat ends.
    const job=await Promise.race([queued,done]);
    // Observe any post-admission background failure so losing Promise.race never triggers unhandledRejection.
    done.catch(()=>{});
    return {ok:true,request_id:job.id,state:job.state};
  }
  return {user,invoke,snapshot,composerImages,referenceOptions,arrange,chat,
    activity:()=>({active:orders.active.size>0||iris.active>0,running:orders.active.size+iris.active,areas:[...orders.active.values()].flatMap(job=>
      /^-?[A-Z]{1,7}-?[1-9][0-9]{0,7}$/.test(job.coord)?[{coord:job.coord,state:job.state==='cancelling'?'停止中':job.reference?'重绘中':'生成中'}]:[]).slice(0,8)}),prepareClose:store.flush,close:store.flush};
}
module.exports={createWorkspaceProgram};
