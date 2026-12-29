// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; createCloudUpdates
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/cloud-updates.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
function createCloudUpdates({requestExit,window,root,config,initial,descriptor,core,canHandoff=()=>true,onAvailable=()=>{},onUpdateError=()=>{}}){
 let announced, timer,bootstrapTimer,closed=false,busy=false,handoff=false,uiReady=false,reply,bootstrapDone=false,bootstrapBusy=false,bootstrapFailures=0;
 async function bootstrap(){
  if(closed||handoff||!uiReady||bootstrapDone||bootstrapBusy)return;
  bootstrapBusy=true;
  try{
   const result=await require('../src/managed-update-bootstrap.cjs').promoteBootstrap({root});
   bootstrapDone=result.phase!=='deferred';bootstrapFailures=0;
   if(result.phase==='conflict'&&window()&&!window().isDestroyed())window().webContents.send('workspace:notice','CLI 安装保留了本地同名文件，请在更新核对中处理冲突：'+result.conflicts.join('、'));
  }catch(error){
   if(++bootstrapFailures>=3){bootstrapDone=true;if(window()&&!window().isDestroyed())window().webContents.send('workspace:notice','CLI 安装补全未完成：'+error.message);}
  }finally{bootstrapBusy=false;}
 }
 const call=async args=>{const result=await core('workspace.updates',args);if(result.ok===false)throw Error(result.error);return result;};
 async function quiesce(){
  const target=window();
  if(!uiReady||!target||target.isDestroyed?.()||target.webContents?.isDestroyed?.()||!canHandoff())return false;
  const id=crypto.randomUUID();
  return new Promise(resolve=>{
   const timeout=setTimeout(()=>{reply=null;resolve(false);},5000);
   reply={id,resolve:value=>{clearTimeout(timeout);reply=null;resolve(value)}};
   preparedWindow=target;
   try{target.webContents.send('workspace:updatePrepare',{id});}
   catch(error){clearTimeout(timeout);reply=null;throw error;}
  });
 }
 function acknowledge(p){if(reply&&p?.id===reply.id)reply.resolve(p.ready===true);return {ok:true};}
 function ready({bootstrapEnabled=true}={}){uiReady=true;const health=process.env.AIEYRA_UPDATE_HEALTH;delete process.env.AIEYRA_UPDATE_HEALTH;
  if(health){try{const url=new URL(health);if(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&/^\/[a-f0-9]{64}$/.test(url.pathname))void fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000)}).then(r=>r?.body?.cancel?.()).catch(()=>{});}catch{}}
  if(bootstrapEnabled&&!bootstrapTimer){bootstrapTimer=setTimeout(()=>{bootstrapTimer=null;void bootstrap();},750);bootstrapTimer.unref();}
  return {ok:true};
 }
 // Core 解冻也会因工作区锁忙返回 idle:false。确认准入恢复后才能恢复界面。
 let resumePending=false,resumeTimer,preparedWindow;
 async function resume(){
  resumePending=true;
  let state;
  try{state=await core('workspace.update_unfreeze',{});}catch{return;}
  if(state?.ok!==true||state.frozen!==false||state.idle===false||state.agent_admission_paused===true)return;
  resumePending=false;clearTimeout(resumeTimer);
  const target=preparedWindow;preparedWindow=null;
  if(!closed&&target&&target===window()&&!target.isDestroyed()&&!target.webContents.isDestroyed?.())target.webContents.send('workspace:updateResume',{});
 }
 // A background check can occupy the updater just as an editor vetoes
 // shutdown. Retry only this handoff's cancellation, never an unrelated one.
 let pendingFailure='';
 const handoffKey=({release:r,candidateDigest})=>r?.id?JSON.stringify([r.id,r.sequence,r.sourceCommit,candidateDigest]):'';
 async function cancelHandoff(key){
  try{await call({action:'handoff_failed'});pendingFailure='';}
  catch{pendingFailure=key;}
 }
 // 就绪文件可能比更新助手存活更久。退出码 0 和信号退出都不能继续交接。
 const helperExited=child=>child.exitCode!=null||child.signalCode!=null;
 async function tick(){
  if(closed||busy||handoff||!uiReady)return;busy=true;let thawRequired=false,requested=null,helper;
  try{
   if(resumePending){await resume();return;}
   // 补全写入结束后才核对和交接下一次更新，避免同一宿主同时替换文件。
   await bootstrap();if(closed||bootstrapBusy)return;
   const state=await call({action:'status'});if(closed)return;
   if(pendingFailure){
    if(state.phase==='handoff'&&handoffKey(state)===pendingFailure){
     if(!state.operation)await cancelHandoff(pendingFailure);
     return;
    }
    pendingFailure='';
   }
   if(state.phase==='available'&&state.release?.id!==announced){
    announced=state.release?.id;
    onAvailable({version:state.release?.version});
   }else if(state.phase!=='available')announced=undefined;
   if(state.phase!=='waiting_idle'||!canHandoff())return;
   // The lock can already be held when a freeze reply is lost. Only an
   // explicit busy response guarantees Core did not pause admission.
   thawRequired=true;
   const freeze=await core('workspace.update_freeze',{});
   if(freeze?.ok===true&&freeze.idle===false&&freeze.frozen!==true&&freeze.agent_admission_paused!==true){thawRequired=false;return;}
   if(freeze?.ok!==true||freeze.idle!==true||freeze.frozen!==true||freeze.agent_admission_paused===false)throw Error('未确认暂停工作区，请稍后重试');
   if(closed)return;
   if(!await quiesce()||closed||!canHandoff())return;
   const snapshot=await core('workspace.snapshot',{});if(closed||!canHandoff())return;
   const args={action:'handoff',config,session_id:descriptor().session_id,workdir:snapshot.workdir||root};
   requested=handoffKey(state);
   const plan=await call(args);
   if(closed||!canHandoff())throw Error('交接条件已变化，请重新确认更新');
   // The ordinary quit path can veto exit while flushing detached editors.
   // Do not arm a helper that waits for this process until that gate succeeds.
   let armed=false;
   async function arm(){
    if(closed||!canHandoff())throw Error('交接条件已变化，请重新确认更新');
    const badPath=v=>typeof v!=='string'||!v||/[\x00-\x1f\x7f]/.test(v)||/^[\\/]{2}/.test(v);
    if(badPath(plan.helper)||badPath(plan.plan))throw Error('更新交接路径无效，请重新确认更新');
    const insideDir=(base,target)=>{
     const b=path.resolve(base),t=path.resolve(target);
     const rel=process.platform==='win32'?path.relative(b.toLowerCase(),t.toLowerCase()):path.relative(b,t);
     return !!rel&&!rel.startsWith('..')&&!path.isAbsolute(rel);
    };
    const assertNoSymlinkChain=(base,target)=>{
     let cur=path.resolve(base);
     const rel=path.relative(cur,path.resolve(target));
     if(!rel||rel.startsWith('..')||path.isAbsolute(rel))throw Error('更新交接路径无效，请重新确认更新');
     for(const seg of rel.split(path.sep).filter(Boolean)){
      cur=path.join(cur,seg);
      const st=fs.lstatSync(cur,{bigint:true});
      if(st.isSymbolicLink())throw Error('更新交接路径不能经过符号链接');
     }
    };
    if(path.isAbsolute(root)){
     const updatesDir=path.resolve(root,'.aieyra-updates');
     if(!path.isAbsolute(plan.helper)||!path.isAbsolute(plan.plan)||
        !insideDir(updatesDir,plan.helper)||!insideDir(updatesDir,plan.plan)||
        path.basename(plan.helper).toLowerCase()!=='update-helper.exe'||
        path.basename(plan.plan).toLowerCase()!=='apply.json'){
      throw Error('更新交接路径无效，请重新确认更新');
     }
     if(typeof fs.lstatSync==='function'){
      assertNoSymlinkChain(root,plan.helper);
      assertNoSymlinkChain(root,plan.plan);
      const hst=fs.lstatSync(plan.helper,{bigint:true});
      const pst=fs.lstatSync(plan.plan,{bigint:true});
      if(hst.isSymbolicLink()||!hst.isFile()||hst.nlink>1n||pst.isSymbolicLink()||!pst.isFile()||pst.nlink>1n){
       throw Error('更新交接文件状态异常，请重新确认更新');
      }
      if(typeof fs.realpathSync==='function'){
       const realBase=fs.realpathSync(updatesDir);
       if(!insideDir(realBase,fs.realpathSync(plan.helper))||!insideDir(realBase,fs.realpathSync(plan.plan))){
        throw Error('更新交接路径无效，请重新确认更新');
       }
      }
     }
    }
    const readyFile=path.join(path.dirname(plan.plan),'helper-ready.json');
    if(typeof fs.unlinkSync==='function'){
     let removable=true;
     if(typeof fs.lstatSync==='function'){
      try{
       const rst=fs.lstatSync(readyFile,{bigint:true});
       if(rst.isSymbolicLink()||!rst.isFile()||rst.nlink>1n)throw Error('交接状态文件路径异常');
      }catch(e){if(e?.code==='ENOENT')removable=false;else throw e;}
     }
     if(removable){try{fs.unlinkSync(readyFile);}catch(e){if(e?.code!=='ENOENT')throw e;}}
    }
    const helperEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','AIEYRA_WORKSPACE_BRIDGE','AIEYRA_UPDATE_HEALTH'].includes(k)&&!k.startsWith('NODE_TEST_')&&!k.startsWith('AIEYRA_OS_OWNER_')));
    helper=spawn(plan.helper,['-apply-update',plan.plan,'-update-parent',String(initial.parent_pid)],{cwd:root,windowsHide:true,detached:true,stdio:'ignore',env:{...helperEnv,ELECTRON_RUN_AS_NODE:''}});
    let failure;helper.once('error',error=>{failure=error});
    const deadline=Date.now()+10000;
    while(!fs.existsSync(readyFile)&&!failure&&!helperExited(helper)&&!closed&&Date.now()<deadline)await new Promise(r=>setTimeout(r,100));
    if(helperExited(helper))throw Error('更新助手已退出，请重新确认更新');
    if(failure||!fs.existsSync(readyFile))throw failure||Error('更新助手没有确认交接');
    let receiptText;
    if(typeof fs.lstatSync==='function'&&typeof fs.openSync==='function'&&typeof fs.fstatSync==='function'&&typeof fs.readSync==='function'){
     const st=fs.lstatSync(readyFile,{bigint:true});
     if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n||st.size>65536n)throw Error('交接身份不匹配');
     const rfd=fs.openSync(readyFile,(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0));
     try{
      const fst=fs.fstatSync(rfd,{bigint:true});
      if(!fst.isFile()||fst.nlink>1n||fst.dev!==st.dev||fst.ino!==st.ino||fst.size>65536n)throw Error('交接身份不匹配');
      const chunks=[];let total=0;const buf=Buffer.allocUnsafe(8192);
      for(;;){
       const n=fs.readSync(rfd,buf,0,buf.length,null);
       if(n<=0)break;
       total+=n;
       if(total>65536)throw Error('交接身份不匹配');
       chunks.push(Buffer.from(buf.subarray(0,n)));
      }
      receiptText=Buffer.concat(chunks,total).toString('utf8');
     }finally{fs.closeSync(rfd);}
    }else{
     receiptText=fs.readFileSync(readyFile,'utf8');
     const byteLen=typeof Buffer==='function'?Buffer.byteLength(receiptText,'utf8'):receiptText.length*3;
     if(byteLen>65536)throw Error('交接身份不匹配');
    }
    const receipt=JSON.parse(receiptText);
    if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)||receipt.pid!==helper.pid||receipt.parent!==initial.parent_pid||!state.release?.id||receipt.release!==state.release.id)throw Error('交接身份不匹配');
    if(closed||!canHandoff())throw Error('交接条件已变化，请重新确认更新');
    helper.unref();armed=true;
   }
   if(typeof requestExit!=='function')throw Error('退出准备未就绪，请重新确认更新');
   const result=await requestExit(arm);
   if(!armed||result?.ok===false)throw Error(result?.error||'退出未完成，请重新确认更新');
   handoff=true;
  }catch(error){
   if(helper?.pid&&!helperExited(helper)&&!helper.killed){try{helper.kill();}catch{}}
   if(thawRequired)onUpdateError();
   if(requested!==null)await cancelHandoff(requested);
   if(!closed&&window()&&!window().isDestroyed())window().webContents.send('workspace:notice','更新已暂缓：'+error.message);
  }
  finally{
   try{
    if(thawRequired&&!handoff){
     await resume();
     // 一次短重试，仍忙时沿用已有轮询；期间不发起第二次冻结。
     if(resumePending&&!closed){
      clearTimeout(resumeTimer);
      resumeTimer=setTimeout(()=>{resumeTimer=null;if(resumePending)void tick();},500);
      resumeTimer.unref();
     }
    }
   }finally{busy=false;}
  }
 }
 function start(){if(timer||closed||(!fs.existsSync(path.join(root,'Config/official-baseline.json'))&&!fs.existsSync(path.join(root,'Config/release.json'))))return;void call({action:'start'}).catch(()=>{});timer=setInterval(()=>void tick(),15000);timer.unref();}
 // 用户确认一键更新后立刻尝试空闲交接；忙时由原 15 秒轮询继续。
 return {start,ready,acknowledge,kick(){if(timer)void tick();},close(){closed=true;clearInterval(timer);clearTimeout(bootstrapTimer);clearTimeout(resumeTimer);reply?.resolve(false);}};
}
module.exports={createCloudUpdates};
