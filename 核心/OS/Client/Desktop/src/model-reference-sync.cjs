'use strict';
const {isDeepStrictEqual}=require('node:util');
const {createStore}=require('./catalog-store.cjs');
const endpoints={'models.dev':'https://models.dev/api.json',openrouter:'https://openrouter.ai/api/v1/models'};
const efforts=['none','minimal','low','medium','high','xhigh','max','ultra'];
const hasNumber=value=>(typeof value==='number'||typeof value==='string'&&value.trim()!=='')&&Number.isFinite(Number(value))&&Number(value)>=0;
const validID=id=>typeof id==='string'&&id.length>0&&id.length<=240&&!/[\x00-\x1f]/.test(id);

function price(raw,router){
 if(!raw)return null;
 const fields=router?{input:'prompt',output:'completion',cache_read:'input_cache_read',cache_write:'input_cache_write'}:
                     {input:'input',output:'output',cache_read:'cache_read',cache_write:'cache_write'};
 const result={};
 for(const [name,key] of Object.entries(fields))if(hasNumber(raw[key]))result[name]=Number((Number(raw[key])*(router?1e6:1)).toPrecision(15));
 return Object.keys(result).length?result:null;
}

function normalize(source,document){
 const router=source==='openrouter',records=[];
 function add(provider,id,m){
  if(!validID(id)||!m||typeof m!=='object')return;
  const modalities=router?m.architecture?.output_modalities:m.modalities?.output;
  const kind=modalities?.includes('video')?'video':modalities?.includes('image')?'image':'chat';
  const listed=m.reasoning?.supported_efforts??m.reasoning_options?.find?.(o=>o.type==='effort')?.values??Object.keys(m.variants||{});
  const supported=efforts.filter(v=>Array.isArray(listed)&&listed.includes(v));
  const context=router?m.context_length:m.limit?.context,output=router?m.top_provider?.max_completion_tokens??m.max_completion_tokens:m.limit?.output;
  const parameters={};
  if(supported.length)parameters.efforts=supported;
  if(typeof m.reasoning==='boolean')parameters.reasoning=m.reasoning;
  else if(supported.length||m.supported_parameters?.includes('reasoning'))parameters.reasoning=true;
  if(supported.includes(m.reasoning?.default_effort))parameters.default_effort=m.reasoning.default_effort;
  if(typeof m.reasoning?.mandatory==='boolean')parameters.always_thinking=m.reasoning.mandatory;
  if(typeof m.tool_call==='boolean')parameters.tool_calls=m.tool_call;
  else if(Array.isArray(m.supported_parameters))parameters.tool_calls=m.supported_parameters.includes('tools');
  const inputs=router?m.architecture?.input_modalities:m.modalities?.input;
  if(Array.isArray(inputs))parameters.vision=inputs.includes('image');
  if(Array.isArray(m.supported_parameters))parameters.supported_parameters=m.supported_parameters.filter(k=>typeof k==='string');
  if(router&&Array.isArray(m.endpoints))parameters.router_endpoints=m.endpoints.filter(path=>typeof path==='string'&&path.startsWith('/'));
  if(Number.isSafeInteger(context)&&context>0&&context<=10000000)parameters.context=context;
  if(Number.isSafeInteger(output)&&output>0&&output<=10000000)parameters.output=output;
  const pricing=price(router?m.pricing:m.cost,router);
  if(pricing||Object.keys(parameters).length)records.push({provider,id,kind,parameters,pricing});
 }
 if(router){if(!Array.isArray(document?.data))throw Error('目录格式无效');
  for(const m of document.data)if(validID(m?.id))add(m.id.split('/')[0],m.id,m);
 }else{
  for(const [provider,item] of Object.entries(document||{}))
   for(const [key,m] of Object.entries(item?.models||{}))add(provider,m?.id||key,m);
 }
 if(!records.length)throw Error('目录没有可识别的模型');
 return records;
}

