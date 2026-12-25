'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {promisify}=require('node:util'),{execFile}=require('node:child_process');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {openApp,pointClick}=require('../program-navigation.cjs');
const {editor,projectCall,foldChat,gesture,hit}=require('../coding-canvas-input.cjs');

module.exports=async function({home,extensions,moduleRuntime,config,report,folder,save}){
 const record=(step,value)=>{report.actions.push({step,value});save();};
 await openApp(home,'coding');await extensions.ready('coding');
 const page=extensions.contents('coding');
 let frame=await editor(page);
 await foldChat(page);
 const zoom=()=>evaluate(frame,()=>document.querySelector('.zoom-button')?.innerText.trim());
 const before=await waitFor('画布缩放比例',zoom);
 const inspect=()=>projectCall(frame,'projects.inspect');
 const baseline=(await inspect()).nodes;
 for(const [label,delta] of [['新建文件夹',1],['创建图片容器',2],['撤回上一步',1]]){
  const blank=await waitFor('画布背景命中',()=>evaluate(frame,()=>{
   for(const fy of [.35,.62,.8])for(const fx of [.45,.7,.22,.92]){
    const x=Math.round(innerWidth*fx),y=Math.round(innerHeight*fy),el=document.elementFromPoint(x,y);
    if(el?.closest('.workflow-canvas')&&!el.closest('.flow-node,button,input,textarea'))return {x,y};
   }
  }));
  await gesture(page,blank,{button:'right'});
  const entries=await waitFor('右键菜单',()=>evaluate(frame,()=>{
   const items=[...document.querySelectorAll('[role=menuitem] .ui-menu-item-label')].filter(e=>e.checkVisibility()).map(e=>e.textContent.trim());
   return items.length&&items;
  }));
  assert(entries.includes(label),JSON.stringify(entries));
  if(delta===1&&label==='新建文件夹')fs.writeFileSync(path.join(folder,'workspace-context.png'),(await page.capturePage()).toPNG());
  await gesture(page,await hit(frame,'[role=menuitem] .ui-menu-item-label',label));
  await waitFor(label+' 的画布对象数',()=>evaluate(frame,n=>Number(document.querySelector('.workflow-canvas').dataset.nodeCount)===n,baseline.length+delta));
  record(label,{entries,count:baseline.length+delta});
 }
 await projectCall(frame,'projects.flush');
 const saved=await inspect();
 assert(saved.nodes.some(n=>!baseline.some(b=>b.id===n.id)&&n.title==='新建文件夹'));
 const loaded=new Promise(done=>page.once('did-finish-load',done));page.reload();await loaded;
 frame=await editor(page);await foldChat(page);
 const restored=await inspect();
 assert.deepEqual(restored.nodes.map(n=>n.id).sort(),saved.nodes.map(n=>n.id).sort());
 await gesture(page,await hit(frame,'button[aria-label="放大画布"]'));
 const enlarged=await waitFor('画布放大',async()=>{const value=await zoom();return parseInt(value)>parseInt(before)&&value;});
 record('重开与缩放',{count:restored.nodes.length,before,enlarged});
 fs.writeFileSync(path.join(folder,'workspace.png'),(await page.capturePage()).toPNG());
 const entry=path.resolve(__dirname,'../../..','Aieyra 编程','Aieyra 编程.exe');
 await promisify(execFile)(entry,['-config',config],{windowsHide:true,timeout:20000});
 await waitFor('编程独立窗口',()=>moduleRuntime.state().modules.coding?.detached);
 assert.equal(await editor(page),frame);assert.equal(await zoom(),enlarged);
 await moduleRuntime.action({module:'coding',action:'dock'});
 await waitFor('画布接回 OS',()=>!moduleRuntime.state().modules.coding.detached);
 assert.equal(await editor(page),frame);
 const owner=extensions.window('coding').owner;
 owner.setMinimumSize(440,480);owner.setContentSize(460,720);
 await waitFor('窄窗应用菜单可点',async()=>{
  const state=await evaluate(home,()=>{const el=document.getElementById('dock-apps'),r=el.getBoundingClientRect();return {width:innerWidth,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});
  report.narrow={...state,zoom:home.getZoomFactor(),content:owner.getContentSize()[0]};save();
  return report.narrow.content<=462&&Math.abs(state.width*report.narrow.zoom-report.narrow.content)<3&&state.hit;
 });
 await pointClick(home,'#dock-home');await openApp(home,'coding');
 assert.equal(await editor(page),frame);assert.equal(await zoom(),enlarged);assert(!extensions.contents('workspace'));
 record('独立窗口、接回和窄窗菜单',{sameEditor:true,zoom:enlarged});
};
