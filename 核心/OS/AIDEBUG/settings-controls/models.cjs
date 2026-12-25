'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs'),path=require('node:path');
module.exports=async function({view,select,waitFor,report,save,pane,folder,form,config}){
 const received=[];
 const modelIDs=['gpt-4o-mini','qwen3.8-flash'];
 const server=http.createServer((req,res)=>{
  received.push({path:req.url,method:req.method});req.resume();
  res.setHeader('Content-Type','application/json');
  if(req.url.endsWith('/models'))res.end(JSON.stringify({object:'list',data:modelIDs.map(id=>({object:'model',id,api_protocol:id.startsWith('qwen')?'anthropic_messages':'chat_completions',owned_by:'AIDEBUG'}))}));
  else if(req.url.endsWith('/messages'))res.end(JSON.stringify({id:'controls',type:'message',role:'assistant',content:[{type:'text',text:'好'}],stop_reason:'end_turn',usage:{input_tokens:5,output_tokens:1}}));
  else res.end(JSON.stringify({id:'controls',object:'chat.completion',choices:[{index:0,message:{role:'assistant',content:'好'},finish_reason:'stop'}],usage:{prompt_tokens:5,completion_tokens:1,total_tokens:6}}));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+server.address().port+'/v1';
 async function click(s){await view(s=>{const el=document.querySelector(s);if(!el?.checkVisibility()||el.disabled)throw Error('Unavailable '+s);el.click();},s);}
 async function textButton(root,text){await view(([s,l])=>{const el=[...document.querySelectorAll(s+' button')].find(n=>n.textContent.trim()===l&&n.checkVisibility()&&!n.disabled);if(!el)throw Error('Button missing '+l);el.click();},[root,text]);}
 const wait=(fn,arg)=>waitFor('model controls '+fn.toString().slice(0,100),()=>view(fn,arg),9000);
 const write=(s,val)=>view(([s,v])=>{const n=document.querySelector(s);n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));},[s,val]);
 const pool=()=>view(async()=>{const r=await window.aieyra.onboard({action:'pool',op:'view'});return {models:r.models.map(m=>m.id),connections:r.connections.filter(c=>c.source==='provider').map(c=>({name:c.name,enabled:c.enabled})),matrix:r.routing?.matrix_profile};});
 const record=(control,result)=>{report.actions.push({form,control,result});save();};
 try{
  await select('providers');await wait(()=>!!document.querySelector('#provider-preset'));
  await click('#provider-add-submit');
  await wait(()=>document.activeElement.id==='api-key');
  await view(()=>{const n=document.getElementById('provider-preset');n.value='custom';n.dispatchEvent(new Event('change',{bubbles:true}));});
  await write('#provider-name','AIDEBUG local');await write('#provider-url',base);await write('#api-key','local-only-controls');await click('#provider-add-submit');
  await wait(()=>!!document.querySelector('.key-line-edit')&&!document.querySelector('.key-line-edit').disabled);
  assert.equal((await pool()).connections[0].name,'AIDEBUG local');
  await click('.provider-row');await click('.provider-row');
  await click('.key-switch');await wait(()=>document.querySelector('.key-switch').getAttribute('aria-checked')==='false');
  await click('.key-switch');await wait(()=>document.querySelector('.key-switch').getAttribute('aria-checked')==='true');
  await click('.key-line-edit');
  await write('[aria-label="编辑服务商名称"]','AIDEBUG edited');await write('[aria-label="新 Key（留空保留）"]','local-only-updated');await click('.provider-edit-save');
  await wait(()=>document.querySelector('.provider-edit-note').textContent.includes('确认'));
  await click('[aria-label="确认替换 Key"]');await click('.provider-edit-save');await wait(()=>!document.querySelector('.provider-edit-save'));
  record('provider validation, custom endpoint, collapse, key switch, edit and confirm replacement',await pool());
  await click('.key-line-fetch');await wait(()=>!!document.querySelector('.model-picker[open] .picker-check'));
  await write('.picker-search input','no-such-model');assert.equal(await view(()=>document.querySelectorAll('.picker-check').length),0);
  await write('.picker-search input','');await click('.picker-all');await textButton('.model-picker','测试');
  await wait(()=>[...document.querySelectorAll('.log-text')].length>=2);
  await textButton('.model-picker','添加');await wait(async()=>(await window.aieyra.onboard({action:'pool',op:'view'})).models.length===2);
  const pic=await pane.capturePage(undefined,{stayAwake:true});fs.writeFileSync(path.join(folder,form+'-picker.png'),pic.toPNG());
  await textButton('.model-picker','保存');await wait(()=>!document.querySelector('.model-picker[open]'));
  await select('connection');await wait(()=>!!document.getElementById('link-matrix'));
  await view(()=>{const n=document.getElementById('link-matrix');const opts=[...n.options];const choice=opts.find(o=>o.value&&o.value!==n.value)||opts.find(o=>o.value);n.value=choice.value;n.dispatchEvent(new Event('change',{bubbles:true}));});
  await wait(()=>!document.querySelector('[data-save="links-status"]').disabled);
  await click('[data-save="links-status"]');await wait(()=>document.querySelector('[data-save="links-status"]').dataset.saved==='true');
  const chosen=await view(()=>document.getElementById('link-matrix').value);
  assert(chosen);record('catalog fetch, no-match search, select/test/add two models, routing save',{selected:chosen,requests:received.slice()});
  const routing=require('./routing-states.cjs')({view,select,wait,click,record,pane,folder,form,config});
  await routing.enabled(chosen);
  {
   const log=path.join(process.env.TEMP,'catalog-requests.log');
   assert(fs.existsSync(log),'local model directory fixture is not attached');
   const before=fs.readFileSync(log,'utf8').split('\n').length;
   const dialogs=await view(()=>[...document.querySelectorAll('dialog[open]')].map(n=>n.id));
   await click('#model-metadata-sync');
   await wait(()=>document.getElementById('model-metadata-sync').textContent==='正在获取…');
   await wait(()=>document.getElementById('model-metadata-sync').textContent==='同步成功');
   const sources=fs.readFileSync(log,'utf8').split('\n').length-before;assert.equal(sources,2);assert.deepEqual(await view(()=>[...document.querySelectorAll('dialog[open]')].map(n=>n.id)),dialogs);
   await wait(()=>document.getElementById('model-metadata-sync').textContent==='同步模型参数');
   const model=await view(async()=>(await window.aieyra.onboard({action:'pool',op:'view'})).models.find(m=>m.model==='gpt-4o-mini'));
   assert.equal(model.info.price.input,2);record('synchronized prices from local catalog fixtures',{sources,price:model.info.price});
  }
  await require('./model-parameters.cjs')({view,wait,click,record,pane,folder,form});
  await routing.disabled();
  await select('providers');await wait(()=>!!document.querySelector('.provider-row'));
  if(await view(()=>document.querySelector('.provider-row').getAttribute('aria-expanded')==='false'))await click('.provider-row');
  await click('.key-line-fetch');await wait(()=>!!document.querySelector('.model-picker[open] .picker-all'));
  await click('.picker-all');await textButton('.model-picker','移除');await wait(async()=>(await window.aieyra.onboard({action:'pool',op:'view'})).models.length===0);
  await textButton('.model-picker','保存');await wait(()=>!document.querySelector('.model-picker[open]'));
  await routing.empty();
  await select('providers');
  await textButton('.provider-actions','+ Key');await textButton('.key-new','取消');
  await textButton('.provider-actions','+ Key');await write('.key-new input','second-local-test');await textButton('.key-new','添加');
  await wait(()=>document.querySelectorAll('.key-line').length===2);
  await click('.key-line-x');await click('.key-line-x[data-armed=true]');await wait(()=>document.querySelectorAll('.key-line').length===1);
  await click('.provider-remove');await click('.provider-remove[data-armed=true]');await wait(()=>!document.querySelector('.provider-card'));
  const end=await pool();assert.equal(end.connections.length,0);assert.equal(end.models.length,0);
  record('remove from pool, add/cancel second key, double-confirm key and provider removal',end);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
};