async function download(source,fetcher){
 const response=await fetcher(endpoints[source],{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(18000),headers:{Accept:'application/json'}});
 if(!response.ok){try{await response.body?.cancel?.();}catch{}throw Error('HTTP '+response.status);}
 if(!response.body)throw Error('模型目录响应为空');
 const chunks=[];let size=0;
 for await(const chunk of response.body){
  const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
  size+=buf.length;
  if(size>24*1024*1024){try{await response.body.cancel?.();}catch{}throw Error('模型目录超过大小限制');}
  chunks.push(buf);
 }
 return normalize(source,JSON.parse(Buffer.concat(chunks,size).toString('utf8')));
}

function match(profile,records){
 const id=profile.model,kind=profile.kind||'chat';
 const candidates=records.filter(r=>r.kind===kind&&(r.id===id||r.id===r.provider+'/'+id||r.provider+'/'+r.id===id));
 return candidates.find(r=>r.provider===profile.provider)||candidates.find(r=>r.id===id&&id.includes('/'))||
  candidates.find(r=>({'gpt':'openai','claude':'anthropic','gemini':'google','grok':'x-ai','deepseek':'deepseek'})[id.split('-')[0]]===r.provider)||
  (candidates.length===1?candidates[0]:null);
}

function apply(profile,catalogs,fields,freshSources,evidence){
 let matched=false;
 const official=require('./model-catalog.cjs').provider(profile)==='aieyra-gateway';
 for(const field of fields){
  const previous=profile.model_reference?.[field];
  const available=catalogs.flatMap(catalog=>{
   const row=catalog.source==='newapi'?(official&&catalog.records.find(r=>r.id===profile.model)):match(profile,catalog.records);
   return row?.[field]&&Object.keys(row[field]).length?[{catalog,row}]:[];
  });
  if(evidence){
   const sources=available.map(({catalog,row})=>({source:catalog.source,model:row.id,at:catalog.at,fresh:freshSources.has(catalog.source)}));
   const conflicts=[];
   for(const key of new Set(available.flatMap(({row})=>Object.keys(row[field])))){
    const claims=available.filter(({row})=>Object.hasOwn(row[field],key)).map(({catalog,row})=>({source:catalog.source,value:row[field][key]}));
    if(claims.length>1&&claims.some(c=>!isDeepStrictEqual(c.value,claims[0].value)))conflicts.push({key,claims});
   }
   evidence.push({model:profile.model,field,sources,conflicts});
  }
  if(official&&previous?.source==='newapi'&&!available.some(x=>x.catalog.source==='newapi')&&field==='pricing')continue;
  if(!available.length)continue;
  const {catalog,row}=available[0];
  const ref={...row[field],source:catalog.source,model:row.id,at:catalog.at};
  if(field==='parameters'){
    const sources={},timestamps={};
    for(const {catalog:source,row:record} of available){
     for(const [key,value] of Object.entries(record.parameters)){
      if(!Object.hasOwn(sources,key)){ref[key]=value;sources[key]=source.source;timestamps[key]=source.at;}
     }
    }
    if(official&&previous?.field_sources){
     for(const [key,source] of Object.entries(previous.field_sources)){
      if(source==='newapi'&&!available.some(x=>x.catalog.source==='newapi')){ref[key]=previous[key];sources[key]=source;timestamps[key]=previous.field_at?.[key]||previous.at;}
     }
    }
    if(ref.default_effort&&ref.efforts&&!ref.efforts.includes(ref.default_effort)){delete ref.default_effort;delete sources.default_effort;delete timestamps.default_effort;}
    ref.field_sources=sources;ref.field_at=timestamps;
    if(sources.efforts)ref.effort_source=sources.efforts;
  }
  if(!previous||!isDeepStrictEqual(previous,ref))profile.model_reference={...profile.model_reference,[field]:ref};
  const effectiveSources=field==='parameters'?Object.values(ref.field_sources):[ref.source];
  if(!freshSources||effectiveSources.some(source=>freshSources.has(source)))matched=true;
 }
 return matched;
}

