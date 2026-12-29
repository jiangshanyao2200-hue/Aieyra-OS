// Run only in AIDEBUG's temporary desktop. An in-process loopback image provider is used;
// clipboard operations are explicitly scoped to this probe, never to the person's Windows station.
'use strict';
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const paths=require('../../核心/OS/Client/Desktop/src/config.cjs');
const {privatePath}=require('../../核心/OS/Client/Desktop/src/paths.cjs');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

module.exports=async({home,probe,config,handlers,size,check,picture,core})=>{
 assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO,'仅允许隔离画布回放');
 const call=q=>probe.command(q);
 const corner=async()=>{
  const pt=await wire.evaluate(home,()=>({x:innerWidth-7,y:innerHeight-7}));
  await call({op:'hover',...pt,ms:240});
 };
 const revealTools=async()=>{
  if(await view(()=>document.querySelector('.ws-tools-toggle')?.getAttribute('aria-expanded')==='false'))
   await call({op:'click',selector:'.ws-tools-toggle',ms:270});
 };
 const click=async(selector,ms=300)=>{
  if(['.ws-fold','.ws-model','.ws-agent-model'].includes(selector))await revealTools();
  if(selector==='[data-workspace-reset]')await corner();
  return call({op:'click',selector,ms});
 };
 const view=(fn,arg)=>wire.evaluate(home,fn,arg);
 const query=selector=>view(s=>!!document.querySelector(s)?.checkVisibility({checkOpacity:true}),selector);
 const wait=selector=>wire.waitFor('绘图窗口 '+selector,()=>query(selector),6000);
 // A distant artwork must not move the screen-space conversation.
 async function returnToIris(){
   if(!await query('.ws-studio'))await click('.ws-artist');
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));await key('Home');await delay(360);
   await revealTools();
   await wire.waitFor('Iris 的对话控件回到可点击区域',()=>view(()=>
     ['.ws-model','.ws-fold'].every(selector=>{
       const button=document.querySelector(selector),box=button?.getBoundingClientRect();
       return box?.width&&button.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
     })),4000);
 }
 const type=async value=>view(text=>{
   const el=document.querySelector('.ws-artist-text');el.focus();el.value=text;
   el.selectionStart=el.selectionEnd=text.length;el.dispatchEvent(new Event('input',{bubbles:true}));
 },value);
 const key=(key,mod={})=>view(({key,mod})=>{
   const node=document.activeElement||document;
   for(const name of ['keydown','keyup'])node.dispatchEvent(new KeyboardEvent(name,{key,...mod,bubbles:true,cancelable:true}));
 },{key,mod});
 const clickLabel=(selector,term)=>view(([selector,term])=>{
   const options=Array.from(document.querySelectorAll(selector));
   const el=options.find(b=>b.textContent.trim()===term)||options.find(b=>b.textContent.includes(term));
   if(!el)throw Error('看不到操作 '+term);el.click();
 },[selector,term]);
 const diagnostics=()=>view(()=>({
   note:document.querySelector('.ws-note:not([hidden])')?.textContent,
   hint:document.querySelector('.ws-hint:not([hidden])')?.textContent,
   jobs:[...document.querySelectorAll('.ws-receipt')].map(n=>[n.dataset.state,n.querySelector('.ws-status')?.textContent]),
   cards:[...document.querySelectorAll('.ws-card')].map(n=>n.textContent.slice(0,80)),
   model:document.querySelector('.ws-model')?.textContent
 }));
 const expect=async(selector,label=selector)=>{
   try{await wait(selector);}catch{throw Error(label+'  '+JSON.stringify(await diagnostics()));}
 };
 const master='.ws-card.ws-stack:not([data-origin])[data-version="v3"]';
 const comment='保留山脊的层次，天空再暖一些';
 async function checkIris(){
   await expect('.ws-send-row .ws-primary[aria-label="发送消息"]');
   assert(!await view(()=>document.querySelector('.ws-mode,.ws-workflow,.ws-workflow-list')!==null));
 }
 const cardLabels=['复制','粘贴','复制编号','@ 引用图片','作品信息','编辑提示词','连接图片','创建提示词模板','移动到图片容器','存档','另存为','移除','删除'];
 async function cardAction(selector,label){
   await expect(selector);
   const labels=await view(sel=>{
     const node=document.querySelector(sel),r=node.getBoundingClientRect();
     node.dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true,
       clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
     return [...document.querySelectorAll('.ws-card-menu button')].map(b=>b.textContent);
   },selector);
   assert.deepEqual(labels,cardLabels);
   assert(labels.includes(label));
   await wait('.ws-card-menu button:nth-child('+(labels.indexOf(label)+1)+')');
   await click('.ws-card-menu button:nth-child('+(labels.indexOf(label)+1)+')',130);
   return labels;
 }
 async function doubleClick(selector){
   const point=await view(sel=>{
     const node=document.querySelector(sel),r=node.getBoundingClientRect();
     // A scaled card's serial and rating are real buttons inside .ws-picture.
     // Require a clear patch of the artwork, including fractional DPI rounding.
     const clear=(x,y)=>{
       const hit=document.elementFromPoint(x,y);
       return node.contains(hit)&&!hit.closest('button');
     };
     for(const fy of [.5,.68,.8,.35])for(const fx of [.5,.38,.62]){
       const x=Math.round(r.left+r.width*fx),y=Math.round(r.top+r.height*fy);
       if([0,-2,2].every(dx=>[0,-2,2].every(dy=>clear(x+dx,y+dy))))return {x,y};
     }
     throw Error('图片正文被遮挡 '+JSON.stringify(r));
   },selector);
   home.sendInputEvent({type:'mouseMove',...point});await delay(35);
   assert(await view(({selector,x,y})=>{
     const hit=document.elementFromPoint(x,y);
     return document.querySelector(selector).contains(hit)&&!hit.closest('button');
   },{selector,...point}),'悬停后双击落点必须仍在原图正文');
   for(const clickCount of [1,2]){
     for(const type of ['mouseDown','mouseUp'])home.sendInputEvent({type,button:'left',clickCount,...point});
     await delay(50);
   }
 }
 // Exercise a real, empty conversation over the live, zoomed OS viewer.
 async function coverViewer(){
   const sample=await core('workspace.conversation',{action:'contact_create',request_id:'studio-surface',
    name:'观图测试',prompt_text:'仅用于本机空会话覆盖测试。',model_id:scopeKeys[0],greeting_mode:'off',toolsMode:'none',tools:[]});
   const id=sample?.sessions?.[0]?.id;
   assert(id,sample?.error||'隔离会话未创建');
   const row='#home-inbox .sd-list > [data-key="'+id+'"]';
   const read=()=>view(()=>({ratio:document.querySelector('.ws-ratio')?.textContent,
    home:document.getElementById('dock-home').getAttribute('aria-current'),
    focus:document.activeElement.classList.contains('ws-compare'),view:document.body.dataset.view}));
   await view(()=>document.querySelector('.ws-compare').focus({preventScroll:true}));
   const before=await read();assert(before.focus);
   await click('#dock-sessions',460);await click('#sd-tab-sessions');
   await wire.waitFor('当前会话入口已挂载',()=>view(s=>{
    const row=document.querySelector(s);if(!row)return false;
    row.scrollIntoView({block:'nearest'});return true;
   },row),4500);
   await delay(220);await click(row,500);
   const surface=await call({op:'wait-surface',surface:'conversation:'+id,ms:6000});
   const during=await read();assert.equal(during.home,'false');
   await click('#dock-sessions',650);
   await wire.waitFor('大图恢复并保留缩放',()=>query('.ws-stage[data-mode=pair]'),5000);
   const after=await read();assert.equal(after.ratio,before.ratio);assert.equal(after.view,before.view);
   assert(after.focus,JSON.stringify({before,during,after,active:await view(()=>document.activeElement.outerHTML.slice(0,160))}));
   return {before,during,after,width:surface.bounds.width};
 }
 async function density(){
   const initial=home.getZoomFactor();
   const device=await view(()=>devicePixelRatio);
   try{
     home.setZoomFactor(initial*2/device);
     const image=await wire.waitFor('高分辨率下的对比与操作区',()=>view(()=>{
       const stage=document.querySelector('.ws-stage');
       if(stage.dataset.mode!=='wipe'||devicePixelRatio<1.9)return false;
       const items=[...document.querySelectorAll('.ws-viewer-head button,.ws-controls button')].filter(b=>b.checkVisibility());
       const missing=items.filter(b=>{
        const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
       }).map(b=>b.className);
       return {dpr:devicePixelRatio,mode:stage.dataset.mode,width:innerWidth,height:innerHeight,controls:items.length,missing};
     }),3500);
     await delay(250);image.shot=await picture();assert(image.controls===4&&!image.missing.length,JSON.stringify(image));
     return {...image,device};
   }finally{home.setZoomFactor(initial);await delay(380);}
 }
 const original=handlers.get('workspaceCanvas');
 const originalText=handlers.get('copyText');
 assert.equal(typeof originalText,'function');
 const records=[],saveAs=[],images=await view(()=>[0,1,2,3,4].map(i=>{
   const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
   canvas.width=640+i*36;canvas.height=440+i*22;
   const sky=g.createLinearGradient(0,0,0,canvas.height);
   sky.addColorStop(0,['#142446','#266a78','#28345f','#005272','#2a255e'][i]);sky.addColorStop(1,'#ffc791');
   g.fillStyle=sky;g.fillRect(0,0,canvas.width,canvas.height);
   g.fillStyle='#ffe7a2';g.beginPath();g.arc(215+i*47,164,63,0,2*Math.PI);g.fill();
   for(let j=0;j<3;j++){
     g.fillStyle=['#3f6684','#17384d','#14283d'][j];g.beginPath();g.moveTo(0,canvas.height);
     for(let x=0;x<canvas.width;x+=3)g.lineTo(x,222+j*59+Math.cos(.017*x+j+i)*29+Math.cos(.038*x+i)*14);
     g.lineTo(canvas.width,canvas.height);g.fill();
   }
   return canvas.toDataURL('image/png').split(',')[1];
 }));
 const requests=[],faultRoute={};
 let scopeKeys;
 const irisRequests=[];
 function conversation(req,content,res){
   const json=JSON.parse(content.toString()),responses=req.url.endsWith('/responses');
   const names=(json.tools||[]).map(t=>t.function?.name||t.name);
   const seen=content.toString(),id='iris-probe-'+irisRequests.length;
   const review=seen.includes('请比较两张图片的构图')&&!names.includes('iris_image');
   // Only the current delivery turn is automatic. Prior replies may be in the history.
   const latest=seen.slice(seen.lastIndexOf('用户本轮消息'));
   const autoReview=/^用户本轮消息\\n(?:已完成绘图且已放到画布。|请向用户交付本次成图|首图 .+? 是刚完成的作品)/.test(latest)&&!names.includes('iris_image');
   const draw=names.includes('iris_image')&&!review&&!autoReview;
   const prompt=JSON.parse(content.toString()).messages?.at(-1)?.content;
   const question=(typeof prompt==='string'?prompt:prompt?.at(-1)?.text)||'本地绘图测试';
   const message=autoReview?'已交付到画布。':latest.includes('本轮图片的版本号')?'本轮图片的版本号见引用。':
     latest.includes('三分法')?'**构图**中的三分法。\n\n- 选择主体\n- 安排留白':'**构图**很清楚。\n\n- 第一张更明亮\n- 第二张更安静';
   const description=question.split('\n用户本轮消息\n').at(-1).slice(-1200);
   const movement=names.includes('iris_canvas')&&seen.slice(seen.lastIndexOf('用户本轮消息')).match(/工具验收：(放大|移除|恢复)容器 (C-\d+)/);
   const operation=movement&&({'放大':'resize','移除':'remove','恢复':'restore'})[movement[1]];
   const cast=names.includes('iris_character')&&latest.includes('从角色库取出澄光的第二张');
   const call=draw||operation||cast;
   const topic=cast?{name:'iris_character',arguments:JSON.stringify({index:1,sample:2})}:operation?{name:'iris_canvas',arguments:JSON.stringify({operation,targets:[movement[2]],...(operation==='resize'?{scale:1.35}:{})})}:
      {name:'iris_image',arguments:JSON.stringify({prompt:'Iris 绘图描述 · '+description})};
   irisRequests.push({id,draw,review,autoReview,names,pixels:/image_url|input_image/.test(seen)});
   res.writeHead(200,{'content-type':'application/json'});
   res.end(JSON.stringify(responses?
    {id,status:'completed',model:json.model,output:[call?{type:'function_call',id:'fc-'+id,call_id:'call-'+id,...topic}:
      {type:'message',id:'msg-'+id,role:'assistant',status:'completed',content:[{type:'output_text',text:message}]}],usage:{input_tokens:51,output_tokens:11}}:
    {id,model:json.model,choices:[{index:0,message:call?{role:'assistant',content:null,tool_calls:[{type:'function',id:'call-'+id,function:topic}]}:{role:'assistant',content:message},
      finish_reason:call?'tool_calls':'stop'}],usage:{prompt_tokens:38,completion_tokens:9}}));
 }
 const server=http.createServer(async(req,res)=>{
   const pieces=[];for await(const body of req)pieces.push(body);
   const content=Buffer.concat(pieces);
   if(req.url.endsWith('/chat/completions')||req.url.endsWith('/responses'))return conversation(req,content,res);
   if(!req.url.endsWith('/images/edits')&&!req.url.endsWith('/images/generations')){res.writeHead(404);res.end();return;}
   if(faultRoute.respond)return faultRoute.respond(req,res);
   const index=requests.length,edit=req.url.endsWith('/edits');
   requests.push({edit,path:req.url,length:content.length,hasInput:content.includes(Buffer.from('PNG'))});
   if(index===0&&firstOrderGate)await firstOrderGate;
   if(index===2&&thirdOrderGate)await thirdOrderGate;
   if(index===3&&deferFirst)await deferFirst;
   await delay(index===0?1250:index>2?550:1420);
   res.writeHead(200,{'content-type':'application/json'});
   res.end(JSON.stringify({data:[{b64_json:images[(index+2)%images.length]}],usage:{input_tokens:7,output_tokens:12,total_tokens:19}}));
 });
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 let firstOrderGate=null,thirdOrderGate=null,deferFirst=null;
 let sequence=0,projectId,restoreProbe,trashGuard,recovered,restoredOrders=[],coordinateCopy='';
 const clipboard=[];let external,externalReads=0;
 handlers.set('copyText',async p=>{coordinateCopy=p.text;sequence++;return {ok:true};});
 handlers.set('workspaceCanvas',async(p,...rest)=>{
   if(restoreProbe&&p.action==='iris_turn'){
     const row=(await project()).scene.irisTurns.at(-1);
     assert.equal(p.id,row.id);
     restoreProbe.push(row.reference?.placementId??null);
     return {ok:false,error:'模拟中断，消息已保留'};
   }
   if(p.action==='copy'){clipboard.push(p.refs);return {ok:true,value:{sequence:++sequence}};}
   if(p.action==='clipboard'){
    const paste=external&&!p.sequenceOnly;
    if(paste)externalReads++;
    return {ok:true,value:{sequence,items:paste?[external]:[],errors:[]}};
   }
   if(p.action==='trash'){
    // Only exercise deletion on a verified second placement. The isolated
    // host cannot access the system bin. The disk-full branch is synthetic.
    const guard=trashGuard;
    assert(guard&&p.placementId===guard.id&&p.artifactId===guard.asset&&p.versionId==='v1');
    guard.seen=true;await guard.ready;
    if(guard.fail)return {ok:false,error:'ENOSPC 隔离写入失败'};
   }
   if(p.action==='open'&&nextFixture){p={...p,...nextFixture};nextFixture=null;}
   const r=await original(p,...rest);
   if(p.action==='open'){projectId=r.value.current;if(r.value.recovered)recovered=r.value.recovered;
    restoredOrders=r.value.jobs.filter(j=>j.restored).map(j=>j.id);}
   if(p.action==='trash')trashGuard.shared=r.value.shared;
   if(p.action==='export_as')saveAs.push({file:p.file,name:p.name,versionId:p.versionId,replace:p.replace,cancelled:r.value.cancelled});
   if(p.action==='iris_turn')records.push({action:p.action});
   if(['submit','import','save'].includes(p.action))records.push({action:p.action,id:p.id,sha:r.value?.sha256,revision:r.value?.revision});
   return r;
 });
 // Exercise Chromium's drag controller with files backed by the isolated
 // Windows filesystem. This never starts Explorer or moves the real cursor.
 async function drop(selector,x,y,indices,directory=false){
  const folder=await fs.mkdtemp(path.join(path.dirname(config),'拖入 样张 🐚-'));
  const own=!home.debugger.isAttached(),data={items:[],files:[],dragOperationsMask:1};
  const before=records.filter(r=>r.action==='import').length;
  let dragging=false,point;
  try{
   for(const i of indices){
    const source=path.join(folder,'样张 '+i);
    await fs.mkdir(source);
    const file=path.join(source,'封面 样张.png');
    await fs.writeFile(file,Buffer.from(images[i],'base64'),{flag:'wx'});
    data.files.push(file);
   }
   const files=[...data.files];
   if(directory)data.files=[folder];
   point=await view(({selector,x,y})=>{
    const el=document.querySelector(selector),r=el.getBoundingClientRect();
    const target={x:x||r.x+r.width/2,y:y||r.y+r.height/2};
    if(!el.contains(document.elementFromPoint(target.x,target.y)))throw Error('拖入前目标被遮挡 '+selector);
    const t=new AbortController(),trace={events:[],trusted:true};
    window.__studioDrop={trace,t};
    for(const name of ['dragenter','dragover','drop']){
     window.addEventListener(name,event=>{
      trace.events.push(event.type);
      trace.trusted&&=event.isTrusted;
      if(name==='drop'){
       trace.files=[...event.dataTransfer.files].map(f=>[f.name,f.size]);
       trace.target=event.target.closest('[data-surface]')?.dataset.surface||'workspace';
      }
     },{capture:true,signal:t.signal});
    }
    return target;
   },{selector,x,y});
   if(own)home.debugger.attach('1.3');
   const send=type=>home.debugger.sendCommand('Input.dispatchDragEvent',{type,...point,data});
   await send('dragEnter');dragging=true;
   await send('dragOver');
   const over=await view(()=>({
    target:document.querySelector('.workspace-viewport').dataset.drop||'',
    foreign:!!document.querySelector('#attachment-drop-hint')?.checkVisibility()
   }));
   assert.equal(over.foreign,false);
   assert.equal(over.target,selector==='.ws-artist'?'artist':selector==='.ws-artist-text'?'artist-chat':selector==='.ws-area'?'artist-area':'workspace');
   const shot=await picture();
   await send('drop');dragging=false;
   const trace=await view(()=>({...window.__studioDrop.trace,
    oldHint:document.querySelector('.workspace-viewport').hasAttribute('data-drop'),
    foreign:!!document.querySelector('#attachment-drop-hint')?.checkVisibility()
   }));
   assert(trace.trusted&&trace.target===over.target&&!trace.oldHint&&!trace.foreign&&
    ['dragenter','dragover','drop'].every(k=>trace.events.includes(k)),JSON.stringify(trace));
   if(directory)assert.deepEqual(trace.files.map(f=>f[0]),[path.basename(folder)]);
   else{
    assert.deepEqual(trace.files.map(f=>f[1]),indices.map(i=>Buffer.from(images[i],'base64').length));
    assert.equal(trace.files[0][0],'封面 样张.png');
    if(indices.length===2)assert.match(trace.files[1][0],/^封面 样张(?: \(1\))?\.png$/);
   }
   await wire.waitFor('磁盘原图全部入库',()=>records.filter(r=>r.action==='import').length===before+indices.length,5000);
   for(const [k,file] of files.entries())assert.equal(sha(await fs.readFile(file)),sha(Buffer.from(images[indices[k]],'base64')));
   return {shot,...trace};
  }finally{
   if(dragging)await home.debugger.sendCommand('Input.dispatchDragEvent',{type:'dragCancel',...point,data}).catch(()=>{});
   if(own&&home.debugger.isAttached())home.debugger.detach();
   await view(()=>{window.__studioDrop?.t.abort();delete window.__studioDrop;});
   await fs.rm(folder,{recursive:true,maxRetries:3,retryDelay:150});
  }
 }
 // Switch isolated fixtures at renderer launch. The product has no
 // project picker and never creates a second canvas from a user gesture.
 let nextFixture;
 async function fixture(id){
  await click('#dock-home',480);
  nextFixture=id?{projectId:id}:{create:true,name:'独立恢复样本'};
  const loaded=require('node:events').once(home,'did-finish-load',{signal:AbortSignal.timeout(12000)});
  home.reload();await loaded;
  // Wait for the restored OS layout, not the early unpositioned tab.
  await wire.waitFor('首页启动器及顶栏完成布局',()=>view(()=>{
   const entry=document.querySelector('#dock-workspace');
   if(!entry?.checkVisibility()||!document.querySelector('#launch-terminal')||document.body.dataset.view!=='home')return false;
   const r=entry.getBoundingClientRect();
   return entry.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }),10000);
  await click('#dock-workspace',380);
  await wire.waitFor('独立存档加载',()=>view(()=>!!document.querySelector('#workspace-module-view')?.dataset.projectId&&
   !document.querySelector('.ws-projects,.ws-plan')&&!!document.querySelector('.ws-artist')),9500);
  if(id)assert.equal(projectId,id);
 }
 // Stop only this synthetic dialogue at the desktop boundary. The renderer
 // still persists each turn and switches between the real canvas draft slots.
 async function interruptedDraft(phase){
   phase('中断后恢复文字和原引用，保留其他草稿，不自动发送');
   const initial=projectId;
   await fixture();
   await click('.ws-artist');await expect('.ws-artist-text');await delay(380);
   phase('拖入嵌套目录，按目录名建立常展开图片容器');
   const directory=await drop('.ws-artist-text',0,0,[0,1],true);
   const cards=await wire.waitFor('两张不同的参考图',async()=>{
     const p=(await project()).scene?.placements;
     return p?.length===2&&p;
   },5000);
   const grouped=(await project()).scene.folders;
   assert.equal(grouped.length,1);assert.equal(grouped[0].name,directory.files[0][0]);assert.equal(grouped[0].open,true);
   assert.deepEqual(grouped[0].ids,cards.map(p=>p.placementId));
   // Dropping a folder on the composer explicitly attaches its images.
   // Clear both through the real controls before the text-only draft case.
   assert.equal(await view(()=>document.querySelectorAll('.ws-ref-item').length),2);
   for(let i=0;i<2;i++)await click('.ws-ref-item:last-child button:last-child');
   assert.equal(await view(()=>document.querySelectorAll('.ws-ref-item').length),0);
   phase('中断后恢复正常文字和显式引用');
   const card=i=>'.ws-card[data-placement="'+cards[i].placementId+'"]';
   const mention=i=>cardAction(card(i),'@ 引用图片');
   const editor=()=>view(()=>({
     text:document.querySelector('.ws-artist-text').value,
     ref:JSON.parse(document.querySelector('.ws-ref').dataset.ref||'[]')[0]||null
   }));
   const restore=async index=>{
     const id=await view(i=>document.querySelectorAll('.ws-restore-draft')[i].closest('[data-job]').dataset.job,index);
     await click('[data-job="'+id+'"] .ws-restore-draft');
     return view(()=>document.querySelector('.ws-note:not([hidden])')?.textContent);
   };
   const failed=async (sentence,count)=>{
     await type(sentence);await expect('.ws-send-row .ws-primary[aria-label="发送消息"]:enabled');
     await click('.ws-send-row .ws-primary');
     await wire.waitFor('本轮可恢复',()=>view(n=>document.querySelectorAll('.ws-restore-draft').length===n,count),4500);
   };
   const seen=[];
   restoreProbe=seen;
   try{
     await failed('只聊构图，不带图片',1);
     await type('保留在空白输入框的草稿');
     await mention(1);await type('');
     const b={text:'',ref:cards[1].placementId};
     assert.match(await restore(0),/目标已有草稿/);assert.deepEqual(await editor(),b);
     await click('.ws-ref button:last-child');
     assert.equal((await editor()).text,'保留在空白输入框的草稿');
     await type('');await mention(1);
     const plainNotice=await restore(0);assert.equal(plainNotice,'已恢复原文，未附图，未发送');
     assert.deepEqual(await editor(),{text:'只聊构图，不带图片',ref:null});
     const plain=await picture();
     await type('');await mention(0);
     await failed('评价第一张的构图',2);
     await mention(1);
     assert.equal(await view(()=>document.querySelectorAll('.ws-ref-item').length),2);
     await click('.ws-ref-item:first-child button:last-child');
     await type('第二张尚未发出的新草稿');
     assert.match(await restore(1),/输入框已有草稿/);
     assert.deepEqual(await editor(),{...b,text:'第二张尚未发出的新草稿'});
     await type('');const imageNotice=await restore(1);assert.equal(imageNotice,'已恢复原文和参考图，未发送');
     assert.deepEqual(await editor(),{text:'评价第一张的构图',ref:cards[0].placementId});
     const referenced=await picture();
     await type('');await click('.ws-ref-item button:last-child');await mention(1);
     await cardAction(card(0),'移除');
     await wire.waitFor('原引用移出',async()=>!await query(card(0)),3200);
     assert.match(await restore(1),/原参考图已不在画布/);assert.deepEqual(await editor(),b);
     await wire.waitFor('写回独立草稿',async()=>{
       const s=(await project()).scene;
       return s?.irisTurns?.length===2&&s.reference?.placementId===b.ref&&s.placements.length===1;
     },4000);
     assert.deepEqual(seen,[null,cards[0].placementId]);
     assert.equal((await project()).jobs.length,0);
     return {plain,referenced,plainNotice,imageNotice,directoryFiles:grouped[0].ids.length,explicitSends:seen.length,orders:0,protectedDraft:true,missingImageBlocked:true};
   }finally{
     restoreProbe=null;await fixture(initial);await click('.ws-artist');await expect('.ws-artist-text');
   }
 }
 const project=()=>original({action:'open',projectId}).then(r=>r.value);
 // Exercise the Chromium input pipeline in this hidden WebContents.
 // This does not change the keyboard layout or inject keys on the user's desktop.
 async function composeInRenderer(){
  // The shared window/scale probe can already own this isolated debugger.
  const own=!home.debugger.isAttached();
  if(own)home.debugger.attach('1.3');
  try{
   await type('');
   await view(()=>{
    const el=document.querySelector('.ws-artist-text');
    const trace=new AbortController();
    for(const name of ['compositionstart','compositionupdate','compositionend','input','keydown']){
     el.addEventListener(name,e=>{
      if(el.dataset[name]==null)el.dataset[name]=String(e.isTrusted);
      if(name==='compositionend')el.dataset.imeResult=e.data;
      el.dataset.probeIme=(el.dataset.probeIme||'')+name+'('+(e.inputType||'')+','+el.value.length+','+!!e.isComposing+') ';
      if(name==='compositionend')trace.abort();
     },{signal:trace.signal});
    }
   });
   await home.debugger.sendCommand('Input.imeSetComposition',{text:'海风',selectionStart:2,selectionEnd:2});
   await wire.waitFor('中文组合期间不能生成',()=>view(()=>{
    const input=document.querySelector('.ws-artist-text');
    return input.value==='海风'&&input.dataset.compositionstart==='true'&&document.querySelector('.ws-send-row .ws-primary').disabled;
   }),3000).catch(async e=>{
    const details=await view(()=>{
     const n=document.querySelector('.ws-artist-text');
     return {composition:{...n.dataset},length:n.value.length,disabled:document.querySelector('.ws-send-row .ws-primary').disabled};
    });
    throw Error(e.message+' '+JSON.stringify(details));
   });
   await key('Enter',{isComposing:true,keyCode:229});
   await home.debugger.sendCommand('Input.insertText',{text:'海风与薄雾'});
   return await wire.waitFor('组合提交后保留输入',()=>view(()=>{
    const input=document.querySelector('.ws-artist-text');
    // CDP insertText finishes an active composition, but its end event can
    // report isTrusted=false. Verify the actual committed payload and state.
    return input.value==='海风与薄雾'&&input.dataset.imeResult===input.value&&!document.querySelector('.ws-send-row .ws-primary').disabled&&
     {value:input.value,update:input.dataset.compositionupdate,focused:document.activeElement===input,
      inputTrusted:input.dataset.input,endTrusted:input.dataset.compositionend,trace:input.dataset.probeIme};
   }),3000).catch(async e=>{
    const details=await view(()=>{
     const n=document.querySelector('.ws-artist-text');
     return {value:n.value,trace:n.dataset.probeIme,end:n.dataset.compositionend,result:n.dataset.imeResult,disabled:document.querySelector('.ws-send-row .ws-primary').disabled};
    });
    throw Error(e.message+' '+JSON.stringify(details));
   });
  }finally{if(own&&home.debugger.isAttached())home.debugger.detach();}
 }
 async function longThread(id){
  const announce=n=>{
   const job={projectId:id,id:'canvas-sample-'+n,state:'cancelled',changed:n,started:n,
    prompt:'隔离画布的记录 '+n+'。保留山脊和云层，等候下一次修改。',model:{model_id:'sample'}};
   home.send('workspace:canvasOrder',{projectId:id,job});
  };
  for(let i=1;i<=72;i++)announce(i);
  await click('.ws-artist');await expect('[data-job="canvas-sample-72"]');
  const count=()=>view(()=>document.querySelectorAll('.ws-receipt').length);
  const initial=await count();assert.equal(initial,24);
  const reading=await view(()=>{
   const log=document.querySelector('.ws-log');log.scrollTop=Math.floor(log.scrollHeight*.48);
   const node=Array.from(log.querySelectorAll('.ws-receipt')).find(n=>n.offsetTop>=log.scrollTop);
   node.dataset.anchor='reading';return {id:node.dataset.job,y:node.getBoundingClientRect().top};
  });
  announce(73);await expect('.ws-latest');
  const after=await view(()=>{
   const n=document.querySelector('[data-anchor=reading]');
   return n&&{id:n.dataset.job,y:n.getBoundingClientRect().top};
  });
  assert.equal(reading.id,after?.id);assert(Math.abs(after.y-reading.y)<=2);
  await view(()=>document.querySelector('.ws-earlier').click());assert.equal(await count(),49);
  await view(()=>{const log=document.querySelector('.ws-log');log.scrollTop=0;});
  await click('.ws-earlier:not(.ws-following)',140);
  const peak=await count();assert.equal(peak,72);
  for(let i=74;i<=119;i++)announce(i);
  await wire.waitFor('查看后续记录的准确计数',()=>view(()=>document.querySelector('.ws-following')?.textContent.includes('47')),3500);
  assert.equal(await count(),72);
  await view(()=>{const log=document.querySelector('.ws-log');log.scrollTop=log.scrollHeight;});
  await click('.ws-following',140);
  const later=await count();
  assert(later<=72&&await query('[data-job="canvas-sample-73"]'));
  await click('.ws-latest');assert.equal(await count(),24);
  assert(await view(()=>{const n=document.querySelector('.ws-log');return n.scrollHeight-n.scrollTop-n.clientHeight<2;}));
  return {synthetic:119,initial,peak,later,unchangedNode:true,drift:Math.abs(after.y-reading.y)};
 }
 try{
  // AI-CHECK: studio.entry | ui | high
  await check('studio.entry',async phase=>{
   phase('合成素材与本地模型');
   wire.configureModel(config,server.address().port,{models:['deepseek-v4-pro','image-model','gpt-5.4','dall-e-3','image-alternate']});
   const temp=paths.load(config);temp.settings.image_profiles=[temp.settings.api_profiles[1].id];
   temp.settings.image_generation_enabled=true;
   scopeKeys=temp.settings.api_profiles.map(p=>p.id);

   temp.settings.api_profiles[2].api_protocol='responses';
   for(const p of temp.settings.api_profiles.slice(3))p.kind='image';
   paths.save(config,temp.settings,temp.version);
   const sizeWide=await size.set(1180);
   const code=await require('./code-split.cjs')({click,expect,view,picture,wire,phase,home,delay});
   await click('#dock-workspace');await expect('.ws-artist');
   assert(!await query('.ws-studio'));
   assert.equal(await view(()=>document.querySelector('#workspace-module-view').dataset.projectId),code.project);
   assert(await view(()=>document.getElementById('code-module-view').hidden&&!document.body.dataset.programPage));
   phase('Iris 与折叠 Agent 共用头像及状态光圈');
   const folded=await wire.waitFor('Iris 原画和光圈就绪',()=>view(()=>{
    const b=document.querySelector('.ws-artist'),ring=b?.querySelector('.role-ring.halo-surface');
    const img=ring?.querySelector('img.role-face');
    if(!img?.naturalWidth)return;
    const expected=parseFloat(getComputedStyle(document.body).getPropertyValue('--eyra-avatar'))||110;
    const pixels=ring.offsetWidth;
    if(Math.abs(pixels-expected)>1)throw Error('未复用全局头像尺寸 '+pixels+' / '+expected);
    const reduced=document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches;
    const animations=ring.getAnimations({subtree:true}).filter(a=>a.playState==='running').length;
    if(!animations&&!reduced)return;
    return {name:b.closest('.ws-mini').querySelector('.chat-layer-name').textContent,live:ring.dataset.haloLive,animations,reduced,pixels,expected,width:img.naturalWidth};
   }),4000);
   assert.equal(folded.name,'Iris');assert.equal(folded.live,'true');folded.shot=await picture();
   await click('.ws-artist');
   await expect('.ws-studio');
   const ready=await view(()=>({focus:document.activeElement.className,rect:document.querySelector('.ws-studio').getBoundingClientRect().toJSON()}));
   assert(ready.focus.includes('ws-artist-text'),JSON.stringify(ready));
   phase('Iris 在左侧与画布并排，顶部只读用量，输入区分别选择对话和生图模型');
   assert(await query('.ws-tools-toggle[aria-expanded=false]'));
   assert(!await query('.ws-mention')&&!await query('.ws-agent-model'));
   assert(await view(()=>!document.querySelector('.ws-studio .ws-template-button')&&!document.querySelector('.ws-studio').textContent.includes('提示词模板')));
   await revealTools();await expect('.ws-mention');
   const chatFrame=()=>view(()=>{
     const layer=document.querySelector('.iris-chat-layer[data-open=true]'),dock=layer.querySelector('.ws-studio');
     const area=document.querySelector('.workspace-viewport').getBoundingClientRect();
     const reader=dock.getBoundingClientRect(),fold=layer.querySelector('.ws-fold').getBoundingClientRect();
     const error=Math.max(...['left','top','bottom'].map(side=>Math.abs(reader[side]-area[side])));
     const picker=dock.querySelector('.ws-agent-model').getBoundingClientRect(),input=dock.querySelector('.ws-write').getBoundingClientRect();
     const grip=dock.querySelector('[role=separator][aria-orientation=vertical]');
     const shelf=document.querySelector('.workspace-world>.ws-cast-shelf:not([hidden])');
     return {error,width:reader.width,desired:Math.max(320,Math.round(area.width/3)),
       fold:fold.left>=picker.right&&fold.right<=reader.right+1,
       aligned:Math.abs(dock.querySelector('.ws-mention').getBoundingClientRect().left-input.left)<6&&picker.top>=input.bottom-1&&Number(grip?.getAttribute('aria-valuenow'))===Math.round(reader.width),
       controls:dock.querySelectorAll('.ws-model-row button').length,topModel:!!document.querySelector('#model-display:not([hidden])'),
       sidebar:dock.classList.contains('agent-sidebar')&&!layer.querySelector('.chat-layer-veil'),
       world:document.querySelector('.workspace-world').childElementCount,shelf:!!shelf&&getComputedStyle(shelf).visibility!=='hidden',
       legacy:!!document.querySelector('.ws-region,.ws-area,.ws-splitter,.ws-timeline'),shared:!dock.querySelector('.agent-conversation-head')&&
         !!dock.querySelector('.agent-conversation-body .chat-viewport')&&getComputedStyle(dock.querySelector('.ws-write'),'::after').height==='2px'};
   });
   const verifyFrame=f=>assert(f.error<=1&&f.sidebar&&f.fold&&f.aligned&&f.controls===2&&!f.topModel&&Math.abs(f.width-f.desired)<=1,JSON.stringify(f));
   const frame=await chatFrame();verifyFrame(frame);
   assert(!frame.legacy&&frame.shared&&frame.shelf&&frame.world===1,JSON.stringify(frame));
   await view(()=>document.querySelector('.agent-sidebar-resize').focus());
   await key('ArrowRight');assert.equal((await chatFrame()).width,frame.width+8);
   await key('Enter');verifyFrame(await chatFrame());
   await click('.ws-fold');assert(!await query('.ws-studio'));
   await click('.ws-artist');await expect('.ws-artist-text');
   await revealTools();await expect('.ws-agent-model:enabled');
   const smart=await view(()=>{
     const row=document.querySelector('.ws-send-row'),send=row.querySelector('.ws-primary');
     const r=send.getBoundingClientRect(),m=row.querySelector('.ws-tools-toggle').getBoundingClientRect();
     return {mode:!row.querySelector('.ws-mode'),send:send.getAttribute('aria-label'),
       trailing:row.lastElementChild===send&&r.left>=m.right-1,disabled:send.disabled,
       title:row.querySelector('.ws-mode')?.title||''};
   });
   assert.deepEqual(smart,{mode:true,send:'发送消息',trailing:true,disabled:true,title:''});
   await click('.ws-agent-model');await expect('.ws-agent-option');
   assert(await view(()=>document.querySelector('.ws-agent-list .ws-request')?.textContent.includes('Iris')));
   const insideSidebar=()=>view(()=>{
     const menu=document.querySelector('.ws-model-list').getBoundingClientRect();
     const editor=document.querySelector('.ws-write').getBoundingClientRect();
     return Math.abs(menu.left-editor.left-2)<2&&menu.right<=editor.right+1&&menu.bottom<=editor.top;
   });
   assert(await insideSidebar());
   await key('Escape');
   phase('只保留 Iris 入口，原草稿不受影响');
   await type('预览草稿');await checkIris();await type('');
   phase('亮底和暗底下折叠入口、输入和复位均可命中');
   const sampleBackdrops=[];
   const tint=hex=>view(value=>{
    const node=document.querySelector('#workspace-module-view');
    const previous=node.style.backgroundColor;
    node.style.backgroundColor=value;
    return previous;
   },hex);
   const savedColor=await tint('#fafbff');
   try{
    for(const background of ['#fafbff','#111725']){
     await tint(background);await corner();
     const targets=await view(()=>['.ws-fold','.ws-artist-text','[data-workspace-reset]'].map(selector=>{
      const el=document.querySelector(selector),rect=el.getBoundingClientRect();
      return {selector,visible:el.checkVisibility()&&rect.top>=0&&rect.bottom<=innerHeight&&rect.left>=0&&rect.right<=innerWidth,
       hit:el.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))};
     }));
     assert(targets.every(row=>row.visible&&row.hit),JSON.stringify(targets));
     sampleBackdrops.push({background,targets,shot:await picture()});
    }
   }finally{await tint(savedColor);}
   phase('Chromium 组合输入和按键保护');
   const composition=await composeInRenderer();
   assert(composition.focused&&composition.update==='true'&&composition.inputTrusted==='true',JSON.stringify(composition));
   await view(()=>{
    const input=document.querySelector('.ws-artist-text');
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    input.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Enter',isComposing:true}));
    input.dispatchEvent(new CompositionEvent('compositionend'));
   });
   const camera=()=>view(()=>document.querySelector('.workspace-world').style.transform);
   const initial=await camera();
   for(const k of ['ArrowLeft','-','0'])await key(k);
   assert.equal(initial,await camera());assert.equal(requests.length,0);
   phase('未确认引用不能提交');
   const draftInput=async text=>view(v=>{
    const input=document.querySelector('.ws-artist-text');input.focus();input.value=v;
    input.dispatchEvent(new InputEvent('input',{inputType:'insertText',bubbles:true}));
   },text);
   await draftInput('按 @A-999 修改背景');
   await click('.ws-send-row .ws-primary');
   await key('Enter');await delay(230);
   assert.equal(requests.length,0);assert(!records.some(r=>r.action==='submit'||r.action==='iris_turn'));
   assert.equal(await view(()=>document.querySelector('.ws-artist-text').value),'按 @A-999 修改背景');
   await draftInput('海风与薄雾');
   phase('模型菜单背景、键盘操作、草稿与焦点');
   await wire.waitFor('生图连接就绪',()=>view(()=>{
    const control=document.querySelector('.ws-model');
    return control?.textContent.includes('image-model')&&control.dataset.tip?.includes('image-model');
   }),4500);
   await click('.ws-model');await expect('.ws-model-list');
   const menu=await view(()=>{
    const box=document.querySelector('.ws-model-list'),style=getComputedStyle(box);
    const a=box.getBoundingClientRect(),r=document.querySelector('.workspace-viewport').getBoundingClientRect();
    const options=[...box.querySelectorAll('.ws-model-option')];
    return {fill:style.backgroundColor,opaque:!style.backgroundColor.includes('rgba')&&!style.backgroundColor.includes(' / '),
      within:a.top>=r.top&&a.left>=r.left&&a.right<=r.right&&a.bottom<=r.bottom,
      options:options.map(n=>n.dataset.capability),focus:document.activeElement?.className};
   });
   assert(menu.within&&menu.opaque&&menu.focus.includes('ws-model-option'),JSON.stringify(menu));
   assert(await insideSidebar());
   assert.deepEqual(menu.options,Array(5).fill('unverified'));
   const available=await view(()=>[...document.querySelectorAll('.ws-model-option:not(:disabled) .ws-model-name')].map(n=>n.textContent));
   assert.deepEqual(available.slice().sort(),['deepseek-v4-pro','image-model','gpt-5.4','dall-e-3','image-alternate'].sort());
   menu.shot=await picture();
   const selected=await view(()=>document.activeElement.textContent);
   await key('ArrowDown');assert(await view(prev=>document.activeElement.matches('.ws-model-option')&&document.activeElement.textContent!==prev,selected));
   await key('Escape');
   assert(await view(()=>!document.querySelector('.ws-menu')&&document.activeElement.classList.contains('ws-model')));
   phase('窄窗下缩放只影响绘图空间，输入框位置和宽度不变');
   const pose=()=>view(()=>{const b=document.querySelector('.ws-studio').getBoundingClientRect();
     return [b.left,b.bottom,b.width,b.height,innerWidth,innerHeight];});
   await size.set(760);await delay(380);
   const narrow=await pose(),worldBefore=await camera();
   verifyFrame(await chatFrame());
   assert(narrow[0]>=0&&narrow[1]<=narrow[5]&&narrow[0]+narrow[2]<=narrow[4]);
   await view(()=>document.querySelector('.workspace-viewport').dispatchEvent(new WheelEvent('wheel',
     {bubbles:true,cancelable:true,clientX:innerWidth-110,clientY:190,deltaY:-80})));
   await delay(390);assert.notEqual(await camera(),worldBefore);assert.deepEqual(await pose(),narrow);
   const growth={narrow,shot:await picture()};
   await size.set(1180);await returnToIris();await view(()=>document.querySelector('.ws-artist-text').focus({preventScroll:true}));
   const opening=await picture();await click('.ws-fold');
   assert(!await query('.ws-studio'));assert(await query('.ws-artist[data-draft=true]'));
   phase('旧工作团队已退役，Iris 在原画布直接编辑资料');
   await click('#dock-sessions',420);await click('#sd-tab-people');
   await expect('#home-inbox .sd-person-open');
   const retired=await view(()=>!!document.querySelector(
    '#home-inbox [data-folder="aieyra-work-team"],#home-inbox [data-key="person:artist-default"],#home-inbox .sd-person-open[aria-label="配置 Iris"]'));
   assert(!retired,'旧工作团队或重复 Iris 入口仍在联系人中');
   await click('#dock-sessions',520);
   const point=await view(()=>{
    const avatar=document.querySelector('.ws-artist'),r=avatar.getBoundingClientRect();
    const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
    if(!avatar.contains(document.elementFromPoint(x,y)))throw Error('Iris 的编辑入口被遮挡');
    return {x,y};
   });
   home.sendInputEvent({type:'mouseMove',...point});await delay(40);
   for(const type of ['mouseDown','mouseUp'])home.sendInputEvent({type,button:'right',clickCount:1,...point});
   await expect('.ws-menu button');
   await clickLabel('.ws-menu button','编辑联系人资料');await expect('.contact-editor[open] .ce-avatar');
   const team=await wire.waitFor('Iris 资料页与画布的头像一致',()=>view(()=>{
    const dialog=document.querySelector('.contact-editor[open]');
    const photo=dialog?.querySelector('.ce-avatar img.role-face'),mini=document.querySelector('.ws-artist img.role-face');
    if(!photo?.naturalWidth||!mini?.naturalWidth||photo.src!==mini.src)return;
    return {name:dialog.querySelector('.ce-subject').textContent,portrait:photo.naturalWidth,
     project:document.querySelector('#workspace-module-view').dataset.projectId};
   }),4500);
   assert.equal(team.name,'Iris');assert.equal(team.portrait,folded.width);
   assert.equal(team.project,code.project);assert(!await query('.ws-studio'));
   team.shot=await picture();
   phase('正式联系人更换头像后，折叠和展开的 Iris 即时同步');
   await view(bytes=>{
     const dataTransfer=new DataTransfer();
     dataTransfer.items.add(new File([Uint8Array.from(atob(bytes),x=>x.charCodeAt(0))],'Iris-test.png',{type:'image/png'}));
     document.querySelector('.contact-editor[open] .ce-avatar').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
   },images[0]);
   await expect('.image-crop[open]');await click('.image-crop .crop-actions button:last-child',320);
   await wire.waitFor('联系人裁切已应用',()=>view(()=>document.querySelector('.contact-editor[open] .ce-avatar img.role-face')?.naturalWidth===192),3500);
   await click('.contact-editor[open] .ce-save',380);
   await wire.waitFor('Iris 头像版本同步',()=>view(()=>{
     const mini=document.querySelector('.ws-artist img.role-face');
     return !document.querySelector('.contact-editor[open]')&&mini?.naturalWidth===192&&
      document.querySelector('#workspace-module-view').dataset.projectId;
   }),6000);
   assert.equal(await view(()=>document.querySelector('#workspace-module-view').dataset.projectId),code.project);
   team.syncedAvatar=await picture();
   const anchor=()=>view(()=>{
     const r=document.querySelector('.ws-artist').getBoundingClientRect();
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
   });
   const start=await anchor();
   const dragAvatar=async(from,to)=>{
     for(const [type,pt] of [['mouseMove',from],['mouseDown',from],['mouseMove',to],['mouseUp',to]]){
       home.sendInputEvent({type,...pt,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
       await delay(40);
     }
     await delay(150);
   };
   await dragAvatar(start,{x:start.x+96,y:start.y-64});
   const moved=await anchor();
   assert(!await query('.ws-studio')&&Math.abs(moved.x-start.x-96)<3&&Math.abs(moved.y-start.y+64)<3,JSON.stringify({start,moved}));
   await dragAvatar(moved,start);
   team.drag={start,moved,restored:await anchor()};
   await click('.ws-artist',350);await expect('.ws-artist-text');
   assert.equal(await view(()=>document.querySelector('.ws-artist-text').value),'海风与薄雾');
   assert.equal(await view(()=>document.querySelector('.iris-chat-layer .ws-mini[hidden] .ws-artist img.role-face')?.naturalWidth),192);
   assert(await view(()=>document.activeElement===document.querySelector('.ws-artist-text')&&document.querySelectorAll('.ws-studio').length===1));
   await type('');await click('.ws-fold');
   await click('[data-workspace-reset]');
   const motion=await view(async()=>{
     const avatar=document.querySelector('.ws-artist');
     const frame=()=>new Promise(r=>requestAnimationFrame(r));
     const phases=[];
     for(let i=0;i<4;i++){avatar.click();await frame();phases.push(avatar.dataset.phase);}
     await new Promise(r=>setTimeout(r,350));
     const intact=avatar.dataset.phase==='collapsed'&&document.querySelectorAll('.ws-studio,.ws-area,.ws-halo-travel').length===0&&
       avatar.querySelectorAll('.role-ring .role-face').length===1;
     const reduced=document.body.classList.contains('reduce-motion');
     try{
       document.body.classList.add('reduce-motion');avatar.click();
       const enter=avatar.dataset.phase,animations=document.querySelector('.ws-studio').getAnimations().length;
       avatar.click();
       const rings=avatar.querySelector('.role-ring').getAnimations({subtree:true}).filter(a=>a.playState==='running').length;
       return {phases,intact,enter,animations,rings,exit:avatar.dataset.phase};
     }finally{if(!reduced)document.body.classList.remove('reduce-motion');}
   });
   assert(motion.intact&&motion.enter==='expanded'&&motion.animations===0&&motion.exit==='collapsed',JSON.stringify(motion));
   assert.equal(motion.rings,0);
   return {opening,folded,team,sampleBackdrops,sizeWide,ready,frame,smart,code,route:(await project()).scene.irisMode,invalidReferenceBlocked:true,ime:true,composition,motion,menu,growth};
  });
  // AI-CHECK: studio.assets | function | high
  await check('studio.assets',async phase=>{
   phase('空白 B1 接收文件，不展开专家，撤销后原图仍可读取');
   await click('[data-workspace-reset]');await delay(280);
   const blankDrag=await drop('.workspace-viewport',918,348,[4]);
   await expect('.ws-card');
   const blank=await wire.waitFor('B1 已持久化',async()=>{
    const s=(await project()).scene;
    return s.placements.length===1&&s.placements[0];
   },4000);
   assert.equal(blank.coordRef,'B1');assert.equal(blank.domainId,'artist-default');assert(!await query('.ws-studio'));
   const originalHash=sha(Buffer.from(images[4],'base64'));
   const importedFile=(await project()).scene.artifacts[blank.artifactId].versions[0].file;
   assert.equal(importedFile.split('.')[0],originalHash);
   const b1=await picture();
   phase('单张存档缺词时保留表单，不写空角色');
   await cardAction('.ws-card[data-placement]','存档');await expect('.ws-submenu');
   await click('.ws-submenu button',180);await expect('.ws-cast-save');
   await wire.waitFor('角色存档表单展开后保存按钮可点击',()=>view(()=>{
     const el=document.querySelector('.ws-cast-save'),panel=el?.closest('.ws-cast-editor');
     if(!panel||panel.getAnimations({subtree:true}).some(a=>a.effect?.target?.contains(el)&&(a.pending||a.playState==='running')))return false;
     const b=el.getBoundingClientRect();
     return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   }),4000);
   await click('.ws-cast-save',120);
   assert(await view(()=>document.querySelector('.ws-cast-sheet .ws-library-error').textContent.includes('补充')));
   await click('.ws-cast-editor .ws-cast-foot button:first-child',160);
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));
   phase('只允许复制，外部替换剪贴板后优先粘贴新图');
   await key('x',{ctrlKey:true});await delay(100);
   assert(!await query('.ws-card.is-cut'));assert.equal(clipboard.length,0);
   await key('c',{ctrlKey:true});await wire.waitFor('复制首张图片',()=>clipboard.length===1,3100);
   assert.equal(clipboard[0][0].placementId,blank.placementId);
   const asset=(await project()).scene.artifacts[blank.artifactId].versions[0];
   external={...asset,name:'外部截图.png'};sequence++;
   await key('v',{ctrlKey:true});
   await wire.waitFor('首次粘贴新内容',()=>view(()=>document.querySelectorAll('.ws-card').length===2&&!document.querySelector('.ws-card.is-cut')&&document.querySelector('.ws-card.is-selected')?.getAttribute('aria-label').includes('外部截图')),3200);
   external=null;assert.equal(externalReads,1);
   await key('z',{ctrlKey:true});
   await wire.waitFor('单步撤销保留原始 B1',async()=>{
    const s=(await project()).scene;
    return s.placements.length===1&&s.placements[0].placementId===blank.placementId;
   },3900);

   phase('右键移出只改画布，撤销能找回原件');
   await cardAction('.ws-card[data-placement]','移除');
   await wire.waitFor('只移出摆放并保留文件',async()=>{
    const s=(await project()).scene;
    return !s.placements.length&&s.artifacts[blank.artifactId].versions[0].file===importedFile;
   },3900);
   const restored=await original({action:'preview',file:importedFile,projectId,full:true});
   assert.equal(sha(Buffer.from(restored.value.url.split(',')[1],'base64')),originalHash);
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));
   await key('z',{ctrlKey:true});await expect('.ws-card[data-placement="'+blank.placementId+'"]');
   await key('z',{ctrlKey:true});await wire.waitFor('撤销后回到空画布',async()=>!await query('.ws-card'),4000);
   phase('绘图头像拖入与原图校验');
   const artistDrag=await drop('.ws-artist',0,0,[0,1]);
   await expect('.ws-card:nth-of-type(2)');
   await wire.waitFor('原图预览',()=>view(()=>document.querySelectorAll('.ws-card img').length===2&&Array.from(document.querySelectorAll('.ws-card img')).every(i=>i.naturalWidth>0)),4200);
   const hashes=images.slice(0,2).map(img=>sha(Buffer.from(img,'base64')));
   assert.deepEqual(records.filter(r=>r.action==='import').map(r=>r.sha),[originalHash,...hashes]);
   assert.equal(requests.length,0);
   const labels=await view(()=>[...document.querySelectorAll('.ws-card')].map(n=>({
    name:n.querySelector('img')?.alt,
    serial:n.querySelector('.ws-serial')?.textContent,
    dimensions:n.querySelector('img').naturalWidth+'×'+n.querySelector('img').naturalHeight,
    badges:['.ws-serial','.ws-rate'].every(sel=>n.querySelector(sel).checkVisibility({checkOpacity:true})),
    ports:n.querySelectorAll('.ws-link-port').length
   })));
   assert.deepEqual(labels.map(c=>c.name),['封面 样张.png','封面 样张.png']);
   const serials=labels.map(c=>c.serial?.match(/^A-(\d{3,})$/)?.[1]);
   assert(serials.every(Boolean)&&new Set(serials).size===2);
   assert(labels.every(c=>/\d+×\d+/.test(c.dimensions)));
   assert(labels.every(c=>c.badges&&c.ports===2));
   artistDrag.cards=labels;
   phase('作品属于整张画布，折叠对话保持摆放和引用');
   assert(!await query('.ws-studio'));await click('.ws-artist',380);await expect('.ws-artist-text');
   const paper=()=>view(()=>{
     const world=document.querySelector('.workspace-world'),chat=document.querySelector('.ws-studio').getBoundingClientRect();
     return Array.from(world.querySelectorAll('.ws-card[data-placement]'),card=>{
       const rect=card.getBoundingClientRect();
       return {id:card.dataset.placement,direct:card.parentElement===world,gap:rect.x-chat.right,x:rect.x,y:rect.y};
     });
   });
   const unshifted=await paper();
   assert.equal(unshifted.length,2);
   const placedBefore=await wire.waitFor('两份作品已写回',async()=>{
    const p=(await project()).scene?.placements;return p?.length===2&&p;
   },4200);
   await click('.ws-fold');assert.equal(await view(()=>document.querySelectorAll('.ws-card img').length),2);
   await click('.ws-artist',350);const shifted=await paper();
   assert.deepEqual(shifted,unshifted);assert(shifted.every(row=>row.direct));
   assert.deepEqual((await project()).scene.placements,placedBefore);
   artistDrag.world={unshifted,shifted};
   phase('对话独立滚动，图片及容器保留局部缩放');
   const sample=()=>view(()=>{
    const width=s=>document.querySelector(s).getBoundingClientRect().width;
    const card=document.querySelector('.ws-card[data-placement]');
    return {dock:width('.ws-studio'),card:width('.ws-card[data-placement]'),focus:card.hasAttribute('data-canvas-focus')?'image':'',
     camera:new DOMMatrixReadOnly(document.querySelector('.workspace-world').style.transform).a};
   });
   const wheelAt=async(selector,dy)=>{
    await call({op:'scroll',selector,dy,ms:320});return sample();
   };
   const img='.ws-card[data-placement="'+unshifted[0].id+'"]';
   const startFocus=await sample(),overInput=await wheelAt('.ws-artist-text',62);
   assert(overInput.camera===startFocus.camera,JSON.stringify({startFocus,overInput}));
   await wheelAt('.ws-artist-text',-62);
   // Opening a full conversation preserves the camera, so the original
   // artwork may be behind the reader. Explicitly fit before manipulating it.
   await returnToIris();
   const fitFocus=await sample();
   assert(Math.abs(fitFocus.dock-startFocus.dock)<1);
   assert(await view(()=>[...document.querySelectorAll('.ws-card[data-placement]')].every(node=>{
     const b=node.getBoundingClientRect(),reader=document.querySelector('.ws-studio').getBoundingClientRect();
     return (b.right<=reader.left||b.left>=reader.right)&&node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   })),'全览后两张图片应在阅读列之外并可直接操作');
   const overImage=await wheelAt(img,56);
   assert(overImage.camera<fitFocus.camera,JSON.stringify({fitFocus,overImage}));
   await wheelAt(img,-56);
   await click(img,150);
   const detail=await wheelAt(img,75);
   assert(detail.focus==='image'&&detail.card<fitFocus.card-5&&Math.abs(detail.dock-startFocus.dock)<1,JSON.stringify({detail,fitFocus}));
   await corner();await click('.ws-nav .canvas-zoom button:last-child',180);
   const plus=await sample();
   assert(plus.focus==='image'&&plus.camera===detail.camera&&Math.abs(plus.card/detail.card-1.25)<.01,JSON.stringify({detail,plus}));
   await click('.ws-nav .canvas-zoom button:first-child',180);
   const minus=await sample();
   assert(minus.focus==='image'&&Math.abs(minus.card-detail.card)<1&&minus.camera===detail.camera);
   await wheelAt(img,-75);await click(img,130);assert.equal((await sample()).focus,'');
   assert.deepEqual((await project()).scene.placements,placedBefore);
   artistDrag.wheel={startFocus,fitFocus,overInput,overImage,detail,plus,minus};
   assert.equal(await view(()=>document.querySelectorAll('.ws-card.is-selected').length),1);
   assert.equal(await view(()=>document.querySelectorAll('.ws-card[data-placement]').length),2);
   const imported=await picture();
   phase('容器已表达图片归属，内部不重复连线');
   const secondNode='.ws-card[data-placement="'+unshifted[1].id+'"]';
   await view(sel=>document.querySelector(sel+' .ws-link-port[data-side="right"]').click(),img);
   await click(secondNode);
   await wire.waitFor('同容器提示',async()=>(await diagnostics()).note?.includes('同一容器'),2500);
   assert(!await query('.ws-wire'));
   assert.equal((await project()).scene.links?.length||0,0);
   phase('多图自动建立常展开图片容器，支持地图、独立缩放与撤销');
   await expect('.ws-folder.is-open');
   const contained=await project();
   assert.equal(contained.scene.folders.length,1);
   assert.deepEqual(contained.scene.folders[0].ids,placedBefore.map(p=>p.placementId));
   // The container owns pointer capture, including clicks in the title and central gutter.
   await click('.ws-folder',160);
   await expect('.ws-folder[data-canvas-focus]');
   const localGroup=await wheelAt(img,65);
   assert(localGroup.card<fitFocus.card-5&&Math.abs(localGroup.dock-startFocus.dock)<1,JSON.stringify(localGroup));
   await wheelAt(img,-65);
   await click('.ws-folder',160);
   assert.equal(await view(()=>document.querySelectorAll('.ws-card[data-placement]').length),2);
   assert(await view(()=>document.querySelector('.ws-map-button')?.nextElementSibling?.matches('.ws-find')),'画布地图应邻接编号查找');
   await corner();await click('.ws-map-button');await expect('.ws-map:not([hidden]) canvas');
   const overview=await picture();
   const origin=await view(()=>{
     const rect=document.querySelector('.ws-map canvas').getBoundingClientRect();
     return {x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2),
       transform:document.querySelector('.workspace-world').style.transform};
   });
   const dragMap=(type,x=0,y=0)=>home.sendInputEvent({type,x:origin.x+x,y:origin.y+y,button:'left',clickCount:1,
      modifiers:type==='mouseUp'?[]:['leftButtonDown']});
   dragMap('mouseMove');dragMap('mouseDown');dragMap('mouseMove',22,8);dragMap('mouseUp',22,8);
   await delay(250);
   const mapTransform=()=>view(()=>document.querySelector('.workspace-world').style.transform);
   assert.notEqual(await mapTransform(),origin.transform);
   await wire.waitFor('地图拖动后角落工具栏已收起',()=>view(()=>
     getComputedStyle(document.querySelector('.ws-map-button')).pointerEvents==='none'),3000);
   await click('.ws-map-close');
   assert(await view(()=>document.querySelector('.ws-map').hidden&&document.activeElement===document.querySelector('.workspace-viewport')));
   await key('ArrowLeft',{altKey:true});await delay(330);
   assert.equal(await mapTransform(),origin.transform);
   assert.deepEqual((await project()).scene.placements,placedBefore);
   assert(!await query('.ws-container-tools')&&!await query('.ws-folder .ws-rate'));
   const grid=()=>view(()=>{
     const f=document.querySelector('.ws-folder').getBoundingClientRect();
     const children=[...document.querySelectorAll('.ws-card[data-member]')].map(el=>el.getBoundingClientRect());
     return {width:f.width,height:f.height,tile:children[0].width,fits:children.every(c=>c.left>=f.left-1&&c.right<=f.right+1&&c.top>=f.top-1&&c.bottom<=f.bottom+1)};
   });
   const chrome=()=>view(()=>{
     const frame=document.querySelector('.ws-folder'),r=frame.getBoundingClientRect();
     const title=frame.querySelector('.ws-folder-title').getBoundingClientRect();
     const button=frame.querySelector('.ws-folder-menu'),menu=button.getBoundingClientRect();
     const top=frame.clientTop*r.width/frame.offsetWidth;
     const aligned=Math.abs(title.top-r.top-top)<1&&title.height<=32.5&&menu.top>=title.top-.5&&menu.bottom<=title.bottom+.5;
     const menuHit=button.contains(document.elementFromPoint(menu.x+menu.width/2,menu.y+menu.height/2));
     const corner=frame.querySelector('.ws-folder-grip[data-axis=both]'),grip=corner.getBoundingClientRect();
     const hit=corner.contains(document.elementFromPoint(grip.x+grip.width/2,grip.y+grip.height/2));
     return {width:r.width,grip:grip.width,gripHeight:grip.height,hit,number:frame.querySelector('.ws-container-number').getBoundingClientRect().height,
       fits:aligned&&menuHit&&menu.right<=r.right&&menu.left>=r.left&&menu.bottom<=r.bottom};
   });
   const initialChrome=await chrome();
   // At normal container sizes the corner grip stays 24 CSS pixels on both axes.
   const validChrome=c=>c.fits&&c.hit&&Math.abs(c.grip-24)<1&&Math.abs(c.gripHeight-24)<1;
   assert(validChrome(initialChrome),JSON.stringify(initialChrome));
   const was=await grid();
   await view(()=>document.querySelector('.ws-folder-grip').focus());
   await key('ArrowRight',{shiftKey:true});await delay(180);
   const now=await grid();
   assert(now.fits&&now.width>was.width&&Math.abs(now.height-was.height)<1,JSON.stringify({was,now}));
   await wire.waitFor('容器尺寸写回',async()=>!!(await project()).scene.folders[0].size,3300);
   await key('Home');await delay(240);
   phase('真实拖动右边只改宽度，拖动下边只改高度');
   for(const axis of ['x','y']){
     const start=await grid();
     const tip=await view(axis=>{
       const el=document.querySelector('.ws-folder-grip[data-axis="'+axis+'"]'),r=el.getBoundingClientRect();
       const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
       if(!el.contains(document.elementFromPoint(x,y)))throw Error('侧边手柄被遮挡 '+axis);
       return {x,y};
     },axis);
     for(const [type,t] of [['mouseMove',0],['mouseDown',0],['mouseMove',.5],['mouseMove',1],['mouseUp',1]]){
       home.sendInputEvent({type,x:tip.x+64*t,y:tip.y+50*t,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
       await delay(55);
     }
     await delay(185);
     const end=await grid(),dx=end.width-start.width,dy=end.height-start.height;
     assert(end.fits&&(axis==='x'?dx>12&&Math.abs(dy)<1:dy>12&&Math.abs(dx)<1),JSON.stringify({axis,start,end}));
     artistDrag[axis]={start,end,shot:await picture()};
     await view(()=>document.querySelector('.ws-folder-grip').focus());await key('Home');await delay(230);
   }
   const grip=await view(()=>{
     const n=document.querySelector('.ws-folder-grip[data-axis=both]'),r=n.getBoundingClientRect();
     if(!n.contains(document.elementFromPoint(r.right-10,r.bottom-10)))throw Error('缩放手柄被遮挡');
     return {x:Math.round(r.right-10),y:Math.round(r.bottom-10)};
   });
   for(const [type,t] of [['mouseMove',0],['mouseDown',0],['mouseMove',.5],['mouseMove',1],['mouseUp',1]]){
     home.sendInputEvent({type,x:grip.x+90*t,y:grip.y+42*t,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
     await delay(54);
   }
   const released=await grid();
   await delay(230);
   const resized=await grid();
   assert(Math.abs(released.tile-resized.tile)<1&&Math.abs(released.width-resized.width)<1,
     '松手后不重播旧布局 '+JSON.stringify({released,resized}));
   artistDrag.changes={was,released,resized};
   assert(resized.fits&&resized.width>was.width&&resized.tile>was.tile,JSON.stringify({was,resized}));
   artistDrag.resized=await picture();
   await view(()=>document.querySelector('.ws-folder-grip').focus());
   await key('Home');await delay(240);
   await view(()=>document.querySelector('.ws-folder-title').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})));
   await clickLabel('.ws-menu button','重命名');
   await expect('.ws-name');await view(()=>{const n=document.querySelector('.ws-name');n.value='封面';n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));});
   await expect('.ws-folder');assert(await view(()=>document.querySelector('.ws-folder').textContent.includes('2 张')));
   const container=await picture();
   phase('按容器编号移除整组，单张恢复后再恢复剩余成员');
   const beforeBin=(await project()).scene,oldGroup=beforeBin.folders[0];
   const binCode='C-'+String(oldGroup.serial).padStart(3,'0');
   await view(()=>document.querySelector('.ws-folder-title').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})));
   await clickLabel('.ws-container-menu button','移除整组');
   await wire.waitFor('整组进入回收站',async()=>{const s=(await project()).scene;return !s.folders.length&&s.bin?.length===2;},4300);
   const heading='.ws-bin-group[data-number="'+binCode+'"]';
   await corner();await click('.ws-recycle');await expect(heading);
   assert(await view(sel=>document.querySelector(sel).textContent.includes('2 张待恢复'),heading));
   artistDrag.recycleGroup=await picture();
   const restoreCode='A-'+String(beforeBin.placements.find(p=>p.placementId===oldGroup.ids[0]).serial).padStart(3,'0');
   await click('.ws-bin-card .ws-primary[aria-label="恢复图片 '+restoreCode+'"]');
   await wire.waitFor('单图与原容器同时回到画布',async()=>{
     const s=(await project()).scene;return s.folders[0]?.containerId===oldGroup.containerId&&s.bin.length===1;
   },4000);
   await delay(350);await corner();await click('.ws-recycle');await expect(heading);
   assert(await view(sel=>document.querySelector(sel).textContent.includes('1 张待恢复'),heading));
   await click(heading+' .ws-bin-restore');
   const afterBin=await wire.waitFor('只恢复剩余成员，编号顺序与连线不变',async()=>{
     const s=(await project()).scene;return s.folders[0]?.ids.length===2&&!s.bin.length&&s;
   },4000);
   assert.deepEqual(afterBin.folders[0].ids,oldGroup.ids);
   assert.equal(afterBin.folders[0].serial,oldGroup.serial);
   assert.deepEqual(afterBin.links,beforeBin.links);
   await delay(500);
   const focusedChrome=await chrome();
   assert(validChrome(focusedChrome)&&Math.abs(focusedChrome.grip-initialChrome.grip)<1&&
     Math.abs(focusedChrome.number-initialChrome.number)<1,JSON.stringify({initialChrome,focusedChrome}));
   artistDrag.chrome={initialChrome,focusedChrome};
   assert((await diagnostics()).note?.includes('已恢复 '+binCode));
   artistDrag.afterBin=await picture();
   assert(await view(()=>document.activeElement===document.querySelector('.workspace-viewport')),'恢复后把键盘焦点交还画布');
   phase('恢复后解散容器，直接按 Ctrl+Z 撤销解散');
   await view(()=>document.querySelector('.ws-folder-title').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})));
   await clickLabel('.ws-menu button','解散图片容器');assert(!await query('.ws-folder'));
   phase('移出容器后仍可连线、撤销、重做和断开');
   await view(([a,b])=>{
     document.querySelector(a+' .ws-link-port[data-side="right"]').click();
     document.querySelector(b+' .ws-link-port[data-side="left"]').click();
   },[img,secondNode]);
   await expect('.ws-wire .ws-wire-line');
   const linked=await wire.waitFor('连线入档',async()=>(await project()).scene.links?.[0],3400);
   assert.deepEqual(linked,{from:unshifted[0].id,to:unshifted[1].id,fromSide:'right',toSide:'left'});
   artistDrag.cable=await picture();
   await key('z',{ctrlKey:true});await delay(200);assert(!await query('.ws-wire'));
   await key('y',{ctrlKey:true});await expect('.ws-wire');
   await view(()=>document.querySelector('.ws-wire-hit').dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:510,clientY:302})));
   await clickLabel('.ws-menu button','断开连线');await delay(150);assert(!await query('.ws-wire'));
   // Return to the original group, undoing disconnect, connect, then dissolve.
   await key('z',{ctrlKey:true});await expect('.ws-wire');
   await key('z',{ctrlKey:true});await delay(200);assert(!await query('.ws-wire'));
   await key('z',{ctrlKey:true});await expect('.ws-folder');
   await expect('.ws-folder.is-open');
   phase('Iris 移走已引用的容器，解除引用后按同一个 C 编号恢复所有图片');
   await type('@'+restoreCode);await expect('.ws-search button');await key('Enter');await expect('.ws-ref img');
   for(const verb of ['移除','恢复']){
     const text='工具验收：'+verb+'容器 '+binCode;
     await type(text);await expect('.ws-send-row .ws-primary:enabled');await click('.ws-send-row .ws-primary');
     const s=await wire.waitFor('Iris 已按原编号'+verb+'容器',async()=>{
       const data=(await project()).scene,last=data.irisTurns?.at(-1);
       if(last?.prompt===text&&last.state==='failed')throw Error(last.reply);
       return last?.prompt===text&&last.state==='answered'&&last.reply?.includes(binCode)&&data;
     },9000);
     assert.deepEqual(irisRequests.at(-1).names,['iris_canvas']);
     assert(!s.reference&&!await query('.ws-ref img'));assert.equal(requests.length,0);
     if(verb==='移除'){
       assert.equal(s.folders.length,0);assert.equal(s.bin.length,2);
     }else{
       assert.equal(s.bin.length,0);assert.equal(s.folders[0].serial,oldGroup.serial);
       assert.deepEqual(s.folders[0].ids,oldGroup.ids);
     }
   }
   await delay(430);
   assert(!(await diagnostics()).note?.includes('可撤销'),'后续操作不保留旧的撤销提示');
   artistDrag.irisRestore=await picture();
   const first='.ws-card[data-placement="'+placedBefore[0].placementId+'"]';
   await click(first);
   phase('图片容器内二次引用、组合图片和只读核验入口');
   await type('@封面');await expect('.ws-search button');
   await clickLabel('.ws-search button','2 张');
   await expect('.ws-scope');await type('@');
   const scoped=await view(()=>[...document.querySelectorAll('.ws-search button')].map(b=>b.textContent));
   assert.equal(scoped.length,3,JSON.stringify(scoped));
   await key('Enter');await type('@');await key('ArrowDown');await key('Enter');
   assert.equal(await view(()=>document.querySelectorAll('.ws-ref-item').length),2);
   await checkIris();
   assert(await view(()=>{
     const root=document.querySelector('.ws-ref').getBoundingClientRect();
     return [...document.querySelectorAll('.ws-ref-item')].every(item=>{
       const r=item.getBoundingClientRect();
       return r.top>=root.top-1&&r.bottom<=root.bottom+1&&r.right<=root.right+1&&r.left>=root.left-1;
     });
   }),'两个参考图与来源编号完整显示');
   const referencesShot=await picture();
   await click('.ws-ref-item:last-child button:last-child');
   await click('.ws-ref-item:last-child button:last-child');
   await click('.ws-scope');await type('');await checkIris();
   assert.equal(requests.length,0);
   await click(first);
   phase('右键顶栏存整个容器，在角色库建立文件夹并管理样图');
   assert(await view(()=>!!document.querySelector('.workspace-world>.ws-cast-shelf:not([hidden])')&&
    !document.querySelector('.ws-cast-launch,.ws-cast-plane')),'角色库应直接位于画布，不能有旧入口或悬浮窗');
   await view(()=>document.querySelector('.ws-folder-title').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})));
   await expect('.ws-container-menu');
   await click('.ws-container-menu [aria-haspopup=menu]',160);await expect('.ws-submenu');
   artistDrag.archiveMenu=await picture();
   await click('.ws-submenu button');await expect('.ws-cast-sheet textarea');
   assert.equal(await view(()=>document.querySelectorAll('.ws-cast-sample').length),2);
   await view(()=>{
     document.querySelector('.ws-cast-sheet input').value='澄光';
     document.querySelector('.ws-cast-sheet textarea').value='短发，深蓝色上衣';
   });
   await click('.ws-cast-sample:nth-child(2)');await click('.ws-cast-cover');
   await wire.waitFor('样图可见',()=>view(()=>document.querySelector('.ws-cast-hero img').naturalWidth>0),4500);
   artistDrag.archiveEditor=await picture();
   await click('.ws-cast-save');await expect('.ws-cast-face');
   await click('.ws-fold',320);
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));
   await key('g',{ctrlKey:true});await expect('.ws-goto:not([hidden])');
   await view(()=>document.querySelector('.ws-goto').value='角色库');await key('Enter');await delay(360);
   assert(await view(()=>{
     const shelf=document.querySelector('.ws-cast-shelf'),avatar=document.querySelector('.ws-artist');
     const r=shelf.getBoundingClientRect(),a=avatar.getBoundingClientRect();
     return (r.right<=a.left||r.left>=a.right||r.bottom<=a.top||r.top>=a.bottom)&&[shelf,avatar].every(el=>{
       const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
     });
   }),'角色库与 Iris 不重叠');
   await click('.ws-cast [aria-label="新建文件夹"]');await expect('.ws-cast-ask input');
   await view(()=>document.querySelector('.ws-cast-ask input').value='主角');
   await click('.ws-cast-ask .ws-primary');await expect('.ws-cast-empty');
   await click('.ws-cast-folder:first-child');await click('.ws-cast-face');
   await view(()=>document.querySelector('.ws-cast-sheet select').selectedIndex=1);
   await click('.ws-cast-save');await expect('.ws-cast-face');
   assert.equal(await view(()=>document.querySelector('.ws-cast-folder[aria-pressed=true] span').textContent),'主角');
   assert(await view(()=>{
     const search=document.querySelector('.ws-cast-search');
     const center=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2;};
     return Math.abs(center(search.querySelector('svg'))-center(search.querySelector('input')))<2;
   }),'搜索框与图标同一行');
   await delay(300);artistDrag.characters=await picture();
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));
   await key('ArrowLeft',{altKey:true});await delay(320);
   await click('.ws-artist',330);await expect('.ws-artist-text');
   await click(first);
   phase('卡片编号与粘贴引用');
   const menu=await cardAction(first,'复制编号');
   await wire.waitFor('编号复制到隔离文本槽',()=>coordinateCopy===labels[0].serial,2800);
   await cardAction(first,'作品信息');await expect('.ws-picture-info[open]');
   assert.equal(await view(()=>document.querySelector('.ws-picture-info .ws-card-address').textContent.split(' · ')[0]),coordinateCopy);
   await key('Escape');
   await view(text=>{
    const el=document.querySelector('.ws-artist-text');
    el.focus();el.value=text;el.setSelectionRange(text.length,text.length);
    el.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',data:text,bubbles:true}));
   },coordinateCopy);
   await expect('.ws-ref');
   assert(await view(code=>document.querySelector('.ws-ref').textContent.includes('@'+code),coordinateCopy));
   await click('.ws-ref button:last-child');
   phase('右键复制和粘贴，同源副本共享原图');
   assert.equal(await view(()=>document.querySelectorAll('.ws-card.is-selected').length),1);
   await cardAction(first,'复制');
   await wire.waitFor('右键复制成功',()=>clipboard.length===2,3500);
   await cardAction(first,'粘贴');
   const duplicate=await wire.waitFor('第三处摆放固定使用第一版',async()=>{
     const s=(await project()).scene;
     return s.placements.length===3&&s.placements[2];
   },4200);
   assert.equal(duplicate.artifactId,placedBefore[0].artifactId);
   assert.equal(duplicate.pinnedVersionId,'v1');
   assert.notEqual(duplicate.placementId,placedBefore[0].placementId);
   const copied='.ws-card[data-origin][data-placement="'+duplicate.placementId+'"]';
   phase('移出副本后从画布回收站恢复同一处摆放');
   await cardAction(copied,'移除');
   await wire.waitFor('移除已保存',async()=>!await query(copied)&&(await project()).scene.bin?.some(row=>row.card.placementId===duplicate.placementId),3500);
   await corner();await expect('.ws-recycle.has-items');await click('.ws-recycle');
   await expect('.ws-library-list .ws-primary');
   assert(await view(()=>{
     const pop=document.querySelector('.ws-recycle-pop'),trigger=document.querySelector('.ws-recycle');
     return pop&&!document.querySelector('dialog:modal')&&pop.getBoundingClientRect().bottom<trigger.getBoundingClientRect().top;
   }));
   const recycled=await picture();
   await click('.ws-recycle',190);assert(!await query('.ws-recycle-pop'));
   await click('.ws-recycle',220);await expect('.ws-library-list .ws-primary');
   await click('.ws-library-list .ws-primary');
   await wire.waitFor('恢复原摆放',async()=>await query(copied)&&!(await project()).scene.bin.length,3500);
   await delay(460);
   assert(await view(selectors=>selectors.every(selector=>{
     const r=document.querySelector(selector).getBoundingClientRect();
     return r.left>=document.querySelector('.ws-studio').getBoundingClientRect().right&&
       r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
   }),[first,copied]),'恢复副本后，原图与副本都在对话旁可见');
   assert((await diagnostics()).note?.includes('已恢复 A-'));
   artistDrag.copyPair=await picture();
   phase('隔离模拟保存失败后保留摆放，再删除副本且不回收共享文件');
   const outcomes=[];
   for(const fail of [true,false]){
    const originalFolder=(await project()).scene.folders[0];
    let release;
    trashGuard={fail,id:duplicate.placementId,asset:duplicate.artifactId,ready:new Promise(resolve=>{release=resolve;})};
    try{
     await cardAction(copied,'删除');
     await wire.waitFor('已提交且尚未写回',()=>trashGuard.seen,4800);
     assert(await query(copied));
     assert.deepEqual((await project()).scene.folders[0].ids,originalFolder.ids);
    }finally{release();}
    if(fail){
     await wire.waitFor('失败提示且副本仍保留',async()=>(await diagnostics()).note?.includes('ENOSPC')&&await query(copied),4200);
    }else{
     await wire.waitFor('仅删除副本',async()=>trashGuard.shared&&!await query(copied),4500);
    }
    const scene=(await project()).scene;
    assert.deepEqual(scene.folders[0].ids,originalFolder.ids);
    assert.equal(scene.placements.length,fail?3:2);
    const file=scene.artifacts[duplicate.artifactId].versions[0].file;
    const bytes=await original({action:'preview',projectId,file,full:true});
    assert.equal(sha(Buffer.from(bytes.value.url.split(',')[1],'base64')),hashes[0]);
    outcomes.push({fail,placements:scene.placements.length,shared:trashGuard.shared});
    trashGuard=null;
   }
   phase('按编号定位并粘贴，固定到复制时的图片版本');
   await click(first);
   await key('c',{ctrlKey:true});
   await wire.waitFor('复制完成',()=>clipboard.length===3,4000);
   await key('g',{ctrlKey:true});await expect('.ws-goto');
   await view(code=>document.querySelector('.ws-goto').value=code,labels[0].serial);await key('Enter');await delay(330);
   await key('v',{ctrlKey:true});await delay(500);
   const result=await project();
   assert.equal(result.scene.placements.length,3,JSON.stringify(await diagnostics()));
   const pasted=result.scene.placements[2];assert(pasted.serial&&!serials.map(Number).includes(pasted.serial));assert.equal(pasted.pinnedVersionId,'v1');
   await key('ArrowLeft',{altKey:true});await delay(320);
   phase('精确编号、全角输入与无匹配时不发送');
   await type('@A-'+Number(serials[0]));await expect('.ws-search button');await key('Enter');await expect('.ws-ref');
   assert(await view(code=>document.querySelector('.ws-ref').textContent.includes(code),labels[0].serial));
   assert.equal(requests.length,0);await click('.ws-ref button:last-child');
   await type('＠A-9999');await expect('.ws-search');await key('Enter');assert.equal(requests.length,0);
   await type('＠'+labels[0].serial);await expect('.ws-search button');
   assert.equal(await view(()=>document.querySelectorAll('.ws-search button').length),1);
   await key('Enter');await expect('.ws-ref');
   phase('型号分类不锁定改图，切换模型保留图片与草稿');
   await click('.ws-model');await clickLabel('.ws-model-option','dall-e-3');
   await type('草稿应在切换前后保留');await expect('.ws-send-row .ws-primary:enabled');
   assert(await view(()=>document.querySelector('.ws-ref img').isConnected));
   await wire.waitFor('手选模型已写回',async()=>(await project()).scene.model?.model_id==='dall-e-3',3000);
   assert.equal(requests.length,0);
   await click('.ws-model');await clickLabel('.ws-model-option','image-model');await expect('.ws-send-row .ws-primary:enabled');
   assert.equal(await view(()=>document.querySelector('.ws-artist-text').value),'草稿应在切换前后保留');
   await type('');await click('.ws-ref button:last-child');
   await type('@封面');await expect('.ws-search button');await key('ArrowDown');await key('Enter');await expect('.ws-ref');
   const reference=await view(()=>document.querySelector('.ws-ref').textContent);
   return {b1,blankDrag,artistDrag,originalHash,imported,container,overview,localGroup,referencesShot,recycled,hashes,reference,paste:pasted.serial,coordinateCopy,
    externalReads,clipboard:'probe-only',menu,dismissUndo:blank.placementId,sharedDeletion:outcomes,paid:requests.length};
  });
  // AI-CHECK: studio.orders | chain | blocking
  await check('studio.orders',async phase=>{
   const send=async text=>{
     await type(text);await expect('.ws-send-row .ws-primary:enabled','已选择可编辑模型');
     await view(()=>{const b=document.querySelector('.ws-send-row .ws-primary');b.click();b.click();});
   };
   phase('连续点击只发单一次，收起仍然完成');
   // The compact avatar is hidden while the conversation is expanded.
   // Keep only this loopback response pending until we observe it folded.
   let releaseOrder,working;
   firstOrderGate=new Promise(resolve=>{releaseOrder=resolve;});
   try{
    await send('把山峰改成远景');
    await wire.waitFor('首单到达本地图片服务',()=>requests.length>0,8000);
    assert.equal(requests.length,1);
    await click('.ws-fold');await expect('.ws-artist[data-state=active]');
    working=await picture();
    assert.equal(requests.length,1);
   }finally{releaseOrder();firstOrderGate=null;}
   await expect('.ws-artist[data-state=ready]','收起后收到图');
   assert.equal(requests.length,1);
   await click('.ws-artist');
   const second='.ws-card.ws-stack:not([data-origin])[data-version="v2"]';
   await expect(second);
   await click('.ws-model');await expect('.ws-model-option[data-capability=used]');
   assert.equal(await view(()=>document.querySelectorAll('.ws-model-option[data-capability=used]').length),1);
   await key('Escape');
   await cardAction(second,'@ 引用图片');
   await expect('.ws-ref');
   assert(await view(()=>document.querySelector('.ws-ref').textContent.includes('v2')));
   phase('Iris 再次按当前版本调用改图，Code 不参与投单');
   await send('保留群山，调暗天空');
   await wire.waitFor('重绘两次只有一张 v3',()=>view(sel=>document.querySelectorAll(sel).length===1,master),5500)
       .catch(async()=>{throw Error(JSON.stringify(await diagnostics()));});
   const v3=await picture();
   phase('独立生成的占位卡不避让自己的工作区，完成后原位呈现');
   await click('.ws-ref button:last-child');
   let releaseThird,pending;
   thirdOrderGate=new Promise(resolve=>{releaseThird=resolve;});
   try{
    await send('画一张蓝紫色天空中的斜月');
    await wire.waitFor('独立生成请求到达本地服务',()=>requests.length>=3,8000);
    assert.equal(requests[2].edit,false);
    pending=await wire.waitFor('工作区内的占位',()=>view(()=>{
     const node=document.querySelector('.ws-queue');
     if(!node)return;
     const area=document.querySelector('.workspace-viewport');
     if(area.querySelector('.workspace-world[data-scaling]')||area.getAnimations().some(a=>a.playState==='running'))return;
     const a=node.getBoundingClientRect(),r=area.getBoundingClientRect();
     const dock=document.querySelector('.ws-studio').getBoundingClientRect();
     return {left:a.x,top:a.y,inside:a.x>=r.x&&a.y>=r.y&&a.right<=r.right+1&&a.bottom<=r.bottom+1,
       visible:a.left>dock.right&&a.right<=innerWidth+1&&a.bottom<=innerHeight};
    }),3000);
    assert(pending.inside&&pending.visible,JSON.stringify(pending));
    pending.shot=await picture();
   }finally{releaseThird();thirdOrderGate=null;}
   await wire.waitFor('独立生成',()=>view(()=>document.querySelectorAll('.ws-receipt[data-state=completed]').length===3),6000)
       .catch(async()=>{throw Error(JSON.stringify(await diagnostics()));});
   const data=await wire.waitFor('三张交付和落点均已存档',async()=>{
    const saved=await project();
    return saved.jobs.length===3&&saved.jobs.every(j=>j.output&&saved.scene.placed[j.id])&&saved;
   },6000);
   const versions=Object.values(data.scene.artifacts).find(a=>a.versions.length===3)?.versions;
   phase('中枢按原项目、原订单和原图核对交付');
   const delivery=(await original({action:'orderActivity'})).value;
   const proof=delivery.delivery;
   assert.equal(delivery.projectId,data.current);
   assert.equal(proof?.stage,'reopened',JSON.stringify(proof));
   assert.equal(proof.iris,true);
   // Exercise the desktop adapter and the same contract used by task tracing.
   // This fixture stays isolated, never promoted to daily usage.
   const {createOrderFeed,workspaceOperation}=await import('./order-telemetry.mjs');
   const {operationFlow}=await import('../../核心/OS/Client/Desktop/ui/operation-evidence.mjs');
   let operation;
   const feed=createOrderFeed(async()=>delivery,orders=>{operation=workspaceOperation(orders);});
   try{await feed.start();}finally{feed.stop();}
   assert.equal(operationFlow(operation)?.state,'observed','原订单重开后中枢未取得完整读回证据');
   const savedJob=data.jobs.find(j=>j.id===proof.id),placed=data.scene.placed[proof.id];
   const deliveredVersion=data.scene.artifacts[placed.artifactId].versions.find(v=>v.versionId===placed.versionId);
   assert.equal(deliveredVersion.requestId,proof.id);
   assert.equal(savedJob.output.sha256,deliveredVersion.sha256);
   assert(!JSON.stringify(delivery).includes(savedJob.output.sha256));
   assert(await view(id=>[...document.querySelectorAll('.ws-card[data-placement]')].some(n=>n.dataset.placement===id&&n.checkVisibility()),placed.placementId));
   // Separate the two canvas-only turns from the three image receipts.
   const management=await view(()=>[...document.querySelectorAll('.ws-receipt[data-state=answered]')].map(r=>r.textContent));
   assert.equal(management.length,2);assert.match(management[0],/回收站/);assert.match(management[1],/已恢复/);
   const sources=await view(()=>[...document.querySelectorAll('.ws-receipt[data-state=completed]')].map(row=>({
     id:row.dataset.job,model:row.querySelector('.ws-order-model')?.firstChild?.textContent,
   })));
   assert.equal(sources.length,3);
   const authors=await view(()=>[...document.querySelectorAll('.ws-log .chat-entry.user .chat-name')].map(n=>n.textContent));
   assert.equal(authors.length,management.length+sources.length);assert(authors.every(name=>name.trim()&&name!=='构思'));
   for(const {id,model} of sources)assert.equal(model,data.jobs.find(j=>j.id===id).model.model_id);
   await view(()=>[...document.querySelectorAll('.ws-job-more')].at(-1).click());
   await expect('.ws-menu .ws-request');
   const counters=await view(()=>document.querySelector('.ws-menu .ws-request').textContent);
   assert.match(counters,/输入 7 +输出 12/);
   await key('Escape');await delay(120);
   assert.equal(versions?.length,3);
   assert.equal(await view(()=>document.querySelectorAll('.ws-receipt .ws-order-model time').length),3);
   const displayed=await view(()=>{
     const control=document.querySelector('.ws-card.ws-stack:not([data-origin])[data-version="v3"] .ws-info'),node=control.closest('.ws-card');
     control.click();return {placement:node.dataset.placement,version:node.dataset.version};
   });
   const placement=data.scene.placements.find(p=>p.placementId===displayed.placement);
   const prompt=data.scene.artifacts[placement.artifactId].versions.find(v=>v.versionId===displayed.version).prompt;
   assert(prompt);
   await expect('.ws-picture-info[open] .ws-info-prompt');
   assert.equal(await view(()=>document.querySelector('.ws-picture-info .ws-info-prompt').textContent),prompt);
   assert.match(await view(()=>document.querySelector('.ws-picture-info .ws-dimensions').textContent),/px.*(KB|MB)/);
   await click('.ws-picture-info .ws-primary',140);assert.equal(coordinateCopy,prompt);
   const promptShot=await picture();
   await key('Escape');await wire.waitFor('关闭原始提示词',async()=>!await query('.ws-prompt-panel'),2000);
   await cardAction(master,'存档');await expect('.ws-submenu');await click('.ws-submenu button');
   await expect('.ws-cast-sheet textarea');
   assert.equal(await view(()=>document.querySelector('.ws-cast-sheet textarea').value),prompt);
   assert.equal(await view(()=>document.querySelectorAll('.ws-cast-sample').length),1);
   await click('.ws-cast-editor .ws-cast-foot button:first-child');
   assert.equal(versions[1].parentVersionId,'v1');assert.equal(versions[2].parentVersionId,'v2');
   assert.equal(data.scene.placements[2].activeVersionId,'v1');
   assert.deepEqual(requests.map(r=>r.edit),[true,true,false]);
   assert.equal(records.filter(r=>r.action==='iris_turn').length,5);
   assert.equal(irisRequests.filter(r=>!r.autoReview).length,5);
   assert.equal(irisRequests.filter(r=>r.draw).length,3);
   assert(await view(()=>[...document.querySelectorAll('.ws-receipt')].every(r=>(r.dataset.state==='reviewed'?r.matches('.shared-chat-messages > .chat-entry.eyra'):r.matches('.shared-chat-messages > .chat-entry.user + .chat-entry.eyra'))&&r.querySelector('.chat-main .chat-text')&&r.querySelector('.role-ring'))));
   assert.equal(new Set(data.jobs.map(j=>j.id)).size,3);
   const newCard=data.jobs.find(j=>!j.reference);
   pending.drift=await view(({id,x,y})=>{
    const node=Array.from(document.querySelectorAll('.ws-card')).find(n=>n.dataset.placement===id);
    const a=node.getBoundingClientRect();
    return Math.hypot(a.x-x,a.y-y);
   },{id:newCard.placementId,x:pending.left,y:pending.top});
   assert(pending.drift<=1,JSON.stringify(pending));
   return {provider:'loopback',delivery:proof.stage,iris:proof.iris,working,v3,pending,sources,promptShot,irisRequests,requests,receipts:data.jobs.map(j=>({id:j.id,state:j.state,output:j.output?.sha256}))};
  });
  // AI-CHECK: studio.viewer | visual | high
  await check('studio.viewer',async phase=>{
   phase('只给当前图片打分和写评价，撤销与重做保持版本归属');
   await click(master);
   const heart=await view(sel=>{
     const r=document.querySelector(sel).getBoundingClientRect();
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
   },master);
   await call({op:'hover',...heart,ms:220});await expect(master+' .ws-card-tools .ws-rate');
   const buttons=await view(sel=>[...document.querySelectorAll(sel+' .ws-card-tools button')].map(b=>({
     name:b.className,icon:!!b.querySelector('svg'),label:b.getAttribute('aria-label')
   })),master);
   assert.deepEqual(buttons.slice(0,5).map(b=>b.name),['ws-serial','ws-rate','ws-info','ws-link-port','ws-link-port']);
   assert(buttons.slice(1,3).every(b=>b.icon&&b.label));
   assert(!await query('.ws-dismiss-card'));
   await click(master+' .ws-rate');await expect('dialog.ws-feedback-editor[open]');
   const validated=await view(()=>({
     fields:document.querySelectorAll('.ws-feedback-editor input,.ws-feedback-editor textarea').length,
     canSave:!document.querySelector('.ws-feedback-actions button').disabled
   }));
   assert.deepEqual(validated,{fields:1,canSave:false});
   assert.equal(await view(()=>document.querySelectorAll('.ws-feedback-editor').length),1);
   await expect('textarea.ws-feedback-entry');
   await clickLabel('.ws-grades button','SR');
   const grades=await view(()=>[...document.querySelectorAll('.ws-grades button')].map(b=>({
     label:b.textContent,full:b.scrollWidth<=b.clientWidth,selected:b.getAttribute('aria-pressed')==='true'
   })));
   assert.deepEqual(grades,['C','B','A','S','SR','SSR'].map(label=>({label,full:true,selected:label==='SR'})));
   await delay(180);
   const opinion=await picture();
   await view(value=>{
    const entry=document.querySelector('textarea.ws-feedback-entry');
    entry.value=value;entry.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));
   },comment);
   await click('.ws-feedback-actions button');
   await wire.waitFor('评级已存',()=>view(()=>!!document.querySelector('.ws-rate[data-filled]')),2500);
   await key('z',{ctrlKey:true});
   assert(await view(()=>!document.querySelector('.ws-rate[data-filled]')));
   assert.equal(await view(sel=>!!document.querySelector(sel+' .ws-rate span'),master),false);
   await key('y',{ctrlKey:true});await wire.waitFor('评级已重做',()=>view(()=>!!document.querySelector('.ws-rate[data-filled]')),2500);
   const rated=await wire.waitFor('评价与分数只属于 v3',async()=>{
     const art=Object.values((await project()).scene.artifacts).find(a=>a.versions.length===3);
     const v=art?.versions.at(-1);
     if(v?.comment!==comment||v.rating!==undefined||v.grade!=='SR')return false;
     assert(art.versions.slice(0,2).every(r=>r.score===undefined&&r.rating===undefined&&r.comment===undefined));
     return {versionId:v.versionId,file:v.file,grade:v.grade,comment:v.comment};
   },4200);
   assert.equal(rated.versionId,'v3');
   const feedback=await picture();
   phase('保存版本提示词与参考图模板，不重新生成');
   await cardAction(master,'编辑提示词');await expect('.ws-library textarea');
   await view(()=>document.querySelector('.ws-library textarea').value='保留白塔轮廓和水面');
   await clickLabel('.ws-library footer button','保存');
   await cardAction(master,'创建提示词模板');await expect('.ws-library textarea');
   assert.equal(await view(()=>document.querySelector('.ws-library textarea').value),'保留白塔轮廓和水面');
   assert.equal(await view(()=>document.querySelectorAll('.ws-template-pictures button').length),1);
   const templateShot=await picture();
   await clickLabel('.ws-library footer button','保存模板');
   await wire.waitFor('模板固定引用 v3',async()=>(await project()).scene.templates?.[0]?.refs[0]?.versionId==='v3',4200);
   assert.equal(requests.length,3);
   await view(()=>document.querySelector('.workspace-viewport').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:786,clientY:256})));
   await clickLabel('.ws-menu button','提示词模板');await expect('.ws-library-list .ws-primary');
   await click('.ws-library-list .ws-primary');
   assert(await view(()=>document.querySelector('.ws-artist-text').value.includes('保留白塔轮廓和水面')&&document.querySelector('.ws-ref-item').textContent.includes('SR')));
   await type('');await click('.ws-ref-item button:last-child');
   assert.equal(requests.length,3);
   phase('右键另存为与双击原图，主动选择后才载入第二张图');
   await cardAction(master,'另存为');
   await wire.waitFor('隔离另存为已取消',()=>saveAs.length===1&&saveAs[0].cancelled,3200);
   await doubleClick(master+' .ws-picture');
   await expect('.ws-stage[data-mode=single]');
   await wire.waitFor('单图打开且对比按钮停止移动',()=>view(()=>{
    const frame=document.querySelector('.ws-viewer'),button=frame?.querySelector('.ws-compare');
    if(!button?.checkVisibility()||frame.getAnimations().some(a=>a.pending||a.playState==='running'))return false;
    const r=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      &&[...frame.querySelectorAll('.ws-full')].filter(n=>n.naturalWidth).length===1;
   }),4000);
   await click('.ws-compare');
   await expect('.ws-stage[data-mode=pair]');
   await wire.waitFor('两份原图到达',()=>view(()=>[...document.querySelectorAll('.ws-full')].filter(n=>n.naturalWidth).length===2),4000);
   await delay(250);
   const y=await view(()=>document.querySelector('.ws-viewer').getBoundingClientRect().top);assert(y>=56);
   const wide=await picture();
   const zoom=await view(()=>{
    const world=document.querySelector('.workspace-world'),before=world.style.transform;
    const panes=[...document.querySelectorAll('.ws-pane')];
    const a=panes[0].getBoundingClientRect();
    for(let i=0;i<3;i++)panes[0].dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:a.x+a.width*.56,clientY:a.y+a.height*.49,deltaY:-260}));
    return {camera:before===world.style.transform,ratio:document.querySelector('.ws-ratio').textContent,centers:panes.map(p=>{
      const b=p.getBoundingClientRect(),i=p.querySelector('img').getBoundingClientRect();
      return [(b.x+b.width/2-i.x)/i.width,(b.y+b.height/2-i.y)/i.height];
    })};
   });
   assert(zoom.camera&&parseInt(zoom.ratio,10)>=400&&zoom.centers[0].every((c,i)=>Math.abs(zoom.centers[1][i]-c)<.002),JSON.stringify(zoom));
   phase('会话返回原窗口、焦点与倍率');
   const cover=await coverViewer();
   await key('0');
   phase('另存为取消不改原件，独立检查隔离目录的重名保护');
   await click('.ws-controls .ws-export-as');
   await wire.waitFor('大图另存为已取消',()=>saveAs.length===2&&saveAs[1].cancelled,3200);
   assert.deepEqual(saveAs[0],saveAs[1]);
   const {file,name,versionId,replace}=saveAs[0];
   assert(file===rated.file&&versionId==='v3'&&!replace);
   // In isolated mode chooseExport always cancels. Verify intact bytes and
   // non-overwriting names separately through the host's synthetic downloads.
   const outputs=[];
   for(let i=0;i<2;i++)outputs.push((await original({action:'export',projectId,file,name,versionId})).value);
   const checksum=sha(Buffer.from(images[3],'base64'));
   for(const out of outputs)assert.equal(sha(await fs.readFile(out.path)),checksum);
   assert(outputs[1].renamed&&outputs[1].name!==outputs[0].name);
   phase('双倍像素密度与窄窗拉帘');
   const hidpi=await density();
   const small=await size.set(640);await expect('.ws-stage[data-mode=wipe]');
   const narrow=await picture();
   await key('Escape');assert(await query('.ws-stage[data-mode=single]'));
   await key('Escape');assert(!await query('.ws-stage'));assert(await query('.ws-card.is-selected'));
   return {wide,narrow,top:y,small,zoom,checksum,hidpi,cover,buttons,validated,rated,feedback,opinion,templateShot,
    saveAsCancelled:saveAs.length,isolatedCopies:outputs.map(o=>o.name)};
  });
  // AI-CHECK: studio.persist | function | high
  await check('studio.persist',async phase=>{
   phase('重开单画布，隔离存档并恢复镜头、图像评价、引用和生图模式');
   await size.set(1180);await returnToIris();
   await cardAction(master,'@ 引用图片');await expect('.ws-ref');
   await type('待调整远景的光线');
   const a=await wire.waitFor('输入和镜头都已写入同一份存档',async()=>{
    const p=await project(),c=p?.scene?.camera;
    if(!c||p.scene.reference?.versionId!=='v3'||!Object.values(p.scene.drafts||{}).includes('待调整远景的光线'))return false;
    const live=await view(()=>{
     const m=new DOMMatrixReadOnly(document.querySelector('.workspace-world').style.transform);
     // Saved coordinates omit the screen-space conversation pane.
     const viewport=document.querySelector('.workspace-viewport');
     const pane=parseFloat(viewport.style.getPropertyValue('--ws-sidebar'))||0;
     return {x:m.e-pane,y:m.f,scale:m.a};
    });
    return ['x','y','scale'].every(k=>Math.abs(c[k]-live[k])<.001)&&p;
   },6000);
   const before=a.scene;
   await fixture();
   await wire.waitFor('独立空项目',()=>view(()=>!document.querySelector('.ws-card')&&!document.querySelector('.ws-studio')),4200);
   const b=await project();
   assert.notEqual(a.current,b.current);assert.equal(b.scene?.placements?.length||0,0);
   phase('独立项目拖回整张角色卡，保留所有参考图');
   await expect('.workspace-world>.ws-cast-shelf .ws-cast-face');
   const toggle='.ws-cast-tile button.ws-cast-count';
   await expect(toggle);
   if(await view(sel=>document.querySelector(sel).getAttribute('aria-expanded')==='false',toggle))await click(toggle);
   await wire.waitFor('角色封面和两张样图载入',()=>view(()=>{
    const tile=document.querySelector('.ws-cast-tile'),line=tile?.closest('.ws-cast-line');
    const face=tile?.querySelector('.ws-cast-face img'),samples=[...line?.querySelectorAll('.ws-cast-samples .ws-cast-part img')||[]];
    return face?.naturalWidth>0&&samples.length===2&&samples.every(img=>img.naturalWidth>0);
   }),5000);
   const dragFrom=async(selector,mode)=>{
     const r=await view(selector=>{
       const el=document.querySelector(selector),r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
       const area=document.querySelector('.workspace-viewport').getBoundingClientRect();
       if(!el.contains(document.elementFromPoint(x,y)))throw Error('角色素材被挡住 '+selector);
       return {x,y,destX:area.x+area.width*.61,destY:area.y+area.height*.48};
     },selector);
     if(mode==='inside'){r.destX=r.x+12;r.destY=r.y+6;}
     if(mode==='chat'){
       const to=await view(()=>{const a=document.querySelector('.ws-artist').getBoundingClientRect();return {x:a.x+a.width/2,y:a.y+a.height/2};});
       r.destX=to.x;r.destY=to.y;
     }
     const scale=home.getZoomFactor(),at=t=>({x:Math.round((r.x+(r.destX-r.x)*t)*scale),
       y:Math.round((r.y+(r.destY-r.y)*t)*scale)});
     home.sendInputEvent({type:'mouseMove',...at(0)});await delay(45);
     home.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...at(0)});
     for(let j=1;j<=12;j++){home.sendInputEvent({type:'mouseMove',modifiers:['leftButtonDown'],...at(j/12)});await delay(18);}
     await expect('.ws-cast-ghost');
     if(mode==='cancel')await key('Escape');
     home.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...at(1)});
     await delay(175);
     assert(!await query('.ws-cast-ghost,.ws-cast-editor[open]'));
     return r;
   };
   for(const mode of ['inside','cancel','chat']){
     await dragFrom('.ws-cast-face',mode);
     assert(!await query('.ws-card,.ws-folder'),'取消或未投到画布时不应放入素材');
   }
   await size.set(760);await delay(430);
   const castNarrow=await picture();
   const initialCamera=await view(()=>document.querySelector('.workspace-world').style.transform);
   await dragFrom('.ws-cast-part:nth-child(2)');
   await expect('.ws-card');await delay(330);
   const oneCast=(await project()).scene;
   assert.equal(oneCast.placements.length,1);assert.equal(oneCast.folders.length,0);
   assert.equal(oneCast.artifacts[oneCast.placements[0].artifactId].versions[0].characterPrompt,'短发，深蓝色上衣');
   assert.equal(await view(()=>document.querySelector('.workspace-world').style.transform),initialCamera);
   const sampleDrop=await picture();
   await key('z',{ctrlKey:true});await wire.waitFor('单张样图可撤销',async()=>!await query('.ws-card'),3500);
   phase('画布缩放后容器和样图使用同一套坐标，再拖一张不偏离指针');
   const shelfWidth=()=>view(()=>document.querySelector('.ws-cast-shelf').getBoundingClientRect().width);
   const widthAtReset=await shelfWidth();
   await key('-');await delay(330);
   assert(Math.abs((await shelfWidth())/widthAtReset-.8)<.01);
   const dropPoint=await dragFrom('.ws-cast-part:first-child');
   await expect('.ws-card');await delay(350);
   const distance=await view(({destX,destY})=>{
     const r=document.querySelector('.ws-card').getBoundingClientRect();
     return Math.hypot(r.x+r.width/2-destX,r.y+r.height/2-destY);
   },dropPoint);
   assert(distance<6,'缩放后落点偏差 '+distance);
   await key('z',{ctrlKey:true});await wire.waitFor('撤销后保留库内样图',async()=>!await query('.ws-card')&&await query('.ws-cast-face'),3500);
   await key('0');await delay(320);
   await size.set(1180);await delay(420);
   await dragFrom('.ws-cast-face');
   await expect('.ws-folder');await delay(480);
   const placedCast=await project();
   assert.equal(placedCast.scene.folders[0].ids.length,2);
   assert.equal(placedCast.scene.folders[0].name,'澄光');
   assert(placedCast.scene.placements.every(p=>placedCast.scene.artifacts[p.artifactId].versions[0].characterPrompt==='短发，深蓝色上衣'));
   const characterDrop=await picture();
   await key('z',{ctrlKey:true});await wire.waitFor('一次撤销整张角色卡',async()=>!await query('.ws-folder')&&!await query('.ws-card'),4000);
   phase('长会话上翻时迟到回执不抢阅读位置');
   const reading=await longThread(b.current);
   phase('Iris 仅从本轮角色库取第二张样图，不发送图片或下绘图单');
   const pick='从角色库取出澄光的第二张样图放到画布';
   await type(pick);await expect('.ws-send-row .ws-primary:enabled');await click('.ws-send-row .ws-primary');
   const picked=await wire.waitFor('Iris 完成选取',async()=>{
     const s=(await project()).scene,t=s.irisTurns?.at(-1);
     if(t?.prompt===pick&&t.state==='failed')throw Error(t.reply);
     return t?.prompt===pick&&t.state==='answered'&&s;
   },9000);
   assert.deepEqual(irisRequests.at(-1).names,['iris_character']);
   assert(!irisRequests.at(-1).pixels);assert.equal(picked.placements.length,1);
   assert.equal(picked.artifacts[picked.placements[0].artifactId].versions[0].file,oneCast.artifacts[oneCast.placements[0].artifactId].versions[0].file);
   const irisSelection=await picture();
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));
   await key('z',{ctrlKey:true});await wire.waitFor('撤销 Iris 取用',async()=>!(await project()).scene.placements.length,4000);
   phase('旧项目主记录截断，切回时只重放本地恢复记录');
   const dir=path.join(privatePath(config,'programs'),'workspace','projects',a.current);
   const main=path.join(dir,'scene.json'),raw=await fs.readFile(main);
   const snapshot=JSON.parse(raw);
   assert.equal(snapshot.scene.projectId,a.current);
   assert(Object.values(snapshot.scene.drafts).includes('待调整远景的光线'));
   assert(snapshot.scene_sha256&&a.current!==projectId);
   await fs.copyFile(main,path.join(dir,'probe-intact.json'),1);
   const receiptId=a.jobs[1].id;
   const receipt=path.join(dir,'orders',receiptId+'.json'),intact=await fs.readFile(receipt);
   assert.equal(sha(await fs.readFile(receipt+'.safe')),sha(intact));
   await fs.writeFile(receipt,'{"projectId":');
   await fs.writeFile(main,'{"revision":');
   await fixture(a.current);
   await click('.ws-artist');await expect('.ws-artist-text');await expect(master);
   assert.equal(await view(()=>document.querySelector('.ws-artist-text').value),'待调整远景的光线');
   const restored=(await project()).scene;
   assert.equal(recovered,'delta');
   assert.deepEqual(restoredOrders,[receiptId]);assert.equal(sha(await fs.readFile(receipt)),sha(intact));
   const archive=(await fs.readdir(path.dirname(receipt))).find(f=>f.startsWith(receiptId+'.json.damaged-'));
   assert(archive);assert.equal(await fs.readFile(path.join(path.dirname(receipt),archive),'utf8'),'{"projectId":');
   assert.equal(await fs.readFile(path.join(dir,'scene.damaged-'+sha(Buffer.from('{"revision":'))+'.json'),'utf8'),'{"revision":');
   assert.deepEqual(restored.placements,snapshot.scene.placements);
   const afterRestore=(await original({action:'orderActivity'})).value;
   assert.equal(afterRestore.projectId,a.current);
   assert.equal(afterRestore.delivery?.stage,'reopened');
   assert(snapshot.scene.placed[afterRestore.delivery.id]);
   assert.deepEqual(restored.camera,before.camera);
   assert.deepEqual(restored.reference,before.reference);
   assert.equal(restored.irisMode,'smart');
   await checkIris();
   const rating=restored.artifacts[restored.reference.artifactId].versions.find(v=>v.versionId==='v3');
   assert.equal(rating.grade,'SR');assert.equal(rating.rating,undefined);assert.equal(rating.comment,comment);
   assert.equal(requests.length,3);
   const done=await picture();
   return {done,delivery:afterRestore.delivery.stage,characterDrop,sampleDrop,castNarrow,irisSelection,dropDistance:distance,emptyOther:true,restored:restored.placements.length,replayed:0,reading,recovered,restoredOrders,
    mode:restored.irisMode,grade:rating.grade,comment:rating.comment,refVersion:restored.reference.versionId};
  });
  // AI-CHECK: studio.navigation | function | high
  await check('studio.navigation',async phase=>{
   phase('用真实 Iris 工具按编号缩放容器，引用不随排版变化');
   const target='.ws-folder.is-open .ws-folder-title';
   const menu=async label=>{
    await view(sel=>document.querySelector(sel).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:390,clientY:345})),target);
    await clickLabel('.ws-menu button',label);
   };
   const changeName=async value=>{
    await expect('.ws-name');
    await view(value=>document.querySelector('.ws-name').value=value,value);
    await key('Enter');
   };
   await menu('重命名');await changeName('星湾');
   await wire.waitFor('图片容器命名已保存',async()=>(await project()).scene.folders[0]?.name==='星湾',4100);
   const before=(await project()).scene,code='C-'+String(before.folders[0].serial).padStart(3,'0');
   const original='A-'+String(before.placements[0].serial).padStart(3,'0');
   await returnToIris();
   phase('无看图能力时明确提示，不发送图片或虚构构图');
   const inspect='先别生图，只分析这张图片的构图',prior=irisRequests.length;
   await type(inspect);await click('.ws-send-row .ws-primary');
   await wire.waitFor('只读检查得到回复',async()=>{
     const turn=(await project()).scene.irisTurns?.at(-1);
     if(turn?.prompt!==inspect||turn.state!=='answered')return false;
     assert.match(turn.status||'',/看不到图片/);
     assert.equal(turn.reply??'','');
     return view(()=>[...document.querySelectorAll('.ws-receipt[data-state=answered] .ws-request')]
      .some(el=>el.textContent.includes('看不到图片')&&!el.textContent.includes('更明亮')));
   },9000);
   assert.equal(irisRequests.length,prior);
   assert.equal(requests.length,3);assert(await query('.ws-ref img'));
   const inspectionShot=await picture();
   phase('仅询问引用版本时仍能获得只读回答，不提供执行工具');
   const facts='只看本轮图片的版本号';
   await type(facts);await click('.ws-send-row .ws-primary');
   await wire.waitFor('读取引用摘要',async()=>{
     const turn=(await project()).scene.irisTurns?.at(-1);
     return turn?.prompt===facts&&turn.state==='answered'&&turn.reply?.includes('版本号');
   },9000);
   assert.equal(irisRequests.length,prior+1);assert.deepEqual(irisRequests.at(-1).names,[]);
   assert.equal(requests.length,3);assert(await query('.ws-ref img'));
   phase('同一次对话重新按要求缩放容器');
   await type('工具验收：放大容器 '+code);
   await click('.ws-send-row .ws-primary');
   await wire.waitFor('模型工具按容器编号放大并持久化',async()=>{
     const data=(await project()).scene;
     return data.folders[0]?.width>before.folders[0].width&&data.irisTurns.at(-1)?.reply?.includes(code);
   },9000);
   assert.equal(requests.length,3);
   assert(irisRequests.at(-1).names.includes('iris_canvas'));
   assert(!irisRequests.at(-1).names.includes('iris_image'));
   await delay(280);
   assert(await view(code=>{
     const f=document.querySelector('.ws-folder[data-number="'+code+'"]')?.getBoundingClientRect();
     const dock=document.querySelector('.ws-studio').getBoundingClientRect();
     return f&&f.left>=dock.right&&f.right<=innerWidth&&f.top>=0&&f.bottom<=innerHeight;
   },code),'整理后的容器应在对话旁完整可见');
   const commandShot=await picture();
   await expect(target);
   await menu('解散图片容器');
   const moved=await wire.waitFor('解散后原编号持久化',async()=>{
     const data=await project();
     return !data.scene.folders.length&&data.scene.placements[0]?.serial===before.placements[0].serial&&data;
   },4000),p=moved.scene.placements[0];
   assert.equal(p.serial,before.placements[0].serial);assert(!p.containerId);assert.equal(moved.scene.artifacts[p.artifactId].name,'封面 样张.png');
   const sourceRef=moved.jobs[0].reference;
   assert.equal(sourceRef.addressAtSend,original);assert.equal(sourceRef.versionId,'v1');assert.equal(sourceRef.artifactId,p.artifactId);
   phase('解散后仍可引用，绘图授权独立生效');
   await returnToIris();
   assert.equal(p.domainId,'artist-default');
   await expect('.ws-ref img');
   await click('.ws-ref-item button:last-child');
   await type('只聊文字，不带图片，解释构图中的三分法');
   await click('.ws-model');await clickLabel('.ws-menu button','暂停本项目绘图');
   await wire.waitFor('项目权限收回',()=>view(()=>document.querySelector('.ws-hint')?.textContent.includes('暂停')),4200);
   phase('暂停绘图时仍能对话，共享会话中的问答及 Markdown 回复');
   const priorCount=requests.length,priorChats=irisRequests.length;
   await click('.ws-send-row .ws-primary');
   await wire.waitFor('Iris 文字回复带有粗体和列表',()=>view(()=>{
    const answer=[...document.querySelectorAll('.shared-chat-messages > .chat-entry.user + .chat-entry.eyra .chat-text')].at(-1);
    return answer?.querySelector('strong')?.textContent==='构图'&&answer.querySelectorAll('li').length===2;
   }),8500);
   assert.equal(irisRequests.length,priorChats+1);
   assert(!irisRequests.at(-1).names.includes('iris_image'));
   assert.equal(requests.length,priorCount);
   await picture();await type('允许后再绘图');
   await click('.ws-model');await clickLabel('.ws-menu button','允许本项目绘图');
   await expect('.ws-send-row .ws-primary:enabled');
   await click('.ws-fold');await delay(430);
   phase('重载桌面渲染进程的页面并复用项目文件');
   const saved=(await project()).scene;
   await wire.bounded('重开桌面页面',()=>new Promise(resolve=>{home.once('did-finish-load',resolve);home.reload();}),10000);
   await wire.waitFor('重开后首页可用',()=>view(()=>document.body.dataset.land==='ring'&&document.getElementById('dock-workspace')?.checkVisibility()),10000);
   if(!await query('.ws-artist'))await click('#dock-workspace');
   await expect('.ws-artist');assert(!await query('.ws-studio'));
   assert.deepEqual((await project()).scene.camera,saved.camera);
   await view(()=>document.querySelector('.workspace-viewport').focus({preventScroll:true}));await key('Home');await delay(360);await click('.ws-artist');
   const originalRef='.chat-entry.user:has(+ .ws-receipt[data-state=completed]) .ws-old-ref';
   await expect(originalRef);
   await clickLabel(originalRef,'v1');await delay(300);
   await expect('.ws-card.is-target');
   assert(await view(code=>document.querySelector('.ws-note')?.textContent.includes(code),original));
   const reference=await picture();
   await clickLabel('.ws-note button','查看 v1');
   await expect('.ws-viewer');
   const oldBytes=await wire.waitFor('原始 v1 已从旧回执打开',()=>view(()=>{
    const images=[...document.querySelectorAll('.ws-viewer .ws-full')];
    return images.length===2&&images.every(img=>img.naturalWidth)&&images.at(-1).src.split(',')[1];
   }),4500);
   const originalDigest=sha(Buffer.from(oldBytes,'base64'));
   assert.equal(originalDigest,sha(Buffer.from(images[0],'base64')));
   assert.equal((await project()).scene.placements[0].activeVersionId,'v3');
   await key('Escape');await key('Escape');
   assert.equal(requests.length,3);
   const usage=path.join(privatePath(config,'programs'),'workspace','projects',projectId,'usage');
   const files=await fs.readdir(usage);assert.equal(files.length,3);
   for(const j of moved.jobs){
    const data=JSON.parse(await fs.readFile(path.join(usage,j.id+'.json'),'utf8'));
    assert.equal(data.owner.project_id,projectId);assert.equal(data.owner.actor_id,'artist-default');
    assert.equal(data.artifact_id,j.artifactId);assert.equal(data.model_binding.model_id,j.model.model_id);
   }
   return {reference,original,inspectionShot,commandShot,container:code,originalDigest,usageCount:files.length,requests:requests.length};
  });
  // AI-CHECK: studio.recovery | chain | blocking
  await check('studio.recovery',async phase=>{
    const result=await require('./studio-recovery.cjs')({
    home,view,click,clickLabel,wait,expect,type:async value=>{await checkIris();await type(value);},
    key,project,fixture,returnToIris,wire,phase,picture,sha,images,
    root:path.join(privatePath(config,'programs'),'workspace','projects'),route:faultRoute
    });
    return {...result,interruptedDraft:await interruptedDraft(phase)};
  });
  // AI-CHECK: studio.rest | motion | high
  await check('studio.rest',async phase=>{
   phase('恢复作品位置后，通过 Home 定位 Iris');
   await returnToIris();
   phase('折叠聊天后拖入作品，保持折叠直到主动恢复');
   const count=(await project()).scene.placements.length;
   const point=await view(()=>{
    const r=document.querySelector('.ws-studio').getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2};
   });
   await click('.ws-fold',340);
   const foldedDrop=await drop('.workspace-viewport',point.x,point.y,[4]);
   await wire.waitFor('聊天折叠时新作品已写回',async()=>(await project()).scene.placements.length===count+1,4500);
   assert(!await query('.ws-studio'));assert(await query('.ws-card'));
   await click('.ws-artist',330);
   phase('绘图回执延迟时继续对话，两张结果自动回到原批次');
   await returnToIris();
   if(await query('.ws-ref img'))await click('.ws-ref button:last-child');
   const before=requests.length;
   let release;
   deferFirst=new Promise(r=>{release=r;});
   const requestBatch='生成两张蓝色的山景海报',chat='只讨论构图中的三分法，不要画图';
   const send=async v=>{await type(v);await expect('.ws-send-row .ws-primary:enabled');await click('.ws-send-row .ws-primary');};
   let parallel;
   try{
    await send(requestBatch);
    await wire.waitFor('第一张已提交，输入框已经可用',async()=>{
     const turn=(await project()).scene.irisTurns.at(-1);
     if(turn?.state==='failed')throw Error(turn.reply);
     return requests.length===before+1&&turn?.state==='ordered'&&await query('.ws-batch-stop:not([hidden])');
    },9500);
    await send(chat);
    await wire.waitFor('第一张未落位也可立即回复',async()=>{
     const s=(await project()).scene,t=s.irisTurns.at(-1);
     if(t?.state==='failed')throw Error(t.reply);
     return t?.prompt===chat&&t.state==='answered'&&t.reply.includes('三分法')&&!s.placed[s.irisTurns.find(t=>t.prompt===requestBatch).orderId];
    },8000);
    parallel=await picture();
   }finally{release();deferFirst=null;}
   const batch=await wire.waitFor('批量核验或如实报告视觉不可用',async()=>{
    const s=(await project()).scene,turns=s.irisTurns.filter(t=>t.prompt===requestBatch);
    if(turns.some(t=>t.state==='failed'))throw Error(turns.at(-1).reply);
    return turns.length===2&&turns.every(t=>s.placed[t.orderId])&&turns[1].review?.state;
   },17000);
   assert(['seen','delivered','unavailable'].includes(batch));
   assert.equal(requests.length,before+2);
   if(batch==='unavailable'){
    assert(await view(()=>[...document.querySelectorAll('.ws-receipt .ws-request')].some(n=>n.textContent.includes('本次未完成画面核对'))));
   }else assert(await query('.ws-receipt[data-state=reviewed]'));
   const receipts=await view(request=>({
    prompts:[...document.querySelectorAll('.ws-thread .chat-entry.user .chat-text')].filter(n=>n.innerText.trim()===request).length,
    orders:[...document.querySelectorAll('.ws-thread .ws-receipt .ws-order-model')].filter(n=>/[12]\/2/.test(n.innerText)).length
   }),requestBatch);
   assert.deepEqual(receipts,{prompts:1,orders:2});
   const checked=await picture();
   phase('收起绘图工作区并检查 60 秒无空转');
   await click('.ws-fold',500);
   assert(!await query('.ws-studio'));assert(!await query('.ws-area'));
   const idle=await require('./workspace-rest.cjs')(view,'folded');
   return {...idle,frames:idle.work,other:idle.all-idle.work,foldedDrop,parallel,batch,checked,receipts};
  });
 }finally{
  handlers.set('workspaceCanvas',original);handlers.set('copyText',originalText);server.close();server.closeAllConnections();size.restore();
 }
};
