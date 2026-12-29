// A separate synthetic project uses only the in-process loopback provider.
// Deliberately obstruct a single file, return after the slot was occupied,
// and lose a response. No user clipboard, native folder picker or real model.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {setTimeout:delay}=require('node:timers/promises');

module.exports=async tools=>{
 const {home,view,click,clickLabel,wait,expect,type,key,project,fixture,returnToIris,wire,phase,picture,sha,images,root,route}=tools;
 const initial=await project();
 let sequence=0,waiting,mode='save';
 const posts=[],layout=[];
 const measure=async()=>{
   const point=await view(()=>{
     const r=(document.querySelector('.ws-card.is-selected')||document.querySelector('.ws-card[data-placement]')).getBoundingClientRect();
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
   });
   // Electron input coordinates are DIPs. The DOM reports CSS pixels.
   const zoom=home.getZoomFactor();
   home.sendInputEvent({type:'mouseMove',x:Math.round(point.x*zoom),y:Math.round(point.y*zoom)});await delay(240);
   return view(()=>{
   const node=document.querySelector('.ws-card.is-selected .ws-card-tools')||document.querySelector('.ws-card[data-placement] .ws-card-tools');
   if(!node)throw Error('未找到已放置图片的操作按钮');
   const bar=node.getBoundingClientRect(),card=node.closest('.ws-card').getBoundingClientRect();
   const hovered=node.closest('.ws-card').matches(':hover');
   const overlap=[],blocked=[],unavailable=[];
   for(const el of document.querySelectorAll('.ws-studio,.ws-nav,.workspace-zoom,.ws-chat-restore:not([hidden]),.ws-area-grip,.ws-note:not([hidden])')){
     const p=el.getBoundingClientRect(),cx=p.x+p.width/2,cy=p.y+p.height/2;
     if(!p.width||p.right<=0||p.x>=innerWidth||p.bottom<=0||p.top>=innerHeight)continue;
     if(Math.min(bar.right,p.right)-Math.max(bar.left,p.left)>1&&Math.min(bar.bottom,p.bottom)-Math.max(bar.top,p.top)>1)overlap.push(el.className);
     if(el.classList.contains('ws-area-grip')&&cx>0&&cy>56&&cx<innerWidth&&cy<innerHeight&&!el.contains(document.elementFromPoint(cx,cy)))blocked.push([el.className,document.elementFromPoint(cx,cy)?.closest('button,div,section')?.className,cx,cy]);
   }
   for(const b of node.querySelectorAll('button')){
     const r=b.getBoundingClientRect();
     if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))unavailable.push(b.getAttribute('aria-label')||b.className);
   }
   const corner=bar.right<=card.right+1&&bar.top>=card.top-1&&bar.left>=card.left-1;
   const controls=node.querySelectorAll('.ws-rate svg').length===1&&!node.querySelector('.ws-comment')&&!node.querySelector('.ws-dismiss-card')&&!!node.querySelector('.ws-info')&&node.querySelectorAll('.ws-link-port').length===2;
   return {width:innerWidth,dpr:devicePixelRatio,hovered,shown:node.checkVisibility({checkOpacity:true})&&bar.width>0,corner,controls,overlap,blocked,unavailable};
 });};
 const shots={};
 function serve(req,res){
  const item={mode,index:++sequence,edit:req.url.endsWith('/edits')};posts.push(item);
  if(waiting||item.index>4){res.writeHead(409);res.end();return;}
  if(mode==='disconnect'){res.destroy();return;}
  waiting=()=>{
    if(res.destroyed)return;
    res.writeHead(200,{'content-type':'application/json'});
    res.end(JSON.stringify({data:[{b64_json:images[item.index%2]}]}));
  };
 }
 const respond=()=>{const send=waiting;waiting=null;send?.();};
 const count=n=>assert.equal(posts.length,n,JSON.stringify(posts));
 const once=async(prompt,n)=>{
  await type(prompt);await expect('.ws-send-row .ws-primary:enabled');
  await click('.ws-send-row .ws-primary',110);
  await wire.waitFor('本机接收 '+mode,()=>posts.length>=n,5500);count(n);
 };
 const state=name=>'.ws-receipt[data-state="'+name+'"]';
 const action=(name,title)=>clickLabel(state(name)+' .ws-ops button',title);
 const summary=()=>view(()=>[...document.querySelectorAll('.ws-receipt')].map(row=>({
   id:row.dataset.job,state:row.dataset.state,actions:[...row.querySelectorAll('.ws-ops button')].map(b=>b.textContent)
 })));
 async function moveToQueue(){
   const points=await view(()=>{
     const point=n=>{const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};};
     return [point(document.querySelector('.ws-card[data-placement] .ws-picture')),point(document.querySelector('.ws-queue'))];
   });
   const [from,to]=points;
   home.sendInputEvent({type:'mouseMove',...from});await delay(48);
   home.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...from});
   for(let i=1;i<=15;i++){
     const at=axis=>Math.round(from[axis]+(to[axis]-from[axis])*i/15);
     home.sendInputEvent({type:'mouseMove',modifiers:['leftButtonDown'],x:at('x'),y:at('y')});await delay(16);
   }
   home.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...to});await delay(450);
   return view(()=>{
     const a=document.querySelector('.ws-card[data-placement]').getBoundingClientRect(),b=document.querySelector('.ws-queue').getBoundingClientRect();
     return Math.hypot(a.x-b.x,a.y-b.y);
   });
 }
 route.respond=serve;
 try{
   phase('独立项目，阻挡原图写入，重试只保存本机回执');
   await fixture();
   await wire.waitFor('新画布切换完成',()=>view(()=>!document.querySelector('.ws-card,.ws-studio')),5000);
   await click('.ws-artist');await expect('.ws-artist-text');await delay(350);
   const empty=await project();
   assert.notEqual(empty.current,initial.current);
   assert.match(empty.current,/^proj-[0-9a-f-]{36}$/);
   assert.equal(empty.jobs.length,0);
   const base=path.join(root,empty.current);
   assert(!(await fs.lstat(base)).isSymbolicLink());
   const folder=path.join(base,'assets'),hash=sha(Buffer.from(images[1],'base64')),target=path.join(folder,hash+'.png');
   await fs.mkdir(folder,{recursive:true});
   assert(!(await fs.lstat(folder)).isSymbolicLink());
   await fs.mkdir(target);
   try{
     await once('画一张暖色山景',1);respond();
     await expect(state('persistence_failed'));
     await click('.ws-fold');
     await expect('.ws-artist[data-issue=persistence_failed] .ws-badge');
     await click('.ws-artist');await expect(state('persistence_failed'));
     await expect('.ws-queue .ws-order-badge');
     const [row]=await summary();
     assert.deepEqual(row.actions,['重试保存','另选目录保存','⋯']);
     shots.cached=await picture();
   }finally{await fs.rmdir(target);}
   await view(()=>{
    const b=document.querySelector('.ws-receipt[data-state=persistence_failed] .ws-ops button');
    b.click();b.click();
   });
   await expect(state('completed'));await expect('.ws-card[data-placement]');
   assert.equal(sha(await fs.readFile(target)),hash);count(1);
   // The job file and its placement are saved independently. Take the
   // baseline only after the first position is durable, before any drag.
   const ready=await wire.waitFor('首张图和原坐标已写入本项目',async()=>{
     const data=await project(),card=data.scene?.placements?.[0];
     return data.current===empty.current&&card&&data.scene.placed?.[data.jobs[0]?.id]?.placementId===card.placementId&&data;
   },4000);
   assert.equal(ready.jobs.length,1);
   assert.equal(ready.jobs[0].output.sha256,hash);
   phase('任务返回前移动已有作品占用目标位置，待放置入口与手动放置');
   mode='inbox';
   await once('画一张冷色山谷',2);await expect('.ws-queue');await delay(280);
   const offset=await moveToQueue();
   assert(offset<96,'拖入预约格后偏移过大 '+offset);
   const before=await wire.waitFor('作品拖动已保存',async()=>{
    const current=await project(),p=current.scene.placements[0],old=ready.scene.placements[0];
    return p?.placementId===old.placementId&&(old.x!==p.x||old.y!==p.y)&&current;
   },4000);
   const first=before.scene.placements[0];
   respond();await expect('.ws-inbox:not([hidden])');
   const inbox=await project();
   assert.equal(inbox.scene.placements.length,1);
   assert.deepEqual(inbox.scene.camera,before.scene.camera);
   assert.equal(inbox.scene.placements[0].placementId,first.placementId);
   assert.equal(inbox.scene.placements[0].x,first.x,'任务回执不能横移用户拖过的图片');
   assert.equal(inbox.scene.placements[0].y,first.y,'任务回执不能纵移用户拖过的图片');
   const preview=inbox.jobs.find(j=>j.id!==ready.jobs[0].id);
   assert(preview?.output);
   assert(!inbox.scene.placed[preview.id]);
   await click('.ws-inbox');
   assert(await view(()=>document.activeElement.textContent==='放到当前视口'));
   shots.inbox=await picture();
   await clickLabel('.ws-receipt .ws-ops button','放到当前视口');await delay(500);
   await wire.waitFor('放置后清除徽标',()=>view(()=>document.querySelector('.ws-inbox').hidden),4100);
   const placed=await project();
   assert.equal(placed.scene.placements.length,2);
   assert(placed.scene.placed[preview.id]);
   count(2);
   phase('悬浮操作在标准和双倍像素密度下均可点击，避开导航与任务栏');
   layout.push(await measure());
   const zoom=home.getZoomFactor(),dpr=await view(()=>devicePixelRatio);
   try{
    home.setZoomFactor(zoom*2/dpr);
    await wire.waitFor('切换到两倍像素密度',()=>view(()=>devicePixelRatio>1.9),4200);
    await delay(350);
    await view(()=>[...document.querySelectorAll('.ws-receipt[data-state=completed] .ws-ops button')].filter(b=>b.textContent==='定位').at(-1).click());
    await delay(450);layout.push(await measure());
    shots.dense=await picture();
   }finally{home.setZoomFactor(zoom);await delay(430);}
   phase('回执中断，默认仅查询原单，忽略后相同要求仍不重复提交');
   await returnToIris();
   mode='disconnect';
   const prompt='画一张雨中的松林';
   await once(prompt,3);await expect(state('unknown'));
   const unresolved=(await summary()).find(j=>j.state==='unknown');
   assert.deepEqual(unresolved.actions,['查询原任务','⋯']);
   await action('unknown','查询原任务');await delay(350);count(3);
   await click(state('unknown')+' .ws-job-more');
   await expect('.ws-danger');
   assert.match(await view(()=>document.querySelector('.ws-danger').textContent),/可能再次计费/);
   const ink=await view(()=>{
    const items=[...document.querySelectorAll('.ws-menu .ws-request,.ws-menu .ws-error')];
    return items.map(item=>{
     const style=getComputedStyle(item),canvas=document.createElement('canvas');
     canvas.height=canvas.width=1;const g=canvas.getContext('2d');
     g.fillStyle=style.color;g.fillRect(0,0,1,1);
     const [r,b,c,a]=g.getImageData(0,0,1,1).data;
     const opacity=a/255*Number(style.opacity);
     return {color:style.color,opacity,brightness:Math.round((.21*r+.72*b+.07*c)*opacity),font:parseFloat(style.fontSize)};
    });
   });
   shots.lost=await picture();
   await clickLabel('.ws-menu button','忽略此单');await type(prompt);
   await expect('.ws-send-row .ws-primary:disabled');
   await key('Enter');await delay(300);count(3);
   const duplicate=await view(()=>document.querySelector('.ws-hint').textContent);
   assert.match(duplicate,/原任务|核对/);
   phase('提交后申请停止，记录过渡和终态，不复投原图');
   mode='stop';
   await once('画一张海边的日落',4);
   await view(()=>{
    const row=Array.from(document.querySelectorAll('.ws-receipt')).at(-1);
    const id=row.dataset.job,steps=[];
    const observe=()=>{
     const n=document.querySelector('[data-job="'+id+'"]');
     if(n&&!steps.includes(n.dataset.state))steps.push(n.dataset.state);
    };
    const observer=new MutationObserver(observe);
    observer.observe(document.querySelector('.ws-log'),{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']});
    window.__studioStopProbe={id,steps,observer};observe();
   });
   await clickLabel('.ws-receipt .ws-ops button','停止');
   await wire.waitFor('收到原任务的停止回执',()=>view(()=>window.__studioStopProbe.steps.some(s=>['unknown','cancelled','failed'].includes(s))),6000);
   respond();await delay(460);
   const stop=await view(()=>{const {observer,id,steps}=window.__studioStopProbe;observer.disconnect();delete window.__studioStopProbe;return {id,steps};});
   const end=await project();
   const stopped=end.jobs.find(j=>j.id===stop.id);
   assert(stopped?.cancelRequested&&['cancelled','unknown'].includes(stopped.state),JSON.stringify({stop,state:stopped?.state}));
   assert(stop.steps.includes('cancelling'),JSON.stringify(stop));
   count(4);
   assert.equal(end.jobs.length,4);
   assert.equal(end.scene.placements.length,2);
   shots.stopped=await picture();layout.push(await measure());
   const caption=await view(id=>document.querySelector('[data-job="'+id+'"] .ws-status').textContent,stop.id);
   assert(layout.every(p=>p.shown&&p.corner&&p.controls&&!p.overlap.length&&!p.blocked.length&&!p.unavailable.length)&&
     ink.length>=1&&ink.every(i=>i.brightness>=157&&i.font>=11)&&caption.includes('停止'),JSON.stringify({layout,ink,caption}));
   phase('切回主画布，隔离故障回执不混入原项目');
   await fixture(initial.current);await click('.ws-artist');
   await expect('.ws-artist-text');await expect('.ws-old-ref');await delay(380);
   const returned=await project();
   assert.equal(returned.current,initial.current);
   assert.deepEqual(returned.jobs.map(j=>j.id),initial.jobs.map(j=>j.id));
   assert.deepEqual(returned.scene.placements,initial.scene.placements);
   count(4);
   phase('同一绘图单两份记录同时损坏，仍保留其他画面、草稿和可核对的回执');
   const untouched=end.jobs.find(j=>j.state==='completed');
   assert.match(untouched.id,/^canvas-[a-z0-9-]+$/);
   const dir=path.join(base,'orders');
   assert(!(await fs.lstat(dir)).isSymbolicLink());
   const file=path.join(dir,untouched.id+'.json'),copy=file+'.safe';
   const raw=await fs.readFile(file);
   assert((await fs.readFile(copy)).equals(raw));
   const faulty=Buffer.from('{"broken":');
   const draft='校验期间继续编辑，不能新扣费';
   try{
     await fs.writeFile(file,faulty);
     await fs.writeFile(copy,faulty);
     await fixture(end.current);await click('.ws-artist');
     await expect('.ws-hint button');
     await type(draft);await key('Enter');await delay(300);
     const blocked=await view(()=>{
       const log=document.querySelector('.ws-log');log.scrollTop=0;
       return {
         failed:document.querySelectorAll('.ws-receipt[data-state="unreadable"]').length,
         other:document.querySelectorAll('.ws-receipt[data-state="completed"]').length,
         hint:document.querySelector('.ws-hint')?.textContent,
         draft:document.querySelector('.ws-artist-text').value,disabled:document.querySelector('.ws-send-row .ws-primary').disabled,
       };
     });
     assert(blocked.failed===1&&blocked.other===1&&blocked.draft===draft&&blocked.disabled&&blocked.hint.includes('暂停'),JSON.stringify(blocked));
     shots.damaged=await picture();count(4);
     assert((await fs.readFile(file)).equals(faulty)&&(await fs.readFile(copy)).equals(faulty));
   }finally{
     // Restore only the two synthetic test records we interrupted.
     for(const target of [file,copy])if((await fs.readFile(target)).equals(faulty))await fs.writeFile(target,raw);
   }
   await click('.ws-hint button');
   await expect('.ws-send-row .ws-primary:enabled');
   const fixed=await view(()=>({text:document.querySelector('.ws-artist-text').value,
     healthy:document.querySelectorAll('.ws-receipt[data-state="completed"]').length}));
   assert.equal(fixed.text,draft);assert.equal(fixed.healthy,2);
   assert.deepEqual((await project()).scene.placements,end.scene.placements);
   count(4);shots.reread=await picture();
   await fixture(initial.current);await click('.ws-artist');
   await expect('.ws-artist-text');await expect('.ws-old-ref');await delay(380);
   assert.equal((await project()).current,initial.current);count(4);
   return {provider:'loopback',damaged:true,reread:fixed.healthy,posts,hash,layout,ink,caption,localRetry:1,offset,inbox:true,placed:2,duplicate,stop,shots};
 }finally{
  respond();route.respond=null;
  await view(()=>{window.__studioStopProbe?.observer.disconnect();delete window.__studioStopProbe;});
 }
};