function selected(values,allowed){
 if(!Array.isArray(values)||!values.length||values.some(v=>!allowed.includes(v)))throw Error('请选择有效的数据来源和同步字段');
 return [...new Set(values)];
}
const parameterKeys=new Set(['reasoning_effort','reasoning_budget','reasoning_enabled','thinking_type','thinking_mode','reasoning_summary']);
const gpt62=/^(?:openai\/)?gpt-6\.2-(?:astra|sol)(?:-pro)?$/;
function withReference(profile,base){
 const preset=profile.template_parameters;
 if(!preset&&require('./model-catalog.cjs').rule(profile))return base;
 const own=profile.model_reference?.parameters;
 // Some older Astra profiles retain a chosen effort but have lost the
 // descriptor. Keep channel limits, wire paths and explicit templates intact.
 const missingAstra=/^(?:openai\/)?gpt-6\.3-astra$/.test(profile.model)&&
  profile.adapter==='openai'&&!profile.adapter_package&&(!profile.kind||profile.kind==='chat')&&
  !['bailian','openrouter'].includes(profile.provider)&&!base.some(f=>f.key==='reasoning_effort');
 const values=own?.efforts || ((gpt62.test(profile.model)||missingAstra)&&['responses','chat_completions'].includes(profile.api_protocol)
  ?['low','medium','high','xhigh','max']:null);
 if(!preset&&!values)return base;
 const specs=preset?.specs || [{key:'reasoning_effort',type:'enum',values}];
 const replaced=preset?parameterKeys:new Set(['reasoning_effort']);
 return [...base.filter(f=>!replaced.has(f.key)),...structuredClone(specs)];
}
function template(s,id,sourceID,kindOf){
 const target=s.api_profiles.find(p=>p.id===id);
 if(!target||typeof sourceID!=='string')throw Error('请选择模型池中的模型');
 const caps=require('./model-capabilities.cjs'),thinking={};
 // parameter_specs may already contain the effective selection after a settings reload.
 if(target.reference_base_specs)target.parameter_specs=structuredClone(target.reference_base_specs);
 else target.reference_base_specs=structuredClone(target.parameter_specs||[]);
 if(sourceID){
  const source=s.api_profiles.find(p=>p.id===sourceID);
  if(!source||source===target||kindOf(source)!==kindOf(target)||source.parameter_template)throw Error('请选择同类的独立模型参数');
  const specs=caps.forProfile(source).filter(f=>parameterKeys.has(f.key)).map(({key,type,values,min,max})=>
   ({key,type,...(values?{values:[...values]}:{}),...(min!==undefined?{min}:{}),...(max!==undefined?{max}:{})}));
  // Copy the saved choice once, when the user applies the template. Resetting
  // the other thinking controls together avoids leaving a conflicting budget.
  for(const spec of specs){
   if(spec.key==='reasoning_summary')continue;
   const value=caps.get(source,spec.key);
   thinking[spec.key]=caps.checkValue(spec,value)?value:null;
  }
  target.parameter_template=source.id;
  const info=require('./model-setup.cjs').info(source);
  const metadata={...source.model_reference?.parameters,context:info.context_window,output:info.max_output,
   source:source.model_reference?.parameters?.source||info.source||'model_pool'};
  target.template_parameters={model:source.model,specs,metadata};
 }else{
  delete target.parameter_template;delete target.template_parameters;delete target.reference_base_specs;
 }
 const defs=new Map(caps.forProfile(target).map(f=>[f.key,f]));
 const opts=target.parameters?.model_options||{};
 for(const key of parameterKeys)if(Object.hasOwn(opts,key)&&(!defs.has(key)||!caps.checkValue(defs.get(key),opts[key])))delete opts[key];
 if(Object.values(thinking).some(value=>value!==null))target.parameters=caps.edit(target,thinking).parameters;
 return s;
}
function fetchDirectory(url,options){
 if(process.versions.electron&&process.type==='browser')return require('electron').net.fetch(url,options);
 return fetch(url,options);
}
function referenceSync(file,fetcher=fetchDirectory,gatewayMetadata,cachedGateway){
 const cache=createStore(file);
 const prepared=new Map();
 function cached(profile,gateway){
  if(gateway===undefined&&require('./model-catalog.cjs').provider(profile)==='aieyra-gateway')gateway=cachedGateway?.();
  for(const field of ['parameters','pricing']){
   const catalogs=cache.get('model-reference:'+field)||[];
   const sources=gateway?[gateway,...catalogs.filter(item=>item.source!=='newapi')]:catalogs;
   apply(profile,sources,[field]);
  }
  if(profile.model_reference)require('./known-models.cjs').upgrade(profile);
 }
 async function fetchCatalogs(request){
  const sources=selected(request.sources,[...Object.keys(endpoints),'newapi']),fields=selected(request.fields,['parameters','pricing']);
  sources.sort((a,b)=>Number(b==='newapi')-Number(a==='newapi'));
  const results=await Promise.all(sources.map(async source=>{
   try{
    if(source==='newapi')return {...await gatewayMetadata(true),ok:true};
    return {source,ok:true,records:await download(source,fetcher),at:new Date().toISOString()};
   }
   catch(e){return {source,ok:false,error:e.name==='TimeoutError'?'连接超时':String(e.message).slice(0,140)};}
  }));
  const good=results.filter(r=>r.ok);
  if(!good.length)throw Error(results.map(r=>r.source+' '+r.error).join('，'));
  return {good,fields,sources:results.map(({source,ok,error})=>({source,ok,...(error&&{error})}))};
 }
 async function fetchForSync(request){
  const catalogs=await fetchCatalogs(request),token=require('node:crypto').randomUUID();
  prepared.set(token,catalogs);
  if(prepared.size>4)prepared.delete(prepared.keys().next().value);
  return token;
 }
 async function sync(profiles,request){
  const catalogs=request.fetch_token?prepared.get(request.fetch_token):await fetchCatalogs(request);
  if(!catalogs)throw Error('目录已刷新，请重新同步');
  const {good,fields,sources}=catalogs;
  // Keep the last successful directory when just one selected service is down.
  const perField=new Map(fields.map(field=>{
   const retained=(cache.get('model-reference:'+field)||[]).filter(item=>!good.some(r=>r.source===item.source));
   const lastGateway=!good.some(r=>r.source==='newapi')&&sources.some(r=>r.source==='newapi')&&cachedGateway?.();
   const catalogs=[...good,...(lastGateway?[lastGateway]:[]),...retained.filter(r=>r.source!=='newapi'||!lastGateway)];
   catalogs.sort((a,b)=>Number(b.source==='newapi')-Number(a.source==='newapi'));
   return [field,catalogs];
  }));
  const freshSources=new Set(good.map(r=>r.source));
  const evidence=[];
  let matched=0,updated=0,parameterMatched=0;
  for(const p of profiles){
   const before=structuredClone(p.model_reference);
   let found=false;
   for(const [field,catalogs] of perField){const ok=apply(p,catalogs.filter(r=>sources.some(s=>s.source===r.source)),[field],freshSources,evidence);if(ok&&field==='parameters')parameterMatched++;found||=ok;}
   if(found){
    require('./known-models.cjs').upgrade(p);
    p.parameter_specs=require('./model-capabilities.cjs').forProfile(p);
    matched++;if(!isDeepStrictEqual(before,p.model_reference))updated++;
   }
  }
  return {report:{sources,matched,updated,parameterMatched,total:profiles.length,evidence},
   cache:()=>{prepared.delete(request.fetch_token);for(const [field,catalogs] of perField)cache.put('model-reference:'+field,catalogs);}};
 }
 return {cached,fetchForSync,sync};
}
module.exports={referenceSync,normalize,match,withReference,template,parameterKeys,apply};
