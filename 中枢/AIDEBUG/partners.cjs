'use strict';
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
async function inspectCodingMap({home,picture,size,phase}){
 const read=(fn,arg)=>wire.evaluate(home,fn,arg);
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const point=async sel=>read(s=>{
  const el=document.querySelector(s),r=el.getBoundingClientRect();
  const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
  if(!el.contains(document.elementFromPoint(x,y)))throw Error('未命中 '+s+' '+document.elementFromPoint(x,y)?.className);
  return {x,y};
 },sel);
 const mouse=(type,pos)=>home.sendInputEvent({type,button:'left',clickCount:1,...pos});
 const tap=async pos=>{mouse('mouseDown',pos);mouse('mouseUp',pos);await sleep(300);};
 const dragBy=async(start,x,y)=>{
  const dest={x:start.x+x,y:start.y+y};
  mouse('mouseDown',start);await sleep(55);
  mouse('mouseMove',{...dest,modifiers:['leftButtonDown']});await sleep(65);
  mouse('mouseUp',dest);await sleep(260);
 };
 const key=keyCode=>{for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode});};
 const inside=async selector=>read(s=>{
  const root=document.querySelector('.code-viewport').getBoundingClientRect();
  const el=document.querySelector(s);if(!el||el.hidden)return false;
  const r=el.getBoundingClientRect();
  if(el.matches('.code-detail')&&!(el.querySelector('.hub-doc-view').clientHeight>=80))return false;
  return r.width>0&&r.left>=root.left-1&&r.right<=root.right+1&&r.top>=root.top-1&&r.bottom<=root.bottom+1;
 },selector);
 const file='.map-file[data-file="address.mjs"] .map-kind',tip='.code-viewport .hub-readout',detail='.code-detail';
 const view=await point(file);
 home.sendInputEvent({type:'mouseMove',...view});
 await wire.waitFor('精简悬停卡',()=>read(s=>{
  const node=document.querySelector(s);
  return !node.hidden&&node.innerText.includes('address.mjs')&&node.querySelectorAll('.hub-moment').length===2&&!node.innerText.includes('672');
 },tip),5000);
 await sleep(300);assert(await inside(tip));const hover=await picture();
 await tap(view);
 assert(!await inside(tip)&&await inside(detail));
 const body=await read(s=>document.querySelector(s).innerText,detail);
 assert(body.includes('672')&&body.includes('Mira')&&body.includes('Aria')&&body.includes('+1'),body);
 const opened=await picture();
 await tap(view);assert(!await inside(detail));
 const start=await point('.map-project');
 await tap(start);assert(await inside(detail));
 assert(await read(s=>document.querySelector(s).innerText.includes('AGENTS.md'),detail));
 const agreement=await picture();
 key('Escape');await sleep(200);assert(!await inside(detail));
 const camera=()=>read(()=>document.querySelector('.map-network').style.transform);
 const before=await camera();
 for(const [which,expect] of [['.map-step[data-author=executor]','编辑文件'],['.map-step[data-author=workspace]','记录依据'],['.map-folder','目录成员']]){
  const p=await point(which);await tap(p);
  assert(await inside(detail),which);
  assert(await read(s=>document.querySelector(s).innerText,detail).then(t=>t.includes(expect)),expect);
  key('Escape');await sleep(120);
 }
 await tap(await point('.map-project'));
 const rect=()=>read(s=>{
  const {left,top,width,height}=document.querySelector(s).getBoundingClientRect();
  return {left,top,width,height};
 },detail);
 const initial=await rect();
 await dragBy(await point('.code-detail .hub-card-name'),initial.left>250?-38:38,22);
 const moved=await rect();
 assert(Math.abs(initial.left-moved.left)>12&&await inside(detail));
 await dragBy(await point('.code-detail .canvas-resize'),-48,0);
 const resized=await rect();
 assert(moved.width-resized.width>20&&Math.abs(moved.height-resized.height)<3&&await inside(detail),JSON.stringify({moved,resized}));
 assert.equal(before,await camera());
 await read(()=>document.querySelector('.code-detail .canvas-resize').focus({preventScroll:true}));key('Home');await sleep(150);
 await tap(await point('.code-dismiss'));
 assert(!await inside(detail));
 await dragBy(view,36,20);
 assert.notEqual(before,await camera());assert(!await inside(detail));
 phase('窄窗下键盘打开和收起，不改变镜头');
 await size.set(650);await sleep(550);
 await read(()=>document.querySelector('.canvas-fit').click());await sleep(570);
 const fit=await camera();
 await read(s=>document.querySelector(s).closest('.map-file').focus({preventScroll:true}),file);key('Enter');await sleep(300);
 assert(await inside(detail));const narrow=await picture();
 key('Escape');await sleep(250);assert(!await inside(detail));assert.equal(fit,await camera());
 await size.set(1180);await sleep(400);
 await read(()=>document.querySelector('.canvas-fit').click());await sleep(550);
 phase('从角落新建隔离项目再切回，检查旧图和焦点');
 const openProjects=async()=>{
  home.sendInputEvent({type:'mouseMove',...await read(()=>({x:innerWidth-26,y:innerHeight-30}))});
  await sleep(330);
  assert(await read(()=>!!document.querySelector('.code-projects path')?.getTotalLength()),'项目图标必须有有效轮廓');
  await tap(await point('.code-projects'));
  await wire.waitFor('项目面板',()=>read(()=>!!document.querySelector('.code-chooser:not([hidden]) .code-new')),5000);
 };
 const current=()=>read(()=>document.querySelector('#code-module-view').dataset.projectId);
 const original=await current();
 await openProjects();
 const chooser=await picture();
 await tap(await point('.code-new'));home.insertText('第二项目');
 await sleep(180);await tap(await point('.code-chooser form button'));
 await wire.waitFor('独立项目画布',()=>read(id=>{
  const root=document.querySelector('#code-module-view');
  return root.dataset.projectId&&root.dataset.projectId!==id&&!root.querySelector('.map-file')&&root.querySelector('.code-detail').hidden;
 },original),5500);
 await openProjects();
 await tap(await point('.code-chooser button:not([aria-current])'));
 await wire.waitFor('切回原项目回执',()=>read(id=>{
  const root=document.querySelector('#code-module-view');
  return root.dataset.projectId===id&&root.querySelectorAll('.map-step[data-file="address.mjs"]').length===2&&root.querySelector('.map-network').style.transform;
 },original),8500);
 return {hover,opened,agreement,narrow,chooser};
}
module.exports=async({home,config,probe,check,picture,rpc,size,loopback,core})=>{
 const {webContents}=require('electron'),cmd=p=>probe.command(p);
 const click=(selector,surface)=>cmd({op:'click',selector,ms:210,surface});
 const model='paired-wire',received=[],directory=require('node:path'),fs=require('node:fs');
 const evidence=[],issued=[],references=[];
 const answerTool=(id,name,args)=>({id,model,choices:[{index:0,message:{role:'assistant',content:null,
    tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]},finish_reason:'tool_calls'}],usage:{prompt_tokens:19,completion_tokens:8,total_tokens:27}});
 const artist=require('./partners-artist.cjs')(answerTool,model);
 const brief=require('./partners-brief.cjs')(answerTool,model);
 let resume,navigation;
 const hold=new Promise(r=>{resume=r;});
 const registry=require('./partners-members.cjs')({config,model,answerTool});
 const response=async({messages,tools,model:sender})=>{
  // A synthetic user-side context block may follow the actual prompt.
  const sample=[...JSON.stringify(messages).matchAll(/窗口轮次(\d+)/g)].at(-1);
  if(sample)return {id:'recent-'+sample[1],model,choices:[{index:0,message:{role:'assistant',content:'完成窗口'+sample[1]+'。'},finish_reason:'stop'}],usage:{prompt_tokens:16,completion_tokens:6,total_tokens:22}};
  const contact=registry.respond({messages,tools,model:sender});
  if(contact)return contact;
  const data=JSON.stringify(messages);
  let content='就绪';
  const delivery=brief.answer(messages,tools||[]);
  if(delivery)return delivery;
  if(data.includes('P17绘图专家'))return artist.answer(messages,tools);
  const isWorker=tools.some(t=>(t.function?.name||t.name)==='edit_file');
  const receipt=id=>messages.find(m=>m.role==='tool'&&m.tool_call_id===id)?.content;
  const assign=(key,task,wait)=>{
   const call=(id,arguments_)=>answerTool(key+id,'toolbox',{action:'call',name:'link',arguments:arguments_});
   if(!receipt(key+'open'))return answerTool(key+'open','toolbox',{action:'open',name:'link'});
   const start=receipt(key+'send');
   if(!start)return call('send',{action:'dispatch',request_id:key,brief:task});
   const generation=JSON.parse(start).data?.generation;
   if(!generation)throw Error('Mira 未能派给 Aria '+start.slice(0,340));
   if(!wait)return null;
   const result=receipt(key+'read');
   if(!result)return call('read',{action:'task_result',request_id:key,generation,timeout_ms:20000});
   if(!result.includes(wait))throw Error('执行回执不符 '+result.slice(0,330));
  };
  if(navigation?.demo&&data.includes('项目地图联调')){
   if(!isWorker){
    const next=assign('demo','项目地图联调 · 仅在隔离副本把每格宽度从 640 改为 672，读回地图。','Aria 联调结束');
    if(next)return next;
   }
   const edit=tools.some(t=>(t.function?.name||t.name)==='edit_file');
   const prefix=edit?'aria-demo':'mira-demo';
   const result=i=>messages.find(m=>m.tool_call_id===prefix+i&&m.role==='tool')?.content;
   if(!result(1))return edit?
    answerTool(prefix+1,'edit_file',{path:navigation.demo,old_string:'width:640,height:480',new_string:'width:672,height:480'}):
    answerTool(prefix+1,'project_map',{action:'board',operation:'focus',path:'address.mjs'});
   if(edit&&!result(2))await navigation?.foldCheck;
   if(!result(2))return edit?answerTool(prefix+2,'project_map',{action:'board',operation:'read'}):
    answerTool(prefix+2,'project_map',{action:'note',path:'address.mjs',sha256:navigation.updated,conclusion:'画布坐标以 672 × 480 为一格，调整后需一并核对地址换算和图片定位。'});
   navigation.calls[prefix]=[result(1),result(2)];
   content=edit?'Aria 联调结束':'Mira 联调结束';
  }else if(data.includes('P15领航')){
   const schemes=(tools||[]).map(t=>t.function?.name||t.name);
   if(!issued.length){
    issued.push(schemes);
    if(!schemes.includes('project_map'))return {id:'nofunc',model,choices:[{index:0,message:{role:'assistant',content:'未声明项目地图'},finish_reason:'stop'}]};
    return answerTool('map-1','project_map',{action:'find',query:'run.mjs'});
   }
   const reply=messages.find(m=>m.tool_call_id==='map-'+(evidence.length+1)&&m.role==='tool');
   evidence.push(reply?.content);
   const file={path:'src/run.mjs',sha256:navigation.sha};
   if(evidence.length===1)return answerTool('map-2','project_map',{action:'impact',...file});
   if(evidence.length===2)return answerTool('map-3','project_map',{action:'note',...file,conclusion:'P15 入口依赖旧的呈现层'});
   if(evidence.length===3){
    // Only the AIDEBUG fixture changes. The model sees neither a host path
    // from a prompt nor a file writer in its tool declaration.
    navigation.advance();
    return answerTool('map-4','project_map',{action:'verify',path:'src/panel.ts',sha256:navigation.panel});
   }
   if(evidence.length===4)return answerTool('map-5','project_map',{action:'find',query:'panel'});
   content=reply?.content?.includes('stale_evidence')?'Mira 核对了静态入口':'Mira 待核实';
  }else if(data.includes('H14工作')){
   if(tools.some(t=>(t.function?.name||t.name)==='delegate_task')){
    const sent=receipt('h14-give');
    if(!sent)return answerTool('h14-give','delegate_task',{action:'program_send',program:'workstation',request_id:'h14-give',reason:'核对权限',message:'H14工作'});
    const generation=JSON.parse(sent).data?.generation;
    if(!generation)throw Error('Vera 派工失败 '+sent.slice(0,250));
    const result=receipt('h14-result');
    if(!result)return answerTool('h14-result','delegate_task',{action:'program_result',program:'workstation',generation,timeout_ms:22000});
    if(!result.includes('Vera 的工作已完成'))throw Error('未收到 Vera 回执 '+result.slice(0,300));
    content='已核对两位成员的权限';
   }else{
   const created=registry.create(messages,tools);
   if(!created)content='未注入工具箱';
   else if(created===true){received.push('Vera');content='Vera 的工作已完成';}
   else return created;
   }
  }else if(data.includes('P13后续')){
   if(isWorker){received.push('Aria-next');content='Aria 的下一轮回执';}
   else{
    const next=assign('follow','P13后续','Aria 的下一轮回执');
    if(next)return next;
    content='Mira 已核对后续执行结果';
   }
  }else if(data.includes('P11联测')&&!data.includes('P12专送')){
   if(!isWorker){const next=assign('first','P11联测');if(next)return next;}
   const name=tools?.some(t=>(t.function?.name||t.name)==='apply_patch')?'Aria':'Mira';
   received.push(name);
   const turn=messages.find(m=>m.role==='user'&&JSON.stringify(m).includes('P11联测'));
   const parts=['readFromCoord','artist-default',project_id].map(key=>JSON.stringify(turn||{}).includes(key));
   references.push({name,pinned:parts.every(Boolean),parts,found:!!turn,roles:messages.map(m=>m.role).slice(-6),
    tools:(tools||[]).map(t=>t.function?.name||t.name)});
   await hold;
   content=name+' 的独立回执';
  }else if(data.includes('P12专送')){
   received.push('only');content='Mira 单独收到';
  }
  return {id:'test-'+received.length,model,choices:[{index:0,message:{role:'assistant',content},finish_reason:'stop'}],usage:{prompt_tokens:17,completion_tokens:4,total_tokens:21}};
 };
 let overlay,ui,project_id,binding;
 try{
  await loopback({'POST /v1/chat/completions':response},async port=>{
   wire.configureModel(config,port,{models:[model,registry.target]});
   await size.set(1180);
   // AI-CHECK: partners.scope | function | high
   await check('partners.scope',async phase=>{
    await click('#dock-code');
    project_id=await wire.waitFor('当前项目',()=>wire.evaluate(home,()=>document.querySelector('#code-module-view')?.dataset.projectId),7000);
    phase('在同一项目绑定独立搭档');
    const rows=await wire.waitFor('会话绑定',async()=>{
     const both=await Promise.all(['executor','workspace'].map(program=>rpc({action:program==='executor'?'program_open':'program',program,project_id})));
     return both.every(b=>b.session?.id)&&both;
    },10000);
    binding=rows.map(r=>r.session.id);
    assert.notEqual(...binding);assert.deepEqual(received,[]);
    assert.deepEqual(rows.map(b=>b.contact.name),['Aria','Mira']);
    phase('核对新资料默认头像，原图只在隔离宿主内比较');
    assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO);
    const profile=JSON.parse(fs.readFileSync(directory.join(directory.dirname(config),'companion-profile.json'),'utf8'));
    const people=await rpc({action:'contacts'});
    const roster=['executor','workstation','workspace','browser','center','settings','link'];
    const used=[profile.mediaRotation?.avatar,profile.mediaRotation?.eyraAvatar,...roster.map(program=>people.find(row=>row.program===program)?.avatar_rotation)];
    assert.equal(used.filter(r=>r?.mode==='random'&&r.id&&r.digest).length,9);
    const portraits=new Set(used.map(r=>r.digest)).size;
    assert.equal(portraits,9,'随机分配应优先避免双方出现同一张脸');
    return {project_id,binding,portraits};
   });
   // AI-CHECK: partners.controls | function | high
   await check('partners.controls',async phase=>{
    overlay=await wire.waitFor('共用会话',async()=>{
     const s=(await cmd({op:'surfaces'})).find(r=>r.page==='folded-overlay'&&r.visible&&r.opacity>0);
     return s&&await wire.evaluate(webContents.fromId(s.id),()=>document.body.dataset.programPage==='workspace'&&document.body.dataset.chatTransition==='idle')&&s;
    },8000);
    const id=overlay.id;ui=webContents.fromId(id);
    const read=(fn,...args)=>wire.evaluate(ui,fn,...args);
    await click('.chat-layer-avatar',id);
    await cmd({op:'wait',surface:id,selector:'#add-attachment',ms:6500});
    const send=async text=>{
     assert(await read(()=>!document.querySelector('.partner-route')));
     const input={surface:id,selector:'#message:not(:disabled)'};
     await cmd({op:'click',...input});await cmd({op:'type',...input,text});await click('#send',id);
    };
    phase('Code 不自动接入绘图素材和专家');
    const mention=await picture(id);
    assert(await read(()=>!document.querySelector('.program-reference-chips button,#canvas-mention-list button')));
    phase('用户只发给 Mira，Mira 调度 Aria，核对两人分别工作');
    await send('P11联测');
    await wire.waitFor('两次实际请求',()=>received.length>=2,11000);
    assert.deepEqual([...received].sort(),['Aria','Mira'],JSON.stringify(references));
    const writer=references.find(r=>r.name==='Aria'),reviewer=references.find(r=>r.name==='Mira');
    assert(writer.tools.includes('edit_file')&&writer.tools.includes('terminal'),JSON.stringify(writer));
    assert(!reviewer.tools.some(n=>['edit_file','apply_patch','terminal','exec_command'].includes(n)),JSON.stringify(reviewer));
    for(const role of references){
     assert(role.found&&!role.parts[0]&&!role.parts[1],JSON.stringify(role));
     assert(!role.tools.some(t=>['members','image_gen','video_gen','agent_create'].includes(t)));
    }
    await click('.chat-layer-fold',id);
    await wire.waitFor('收起并保持运行',()=>read(()=>document.body.dataset.chatExpanded==='false'&&document.body.dataset.chatTransition==='idle'&&document.querySelector('.chat-layer-avatar')?.checkVisibility({checkOpacity:true})),4200);
    phase('两位仍在工作时断开会话页面，再从宿主恢复');
    await wire.bounded('重新载入同聊页面',()=>new Promise(resolve=>{ui.once('did-finish-load',resolve);ui.reload();}),10000);
    await wire.waitFor('同一项目的折叠入口恢复',()=>read(()=>document.body.dataset.programPage==='workspace'&&
      document.body.dataset.chatExpanded==='false'&&document.body.dataset.chatTransition==='idle'&&
      document.querySelector('.chat-layer-avatar')?.checkVisibility({checkOpacity:true})),9000);
    const restored=await Promise.all(['executor','workspace'].map(program=>rpc({action:'program',program,project_id})));
    assert.deepEqual(restored.map(r=>r.session?.id),binding);
    assert.equal(received.length,2,'重连不得重新投递原任务');
    phase('重连后从顶栏到同一个 Link 工位，核对两人并行与私聊隔离');
    assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO);
    const office=directory.join(require('../../核心/OS/Client/Desktop/src/paths.cjs').dataDir(config),'Programs','Link Office','config');
    const scratch=directory.relative(require('node:os').tmpdir(),office);
    assert(scratch&&!scratch.startsWith('..')&&!directory.isAbsolute(scratch));
    fs.mkdirSync(office,{recursive:true});
    fs.writeFileSync(directory.join(office,'control.json'),JSON.stringify({coordination_mode:'local',foreground_only:true,local_projects:[]}),{flag:'wx'});
    const observe=async(expected,expanded)=>{
     await click('#dock-link');
     const surface=await cmd({op:'wait-surface',surface:'link',ms:38000});
     const wc=webContents.fromId(surface.id);
     await cmd({op:'wait',surface:'link',selector:'#fit',ms:10000});
     assert.match(new URL(wc.getURL()).origin,/^http:\/\/127\.0\.0\.1:\d+$/);
     assert(!/:(17932|17935|17936)$/.test(new URL(wc.getURL()).origin));
     const sample=await wire.waitFor('Link 同一工位的 '+expected.join('、'),()=>wire.evaluate(wc,(expected)=>{
      const seats=[...document.querySelectorAll('.seat[data-program=executor]')];
      const rows=[...seats[0]?.querySelectorAll('.member-state')||[]].map(n=>[n.dataset.member,n.dataset.state]);
      if(seats.length!==1||rows.map(r=>r[1]).join()!==expected.join())return false;
      const members=seats[0].__data__.osSeat.members;
      return {rows,counts:members.map(m=>m.running||0),guestClones:document.querySelectorAll('.seat[data-program=workspace]').length,
       artists:document.querySelectorAll('.seat[data-program=iris]').length,
       brush:!!document.querySelector('.seat[data-program=iris] svg[data-mark=iris]'),
       privateData:/P11联测|P12专送|readFromCoord|artist-default|paired-wire/.test(JSON.stringify(members))};
     },expected),14000);
     assert.equal(sample.privateData,false);assert.equal(sample.guestClones,0);assert.equal(sample.artists,1);assert(sample.brush);
     assert.deepEqual(sample.rows.map(r=>r[0]),['executor','workspace']);
     assert.deepEqual(sample.counts,expected.map(s=>s==='working'?1:0));
     await click('.seat[data-program=executor]','link');
     await wire.waitFor('合并席详情实际展开',()=>wire.evaluate(wc,()=>document.querySelector('[data-pair-phase=expanded] .pair-detail')?.innerText.includes('Mira')),4000);
     if(expected.every(x=>x==='working'))assert(await wire.evaluate(wc,()=>{
      const panel=document.querySelector('.pair-detail');
      return panel.querySelectorAll('.pair-person').length===2&&panel.querySelectorAll('.pair-overview').length===1&&
        [...panel.querySelectorAll('.pair-person-title')].every(el=>!el.innerText.includes('工作中'));
     }));
     sample.shot=await picture('link');
     await click('#dock-code');
     // On a program switch the old overlay keeps its page and idle flag
     // until the native surface and its input area are attached again.
     const {active}=await wire.waitFor('回到原来的 Code 会话并恢复操作',async()=>{
      if(!(await cmd({op:'surfaces'})).some(s=>s.id===id&&s.visible&&s.opacity>0))return false;
      return read(()=>{
       const page=document.body.dataset,active=page.chatExpanded==='true';
       const control=document.querySelector(active?'.chat-layer-fold':'.chat-layer-avatar');
       const box=control?.getBoundingClientRect();
       return page.programPage==='workspace'&&page.chatTransition==='idle'&&control&&!control.disabled&&
        control.checkVisibility({checkOpacity:true})&&control.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2))&&{active};
      });
     },9500);
     if(active!==expanded)await click(expanded?'.chat-layer-avatar':'.chat-layer-fold',id);
     await wire.waitFor('原会话留在原展开状态',()=>read(exp=>{
      const control=document.querySelector(exp?'.chat-layer-fold':'.chat-layer-avatar');
      const box=control?.getBoundingClientRect();
      return document.body.dataset.chatExpanded===String(exp)&&document.body.dataset.chatTransition==='idle'&&
       control&&!control.disabled&&control.checkVisibility({checkOpacity:true})&&
       control.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
     },expanded),6000);
     return sample;
    };
    const coupled=await observe(['working','working'],false);
    await click('.chat-layer-avatar',id);
    phase('还原原会话后两位成员仍各有停止入口');
    await wire.waitFor('Mira 对话可见且 Aria 不另占一条用户消息',()=>read(()=>document.body.dataset.chatExpanded==='true'&&document.body.dataset.chatTransition==='idle'&&document.querySelectorAll('.program-messages .chat-entry.user').length===1&&!document.querySelector('.partner-route')),7500);
    await click('#stop',id);
    const menu=await read(()=>[...document.querySelectorAll('.pair-menu button')].map(n=>n.textContent));
    assert.deepEqual(menu,['停止 Mira','停止 Aria','停止本轮']);
    assert(await read(()=>document.querySelector('.program-messages .chat-entry')?.classList.contains('user')),'用户请求被搭档回复抢到前方');
    phase('停止菜单保持展开时刷新联系人并逐帧核对会话署名');
    const watch=read(()=>new Promise(resolve=>{
     const start=performance.now(),seen=new Set(),buttons=[...document.querySelectorAll('.pair-menu button')];
     let frames=0,replaced=false;
     const sample=()=>{
      frames++;
      const rows=[...document.querySelectorAll('[data-stop-run]')].map(n=>[n.dataset.stopRun,n.textContent]);
      seen.add(JSON.stringify(rows));
      replaced||=!document.querySelector('.pair-menu:popover-open')||buttons.some(n=>!n.isConnected);
      if(performance.now()-start>=1050)return resolve({frames,replaced,states:[...seen].map(v=>JSON.parse(v))});
      requestAnimationFrame(sample);
     };
     sample();
    }));
    await wire.evaluate(home,()=>{document.dispatchEvent(new Event('aieyra:model-changed'));});
    const identities=await wire.bounded('联系人恢复后两个目标始终稳定',()=>watch,4600);
    assert(identities.frames>1&&!identities.replaced,'刷新联系人不能收起或替换停止菜单');
    assert(identities.states.every(state=>state.every(([key])=>key===binding[1])));
    const working=await picture(id);await click('.pair-menu button:nth-child(2)',id);
    phase('停止 Aria 后等待 Mira 回执');
    await wire.waitFor('只保留 Mira',async()=>!['queued','running','cancelling'].includes((await rpc({action:'snapshot',id:binding[0]})).agent.state),8500);
    phase('仅停止 Aria，同席 Mira 与原代次继续工作');
    const remaining=await observe(['idle','working'],true);
    assert.equal(received.length,2);
    resume();
    await wire.waitFor('保留 Mira 回执',()=>read(()=>document.querySelector('.program-messages').innerText.includes('Mira 的独立回执')),12000);
    assert.equal((await rpc({action:'snapshot',id:binding[0]})).agent.state,'cancelled');
    const done=await picture(id);
    phase('简单消息由 Mira 直接处理，不重复启动 Aria');
    await send('P12专送');
    await wire.waitFor('专送回复',()=>read(()=>document.querySelector('.program-messages').innerText.includes('Mira 单独收到')),10000);
    assert(await read(()=>!document.querySelector('.partner-route')));
    assert.equal(received.length,3);
    const final=await Promise.all(binding.map(id=>rpc({action:'snapshot',id})));
    assert.equal(final[1].messages.filter(m=>m.from==='user').length,2);
    assert(!final[0].messages.some(m=>m.text?.includes('P12专送')));
    assert.equal(references.length,2);
    phase('两人各发起下一轮，上一轮停止记录仍只对应 Aria');
    const follow={surface:id,selector:'#message:not(:disabled)'};
    await cmd({op:'click',...follow});await cmd({op:'type',...follow,text:'P13后续'});await click('#send',id);
    await wire.waitFor('Mira 读回新一轮执行结果',()=>read(()=>document.querySelector('.program-messages').innerText.includes('Mira 已核对后续执行结果')),18000);
    const outcome=await Promise.all(binding.map(id=>rpc({action:'snapshot',id})));
    assert.equal(outcome[1].messages.filter(m=>m.from==='user').length,3);
    const status=outcome.map(s=>[s.agent.generation,s.agent.state]);
    assert(outcome[0].agent.generation>final[0].agent.generation);
    assert.equal(received.length,4);
    const history=await picture(id);
    return {mention,references,working,done,menu,identities,coupled,remaining,history,status,reconnect:restored.map(r=>r.session.id),states:final.map(s=>s.agent.state),received};
   });
   // AI-CHECK: partners.navigation | function | high
   await check('partners.navigation',async phase=>{
    phase('只读关联隔离目录，Mira 调用项目地图');
    assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO);
    const dir=fs.mkdtempSync(directory.join(require('node:os').tmpdir(),'aieyra-survey-'));
    const map=(action,root)=>core('workspace.project_navigation',{action,project_id,root});
    try{
     fs.mkdirSync(directory.join(dir,'src'));
     fs.writeFileSync(directory.join(dir,'package.json'),'{"main":"src/run.mjs"}');
     const source='import "./panel"; export const navigate=1',panel='export const scene=1';
     const digest=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
     fs.writeFileSync(directory.join(dir,'src','run.mjs'),source);
     fs.writeFileSync(directory.join(dir,'src','panel.ts'),panel);
     fs.writeFileSync(directory.join(dir,'src','run.test.mjs'),'import "./run.mjs"');
     navigation={sha:digest(source),panel:digest(panel),advance(){
      assert.equal(fs.readFileSync(directory.join(dir,'src','panel.ts'),'utf8'),panel);
      fs.writeFileSync(directory.join(dir,'src','panel.ts'),'export const scene=2');
     }};
     fs.writeFileSync(directory.join(dir,'obsolete.mjs'),'export const legacy=0');
     const response=await map('attach',dir);
     assert.equal(response.files,5,JSON.stringify(response));
     const id=overlay.id;
     assert(await wire.evaluate(ui,()=>!document.querySelector('.partner-route')));
     const input={surface:id,selector:'#message:not(:disabled)'};
     await cmd({op:'click',...input});await cmd({op:'type',...input,text:'P15领航'});await click('#send',id);
     await wire.waitFor('读取版本化入口',()=>wire.evaluate(ui,()=>document.querySelector('.program-messages').innerText.includes('Mira 核对了静态入口')),12500).catch(async err=>{
      await picture(id);
      throw Error(JSON.stringify({issued,replies:evidence.map(v=>JSON.stringify(v||'').slice(0,330)),text:await wire.evaluate(ui,()=>document.querySelector('.program-messages').innerText.slice(-290))}));
     });
     assert.equal(issued.length,1);
     assert(!issued[0].includes('apply_patch'));
     assert(evidence[0].includes('manifest_entries')&&evidence[0].includes('sha256'));
     assert.equal(evidence.length,5);
     assert(evidence[1].includes('entry_paths')&&evidence[1].includes('package.json')&&evidence[1].includes('src/run.test.mjs'),evidence[1]);
     assert(evidence[2].includes('P15 入口依赖旧的呈现层'));
     assert(evidence[3].includes('旧结论已停用'));
     assert(evidence[4].includes('来源已变化')&&!evidence[4].includes('P15 入口依赖旧的呈现层'));
     const before=await map('status');
     assert.equal(before.stale,1);assert.equal(before.files,4);
     const after=await map('scan');
     assert.equal(after.stale,0);assert.equal(after.files,5);
     const result=await picture(id);
     phase('隔离复制真实 Workspace 源码，通过 Code 对话驱动 Aria 编辑并由 Mira 留下依据');
     const demo=directory.join(dir,'Workspace');
     fs.mkdirSync(demo);
     const program=directory.resolve(__dirname,'../../核心/OS/Program');
     for(const name of fs.readdirSync(directory.join(program,'workspace')).filter(p=>/\.(mjs|css)$/.test(p))){
      fs.copyFileSync(directory.join(program,'workspace',name),directory.join(demo,name));
     }
     fs.copyFileSync(directory.join(program,'AGENTS.md'),directory.join(demo,'AGENTS.md'));
     const file=directory.join(demo,'address.mjs'),original=fs.readFileSync(file,'utf8');
     assert(original.includes('width:640,height:480'));
     const expected=original.replace('width:640,height:480','width:672,height:480');
     const demoStart=await map('attach',demo);
     assert(demoStart.files>10);
     let releaseFold,foldProof;
     const foldCheck=new Promise(resolve=>{releaseFold=resolve;});
     navigation={demo:file,updated:digest(expected),calls:{},foldCheck};
     const sendDemo=async(text)=>{
      await wire.waitFor('Mira 输入可用',()=>wire.evaluate(ui,()=>!!document.querySelector('#message:not(:disabled)')&&!document.querySelector('[data-stop-run]')),6500);
      await cmd({op:'click',...input});await cmd({op:'type',...input,text:'项目地图联调 · '+text});await click('#send',id);
      {
       try{
        await click('.chat-layer-fold',id);
        foldProof=await wire.waitFor('折叠工具摘要与头像横向分列',()=>wire.evaluate(ui,()=>{
         const b=document.querySelector('.chat-layer-avatar'),t=document.querySelector('.chat-layer-tool-ticker:not([hidden])');
         if(!t?.checkVisibility({checkOpacity:true})||!b||document.body.dataset.chatTransition!=='idle')return false;
         const box=n=>{const {left,right,top,bottom}=n.getBoundingClientRect();return {left,right,top,bottom};};
         const a=box(b),tool=box(t),name=box(document.querySelector('.chat-layer-summary'));
         const body=document.querySelector('.chat-layer-live:not([hidden])');
         return tool.left>=a.right-1&&tool.top>=(body?box(body):name).bottom-1&&tool.bottom<=innerHeight+1&&t.innerText.trim()&&{a,tool,name};
        }),7800);
        foldProof.picture=await picture(id);
       }finally{releaseFold();}
       await click('.chat-layer-avatar',id);
       await wire.waitFor('重新展开完成并实际命中附件按钮',()=>wire.evaluate(ui,()=>{
        const button=document.querySelector('#add-attachment');
        if(!button||document.body.dataset.chatTransition!=='idle'||document.body.dataset.chatExpanded!=='true')return false;
        const r=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
       }),6500);
      }
      await wire.waitFor('Mira 复核 Aria 回执并标注',()=>wire.evaluate(ui,()=>document.querySelector('.program-messages')?.innerText.includes('Mira 联调结束')),30000);
     };
     await sendDemo('把隔离副本每格宽度从 640 改为 672，检查换算和定位，记录依据。');
     assert.equal(fs.readFileSync(file,'utf8'),expected,JSON.stringify(navigation.calls['aria-demo']?.[0]).slice(0,180));
     await wire.waitFor('收尾只保留答复',()=>wire.evaluate(ui,()=>!document.querySelector('.program-tool-review,.aieyra-tool-stream:not([hidden]) .aieyra-t-row,.chat-layer-tool-ticker:not([hidden])')&&document.querySelector('.program-messages').innerText.includes('Mira 联调结束')),4000);
     const board=await map('board');
     assert(board.nodes.some(n=>n.path==='address.mjs')&&board.edges.length&&board.docs.includes('AGENTS.md')&&board.notes?.length&&
       board.steps?.some(s=>s.action==='edit_file'&&s.role==='executor'&&s.before!==s.after)&&board.steps.some(s=>s.action==='note'&&s.role==='workspace'),
       JSON.stringify({calls:Object.fromEntries(Object.entries(navigation.calls).map(([k,v])=>[k,v.map(s=>s.slice(0,128))])),steps:board.steps}).slice(0,990));
     assert.equal(board.focus,'address.mjs');
     await wire.waitFor('代码地图与执行回执同步',()=>wire.evaluate(home,()=>{
      const el=document.querySelector('.code-world');
      return el.querySelector('[data-file="address.mjs"]')&&el.querySelector('svg .map-edge')&&
       el.querySelectorAll('.map-step[data-file="address.mjs"]').length===2&&!el.querySelector('header,.map-heading,input,textarea,button,[contenteditable]')&&
       el.querySelector('.map-network .map-project')&&el.querySelectorAll('[data-inspect]').length>10;
     }),9800);
     const mapShot=await picture();
     phase('文件悬停、原位详情、项目共识、缩放和平移');
     const inspect=await inspectCodingMap({home,picture,size,phase});
     const camera=await wire.evaluate(home,async()=>{
      const get=s=>document.querySelector('#code-module-view '+s);
      const frame=()=>new Promise(resolve=>setTimeout(resolve,420));
      const world=get('.map-network'),target=get('.map-stage'),r=target.getBoundingClientRect();
      const previous=world.style.transform;
      target.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-185,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
      await frame();
      const zoomed=world.style.transform;
      get('.canvas-fit').click();await frame();
      return {previous,zoomed,reset:world.style.transform};
     });
     assert.notEqual(camera.previous,camera.zoomed);
     assert.equal(camera.previous,camera.reset);
     const demoProof={mapShot,inspect,camera,foldProof,files:board.files,links:board.links,reports:board.steps.map(({role,path,action,added,removed})=>({role,path,action,added,removed}))};
     const expert=await artist.replay({phase,id,ui,click,cmd,home,picture,project_id});
     return {files:response.files,tools:issued[0],impact:true,stale:before.stale,revision:[response.revision,before.revision,after.revision],result,expert,demoProof};
    }finally{
     navigation=null;
     await map('detach');
     fs.rmSync(dir,{recursive:true,force:true});
    }
   });
   // AI-CHECK: partners.home | function | high
   await check('partners.home',async phase=>{
    phase('首页各自的受理和接收者归属');
    await click('#dock-home');
    await cmd({op:'wait',selector:'body[data-view=home] #os-launcher'});
    if(await wire.evaluate(home,()=>document.body.dataset.chatExpanded!=='true'))await click('#screen .chat-layer-avatar');
    await cmd({op:'wait',selector:'#message',ms:6000});
    await cmd({op:'wait',selector:'#add-attachment',ms:8500});
    assert(await wire.evaluate(home,()=>!document.querySelector('.partner-route')));
    await click('#add-attachment');
    assert(await wire.evaluate(home,()=>!document.querySelector('#composer-menu [data-action="role"]')));
    await click('#add-attachment');
    await click('#message');await cmd({op:'type',selector:'#message',text:'H14工作'});await click('#send');
    await wire.waitFor('Eyra 转交 Vera 后读回结果',()=>wire.evaluate(home,()=>document.querySelector('#conversation')?.innerText.includes('已核对两位成员的权限')),35000);
    const rows=await wire.evaluate(home,()=>[...document.querySelectorAll('#conversation-content .chat-entry')].map(n=>n.querySelector('.chat-name')?.textContent));
    assert.equal(received.filter(n=>n==='Vera').length,1);
    assert(await wire.evaluate(home,()=>!document.querySelector('.partner-route')));
    const card='#conversation-content .chat-member-cards button';
    phase('新建成员卡片可直接查看纯聊天权限');
    await cmd({op:'wait',selector:card+':nth-child(2)'});
    const cards=await wire.evaluate(home,s=>[...document.querySelectorAll(s)].map(n=>[n.querySelector('b').textContent,n.querySelector('small').textContent]),card);
    assert.deepEqual(cards,[['构图顾问','纯聊天'],['资料校对','自定义工具']]);
    assert(await wire.evaluate(home,()=>{
     const root=document.getElementById('conversation-content');
     const note=root.querySelector('.member-receipt');
     return note?.querySelectorAll('.chat-member-cards button').length===2&&!note.querySelector('.role-ring,.chat-name')&&
       !root.innerText.includes('Vera 的工作已完成')&&!root.innerText.includes('Eyra 程序委派');
    }),'联系人回执不重复头像或显示内部交接');
    const screenshot=await picture('home');
    await click(card+':first-child');
    await cmd({op:'wait',selector:'dialog[open] #ce-tab-api'});
    await click('dialog[open] #ce-tab-api');
    await cmd({op:'wait',selector:'dialog[open] .ce-model:not([disabled])'});
    assert(await wire.evaluate(home,()=>!!document.querySelector('.ce-video')&&!document.querySelector('.ce-role-tools,.ce-grants')));
    const memberShot=await picture('home');
    await click('dialog[open] .ce-close');
    phase('首页只有 Eyra 接收人类消息，Vera 经委派处理后签收简报');
    const delivery=await brief.replay({phase,home,cmd,click,picture});
    phase('十二轮真实输入，主会话上滚后仍仅有最近十轮');
    const seen=()=>wire.evaluate(home,()=>{
     const box=document.querySelector('#conversation');
     return [...box.querySelectorAll('.chat-entry.user')].map(e=>e.textContent.match(/窗口轮次(\d+)/)?.[1]||'其他');
    });
    for(let i=1;i<=12;i++){
     await click('#message:not(:disabled)');
     await cmd({op:'type',selector:'#message',text:'窗口轮次'+i+'。'});
     await click('#send');
     await wire.waitFor('第 '+i+' 轮完成',()=>wire.evaluate(home,n=>document.getElementById('conversation').innerText.includes('完成窗口'+n),i),11500);
    }
    const expected=Array.from({length:10},(_,i)=>String(i+3));
    assert.deepEqual(await seen(),expected);
    const at=await wire.evaluate(home,()=>{
     const r=document.getElementById('conversation').getBoundingClientRect();
     return {x:Math.round(r.x+r.width*.57),y:Math.round(r.y+r.height*.41)};
    });
    await cmd({op:'scroll',selector:'#conversation',...at,dy:-2500,ms:510});
    const arrow=await wire.waitFor('快速置底就在加号上方',()=>wire.evaluate(home,()=>{
     const b=document.getElementById('home-return-bottom'),p=document.getElementById('add-attachment');
     if(!b?.checkVisibility({checkOpacity:true})||b.hidden)return;
     const a=b.getBoundingClientRect(),r=p.getBoundingClientRect();
     return {delta:Math.abs(a.x+a.width/2-r.x-r.width/2),above:r.top-a.bottom,
       hit:b.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)),paging:!!document.getElementById('context-load-more')};
    }),5000);
    assert(arrow.delta<2&&arrow.above>=0&&arrow.above<36&&arrow.hit&&!arrow.paging,JSON.stringify(arrow));
    const scrolled=await seen();assert.deepEqual(scrolled,expected);
    const screen=await picture('home');
    await click('#home-return-bottom');
    await wire.waitFor('回到最新回复',()=>wire.evaluate(home,()=>{
     const root=document.getElementById('conversation');
     return root.scrollHeight-root.scrollTop-root.clientHeight<12;
    }),4000);
    phase('头像单击折叠并恢复，聊天、草稿和选中角色不丢失');
    await click('#message');await cmd({op:'type',selector:'#message',text:'保留这份草稿'});
    const avatar=await wire.evaluate(home,()=>{
     const r=document.getElementById('conversation').getBoundingClientRect();
     for(const el of [...document.querySelectorAll('#conversation-content .chat-entry.eyra .role-ring')].reverse()){
      const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
      if(y>r.top&&y<r.bottom&&el.contains(document.elementFromPoint(x,y))){
       el.dataset.foldTest='yes';return '[data-fold-test=yes]';
      }
     }
     return '#eyra-trigger';
    });
    await click(avatar);
    await cmd({op:'wait',selector:'body[data-chat-expanded=false] #screen .chat-layer-avatar',ms:5200});
    await click('#screen .chat-layer-avatar');
    await cmd({op:'wait',selector:'body[data-chat-expanded=true] #message',ms:5200});
    await wire.waitFor('草稿随展开恢复',()=>wire.evaluate(home,()=>document.getElementById('message').value==='保留这份草稿'),4200);
    assert.deepEqual(await seen(),expected);
    await wire.evaluate(home,()=>{
     const t=document.getElementById('message');t.value='';t.dispatchEvent(new InputEvent('input',{bubbles:true}));
    });
    const recent={turns:scrolled,arrow,avatar,screen,restored:true};
    return {rows,home:screenshot,memberShot,delivery,recent};
   });
   // AI-CHECK: partners.members | function | high
   await check('partners.members',phase=>registry.replay({phase,rpc,home,cmd,picture}));
  });
 }finally{
  resume();
  // Only this isolated scene can create this unsent synthetic draft. A failed
  // persistence regression must not leave an invisible test window unclosable.
  if(process.env.AIEYRA_FOREGROUND_DEMO===config)await wire.evaluate(home,()=>{
   const discard=document.querySelector('.send-recovery:not([hidden]) button.quiet:not([hidden])');
   if(discard?.textContent==='放弃')discard.click();
  }).catch(()=>{});
 }
};
