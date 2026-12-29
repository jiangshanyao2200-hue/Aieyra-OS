// AI-CHAIN: workspace.canvas -> desktop.ipc | Only the signed-in account can dispatch managed images. | studio | studio.orders
'use strict';
const crypto=require('node:crypto');
const {account:ACCOUNT,gateway:GATEWAY}=require('../../../Contracts/official-services.json');
const hash=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,32);
const valid=s=>typeof s==='string'&&s.length>0&&s.length<=200&&s===s.trim()&&!/[\x00-\x1f\x7f]/.test(s);
const cleanSizes=a=>Array.isArray(a)?[...new Set(a.filter(s=>/^(?:auto|\d{3,4}x\d{3,4})$/.test(s)))].slice(0,24):[];
// Key labels are user text. Never use a pasted credential as a menu title.
const keyLabel=c=>valid(c.key_name)&&!c.key_name.includes(c.api_key)&&!/(?:^|\s)(?:sk-|bearer\s)/i.test(c.key_name)?c.key_name:'账号 Key';
const imageFamily=/^(?:o-)?(?:gpt-image-|nano-banana|seedream|dall-e-|imagen-|flux-)|gemini.*image/i;

// Match only offers present in this account's catalog. A multiplier compares
// groups for the exact same model. The server owns final pricing and billing.
function workbenchOffers(data,user){
 const winners=new Map();
 for(const [group,models] of Object.entries(data||{})){
  if(!valid(group)||!Array.isArray(models)||group==='aieyra-workbench')continue;
  for(const m of models){
   if(m?.kind!=='image'||!valid(m.name))continue;
   const multiplier=Number.isFinite(m.multiplier)&&m.multiplier>=0?m.multiplier:null;
   const row={model:m.name,group,multiplier,edit:m.capabilities?.edit===true,sizes:cleanSizes(m.capabilities?.sizes)};
   const old=winners.get(row.model);
   const cost=x=>x.multiplier??Infinity;
   const priority=x=>x.group==='IMAGE图片'?0:x.group==='auto'?2:1;
   if(!old||cost(row)<cost(old)||cost(row)===cost(old)&&(priority(row)<priority(old)||
     priority(row)===priority(old)&&group<old.group))winners.set(row.model,row);
  }
 }
 return [...winners.values()].map(row=>({...row,ref:hash([user,row]),source:'Eyra Workbench'}));
}

