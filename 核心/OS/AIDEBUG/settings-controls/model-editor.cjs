'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const desktop='../../Client/Desktop/src/';
const cfg=require(desktop+'config.cjs'),gateway=require(desktop+'user-connections.cjs').GATEWAY;
const {createProviderSettings}=require(desktop+'provider-settings.cjs');
const {createSystemSettings}=require(desktop+'system-settings.cjs');
const id='gpt-6.2-sol';

// Only the signed-in identity and public directories are fixtures. The two
// model pools, modal, IPC, config file and reload are the production paths.
async function seed(config,form){
 const loaded=cfg.load(config),settings=loaded.settings;
 settings.user_connection_drafts={...settings.user_connection_drafts,aieyra:{base_url:gateway,api_key:'local-only-official-fixture'}};
 cfg.save(config,settings,loaded.version);
 const directory=require(desktop+'gateway-reference.cjs').normalizeGateway({
  supported_endpoint:{openai:{path:'/v1/chat/completions'}},data:[{
   model_name:id,enable_groups:['Codex Max'],supported_endpoint_types:['openai'],billing_mode:'tiered_expr',
   billing_expr:'len <= 272000 ? tier("short", p * 2 + cr * 0.1 + c * 10) : tier("long", p * 4 + cr * 0.2 + c * 15)'}]});
 const providers=createProviderSettings(async()=>{throw Error('offline model editor fixture');},config);
 const store=require(desktop+'catalog-store.cjs').createStore(config),at=new Date().toISOString();
 store.put('aieyra:newapi-directory',{source:'newapi',at,records:directory});
 store.put('model-reference:parameters',[{source:'openrouter',at,records:[{provider:'openai',id:'openai/'+id,kind:'chat',
  parameters:{context:1050000,output:128000,default_effort:'medium',efforts:['low','medium','high','xhigh','max']}}]}]);
 const service=createSystemSettings(config,()=>{},providers);
 let result=await service.call('pool',{op:'view'});
 const edit=async(op,p={})=>{
  result=await service.call('pool',{op,...p,expected_version:result.version});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
 };
 await edit('aieyra_bind');
 await edit('add',{connection_id:'user-aieyra',model:id});
 const official=result.models.find(m=>m.source==='aieyra'&&m.model===id);
 let local=result.connections.find(c=>c.name==='AIDEBUG local');
 if(!local){
  await edit('key_add',{preset:'custom',name:'AIDEBUG local',base_url:'http://127.0.0.1:18765/v1',api_key:'local-only-editor-key',api_protocol:'responses'});
  local=result.connections.find(c=>c.name==='AIDEBUG local');
 }
 const model='editor-'+form;
 await edit('add',{connection_id:local.id,model});
 return {official:official.id,custom:result.models.find(m=>m.model===model).id};
}
module.exports=async function({select,view,waitFor,report,save,pane,folder,form,config,moduleRuntime}){
 const ids=await seed(config,form);
 const ready=new Promise(r=>pane.once('did-finish-load',r));pane.reload();await ready;
 await moduleRuntime.action({module:'settings',action:'open'});pane.focus();
 const wait=(label,fn,arg)=>waitFor(label,()=>view(fn,arg),10000);
 await wait('settings ready',()=>document.getElementById('status-anchor')?.dataset.ready==='true');
 const click=selector=>view(s=>{const n=document.querySelector(s);if(!n?.checkVisibility()||n.disabled)throw Error('Unavailable '+s);n.click();},selector);
 const write=(label,value)=>view(([label,value])=>{const n=document.querySelector('.model-editor[open] [aria-label="'+label+'"]');n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));},[label,value]);
 const dialog='.model-editor[open]',open=async(pool,id)=>{
  const selector='#'+pool+'-pool [data-profile="'+id+'"] .pool-edit';
  await wait('model pool entry',s=>{const n=document.querySelector(s);return n?.checkVisibility()&&!n.disabled;},selector);
  await click(selector);
  await wait('model controls ready',()=>!!document.querySelector('.model-editor[open] input[type=range]'));
 };
 const close=async s=>{await click(dialog+' '+s);await wait('modal dismissed',()=>!document.querySelector('.model-editor[open]'));};
 const captures=[];
 async function shot(page){
  await view(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await new Promise(resolve=>setTimeout(resolve,160));
  const size=await view(()=>{
   const d=document.querySelector('.model-editor[open]'),p=d.querySelector('.me-panel'),r=d.getBoundingClientRect(),save=d.querySelector('[type=submit]').getBoundingClientRect();
   return {viewport:[innerWidth,innerHeight],dialog:[r.width,r.height],inside:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1,
    overflow:p.scrollWidth>p.clientWidth+1,saveInside:save.bottom<=r.bottom+1};
  });
  assert(size.inside&&!size.overflow&&size.saveInside,JSON.stringify(size));
  const file=form+'-'+page+'.png';
  const pic=await waitFor('rendered '+file,async()=>{
   try{const image=await pane.capturePage(undefined,{stayAwake:true,stayHidden:true});return !image.isEmpty()&&image;}catch{return false;}
  },4500);
  assert(!pic.isEmpty());fs.writeFileSync(path.join(folder,file),pic.toPNG());captures.push({file,...size});
 }
 await select('providers');await open('providers',ids.custom);
 const rename=async value=>{await click(dialog+' .me-icon');await write('显示名称',value);};
 const drag=async(label,index)=>{await write(label,index);return view(label=>document.querySelector('.model-editor [aria-label="'+label+'"]').getAttribute('aria-valuetext'),label);};
 await rename('取消的草稿');await close('.me-foot .text-button:not([hidden])');
 await open('providers',ids.custom);
 assert.equal(await view(()=>document.querySelector('.model-editor[open] [aria-label="显示名称"]').value),'editor-'+form);
 await shot('parameters');
 await rename('自定义 Gemini');await drag('上下文长度',0);
 await click('#me-connection summary');
 assert.equal(await view(()=>document.querySelector('#me-connection select')!==null),false);
 await write('请求路径','/custom/{model}:{action}');
 await wait('live URL',()=>document.querySelector('.me-url')?.textContent.includes('/custom/editor-')&&document.querySelector('.me-url').textContent.endsWith(':generateContent')&&!document.querySelector('.me-foot [type=submit]').disabled);
 await shot('connection');await close('[type=submit]');
 await open('providers',ids.custom);await click('#me-connection summary');
 assert.equal(await view(()=>document.querySelector('[aria-label="请求路径"]').value),'/custom/{model}:{action}');
 assert.equal(cfg.load(config).settings.api_profiles.find(p=>p.id===ids.custom).model,'editor-'+form);
 if(form==='attached-wide'){
  await rename('保留的草稿');
  const v=cfg.load(config),p=v.settings.api_profiles.find(m=>m.id===ids.custom);
  p.name='并发更新';cfg.save(config,v.settings,v.version);
  await click(dialog+' [type=submit]');
  await wait('editor conflict',()=>!document.querySelector('.model-editor[open] .me-foot .text-button').hidden);
  await click(dialog+' .me-foot .text-button');
  await wait('latest version reviewed',()=>!document.querySelector('.model-editor[open] [type=submit]').disabled);
  await close('[type=submit]');await open('providers',ids.custom);
  assert.equal(await view(()=>document.querySelector('.model-editor[open] [aria-label="显示名称"]').value),'保留的草稿');
 }
 await close('.me-x');await select('aieyra');
 // A normal unsigned bootstrap clears official account data on startup.
 await seed(config,form);
 await view(async()=>{
  const {setupConnection}=await import(new URL('./connection.mjs',location.href).href);
  const signed={ok:true,signedIn:true,user:{id:'local',name:'AIDEBUG'},tokens:[],keyMasks:{}};
  const ui=setupConnection({onboard:p=>window.aieyra.onboard(p),account:async()=>signed},r=>{if(r.ok===false)throw Error(r.errors?.[0]);return r;});
  ui.initialize([],signed);await ui.open();
 });
 await open('aieyra',ids.official);
 assert.equal(await view(()=>document.querySelector('.model-editor .me-ends:last-of-type')!==null),true);
 const ceiling=await view(()=>{const range=document.querySelector('[aria-label="上下文长度"]');return range.max;});
 assert.equal(await drag('上下文长度',ceiling),'1.05M');
 const selected=await drag('思考强度',2);
 await shot('sliders');await close('[type=submit]');await open('aieyra',ids.official);
 assert.equal(await view(()=>document.querySelector('[aria-label="思考强度"]').getAttribute('aria-valuetext')),selected);
 assert.equal(await view(()=>document.querySelector('[aria-label="上下文长度"]').getAttribute('aria-valuetext')),'1.05M');
 const persisted=cfg.load(config).settings.api_profiles.find(p=>p.id===ids.official);
 assert.equal(persisted.context_override,1050000);assert.equal(persisted.compact_preset,'window');
 assert.equal(persisted.parameters.max_tokens,0);assert(persisted.parameters.model_options.reasoning_effort);
 await click('#me-connection summary');
 assert.equal(await view(()=>document.querySelector('.model-editor .me-url').textContent),gateway+'/responses');
 assert.equal(await view(()=>document.querySelectorAll('#me-connection select,#me-connection input').length),0);
 await click('#me-connection summary');await click('#me-reference summary');
 assert(await view(()=>document.querySelector('.me-facts').textContent.includes('1,050,000')&&document.querySelector('.me-facts').textContent.includes('128,000')));
 assert.deepEqual(await view(()=>[...document.querySelectorAll('.me-prices tbody tr')].map(row=>[...row.cells].map(c=>c.textContent))),
  [['≤ 272,000','$2','$10','$0.1'],['> 272,000','$4','$15','$0.2']]);
 await shot('official');await close('.me-x');
 if(form==='attached-wide'){
  const pickModel=async(control,id)=>{
   await wait('model selector '+control,s=>document.querySelector(s+' + .glass-select')?.checkVisibility(),control);
   await click(control+' + .glass-select');
   await wait('model choices',()=>document.querySelector('.glass-select-list.shown')?.checkVisibility());
   await view(([selector,id])=>{
    const index=[...document.querySelector(selector).options].findIndex(option=>option.value===id);
    const item=document.querySelector('.glass-select-list.shown [role=option][data-index="'+index+'"]');
    if(!item||item.getAttribute('aria-disabled')==='true')throw Error('Model unavailable in '+selector);item.click();
   },[control,id]);
  };
  await select('connection');await pickModel('#link-matrix',ids.custom);
  const toggle='.template-toggle[aria-controls="link-template-matrix"]';
  await wait('target selected',id=>document.querySelector('#link-matrix')?.value===id&&!document.querySelector('.template-toggle').disabled,ids.custom);
  await click(toggle);await pickModel('#link-template-matrix',ids.official);
  await wait('template applied',id=>document.querySelector('#link-template-matrix')?.value===id&&!document.querySelector('.template-toggle').disabled,ids.official);
  await select('providers');await open('providers',ids.custom);
  assert.equal(await view(()=>document.querySelector('[aria-label="思考强度"]').getAttribute('aria-valuetext')),selected);
  const own=await drag('思考强度',0);assert.notEqual(own,selected);await close('[type=submit]');
  await open('providers',ids.custom);
  assert.equal(await view(()=>document.querySelector('[aria-label="思考强度"]').getAttribute('aria-valuetext')),own);
  await close('.me-x');
  const profiles=cfg.load(config).settings.api_profiles,original=profiles.find(p=>p.id===ids.official),target=profiles.find(p=>p.id===ids.custom);
  assert.equal(original.parameters.model_options.reasoning_effort,persisted.parameters.model_options.reasoning_effort);
  assert.equal(target.parameter_template,ids.official);assert.notEqual(target.parameters.model_options.reasoning_effort,original.parameters.model_options.reasoning_effort);
  report.actions.push({template:{inherited:selected,targetOverride:own,sourceUnchanged:true}});
 }
 report.actions.push({form,provider:{cancel:true,modelIdPreserved:true,savedPath:'/custom/{model}:{action}'},official:{protocol:'responses',priceSource:'newapi',tiers:2},captures});save();
};
