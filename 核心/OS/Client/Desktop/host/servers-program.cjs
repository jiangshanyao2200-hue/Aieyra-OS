'use strict';

const {compileFunction}=require('node:vm');
const {isDeepStrictEqual}=require('node:util');
const path=require('node:path');

function loadModule(text,filename,dependencies){
  const target={exports:{}};
  const allowed=id=>{
    if(Object.hasOwn(dependencies,id))return dependencies[id];
    throw Error('服务器热更新入口未登记依赖：'+id);
  };
  compileFunction(text,['exports','require','module','__filename','__dirname'],{filename})(
    target.exports,allowed,target,filename,path.dirname(filename));
  return target.exports;
}

function createServersAdapter({open,releasePage,onReloadError=console.warn,refreshSource,...options}){
  let program,service,activeDigest,serviceDigest,attempt,staging,lastError=null;
  let busy=0,epoch=0,request=0,activity=0,deferred=null;
  const terminals=new Set(),directory=path.resolve(__dirname,'../../../Program/official/servers');
  function retryWhenIdle(){
    if(!refreshSource||!deferred||busy||(deferred.service&&terminals.size))return;
    deferred=null;
    const ticket=epoch;
    Promise.resolve().then(()=>{if(ticket===epoch)return refreshSource();}).catch(onReloadError);
  }
  const serviceOptions={...options,emit(owner,event){
    if(event?.type==='terminal_closed'){terminals.delete(event.key);retryWhenIdle();}
    options.emit?.(owner,event);
  }};
  function loadService(text){
    const factory=loadModule(text,path.join(directory,'service.cjs'),{
      'node:fs':require('node:fs'),'node:path':path,'node:os':require('node:os'),'node:crypto':require('node:crypto'),
      '../../../Contracts/storage/paths.cjs':require('../../../Contracts/storage/paths.cjs'),
    });
    const next=factory.createServers(serviceOptions);
    if(!next||['call','agentCall','suspend','close'].some(key=>typeof next[key]!=='function')){
      if(typeof next?.close==='function')next.close();
      throw Error('服务器服务缺少所需接口');
    }
    return next;
  }
  function loadPolicy(text,target){
    const factory=loadModule(text,path.join(directory,'desktop.cjs'),{
      'node:fs':require('node:fs'),'./service.cjs':{createServers:()=>target},
    });
    const next=factory.createServersProgram(options);
    if(!next||['user','agentCall','close'].some(name=>typeof next[name]!=='function'))throw Error('服务器入口缺少所需接口');
    return next;
  }
  async function acceptSource(files,checkCurrent=()=>{}){
    const entry=files['desktop.cjs'],backend=files['service.cjs'];
    if(!program){
      service=loadService(backend.registered);
      try{program=loadPolicy(entry.registered,service);}
      catch(error){service.close();service=undefined;throw error;}
      activeDigest=entry.digest;serviceDigest=backend.digest;
    }
    const revision=entry.candidateDigest??entry.digest,nextService=backend.candidateDigest??backend.digest;
    const replaceService=nextService!==serviceDigest;
    const error=entry.error??backend.error;
    const identity=JSON.stringify([revision,nextService,error]);
    if(identity===attempt){deferred=null;return staging?.done;}
    const ticket=++request;
    // Do not interrupt a dialog, a shell, or another request's pending writes.
    if(busy||replaceService&&terminals.size){attempt=undefined;deferred={service:replaceService};return;}
    deferred=null;
    attempt=identity;
    const before=activity;
    // The file watcher and an interactive call can observe the same edit.
    // Both see the outcome of a single candidate probe.
    let settled;
    const stage={done:new Promise(resolve=>{settled=resolve;})};
    staging=stage;
    let stagedService,timer;
    try{
      if(error)throw Error(error);
      if(revision!==activeDigest||replaceService){
        if(replaceService)stagedService=loadService(backend.candidate??backend.registered);
        const candidate=loadPolicy(entry.candidate??entry.registered,stagedService??service);
        const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('服务器候选版本目录读回超时')),1500);});
        const list={action:'list'};
        const reads=Promise.all([service.agentCall(list),candidate.agentCall(list),candidate.user(list)]);
        reads.catch(()=>{});
        const results=await Promise.race([reads,timeout]);
        if(ticket!==request)return;
        checkCurrent();
        if(before!==activity||busy||replaceService&&terminals.size){
          attempt=undefined;deferred={service:replaceService};retryWhenIdle();return;
        }
        const records=results.map(result=>{
          if(result?.ok!==true||!Array.isArray(result.servers))throw Error('服务器候选版本未通过目录读回');
          return result.servers.map(({id,name,host,port,user})=>({id,name,host,port,user})).sort((a,b)=>a.id.localeCompare(b.id));
        });
        if(!records.every(rows=>isDeepStrictEqual(rows,records[0])))throw Error('服务器候选版本与原目录记录不符');
        if(replaceService){
          const previousService=service;
          service=stagedService;stagedService=undefined;
          serviceDigest=nextService;
          program=candidate;
          activeDigest=revision;
          previousService.close();
        }else{
          program=candidate;
          activeDigest=revision;
        }
      }
      lastError=null;
    }catch(error){
      if(ticket!==request)return;
      checkCurrent();
      lastError=String(error.message||error);
      onReloadError(error);
    }finally{
      clearTimeout(timer);
      if(staging===stage)staging=undefined;
      settled();
      stagedService?.close();
    }
  }
  async function perform(method,...args){
    if(!program)throw Error('服务器入口尚未校验');
    const ticket=epoch;
    busy++;
    activity++;
    try{
      const result=await program[method](...args);
      if(ticket===epoch&&method==='user'&&result?.ok){
        if(args[0]?.action==='terminal_open'&&result.key)terminals.add(result.key);
        if(args[0]?.action==='terminal_close')terminals.delete(args[0].key);
      }
      return result;
    }
    finally{if(ticket===epoch){busy--;retryWhenIdle();}}
  }
  async function agent(p={}){
    if(p.action==='list')return perform('agentCall',{action:'list'});
    if(p.action==='rename')return perform('agentCall',{action:'rename',id:p.id,name:p.name});
    if(p.action==='add'){
      if(p.vault_id||p.password||p.passphrase||p.ssh_alias||p.key_path)throw Error('此入口仅登记服务器地址、端口和用户名');
      return perform('agentCall',{action:'add',confirmed:p.confirmed,name:p.name,host:p.host,port:p.port,user:p.user});
    }
    throw Error('此操作需要用户在服务器页面中执行');
  }
  return {
    open,
    acceptSource,
    reloadState:()=>({activeDigest,serviceDigest,pendingCalls:busy,terminals:terminals.size,deferred:!!deferred,error:lastError}),
    user:(p,owner)=>perform('user',p,owner),
    agent,
    snapshot:()=>agent({action:'list'}),
    invoke:(operation,args)=>agent({...args,action:operation}),
    async close(){
      epoch++;request++;busy=0;terminals.clear();deferred=null;
      try{program?.close();}finally{
        service?.close();
        program=service=attempt=activeDigest=serviceDigest=undefined;
        lastError=null;
      }
      await releasePage();
    },
  };
}

module.exports={createServersAdapter};