function createIrisWorkbench({identity,connections,request,accountSession,controllers,drawTimeoutMs=120000}){
 let cache,loading,resetEpoch=0;
 function reset(){resetEpoch++;cache=loading=undefined;}
 async function catalog(force){
  const auth=identity();
  if(!auth)return {ok:true,models:[]};
  const keys=connections().filter(c=>/^[1-9]\d{0,15}$/.test(String(c.token_id))&&c.enabled!==false&&c.api_key&&c.base_url===GATEWAY&&String(c.account_id)===auth.id&&
   c.id==='user-aieyra-'+c.token_id&&auth.tokens.some(t=>t.id===String(c.token_id)&&t.usable&&!t.managed));
  const key=hash([auth.id,auth.epoch,auth.version,keys.map(c=>[c.id,c.key_name,hash(c.api_key)])]);
  if(loading?.key===key)return loading.promise;
  if(!force&&cache?.key===key&&Date.now()<cache.until)return cache.value;
  const capturedReset=resetEpoch;
  const promise=(async()=>{
   const models=[];
   let incomplete=false;
   const pull=async c=>{
    try{
     if(!c){
      const body=await request('/api/user/workbench-models');
      if(body.success!==true||!body.data||Array.isArray(body.data))throw Error();
      models.push(...workbenchOffers(body.data,auth.id));
      return;
     }
     const body=await request('/models',{origin:GATEWAY,key:c.api_key});
     if(!Array.isArray(body.data))throw Error();
     const names=new Set();
     for(const m of body.data){
      if(!valid(m?.id)||names.has(m.id)||!(m.kind==='image'||m.output_modalities?.includes('image')||
       m.supported_endpoint_types?.includes('image-generation')||imageFamily.test(m.id)))continue;
      names.add(m.id);
      models.push({model:m.id,connection:c.id,source:keyLabel(c)});
     }
    }catch{incomplete=true;}
   };
   const pending=[null,...keys];
   await Promise.all(Array.from({length:Math.min(pending.length,4)},async()=>{
    while(pending.length&&resetEpoch===capturedReset)await pull(pending.shift());
   }));
   const live=identity();
   if(capturedReset!==resetEpoch||!live||live.id!==auth.id||live.epoch!==auth.epoch||live.version!==auth.version)throw Error('账号已切换');
   const value={ok:true,models:models.slice(0,512),incomplete};
   if(!loading||loading.key===key)cache={key,value,until:Date.now()+(incomplete?8000:60000)};
   return value;
  })();
  loading={key,promise};
  try{return await promise;}finally{if(loading?.promise===promise)loading=undefined;}
 }
 // No generic fetch, endpoint, user, price or group can be supplied by Iris.
 async function handle(project,args,signal){
  if(!/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(project))throw Error('画布项目无效');
  if(args.action==='catalog')return catalog(args.refresh===true);
  if(args.action!=='draw'||!args.ref||signal.aborted)return {rejected:true};
  const auth=identity();
  if(!auth)return {rejected:true};
  let listing;
  try{listing=await catalog(false);}catch{return {rejected:true};}
  const offer=listing.models.find(m=>m.ref===args.ref&&!m.connection&&m.model===args.model);
  const live=identity();
  if(!offer||!live||live.id!==auth.id||live.epoch!==auth.epoch||live.version!==auth.version||signal.aborted)return {rejected:true};
  const p=args.payload;
  if(!p||typeof p.prompt!=='string'||!p.prompt.trim()||Buffer.byteLength(p.prompt)>64000||
   (p.picture&&!offer.edit)||(p.morePictures&&(!p.picture||!Array.isArray(p.morePictures)||p.morePictures.length>3)))return {rejected:true};
  const body={group:offer.group,kind:'image',model:offer.model,prompt:p.prompt};
  for(const field of ['size','quality','format','background','input_fidelity','moderation','picture','morePictures']){
   if(p[field])body[field]=p[field];
  }
  const wire=JSON.stringify(body);
  if(Buffer.byteLength(wire)>2*1024*1024)return {rejected:true};
  const controller=new AbortController(),stop=()=>controller.abort();
  signal.addEventListener('abort',stop,{once:true});controllers.add(controller);
  const timeout=Number.isFinite(drawTimeoutMs)&&drawTimeoutMs>0?setTimeout(()=>controller.abort(),drawTimeoutMs):null;
  try{
   const response=await accountSession.fetch(ACCOUNT+'/pg/workbench',{method:'POST',credentials:'include',
    cache:'no-store',redirect:'error',signal:controller.signal,body:wire,
    headers:{'Content-Type':'application/json','New-Api-User':auth.id,'Accept-Language':'zh-CN',
     'Origin':ACCOUNT,'Sec-Fetch-Site':'same-origin',
     ...(offer.multiplier!=null?{'X-Workbench-Max-Ratio':String(offer.multiplier)}:{})}});
   if(!response.ok){
    await response.body?.cancel();
    return {status:response.status,rejected:response.status>=400&&response.status<500&&response.status!==408};
   }
   const reader=response.body.getReader(),chunks=[];
   let size=0;
   for(;;){
    const {done,value}=await reader.read();if(done)break;
    size+=value.length;if(size>43*1024*1024){await reader.cancel();throw Error('图片回执过大');}
    chunks.push(value);
   }
   // Return the original paid body to the existing receipt journal even if it
   // cannot be parsed. No account headers or cookies enter the Core result.
   return {paid:Buffer.concat(chunks).toString('base64')};
  }catch{return {unknown:true};}
  finally{if(timeout)clearTimeout(timeout);controllers.delete(controller);signal.removeEventListener('abort',stop);}
 }
 return {handle,reset};
}
module.exports={workbenchOffers,createIrisWorkbench};
