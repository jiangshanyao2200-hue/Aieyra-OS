'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const settings=require('../../Client/Desktop/src/config.cjs');

module.exports=function({view,select,wait,click,record,pane,folder,form,config}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const source=()=>view(async()=>{
  const pool=await window.aieyra.onboard({action:'pool',op:'view'});
  return {models:pool.models.map(({id,enabled,source})=>({id,enabled,source})),roles:pool.roles};
 });
 async function screenshot(state){
  const name=form+'-routing-'+state+'.png';
  const shot=await pane.capturePage(undefined,{stayAwake:true});
  assert(!shot.isEmpty());fs.writeFileSync(path.join(folder,name),shot.toPNG());return name;
 }
 async function saveFeedback(){
  await click('[data-save="links-status"]');
  return wait(()=>document.querySelector('[data-save="links-status"]').dataset.saved==='true'&&document.querySelector('[data-save="links-status"]').textContent);
 }
 async function reopen(){
  const ready=new Promise(resolve=>pane.once('did-finish-load',resolve));pane.reload();await ready;
  await wait(()=>document.getElementById('status-anchor')?.dataset.ready==='true');
  await select('connection');
 }
 async function emptyState(state,title,total){
  await select('connection');
  await wait(t=>document.querySelector('.link-pool-empty')?.textContent===t,title);
  const pool=await source();
  assert.equal(pool.models.length,total);assert(pool.models.every(m=>!m.enabled));
  const buttons=await view(()=>[...document.querySelectorAll('.link-pool-actions button')].map(n=>n.textContent.trim()));
  assert.deepEqual(buttons,[]);assert.equal(await view(()=>document.getElementById('model-metadata-sync').checkVisibility()),false);
  assert.equal(await view(()=>document.querySelectorAll('#links-body .role-box').length),0);
  const shot=await screenshot(state);record('routing '+state,{title,pool,buttons,saved:await saveFeedback(),shot});
 }
 return {
  async enabled(id){
   const pool=await source();
   assert.equal(pool.models.length,2);assert(pool.models.every(m=>m.enabled));assert.equal(pool.roles.matrix_profile,id);
   assert.equal(await view(()=>document.querySelectorAll('#links-body .link-pool-empty').length),0);
   const controls=await view(()=>[...document.querySelectorAll('#links-body select')].map(n=>n.id));
   assert.deepEqual(controls,['link-matrix','link-image-default','link-video-default']);
   record('routing enabled',{pool,controls,saved:await saveFeedback(),shot:await screenshot('enabled')});
  },
  async disabled(){
   const previous=settings.load(config);
   const ids=new Map(previous.settings.api_profiles.map(p=>[p.id,p.enabled]));
   assert.equal(ids.size,2);
   for(const p of previous.settings.api_profiles)p.enabled=false;
   settings.save(config,previous.settings,previous.version);
   try{await reopen();await emptyState('disabled','目前没有已启用的模型。',2);}
   finally{
    const current=settings.load(config);
    for(const p of current.settings.api_profiles){assert(ids.has(p.id));p.enabled=ids.get(p.id);}
    settings.save(config,current.settings,current.version);
    await reopen();await wait(()=>!!document.querySelector('#link-matrix'));
   }
  },
  empty:()=>emptyState('empty','目前模型为空，请登录或者添加API服务商。',0)
 };
};
