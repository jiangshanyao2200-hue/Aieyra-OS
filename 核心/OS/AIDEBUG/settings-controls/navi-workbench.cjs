'use strict';
// One program conversation, the real Go browser tool and the real embedded
// page. A local coroutine supplies deterministic calls instead of an API key.
const http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {BrowserWindow,webContents}=require('electron');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');
const {html}=require('./navi-lab-page.cjs');
module.exports=async function({home,browser,core,config,folder,report,save,captureWindow,extensions,inventory}){
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 let url,tab,view,second,id,started,failed,complete=false,stock=0,missing=0;
 const phases=report.actions,shots=[];
 const portal=BrowserWindow.fromWebContents(home);
 let initial;
 const shot=async name=>{await captureWindow(portal,path.join(folder,name+'.png'));shots.push(name);};
 const rpc=async args=>{const r=await core('workspace.conversation',args);if(r?.ok===false)throw Error(r.error);return r;};
 const face=async(expected=url)=>waitFor('active Navi page',()=>{
  const t=browser.captureTarget();
  return t?.surface&&t.contents&&!t.contents.isDestroyed()&&t.contents.getURL()===expected&&t;
 },8000);
 const output=()=>evaluate(view,()=>document.getElementById('receipt').innerText);
 const command=(action,args={})=>({action,...args});
 function* locate(role,name){
  const page=yield command('find',{tab_id:tab,name,role});
  assert(page.text_omitted&&page.elements.length===1,'non-unique '+name);
  assert(!page.downloads&&!page.window_pid&&!page.fingerprint&&!page.tabs);
  return {tab_id:tab,revision:page.revision,frame_id:page.frame_id,element_id:page.elements[0].id};
 }
 async function checkActivity(finished=false){
  const field=finished?'review':'ui';
  const snap=await rpc({action:'snapshot',id});
  const ops=snap.activity?.items||[];
  report.activity={total:ops.length,fields:[...new Set(ops.flatMap(Object.keys))],
   actions:ops.map(o=>[o.tool,o.action,o.state,o.generation]).slice(-45)};
  save();
  const wc=await waitFor('Navi visible overlay',async()=>{
   for(const item of inventory(home,extensions).filter(s=>s.page==='folded-overlay'&&s.visible)){
    const w=webContents.fromId(item.id);
    if(w&&await evaluate(w,()=>document.body.dataset.programPage==='browser'))return w;
   }
  },5000);
  const toggle=async open=>{
   await evaluate(wc,open=>{
    if((document.body.dataset.chatExpanded==='true')!==open)
     document.querySelector(open?'.chat-layer-mini .chat-layer-avatar':'.chat-layer-fold').click();
   },open);
   await waitFor('Navi chat '+open,()=>evaluate(wc,open=>document.body.dataset.chatExpanded===String(open)&&document.body.dataset.chatTransition==='idle',open),4500);
  };
  await toggle(true);
  if(finished){
   report[field]=await waitFor('Navi final answer without a review toggle',()=>evaluate(wc,()=>
    !document.querySelector('.program-tool-review,.aieyra-tool-stream:not([hidden]) .aieyra-t-row')&&
    !!document.querySelector('.program-recent .chat-entry.eyra:not([data-work=true])')
   ),4500);
   save();await shot('navi-final');await toggle(false);return;
  }
  const inspect=()=>evaluate(wc,()=>{
   const box=document.querySelector('.aieyra-tool-stream');
   const rows=[...document.querySelectorAll('.aieyra-t-row')].filter(r=>r.checkVisibility());
   const scrollers=[];
   for(let n=box;n;n=n.parentElement){
    const s=getComputedStyle(n);
    if(s.overflowY==='auto'||s.overflowY==='scroll')scrollers.push([n.id||n.className,n.scrollHeight,n.clientHeight,n.scrollTop]);
   }
   return {rows:rows.length,failed:rows.filter(n=>n.dataset.state==='failed').length,
    batches:rows.filter(n=>n.dataset.kind==='batch').map(n=>n.innerText.slice(0,120)),
    web:rows.filter(n=>n.querySelector('.aieyra-t-icon[data-kind="web"]')).length,
    text:rows.map(r=>r.innerText.slice(0,70)),private:!!box&&/private-fixture|fixture-only|127\.0\.0\.1|南港|local-acceptance/.test(box.textContent),scrollers};
  });
  let ui;
  try{await waitFor('Navi receipts displayed',async()=>{ui=await inspect();return ui.web>0&&ui.failed>=2;},5500);}
  finally{report[field]=ui;save();await shot(finished?'navi-review':'navi-tool-stream');}
  assert(ops.some(o=>o.tool==='browser'&&o.action==='click'&&o.state==='completed'));
  assert(ops.some(o=>o.action==='close'&&o.state==='failed'));
  assert(ops.some(o=>o.action==='wait_for'&&o.state==='timed_out'));
  assert(ops.every(o=>o.tool!=='browser'||(!o.preview&&!o.input_preview)));
  assert(ui.text.some(t=>t.includes('打开网页'))&&ui.text.some(t=>t.includes('关闭标签页')));
  assert.equal(ui.batches.length,1,JSON.stringify(ui.text));
  assert(!ui.private);
  const movement=await evaluate(wc,async()=>{
   for(let n=document.querySelector('.aieyra-tool-stream');n;n=n.parentElement){
    if(!/auto|scroll/.test(getComputedStyle(n).overflowY)||n.scrollHeight<=n.clientHeight+5)continue;
    const before=n.scrollTop; n.scrollTop=before<5?n.scrollHeight:0;
    await new Promise(r=>setTimeout(r,160));
    const after=n.scrollTop;
    if(Math.abs(before-after)>2)return {height:n.clientHeight,total:n.scrollHeight,before,after};
   }
   return null;
  });
  report[field].scroll=movement;save();
  assert(movement||ui.scrollers.every(([,total,visible])=>total<=visible+5),'execution stream will not scroll');
  await shot(finished?'navi-review-scroll':'navi-tool-scroll');
  await toggle(false);
 }
 async function* run(){
  const first=yield command('open',{url});tab=first.tab_id;
  assert.equal(first.title,'舟记 · 运营台');
  if(!await evaluate(home,()=>document.querySelector('#browser-view:not([hidden])')?.checkVisibility()))
   await evaluate(home,()=>document.getElementById('browser-bubble').click());
  const entry=await face();view=entry.contents;
  assert.equal(entry.surface.id,initial.shell,'Navi created another shell');
  assert.equal(entry.icon.id,initial.icon,'Navi created another guard');
  assert.equal(browser.status().groups.length,1);
  assert.equal(browser.status().count,1);
  assert.notEqual(view.session,initial.partition);
  const same=yield command('open',{url});
  assert.equal(same.tab_id,tab);assert(same.reused);
  assert.equal(browser.status().count,1);
  report.reuse={oneGuard:true,oneStrip:true,separatePartition:true,sameTab:true};
  const style=await evaluate(entry.icon,()=>{
   const b=document.querySelector('.program-icon-button');
   return [getComputedStyle(b).backgroundColor,getComputedStyle(b,'::before').backgroundImage,
    getComputedStyle(b,'::before').content];
  });
  assert.deepEqual(style,['rgba(0, 0, 0, 0)','none','none']);
  await waitFor('local paint',()=>evaluate(view,()=>document.querySelector('main')?.checkVisibility()),5000);
  const chrome=await evaluate(home,()=>[...document.querySelectorAll('#desktop-dock button[data-program-icon]')].map(b=>{
   const svg=b.querySelector(':scope>svg');if(!svg)return null;
   const r=svg.getBoundingClientRect(),box=svg.getBBox(),s=getComputedStyle(svg);
   return {id:b.dataset.programIcon,size:b.getBoundingClientRect().width,svg:r.width,stroke:s.strokeWidth,
    mark:Math.round(box.width*r.width/24*10)/10,shape:b.id==='browser-bubble'?svg.innerHTML:undefined};
  }).filter(Boolean));
  const guardState=()=>evaluate(entry.icon,()=>{
   const icon=document.querySelector('.compass svg'),r=document.querySelector('.program-readout');
   const s=getComputedStyle(r),b=r.closest('button');
   return {shape:icon?.innerHTML,svg:icon?.getBoundingClientRect().width,stroke:icon&&getComputedStyle(icon).strokeWidth,
    color:s.color,status:r.textContent,shadow:s.textShadow,outline:s.webkitTextStrokeWidth,lines:r.scrollHeight/parseFloat(s.lineHeight),
    dark:b.dataset.darkPage==='true',clipped:r.scrollWidth>r.clientWidth,title:b.title};
  });
  const mark=chrome.find(r=>r.id==='browser'),light=await guardState();
  report.chrome={dock:chrome,light};save();
  assert(mark?.shape&&mark.shape===light.shape,'compass must use the desktop shape');
  assert.equal(mark.stroke,light.stroke);
  const peer=chrome.find(r=>r.id==='home');
  assert.equal(mark.size,peer.size);assert.equal(mark.svg,peer.svg);
  assert(mark.mark>peer.mark&&mark.mark<mark.svg);
  assert.equal(light.shadow,'none');assert.equal(light.outline,'0px');
  assert(!light.dark&&!light.clipped&&light.lines===1&&light.status&&!/标签页|舟记|·/.test(light.status),JSON.stringify(light));
  await shot('navi-start');
  const dock=async open=>{
   const samples=await evaluate(entry.icon,async open=>{
    const b=document.querySelector('.program-icon-button'),icon=b.querySelector('.compass');
    const trace=[];
    const record=()=>{
     const t=new DOMMatrix(getComputedStyle(icon).transform);
     trace.push([Math.round(t.a*100)/100,Math.round(t.e*10)/10,Math.round(t.f*10)/10]);
    };
    record();b.click();
    const start=performance.now();
    while(performance.now()-start<460){
     await new Promise(resolve=>requestAnimationFrame(resolve));
     record();
    }
    return {trace,expanded:b.getAttribute('aria-expanded')===String(open),size:innerWidth};
   },open);
   assert(samples.expanded);return samples;
  };
  const opening=await dock(true);
  report.docking={opening};save();
  const docked=await guardState();report.chrome.docked=docked;
  assert.equal(docked.svg,mark.svg);assert.equal(docked.stroke,mark.stroke);
  assert.equal(opening.size,36);assert(opening.trace[0][0]>1.4);
  assert.deepEqual(opening.trace.at(-1),[1,0,0]);
  assert(opening.trace.some(([s,x])=>s<=1.12&&x>=10.5),'compass did not shrink before docking');
  assert(opening.trace.some(([s,x])=>s<=1.02&&x>1&&x<10),'missing travel to toolbar');
  assert.equal(await evaluate(entry.surface,()=>document.querySelector('nav').inert),false);
  await shot('navi-docked');
  const folded=await dock(false);
  assert.equal(folded.size,136);assert(folded.trace.at(-1)[0]>1.4);
  report.docking={opening,folded};
  const shape=yield command('inspect',{tab_id:tab,revision:same.revision});
  assert.equal(shape.headings[0].name,'配送进度');
  assert.deepEqual(shape.tables[0].columns,['单号','分区','数量']);
  report.layout=shape.viewport;
  const watch=yield command('network_start',{tab_id:tab,revision:same.revision});
  assert(watch.active);
  yield command('reload',{tab_id:tab,revision:same.revision});
  const loaded=yield command('wait_for',{tab_id:tab,text:'舟记图标',timeout_ms:3500});
  assert(loaded.condition_met&&loaded.scope==='viewport','alt or reload failed');
  const record=yield command('network_status',{tab_id:tab,revision:same.revision});
  assert(record.active&&record.events.some(r=>r.kind==='Document'&&r.status===200),JSON.stringify(record));
  report.reloaded={sameOrigin:true,document:true,alt:true};
  yield command('network_stop',{tab_id:tab});
  const trace=yield command('network_start',{tab_id:tab,revision:loaded.revision});
  assert.equal(trace.active,true);
  const input=yield* locate('textbox','目的地');
  const typed=yield command('type',{...input,start:0,end:1,value:'南',result:'compact'});
  assert(typed.dispatched&&typed.effect.focused);
  assert.deepEqual(await evaluate(view,()=>[document.activeElement.id,document.activeElement.value]),['name','南港']);
  const hover=yield* locate('button','打开展板');
  yield command('hover',{...hover,result:'compact'});assert.equal(await output(),'展板就绪');
  const twice=yield* locate('button','打开展板');
  yield command('double_click',{...twice,result:'compact'});assert.equal(await output(),'已打开详情');
  const thumb=yield* locate('slider','配送进度');
  yield command('drag',{...thumb,target_id:thumb.element_id,x:14,y:14,to_x:203,to_y:14,result:'compact'});
  assert.equal(await output(),'调整完成');
  await shot('navi-drag');
  report.progress=await evaluate(view,()=>document.getElementById('progress').innerText);
  assert(parseInt(report.progress,10)>=97);
  const canvas=yield* locate('canvas','路径图');
  const crop=yield command('crop',{tab_id:tab,revision:canvas.revision,element_id:canvas.element_id});
  const pixels=await evaluate(view,()=>{
   const b=document.querySelector('canvas').getBoundingClientRect();
   return [b.width,b.height,Math.ceil(b.right)-Math.floor(b.left),Math.ceil(b.bottom)-Math.floor(b.top)];
  });
  assert.deepEqual(pixels,[150,40,crop.region.width,crop.region.height]);
  assert(crop.local_only&&crop.width>0&&crop.height>0);
  fs.copyFileSync(crop.path,path.join(folder,'navi-map.png'));
  yield command('point',{...canvas,x:91,y:19,result:'compact'});
  await shot('navi-point');
  assert.match(await output(),/^路径 9[012] \/ (18|19|20)$/);
  const shadow=yield* locate('button','更多明细');
  yield command('click',{...shadow,result:'compact'});assert.equal(await output(),'明细已打开');
  const lookup=yield* locate('button','查询货单');
  yield command('click',{...lookup,result:'compact'});
  const updated=yield command('wait_for',{tab_id:tab,text:'查到 3 条 · 南港',timeout_ms:4000});
  assert(updated.condition_met);
  assert.equal(await output(),'查到 3 条 · 南港');
  await shot('navi-results');
  const status=yield command('network_status',{tab_id:tab,filter:'data'});
  assert(status.events.some(e=>e.status===200&&e.state==='finished'&&e.format==='json'));
  assert(!JSON.stringify(status).includes('fixture-only'));
  const unavailable=yield* locate('button','缺货样本');
  yield command('click',{...unavailable,result:'compact'});
  await waitFor('business 404',async()=>await output()==='未找到 · 404',3500);
  const errors=yield command('network_status',{tab_id:tab,filter:'errors'});
  assert.equal(errors.events[0]?.status,404,JSON.stringify(errors));
  const done=yield command('network_stop',{tab_id:tab});
  assert.equal(done.active,false);report.requests=done.events;
  assert.equal(stock,1);assert.equal(missing,1);
  const stream=await evaluate(view,()=>({recorded:log,lookups:count,rows:document.querySelector('tbody').rows.length}));
  assert.equal(stream.lookups,1);assert.equal(stream.rows,3);
  assert(!stream.recorded.some(r=>r.kind==='click'&&r.id==='track'),'drag leaked a click');
  assert(stream.recorded.some(r=>r.kind==='dblclick'&&r.trusted));
  assert(stream.recorded.some(r=>r.kind==='input'&&r.trusted));
  assert.equal(stream.recorded.filter(r=>r.kind==='pointerdown').length,stream.recorded.filter(r=>r.kind==='pointerup').length);
  const movement=stream.recorded.filter(r=>r.kind==='pointermove'&&r.trusted);
  const held=movement.filter(r=>r.buttons===1);
  assert(movement.length>=20&&held.length>=5,'missing projected input path');
  assert(held.every((p,i)=>!i||p.x>=held[i-1].x));
  report.movement={all:movement.length,drag:held.length};
  report.events=stream.recorded;
  // Preserve the edited page. Reuse the clean page on the next navigation.
  const next=yield command('open',{url:url+'?other'});second=next.tab_id;
  assert.notEqual(second,tab);
  assert.equal(browser.status().count,2);assert.equal(browser.status().groups.length,1);
  const cleanView=(await face(url+'?other')).contents.id;
  const dark=await waitFor('contrasting single status on dark page',async()=>{
   const r=await guardState();return r.dark&&r.color!==light.color&&r;
  },3000);
  report.chrome.dark=dark;save();
  assert.equal(dark.lines,1);assert(!/标签页|舟记|·/.test(dark.status));await shot('navi-dark');
  const clean=yield command('open',{url:url+'?clean'});
  assert(clean.reused);assert.equal(clean.tab_id,second);assert.equal(browser.status().count,2);
  assert.equal((await face(url+'?clean')).contents.id,cleanView);
  const extra=yield command('open',{url:url+'?compare',disposition:'new_tab'});
  assert(![tab,second].includes(extra.tab_id));assert.equal(browser.status().count,3);
  assert.equal(browser.status().groups.length,1);
  assert((yield command('close',{tab_id:extra.tab_id,revision:extra.revision})).closed);
  Object.assign(report.reuse,{editedTabPreserved:true,cleanTabNavigated:true,explicitNewTab:true});
  const back=yield command('activate',{tab_id:tab});
  assert.equal(back.tab_id,tab);
  assert.equal((await face()).contents.id,view.id);
  assert.equal(await evaluate(view,()=>document.getElementById('name').value),'南港');
  const other=yield command('activate',{tab_id:second});
  const closed=yield command('close',{tab_id:second,revision:other.revision});
  assert(closed.closed);
  const list=yield command('tabs');assert.deepEqual(list.tabs.map(r=>r.tab_id),[tab]);
  const timeout=yield command('wait_for',{tab_id:tab,text:'不存在的货单',timeout_ms:0});
  assert.equal(timeout.wait_timed_out,true);
  const refused=yield command('close',{tab_id:tab});
  assert.equal(refused.missingRevision,true);
  assert.equal((await face()).contents.id,view.id);
  // Check the host independently with the same isolated owner. A different
  // task cannot consume the previous revision or discard the edited tab.
  const direct=args=>browser.execute('program/browser',args,undefined,true,'local-acceptance:2');
  const inspect=await direct({action:'snapshot',tab_id:tab});
  assert(inspect.ok);
  const unsafe=await direct({action:'close',tab_id:tab,revision:inspect.revision});
  assert(!unsafe.ok&&/edits/.test(unsafe.error));
  const old=await direct({action:'click',...lookup});
  assert(!old.ok&&/stale_snapshot/.test(old.error));
  const expired=await direct({action:'network_status',tab_id:tab});
  assert.equal(expired.history,'unavailable');
  assert.equal(await evaluate(view,()=>window.count),1);
  report.safety={editedTabKept:true,staleRejected:true,originalRequests:stock+missing};
  await checkActivity();
  const hand=yield command('handoff',{tab_id:tab,reason:'verification'});
  assert(hand.handed_over);
  const attempt=await direct({action:'snapshot',tab_id:tab});
  assert(!attempt.ok&&/human_control/.test(attempt.error));
  await new Promise(resolve=>setTimeout(resolve,3200));
  assert.equal((await direct({action:'tabs'})).tabs[0].control,'human');
  await shot('navi-handoff');
  await browser.userMessage('program/browser',async()=>({ok:true}),'resume-test');
  const fresh=await direct({action:'type',...input,value:'旧输入'});
  assert(!fresh.ok&&/snapshot_required/.test(fresh.error));
  assert((await direct({action:'snapshot',tab_id:tab})).ok);
  assert.equal(await evaluate(view,()=>document.getElementById('name').value),'南港');
  // A real host input during a running mouse approach must cancel before
  // the click. A fresh read and the host user-message path restore control.
  const ready=await direct({action:'find',tab_id:tab,name:'查询货单',role:'button'});
  const pathStarted=evaluate(view,()=>new Promise(resolve=>{
   window.addEventListener('pointermove',()=>resolve(true),{once:true});
   setTimeout(()=>resolve(false),2500);
  }));
  const underway=direct({action:'click',tab_id:tab,revision:ready.revision,element_id:ready.elements[0].id,result:'compact'});
  assert(await pathStarted,'cursor did not start');
  view.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,x:120,y:155});
  view.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,x:120,y:155});
  const interrupted=await underway;
  assert(!interrupted.ok&&/human_control/.test(interrupted.error),JSON.stringify(interrupted));
  assert.equal(stock,1);
  await browser.userMessage('program/browser',async()=>({ok:true}),'resume-click');
  await evaluate(view,()=>{
   const e=document.createElement('input');
   e.autocomplete='one-time-code';e.setAttribute('aria-label','本地验证');e.value='private-fixture';
   document.querySelector('main').append(e);
  });
  const sensitive=await direct({action:'find',tab_id:tab,name:'本地验证',role:'textbox'});
  assert.equal(sensitive.elements[0].needs_user,'verification');
  assert(!JSON.stringify(sensitive).includes('private-fixture'));
  const blocked=await direct({action:'type',tab_id:tab,revision:sensitive.revision,element_id:sensitive.elements[0].id,value:'test'});
  assert(blocked.handed_over&&!blocked.dispatched,JSON.stringify(blocked));
  assert.equal(await evaluate(view,()=>document.querySelector('[autocomplete=one-time-code]').value),'private-fixture');
  await evaluate(view,()=>document.querySelector('[autocomplete=one-time-code]').remove());
  await browser.userMessage('program/browser',async()=>({ok:true}),'resume-verified');
  report.cooperation={held:true,freshRequired:true,returned:true,interrupted:true,privateFieldPreserved:true};
  await evaluate(view,()=>{
   const q=document.createElement('button');
   q.textContent='角落目标';q.id='corner';q.style.cssText='position:fixed;top:4px;left:5px';
   q.onclick=()=>document.getElementById('receipt').textContent='已触及角落';
   document.querySelector('main').append(q);
   document.body.style.minHeight='1650px';
   const select=document.createElement('select');
   select.setAttribute('aria-label','区域选择');
   select.append(new Option('北','n'),new Option('南','s'));
   document.getElementById('more').after(select);
  });
  const byName=async (role,name,action,args={})=>{
   const found=await direct({action:'find',tab_id:tab,name,role});
   assert.equal(found.elements?.length,1,name);
   const result=await direct({action,tab_id:tab,revision:found.revision,element_id:found.elements[0].id,result:'compact',...args});
   assert(result.dispatched,result.error||action);return result;
  };
  const press=evaluate(view,()=>new Promise(resolve=>{
   document.getElementById('corner').addEventListener('pointerdown',()=>resolve(true),{once:true});
   setTimeout(()=>resolve(false),3000);
  })).then(async started=>{if(started){await new Promise(resolve=>setTimeout(resolve,84));const region=await view.capturePage({x:0,y:0,width:220,height:95},{stayAwake:true});fs.writeFileSync(path.join(folder,'navi-press.png'),region.toPNG());await shot('navi-click-pulse');}return started;});
  await byName('button','角落目标','click');
  assert(await press);assert.equal(await output(),'已触及角落');
  assert.equal(await evaluate(entry.surface,()=>document.querySelector('nav').inert),false);
  await byName('combobox','区域选择','select',{value:'s'});
  assert.equal(await evaluate(view,()=>document.querySelector('select').value),'s');
  await byName('textbox','目的地','fill',{value:'东港'});
  const focus=await direct({action:'snapshot',tab_id:tab});
  const key=await direct({action:'key',tab_id:tab,revision:focus.revision,key:'End',result:'compact'});
  assert(key.dispatched,key.error);
  assert.deepEqual(await evaluate(view,()=>[document.activeElement.value,document.activeElement.selectionStart]),['东港',2]);
  const scroll=async delta_y=>{
   const snap=await direct({action:'snapshot',tab_id:tab});
   const r=await direct({action:'scroll',tab_id:tab,revision:snap.revision,delta_y,result:'compact'});
   assert(r.dispatched,r.error);return r.effect.scroll_y;
  };
  // The page's emulated DPR can differ from the compositor scale. Compare
  // to a single native CSS scroll on the same surface instead of guessing.
  const reference=await evaluate(view,()=>{
   const before=scrollY;
   scrollTo({top:before+301,behavior:'instant'});
   const target=scrollY;
   scrollTo({top:before,behavior:'instant'});
   return {before,target};
  });
  const position=await scroll(301),expected=reference.target;
  report.scroll={position,expected};save();
  assert(Math.abs(position-expected)<.01,JSON.stringify(report.scroll));
  assert.equal(await scroll(-301),reference.before);
  report.additional={uncovered:true,select:true,fill:true,key:true,scroll:true};
  // A sticky bar permits one measured recovery. A fixed cover must never
  // be clicked through. Both endpoints are from the same observation.
  await evaluate(view,()=>{
   const lab=document.createElement('div');lab.id='lab';
   lab.innerHTML='<button style="position:absolute;top:780px;left:360px;z-index:70">吸顶下方按钮</button>'+
    '<div style="position:fixed;inset:0 0 auto;height:140px;z-index:90;background:white"></div>'+
    '<button style="position:fixed;left:330px;top:36px;z-index:80">固定遮罩下按钮</button>'+
    '<button style="position:fixed;left:320px;top:260px;z-index:80">滑块起点</button>'+
    '<a style="position:fixed;left:480px;top:260px;z-index:80" href="#unwanted">不能拖到链接</a>';
   document.body.append(lab);lab.dataset.clicks='0';
   lab.onclick=()=>{lab.dataset.clicks=String(+lab.dataset.clicks+1);};
   scrollTo({top:760,behavior:'instant'});
  });
  const observed=async name=>{
   const p=await direct({action:'find',tab_id:tab,name,role:'button'});
   assert.equal(p.elements?.length,1,name);
   return {tab_id:tab,revision:p.revision,element_id:p.elements[0].id};
  };
  const behind=await observed('吸顶下方按钮');
  const shapeBefore=await direct({action:'inspect',...behind});
  assert(shapeBefore.target.in_view&&!shapeBefore.target.center_hit,JSON.stringify(shapeBefore.target));
  const reached=await direct({action:'click',...behind,result:'compact'});
  assert(reached.dispatched,JSON.stringify(reached));
  const covered=await direct({action:'click',...await observed('固定遮罩下按钮'),result:'compact'});
  assert(!covered.ok&&/obscured/.test(covered.error),JSON.stringify(covered));
  const dragPage=await direct({action:'snapshot',tab_id:tab});
  const element=name=>dragPage.elements.find(e=>e.name===name).id;
  const unsafeDrop=await direct({action:'drag',tab_id:tab,revision:dragPage.revision,element_id:element('滑块起点'),target_id:element('不能拖到链接'),result:'compact'});
  assert(!unsafeDrop.ok&&/unsafe_drag/.test(unsafeDrop.error),JSON.stringify(unsafeDrop));
  assert.deepEqual(await evaluate(view,()=>[document.getElementById('lab').dataset.clicks,location.hash]),['1','']);
  report.targeting={stickyRecovered:true,coverBlocked:true,linkDropBlocked:true};
  // Same native scroll and same 130 controls. Compare serialized tool data,
  // not provider tokens. The explicit full path must stay available.
  await evaluate(view,()=>{
   const lab=document.getElementById('lab');lab.replaceChildren();
   for(let i=0;i<130;i++){
    const b=document.createElement('button');b.textContent='运单 '+i+' · 华南中转中心 目的地与入库时间';b.style.display='block';lab.append(b);
   }
  });
  const sample=async result=>{
   await evaluate(view,()=>scrollTo({top:0,behavior:'instant'}));
   const page=await direct({action:'snapshot',tab_id:tab});
   const r=await direct({action:'scroll',tab_id:tab,revision:page.revision,delta_y:301,...(result?{result}:{})});
   assert(r.ok,r.error);
   return {position:await evaluate(view,()=>scrollY),bytes:Buffer.byteLength(JSON.stringify(r)),
    controls:r.elements.length,scope:r.scope||'page'};
  };
  const full=await sample('full'),viewport=await sample();
  report.comparison={full,viewport,savedPercent:+((1-viewport.bytes/full.bytes)*100).toFixed(1)};save();
  assert.equal(full.controls,100);assert.equal(viewport.scope,'viewport');
  assert.equal(full.position,viewport.position);assert(full.position>0);
  assert(viewport.bytes<full.bytes&&viewport.controls>0&&viewport.controls<=20);
  await evaluate(view,()=>{document.getElementById('lab').remove();scrollTo({top:0,behavior:'instant'});});
  await evaluate(view,()=>{document.getElementById('corner').remove();document.body.style.minHeight='';});
  report.shots=shots;await shot('navi-restored');
  complete=true;
 }
 const script=run();
 async function respond({messages,tools}){
  const tool=tools.find(t=>(t.function||t).name==='browser');
  const actions=(tool?.function||tool)?.parameters?.properties?.action?.enum;
  for(const op of ['handoff','inspect','crop','hover','double_click','type','drag','point','network_start','network_status','network_stop','activate','close','stop','back','forward','reload'])assert(actions?.includes(op),'missing '+op);
  for(const op of ['evaluate','profile_create','plugin_approve','upload'])assert(!actions.includes(op));
  let last=messages.findLast(m=>m.role==='tool');
  if(report.phase==='tabs'){
   const pair=messages.filter(m=>m.role==='tool').slice(-2).map(m=>JSON.parse(m.content));
   assert(pair.every(r=>r.ok),'batched reads');
   const page=pair.find(r=>r.data?.revision)?.data;
   assert.equal(page?.tab_id,tab);
   phases.at(-1).batch={action:'snapshot',bytes:Buffer.byteLength(JSON.stringify(page))};
   last=messages.findLast(m=>m.role==='tool'&&JSON.parse(m.content).data?.tabs&&!JSON.parse(m.content).data?.revision);
  }
  let data;
  if(last){
   const parsed=JSON.parse(last.content);data=parsed.data;
   if(report.phase==='close'&&!parsed.ok&&/缺少 revision/.test(parsed.error?.message||'')){
    data={missingRevision:true};
   }else assert(parsed.ok,(data?.error||parsed.error?.message||'tool failed').slice(0,300));
   Object.assign(phases.at(-1),{elapsed_ms:Date.now()-started,bytes:Buffer.byteLength(JSON.stringify(data))});
  }
  const next=await script.next(data);
  if(next.done){save();return {content:'已核对页面、输入与两次原始请求，原标签已保留。'};}
  const action=next.value.action;report.phase=action;phases.push({action});save();started=Date.now();
  // Two read-only actions in the same model round exercise the shared
  // grouped row without relying on duplicate calls or overlapping input.
  const calls=action==='tabs'?[next.value,command('snapshot',{tab_id:tab})]:[next.value];
  return {content:null,tool_calls:calls.map((args,i)=>({id:'browser_'+phases.length+'_'+i,type:'function',function:{name:'browser',arguments:JSON.stringify(args)}}))};
 }
 const server=http.createServer(async(req,res)=>{
  if(req.method==='GET'){
   const address=req.url.split('?')[0];
   if(address==='/stock'){stock++;res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify([['001','西区',13],['002','南区',19],['003','北区',7]]));return;}
   if(address==='/absent'){missing++;res.writeHead(404).end();return;}
   if(address!=='/desk'){res.writeHead(204).end();return;}
   const dark=req.url==='/desk?other'?'<style>html,body{background:#161c26!important;color:#edf2fb}main{color:#eef4ff}header{background:#161c26!important}</style>':'';
   res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html+dark);return;
  }
  let reply;
  try{const chunks=[];for await(const chunk of req)chunks.push(chunk);reply=await respond(JSON.parse(Buffer.concat(chunks)));}
  catch(e){failed=e;report.failure=e.stack.slice(0,730);save();reply={content:'测试中断'};}
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:randomUUID(),model:'navi-lab',choices:[{index:0,message:{role:'assistant',...reply},finish_reason:reply.tool_calls?'tool_calls':'stop'}],usage:{prompt_tokens:32,completion_tokens:12,total_tokens:44}}));
 });
 try{
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const port=server.address().port;url='http://127.0.0.1:'+port+'/desk';
  configureModel(config,port,{models:['navi-lab']});
  const storage=require('../../Client/Desktop/src/paths.cjs').privatePath(config,'browser');
  fs.mkdirSync(storage,{recursive:true});
  fs.writeFileSync(path.join(storage,'preferences.json'),JSON.stringify({version:1,homepage:url+'?landing',search_engine:'auto',new_tab:'homepage'}),{flag:'wx'});
  await evaluate(home,()=>document.getElementById('browser-bubble').click());
  const landing=await waitFor('initial manual program',()=>{
   const t=browser.captureTarget();
   return t?.icon&&t?.surface&&t?.contents?.getURL()===url+'?landing'&&!t.contents.isLoadingMainFrame()&&t;
  },9000);
  initial={shell:landing.surface.id,icon:landing.icon.id,partition:landing.contents.session};
  await waitFor('idle compass with one status',()=>evaluate(landing.icon,()=>{
   const line=document.querySelector('.program-readout');
   return line?.checkVisibility()&&line.textContent==='浏览中'&&!!document.querySelector('.compass svg');
  }),5000);
  await waitFor('desktop compass visible',()=>evaluate(home,()=>{
   const el=document.querySelector('#browser-bubble>svg');return el&&getComputedStyle(el).opacity==='1';
  }),3000);
  await shot('navi-idle');
  id=(await rpc({action:'program_open',program:'browser'})).session.id;
  await rpc({action:'send',id,request_id:randomUUID(),message:'在本地页面测试目标识别、输入、网络和标签切换。'});
  await waitFor('Navi native workbench',async()=>{
   if(failed)throw failed;
   const state=await rpc({action:'snapshot',id});
   if(state.agent?.state==='failed')throw Error(state.agent.error||'Navi failed');
   return complete&&state.agent?.state==='completed';
  },110000);
  assert.equal((await rpc({action:'program_open',program:'browser'})).session.id,id);
  await checkActivity(true);
  report.phase='完成';report.sameSession=true;save();
 }finally{server.closeAllConnections();server.close();}
};
