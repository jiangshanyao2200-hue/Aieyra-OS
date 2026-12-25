'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | 隔离实窗回放编辑与更新入口
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
module.exports=async function({view,select,waitFor,report,save,pane,folder,config,form}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const wait=(fn,arg)=>waitFor('Snow '+fn.toString().slice(0,80),()=>view(fn,arg),7000);
 const click=id=>view(id=>{const b=document.getElementById(id);if(!b?.checkVisibility()||b.disabled)throw Error('disabled or hidden '+id);b.click();},id);
 const capture=async label=>{
  await delay(270);
  const shot=form+'-'+label+'.png',bitmap=await pane.capturePage(undefined,{stayAwake:true});
  assert(!bitmap.isEmpty());fs.writeFileSync(path.join(folder,shot),bitmap.toPNG());return shot;
 };
 await select('prompts');
 const tabs=await view(()=>[...document.querySelectorAll('#prompt-modes button')].map(n=>n.textContent));
 assert.deepEqual(tabs,['人格','工作','安全']);
 for(const [key,p]of [['fixed',''],['task','task-'],['safety','safety-']]){
  await click(key+'-tab');
  await wait(id=>!document.getElementById(id).disabled,p+'prompt-editor');
  const original=await view(id=>{const el=document.getElementById(id),old=el.value;el.value='Snow · '+id;el.dispatchEvent(new Event('input'));return old;},p+'prompt-editor');
  await click('save-'+p+'prompt');
  await wait(id=>document.getElementById(id).textContent.includes('已保存'),p+'prompt-status');
  await click('undo-'+p+'prompt');
  assert.equal(await view(id=>document.getElementById(id).value,p+'prompt-editor'),original);
  await click('save-'+p+'prompt');
  await wait(id=>document.getElementById(id).textContent.includes('已保存'),p+'prompt-status');
 }
 report.actions.push({form,panels:tabs,restored:true,shot:await capture('prompts')});save();
 await select('updates');
 await wait(()=>!!document.getElementById('release-phase').textContent);
 const channel=await view(()=>({phase:document.getElementById('release-phase').textContent,version:document.getElementById('release-version').textContent,disabled:document.getElementById('update-check').disabled}));
 assert(channel.version);assert(!channel.disabled);
 await click('update-check');
 await wait(()=>!document.querySelector('#update-check').disabled);
 channel.local=await view(()=>document.getElementById('release-message').textContent);
 assert.match(channel.local,/程序一致|另一构建/);
 report.actions.push({form,...channel,shot:await capture('updates')});save();
 const original=pane.getZoomFactor();
 try{
  const scales=form.endsWith('wide')?[1,1.25,1.5,1.75,2]:[1];
  for(const scale of scales){
   pane.setZoomFactor(scale);
   await delay(150);
   for(const page of ['profile','prompts','updates']){
    await select(page);await delay(130);
    const metrics=await view(()=>{
     const node=document.querySelector('.settings-tabs button[aria-selected=true]'),body=document.querySelector('#settings-body'),rect=node.getBoundingClientRect();
     const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
     const anchors=[...document.querySelectorAll('#onboarding canvas,#onboarding [role=tabpanel] textarea,#release-phase')].filter(n=>n.checkVisibility()).slice(0,6).map(n=>({id:n.id,...n.getBoundingClientRect().toJSON()}));
     return {dpr:devicePixelRatio,width:innerWidth,height:innerHeight,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth,body.scrollWidth-body.clientWidth),hit:node.contains(hit),anchors};
    });
    const item={form,page,scale,actual:pane.getZoomFactor(),...metrics,shot:await capture(page+'-'+scale)};
    report.panels.push(item);save();
    if(item.overflow>2||!item.hit||Math.abs(item.actual-scale)>.005)report.failures.push({form,page,scale,actual:item.actual,overflow:item.overflow,hit:item.hit});
   }
  }
 }finally{pane.setZoomFactor(original);}
};
