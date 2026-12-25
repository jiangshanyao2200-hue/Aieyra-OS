'use strict';
// Hidden OS desktop only. No actual model or connection requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cfg=require('../../Client/Desktop/src/config.cjs');
const pool=require('../../Client/Desktop/src/model-pool.cjs');
const {configureModel}=require('../desktop-wire.cjs');
module.exports=async function({view,select,waitFor,report,save,pane,folder,config,form}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 if(form==='attached-wide'){
  configureModel(config,1,{models:['wire-primary','wire-template']});
  const {settings,version}=cfg.load(config);
  for(const p of settings.api_profiles)p.parameters.max_tokens=1024;
  settings.image_profiles=[settings.api_profiles[0].id];settings.video_profile=settings.api_profiles[0].id;
  cfg.save(config,pool.synchronize(settings),version);
 }
 const wait=(fn,arg)=>waitFor('Sera '+fn.toString().slice(0,100),()=>view(fn,arg),8000);
 const click=s=>view(s=>{const el=document.querySelector(s);if(!el?.checkVisibility()||el.disabled)throw Error('不可用 '+s);el.click();},s);
 const pick=async (selector,id)=>{
  await wait(s=>document.querySelector(s+' + .glass-select')?.checkVisibility(),selector);
  await click(selector+' + .glass-select');
  const index=await view(([s,v])=>Array.from(document.querySelector(s).options).findIndex(o=>o.value===v),[selector,id]);
  assert(index>=0,selector+' '+id);
  const item='.glass-select-list.shown [role=option][data-index="'+index+'"]';
  await wait(s=>document.querySelector(s)?.checkVisibility(),item);
  await click(item);
  await wait(([q,id])=>document.querySelector(q)?.value===id&&!document.getElementById('links-body')?.dataset.busy,[selector,id]);
 };
 await select('profile');await select('connection');
 await wait(()=>!!document.querySelector('#link-matrix + .glass-select'));
 const start=await view(()=>window.aieyra.onboard({action:'pool',op:'view'}));
 const role=start.media_roles.find(r=>r.program==='settings')||start.media_roles.find(r=>r.id!=='eyra'&&r.id!=='artist-default');
 assert.ok(role,'missing settings contact');
 const primary=start.models[0].id,custom=start.models[1].id;
 await pick('#link-media-owner',role.id);
 await pick('#link-role-image','model/'+custom);
 await pick('#link-role-video','off');
 await wait(()=>!!document.querySelector('#link-role-image + .glass-select'));
 const saved=cfg.load(config).settings;
 assert.deepEqual(saved.image_profiles,[primary]);assert.equal(saved.video_profile,primary);
 assert.deepEqual(saved.role_media[role.id],{image:{mode:'custom',profile_id:custom},video:{mode:'off'}});
 await new Promise(resolve=>setTimeout(resolve,400));
 const geometry=await view(()=>[...document.querySelectorAll('#links-page .glass-select')].filter(n=>n.checkVisibility()).map(n=>{
  const b=n.getBoundingClientRect();return {text:n.innerText,owner:n.parentElement.offsetWidth,flow:getComputedStyle(n.parentElement).display,css:getComputedStyle(n).width,id:n.previousElementSibling?.id,x:b.x,width:b.width,right:b.right,viewport:innerWidth};
 }));
 const shot=form+'-sera.png';fs.writeFileSync(path.join(folder,shot),(await pane.capturePage(undefined,{stayAwake:true})).toPNG());
 assert.equal(geometry.length,3);assert(geometry.every(g=>g.width>42&&g.x>=0&&g.right<=g.viewport+1),JSON.stringify(geometry));
 await pick('#link-role-image','follow');await pick('#link-role-video','follow');
 await pick('#link-media-owner','eyra');
 await wait(()=>!!document.querySelector('#link-matrix + .glass-select'));
 assert.equal(await view(()=>document.querySelector('#link-image-default').value),primary);
 const final=cfg.load(config).settings.role_media[role.id];
 assert.equal(final.image.mode,'follow');assert.equal(final.video.mode,'follow');
 report.actions.push({form,shot,geometry,primary,custom,role:role.program||'contact',restoredFollow:true});save();
};
