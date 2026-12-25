'use strict';
// Isolated checks of the running host, services and renderer. The only disk
// writes are synthetic records beneath the replay session's disposable TEMP.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process');
const runFile=require('node:util').promisify(execFile);
const {evaluate}=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const resources=require('../../核心/OS/Client/Desktop/src/resources.cjs');
const profile=require('../../核心/OS/Contracts/storage/profile.cjs');

module.exports=async function foundation({home,probe,core,check:record,picture,settings}){
 // These probes have no data dependencies. Keep each failed receipt even if
 // another component is healthy and throw the first error after the sweep.
 let firstFailure;
 async function check(id,body){
  try{return await record(id,body);}catch(error){firstFailure??=error;}
 }
 const scratch=process.env.TEMP;
 if(!scratch||!/^aieyra-ui-session-/.test(path.basename(scratch)))throw Error('需要隔离的 AIDEBUG 目录');
 const sandbox=fs.mkdtempSync(path.join(scratch,'foundation-'));
 // AI-CHECK: foundation.launch | chain | high
 await check('foundation.launch',async()=>{
  // Inspect fields initialized in runInstalledDesktop, before any renderer fallbacks.
  const manifest=require('../../核心/OS/Client/Desktop/host/edition.json');
  const env=process.env;
  assert.equal(env.AIEYRA_PRODUCT_EDITION,manifest.id);
  assert.equal(env.AIEYRA_PRODUCT_NAME,manifest.product);
  assert.equal(env.AIEYRA_PRODUCT_EXE,manifest.exe);
  assert.equal(env.AIEYRA_APP_ID,manifest.appId);
  const modules=env.AIEYRA_EDITION_MODULES.split(','),caps=env.AIEYRA_EDITION_CAPABILITIES.split(',');
  assert.deepEqual(modules.sort(),[...manifest.modules].sort());
  assert.deepEqual(caps.sort(),[...manifest.capabilities].sort());
  assert.ok(modules.includes('core')&&modules.includes('shell'));
  return {edition:manifest.id,modules:modules.length,capabilities:caps.length};
 });
 // AI-CHECK: foundation.desktop | chain | blocking
 await check('foundation.desktop',async()=>{
  // ready describes the model connection, which is intentionally absent here.
  const ready=await core('workspace.snapshot',{});
  assert.equal(ready.version,1);
  assert.ok(ready.session_id,'启动后未获得会话编号');
  assert.equal(typeof ready.ready,'boolean');
  const next=await core('workspace.snapshot',{});
  assert.ok(ready.core_epoch&&ready.workdir,'没有宿主代次或工作目录');
  assert.equal(next.core_epoch,ready.core_epoch);
  assert.equal(next.session_id,ready.session_id);
  assert.equal(next.workdir,ready.workdir);
  assert.ok(ready.root_id&&ready.session_id===ready.root_id,'启动未进入母体会话');
  assert.equal(await evaluate(home,()=>!!document.querySelector('#message')?.isConnected),true);
  return {stable:true,primary:true,modelConnected:ready.ready,shot:await picture()};
 });
 // AI-CHECK: foundation.config | chain | high
 await check('foundation.config',async()=>{
  const disk=resources.read('运行参数.json').release_stage;
  const defaults=resources.defaults();
  assert.equal(typeof disk.team_collaboration,'boolean');
  const {collaboration}=await core('workspace.snapshot',{});
  assert.equal(collaboration.enabled,disk.team_collaboration);
  assert.equal(resources.releaseStage().team_collaboration,collaboration.enabled);
  assert.ok(defaults.language&&Array.isArray(defaults.api_profiles));
  defaults.language='temporary-language';
  assert.notEqual(resources.defaults().language,defaults.language);
  assert.throws(()=>resources.read('../默认设置.json'));
  return {hostAndCoreAgree:true,isolatedDefaults:true};
 });
 // AI-CHECK: foundation.storage | function | high
 await check('foundation.storage',async()=>{
  const root=path.join(sandbox,'markers'),file=path.join(root,'.aieyra-userdata.json');
  fs.mkdirSync(root);
  assert.equal(profile.readMarker(root),null);
  const declaration={schema:'aieyra.user-data/1',id:'a'.repeat(32),state:'ready',config:'Config/config.json'};
  for(const text of ['{',JSON.stringify({...declaration,config:'../elsewhere'}),' '.repeat(4097)]){
   fs.writeFileSync(file,text);assert.throws(()=>profile.readMarker(root));assert.equal(fs.readFileSync(file,'utf8'),text);
  }
  fs.writeFileSync(file,JSON.stringify(declaration));
  assert.deepEqual(profile.readMarker(root),declaration);
  return {absent:true,rejected:3,restored:true};
 });
 // AI-CHECK: foundation.tooltip | ui | medium
 await check('foundation.tooltip',async()=>{
  const seen=await evaluate(home,async()=>{
   const {setModelTooltip,tipPlacement}=await import('./tooltip.mjs');
   const button=document.createElement('button'),labels=[];
   for(const model of [null,{name:'模型甲'},{name:'模型乙'},null]){
    setModelTooltip(button,model);labels.push(button.dataset.tip);
   }
   const positions=[1,1.5,2].map(scale=>{
    const width=640/scale,height=480/scale;
    const {left,top}=tipPlacement({left:width-20,top:height-40,bottom:height-10,width:20},{width:140,height:80},{width,height});
    return left>=0&&left+140<=width&&top>=0&&top+80<height-40;
   });
   return {labels,positions};
  });
  assert.deepEqual(seen.labels,['点击选择对话模型','模型甲','模型乙','点击选择对话模型']);
  assert.ok(seen.positions.every(Boolean));return seen;
 });
 // AI-CHECK: foundation.thought | function | high
 await check('foundation.thought',async()=>{
  const result=await evaluate(home,async()=>{
   const {createThoughtView}=await import('./thought-view.mjs');
   const host=document.createElement('div');host.hidden=true;document.body.append(host);
   const view=createThoughtView({reduced:()=>true});
   try{
    view.attach(host);view.update('**检查步骤**\n尚未完成');
    const a=host.textContent;
    view.update('**检查步骤**\n已经完成');const b=host.textContent;
    view.detach();view.update('无效迟到');
    const stopped=!view.attached&&host.textContent===b;
    view.attach(host);view.update('新回合');
    return {a,b,stopped,latest:host.textContent,count:host.querySelectorAll('.thought-view').length};
   }finally{view.detach();host.remove();}
  });
  assert.match(result.a,/尚未完成/);assert.match(result.b,/已经完成/);assert.doesNotMatch(result.b,/尚未完成/);
  assert.ok(result.stopped);assert.equal(result.count,1);assert.match(result.latest,/新回合/);
  assert.doesNotMatch(result.latest,/已经完成|无效迟到/);return result;
 });
 // AI-CHECK: foundation.theme | ui | medium
 await check('foundation.theme',async()=>{
  const result=await evaluate(home,async()=>{
   const {bindThemeComponent,disposeThemeTree}=await import('../../../Theme/runtime/layout.mjs');
   const node=document.createElement('article'),avatar=document.createElement('i'),content=document.createElement('div');
   node.hidden=true;node.append(avatar,content);document.body.append(node);
   try{
    const old=bindThemeComponent(node,'message',{avatar,content});
    const first=node._themeBinding;
    const off=bindThemeComponent(node,'message',{avatar,content});old();
    const rebound=!!first&&!!node._themeBinding&&first!==node._themeBinding;
    const intact=node.contains(content)&&node.contains(avatar);
    disposeThemeTree(node);off();return {rebound,intact,released:!node._themeBinding};
   }finally{disposeThemeTree(node);node.remove();}
  });
  assert.deepEqual(result,{rebound:true,intact:true,released:true});return result;
 });
 // AI-CHECK: foundation.halo | motion | medium
 await check('foundation.halo',async()=>{
  const result=await evaluate(home,async()=>{
   const {mountHaloInstrument,paintHaloState}=await import('../../../Halo/official/instrument.mjs');
   const node=document.createElement('div');
   mountHaloInstrument(node,true);const idle=!node.querySelector('.halo-tool');
   paintHaloState(node,'tool','terminal',{now:1000,reduced:false});
   const working=node.dataset.toolMark==='terminal'&&!!node.querySelector('.halo-tool');
   paintHaloState(node,'idle','generic',{now:8000,reduced:true});mountHaloInstrument(node);
   return {idle,working,cleared:!node.dataset.toolMark,count:node.querySelectorAll(':scope>.halo').length};
  });
  assert.deepEqual(result,{idle:true,working:true,cleared:true,count:1});return result;
 });
 // AI-CHECK: foundation.bridge | chain | high
 await check('foundation.bridge',async()=>{
  const {BrainGateway}=await import('../Agent/brain-gateway.mjs');
  const gateway=new BrainGateway({mode:'auto',autoHandler:()=>({text:'ok'})}),events=[];
  gateway.onAudit(()=>{throw Error('isolated display failure');});
  const unsubscribe=gateway.onAudit(event=>events.push(event));
  try{
   const state=await gateway.start();
   assert.equal(new URL(state.origin).hostname,'127.0.0.1');
   const response=await fetch(state.origin+'/v1/responses',{method:'POST',signal:AbortSignal.timeout(5000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer REPLAY_PRIVATE'},
    body:JSON.stringify({model:'external-eyra-gpt',store:false,stream:false,input:[{role:'user',content:'REPLAY_PRIVATE'}]})});
   assert.equal(response.status,200);assert.match(await response.text(),/"ok"/);
   assert.ok(events.some(e=>e.protocol==='responses'&&e.completed));
   assert.doesNotMatch(JSON.stringify(events),/REPLAY_PRIVATE|authorization|external-eyra-gpt/i);
   return {completed:true,publicFieldsOnly:true,isolatedObserver:true};
  }finally{unsubscribe();await gateway.stop();}
 });
 // AI-CHECK: foundation.local | function | high
 await check('foundation.local',async()=>{
  const cli=path.join(__dirname,'local','cli.py');
  const call=async(state,...args)=>{
   const {stdout}=await runFile('python',['-B','-X','utf8',cli,'--state',path.join(sandbox,state),...args],
    {windowsHide:true,timeout:12000,env:{...process.env,LOCALAPPDATA:sandbox,APPDATA:sandbox}});
   return JSON.parse(stdout);
  };
  const initial=await call('test','training-status');
  assert.equal(initial.examples,0);assert.equal(initial.adapter,'structured-local-v1');
  await call('test','example','--features','{"phase":"replay"}','--target','"steady"','--source','synthetic');
  assert.equal((await call('test','training-status')).examples,1);
  assert.equal((await call('other','training-status')).examples,0);
  return {adapter:initial.adapter,reopen:true,independent:true};
 });
 async function verifyControl(part,count){
  const result=await evaluate(home,controlProbe,part);
  assert.equal(Object.keys(result).length,count,'元件回放数量 '+part);
  assert.deepEqual(Object.keys(result).filter(k=>!result[k]),[]);
  return result;
 }
 // AI-CHECK: foundation.range | ui | high
 await check('foundation.range',()=>verifyControl('range',5));
 // AI-CHECK: foundation.color | ui | medium
 await check('foundation.color',()=>verifyControl('color',5));
 // AI-CHECK: foundation.select | ui | high
 await check('foundation.select',()=>verifyControl('select',15));
 // AI-CHECK: foundation.hover | motion | medium
 await check('foundation.hover',()=>verifyControl('hover',2));
 // AI-CHECK: foundation.dialog | ui | medium
 await check('foundation.dialog',()=>verifyControl('dialog',3));
 // AI-CHECK: foundation.save | function | high
 await check('foundation.save',()=>verifyControl('save',4));
 // AI-CHECK: foundation.extensions | ui | high
 await check('foundation.extensions',async()=>{
  const visible=async()=>(await probe.command({op:'surfaces'})).filter(x=>x.page==='settings'&&x.visible);
  const frames=[];
  for(let i=0;i<2;i++){
   const pane=await settings.open('appearance');
   const rows=await visible();assert.equal(rows.length,1);assert.equal(rows[0].id,pane.id);
   frames.push(await picture('settings'));await settings.close();assert.equal((await visible()).length,0);
  }
  return {frames,reopened:true};
 });
 if(firstFailure)throw firstFailure;
};

// Executed in the isolated renderer. Keep independent receipts per control.
async function controlProbe(part){
 const box=document.createElement('section'),checks={};
 const test=(label,yes)=>{checks[label]=!!yes;};
 const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const dt=()=>new Promise(r=>setTimeout(r,0));
 const prevMotion=document.body.classList.contains('reduce-motion');
 Object.assign(box.style,{position:'fixed',top:'70px',left:'32px',width:'360px',zIndex:'500',pointerEvents:'auto',display:'block'});
 box.className='ui-control-sample ui-select-fields';
 box.innerHTML='<div><input type=range min=0 max=100 value=42 disabled><output></output></div><div class=choices><button type=button>第一项</button><button disabled>不可用</button></div><button type=button class=settings-save>保存</button><input class=ui-dialog-input>';
 document.body.append(box);
 let glide,slider;
 try{
  if(!part||part==='range'){
   const {bindTidyRange}=await import('./tidy-range.mjs');
   const range=box.querySelector('input');
   slider=bindTidyRange(range);const number=slider.number;
   let edits=0;range.addEventListener('input',()=>edits++);
   test('初始禁用精确输入',number.disabled);
   number.value='61';number.dispatchEvent(new Event('input'));
   test('禁用不改值',range.value==='42'&&edits===0);
   range.disabled=false;await dt();
   number.value='63.25';number.dispatchEvent(new Event('input'));
   test('恢复精确输入',range.value==='63.25'&&edits===1);
   range.disabled=true;
   number.value='97';number.dispatchEvent(new Event('input'));
   await dt();test('禁用同一帧无尾写',range.value==='63.25'&&number.disabled&&edits===1);
   range.disabled=false;await dt();test('数值重新同步',!number.disabled&&number.value===range.value);
  }
  if(!part||part==='color'){
   const {colorField}=await import('./glass-color.mjs');
   let picked=0;
   const color=colorField(document,{label:'颜色',value:'#335577',disabled:true,onChange(){picked++}});
   box.append(color);test('取色初始禁用',color.disabled);
   color.disabled=false;color.click();await frame();
   const panel=document.getElementById(color.getAttribute('aria-controls'));
   test('取色器可展开',!!panel);
   const hex=panel?.querySelector('input[type=text]');
   if(hex){
    hex.value='#wrong';hex.dispatchEvent(new Event('input'));
    test('非法值不提交',hex.getAttribute('aria-invalid')==='true'&&picked===0);
    color.disabled=true;hex.value='#aabbcc';hex.dispatchEvent(new Event('input'));
    await dt();test('禁用关闭颜色板且拦截迟到输入',!panel.isConnected&&color.getAttribute('aria-expanded')==='false'&&picked===0);
    color.disabled=false;if(!panel.isConnected)color.click();await frame();
    hex.dispatchEvent(new Event('input'));
    test('重开后旧面板失效',picked===0);
    if(color.getAttribute('aria-expanded')==='true')color.click();
   }
  }
  if(!part||part==='select'){
   const {bindTidyRange}=await import('./tidy-range.mjs');
   const {setupGlassSelects}=await import('./glass-select.mjs');
   const field=document.createElement('fieldset');
   field.innerHTML='<div><input type=range min=0 max=100 value=10><output></output></div><select><option>一</option><option>二</option></select>';
   field.disabled=true;box.append(field);
   const child=bindTidyRange(field.querySelector('input'));
   setupGlassSelects(field);
   const childBtn=field.querySelector('button.glass-select');
   try{
    test('继承禁用',child.number.matches(':disabled')&&childBtn.matches(':disabled'));
    field.disabled=false;await dt();
    test('父级恢复不锁死',!child.number.matches(':disabled')&&!childBtn.matches(':disabled'));
    childBtn.click();await frame();
    const started=childBtn.getAttribute('aria-expanded')==='true';
    field.disabled=true;await dt();test('父级禁用收起菜单',started&&childBtn.getAttribute('aria-expanded')==='false');
   }finally{child.close();field.remove();}
   for(const variant of ['simple','rich','catalog']){
    const host=document.createElement('div');host.className='ui-select-fields';
    const select=document.createElement('select');
    select.innerHTML='<option>选项一</option><option>选项二</option>';
    if(variant==='catalog')select.dataset.catalog='true';
    if(variant==='rich')select.options[1].dataset.note='补充';
    host.append(select);box.append(host);setupGlassSelects(host);
    const button=select.nextElementSibling;
    button.click();await frame();
    const menu=document.getElementById(button.getAttribute('aria-controls'));
    const old=menu?.querySelectorAll('[role=option]')[1];
    test(variant+' 当前项可识别',!!menu?.querySelector('[role=option][aria-selected=true].active'));
    select.setAttribute('aria-busy','true');old?.click();await dt();
    test(variant+' 忙时关闭且不可提交',button.disabled&&button.getAttribute('aria-busy')==='true'&&select.selectedIndex===0&&button.getAttribute('aria-expanded')==='false');
    select.removeAttribute('aria-busy');await dt();
    button.click();await frame();old?.click();
    test(variant+' 旧菜单不可提交',select.selectedIndex===0&&button.getAttribute('aria-expanded')==='true');
    const current=document.getElementById(button.getAttribute('aria-controls'));
    current?.querySelectorAll('[role=option]')[1]?.click();
    test(variant+' 恢复可选',!button.disabled&&select.selectedIndex===1&&button.getAttribute('aria-expanded')==='false');
    host.remove();
   }
  }
  if(!part||part==='hover'){
   const {hoverGlide}=await import('./glide.mjs');
   const actions=box.querySelector('.choices');
   glide=hoverGlide(actions,'button');
   document.body.classList.add('reduce-motion');
   const cells=actions.querySelectorAll('button'),plate=actions.querySelector('.glide');
   cells[0].dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
   test('减弱动效直接定位',plate.dataset.show==='true'&&plate.dataset.jump==='true');
   cells[1].dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
   test('不可用项不保留滑动高亮',plate.dataset.show==='false');
  }
  if(!part||part==='dialog'){
   const {confirmDialog}=await import('./contacts.mjs');
   document.body.classList.add('reduce-motion');
   const receipt=confirmDialog({doc:document,title:'检查',body:'取消此项'});
   const dialog=document.querySelector('dialog.contact-confirm[open]');
   test('先聚焦取消',dialog?.querySelector('.ce-secondary')===document.activeElement);
   dialog?.querySelector('.ce-secondary').click();const answer=await receipt;await dt();
   test('取消无操作且减弱动效即时移除',answer===false&&!dialog?.isConnected);
   const input=box.querySelector('.ui-dialog-input'),outline=()=>getComputedStyle(input).boxShadow;
   const normal=outline();input.setAttribute('aria-invalid','true');test('输入错误有持续反馈',outline()!==normal);
  }
  if(!part||part==='save'){
   const {saveWithFeedback}=await import('./connection.mjs');
   document.body.classList.add('reduce-motion');
   const btn=box.querySelector('.settings-save');
   if(saveWithFeedback){
    let calls=0;
    const slow=Promise.withResolvers();
    const first=saveWithFeedback(btn,()=>{calls++;return slow.promise});
    void saveWithFeedback(btn,()=>{calls++;return true;});
    test('保存忙态可见禁止重入',btn.disabled&&btn.getAttribute('aria-busy')==='true'&&calls===1);
    slow.resolve(false);await first;
    const failed=getComputedStyle(btn).color;
    test('静态失败有文字',btn.textContent==='未保存'&&!btn.disabled&&btn.getAttribute('aria-busy')!=='true'&&btn.dataset.saved==='false');
    await saveWithFeedback(btn,async()=>true);
    test('重试成功可区分',getComputedStyle(btn).color!==failed&&btn.dataset.saved==='true'&&btn.textContent==='已保存');
    let rejected=false;try{await saveWithFeedback(btn,async()=>{throw Error('offline')})}catch{rejected=true;}
    test('异常也恢复可重试状态',rejected&&!btn.disabled&&!btn.hasAttribute('aria-busy')&&btn.textContent==='未保存');
    clearTimeout(btn._flash);
   }else test('保存忙态与失败提示',false);
  }
  return checks;
 }finally{
  slider?.close();glide?.close();box.remove();document.body.classList.toggle('reduce-motion',prevMotion);
 }
}
