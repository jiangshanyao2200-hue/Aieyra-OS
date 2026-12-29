'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const {randomUUID}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const {app,BrowserWindow,webContents}=require('electron');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const {checkMaterial}=require('../../核心/OS/AIDEBUG/settings-controls/topbar-material.cjs');
const paths=require('../../核心/OS/Client/Desktop/src/config.cjs');
const faults=require('./replay-cases.cjs');

async function run(q,ctx){
 const replay=scenes[q.scene];
 if(!Object.hasOwn(scenes,q.scene)||q.fault!==undefined&&!Object.hasOwn(faults[q.scene]??{},q.fault))throw Error('Unknown replay or fixture');
 const {report,save,probe,rememberResources}=ctx;
 const receipt={id:randomUUID(),scene:q.scene,fault:q.fault??null,checks:[]};
 (report.replays??=[]).push(receipt);save();
 const check=async(id,body,failureSurface='home')=>{
   const first=report.actions.length,started=performance.now();
   const row={id,status:'blocked'};receipt.checks.push(row);save();
  try{row.value=await body(phase=>{row.phase=phase;save();});row.status='pass';ctx.progress?.(receipt.checks.length,id);return row.value;}
  catch(error){
   row.status=error.code==='ERR_ASSERTION'?'fail':'blocked';row.detail=error.message;receipt.firstBreak??=id;
   // Store the failing fixture line only. Host paths, response payloads and
   // local user names do not belong in a shareable failure location.
   const source=String(error.stack||'').match(/\b(replays|foundation|studio|partners(?:-artist|-brief)?|handover|reading|link|desktop-wire|session|environment|launcher-check|library-check|neural-(?:check|audit|energy))\.cjs:(\d+):(\d+)/);
   if(source)row.source=source[0];
   try{row.value={shot:await picture(typeof failureSurface==='function'?failureSurface():failureSurface)};}catch(capture){row.detail+='；采集受阻：'+capture.message;}
   throw error;
  }
   finally{row.durationMs=Math.round(performance.now()-started);row.actions=report.actions.length>first?[report.actions[first].step,report.actions.at(-1).step]:[];save();}
 };
 const picture=async(surface='home')=>{
  await rememberResources();
  const captured=await probe.command({op:'capture',surface});
  const file=captured.images.find(row=>row.file)?.file;
  if(!file)throw Error('未采集到 '+surface+' 的非空窗口帧');
  return file;
 };
 await wire.waitFor('首页可交互',()=>wire.evaluate(ctx.home,()=>document.body.dataset.land==='ring'&&document.getElementById('dock-sessions')?.checkVisibility()),12000);
 await replay({...ctx,probe:{...probe,command:action=>probe.command({...action,frames:false})},check,picture,fault:q.fault});
 return receipt;
}

function desktopSize(owner,probe){
 const old=owner.getSize(),minimum=owner.getMinimumSize();
 return {
  async set(width){
   owner.setMinimumSize(440,480);
   const resized=await probe.command({op:'resize',width,height:720});
   // Electron may resize the native view and commit its CSS viewport on different frames.
   // Always read both again after the resize, including after a DPI/zoom change.
   const samples=[];
   return wire.waitFor('原生窗口与页面同步到 '+width+' DIP',async()=>{
    const {viewport}=await probe.command({op:'viewport'});
    const surface=(await probe.command({op:'surfaces'})).find(row=>row.page==='home'&&row.visible);
    const actual=owner.getSize()[0];
    samples.push([actual,surface?.bounds.width,viewport.width,surface?.zoom]);
    if(Math.abs(actual-width)>2||!surface||Math.abs(viewport.width*surface.zoom-surface.bounds.width)>3)return false;
    if(!(width<800?viewport.width<800:viewport.width>=1050))return false;
    return {...viewport,zoom:surface.zoom};
   },4200).catch(error=>{
    error.message+=' '+JSON.stringify({initial:resized.size,samples:samples.slice(-4)});
    throw error;
   });
  },
  restore(){owner.setMinimumSize(...minimum);owner.setSize(...old);}
 };
}

function watchPopupOpen(page){
 const samples=[],sent=[],listeners=new Map();
 const observe=win=>{
  const wc=win.webContents,send=wc.send,channel=page==='tooltip'?'tip:frame':'surface-menu:frame';
  wc.send=function(name,frame,...args){
   if(name===channel)sent.push({phase:frame.phase||'content',id:frame.id,revision:frame.revision,visible:win.isVisible()});
   return send.call(this,name,frame,...args);
  };
  const onShow=()=>{
   if(!win.webContents.getURL().split('#')[0].endsWith('/'+page+'.html'))return;
   samples.push({opacity:win.getOpacity(),bounds:win.getBounds()});
  };
  listeners.set(win,()=>{if(!wc.isDestroyed())wc.send=send;if(!win.isDestroyed())win.removeListener('show',onShow);});win.on('show',onShow);
 };
 const created=(_event,win)=>observe(win);
 BrowserWindow.getAllWindows().forEach(observe);app.on('browser-window-created',created);
 return {sent,samples,finish(win){
  assert.equal(samples.length,1,'原生浮层首次显示次数：'+JSON.stringify(samples));
  assert.equal(samples[0].opacity,1,'原生浮层提前显示：'+JSON.stringify(samples[0]));
  assert.deepEqual(samples[0].bounds,win.getBounds(),'原生浮层显示后才完成尺寸');
  const prepared=sent.find(row=>row.phase==='prepare');
  assert(prepared&&!prepared.visible,'准备内容时原生浮层必须保持隐藏');
  return samples[0];
 },close(){app.removeListener('browser-window-created',created);for(const stop of listeners.values())stop();}};
}

async function readModelMenu({home,owner,probe,picture}){
 const opening=watchPopupOpen('surface-menu');
 try{
  await probe.command({op:'click',selector:'#model-display',ms:0});
  const surface=await probe.command({op:'wait-surface',surface:'surface-menu',ms:4500})
   .catch(error=>{error.message+=' · '+JSON.stringify(opening.sent);throw error;});
  const wc=webContents.fromId(surface.id),win=BrowserWindow.fromWebContents(wc);
  const firstShow=opening.finish(win);
  const menuReady=await wire.waitFor('模型切换菜单呈现',()=>wire.evaluate(wc,()=>{
   const root=document.querySelector('.ui-topbar-menu'),items=[...root?.querySelectorAll('[role=menuitemradio]')||[]];
   return root&&getComputedStyle(root).opacity==='1'&&items.length&&{
    count:items.length,checked:items.filter(b=>b.getAttribute('aria-checked')==='true').length,
    radius:getComputedStyle(root).borderBottomLeftRadius,
    scrollbar:getComputedStyle(root.querySelector('.surface-model-list')).scrollbarWidth,height:root.clientHeight,
    scrollHeight:root.querySelector('.surface-model-list').scrollHeight,
   };
  }),4000);
  const seam=await wire.evaluate(home,()=>document.getElementById('status-anchor').getBoundingClientRect().bottom);
  const menuTop=win.getBounds().y-owner.getContentBounds().y,zoom=home.getZoomFactor();
  assert(Math.abs(menuTop-Math.floor(seam*zoom))<=1,'模型切换菜单与顶栏存在间隙');
  const menuMaterial=await checkMaterial(home,wc,'.ui-topbar-menu',win);
  const menuShot=await picture(surface.id);
  await probe.command({op:'key',key:'Escape',surface:surface.id});
  await probe.command({op:'wait-surface',surface:'surface-menu',visible:false});
  await wire.waitFor('模型按钮恢复收起状态',()=>wire.evaluate(home,()=>document.getElementById('model-display').getAttribute('aria-expanded')==='false'));
  return {menuReady,firstShow,menuTop,seam,menuMaterial,menuShot};
 }finally{opening.close();}
}

async function popups({home,owner,config,officialAccount,handlers,probe,check,picture}){
 const size=desktopSize(owner,probe);
 const call=q=>probe.command(q),wait=(surface,visible=true)=>call({op:'wait-surface',surface,visible,ms:4500});
 wire.configureModel(config,1,{models:['wire-alpha','wire-beta','deepseek-v4-pro']});
 {
  const {settings,version}=paths.load(config);
  const [a,b,deepSeek]=settings.api_profiles;
  deepSeek.compact_at_tokens=0;
  Object.assign(a,{compact_at_tokens:0,context_window:64000,context_window_source:'user_config'});
  Object.assign(b,{context_window:2000000,context_window_source:'provider_catalog'});
  paths.save(config,require('../../核心/OS/Client/Desktop/src/model-pool.cjs').synchronize(settings),version);
 }
 try{
  // AI-CHECK: popups.models | visual | high
  await check('popups.models',async()=>{
   await size.set(1180);
   const first=await readModelMenu({home,owner,probe,picture});
   const reopened=await readModelMenu({home,owner,probe,picture});
   await size.set(640);
   const narrow=await readModelMenu({home,owner,probe,picture});
   for(const sample of [first,reopened,narrow]){
    assert.equal(sample.menuReady.count,3,'模型菜单必须呈现三条样本');
    assert.equal(sample.menuReady.checked,1,'只应有一个当前模型');
   }
   // Verify clicking a model row opens inline parameter drawer (thinking + context + protocol badge + confirm -> actually persists)
   await size.set(1180);
   await call({op:'click',selector:'#model-display',ms:0});
   const paramSurface=await wait('surface-menu');
   const paramWc=webContents.fromId(paramSurface.id);
   const filter=await wire.evaluate(paramWc,()=>{
    const input=document.querySelector('.surface-model-search'),title=document.querySelector('.surface-model-title');
    const a=title.getBoundingClientRect(),b=input.getBoundingClientRect();
    function search(q){
     input.value=q;input.dispatchEvent(new Event('input'));
     return [...document.querySelectorAll('.surface-model-item:not([hidden]) .surface-model-name')].map(el=>el.textContent);
    }
    const matched=search('deepseek-v4'),empty=search('zzzzz').length===0&&!document.querySelector('.surface-model-empty').hidden;
    return {aligned:a.right<=b.left&&a.top<b.bottom&&b.top<a.bottom,matched,empty,current:title.querySelector('strong')?.textContent,restored:search('').length};
   });
   assert.deepEqual(filter,{aligned:true,matched:['DeepSeek V4 Pro'],empty:true,current:'wire-alpha',restored:3});
   const paramDrawer=await wire.evaluate(paramWc,async()=>{
    const items=[...document.querySelectorAll('.surface-model-item > button[role=menuitemradio]')];
    const zero=items.find(row=>row.textContent.includes('wire-alpha'))||items[0];
    zero.click();
    await new Promise(r=>setTimeout(r,160));
    const disabled={
     value:zero.nextElementSibling.querySelector('.sm-ctx-val')?.textContent,
     limit:zero.nextElementSibling.querySelector('.sm-ctx-max')?.textContent||'',
     badge:zero.querySelector('.surface-model-meta')?.textContent
    };
    const target=items.find(row=>row.textContent.includes('wire-beta'));
    target?.click();
    await new Promise(r=>setTimeout(r,140));
    const drawer=target?.nextElementSibling;
    const valBtn=drawer?.querySelector('.sm-ctx-val');
    const valInput=drawer?.querySelector('.sm-ctx-edit');
    let cap;
    if(valBtn&&valInput){
     valBtn.click();
     valInput.value='1.5M';
     valInput.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
     cap=valBtn.textContent;
     valBtn.click();
     valInput.value='128K';
     valInput.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
     await new Promise(r=>setTimeout(r,80));
    }
    return {
     disabled,cap,limit:drawer?.querySelector('.sm-ctx-max')?.textContent||'',
     opened:!!drawer&&!drawer.hidden&&drawer.classList.contains('surface-model-drawer'),
     hasRange:!!drawer?.querySelector('.sm-range'),
     hasConfirm:!!drawer?.querySelector('.sm-btn-confirm'),
     hasProto:!!drawer?.querySelector('.sm-proto-badge'),
     ctxEdited:drawer?.querySelector('.sm-ctx-val')?.textContent?.trim()||'',
    };
   });
   assert(paramDrawer.opened&&paramDrawer.hasRange&&paramDrawer.hasConfirm&&paramDrawer.ctxEdited==='128K','点击模型后必须展开参数下拉面板并可编辑上下文：'+JSON.stringify(paramDrawer));
   assert(paramDrawer.disabled.value==='关闭'&&paramDrawer.disabled.badge.includes('关闭')&&!paramDrawer.disabled.limit&&paramDrawer.cap==='1M'&&paramDrawer.limit==='Max 2M',JSON.stringify(paramDrawer));
   const paramShot=await picture(paramSurface.id);
   await wire.evaluate(paramWc,()=>{document.querySelector('.surface-model-drawer:not([hidden]) .sm-btn-confirm')?.click();});
   await wait('surface-menu',false);
   await wire.waitFor('确认应用后新上下文阈值写入配置',()=>{
    const saved=paths.load(config).settings.api_profiles||[];
    return saved.some(p=>p.compact_at_tokens===128000);
   },5000);
   assert.equal(paths.load(config).settings.api_profiles.find(p=>p.model==='wire-alpha').compact_at_tokens,0);
   const confirmTarget=async(disable)=>{
    await wire.waitFor('等待模型面板还原',()=>wire.evaluate(home,()=>{
     const b=document.querySelector('#model-display');return b&&!b.disabled&&b.getAttribute('aria-expanded')==='false';
    }),4500);
    await call({op:'click',selector:'#model-display',ms:0});
    const id=(await wait('surface-menu')).id,wc=webContents.fromId(id);
    const readback=await wire.evaluate(wc,async disable=>{
     const choice=[...document.querySelectorAll('.surface-model-item > button[role=menuitemradio]')].find(x=>x.textContent.includes('wire-beta'));
     if(!choice)throw Error('未找到指定测试模型');
     choice.click();
     await new Promise(r=>setTimeout(r,250));
     const drawer=choice.nextElementSibling,button=drawer.querySelector('.sm-ctx-val'),input=drawer.querySelector('.sm-ctx-edit');
     const before=button.textContent;
     button.click();
     if(disable)input.value='0';
     input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
     return {before,after:button.textContent,alt:button.getAttribute('aria-label')};
    },disable);
    const shot=await picture(id);
    await wire.evaluate(wc,()=>document.querySelector('.surface-model-drawer:not([hidden]) .sm-btn-confirm').click());
    await wait('surface-menu',false);
    return {...readback,shot};
   };
   const off=await confirmTarget(true);
   assert(off.before==='128K'&&off.after==='关闭'&&off.alt.includes('关闭'),JSON.stringify(off));
   await wire.waitFor('显式关闭写入当前配置',()=>paths.load(config).settings.api_profiles.find(p=>p.model==='wire-beta').compact_at_tokens===0,4800);
   const retained=await confirmTarget(false);
   assert(retained.before==='关闭'&&retained.after==='关闭',JSON.stringify(retained));
   await delay(240);
   assert(paths.load(config).settings.api_profiles.every(p=>p.compact_at_tokens===0));
   // Keep the synthetic 2M catalog test above distinct from the known
   // DeepSeek profile, whose context limit comes from the model catalog.
   await call({op:'click',selector:'#model-display',ms:0});
   const pick=webContents.fromId((await wait('surface-menu')).id);
   const limit=await wire.evaluate(pick,async()=>{
    const button=[...document.querySelectorAll('[role=menuitemradio]')].find(row=>row.textContent.includes('DeepSeek V4 Pro'));
    if(!button)throw Error('菜单缺少 DeepSeek V4 Pro');
    button.click();await new Promise(resolve=>setTimeout(resolve,260));
    const drawer=button.nextElementSibling;
    const limit=drawer.querySelector('.sm-ctx-max')?.textContent;
    drawer.querySelector('.sm-btn-confirm').click();
    return limit;
   });
   await wait('surface-menu',false);
   assert.equal(limit,'Max 1M');
   const label=await wire.waitFor('切换后顶栏显示 DeepSeek 的名称和版本',()=>wire.evaluate(home,()=>{
    const el=document.getElementById('model-name'),button=document.getElementById('model-display');
    if(el.textContent!=='DeepSeek V4 Pro'||getComputedStyle(el).opacity!=='1'||button.dataset.expanded!=='true')return false;
    return {name:el.textContent,width:el.getBoundingClientRect().width,clipped:el.scrollWidth>el.clientWidth+1};
   }),5500);
   assert(label.width>0&&!label.clipped,JSON.stringify(label));
   const modelShot=await picture();
   return {first,reopened,narrow,filter,paramDrawer,paramShot,off,retained,label,limit,modelShot};
  });
  // AI-CHECK: popups.cancel | function | high
  await check('popups.cancel',async()=>{
   const opening=watchPopupOpen('surface-menu'),conversation=handlers.get('conversation');
   let blocked,release;
   const entered=new Promise(r=>{blocked=r;}),gate=new Promise(r=>{release=r;});
   handlers.set('conversation',async(p,...args)=>{
    if(p.action==='models'){blocked();await gate;}
    return conversation(p,...args);
   });
   try{
    await call({op:'click',selector:'#model-display',ms:0});
    await wire.bounded('模型列表读取尚未完成',()=>entered,3500);
    await call({op:'key',key:'Escape',ms:0});
    release();
    await delay(300);
    await wait('surface-menu',false);
    assert.deepEqual(opening.samples,[],'已取消的模型列表不能迟到弹出');
    assert.equal(await wire.evaluate(home,()=>document.querySelector('#model-display').getAttribute('aria-expanded')),'false');
   }finally{release();handlers.set('conversation',conversation);opening.close();}
   return readModelMenu({home,owner,probe,picture});
  });
  // AI-CHECK: popups.tooltips | visual | medium
  await check('popups.tooltips',async()=>{
   const status=officialAccount.status,state={signedIn:true,user:{id:'aidebug',name:'样本账号',quota:1500000,usedQuota:500000,requestCount:8}};
   officialAccount.status=()=>state;home.send('workspace:accountChanged',state);
   try{
    const result=[];
    for(const [selector,preview] of [['#account-status',false],['#dock-home',true]]) {
     const opening=watchPopupOpen('tooltip');
     try{
      await call({op:'hover',selector,ms:680});
      const surface=await wait('tooltip'),wc=webContents.fromId(surface.id),win=BrowserWindow.fromWebContents(wc);
      const shown=await wire.waitFor('提示卡内容',()=>wire.evaluate(wc,wantPreview=>{
       const tip=document.querySelector('#tip');
       return getComputedStyle(tip).opacity==='1'&&(wantPreview?tip.querySelector('img')?.naturalWidth>0:tip.textContent.includes('$3.00')&&tip.textContent.includes('请求次数'));
      },preview),4500);
      const firstShow=opening.finish(win),shot=await picture(surface.id);
      result.push({selector,shown,firstShow,shot});
      await call({op:'leave',selector,ms:400});await wait('tooltip',false);
     }finally{opening.close();}
    }
    return result;
   }finally{officialAccount.status=status;home.send('workspace:accountChanged',status());}
  });
  // AI-CHECK: popups.click-ownership | function | high
  await check('popups.click-ownership',async()=>{
   const status=officialAccount.status,refresh=officialAccount.refresh;
   const account={signedIn:true,user:{id:'aidebug',name:'样本账号',quota:1500000,usedQuota:500000,requestCount:8}};
   officialAccount.status=()=>account;officialAccount.refresh=async()=>account;home.send('workspace:accountChanged',account);
   try{
    await size.set(640);
    await call({op:'hover',selector:'#account-status',ms:680});await wait('tooltip');
    await call({op:'click',selector:'#account-status',ms:0});
    const card=await wait('surface-menu');
    await call({op:'leave',selector:'#account-status',ms:680});
    await wait('tooltip',false);
    assert.equal((await wait('surface-menu')).id,card.id);
    assert.equal(await wire.evaluate(home,()=>document.querySelector('#account-status').getAttribute('aria-expanded')),'true');
    const shot=await picture(card.id);
    await call({op:'key',surface:card.id,key:'Escape'});await wait('surface-menu',false);
    await call({op:'click',selector:'#account-status',ms:0});await wait('surface-menu');
    await call({op:'click',selector:'#dock-home',ms:0});await wait('surface-menu',false);
    wire.configureModel(config,1,{models:['wire-alpha',...Array.from({length:32},(_,i)=>'wire-model-'+String(i+1).padStart(2,'0'))]});
    await readModelMenu({home,owner,probe,picture}).then(r=>{
     assert(r.menuReady.count>20);
     assert(r.menuReady.height<=384&&r.menuReady.scrollHeight>r.menuReady.height);
     assert.equal(r.menuReady.scrollbar,'none');
    });
    return {pointerStayed:true,outsideDismiss:true,escapeDismiss:true,scrollableWithoutBar:true,shot};
   }finally{officialAccount.status=status;officialAccount.refresh=refresh;home.send('workspace:accountChanged',status());}
  });
  // AI-CHECK: popups.notices | visual | high
  await check('popups.notices',async()=>{
   const opening=watchPopupOpen('surface-menu');
   try{
    await size.set(1180);
    await settingsControls(probe).open('appearance');
    await wire.evaluate(home,()=>window[Symbol.for('aieyra.system.notices')].report({title:'浮层回放样本',reason:'检查原生通知首帧'}));
    await call({op:'click',selector:'#system-bubble',ms:0});
    const surface=await wait('surface-menu'),wc=webContents.fromId(surface.id),win=BrowserWindow.fromWebContents(wc);
    const firstShow=opening.finish(win);
    const content=await wire.waitFor('原生通知首批条目',()=>wire.evaluate(wc,()=>{
     const panel=document.querySelector('.notice-panel'),row=panel?.querySelector('summary');
     return row&&getComputedStyle(panel).opacity==='1'&&row.textContent;
    }),4000);
    assert(content.includes('检查原生通知首帧'),content);
    const shot=await picture(surface.id);
    // A final frame cannot detect a menu that closed on blur and reopened
    // on mouseup. Observe every expanded transition during repeat clicks.
    await wire.evaluate(home,()=>{
     const bell=document.getElementById('system-bubble'),log=[];
     const watch=new MutationObserver(rows=>{for(const row of rows)log.push(row.oldValue);});
     watch.observe(bell,{attributes:true,attributeFilter:['aria-expanded'],attributeOldValue:true});
     window.__bellFixture={bell,watch,log,view:document.body.dataset.view};
    });
    for(const visible of [false,true,false,true]){
     await call({op:'click',selector:'#system-bubble',ms:25});
     await wait('surface-menu',visible);
    }
    await delay(480);
    const more=await wait('surface-menu');
    const toggles=await wire.evaluate(home,()=>{
     const {bell,log,watch,view}=window.__bellFixture;
     watch.disconnect();delete window.__bellFixture;
     const states=log.concat(bell.getAttribute('aria-expanded')).filter((v,i,a)=>!i||v!==a[i-1]);
     return {states,same:document.body.dataset.view===view};
    });
    assert(toggles.same);assert.deepEqual(toggles.states,['true','false','true','false','true']);
    await call({op:'key',key:'Escape',surface:more.id});await wait('surface-menu',false);
    await delay(340);await wait('surface-menu',false);
    return {content,firstShow,shot,toggles};
   }finally{
    opening.close();
    await call({op:'click',selector:'#api-bubble'}).catch(()=>{});
   }
  });
 }finally{size.restore();}
}

async function pagination({home,owner,handlers,probe,check,picture}){
 const call=q=>probe.command(q),settings=settingsControls(probe),size=desktopSize(owner,probe);
 const remember=(wc,selector)=>wire.evaluate(wc,selector=>{
  window[Symbol.for('aieyra.aidebug.pagination')]=document.querySelector(selector);
 },selector);
 const pageState=(wc,selector)=>wire.evaluate(wc,selector=>{
  const node=document.querySelector(selector);
  return {same:node===window[Symbol.for('aieyra.aidebug.pagination')],focused:document.activeElement===node,
   busy:node?.getAttribute('aria-disabled')==='true',current:node?.getAttribute('aria-current')==='page'};
 },selector);
 try{
  await size.set(1180);
  // AI-CHECK: pages.history | function | high
  await check('pages.history',async()=>{
   const original=handlers.get('history'),requested=[];
   handlers.set('history',async(p,...args)=>{
    if(!p.all_history||!p.page)return original(p,...args);
    requested.push(p.page);return {ok:true,page:p.page,pages:23,entries:[]};
   });
   const label='#panel .hx-page-toggle',strip='#panel .hx-page-strip';
   try{
    // The preloaded settings view may still own keyboard focus. Exercise
    // the real drawer's focus return before using the history shortcut.
    await call({op:'click',selector:'#dock-sessions',ms:400});
    await call({op:'wait',selector:'#sd-tab-people',ms:4000});
    await call({op:'click',selector:'#dock-sessions',ms:450});
    await wire.waitFor('首页拥有键盘焦点',()=>home.isFocused()&&wire.evaluate(home,()=>
     document.getElementById('dock-sessions')?.getAttribute('aria-expanded')==='false'),4000);
    await call({op:'key',key:'h',modifiers:['control']});
    await call({op:'wait',selector:label,ms:4000});
    await call({op:'click',selector:label});
    const read=()=>wire.evaluate(home,()=>[...document.querySelectorAll('#panel .hx-page-strip .ui-page-number')].map(n=>Number(n.textContent)));
    await wire.waitFor('历史首组十个号码',async()=>{const a=await read();return a.length===10&&a;},4000);
    assert.deepEqual(await read(),[1,2,3,4,5,6,7,8,9,10]);
    const marker=strip+' [aria-label="第 8 页"]';
    await remember(home,marker);
    const before=requested.length;
    await call({op:'click',selector:strip+' [aria-label="下一组页码"]'});
    assert.deepEqual(await read(),[7,8,9,10,11,12,13,14,15,16]);
    assert.equal(requested.length,before,'翻组不能读取另一个档案页');
    assert((await pageState(home,marker)).same,'页码重叠时应复用原节点');
    const shot=await picture();
    await call({op:'click',selector:strip+' [aria-label="第 16 页"]'});
    await wire.waitFor('历史定位第十六页',()=>wire.evaluate(home,sel=>document.querySelector(sel)?.textContent==='16',label),4000);
    assert.equal(requested.at(-1),16);
    assert(await wire.evaluate(home,sel=>document.activeElement===document.querySelector(sel),label),'焦点应回到页码圆钮');
    return {requested,first:[1,10],shifted:[7,16],shot};
   }finally{handlers.set('history',original);await call({op:'key',key:'Escape'}).catch(()=>{});}
  });
  // AI-CHECK: pages.requests | ui | high
  await check('pages.requests',async()=>{
   const original=handlers.get('account'),requested=[];
   let unblock;
   const waiting=new Promise(resolve=>{unblock=resolve;});
   handlers.set('account',async(p,...args)=>{
    if(p.action!=='requests_local')return original(p,...args);
    requested.push(p.page);
    if(p.page===2)await waiting;
    return {ok:true,total:53,summary:{requests:53,input:12,output:10},roles:[],models:[],
     rows:Array.from({length:p.page===2?3:50},()=>({at:'2026-01-01T00:00:00Z',role:'matrix',model:'翻页样本',input:12,output:10}))};
   });
   const first='#request-pages [aria-label="第 1 页"]',second='#request-pages [aria-label="第 2 页"]';
   try{
    const wc=await settings.open('requests');
    await wire.waitFor('本机请求记录有两页',()=>wire.evaluate(wc,sel=>!!document.querySelector(sel),second),5000);
    await remember(wc,second);
    await settings.click(second,{ms:0});
    await wire.waitFor('等待第二页响应',async()=>requested.includes(2)&&(await pageState(wc,second)).busy,4000);
    // 零闪烁守卫：等待新数据时必须保留旧表格行，禁止先清空成 0 行造成闪白塌陷
    const keptRows=await wire.evaluate(wc,()=>document.querySelectorAll('#request-rows tr').length);
    assert(keptRows>=50,'请求记录切换/翻页等待期间清空了旧表格（会引发闪烁塌陷）：'+keptRows);
    const busy=await pageState(wc,second);
    assert.deepEqual(busy,{same:true,focused:true,busy:true,current:true},'读取期间不能丢掉当前按钮和焦点');
    await wire.evaluate(wc,sel=>{document.querySelector(sel).click();},first);
    assert.equal(requested.filter(page=>page===1).length,1,'忙态不能提交另一页');
    unblock();
    await wire.waitFor('第二页显示三条记录',()=>wire.evaluate(wc,()=>document.querySelectorAll('#request-rows tr').length===3),5000);
    // 切换时间范围（如 7 天）同样不能先清空旧行
    const rangeBtn='#request-range button[data-days="7"]';
    const beforeSwitchRows=await wire.evaluate(wc,()=>document.querySelectorAll('#request-rows tr').length);
    await wire.evaluate(wc,sel=>{
     const rowsBox=document.getElementById('request-rows');
     window.__aidebugRowDrop=0;
     const mo=new MutationObserver(()=>{if(rowsBox.children.length===0)window.__aidebugRowDrop++;});
     mo.observe(rowsBox,{childList:true});
     window.__aidebugStopMo=()=>mo.disconnect();
     document.querySelector(sel)?.click();
    },rangeBtn);
    await wire.waitFor('切换时间范围后完成刷新',()=>wire.evaluate(wc,()=>document.querySelectorAll('#request-rows tr').length>0),4000);
    const dropped=await wire.evaluate(wc,()=>{window.__aidebugStopMo?.();return window.__aidebugRowDrop||0;});
    assert.equal(dropped,0,'切换请求记录筛选时发生空表闪烁（rows 曾归零）');
    const done=await pageState(wc,second);
    return {busy,done,requested,keptRows,beforeSwitchRows,zeroFlicker:dropped===0,shot:await picture('settings')};
   }finally{unblock();handlers.set('account',original);}
  },'settings');
  // AI-CHECK: pages.themes | ui | medium
  await check('pages.themes',async()=>{
   const original=handlers.get('themeLibrary');
   const items=(count,from=0)=>Array.from({length:count},(_,i)=>({
    id:'fixture-theme-'+(i+from),digest:String(i+from),title:'背景样本 '+(i+from+1),author:{name:'本机样本'},likes:0,status:'approved',category:'background',
   }));
   const avatars=Array.from({length:26},(_,i)=>({
    id:'fixture-avatar-'+i,digest:String(i),title:'头像样本 '+(i+1),author:{name:'本机样本'},likes:0,status:'approved',category:'avatar',preview:true,
   }));
   const chosenAvatars=[];
   let avatarArt,mode='wide',retryAllowed=false;
   handlers.set('themeLibrary',(p,...args)=>{
    if(p.action==='list'&&p.category==='avatar')return {ok:true,items:avatars};
    if(p.action==='image'&&typeof p.id==='string'&&p.id.startsWith('fixture-avatar-'))return {ok:true,src:avatarArt};
    if(p.action==='prepare'&&p.target==='avatar'){
     chosenAvatars.push({id:p.id,digest:p.digest,target:p.target});
     return {ok:true,value:avatarArt,rotation:{mode:'theme',id:p.id,digest:p.digest}};
    }
    if(p.action!=='list'||p.category!=='background')return original(p,...args);
    if(mode!=='recover')return {ok:true,items:items(mode==='wide'?26:242)};
    if(!p.cursor)return {ok:true,items:items(24),nextCursor:'fixture-next'};
    return retryAllowed?{ok:true,items:items(10,24)}:{ok:false,error:'本机样本读取失败'};
   });
   const picker='.theme-picker[open]',trigger='#background-choose',scroll=p=>call({op:'scroll',surface:'settings',selector:picker+' .theme-results',dy:p});
   const button=n=>picker+' .ui-page-number[aria-label="第 '+n+' 页"]';
   const layout=(wc,selector)=>wire.evaluate(wc,sel=>{
    const dialog=document.querySelector('.theme-picker[open]'),list=dialog.querySelector('.theme-results');
    const targets=[...dialog.querySelectorAll(sel)],bar=dialog.querySelector('.theme-pages').getBoundingClientRect(),box=dialog.getBoundingClientRect();
    const hit=targets.length>0&&targets.every(node=>{
     const rect=node.getBoundingClientRect();
     return rect.width>0&&rect.bottom<=Math.min(box.bottom,innerHeight)&&rect.right<=Math.min(box.right,innerWidth)&&
      node.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    });
    return {hit,bar:bar.top,count:targets.length,scrollTop:list.scrollTop,scrollable:list.scrollHeight>list.clientHeight};
   },selector);
   const titles=(wc,title)=>wire.waitFor('主题目录显示 '+title,()=>wire.evaluate(wc,label=>{
    const found=[...document.querySelectorAll('.theme-picker[open] .theme-title')].map(n=>n.textContent);
    return found.includes(label)&&found;
   },title),5000);
   const dismiss=async(wc,opener=trigger)=>{
    await settings.key('Escape');
    assert(await wire.evaluate(wc,selector=>!document.querySelector('.theme-picker[open]')&&document.activeElement===document.querySelector(selector),opener),'关闭选择器应回到打开它的按钮');
   };
   try{
    const wc=await settings.open('profile'),second=button(2);
    await settings.click(trigger);
    await settings.wait(second,5500);
    const before=await layout(wc,'.ui-page-number');
    assert(before.scrollable&&before.hit,'画廊滚动不能把页码推到视口外');
    await remember(wc,second);
    await settings.click(second);
    const results=await titles(wc,'背景样本 26');
    assert.deepEqual(results,['背景样本 25','背景样本 26']);
    assert.deepEqual(await pageState(wc,second),{same:true,focused:true,busy:false,current:true});
    assert(Math.abs((await layout(wc,'.ui-page-number')).bar-before.bar)<1,'前后页的页码条应停在同一位置');
    const shot=await picture('settings');
    await dismiss(wc);
    mode='narrow';
    const viewport=await size.set(520);
    await wire.evaluate(wc,s=>document.querySelector(s).scrollIntoView({block:'center'}),trigger);
    await settings.click(trigger);
    const tenth=button(10);
    await settings.wait(tenth,5500);
    const narrow=await layout(wc,'.ui-page-number');
    assert(narrow.scrollable&&narrow.hit&&narrow.count===10,'窄窗必须同时看到十个已知页码');
    assert(await wire.evaluate(wc,()=>{
     const input=document.querySelector('.theme-picker[open] .theme-page-jump'),button=input.nextElementSibling;
     return button.textContent==='跳转'&&Math.abs(input.getBoundingClientRect().top-button.getBoundingClientRect().top)<2;
    }),'窄窗跳转按钮不能与输入框分到两行');
    await scroll(510);
    const scrolled=await layout(wc,'.ui-page-number');
    assert(scrolled.hit&&scrolled.scrollTop>0&&Math.abs(scrolled.bar-narrow.bar)<1,'滚轮只滚卡片，不能带走页码条');
    await remember(wc,tenth);await settings.click(tenth);
    const tenthPage=await titles(wc,'背景样本 217');
    assert.equal(tenthPage.length,24);
    let turned;
    await wire.waitFor('换页后卡片回到顶部、页码条仍在原位',async()=>{
     turned=await layout(wc,'.ui-page-number');
     return turned.hit&&turned.scrollTop<=1&&Math.abs(turned.bar-narrow.bar)<1;
    },1600).catch(()=>assert.fail('换页后须回到卡片顶部，页码条不动：'+JSON.stringify({narrow,scrolled,turned})));
    assert.deepEqual(await pageState(wc,tenth),{same:true,focused:true,busy:false,current:true});
    const narrowShot=await picture('settings');
    await dismiss(wc);
    mode='recover';
    await settings.click(trigger);
    await settings.wait(second,5500);
    await scroll(510);
    await settings.click(second);
    const retry=picker+' .theme-list-retry';
    await wire.waitFor('翻页错误回执已进对话框',()=>wire.evaluate(wc,()=>{
     const node=document.querySelector('.theme-picker[open] .theme-status');
     return !node?.hidden&&node?.textContent.includes('本机样本读取失败');
    }),5500);
    const failure=await layout(wc,'.theme-status:not([hidden]), .theme-list-retry:not([hidden])');
    assert(failure.hit&&failure.count===2,'当前阅读位置必须看得见失败提示和重试');
    const failureShot=await picture('settings');
    retryAllowed=true;
    await settings.click(retry);
    const recovered=await titles(wc,'背景样本 25'),fixed=await layout(wc,'.ui-page-number');
    assert.equal(recovered.length,10);
    assert(fixed.hit&&fixed.scrollTop<=1,'重试换页也要回到新页起点');
    assert((await pageState(wc,second)).focused,'重试成功后焦点应回到新页页码');
    await dismiss(wc);
    const avatarSource='#avatar-user-source';
    const portraitState=()=>wire.evaluate(wc,()=>{
     const img=document.querySelector('#avatar-user-img'),source=document.querySelector('#avatar-user-source');
     return {src:img.getAttribute('src'),loaded:img.complete&&img.naturalWidth>0,mode:source.textContent,focused:document.activeElement===source};
    });
    avatarArt=await wire.evaluate(wc,()=>{
     const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
     const ctx=canvas.getContext('2d');
     ctx.fillStyle='#233747';ctx.fillRect(0,0,80,80);
     ctx.fillStyle='#f2b766';ctx.beginPath();ctx.arc(40,31,14,0,2*Math.PI);ctx.fill();
     ctx.beginPath();ctx.ellipse(40,65,23,18,0,0,2*Math.PI);ctx.fill();
     return canvas.toDataURL('image/png');
    });
    const openAvatar=async()=>{
     await settings.click(avatarSource);
     const option=await wire.evaluate(wc,selector=>{
      const opener=document.querySelector(selector),menu=document.getElementById(opener.getAttribute('aria-controls'));
      const options=Array.from(menu.children),index=options.findIndex(node=>node.textContent==='从主题应用');
      return menu.matches(':popover-open')&&index>=0?'#'+CSS.escape(menu.id)+' > :nth-child('+(index+1)+')':null;
     },avatarSource);
     assert(option,'须在已打开的本人头像菜单找到主题入口');
     await settings.click(option);
     await settings.wait(second,5500);
     const list=await titles(wc,'头像样本 1'),name='头像样本 '+(list.length+1);
     const start=await layout(wc,'.ui-page-number');
     await remember(wc,second);await settings.click(second);
     const after=await titles(wc,name);
     assert.equal(after[0],name,'第二页应紧接第一页，不重放上一页头像');
     const end=await layout(wc,'.ui-page-number');
     assert(start.hit&&end.hit&&Math.abs(start.bar-end.bar)<1,'头像翻页不能移动页码条');
     assert.deepEqual(await pageState(wc,second),{same:true,focused:true,busy:false,current:true});
     return {name,firstPage:list.length};
    };
    await wire.evaluate(wc,()=>{document.querySelector('#settings-body').scrollTop=0;});
    const originalAvatar=await portraitState();
    const avatar=await openAvatar();
    await dismiss(wc,avatarSource);
    assert.equal(chosenAvatars.length,0,'取消不能请求应用头像');
    assert.equal((await portraitState()).src,originalAvatar.src,'取消不能更改原头像');
    assert.deepEqual(await openAvatar(),avatar);
    // 防裁切守卫：头像卡片不能启用 content-visibility 隐式 paint 裁切，网格须留出 hover 放大呼吸区
    const avatarClipGuard=await wire.evaluate(wc,()=>{
     const grid=document.querySelector('.theme-picker[open] .theme-grid[data-category=avatar]');
     const card=grid?.querySelector('.theme-card');
     if(!grid||!card)return null;
     const gStyle=getComputedStyle(grid),cStyle=getComputedStyle(card);
     return {gridPadTop:parseFloat(gStyle.paddingTop)||0,cardContain:cStyle.contain,cardOverflow:cStyle.overflow,cardCV:cStyle.contentVisibility};
    });
    assert(avatarClipGuard&&avatarClipGuard.gridPadTop>=8&&avatarClipGuard.cardCV!=='auto'&&!String(avatarClipGuard.cardContain).includes('paint'),'头像弹窗悬停放大存在方形裁切风险：'+JSON.stringify(avatarClipGuard));
    const avatarShot=await picture('settings');
    await settings.click(picker+' [aria-label="选择头像 '+avatar.name+'"]');
    await wire.waitFor('头像预览和焦点回到个人页',async()=>{
     const state=await portraitState();
     return state.src===avatarArt&&state.loaded&&state.mode==='来自主题'&&state.focused;
    },5000);
    assert.deepEqual(chosenAvatars,[{id:'fixture-avatar-'+avatar.firstPage,digest:String(avatar.firstPage),target:'avatar'}]);
    return {results,shot,viewport,narrow,scrolled,turned,narrowShot,failure,failureShot,recovered:recovered.length,avatar:{...avatar,selected:chosenAvatars[0].id,shot:avatarShot}};
   }finally{handlers.set('themeLibrary',original);}
  },'settings');
  await settings.close();
 }finally{size.restore();}
}

async function loopback(routes,run){
 const server=http.createServer(async(req,res)=>{
  const handle=routes[req.method+' '+req.url];
  if(!handle){res.writeHead(404).end();return;}
  try{
   const chunks=[];for await(const bytes of req)chunks.push(bytes);
   const reply=await handle(chunks.length?JSON.parse(Buffer.concat(chunks)):{});
   if(typeof reply.downloadSample==='string'){
    res.writeHead(200,{'content-disposition':'attachment; filename="sample.txt"','content-type':'application/octet-stream','content-length':reply.cancel?65536:Buffer.byteLength(reply.downloadSample)});
    if(reply.cancel){res.write(reply.downloadSample);res.once('close',()=>res.destroy());}
    else res.end(reply.downloadSample);
   }else if(typeof reply.fixtureHTML==='string'){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end(reply.fixtureHTML);
   }else if(reply.stream){
    res.writeHead(200,{'content-type':'text/event-stream'});
    if(typeof reply.body==='string')res.end(reply.body);
    else{
     for await(const chunk of reply.body){if(res.destroyed)break;res.write(chunk);}
     res.end();
    }
   }else res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(reply));
  }catch{
   if(res.headersSent)res.destroy();
   else if(!res.destroyed)res.writeHead(400).end();
  }
 });
 // UI steps can span the Node default keep-alive deadline. Avoid resetting
 // an in-flight loopback POST at the boundary. The finally block owns cleanup.
 server.keepAliveTimeout=120000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 try{return await run(server.address().port);}
 finally{server.closeAllConnections();server.close();}
}

async function usageFixtures(config,core){
 const expected=[1250000,2750000],models=['wire-alpha','wire-beta'],received=[];
 return loopback({
  'POST /v1/chat/completions':({model,tools})=>{
   const index=models.indexOf(model);assert(index>=0);
   received.push({model,tools:tools?.length??0});
   const input=expected[index],output=48+index;
   return {id:'wire-'+index,model,choices:[
    {index:0,message:{role:'assistant',content:'本机回放完成'},finish_reason:'stop'}
   ],usage:{prompt_tokens:input,completion_tokens:output,total_tokens:input+output}};
  }
 },async port=>{
  wire.configureModel(config,port,{models});
  const call=async args=>{
   const value=await core('workspace.conversation',args);
   if(value?.ok===false)throw Error(value.error);
   return value;
  };
  const profiles=paths.load(config).settings.api_profiles;
  const rows=[];
  for(const [index,name] of ['用量样本甲','用量样本乙'].entries()){
   const contact=await call({action:'contact_create',request_id:randomUUID(),name,model_id:profiles[index].id,
    greeting_mode:'off',tools:[]});
   const id=contact.sessions[0].id;
   const send=await call({action:'send',id,message:'核对本机用量',request_id:randomUUID()});
   assert.equal(send.id,id);
   const row=await wire.waitFor('计入当前会话的本机用量',async()=>{
    const result=await call({action:'session_usage',id});
    const sample=result.sessions.find(r=>r.id===id);
    return sample?.usage?.reported===1&&sample;
   },13000);
   assert.equal(row.usage.input_tokens,expected[index]);
   rows.push({id:row.id,title:row.title,model_name:row.model_name,
    usage:{input_tokens:row.usage.input_tokens,output_tokens:row.usage.output_tokens},roles:row.roles});
  }
  return {rows,received};
 });
}

async function topbar({home,owner,config,core,officialAccount,handlers,probe,check,picture,fault}){
 const call=q=>probe.command(q),view=(fn,value)=>wire.evaluate(home,fn,value);
 const size=desktopSize(owner,probe);
 const saved={status:officialAccount.status,refresh:officialAccount.refresh,conversation:handlers.get('conversation')};
 let account={signedIn:false},release,held=false;
 const showAccount=state=>{account=state;home.send('workspace:accountChanged',state);};
 try{
  await call({op:'wait',selector:'#dock-sessions'});
  const wide=await size.set(1180);
  officialAccount.status=()=>account;officialAccount.refresh=async()=>account;
  // AI-CHECK: topbar.window-drag | function | high
  const {dragFrame}=require('./titlebar-probe.cjs');
  await check('topbar.window-drag',()=>dragFrame(home,owner,{outside:true}));
  // AI-CHECK: topbar.scale-drag | function | high
  await check('topbar.scale-drag',async()=>{
   const zoom=home.getZoomFactor(),results=[],start=owner.getBounds();
   try{
    for(const factor of [1.25,0.85,1]){
     home.setZoomFactor(factor);await delay(380);
     const test=await dragFrame(home,owner,{restore:false});
     assert(Math.abs(test.after.width-start.width)<=2&&Math.abs(test.after.height-start.height)<=2,JSON.stringify({start,after:test.after}));
     results.push({factor,...test});
    }
    owner.minimize();await wire.waitFor('最小化主窗口',()=>owner.isMinimized(),2800);
    owner.restore();await wire.waitFor('恢复主窗口',()=>!owner.isMinimized()&&owner.isVisible(),3600);
    await delay(300);
    results.push({restore:true,...await dragFrame(home,owner)});
    owner.maximize();await wire.waitFor('最大化主窗口',()=>owner.isMaximized(),3000);
    await delay(340);
    results.push(await dragFrame(home,owner));
    return results;
   }finally{
    if(owner.isMinimized())owner.restore();
    if(owner.isMaximized())owner.unmaximize();
    owner.setBounds(start,false);home.setZoomFactor(zoom);await delay(330);
   }
  });
  // AI-CHECK: topbar.usage.source | chain | high
  let fixtures;
  await check('topbar.usage.source',async()=>{
   fixtures=await usageFixtures(config,core);
   assert.deepEqual(fixtures.received,[{model:'wire-alpha',tools:0},{model:'wire-beta',tools:0}]);
   return {models:fixtures.received,usage:fixtures.rows.map(({id,usage})=>({id,...usage}))};
  });
  const [a,b]=fixtures.rows;
  const select=async row=>{
   if(await view(()=>document.getElementById('dock-sessions').getAttribute('aria-expanded')!=='true'))
    await call({op:'click',selector:'#dock-sessions'});
   // Source usage may arrive before both drawer fixtures have been
   // sorted. Wait for the real, settled hit targets before moving the pointer.
   let previous='';
   await wire.waitFor('两条用量样本排列完成',async()=>{
    const layout=await view(ids=>{
     if(document.body.classList.contains('workspace-sliding'))return '';
     const boxes=[];
     for(const id of ids){
      const n=document.querySelector('#home-inbox .sd-list > [data-key="'+id+'"]');
      if(!n||n.getAnimations().some(a=>a.playState==='running'&&a.effect.getKeyframes().some(k=>k.translate)))return '';
      const r=n.getBoundingClientRect();
      if(!r.height||!n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return '';
      boxes.push([r.x,r.y,r.width,r.height]);
     }
     return JSON.stringify(boxes);
    },[a.id,b.id]);
    const ready=layout&&layout===previous;previous=layout;return ready;
   },5000);
   await call({op:'click',selector:'#home-inbox [data-key="'+row.id+'"]'});
   return wire.waitFor('当前会话 '+row.title,()=>view(id=>document.body.dataset.conversationId===id,row.id),6000);
  };
  const readUsage=()=>view(()=>{
   const read=id=>document.getElementById(id).textContent;
   return {session:document.body.dataset.conversationId,model:document.getElementById('model-display').getAttribute('aria-label')?.split('；')[0],
    label:read('model-name'),input:read('input-count'),
    output:read('output-count'),cache:read('cache-count'),context:read('compression-count')};
  });
  const waitUsage=expect=>wire.waitFor('顶栏收到 '+expect,async()=>{const data=await readUsage();return data.model===expect&&data;},6500);
  const readout=async(row,scope)=>{
   const got=await waitUsage(row.model_name);
   assert.equal(got.session,scope);
   const fmtM=v=>{if(!v)return '0M';const n=Number((v/1e6).toFixed(2));return (n===0?'0.01':n.toFixed(2).replace(/\.?0+$/,''))+'M';};
   assert.equal(got.input,'输入 '+fmtM(row.usage.input_tokens),faults.topbar['wrong-usage'].detail);
   assert.equal(got.output,'输出 '+fmtM(row.usage.output_tokens));
   assert.equal(got.cache,'缓存 —');
   return got;
  };
  const hover=async anchor=>{
   const row=await call({op:'hover',selector:anchor,ms:680});assert(row.receipt.verified);return row.step;
  };
  const popup=async(name,visible=true)=>call({op:'wait-surface',surface:name,visible,ms:4500});
  const anchorFit=async(selector)=>{
   const n=await call({op:'inspect',selector});
   assert.equal(n.state,'visible');assert.equal(n.geometry.partial,false);return n.box;
  };
  // AI-CHECK: topbar.usage.switch | function | blocking
  await check('topbar.usage.switch',async()=>{
   await select(a);const before=await readout(a,a.id);
   let entered;
   const ready=new Promise(r=>{entered=r;});
   const gate=new Promise(r=>{release=r;});
   handlers.set('conversation',async(p,...args)=>{
    const value=await saved.conversation(p,...args);
    if(p.action!=='session_usage')return value;
    if(p.id===a.id&&!held){held=true;entered();await gate;}
    if(fault==='wrong-usage'&&p.id===b.id)return {...value,sessions:value.sessions.map(session=>session.id===b.id?
     {...session,usage:{...session.usage,input_tokens:a.usage.input_tokens},roles:session.roles.map((role,index)=>({...role,usage:a.roles[index]?.usage||role.usage}))}:session)};
    return value;
   });
   await wire.bounded('actual usage read waiting on the prior session',()=>ready,7000);
   await select(b);
   // The second selection is real UI input. A late usage response cannot be
   // published as the new session while the second read is still pending.
   release();release=null;
   const after=await readout(b,b.id);
   // The label now stays readable across two natural usage rotations.
   const cycle=await view(()=>new Promise(resolve=>{
    const control=document.querySelector('#model-display'),label=control.querySelector('#model-name'),icon=control.querySelector('svg');
    const metric=document.querySelector('#usage-current'),samples=[];
    const sample=()=>{
     const a=label.getBoundingClientRect(),b=icon.getBoundingClientRect(),box=control.getBoundingClientRect();
     samples.push({text:label.textContent,visible:getComputedStyle(label).opacity==='1'&&a.left>=box.left-1&&a.width>0,
      gap:b.left-a.right,metric:metric.dataset.metric,width:box.width,expanded:control.dataset.expanded});
    };
    const monitor=new MutationObserver(()=>{
     if(metric.dataset.metric===samples.at(-1)?.metric)return;
     sample();if(samples.length>=3)end();
    });
    function end(){monitor.disconnect();clearTimeout(timer);resolve(samples);}
    const timer=setTimeout(end,12500);
    setTimeout(()=>{sample();monitor.observe(metric,{attributeFilter:['data-metric']});},550);
   }));
   assert.equal(cycle.length,3,JSON.stringify(cycle));
   for(const sample of cycle)assert(sample.visible&&sample.text===after.label&&sample.gap>=6&&sample.expanded==='true'&&Math.abs(sample.width-cycle[0].width)<1,JSON.stringify(cycle));
   return {first:before,second:after,priorResponseHeld:held,viewport:wide,cycle};
  });
  handlers.set('conversation',saved.conversation);
  // AI-CHECK: topbar.usage.hover | ui | medium
  await check('topbar.usage.hover',async()=>{
   const input=await hover('#usage-anchor'),tip=await popup('tooltip');
   const text=await wire.waitFor('用量提示已绘制',async()=>{
    const n=await call({op:'inspect',surface:tip.id,selector:'#tip'});
    return n.text?.includes('本次总用量')&&n.text;
   },4200);
   assert(text.includes('2.75M')&&!text.includes('1.25M')&&text.includes('未报告')&&!text.includes('次已报告')&&!text.includes('命中率按已报告'),text);
   const wc=webContents.fromId(tip.id);
   const image=await wc.capturePage(),pixels=image.toBitmap(),alpha=[pixels[3],pixels[pixels.length-1]];
   assert(pixels.some((v,i)=>i%4===3&&v>200)&&alpha.some(v=>v<30),'提示卡无可见内容或没有透明圆角 '+alpha);
   const shot=await picture(tip.id);
   await call({op:'leave',selector:'#usage-anchor',ms:400});await popup('tooltip',false);
   // Collapse the left session drawer first so the full usage report and close controls sit centered in viewport.
   if(await view(()=>document.getElementById('dock-sessions')?.getAttribute('aria-expanded')==='true'))
    await call({op:'click',selector:'#dock-sessions',ms:360});
   // Wait for the report itself. Verify every tab in order below so a missing range produces a precise diff.
   await call({op:'click',selector:'#usage-anchor',ms:350});
   const report=await wire.waitFor('用量报告与时间范围切换就绪',()=>view(()=>{
    const viewer=document.getElementById('document-viewer');
    const tabs=[...document.querySelectorAll('#usage-range-tabs button')].map(b=>({range:b.dataset.range,label:b.textContent,selected:b.getAttribute('aria-selected')==='true'}));
    if(!viewer||viewer.hidden||viewer.dataset.kind!=='usage'||!tabs.length)return false;
    const tiles=[...document.querySelectorAll('#document-content .usage-tile b')].map(n=>({text:n.textContent,lines:n.getClientRects().length}));
    return {title:document.getElementById('document-title')?.textContent,tabs,tiles};
   }),5000);
   assert.deepEqual(report.tabs.map(t=>t.label),['本次','今天','近两天','本周','本月','全部']);
   assert(report.tiles.every(t=>t.lines<=1),'用量数字不应换行：'+JSON.stringify(report.tiles));
   const reportShot=await picture();
   const bar=await view(()=>[...document.querySelectorAll('#document-content .usage-bar')].findIndex(b=>b.querySelector('i')));
   let usageShot;
   if(bar>=0){
    await call({op:'hover',selector:'#document-content .usage-bar',index:bar,ms:180});
    assert(await view(()=>{
     const el=document.querySelector('#document-content .usage-follow-tip');
     return el?.checkVisibility()&&el.querySelectorAll('b').length>=2&&!el.innerText.includes(' · ');
    }),'用量图提示需按字段展示');
    usageShot=await picture();
   }
   await call({op:'click',selector:'#usage-range-tabs button[data-range="48h"]',ms:320});
   await wire.waitFor('近 48 小时同页可见',()=>view(()=>{
    const nav=document.getElementById('usage-range-tabs');
    return document.getElementById('document-title')?.textContent==='近 48 小时用量'&&nav.querySelector('[aria-selected=true]')?.dataset.range==='48h'&&nav.scrollWidth<=nav.clientWidth+1;
   }),3200);
   report.twoDaysShot=await picture();
   await call({op:'click',selector:'#usage-range-tabs button[data-range="week"]',ms:320});
   const weekTitle=await wire.waitFor('切换本周用量',()=>view(()=>document.getElementById('document-title')?.textContent==='本周用量'),3000);
   assert(weekTitle);
   await call({op:'click',selector:'#close-document',ms:220});
   return {text,input,shot,reportShot,usageShot,report,alpha,dismissed:true};
  });
  // AI-CHECK: topbar.detach | motion | high
  await check('topbar.detach',async()=>{
   const frames=[];
   const preview=()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getURL().startsWith('data:text/html')&&w.getURL().includes('detach-ready'));
   const normal=await view(()=>document.body.classList.contains('reduce-motion'));
   try{
    const entries=await view(async()=>{
     const state=await window.aieyra.moduleState();
     return state.catalog.filter(spec=>spec.detachable!==false&&spec.id!=='browser'&&document.getElementById(spec.tab)?.checkVisibility()).map(s=>[s.id,s.tab]);
    });
    assert(entries.length>=1);
    if(!owner.isFocused())owner.focus();
    home.focus();await delay(150);
    for(const [id,tab] of entries){
     const reduced=normal||id==='settings';
     await call({op:'hover',selector:'#'+tab,ms:150});
     const point=await view(({tab,reduced})=>{
      document.body.classList.toggle('reduce-motion',reduced);
      const button=document.getElementById(tab),r=button.getBoundingClientRect();
      const glyph=button.querySelector(':scope > svg');
      window.__dockInput=[];
      window.__dockWatch=new AbortController();
      for(const name of ['pointerdown','pointermove','gotpointercapture','lostpointercapture','pointercancel','blur']){
       window.addEventListener(name,e=>{
        if(window.__dockInput.length<16)window.__dockInput.push([name,e.target?.id,e.clientX,e.clientY,e.buttons]);
       },{signal:window.__dockWatch.signal,capture:true});
      }
      return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),shape:glyph?.innerHTML,
       hit:button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
     },{tab,reduced});
     assert(point.hit&&point.shape,id+' 没有原图标命中面');
     const mouse=(type,dy=0)=>home.sendInputEvent({type,x:point.x,y:point.y+dy,button:'left',clickCount:1,modifiers:type==='mouseMove'?['leftButtonDown']:[]});
     home.focus();
     home.sendInputEvent({type:'mouseMove',x:point.x,y:point.y});
     await delay(60);
     if(!frames.length)await popup('tooltip',true);
     mouse('mouseDown');await delay(48);
     mouse('mouseMove',13);await delay(42);mouse('mouseMove',85);
     try{
      if(!frames.length){
       await popup('tooltip',false);await delay(680);
       assert(!(await call({op:'surfaces'})).some(row=>row.page==='tooltip'&&row.visible&&row.opacity>0));
       assert(await view(()=>!document.querySelector('#desktop-dock [data-preview-tooltip][aria-describedby]')));
      }
      const wc=await wire.waitFor('顶栏拖出 '+id,preview,5000);
      const measured=await wire.waitFor('原图标已放大 '+id,()=>wire.evaluate(wc,shape=>{
       const img=document.querySelector('img');
       if(!img?.naturalWidth||!img.classList.contains('ready'))return;
       const rect=img.getBoundingClientRect(),styles=getComputedStyle(img);
       return {same:img.classList.contains('face')||atob(img.src.split(',')[1]).includes(shape),
        square:Math.abs(rect.width-rect.height)<.1,quiet:styles.animationName==='none',reduced:document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches};
      },point.shape),4000);
      assert(measured.same&&measured.square&&measured.reduced===measured.quiet&&(!reduced||measured.quiet),JSON.stringify(measured));
      assert(await wire.evaluate(wc,()=>document.body.classList.contains('detached')&&getComputedStyle(document.body,'::before').content!=='none'));
      frames.push({id,...measured});
      home.sendInputEvent({type:'keyDown',keyCode:'Escape'});home.sendInputEvent({type:'keyUp',keyCode:'Escape'});
      await wire.waitFor('取消并释放 '+id,()=>wc.isDestroyed(),3000);
     }catch(error){
      const received=await view(tab=>{
       const b=document.getElementById(tab),r=b.getBoundingClientRect();
       return {events:window.__dockInput,grabbed:b.getAttribute('aria-grabbed'),focus:document.hasFocus(),x:r.x,y:r.y};
      },tab);
      error.message+=' '+JSON.stringify(received);throw error;
     }finally{
      mouse('mouseUp',85);
      await view(()=>{window.__dockWatch.abort();delete window.__dockWatch;delete window.__dockInput;});
     }
     const state=await view(()=>window.aieyra.moduleState());
     assert(!state.modules[id]?.detached);
    }
   }finally{await view(reduced=>document.body.classList.toggle('reduce-motion',reduced),normal);}
   // Contacts stays in the host catalog after moving into the menu. A
   // horizontal drag must return every id, keeping that hidden slot in place.
   const original=await view(async()=> (await window.aieyra.moduleState()).order);
   const expected=[...original],li=original.indexOf('link'),hi=original.indexOf('hub');
   assert(li>=1&&hi>li&&original.includes('contacts'));
   [expected[li],expected[hi]]=[original[hi],original[li]];
   const shift=async (side,want)=>{
    const surface=await view(side=>{
     const a=document.getElementById('dock-hub').getBoundingClientRect(),b=document.getElementById('dock-link').getBoundingClientRect();
     return {x:Math.round(a.x+a.width/2),y:Math.round(a.y+a.height/2),to:Math.round(b.x+side*b.width)};
    },side);
    const send=(type,x=surface.x)=>home.sendInputEvent({type,x,y:surface.y,button:'left',clickCount:1,modifiers:type==='mouseMove'?['leftButtonDown']:[]});
    send('mouseDown');await delay(48);send('mouseMove',surface.to);await delay(80);send('mouseUp',surface.to);
    let current;
    await wire.waitFor('可见顶栏换位并保留菜单项 '+want.join(','),async()=>{
     current=await view(async()=>(await window.aieyra.moduleState()).order);
     return current.join(',')===want.join(',');
    },3500);
    await delay(230);return current;
   };
   const moved=await shift(.2,expected);
   const restored=await shift(.8,original);
   // Check Home against the next visible slot with real input. The destination
   // is its exact center in both directions; a trailing Home click is a bug.
   const rendererMoves=[];
   const swapInline=async(source,destination,want)=>{
    const before=await view(([id,to])=>{
     const point=s=>{
      const b=document.getElementById('dock-'+s),r=b.getBoundingClientRect();
      const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
      return {x,y,hit:b.contains(document.elementFromPoint(x,y))};
     };
     return {source:point(id),target:point(to),menu:point('sessions'),view:document.body.dataset.view};
    },[source,destination]);
    assert(before.source.hit&&before.target.hit&&before.menu.hit,'程序或汉堡按钮被遮住');
    const send=(type,p)=>home.sendInputEvent({type,x:p.x,y:p.y,button:'left',clickCount:1,modifiers:type==='mouseMove'?['leftButtonDown']:[]});
    send('mouseDown',before.source);await delay(40);
    try{send('mouseMove',before.target);await delay(70);}finally{send('mouseUp',before.target);}
    const sample=await wire.waitFor('首页与 Code 换位 '+source,async()=>{
     const result=await view(async id=>{
      const button=document.getElementById('dock-'+id),target=button.getBoundingClientRect();
      const menu=document.getElementById('dock-sessions').getBoundingClientRect();
      const state=await window.aieyra.moduleState();
      return {order:state.order,view:document.body.dataset.view,x:target.x+target.width/2,
       menu:menu.x+menu.width/2,detached:!!state.modules[id]?.detached};
     },source);
     return result.order.join()===want.join()&&Math.abs(result.x-before.target.x)<2&&result;
    },3500);
    assert(!sample.detached&&sample.view===before.view&&Math.abs(sample.menu-before.menu.x)<1);
    rendererMoves.push({source,destination,...sample});
    await delay(190);
   };
   const shifted=original.map(id=>id==='home'?'code':id==='code'?'home':id);
   assert.equal(Math.abs(original.indexOf('home')-original.indexOf('code')),1);
   for(const [from,to] of [['home','code'],['code','home']]){
    await swapInline(from,to,shifted);await swapInline(from,to,original);
   }
   frames[0].order={original,moved,restored,rendererMoves};
   return frames;
  });
  // AI-CHECK: topbar.previews | visual | medium
  await check('topbar.previews',async()=>{
   const frames=[];
   for(const [sel,name,label] of [['#dock-home','home','主页'],['#dock-workspace','workspace','Workspace'],['#dock-hub','hub','中枢'],['#api-bubble','settings','设置']]){
    await hover(sel);const tip=await popup('tooltip'),wc=webContents.fromId(tip.id);
    assert.deepEqual(await wire.evaluate(home,()=>{
     const title=document.getElementById('route-title'),dock=title.parentElement;
     const icons=[...dock.querySelectorAll('button')].filter(n=>n.checkVisibility());
     return {label:title.textContent,spaced:title.getBoundingClientRect().left-Math.max(...icons.map(n=>n.getBoundingClientRect().right))>=12};
    }),{label,spaced:true});
    const card=await wire.waitFor('程序预览 '+name,()=>wire.evaluate(wc,()=>{const t=document.querySelector('#tip.program-preview');return t&&t.checkVisibility()&&{title:t.getAttribute('aria-label'),defaultOrLive:t.querySelector('img')?.dataset.frame};}));
    assert(card.title);
    if(name==='home')await wire.waitFor('首次悬停取得真实像素 '+name,()=>wire.evaluate(wc,()=>document.querySelector('#tip.program-preview img[data-frame=captured]')?.naturalWidth),8000);
    else assert(card.defaultOrLive==='default'||card.defaultOrLive==='captured','预览未绘制 '+JSON.stringify(card));
    frames.push({name,...card,shot:await picture(tip.id)});
    await call({op:'leave',selector:sel,ms:400});await popup('tooltip',false);
   }
   for(const [selector,mode] of [['#dock-home','double'],['#dock-workspace','click'],['#dock-hub','click'],['#api-bubble','click']]){
    await call({op:mode,selector,ms:500});
    if(selector==='#dock-hub'){await call({op:'wait',selector:'#hub-view .hub-network .hub-node-ring',index:0,ms:35000});}
    if(selector==='#api-bubble')await popup('settings');
    await call({op:'leave',selector,ms:350});await hover(selector);const tip=await popup('tooltip');
    const wc=webContents.fromId(tip.id);
    const width=await wire.waitFor('当前程序缩略图 '+selector,()=>wire.evaluate(wc,()=>document.querySelector('.program-preview img')?.naturalWidth),8000);
    frames.push({selector,width,shot:await picture(tip.id)});
    await call({op:'leave',selector,ms:400});await popup('tooltip',false);
   }
   await settingsControls(probe).close();return frames;
  });
  // AI-CHECK: topbar.account.state | function | medium
  await check('topbar.account.state',async()=>{
   showAccount({signedIn:false});
   const n=await call({op:'wait',selector:'#account-status',expect:{state:'hidden'}});
   const settings=settingsControls(probe),original=handlers.get('account'),report=handlers.get('systemMessage');
   const calls=[],notes=[];
   const ready={ok:true,signedIn:true,user:{id:'12',name:'样本账号'},verifiedAt:new Date().toISOString(),refreshError:'',
    tokens:[{id:'51',name:'样本连接',usable:true}],keyMasks:{}};
   const failed={ok:true,signedIn:false,refreshError:'账号服务拒绝访问（403）'};
   let wc,failedShot,recoveredShot;
   handlers.set('account',async(p,...args)=>{
    if(!['refresh','keys','sync'].includes(p.action))return original(p,...args);
    calls.push(p.action);
    return ready;
   });
   handlers.set('systemMessage',(p,...args)=>{
    if(/账号服务/.test(p.text))notes.push(p.text);
    return report(p,...args);
   });
   try{
    wc=await settings.open('connection');
    wc.send('extension:accountChanged',failed);
    await settings.click('#aieyra-tab');
    const label=()=>wire.evaluate(wc,()=>({
     status:document.getElementById('aieyra-status').textContent,
     action:document.getElementById('aieyra-sync').textContent.trim(),
     enabled:document.getElementById('aieyra-sync').matches(':enabled')
    }));
    await wire.waitFor('后台失败仅在账号页提供重试',async()=>{
     const s=await label();return s.enabled&&s.action==='重试账号'&&s.status.includes('403');
    },4500);
    failedShot=await picture('settings');
    assert.deepEqual(calls,[]);assert.deepEqual(notes,[]);
    await settings.click('#aieyra-sync');
    await settings.wait('#aieyra-keys .key-line',5000);
    assert.deepEqual(calls,['refresh']);
    assert.equal((await label()).status,'');
    wc.send('extension:accountChanged',{ok:true,signedIn:false,refreshError:''});
    await settings.wait('#aieyra-login');
    wc.send('extension:accountChanged',ready);
    await settings.wait('#aieyra-keys .key-line',5000);
    recoveredShot=await picture('settings');
    assert.deepEqual(calls,['refresh'],'登录变化不应自动读取整批 Key');
    await settings.click('#aieyra-sync');
    await wire.waitFor('主动同步一次并回读',async()=>/^已同步 1/.test((await label()).status),5000);
    assert.deepEqual(calls,['refresh','sync']);assert.deepEqual(notes,[]);
   }finally{
    handlers.set('account',original);handlers.set('systemMessage',report);
    if(wc&&!wc.isDestroyed()){wc.send('extension:accountChanged',account);await settings.close();}
   }
   showAccount({ok:true,signedIn:true,user:{id:'aidebug',name:'样本账号',quota:31726115000,usedQuota:26832845000,requestCount:123456789},verifiedAt:Date.now()});
   await call({op:'wait',selector:'#account-status'});
   const box=await anchorFit('#account-status');
   return {signedOut:n.state,box,signedIn:true,calls,accountNotices:notes.length,failedShot,recoveredShot};
  });
  const readAccount=async expected=>{
   const surface=await popup('tooltip');
   return wire.waitFor('额度卡片已绘制',async()=>{
    const wc=webContents.fromId(surface.id);
    const result=await wire.evaluate(wc,()=>{
     const panel=document.querySelector('#tip');
     if(!panel||getComputedStyle(panel).opacity!=='1')return;
     const bounds=panel.getBoundingClientRect();
     return [...panel.querySelectorAll('dd')].map(el=>{
      const range=document.createRange();range.selectNodeContents(el);const r=range.getBoundingClientRect();
      return {text:el.textContent,oneLine:range.getClientRects().length===1,inside:r.right<=bounds.right+.5&&r.left>=el.previousElementSibling.getBoundingClientRect().right-.5};
     });
    });
    if(!result?.length)return null;
    assert.deepEqual(result.map(r=>r.text),expected);
    assert(result.every(r=>r.oneLine&&r.inside),'余额、已用及请求次数应各在一行且不压住标签');
    return {surface,values:result,shot:await picture(surface.id)};
   },4500);
  };
  const money=['$63452.23','$53665.69','123,456,789'];
  // AI-CHECK: topbar.account.quota | ui | high
  await check('topbar.account.quota',async()=>{
   const input=await hover('#account-status'),r=await readAccount(money);
   const wc=webContents.fromId(r.surface.id);
   const material=await checkMaterial(home,wc,'#tip');
   await call({op:'leave',selector:'#account-status',ms:500});await popup('tooltip',false);
   return {input,values:r.values,shot:r.shot,material,dismissed:true};
  });
  // AI-CHECK: topbar.account.compact | ui | high
  await check('topbar.account.compact',async()=>{
   await view(()=>{
    window.__resizeWarnings=0;
    window.__resizeCheck=new AbortController();
    window.addEventListener('error',e=>{if(/ResizeObserver loop/i.test(e.message))window.__resizeWarnings++;},{signal:window.__resizeCheck.signal});
   });
   const widths=[930,710,1150,650,1000,640];
   for(const width of widths.slice(0,-1)){
    await probe.command({op:'resize',width,height:720});
    await wire.waitFor('连续调整宽度 '+width,async()=>{
     const surface=(await probe.command({op:'surfaces'})).find(r=>r.visible&&r.page==='home');
     const {viewport}=await probe.command({op:'viewport'});
     return surface&&Math.abs(owner.getSize()[0]-width)<=2&&Math.abs(viewport.width*surface.zoom-surface.bounds.width)<=3;
    },4500);
    await view(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
   }
   const viewport=await size.set(640);const boxes=[];
   const controls=await view(()=>{
    const dock=document.getElementById('desktop-dock'),area=dock.getBoundingClientRect();
    return [...dock.querySelectorAll('button')].filter(b=>b.checkVisibility({checkVisibilityCSS:true})).map(b=>{
     const r=b.getBoundingClientRect();
     return {id:b.id,width:r.width,inside:r.left>=area.left-1&&r.right<=area.right+1,
      hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
   });
   assert(['dock-sessions','dock-home','dock-workspace','browser-bubble','dock-link','dock-hub','api-bubble'].every(id=>controls.some(c=>c.id===id))
    &&controls.every(c=>c.inside&&c.hit&&c.width>=28),JSON.stringify(controls));
   for(const selector of ['#model-display','#usage-anchor','#account-status'])boxes.push(await anchorFit(selector));
   assert(boxes.every((box,i)=>!i||boxes[i-1].x+boxes[i-1].width<=box.x+1),'顶栏控件重叠');
   showAccount({...account,user:{id:'aidebug',name:'样本账号',quota:null,usedQuota:null,requestCount:null}});
   await wire.waitFor('窄窗账号额度数据已更新',()=>view(()=>document.getElementById('account-status')?.dataset.tip?.includes('—')),3000);
   const input=await hover('#account-status'),r=await readAccount(['—','—','—']);
   const shot=await picture();
   showAccount({signedIn:false});
   await wire.waitFor('登出后账号按钮隐藏',()=>view(()=>document.getElementById('account-status')?.hidden===true),3000);
   await wire.waitFor('登出后账号提示收起',async()=>{
    const rows=(await call({op:'surfaces'})).filter(r=>r.page==='tooltip'&&r.visible&&r.opacity>0);
    if(!rows.length)return true;
    const text=await wire.evaluate(webContents.fromId(rows[0].id),()=>document.getElementById('tip')?.textContent||'').catch(()=>'');
    return !text.includes('余额')&&!text.includes('请求次数');
   },4500);
   await call({op:'leave',selector:'#status-anchor',ms:300}).catch(()=>{});
   await popup('tooltip',false);
   const resizeWarnings=await view(()=>{
    const total=window.__resizeWarnings;
    window.__resizeCheck.abort();delete window.__resizeWarnings;delete window.__resizeCheck;
    return total;
   });
   assert.equal(resizeWarnings,0,'连续调整首页宽度触发重复布局');
   return {viewport,boxes,controls,values:r.values,input,shot,quotaShot:r.shot,dismissedOnLogout:true,widths,resizeWarnings};
  });
  // AI-CHECK: topbar.drawer | ui | high
  await check('topbar.drawer',async()=>{
   showAccount({signedIn:true,user:{id:'aidebug',name:'样本账号'}});
   await call({op:'wait',selector:'#account-status'});
   await call({op:'click',selector:'#dock-sessions',ms:650});
   const boxes=[];
   for(const selector of ['#dock-sessions','#model-display','#usage-anchor','#account-status','#minimize-window','#maximize-window','#close-window'])boxes.push(await anchorFit(selector));
   assert(boxes.every((box,i)=>!i||boxes[i-1].x+boxes[i-1].width<=box.x+1),'抽屉开启后顶栏控件重叠');
   const zoom=home.getZoomFactor();
   let narrow;
   try{
    home.setZoomFactor(1);
    await size.set(640);
    await delay(300);
    narrow=await view(()=>{
     const slot=document.getElementById('system-slot'),hidden=slot.hidden;
     const indicators=document.getElementById('session-indicators'),before=indicators.dataset.unconfigured;
     try{
      slot.hidden=false;indicators.dataset.unconfigured='true';
      const rect=id=>document.getElementById(id).getBoundingClientRect().toJSON();
      return {viewport:innerWidth,close:rect('close-window'),gap:rect('window-drag-region'),
       account:rect('account-status'),notice:rect('system-bubble'),model:rect('model-display')};
     }finally{
      slot.hidden=hidden;
      if(before==null)delete indicators.dataset.unconfigured;
      else indicators.dataset.unconfigured=before;
     }
    });
    assert(Math.abs(narrow.viewport-640)<=3&&narrow.close.right<=narrow.viewport+1&&narrow.gap.width>=24&&
     narrow.account.width>0&&narrow.notice.width>0&&narrow.model.width<=33,JSON.stringify(narrow));
   }finally{home.setZoomFactor(zoom);await size.set(640);await delay(220);}
   await call({op:'click',selector:'#dock-sessions',ms:400});
   return {boxes,narrow,...await readModelMenu({home,owner,probe,picture}),shot:await picture()};
  });
  // AI-CHECK: topbar.notices | ui | high
  await check('topbar.notices',async()=>{
   await size.set(1180);
   const immune=await view(()=>{
    const rt=window[Symbol.for('aieyra.runtime.immune')];
    const notices=window[Symbol.for('aieyra.system.notices')];
    if(!rt||!notices)return {ok:false};
    const id1=notices.report({title:'运行慢',source:'runtime.immune',severity:'warning',message:'画面刷新刚刚掉到 32 fps，系统正在自动减载。',headline:'画面有点卡顿，正在自动减载',reason:'系统监测到连续掉帧，已推迟非关键后台预览任务。',action:'如果持续卡顿，可在外观设置里切换较低动效。'});
    const id2=notices.report({title:'连接中断',source:'workspace',severity:'critical',message:'WebSocket disconnected: ECONNRESET 127.0.0.1',headline:'工作区出了点问题',reason:'与本地核心服务的实时通道刚中断，系统正在尝试重连。',action:'稍等几秒观察是否恢复。'});
    notices.preview?.(id2,'工作区出了点问题');
    const slot=document.getElementById('system-slot');
    const bubble=document.getElementById('system-bubble');
    const preview=document.getElementById('system-alert-preview');
    const closeBtn=document.getElementById('system-alert-close');
    const previewRect=preview?.getBoundingClientRect();
    return {ok:true,health:rt.snapshot().health,slotVisible:!slot.hidden,severity:bubble.dataset.severity,sevColor:bubble.style.getPropertyValue('--sev-color'),previewVisible:!!preview&&!preview.hidden,
     previewCenter:(previewRect.left+previewRect.right)/2,viewportCenter:innerWidth/2,
     previewBottom:previewRect.bottom,composerTop:document.getElementById('composer')?.getBoundingClientRect().top||innerHeight,
     barRight:document.getElementById('status-anchor').getBoundingClientRect().right,closeHidden:!!closeBtn&&(closeBtn.hidden||getComputedStyle(closeBtn).display==='none')};
   });
   assert(immune.ok&&immune.slotVisible&&immune.severity==='critical'&&immune.sevColor&&immune.previewVisible&&immune.closeHidden,JSON.stringify(immune));
   await call({op:'click',selector:'#system-bubble'});
   await wire.waitFor('系统通知面板打开',()=>view(()=>{
    const pop=document.getElementById('system-popover');
    const items=[...document.querySelectorAll('#system-popover .system-entry')];
    if(!pop||pop.hidden||items.length<2)return false;
    items[0].querySelector('summary')?.dispatchEvent(new PointerEvent('pointerenter',{bubbles:true}));
    return true;
   }),4000);
   const opened=await wire.waitFor('系统通知悬停详情卡出现',()=>view(()=>{
    const items=[...document.querySelectorAll('#system-popover .system-entry')];
    const first=items[0],card=document.getElementById('system-hover-card'),pop=document.getElementById('system-popover');
    if(!first||!card||card.hidden)return false;
    const titleRect=first.querySelector('.system-title')?.getBoundingClientRect();
    const timeRect=first.querySelector('summary time')?.getBoundingClientRect();
    const popRect=pop?.getBoundingClientRect();
    const sameRow=!!(titleRect&&timeRect&&Math.abs(titleRect.top-timeRect.top)<12&&timeRect.left>=titleRect.right-2);
    return {count:items.length,popRight:popRect?.right,headline:first.querySelector('.system-title')?.textContent,dotColor:getComputedStyle(first.querySelector('.system-sev-dot')).backgroundColor,cardVisible:true,cardTopLayer:card.matches(':popover-open'),sameRow,cardLevel:card.querySelector('.shc-level')?.textContent,cardReason:card.querySelector('.shc-reason')?.textContent};
   }),2500);
   // Short notices follow the composer. The open panel follows the top bar.
   assert(Math.abs(immune.previewCenter-immune.viewportCenter)<=3&&immune.previewBottom<=immune.composerTop+1,JSON.stringify(immune));
   assert(opened.count>=2&&Math.abs(opened.popRight-immune.barRight)<=3&&opened.headline&&opened.cardVisible&&opened.cardTopLayer&&opened.sameRow&&opened.cardReason&&!opened.headline.includes('ECONNRESET'),JSON.stringify({immune,opened}));
   const shot=await picture();
   await view(()=>{
    const pop=document.getElementById('system-popover');
    if(pop?.matches(':popover-open'))pop.hidePopover();
    window[Symbol.for('aieyra.system.notices')]?.clearLocal?.();
   });
   return {immune,opened,shot};
  });
  // AI-CHECK: topbar.program-usage | function | high
  await check('topbar.program-usage',async()=>{
   const results=[],zoom=home.getZoomFactor();
   try{
    await size.set(1180);
    // Keep the real program mounted. A route that briefly goes Home and
    // returns is also a failure, even if the final screenshot looks right.
    const entries=[['#dock-workspace','workspace-module-view','iris'],['#dock-hub','hub-view','center'],
     ['#dock-code','code-module-view','workspace'],['#dock-link','link-module-view','link'],
     ['#api-bubble','settings-view','settings'],['#browser-bubble','browser-view','browser']];
    for(const [selector,route,program] of entries){
     if(!await view(s=>!!document.querySelector(s)?.checkVisibility(),selector))continue;
     if(route==='hub-view')await size.set(680);
     if(route==='code-module-view')await size.set(1180);
     await call({op:'click',selector,ms:500});
     await wire.waitFor('顶栏原地展开前就绪 '+program,()=>view(id=>document.body.dataset.view===id,route),12000);
     if(route==='hub-view'){await call({op:'wait',selector:'#hub-view .hub-network .hub-node-ring',index:0,ms:35000});}
     if(program==='iris'){home.setZoomFactor(1.25);await delay(320);}
     const before=await view(id=>{
      const page=document.getElementById(id),field=[...page.querySelectorAll('textarea,input:not([type=hidden])')].find(n=>n.checkVisibility()&&!n.disabled&&!n.readOnly);
      const focus=field||document.querySelector('#usage-anchor');
      focus.focus({preventScroll:true});
      const state=window.__usageFixture={page,focus:document.activeElement,field,draft:field?.value,changes:[],opens:[]};
      state.watch=new MutationObserver(rows=>{
       for(const row of rows)if(row.attributeName==='data-view')state.changes.push(row.oldValue);
       else if(row.attributeName==='aria-expanded')state.opens.push(row.target.getAttribute('aria-expanded'));
      });
      state.watch.observe(document.body,{attributes:true,attributeFilter:['data-view'],attributeOldValue:true});
      state.watch.observe(document.querySelector('#usage-anchor'),{attributes:true,attributeFilter:['aria-expanded']});
      state.session=document.body.dataset.conversationId||'';
      state.range=field&&[field.selectionStart,field.selectionEnd];
      return {view:document.body.dataset.view,scroll:page.scrollTop,focus:state.focus?.tagName,draftField:!!field};
     },route);
     await call({op:'click',selector:'#usage-anchor',ms:250});
     const panel=await wire.waitFor('原地用量浮层 '+program,()=>view(()=>{
      const n=document.querySelector('body > #document-viewer[data-kind=usage]:popover-open'),r=n?.getBoundingClientRect();
      return n?.dataset.usageOwner&&{owner:n.dataset.usageOwner,scope:n.dataset.usageScope,view:document.body.dataset.view,
       fits:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
       width:innerWidth,height:innerHeight};
     }),5000);
     assert.equal(panel.view,route);assert.equal(panel.owner,program,JSON.stringify(panel));assert(panel.fits,JSON.stringify(panel));
     assert(![a.id,b.id].includes(panel.scope),'程序不得读取上一个私聊账单');
     for(const range of ['48h','week','all']){
      await call({op:'click',selector:'#usage-range-tabs button[data-range="'+range+'"]',ms:200});
      await wire.waitFor('切换 '+range,()=>view(want=>document.querySelector('#usage-range-tabs [aria-selected=true]')?.dataset.range===want,range),3200);
     }
     const shot=await picture();
     await call({op:'click',selector:'#usage-anchor',ms:360});
     const after=await view(()=>{
      const f=window.__usageFixture;f.watch.disconnect();delete window.__usageFixture;
      return {view:document.body.dataset.view,scroll:f.page.scrollTop,samePage:f.page===document.getElementById(document.body.dataset.view),
       sameSession:f.session===(document.body.dataset.conversationId||''),
       selection:f.field?f.range[0]===f.field.selectionStart&&f.range[1]===f.field.selectionEnd:null,
       focus:f.focus===document.activeElement,draft:f.draft===f.field?.value,changes:f.changes,opens:f.opens,
       closed:!document.querySelector('#document-viewer:popover-open')&&!document.body.dataset.usageOpen};
     });
     assert(after.closed&&after.samePage&&after.draft&&after.focus&&after.scroll===before.scroll,JSON.stringify({program,before,after}));
     assert.deepEqual(after.changes,[]);assert.deepEqual(after.opens,['true','false']);
     assert(after.sameSession&&after.selection!==false,JSON.stringify({program,before,after}));
     const drag=await dragFrame(home,owner);
     results.push({program,before,panel,after,shot,zoom:home.getZoomFactor(),drag});
     home.setZoomFactor(zoom);
     if(route==='hub-view')await size.set(1180);
    }
    assert.deepEqual(results.map(r=>r.program),entries.map(entry=>entry[2]),'顶栏程序全部逐项核对');
    return results;
   }finally{
    home.setZoomFactor(zoom);
    await view(()=>{window.__usageFixture?.watch.disconnect();delete window.__usageFixture;});
   }
  });
 }finally{
  release?.();handlers.set('conversation',saved.conversation);
  officialAccount.status=saved.status;officialAccount.refresh=saved.refresh;showAccount(saved.status());
  size.restore();
 }
}

const contactCall=core=>async p=>{
 const r=await core('workspace.conversation',p);if(r?.ok===false)throw Error(r.error);return r;
};

// A full team can fill the viewport. Scroll the actual drawer before using
// the normal hit-tested click, including when an editor reorders its row.
async function revealContact(home,id){
 return wire.waitFor('滚动至测试联系人',()=>wire.evaluate(home,key=>{
  const item=document.querySelector('#home-inbox [data-key="person:'+key+'"]');
  if(!item)return false;
  item.scrollIntoView({block:'center',behavior:'instant'});
  return true;
 },id),4000);
}

async function contacts({home,owner,config,core,probe,check,picture}){
 const call=q=>probe.command(q),rpc=contactCall(core),size=desktopSize(owner,probe);
 const click=(selector,ms)=>call({op:'click',selector,ms});
 const inspect=selector=>call({op:'inspect',selector});
 const page=()=>wire.evaluate(home,()=>{
  const {view,conversationId,chatExpanded}=document.body.dataset;
  return {view,session:view==='conversation-view'?conversationId:null,chatExpanded:chatExpanded==='true',drawer:document.querySelector('#dock-sessions').getAttribute('aria-expanded')};
 });
 wire.configureModel(config,1);
 const samples=[];
 for(const [name,prompt] of [['小岚','请用一句话复述对方的要点。'],['阿澄','用简短的问题帮助对方澄清想法。'],['星遥','请用两句话描述聊天中提到的场景。']]){
  const item=await rpc({action:'contact_create',name,prompt_text:prompt,greeting_mode:'off',request_id:randomUUID(),model_id:paths.load(config).settings.matrix_profile,tools:[]});
  const detail=await rpc({action:'contact',id:item.id});assert.equal(detail.prompt,prompt);assert.equal(detail.tools?.length||0,0);samples.push(item);
 }
 const [sample]=samples;
 const group=await rpc({action:'group_create',name:'群聊样本甲',request_id:randomUUID(),members:[sample.id],host_contact:sample.id});
 const group2=await rpc({action:'group_create',name:'群聊样本乙',request_id:randomUUID(),members:[samples[1].id],host_contact:samples[1].id});
 const row='#home-inbox [data-key="person:'+sample.id+'"]',chat=row+' .sd-person-talk',face=row+' .sd-person-open',edit=row+' .sd-person-edit';
 const detail=()=>rpc({action:'contact',id:sample.id});
 const open=async tab=>{
  if((await page()).drawer!=='true')await click('#dock-sessions',400);
  await click('#sd-tab-'+tab);
  if(tab==='people')await revealContact(home,sample.id);
 };
 try{
  const wide=await size.set(1180);
  // AI-CHECK: contacts.drawer | ui | medium
  await check('contacts.drawer',async()=>{
   for(const tab of ['sessions','groups','people']){
    await open(tab);await click('#sd-new');
    await call({op:'wait',selector:'.sd-picker:popover-open [data-contact="'+sample.id+'"]'});
    const got=await wire.evaluate(home,tab=>{
     const selected=document.querySelector('#sd-tab-'+tab),style=getComputedStyle(selected);
     return {tabs:document.querySelectorAll('.sd-tabs [aria-selected=true]').length,selected:selected.getAttribute('aria-selected'),
      bg:style.backgroundColor,options:[...document.querySelectorAll('.sd-picker:popover-open [data-contact]')].map(n=>n.dataset.contact)};
    },tab);
    assert.equal(got.selected,'true');assert.equal(got.tabs,1);assert.notEqual(got.bg,'rgba(0, 0, 0, 0)');
    assert.deepEqual(got.options.sort(),samples.map(x=>x.id).sort());
    await call({op:'key',key:'Escape'});
   }
   await open('sessions');
   const layout=await wire.evaluate(home,()=>{
    const $=id=>document.getElementById(id),box=n=>n.getBoundingClientRect(),plus=box($('sd-new')),tabs=box(document.querySelector('.sd-tabs')),head=box(document.querySelector('.session-drawer-head')),bar=box($('status-anchor')),list=box($('home-inbox'));
    return {search:!!document.querySelector('#sd-find,#sd-filter'),plus:plus.right,tabs:tabs.left,seam:bar.left-head.right,horizontal:list.top-head.bottom};
   });
   assert(!layout.search&&layout.plus<layout.tabs&&Math.abs(layout.seam)<1.2&&Math.abs(layout.horizontal)<1.2,JSON.stringify(layout));
   await open('groups');
   const groupRow='#home-inbox [data-group="'+group.id+'"]';await call({op:'wait',selector:groupRow});
   const publicRow='#home-inbox [data-public-room="eyra"]';
   await call({op:'wait',selector:publicRow});
   assert(await wire.evaluate(home,()=>document.querySelector('#home-inbox .sd-list .sd-row')?.dataset.publicRoom==='eyra'));
   const publicList=await picture();
   await click(publicRow,370);
   const roomState=await wire.waitFor('共创群未登录时保留入口',()=>wire.evaluate(home,()=>{
    const frame=document.querySelector('.gr-room');
    return frame?.checkVisibility()&&frame.dataset.roomState!=='loading'&&frame.dataset.roomState;
   }),5500);
   assert.equal(roomState,'signedOut');
   assert(await wire.evaluate(home,()=>document.querySelector('.gr-room form').hidden&&document.querySelector('.gr-room .gr-empty').checkVisibility()));
   const publicRoom=await picture();
   await call({op:'key',key:'Escape',ms:350});
   const detached=async selector=>wire.waitFor('独立窗口 '+selector,async()=>{
    const {webContents}=require('electron');
    for(const wc of webContents.getAllWebContents()){
     if(wc===home||wc.isDestroyed()||!wc.getURL().startsWith('file:'))continue;
     const ok=await wire.evaluate(wc,sel=>!!window.aieyraExtension&&!!document.querySelector(sel)?.checkVisibility(),selector).catch(()=>false);
     if(ok)return wc;
    }
   },8000);
   const closeDetached=async pane=>{
    await wire.evaluate(pane,()=>{void window.aieyraExtension.closeWindow();});
    await delay(330);owner.focus();home.focus();
   };
   await open('groups');await call({op:'double',selector:publicRow,ms:440});
   const roomPane=await detached('.gr-room');
   if((await page()).drawer==='true')await wire.evaluate(home,()=>document.getElementById('dock-sessions').click());
   await wire.waitFor('收起后独立窗口保留',async()=>(await page()).drawer==='false');
   assert(await wire.evaluate(roomPane,()=>document.querySelector('.gr-room').checkVisibility()&&!document.querySelector('[data-card],[data-track]')));
   await closeDetached(roomPane);
   await open('groups');await call({op:'double',selector:groupRow,ms:470});
   const groupPane=await detached('#group-view');
   assert(await wire.evaluate(groupPane,()=>!!document.querySelector('#group-view .gv-composer')));
   await closeDetached(groupPane);
   const origin=await wire.evaluate(home,()=>{const r=document.getElementById('dock-sessions').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};});
   home.sendInputEvent({type:'mouseMove',...origin});
   home.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...origin});
   await delay(410);
   // Cross the shared topbar return zone before releasing the hamburger.
    const end={x:origin.x+50,y:origin.y+92};
   home.sendInputEvent({type:'mouseMove',modifiers:['leftButtonDown'],...end});
   home.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...end});
   const contactsPane=await detached('#contacts-view');
   assert(await wire.evaluate(contactsPane,()=>!!document.querySelector('#contacts-view [data-growth-team]')));
   await closeDetached(contactsPane);
   await open('groups');await call({op:'wait',selector:groupRow});
   const groupCheck=await wire.evaluate(home,([g1,g2])=>{
    const list=document.querySelector('#home-inbox .sd-list');
    const r1=list.querySelector('[data-group="'+g1+'"]'),r2=list.querySelector('[data-group="'+g2+'"]');
    if(!r1||!r2)return {ok:false};
    r1.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:120}));
    const items=[...document.querySelectorAll('.sd-context:popover-open button')].map(b=>b.lastElementChild.textContent);
    const pinBtn=[...document.querySelectorAll('.sd-context:popover-open button')].find(b=>b.lastElementChild.textContent==='置顶');
    pinBtn?.click();
    return {ok:true,items,draggable:r1.draggable&&r2.draggable};
   },[group.id,group2.id]);
   assert(groupCheck.ok&&groupCheck.draggable&&groupCheck.items.includes('置顶')&&groupCheck.items.includes('编辑群聊')&&!groupCheck.items.includes('新建分组'),JSON.stringify(groupCheck));
   await wire.waitFor('群聊置顶生效',()=>wire.evaluate(home,g1=>document.querySelector('#home-inbox [data-group="'+g1+'"]')?.dataset.pinned==='true',group.id),3000);
   // 校验新建群聊弹窗排版与进入群聊时左下角不残留 Eyra 折叠光圈
   await click('#sd-new');
   await call({op:'wait',selector:'.sd-picker:popover-open #sd-new-group'});
   await click('#sd-new-group');
   await call({op:'wait',selector:'.group-editor[open] .ge-pick',index:0});
   const geCheck=await wire.evaluate(home,()=>{
    const d=document.querySelector('.group-editor[open]');
    const face=d?.querySelector('.ge-face')?.getBoundingClientRect();
    const inner=d?.querySelector('.ge-face .group-face')?.getBoundingClientRect();
    const actions=d?.querySelector('.ce-foot-actions');
    const cue=!!d?.querySelector('.ge-face .ce-avatar-cue');
    return {ok:!!d&&!!actions&&cue,faceFit:!!(face&&inner&&Math.abs(face.width-inner.width)<=2)};
   });
   const groupDialogShot=await picture();
   assert(geCheck.ok&&geCheck.faceFit,JSON.stringify(geCheck));
   await click('.group-editor[open] .ce-cancel');
   await click(groupRow);
   await wire.waitFor('进入群聊视图',()=>wire.evaluate(home,()=>document.body.dataset.view==='group-view'),4000);
   const groupNoEyra=await wire.evaluate(home,()=>{
    const screen=document.getElementById('screen');
    return getComputedStyle(screen).visibility==='hidden';
   });
   const groupViewShot=await picture();
   assert(groupNoEyra,'群聊界面不应显示左下角 Eyra 折叠光圈');
   // 核实群聊 @ 成员列表按方向键切换时就地更新选中态、不整表重建节点
   await wire.waitFor('群聊输入框就绪',()=>wire.evaluate(home,()=>{const ta=document.querySelector('#group-view .gv-composer textarea');return !!ta&&!ta.disabled;}),4000);
   const mentionStable=await wire.evaluate(home,()=>{
    const ta=document.querySelector('#group-view .gv-composer textarea');
    const pop=document.querySelector('#group-view .gv-mention');
    ta.focus();ta.value='@';ta.setSelectionRange(1,1);
    ta.dispatchEvent(new Event('input',{bubbles:true}));
    const before=[...pop.querySelectorAll('.gv-pick')];
    if(!before.length||pop.hidden)return {ok:false,reason:'mention-not-open',count:before.length};
    const first=before[0];
    ta.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    const after=[...pop.querySelectorAll('.gv-pick')];
    const sameNodes=after.length===before.length&&after[0]===first;
    const selectedIdx=after.findIndex(n=>n.getAttribute('aria-selected')==='true');
    ta.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    const closed=pop.hidden===true;
    ta.value='';ta.dispatchEvent(new Event('input',{bubbles:true}));
    return {ok:sameNodes&&closed&&(before.length===1?selectedIdx===0:selectedIdx===1),sameNodes,selectedIdx,count:before.length,closed};
   });
   assert(mentionStable.ok,'群聊 @ 候选按方向键时节点应保持原地不重建：'+JSON.stringify(mentionStable));
   await click('#group-view .gv-members-button');
   await wire.waitFor('成员菜单可见',()=>wire.evaluate(home,()=>document.querySelector('#group-members')?.checkVisibility()&&!document.querySelector('#group-view .gv-back')),4000);
   await call({op:'key',key:'Escape',ms:160});
   assert(await wire.evaluate(home,()=>document.querySelector('#group-members')?.hidden&&document.body.dataset.view==='group-view'));
   await call({op:'key',key:'Escape',ms:500});
   await wire.waitFor('退出群聊回到首页',()=>wire.evaluate(home,()=>document.body.dataset.view!=='group-view'),4000);
   await open('people');await call({op:'wait',selector:face});
   const teamCheck=await wire.evaluate(home,()=>{
    const community=document.querySelector('#home-inbox [data-folder="aieyra-growth"]');
    const team=document.querySelector('#home-inbox [data-folder="aieyra-team"]');
    const members=folder=>{
     const items=[];
     for(let el=folder?.nextElementSibling;el?.dataset.grouped==='true';el=el.nextElementSibling)items.push(el);
     return items;
    };
    const b=members(team);
    return {tabs:document.querySelectorAll('.sd-tabs [role=tab]').length,
     names:[community,team].map(n=>n?.querySelector('.sd-folder-name').textContent),
     shared:community.dataset.team==='true'&&community.className===team.className&&!document.querySelector('[data-folder="aieyra-work-team"]'),team:b.map(n=>n.querySelector('.sd-name').textContent),
     fixed:b.every(n=>!n.draggable&&n.querySelector('.sd-person-open')&&!n.querySelector('.sd-person-actions'))};
   });
   assert.deepEqual(teamCheck.names,['Aieyra OS 共创','艾拉团队']);
   assert(teamCheck.shared);
   assert(teamCheck.fixed&&teamCheck.tabs===3&&teamCheck.team.includes('Vera')&&teamCheck.team.includes('Navi'),JSON.stringify(teamCheck));
   const menus=await require('./menu-check.cjs').contacts({wire,home,call,face,picture});
   const hover=await call({op:'hover',selector:edit,ms:450,motion:true});
   const whole=await inspect(row);
   assert.notEqual(whole.style.backgroundColor,'rgba(0, 0, 0, 0)');
   assert.equal(await wire.evaluate(home,()=>!!document.querySelector('.contact-bio:not([hidden]),.session-preview:not([hidden])')),false);
   return {menus,wide,layout,groupCheck,teamCheck,publicList,publicRoom,roomState,hover:whole.style.backgroundColor,motion:!!hover.motion?.length,shot:await picture()};
  });
  // AI-CHECK: contacts.profile | function | high
  await check('contacts.profile',async()=>{
   const old=await page();
   await click(face);
   await call({op:'wait',selector:'.contact-editor[open] .ce-name'});
   assert.equal((await inspect('.contact-editor[open] .ce-name')).value,sample.name);
   const card='.ce-profile[open] ';
   const appearanceShot=await picture();
   await click(card+'#ce-tab-prompt');
   await call({op:'wait',selector:card+'#ce-page-prompt:not([hidden]) .ce-prompt'});
   const promptShot=await picture();
   await click(card+'#ce-tab-api');
   await call({op:'wait',selector:card+'.ce-model:not(:disabled)'});
   const apiShot=await picture();
   const editorLayout=await wire.evaluate(home,()=>{
    const d=document.querySelector('.contact-editor[open]');
    const foot=d.querySelector('.ce-foot'),model=d.querySelector('#ce-page-api .ce-model'),cancel=foot?.querySelector('.ce-cancel'),save=foot?.querySelector('.ce-save');
    const effects=[...d.querySelectorAll('.ce-effects-grid .ce-effect-field')];
    const del=d.querySelector('.ce-delete');
    const mRect=model?.getBoundingClientRect(),cRect=cancel?.getBoundingClientRect();
    const pages=[...d.querySelectorAll('.ce-pages [role=tab]')].map(n=>n.textContent);
    const inPane=mRect.width>0&&mRect.bottom<=cRect.top+1&&d.querySelectorAll('.ce-page:not([hidden])').length===1;
    const aligned=[...d.querySelectorAll('.ce-page:not([hidden]),.ce-shell,.ce-foot')].every(n=>n.scrollWidth<=n.clientWidth+1);
    // 打开模型下拉校验不再出现 "多少K" 上下文长度后缀
    model?.click();
    const modelOpts=[...d.querySelectorAll('.ce-menu .ce-option')].map(o=>o.textContent||'');
    const hasContextK=modelOpts.some(t=>/\b\d+K\b/i.test(t));
    if(!d.querySelector('.ce-menu')?.hidden)model?.click();
    d.querySelector('#ce-tab-appearance').click();
    const modeBtns=[...d.querySelectorAll('.ce-mode-btn')];
    const previewRing=d.querySelector('.ce-id .role-ring');
    const thoughtBtn=modeBtns.find(b=>b.dataset.mode==='thinking');
    thoughtBtn?.click();
    const thoughtState=previewRing?.dataset.state;
    const thoughtVisible=!d.querySelector('.ce-preview-thought')?.hidden;
    const toolBtn=modeBtns.find(b=>b.dataset.mode==='tool');
    toolBtn?.click();
    const toolState=previewRing?.dataset.state;
    const statusText=d.querySelector('.ce-preview-status')?.textContent||'';
    return {hasDelete:!!del,effectCount:effects.length,inPane,aligned,pages,modelCount:modelOpts.length,hasContextK,modeCount:modeBtns.length,thoughtState,thoughtVisible,toolState,statusText};
   });
   const editorShot=await picture();
   assert(!editorLayout.hasDelete&&editorLayout.effectCount===6&&editorLayout.inPane&&editorLayout.aligned&&editorLayout.pages.join('/')==='外观/提示词/API 配置'&&editorLayout.modelCount>=1&&!editorLayout.hasContextK&&editorLayout.modeCount===3&&editorLayout.thoughtState==='thinking'&&editorLayout.thoughtVisible&&editorLayout.toolState==='tool',JSON.stringify(editorLayout));
   assert.deepEqual(await page(),old);
   await call({op:'key',key:'Escape'});
   await wire.waitFor('退出角色卡后焦点回到原联系人',()=>wire.evaluate(home,selector=>!document.querySelector('.ce-profile[open]')&&document.activeElement===document.querySelector(selector),face),1800);
   await click(edit);await call({op:'wait',selector:'.contact-editor[open] .ce-name'});
   await click('.contact-editor[open] .ce-cancel');
   const ctxItems=await wire.evaluate(home,sel=>{
    const r=document.querySelector(sel);
    r.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:140}));
    const labels=[...document.querySelectorAll('.sd-context:popover-open button')].map(b=>b.lastElementChild.textContent);
    document.querySelector('.sd-context:popover-open')?.hidePopover();
    return labels;
   },row);
   assert(ctxItems.includes('编辑资料')&&ctxItems.includes('删除联系人')&&!ctxItems.includes('更换头像'),JSON.stringify(ctxItems));
   return {unchanged:true,focusRestored:true,explicitEdit:true,editorLayout,ctxItems,editorShot,appearanceShot,promptShot,apiShot};
  });
  // AI-CHECK: contacts.session | function | blocking
  await check('contacts.session',async()=>{
   const id=sample.sessions[0].id,before=(await detail()).sessions.map(s=>s.id);
   // The shell can switch pages while a child renderer fails at module startup.
   const errors=require('../../核心/OS/Client/Desktop/host/cockpit-actions.cjs').createErrorJournal();
   const observe=(_,wc)=>errors.attach(wc,'conversation');
   app.on('web-contents-created',observe);
   try{await click(chat,500);}finally{app.off('web-contents-created',observe);}
   await wire.waitFor('打开原联系人的会话',async()=>(await page()).session===id,6000);
   const convSurface=await call({op:'wait-surface',surface:'conversation:'+id,ms:5000});
   const convWc=webContents.fromId(convSurface.id);
   const emptyChat=await wire.waitFor('新会话显示光圈与名字',()=>wire.evaluate(convWc,()=>{
    const box=document.querySelector('#conversation-scroll > .program-empty-identity:not([hidden])');
    const ring=box?.querySelector('.role-ring svg.halo'),name=box?.querySelector('.chat-name')?.textContent;
    return box&&ring&&name&&{name,visible:box.checkVisibility()};
   }),5000).catch(async error=>{
    const state=await wire.evaluate(convWc,()=>{
     const box=document.querySelector('.program-empty-identity');
     return {ready:document.readyState,visible:document.body.dataset.visible,expanded:document.body.dataset.chatExpanded,
      empty:box&&!box.hidden,halo:!!box?.querySelector('svg.halo'),entries:document.querySelectorAll('#conversation-messages .chat-entry').length};
    }).catch(()=>({unavailable:true}));
    error.message+=' · '+JSON.stringify({state,errors:errors.read(convWc,4).map(({kind,level,line})=>({kind,level,line}))});
    throw error;
   });
   assert.equal(emptyChat.name,sample.name);assert(emptyChat.visible);
   await call({op:'click',surface:convSurface.id,selector:'.program-empty-identity .role-ring',ms:500});
   assert(await wire.evaluate(convWc,()=>document.body.dataset.chatExpanded==='true'&&document.querySelector('.chat-layer-fold').hidden&&document.querySelector('.chat-layer-mini').hidden),'列表会话意外折叠');
   const convShot=await picture(convSurface.id);
   assert.equal((await page()).drawer,'true');
   await click('#dock-sessions',450);
   assert.equal((await page()).drawer,'false');
   assert.notEqual((await page()).session,id);
   await click('#dock-home',380);
   assert.equal((await page()).view,'home');
   assert.equal((await page()).chatExpanded,false);
   const desktop=await picture();
   const publicTools=await wire.evaluate(home,()=>Array.from(document.querySelectorAll('#os-launcher button'),b=>[b.id,getComputedStyle(b.firstElementChild).borderRadius]));
   assert.deepEqual(publicTools,['terminal','environment','library','servers'].map(n=>['launch-'+n,'50%']));
   await click('#dock-workspace',410);
   assert.equal((await page()).view,'workspace-module-view');
   await click('#dock-home',400);
   assert.equal((await page()).view,'home');
   await click('#launch-library',420);
   await call({op:'wait',selector:'#lib-add'});await click('#lib-add');
   const field='.lib-form input[name=id]';
   await click(field);await call({op:'type',selector:field,text:'cursor-fixture'});
   await wire.evaluate(home,sel=>document.querySelector(sel).setSelectionRange(1,6),field);
   await open('people');await click(chat,500);
   await wire.waitFor('会话覆盖浮窗',()=>wire.evaluate(home,()=>document.body.dataset.view==='conversation-view'&&document.getElementById('system-windows').inert),5000);
   await click('#dock-sessions',490);
   const restored=await wire.evaluate(home,sel=>{
    const f=document.querySelector(sel);
    return [document.body.dataset.systemProgram,f?.value,document.activeElement===f,f?.selectionStart,f?.selectionEnd];
   },field);
   assert.deepEqual(restored,['library','cursor-fixture',true,1,6]);
   await click('#close-library');await click('.task-confirm button:last-child',360);
   await open('people');await click(chat,500);
   assert.deepEqual((await detail()).sessions.map(s=>s.id),before);
   assert.equal((await page()).session,id);
   await call({op:'double',selector:'#dock-home',ms:400});
   const eyra=await wire.waitFor('双击后回到 Eyra',async()=>{const p=await page();return p.view==='home'&&p.chatExpanded&&p.drawer==='true'&&p;},4500);
   const picker='.sd-picker:popover-open [data-contact="'+sample.id+'"]';
   const listRows=async()=>{
    await open('sessions');
    await call({op:'wait',selector:'#home-inbox .sd-list > [data-key="'+id+'"]'});
    return wire.evaluate(home,()=>[...document.querySelectorAll('#home-inbox .sd-list > .sd-row')].map(n=>n.dataset.key).sort());
   };
   const rowsBefore=await listRows();
   await click('#sd-new');await call({op:'wait',selector:picker});await click(picker,500);
   const fromPicker=await wire.waitFor('从新建会话复用原联系人的会话',async()=>{
    const p=await page();return p.session===id&&p.drawer==='true'&&p;
   },6000);
   assert.deepEqual((await detail()).sessions.map(s=>s.id),before);
   assert.deepEqual(await listRows(),rowsBefore);
   await call({op:'double',selector:'#home-inbox .sd-list > [data-key="'+id+'"]',ms:460});
   const privatePane=await wire.waitFor('单独打开已有智能体会话',async()=>{
    for(const wc of require('electron').webContents.getAllWebContents()){
     if(wc===home||wc.isDestroyed()||!wc.getURL().startsWith('file:'))continue;
     const match=await wire.evaluate(wc,async id=>{
      const d=await window.aieyraExtension?.describe?.();
      return d?.kind==='conversation'&&(d.key==='conversation:'+id||d.agent_id===id)&&
        [...document.querySelectorAll('textarea,[contenteditable=true]')].some(node=>node.checkVisibility());
     },id).catch(()=>false);
     if(match)return wc;
    }
   },8500);
   await wire.evaluate(privatePane,()=>{void window.aieyraExtension.closeWindow();});
   await delay(350);owner.focus();home.focus();
   assert.deepEqual((await detail()).sessions.map(s=>s.id),before);
   return {desktop,existing:id,count:before.length,eyra,fromPicker,drawerRows:rowsBefore,emptyChat,convShot};
  });
  // AI-CHECK: contacts.eyra-home | motion | high
  await check('contacts.eyra-home',async()=>{
   const id=sample.sessions[0].id,eyraRow='#home-inbox .sd-list > [data-key="eyra"]';
   const agentRow='#home-inbox .sd-list > [data-key="'+id+'"]';
   const atHome=()=>wire.waitFor('Eyra 以完整会话显示',async()=>{const p=await page();return p.view==='home'&&p.chatExpanded&&p;});
   const observe=()=>wire.evaluate(home,()=>{const node=document.querySelector('#eyra-trigger'),doc=document;
    const trace=window.homeFrames=[];const end=performance.now()+2100;
    function frame(t){
     if(window.homeFrames!==trace)return;
     const n=doc.querySelector('#eyra-trigger'),r=n.getBoundingClientRect(),layer=doc.querySelector('.eyra-home-firework'),spark=layer?.querySelector('.eyra-firework-spark');
     const live=n.checkVisibility({checkVisibilityCSS:true});
     const a=n.getAnimations().map(x=>x.effect.getKeyframes().some(k=>k.translate&&k.translate!=='0px'||k.translate==='0 0'));
     window.homeFrames.push({view:doc.body.dataset.view,same:node===n,live,x:r.x,y:r.y,form:doc.body.dataset.form,
      floating:doc.querySelectorAll('.pulsar-layer').length,relocating:a.some(Boolean),
      fold:doc.querySelector('#screen .chat-layer-mini').checkVisibility(),layer:!!layer,clip:layer?.style.clipPath,
      spark:spark&&getComputedStyle(spark).transform,color:layer&&getComputedStyle(layer).color,
      dockX:Math.round(doc.querySelector('#dock-home').getBoundingClientRect().left),drawer:doc.body.classList.contains('session-drawer-open'),pointer:layer&&getComputedStyle(layer).pointerEvents,focus:doc.activeElement.id||doc.activeElement.tagName+':'+doc.activeElement.className+':'+doc.activeElement.parentNode?.id});
     if(t<end)requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
   });
   const burst=async count=>{
    const point=await wire.evaluate(home,()=>{const r=document.querySelector('#dock-home').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};});
    home.sendInputEvent({type:'mouseMove',...point});
    for(let i=0;i<count;i++){
     for(const type of ['mouseDown','mouseUp'])home.sendInputEvent({type,button:'left',clickCount:i+1,...point});
     await delay(58);
    }
   };
   const frames=async phase=>{
    // Verify two actual settled frames. The last click can start the transfer
    // after capture began, especially on hidden Windows desktops.
    await wire.waitFor('同一光圈连续两帧完成转场',()=>wire.evaluate(home,()=>{
     const frames=window.homeFrames.slice(-2);
     return frames.length===2&&frames.every(x=>x.view==='home'&&!x.fold&&x.live&&!x.floating&&!x.relocating);
    }),1600).catch(async e=>{const last=await wire.evaluate(home,()=>({n:window.homeFrames.length,last:window.homeFrames.at(-1)}));throw Error(phase+' '+e.message+' '+JSON.stringify(last));});
    return wire.evaluate(home,()=>window.homeFrames);
   };
   const verifyReturn=trace=>{
    const shown=trace.filter(x=>x.view==='home'&&!x.fold);
    assert(shown.some(x=>x.live),'实际首页光圈没有出现');
    // A fold transfer may animate once. It must settle on the same avatar.
    assert(shown.every(x=>x.same&&x.floating<=1),'会话转场重复创建光圈');
    const end=shown.at(-1);assert(!end.floating&&!end.relocating,JSON.stringify(end));
   };
   await open('sessions');
   assert.equal(await wire.evaluate(home,sel=>!!document.querySelector(sel),eyraRow),false);
   await call({op:'double',selector:'#dock-home',ms:400});await atHome();
   const eyraDraft='Eyra 会话草稿';
   await click('#message');
   await call({op:'type',selector:'#message',text:eyraDraft});
   // Exercise a nonempty, partially selected draft. An empty or absent
   // editor cannot prove that returning from usage restored the caret.
   const messageState=()=>wire.evaluate(home,()=>{
    const n=document.querySelector('#message');
    return {draft:n.value,from:n.selectionStart,to:n.selectionEnd,focused:document.activeElement===n,
     route:document.body.dataset.view,drawer:document.querySelector('#dock-sessions').getAttribute('aria-expanded')};
   });
   await wire.evaluate(home,()=>document.querySelector('#message').setSelectionRange(1,4));
   const activeDraft=await messageState();
   assert(activeDraft.focused&&activeDraft.draft===eyraDraft&&activeDraft.to===4);
   await click('#usage-anchor',260);await call({op:'wait',selector:'#document-viewer[data-kind=usage]:popover-open'});
   await click('#usage-anchor',290);
   assert.deepEqual(await messageState(),activeDraft,'用量收起后恢复原草稿、选择范围、焦点与会话列表');
   const geometry=await wire.evaluate(home,()=>{
    const box=id=>document.getElementById(id).getBoundingClientRect(),s=box('screen'),b=box('bottom-bar');
    return {right:s.right-innerWidth,left:s.left-box('home-inbox').right,footer:b.right-innerWidth,top:s.top-box('status-anchor').bottom};
   });
   assert(Math.abs(geometry.left)<=1&&Math.abs(geometry.right)<=1&&geometry.footer<=0&&Math.abs(geometry.top)<=1,JSON.stringify(geometry));
   assert(await wire.evaluate(home,()=>document.querySelector('#screen>.chat-layer-fold').hidden),'会话列表中的 Eyra 不应提供折叠按钮');
   await click('#eyra-trigger',500);await atHome();
   assert.equal((await page()).drawer,'true');
   assert.equal(await wire.evaluate(home,()=>document.querySelector('#message').value),eyraDraft);
   await open('sessions');
   assert.equal(await wire.evaluate(home,()=>document.querySelector('.eyra-home-firework')),null);
   await click(agentRow,420);await wire.waitFor('左边打开其他会话',async()=>(await page()).session===id);
   await observe();await call({op:'double',selector:'#dock-home',ms:420});await atHome();verifyReturn(await frames('drawer'));
   assert.equal(await wire.evaluate(home,()=>document.querySelector('#message').value),eyraDraft);
   await click(agentRow,420);await wire.waitFor('返回同一个会话',async()=>(await page()).session===id);
   await delay(420);await burst(1);assert.equal((await page()).view,'home');assert(!(await page()).chatExpanded);
   await delay(420);await observe();await burst(7);await atHome();
   const shot=await picture();
   await delay(880);
   const trace=await frames('burst');verifyReturn(trace);
   const sparks=trace.filter(x=>x.layer&&x.spark&&x.spark!=='none');
   assert(sparks.length>4&&new Set(sparks.map(x=>x.spark)).size>4,'没有采到连续烟花帧');
   assert(sparks.every(x=>x.pointer==='none'&&x.focus==='dock-home'&&x.clip.startsWith('inset(')),JSON.stringify([...new Set(sparks.map(x=>[x.focus,x.dockX,x.drawer,x.clip,x.pointer].join('/')))]));
   assert.equal(await wire.evaluate(home,()=>document.querySelectorAll('.eyra-home-firework').length),0);
   await open('sessions');await click(agentRow,420);await wire.waitFor('减少动效样本来源会话',async()=>(await page()).session===id);
   try{
    await wire.evaluate(home,()=>document.body.classList.add('reduce-motion'));
    await observe();await burst(6);await atHome();const reduced=await frames('reduced');verifyReturn(reduced);assert(!reduced.some(x=>x.layer));
   }finally{await wire.evaluate(home,()=>{document.body.classList.remove('reduce-motion');delete window.homeFrames;});}
   await click('#dock-link',380);
   // A cold native Link can resolve after the click delay. A view change
   // starts the drawer slide. Sending four physical clicks to a stale point
   // would select Workspace as the titlebar moves under the pointer.
   const dockPoint=()=>wire.evaluate(home,()=>{
    const button=document.getElementById('dock-home'),r=button.getBoundingClientRect();
    const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
    return {x,y,view:document.body.dataset.view,sliding:document.body.classList.contains('workspace-sliding'),
     shifted:Math.abs(document.getElementById('view-surface').getBoundingClientRect().left)>1,
     hit:button.contains(document.elementFromPoint(x,y))};
   });
   await wire.waitFor('进入程序页',async()=>(await page()).view==='link-module-view');
   const entering=await dockPoint();
   const settled=await wire.waitFor('Link 已就绪且顶栏首页可直接命中',async()=>{
    const point=await dockPoint();
    return point.view==='link-module-view'&&!point.sliding&&!point.shifted&&point.hit&&point;
   },4500);
   await observe();await burst(4);await atHome();await delay(750);verifyReturn(await frames('link'));
   assert.equal(await wire.evaluate(home,()=>document.querySelector('#message').value),eyraDraft);
   assert.equal((await page()).drawer,'false','从会话切换应用后不应保留侧栏偏移');
   const settings=settingsControls(probe),pane=await settings.open('profile');
   await settings.wait('#display-name',4500);
   await settings.click('#display-name');await settings.key('a',{modifiers:['control']});await settings.type('#display-name','未提交的原始草稿');
   const selection=()=>wire.evaluate(pane,()=>{const n=document.getElementById('display-name');return [n.value,n.selectionStart,n.selectionEnd];});
   await wire.evaluate(pane,()=>document.getElementById('display-name').setSelectionRange(1,4));
   const initial=await selection();assert(initial[0].includes('原始草稿'));
   await click('#usage-anchor',320);
   await call({op:'wait',selector:'#document-viewer[data-usage-owner=settings]:popover-open'});
   await wire.waitFor('用量盖住设置原生页',async()=>!(await call({op:'surfaces'})).some(s=>s.page==='settings'&&s.visible),4000);
   await call({op:'key',key:'Escape'});
   const samePane=await call({op:'wait-surface',surface:'settings',ms:5000});
   assert.equal(samePane.id,pane.id);assert.deepEqual(await selection(),initial,'设置原生页选区和未提交的名字保持');
   await open('sessions');await click(agentRow,460);
   await wire.waitFor('设置被会话覆盖',async()=>!(await call({op:'surfaces'})).some(s=>s.page==='settings'&&s.visible)&&((await page()).session===id),6000);
   const activeDuring=await wire.evaluate(home,()=>({home:document.querySelector('#dock-home').getAttribute('aria-current'),app:document.querySelector('#api-bubble').getAttribute('aria-current'),page:document.body.dataset.desktopPage}));
   await picture();
   assert(await wire.evaluate(home,()=>{const a=document.querySelector('#api-bubble').getBoundingClientRect(),d=document.querySelector('#desktop-dock').getBoundingClientRect();return a.width>0&&a.left>=d.left-1&&a.right<=d.right+1;}),'会话遮挡了原程序亮环');
   assert.deepEqual(activeDuring,{home:'false',app:'page',page:'settings'},'会话覆盖时原程序保持选中 '+JSON.stringify(activeDuring));
   const layer=await call({op:'wait-surface',surface:'conversation:'+id,ms:5000});
   const seam=await wire.evaluate(home,()=>document.getElementById('status-anchor').getBoundingClientRect().bottom);
   const area=owner.getContentBounds(),barHeight=Math.round(seam*home.getZoomFactor());
   assert(Math.abs(layer.bounds.y-area.y-barHeight)<=2&&Math.abs(layer.bounds.y+layer.bounds.height-area.y-area.height)<=2&&Math.abs(layer.bounds.x+layer.bounds.width-area.x-area.width)<=2,JSON.stringify({bounds:layer.bounds,seam,area}));
   await click('#dock-sessions',520);
   const resumed=await call({op:'wait-surface',surface:'settings',ms:5000});
   assert.equal(resumed.id,pane.id);assert.deepEqual(await selection(),initial);
   await settings.click('#display-name');
   assert(await wire.evaluate(pane,()=>document.activeElement?.id==='display-name'));
   return {restoredSettings:true,entering,settled,frames:trace.length,fireworkFrames:sparks.length,color:sparks[0].color,shot,draftRestored:true,usageDraft:true,settingsUsageSelection:true,fromProgram:true};
  });
  // AI-CHECK: contacts.narrow | motion | medium
  await check('contacts.narrow',async()=>{
   const viewport=await size.set(640);await open('people');await call({op:'wait',selector:face});
   // The slide-in drawer can be visible while still clipped by its viewport.
   const boxes=await wire.waitFor('窄窗联系人头像、编辑与会话按钮完整可见',async()=>{
    const ready=[];
    for(const selector of [face,edit,chat]){
     const n=await inspect(selector);
     if(n.state!=='visible'||n.geometry.partial!==false)return false;
     ready.push(n.box);
    }
    return ready;
   },3500);
   const shot=await picture();
   await click(edit);await call({op:'wait',selector:'.ce-profile[open] #ce-tab-appearance'});
   const pages=[];
   for(const name of ['appearance','prompt','api']){
    await click('#ce-tab-'+name);
    const view=await wire.evaluate(home,()=>{
     const d=document.querySelector('.ce-profile[open]'),pane=d.querySelector('.ce-page:not([hidden])'),foot=d.querySelector('.ce-foot');
     const r=foot.getBoundingClientRect();
     return {id:pane.id,visible:r.bottom<=innerHeight+1&&r.top>=0,overflow:[pane,foot,d.querySelector('.ce-shell')].some(n=>n.scrollWidth>n.clientWidth+1)};
    });
    assert.equal(view.id,'ce-page-'+name);assert(view.visible&&!view.overflow,JSON.stringify(view));
    pages.push({name,shot:await picture()});
   }
   await click('.ce-profile[open] .ce-cancel');
   await click('#sd-tab-people');await call({op:'key',key:'ArrowRight'});
   assert.equal((await inspect('#sd-tab-groups')).states.selected,'true');
   await call({op:'key',key:'Escape',ms:480});
   assert.equal((await page()).drawer,'false');
   assert.equal((await inspect('#dock-sessions')).states.focus,true);
   const lab=await require('./contact-lab.cjs').contactLab(require('node:path').resolve(__dirname,'../../核心/OS'));
   assert.equal(lab.status,'pass',lab.reason);
   return {viewport,boxes,shot,pages,closedByKeyboard:true,lab};
  });
 }finally{size.restore();}
}

function settingsControls(probe){
 const call=q=>probe.command(q),surface='settings',action=(op,selector,extra)=>call({op,selector,surface,...extra});
 const click=(selector,extra)=>action('click',selector,extra);
 return {click,wait:(selector,ms)=>action('wait',selector,{ms}),key:(key,extra)=>call({op:'key',key,surface,...extra}),
  type:(selector,text)=>action('type',selector,{text}),
  async open(tab){
   const ready=(await call({op:'surfaces'})).some(s=>s.page===surface&&s.visible);
   if(!ready)await call({op:'click',selector:'#api-bubble'});
   const s=await call({op:'wait-surface',surface});
   await click('#'+tab+'-tab');return webContents.fromId(s.id);
  },
  async close(){await call({op:'key',key:'Escape',surface});await call({op:'wait-surface',surface,visible:false});}
 };
}

async function appearance({home,owner,probe,config,core,check,picture,handlers}){
 const call=q=>probe.command(q),rpc=contactCall(core),settings=settingsControls(probe);
 const create=name=>rpc({action:'contact_create',name,request_id:randomUUID(),tools:[]});
 const read=(wc,selector)=>wire.evaluate(wc,q=>{
  const n=document.querySelector(q);if(!n)return null;
  return {local:n.dataset.innerAnimation||null,period:getComputedStyle(n).getPropertyValue('--eyra-period').trim(),
   structure:!!n.querySelector('svg.halo'),visible:n.checkVisibility(),animation:getComputedStyle(n.querySelector('.halo-edge')||n).animationName};
 },selector);
 const drawer=async()=>{
  if(await wire.evaluate(home,()=>document.getElementById('dock-sessions').getAttribute('aria-expanded')!=='true'))
   await call({op:'click',selector:'#dock-sessions',ms:450});
  await call({op:'click',selector:'#sd-tab-people'});
  await revealContact(home,inherited.id);
 };
 const field='[data-look-field="inner_animation"]',targetRing='#look-stage .role-ring',homeRing='#presence';
 let inherited,custom;
 // AI-CHECK: appearance.halo | ui | medium
 await check('appearance.halo',async()=>{
  wire.configureModel(config,1);
  inherited=await create('继承外观'),custom=await create('独立内圈');
  const pane=await settings.open('appearance');
  await settings.click('#look-tab-status');await settings.wait(field+' button.glass-select');
  const previous=await wire.evaluate(pane,selector=>document.querySelector(selector+' select').value,field);
  const choice=previous==='orbit'?3:1,period=choice===1?'2.4s':'5.2s';
  await settings.click(field+' button.glass-select');
  await settings.click('.glass-select-list.shown [role=option][data-index="'+choice+'"]');
  const preview=await read(pane,targetRing);
  assert(preview.structure&&preview.visible&&preview.period===period,'外观预览未使用所选内圈');
  await settings.click('#look-save');
  await wire.waitFor('内圈保存回执',()=>wire.evaluate(pane,()=>document.querySelector('#look-status').textContent.includes('已保存')));
  const previewShot=await picture('settings');
  await settings.close();await drawer();
  const ringFor=contact=>'#home-inbox [data-key="person:'+contact.id+'"] .role-ring';
  await call({op:'wait',selector:ringFor(inherited)+' .role-face'});
  await revealContact(home,custom.id);
  const face='#home-inbox [data-key="person:'+custom.id+'"] .sd-person-open';
  await call({op:'click',selector:face});
  const editor='.contact-editor[open]',ringSelect=editor+' [data-effect-key="inner_animation"] button.glass-select';
  const saved='wave';
  await call({op:'wait',selector:ringSelect});
  const select=await wire.evaluate(home,()=>Array.from(document.querySelector('.ce-ring').options).findIndex(o=>o.value==='wave'));
  assert(select>0,'没有单人覆盖选项');
  await call({op:'click',selector:ringSelect});
  await call({op:'click',selector:'.glass-select-list.shown [role=option][data-index="'+select+'"]'});
  assert.equal((await read(home,editor+' .role-ring')).local,saved);
  await call({op:'click',selector:editor+' .ce-save'});
  await wire.waitFor('单人内圈进入联系人行',async()=> (await read(home,ringFor(custom)))?.local===saved);
  const first=await read(home,ringFor(inherited)),second=await read(home,ringFor(custom));
  const eyra=await read(home,homeRing);
  assert(first.visible&&second.visible&&first.structure&&second.structure);
  assert.equal(first.local,null);assert.equal(first.period,period);assert.equal(eyra.period,period);
  const stored=await rpc({action:'contact',id:custom.id});assert.equal(stored.ring,saved);
  await call({op:'click',selector:face});await call({op:'wait',selector:editor+' .ce-save'});
  assert.equal((await read(home,editor+' .role-ring')).local,saved);
  await call({op:'click',selector:editor+' .ce-cancel'});
  const contactsShot=await picture();
  const again=await settings.open('appearance');await settings.click('#look-tab-status');
  const restored=await read(again,targetRing);
  assert.equal(restored.period,period);
  return {previous,preview,eyra,inherited:first,override:second,stored:stored.ring,previewShot,contactsShot,reopened:restored.period};
 });
 // AI-CHECK: appearance.reduced | motion | medium
 await check('appearance.reduced',async()=>{
  const pane=await settings.open('appearance');
  const debuggerAPI=pane.debugger,wasAttached=debuggerAPI.isAttached();
  if(!wasAttached)debuggerAPI.attach('1.3');
  try{
   await debuggerAPI.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   await wire.waitFor('系统减少动效已进入外观',()=>wire.evaluate(pane,()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
   const ring=await read(pane,targetRing);
   assert(ring.structure&&ring.visible&&ring.animation==='none','减少动效后光圈仍在播放或不可见');
   return {ring,shot:await picture('settings')};
  }finally{
   await debuggerAPI.sendCommand('Emulation.setEmulatedMedia',{features:[]});
   if(!wasAttached)debuggerAPI.detach();
   await settings.close();
  }
 });
 // AI-CHECK: appearance.crop | ui | medium
 await check('appearance.crop',async()=>{
  const image=await wire.evaluate(home,()=>{
   const canvas=document.createElement('canvas');canvas.width=420;canvas.height=180;
   const c=canvas.getContext('2d');c.fillStyle='#347c9b';c.fillRect(0,0,420,180);c.fillStyle='#cddfd8';c.fillRect(240,0,180,180);
   return canvas.toDataURL('image/png');
  });
  const canvas='.image-crop[open] canvas',editor='.contact-editor[open]';
  const pane=await settings.open('profile');
  const menus=await require('./menu-check.cjs').settings({wire,pane,settings,picture});
  const ringChoice=async()=>wire.evaluate(pane,()=>({
   user:document.querySelector('#user-ring-colors [aria-pressed=true]')?.dataset.color,
   eyra:document.querySelector('#eyra-ring-colors [aria-pressed=true]')?.dataset.color,
   stroke:getComputedStyle(document.querySelector('#avatar-eyra .halo-edge')).stroke,
  }));
  await settings.wait('#eyra-ring-colors button:nth-child(3)');
  await settings.click('#user-ring-colors button:nth-child(2)');
  const userColour=await ringChoice();
  await settings.click('#eyra-ring-colors button:nth-child(3)');
  const chosen=await ringChoice();
  assert(chosen.user&&chosen.eyra&&userColour.user===chosen.user&&chosen.eyra!==chosen.user&&chosen.stroke!==userColour.stroke,JSON.stringify({userColour,chosen}));
  await settings.click('#save-profile');
  await wire.waitFor('个人页双色内环保存',()=>wire.evaluate(pane,()=>document.querySelector('#profile-status').textContent.includes('已保存')));
  await wire.waitFor('首页读取已保存的 Eyra 内环',()=>wire.evaluate(home,c=>getComputedStyle(document.querySelector('#presence .halo-edge')).stroke===c,chosen.stroke));
  const saved=handlers.get('chooseAvatar');
  handlers.set('chooseAvatar',async()=>({ok:true,avatar:image}));
  let profileShot,contactShot;
  const cropShape=wc=>wire.evaluate(wc,()=>{
   const radius=selector=>getComputedStyle(document.querySelector('.image-crop[open]'+selector)).borderTopLeftRadius;
   return [radius(''),radius(' .crop-stage'),radius(' .crop-actions button')];
  });
  try{
   const avatar=()=>wire.evaluate(pane,()=>document.querySelector('#avatar-user-img').getAttribute('src'));
   const before=await avatar();
   await settings.click('#avatar-user-source');
   await settings.click('.media-choice:popover-open [role=option]:first-child');
   await settings.wait(canvas);
   await settings.key('-', {selector:canvas});await settings.key('ArrowRight',{selector:canvas});
   const coverage=await wire.evaluate(pane,q=>{
    const c=document.querySelector(q),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    return data.every((value,i)=>i%4!==3||value===255);
   },canvas);
   assert.equal(coverage,true,'裁切框露空');
   assert.deepEqual(await cropShape(pane),['9px','7px','5px']);
   profileShot=await picture('settings');await settings.key('Escape',{selector:canvas});
   assert.equal(await avatar(),before,'取消裁切改动了原头像');
  }finally{handlers.set('chooseAvatar',saved);await settings.close();}
  await drawer();await call({op:'click',selector:'#home-inbox [data-key="person:'+inherited.id+'"] .sd-person-open'});
  await call({op:'wait',selector:editor+' .ce-avatar'});
  // The file chooser is OS-owned; feed a fixed image into the real contact drop binding.
  await wire.evaluate(home,src=>{
   const data=new DataTransfer(),bytes=Uint8Array.fromBase64(src.split(',')[1]);
   data.items.add(new File([bytes],'aidebug-avatar.png',{type:'image/png'}));
   document.querySelector('.contact-editor[open] .ce-avatar').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:data}));
  },image);
  await call({op:'wait',selector:canvas});
  assert.deepEqual(await cropShape(home),['9px','7px','5px']);
  contactShot=await picture();await call({op:'click',selector:'.image-crop[open] .crop-actions button:last-child'});
  await call({op:'wait',selector:editor+' .ce-avatar img'});
  await call({op:'click',selector:editor+' .ce-save'});
  const face='#home-inbox [data-key="person:'+inherited.id+'"] .role-ring img';
  await call({op:'wait',selector:face});
  assert((await rpc({action:'contact',id:inherited.id})).avatar_rev>0,'联系人裁切未提交');
  return {menus,personalCancelled:true,contactSaved:true,profileShot,contactShot};
 });
 // AI-CHECK: appearance.sliders | ui | high
 await check('appearance.sliders',async()=>{
  if(await wire.evaluate(home,()=>document.getElementById('dock-sessions')?.getAttribute('aria-expanded')==='true')){
   await call({op:'click',selector:'#dock-sessions',ms:350});
  }
  const pane=await settings.open('appearance');
  try{
   await settings.click('#look-tab-people');
   await settings.wait('[data-look-field="eyraIdentityGap"] input[type=range]');
   const measure=()=>wire.evaluate(pane,()=>{
    const eyra=document.querySelector('#look-stage .chat-entry.eyra .chat-name')?.getBoundingClientRect();
    const user=document.querySelector('#look-stage .chat-entry.user .chat-name')?.getBoundingClientRect();
    return {eyraLeft:eyra?.left??null,userLeft:user?.left??null};
   });
   const setRange=(field,val)=>wire.evaluate(pane,([f,v])=>{
    const input=document.querySelector('[data-look-field="'+f+'"] input[type=range]');
    input.value=String(v);input.dispatchEvent(new Event('input',{bubbles:true}));
   },[field,val]);
   const base=await measure();
   // 1. 拉动 Eyra 头像到名字：Eyra 名字必须向右移动，且用户名字位置纹丝不动
   await setRange('eyraIdentityGap',44);
   const afterEyra=await measure();
   assert(afterEyra.eyraLeft>base.eyraLeft+10,'Eyra 头像到名字拉动条无效：'+JSON.stringify({base,afterEyra}));
   assert(Math.abs(afterEyra.userLeft-base.userLeft)<1,'Eyra 头像到名字拉动条串扰了用户行：'+JSON.stringify({base,afterEyra}));
   // 2. 拉动 你的头像到名字：用户名字必须向右移动，且 Eyra 名字位置纹丝不动
   await setRange('userIdentityGap',46);
   const afterUser=await measure();
   assert(afterUser.userLeft>afterEyra.userLeft+10,'你的头像到名字拉动条无效：'+JSON.stringify({afterEyra,afterUser}));
   assert(Math.abs(afterUser.eyraLeft-afterEyra.eyraLeft)<1,'你的头像到名字拉动条串扰了 Eyra 行：'+JSON.stringify({afterEyra,afterUser}));
   return {base,afterEyra,afterUser,shot:await picture('settings')};
  }finally{await settings.close();}
 },'settings');
 // AI-CHECK: appearance.system-font | ui | high
 await check('appearance.system-font',async()=>{
  const pane=await settings.open('appearance');
  try{
   const state=await wire.evaluate(pane,()=>{
    const tabs=[...document.querySelectorAll('#look-tabs [role=tab]')].map(b=>({id:b.id,text:b.textContent.trim()}));
    const cs=getComputedStyle(document.body);
    return {
     tabs,
     hasSystemTab:!!document.getElementById('look-tab-system'),
     uiScale:document.body.dataset.uiScale,
     scale:cs.getPropertyValue('--scale').trim(),
     font:cs.getPropertyValue('--os-interface-font').trim(),
     noOverflow:document.getElementById('settings-body').scrollWidth<=document.getElementById('settings-body').clientWidth+2,
    };
   });
   assert(!state.hasSystemTab,'已移除的系统外观分页不应再次出现');
   assert.deepEqual(state.tabs.map(t=>t.id),['look-tab-text','look-tab-status','look-tab-people','look-tab-layout','look-tab-sidebar'],
    '外观需显示正文、状态、头像与名字、版面和对话侧栏五页');
   assert(state.uiScale==='standard'&&state.scale==='1'&&state.font.includes('Inter')&&state.noOverflow,'系统界面应锁定单一最佳默认字体与标准比例：'+JSON.stringify(state));
   const homeState=await wire.evaluate(home,()=>{
    const cs=getComputedStyle(document.body);
    return {uiScale:document.body.dataset.uiScale,scale:cs.getPropertyValue('--scale').trim(),font:cs.getPropertyValue('--os-interface-font').trim(),noOverflow:document.documentElement.scrollWidth<=document.documentElement.clientWidth+2};
   });
   assert(homeState.uiScale==='standard'&&homeState.scale==='1'&&homeState.font.includes('Inter')&&homeState.noOverflow,'主窗口系统外观默认配置异常：'+JSON.stringify(homeState));
   return {state,homeState,shot:await picture('settings')};
  }finally{await settings.close();}
 },'settings');
 let cornerSurface=home.id;
 // AI-CHECK: appearance.corners | visual | high
 await check('appearance.corners',async()=>{
  const size=desktopSize(owner,probe);
  const moduleAction=(module,action)=>wire.evaluate(home,p=>window.aieyra.moduleAction(p),{module,action});
  const surface=async page=>webContents.fromId((await call({op:'wait-surface',surface:page,ms:25000})).id);
  const card='#hub-node-card .hub-glass-box',library='.hub-neuron[data-node="hub.library"] .hub-node-ring';
  const read=(wc,selector)=>wire.evaluate(wc,s=>{
   const n=document.querySelector(s);
   if(!n?.checkVisibility())return false;
   const style=getComputedStyle(n);
   const sizes=['--ui-radius','--ui-radius-menu','--ui-radius-control','--ui-radius-small'].map(key=>style.getPropertyValue(key).trim());
   return {mode:document.body.dataset.uiCorners,radius:style.borderTopLeftRadius,sizes};
  },selector);
  const observe=(wc,selector,mode,radius)=>wire.waitFor(mode+' · '+selector,async()=>{
   const v=await read(wc,selector);return v&&v.mode===mode&&v.radius===radius&&v;
  },7000);
  const hub=async wc=>{

   await call({op:'wait',selector:library,surface:wc.id,ms:25000});
   await call({op:'click',selector:library,surface:wc.id,ms:520});
  };
  const quick={programs:{},shots:{}};
  const variable=(wc,key)=>wire.evaluate(wc,k=>getComputedStyle(document.body).getPropertyValue(k==='blur'?'--space-blur':'--space-veil').trim(),key);
  const same=async(wc,key,number)=>wire.waitFor('背景同步 '+key+' '+number,async()=>{
   const v=await variable(wc,key);return parseFloat(v)===number&&[v];
  },5000);
  const own=async(program,key)=>wire.evaluate(home,async([p,k])=>{
   const r=await window.aieyra.profile();return r.profile.programBackgrounds?.[p]?.[k]??null;
  },[program,key]);
  const show=async(wc,program)=>{
   cornerSurface=wc.id;
   const rect=await wire.waitFor('右下入口 '+program,()=>wire.evaluate(wc,id=>{
    const el=document.querySelector('.paper-quick:not([hidden])');
    return el?.dataset.program===id&&{x:innerWidth-6,y:innerHeight-6};
   },program),7000);
   wc.sendInputEvent({type:'mouseMove',...rect});
   await wire.waitFor('快捷栏显示 '+program,()=>wire.evaluate(wc,()=>{
    const el=document.querySelector('.paper-quick[data-shown]')?.closest('.canvas-toolbar')||document.querySelector('.paper-quick[data-shown]');
    return el&&getComputedStyle(el).opacity==='1';
   }),3500);
   quick.programs[program]=await wire.evaluate(wc,()=>[...document.querySelectorAll('.paper-quick:not([hidden]) [data-wall]')].map(el=>el.dataset.wall));
   assert.deepEqual(quick.programs[program],['veil','blur']);
   const dock=await wire.evaluate(wc,()=>{
    const key=document.querySelector('.paper-quick[data-shown]'),bar=key.closest('.canvas-toolbar')||key;
    const rect=bar.getBoundingClientRect();
    const extras=bar.querySelector('.link-corner-actions');
    const actions=extras?[...extras.querySelectorAll('button')]:[];
    const keys=[...bar.querySelectorAll('button')].filter(b=>!extras?.contains(b));
    const result={keys:keys.length,right:innerWidth-rect.right,bottom:innerHeight-rect.bottom};
    if(key.dataset.program==='workspace'){
     const tools=['.canvas-zoom button','.ws-map-button','.ws-find','[data-workspace-reset]','.ws-recycle'];
     result.workspace=tools.map(selector=>[...bar.querySelectorAll(selector)].map(button=>{
      const box=button.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
      return {label:button.getAttribute('aria-label'),hit:box.width>0&&box.height>0&&button.contains(document.elementFromPoint(x,y))};
     }));
    }
    if(extras){
     const visible=actions.filter(button=>button.checkVisibility({visibilityProperty:true}));
     const project=document.querySelector('#station-board');
     result.actions=actions.map(b=>b.id);
     result.visible=visible.map(b=>b.id);
     result.copyInMenu=!document.getElementById('copy-access-more')?.hidden;
     result.hasOptions=!!document.querySelector('#map-options button:not([hidden])');
     result.cameras=keys.filter(b=>!b.dataset.wall).map(b=>b.id);
     result.title=project?.getAttribute('aria-label');
     result.label=actions[0]?.getAttribute('aria-label');
     result.hit=visible.every(b=>{
      const r=b.getBoundingClientRect();
      return r.width>0&&r.height>0&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
     });
    }
    return result;
   });
   const detail=JSON.stringify({program,dock});
   assert(dock.right>=0&&dock.right<=30&&dock.bottom>=0&&dock.bottom<=30,detail);
   if(program==='workspace'){
    assert.equal(dock.keys,8,detail);
    assert.deepEqual(dock.workspace.map(group=>group.length),[2,1,1,1,1],detail);
    assert(dock.workspace.flat().every(tool=>tool.label&&tool.hit),detail);
    assert.deepEqual(dock.workspace.slice(1).flat().map(tool=>tool.label),['画布地图','按编号查找 · Ctrl+G','复位画布','画布回收站']);
    quick.workspaceDock=dock;
   }else assert([2,5].includes(dock.keys),detail);
   if(program==='link'){
    assert.equal(dock.keys,5,detail);
    assert.deepEqual(dock.cameras,['minus','plus','fit'],detail);
    assert.deepEqual(dock.actions,['open-share','copy-access','map-more'],detail);
    assert.equal(dock.label,'项目动态',detail);assert.equal(dock.label,dock.title,detail);
    assert(dock.hit&&dock.visible.includes('open-share'),detail);
    assert.equal(dock.visible.includes('copy-access'),!dock.copyInMenu,detail);
    assert.equal(dock.visible.includes('map-more'),dock.hasOptions,detail);
    quick.linkDock=dock;
   }else assert(!dock.actions,detail);
  };
  const adjust=async(wc,program,key,number,paint=wc)=>{
   await show(wc,program);
   const click=selector=>call({op:'click',selector,surface:wc.id,ms:225});
   const button='.paper-quick:not([hidden]) [data-wall="'+key+'"]';
   await click(button);
   const ui=await wire.evaluate(wc,selector=>{
    const control=document.querySelector(selector);
    const panel=document.getElementById(control?.getAttribute('aria-controls'));
    if(!panel?.matches('.paper-range:not([hidden])')||!control.closest('.paper-quick').contains(panel))return {visible:false};
    const input=panel.querySelector('input[type=range]');
    if(!input)return {visible:false};
    const b=input.getBoundingClientRect(),s=getComputedStyle(input);
    return {id:panel.id,visible:input.checkVisibility()&&control.getAttribute('aria-expanded')==='true',
      vertical:b.height>b.width,writing:s.writingMode,inside:b.top>=0&&b.bottom<innerHeight};
   },button);
   assert(ui.visible&&ui.vertical&&ui.inside,JSON.stringify(ui));
   if(!quick.shots[program])quick.shots[program]=await picture(wc.id);
   if(number===null)await wire.evaluate(wc,id=>document.getElementById(id).querySelector('input').dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true})),ui.id);
   else{
    await wire.evaluate(wc,([id,n])=>{
     const input=document.getElementById(id).querySelector('input');input.focus({preventScroll:true});
     input.value=String(n);input.dispatchEvent(new Event('input',{bubbles:true}));
    },[ui.id,number*(key==='blur'?1:100)]);
    await same(paint,key,number);
    assert.notEqual(await own(program,key),number,'预览期间提前写入');
    await wire.evaluate(wc,id=>document.getElementById(id).querySelector('input').dispatchEvent(new Event('change',{bubbles:true})),ui.id);
   }
   await wire.waitFor('独立设置写回 '+program+'/'+key,async()=>await own(program,key)===number,6500);
   const decoration=await wire.waitFor('背景标记更新 '+program+'/'+key,()=>wire.evaluate(wc,([s,independent])=>{
    const b=document.querySelector(s);
    if(!b||b.hasAttribute('data-independent')!==independent)return null;
    if(!b.getAttribute('aria-description')?.includes(independent?'本程序独立设置':'跟随全局外观'))return null;
    return {stored:independent,mark:getComputedStyle(b,'::after').content};
   },[button,number!==null]),4000);
   assert(['none','normal'].includes(decoration.mark),JSON.stringify(decoration));
   (quick.decoration??=[]).push({program,key,...decoration});
   await click(button);
  };
  let detached;
  try{
   await size.set(1180);
   await call({op:'click',selector:'#dock-hub'});await hub(home);
   const mainStandard=await observe(home,card,'standard','9px');
   await show(home,'hub');
   await call({op:'hover',x:420,y:110,ms:1250});
   assert(await wire.evaluate(home,()=>!document.querySelector('.paper-quick').dataset.shown),'离开右下后仍显示');

   const readVeil=wc=>wire.evaluate(wc,()=>{
    const body=document.body,style=getComputedStyle(body),paper=getComputedStyle(body,'::before');
    const stage=document.querySelector('#hub-view .hub-stage'),surface=getComputedStyle(stage);
    return {surface:surface.backgroundColor,image:surface.backgroundImage,filter:surface.backdropFilter,
     projected:paper.content!=='none'&&paper.backgroundImage.includes('url('),
     veilCount:(paper.backgroundImage.match(/linear-gradient/g)||[]).length,
     paperBlur:style.getPropertyValue('--space-blur').trim(),
     applied:paper.filter.includes('blur(')?paper.filter:'sharp',
     wallpaper:body.classList.contains('has-space-background'),mask:style.getPropertyValue('--space-veil').trim(),
     chat:style.getPropertyValue('--chat-veil').trim(),blur:style.getPropertyValue('--chat-blur').trim(),
     extra:getComputedStyle(document.querySelector('#hub-view .hub-stage'),'::before').content};
   });
   const mainVeil=await readVeil(home);
   assert(mainVeil.projected&&mainVeil.veilCount===1&&mainVeil.surface==='rgba(0, 0, 0, 0)'&&
    mainVeil.image==='none'&&mainVeil.filter==='none','中枢重复叠加壁纸或遮罩 '+JSON.stringify(mainVeil));
   assert.equal(mainVeil.applied,parseFloat(mainVeil.paperBlur)?'blur('+mainVeil.paperBlur+')':'sharp');
   const toolGap=wc=>wire.evaluate(wc,()=>document.querySelector('.hub-zoom').getBoundingClientRect().top-
    document.querySelector('#hub-node-card').getBoundingClientRect().bottom);
   const mainGap=await toolGap(home);
   const hud=await observe(home,'.hub-zoom','standard','0px');
   const frameless=wc=>wire.evaluate(wc,()=>{
    const el=document.querySelector('.hub-zoom'),s=getComputedStyle(el);
    return s.boxShadow==='none'&&s.backdropFilter==='none'&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&
     getComputedStyle(el,'::before').content==='none';
   });
   assert(await frameless(home),'内嵌中枢缩放栏应无背景和边框');
   const action=await observe(home,'.hub-zoom button','standard','5px');
   const circle=await wire.evaluate(home,()=>getComputedStyle(document.getElementById('hub-back-fab')).borderTopLeftRadius);
   assert.equal(circle,'50%');
   assert.equal((await moduleAction('hub','detach')).modules?.hub?.detached,true);
   detached=await surface('hub');await hub(detached);
   const detachedStandard=await observe(detached,card,'standard','9px');
   assert(await frameless(detached),'独立中枢缩放栏应无背景和边框');
   const detachedVeil=await readVeil(detached);
   assert(mainVeil.wallpaper&&mainVeil.mask&&mainVeil.chat&&mainVeil.blur&&mainVeil.extra==='none',JSON.stringify(mainVeil));
   assert.deepEqual(detachedVeil,mainVeil,'拆出中枢的壁纸和聊天参数需与主窗相同 '+JSON.stringify({mainVeil,detachedVeil}));
   const clearance=[mainGap,await toolGap(detached)];
   assert(clearance.every(n=>n>=6),'缩放条需避开主窗和独立窗口的详情 '+JSON.stringify(clearance));
   const hubShot=await picture(detached.id);
   // Reuse the same save path as Settings in the isolated replay. Only
   // return the numeric wallpaper parameters, never the underlying image.
   const profile=await wire.evaluate(home,async()=>{
    const {profile:p}=await window.aieyra.profile();
    return {backgroundBlur:p.backgroundBlur||0,backgroundOpacity:p.backgroundOpacity||0};
   });
   const setWallpaper=async patch=>{
    const saved=await wire.evaluate(home,async patch=>{
     const {profile:p}=await window.aieyra.profile();
     const result=await window.aieyra.saveProfile({...p,...patch});
     return result?.ok===true;
    },patch);
    assert(saved,'外观保存未确认');
    const expected=patch.backgroundBlur?'blur('+patch.backgroundBlur+'px)':'sharp';
    return await wire.waitFor('双窗同步壁纸遮罩与模糊',async()=>{
     const states=await Promise.all([readVeil(home),readVeil(detached)]);
     return states.every(v=>v.mask===String(patch.backgroundOpacity)&&v.applied===expected&&
      v.paperBlur===patch.backgroundBlur+'px'&&v.projected&&v.veilCount===1&&v.extra==='none'&&
      v.surface==='rgba(0, 0, 0, 0)'&&v.chat===mainVeil.chat&&v.blur===mainVeil.blur)&&states;
    },7500);
   };
   const liveWallpaper=[];
   try{
    for(const [backgroundBlur,backgroundOpacity] of [[0,0],[6,.36],[16,1]])
     liveWallpaper.push(await setWallpaper({backgroundBlur,backgroundOpacity}));
   }finally{await setWallpaper(profile);}
   await adjust(detached,'hub','blur',0);await same(detached,'veil',profile.backgroundOpacity);
   await adjust(detached,'hub','veil',0);
   quick.shots.detachedZero=await picture(detached.id);
   // Read through a fresh store, without reusing either window's state.
   const profileReader=require('../../核心/OS/Client/Desktop/host/profile.cjs').createProfileStore(config);
   quick.reloaded=profileReader.read().programBackgrounds?.hub;
   assert.deepEqual(quick.reloaded,{blur:0,veil:0});
   assert.equal((await moduleAction('hub','dock')).modules?.hub?.detached,false);
   detached=null;
   await call({op:'click',selector:'#dock-hub',ms:360});
   await same(home,'blur',0);await same(home,'veil',0);
   await adjust(home,'hub','blur',null);await same(home,'blur',profile.backgroundBlur);await same(home,'veil',0);
   await adjust(home,'hub','veil',null);await same(home,'veil',profile.backgroundOpacity);
   const boards={};
   for(const [program,selector] of [['workspace','#workspace-module-view .workspace-viewport']]){
    const dock='#dock-'+program;
    if(!await wire.evaluate(home,s=>!!document.querySelector(s)?.checkVisibility(),dock))continue;
    await call({op:'click',selector:dock,ms:270});
    await call({op:'wait',selector,ms:10000});
    await show(home,program);
    await same(home,'blur',profile.backgroundBlur);
    await same(home,'veil',profile.backgroundOpacity);
    boards[program]=await wire.evaluate(home,selector=>{
     const viewport=document.querySelector(selector),page=viewport.closest('.workspace-view')||viewport.parentElement;
     return [page,viewport].map(el=>{
      const s=getComputedStyle(el);
      return {color:s.backgroundColor,filter:s.backdropFilter,gradient:s.backgroundImage.includes('linear-gradient')};
     });
    },selector);
    assert(boards[program].every(x=>x.color==='rgba(0, 0, 0, 0)'&&x.filter==='none'&&!x.gradient),
     '程序画布覆盖外观设置 '+JSON.stringify(boards));
   }
   await call({op:'click',selector:'#dock-link',ms:220});
   const link=await surface('link'),linkStandard=await observe(link,'.zoom-tools #fit','standard','5px');
   const linked=await wire.evaluate(link,()=>['#station-note','#map-options'].map(s=>getComputedStyle(document.querySelector(s)).borderTopLeftRadius));
   assert.deepEqual(linked,['9px','7px']);
   for(const item of [mainStandard,detachedStandard,hud,action,linkStandard])
    assert.deepEqual(item.sizes,['9px','7px','5px','3px']);
   const linkPaper=await wire.evaluate(link,()=>['html','body','#board','#surface'].map(s=>{
    const el=document.querySelector(s);
    return el&&getComputedStyle(el).backgroundColor;
   }));
   assert(linkPaper.every(x=>!x||x==='rgba(0, 0, 0, 0)'),JSON.stringify(linkPaper));
   await wire.waitFor('Link 原生背景层就绪',()=>wire.evaluate(link,()=>!!document.querySelector('#surface[data-ready]')),12000);
   {
    link.sendInputEvent({type:'mouseMove',x:12,y:12});
    const left=await wire.waitFor('Link 左端移入前，工具已隐去',()=>wire.evaluate(link,()=>{
     const bar=document.querySelector('.zoom-tools'),a=document.getElementById('open-share');
     if(bar.dataset.corner!=='idle'||parseFloat(getComputedStyle(bar).opacity)>0)return null;
     const r=a.getBoundingClientRect();
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2-4)};
    }),5500);
    link.sendInputEvent({type:'mouseMove',...left});
    await delay(470);
    quick.projectEdge=await wire.evaluate(link,point=>{
     const bar=document.querySelector('.zoom-tools'),button=document.getElementById('open-share');
     const hit=b=>{
      const r=b.getBoundingClientRect();
      return r.width>0&&r.height>0&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     };
     return {fromRight:innerWidth-point.x,visible:bar.dataset.corner==='shown'&&getComputedStyle(bar).opacity==='1',
      project:button.contains(document.elementFromPoint(point.x,point.y)),paper:!!bar.querySelector('.paper-quick[data-shown]'),
      keys:[...bar.querySelectorAll('button')].filter(b=>b.checkVisibility({visibilityProperty:true})).every(hit)};
    },left);
    const {visible,project,paper,keys}=quick.projectEdge;
    assert(visible&&project&&paper&&keys,JSON.stringify(quick.projectEdge));
   }
   await adjust(link,'link','veil',.43,home);await same(home,'veil',.43);
   await adjust(link,'link','veil',null,home);await same(home,'veil',profile.backgroundOpacity);
   await call({op:'click',selector:'#dock-home',ms:370});
   await show(home,'home');await same(home,'blur',profile.backgroundBlur);
   await call({op:'click',selector:'.paper-quick [data-wall="veil"]',ms:325});
   quick.homeGap=await wire.evaluate(home,()=>{
    const a=document.querySelector('#screen > .chat-layer-mini .chat-layer-avatar');
    if(!a?.checkVisibility({visibilityProperty:true}))return null;
    const avatar=a.getBoundingClientRect();
    return ['.paper-quick:not([hidden])','.paper-quick:not([hidden]) .paper-range:not([hidden])'].map(k=>{
     const r=document.querySelector(k).getBoundingClientRect();
     return Math.max(r.left-avatar.right,avatar.left-r.right,r.top-avatar.bottom,avatar.top-r.bottom);
    });
   });
   assert(quick.homeGap?.every(n=>n>=8),JSON.stringify(quick.homeGap));
   quick.shots.home=await picture(home.id);
   await call({op:'click',selector:'.paper-quick [data-wall="veil"]',ms:220});
   const editor=await settings.open('profile');
   await wire.waitFor('设置就绪',()=>wire.evaluate(editor,()=>document.getElementById('status-anchor')?.dataset.ready==='true'),6500);
   const geom=()=>wire.evaluate(editor,()=>{
    const p=document.getElementById('onboarding'),b=document.getElementById('settings-body');
    return {camera:document.getElementById('view-content').dataset.camera,origin:p.style.transform==='',width:p.clientWidth,
     pins:!!document.querySelector('#settings-pins,#settings-pins-toggle'),scroll:b.scrollTop,
     scrollable:b.scrollHeight>b.clientHeight&&['auto','scroll','overlay'].includes(getComputedStyle(b).overflowY),
     keys:document.querySelectorAll('.settings-camera button').length};
   });
   const initial=await geom();assert(initial.origin&&!initial.pins&&initial.keys===0&&!initial.camera,JSON.stringify(initial));
   quick.settingsEntry=await wire.evaluate(editor,()=>{
    const e=performance.getEntriesByName('settings-interactive')[0];
    return {ready:document.getElementById('status-anchor')?.dataset.ready==='true',documentToReadyMs:Math.round(e?.startTime||0)};
   });
   assert(quick.settingsEntry.ready&&quick.settingsEntry.documentToReadyMs>0,JSON.stringify(quick.settingsEntry));
   await adjust(editor,'settings','blur',1.75);await same(home,'blur',1.75);
   await adjust(editor,'settings','blur',null);await same(editor,'blur',profile.backgroundBlur);
   const useEditor=selector=>call({op:'click',selector,surface:editor.id,ms:380});
   const wheel=async(target,delta,atEnd=false,modifiers=[])=>{
    const pos=await wire.evaluate(editor,([selector,end])=>{
     const el=document.querySelector(selector),rect=el.getBoundingClientRect();
     if(end)el.scrollTop=el.scrollHeight;
     return {x:Math.round(rect.left+(selector==='#onboarding'?3:selector==='#view-content'?5:rect.width/2)),
      y:Math.round(rect.top+(selector==='#onboarding'?5:rect.height/2))};
    },[target,atEnd]);
    editor.sendInputEvent({type:'mouseMove',...pos});
    editor.sendInputEvent({type:'mouseWheel',...pos,deltaX:0,deltaY:delta,canScroll:true,modifiers});
    await delay(280);return geom();
   };
   await useEditor('#appearance-tab');
   await useEditor('#look-tab-status');
   await wire.waitFor('有滚动内容的设置面板',()=>wire.evaluate(editor,()=>{
    const body=document.querySelector('#settings-body');
    if(body.scrollHeight<=body.clientHeight+10)return false;
    body.scrollTop=0;return true;
   }),3200);
   const factor=editor.getZoomFactor();
   const ctrl=await wheel('#settings-body',-120,false,['control']);
   assert.equal(editor.getZoomFactor(),factor);
   await wire.evaluate(editor,()=>{document.getElementById('settings-body').scrollTop=0;});
   const scroll=await wheel('#settings-body',-110);
   const limit=await wheel('#settings-body',-90,true);
   const reverse=await wheel('#settings-body',90);
   assert(scroll.scrollable&&scroll.scroll>0&&limit.scroll>=scroll.scroll&&reverse.scroll<limit.scroll,JSON.stringify({scroll,limit,reverse}));
   await useEditor('#profile-tab');
   const profileView=await geom();
   assert.equal(profileView.scroll,0);
   const pos=await wire.evaluate(editor,()=>{
    const r=document.querySelector('#onboarding').getBoundingClientRect();
    return {x:Math.round(r.left+3),y:Math.round(r.top+5)};
   });
   for(const [type,n] of [['mouseMove',0],['mouseDown',0],['mouseMove',1],['mouseMove',2],['mouseUp',2]])
    editor.sendInputEvent({type,x:pos.x+16*n,y:pos.y+10*n,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
   await delay(165);
   const drag=await geom();
   for(const view of [ctrl,scroll,limit,reverse,profileView,drag])assert(view.origin&&!view.camera&&!view.keys,JSON.stringify(view));
   quick.settingsScroll={initial,ctrl,scroll,limit,reverse,profile:profileView,drag};
   quick.shots.settings=await picture(editor.id);
   const select=await wire.evaluate(editor,()=>{
    const tab=document.querySelector('.settings-tabs button');
    const field=document.querySelector('#display-name');
    const p=tab.getBoundingClientRect();
    return {label:getComputedStyle(tab).userSelect,edit:getComputedStyle(field).userSelect,
     x:Math.round(p.x+12),y:Math.round(p.y+p.height/2)};
   });
   assert.equal(select.label,'none');assert.equal(select.edit,'text');
   const point={x:select.x,y:select.y};
   editor.sendInputEvent({type:'mouseDown',...point,button:'left',clickCount:1});
   editor.sendInputEvent({type:'mouseMove',x:point.x+68,y:point.y,modifiers:['leftButtonDown']});
   editor.sendInputEvent({type:'mouseUp',x:point.x+68,y:point.y,button:'left',clickCount:1});
   await delay(120);assert.equal(await wire.evaluate(editor,()=>getSelection().toString()),'');
   quick.selection=select;
   await settings.close();
   return {quick,mainStandard,detachedStandard,mainVeil,detachedVeil,boards,liveWallpaper,linkPaper,hud,action,linkStandard,linked,clearance,circle,hubShot};
  }finally{
   if(detached)await moduleAction('hub','dock').catch(()=>{});
   size.restore();
  }
 },()=>cornerSurface);
}

function eyraExecutionResponse(model,id,usage,sample,receipt,stream){
 const reasoning={type:'reasoning',id:'rs_'+id,summary:[{type:'summary_text',text:sample.thought}]};
 const tool={type:'function_call',id:'fc_'+id,call_id:sample.callID,name:'read_file',
  arguments:JSON.stringify({path:sample.path})};
 const text=receipt?.output?.includes(sample.stdout)?sample.answer:'文件回执缺失';
 const message={type:'message',id:'msg_'+id,role:'assistant',status:'completed',content:[{type:'output_text',text}]};
 const response={id,object:'response',status:'completed',model,output:receipt?[message]:[reasoning,tool],usage};
 if(!stream)return response;
 const encode=events=>events.map(ev=>'event: '+ev.type+'\ndata: '+JSON.stringify(ev)+'\n\n').join('');
 const added=(item,index)=>({type:'response.output_item.added',output_index:index,item});
 const done=(item,index)=>({type:'response.output_item.done',output_index:index,item});
 return {stream:true,body:(async function*(){
  const created={type:'response.created',response:{id,status:'in_progress',model}};
  const completed={type:'response.completed',response};
  if(receipt){
   yield encode([created]);
   await sample.finishReply.promise;
   yield encode([added({...message,content:[]},0),
    {type:'response.output_text.delta',item_id:message.id,output_index:0,content_index:0,delta:text},
    done(message,0),completed]);
   return;
  }
  yield encode([created,added({...reasoning,summary:[]},0),
   {type:'response.reasoning_summary_text.delta',item_id:reasoning.id,output_index:0,summary_index:0,delta:sample.thought}]);
  await sample.finishThinking.promise;
  yield encode([done(reasoning,0)]);
  await sample.runTool.promise;
  yield encode([added({...tool,arguments:''},1),
   {type:'response.function_call_arguments.delta',item_id:tool.id,output_index:1,delta:tool.arguments},
   done(tool,1),completed]);
 })()};
}

function watchEyraExecution(input){
 const scroller=document.getElementById('conversation'),stage=document.getElementById('answer-stage');
 const status=document.getElementById('eyra-work-status'),clock=document.querySelector('.presence-thinking-time');
 const stream=window.__aieyraHomeToolStream.node;
 const drawn=node=>node?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const box=node=>{
  if(!drawn(node))return null;
  const {left,top,right,bottom}=node.getBoundingClientRect();
  return [left,top,right,bottom];
 };
 const viewport=node=>{
  const rect=box(node);if(!rect)return null;
  const left=rect[0]+node.clientLeft,top=rect[1]+node.clientTop;
  return [left,top,left+node.clientWidth,top+node.clientHeight];
 };
 const pixels=(rect,...clips)=>rect&&clips.every(Boolean)&&
  Math.min(rect[2],innerWidth,...clips.map(clip=>clip[2]))>Math.max(rect[0],0,...clips.map(clip=>clip[0]))&&
  Math.min(rect[3],innerHeight,...clips.map(clip=>clip[3]))>Math.max(rect[1],0,...clips.map(clip=>clip[1]));
 const trace={frames:[],before:null,raf:0};
 const historyBlocks=()=>[...document.querySelectorAll('#conversation-content .chat-entry .chat-text')]
  .flatMap(node=>node.children.length?[...node.children]:[node]);
 const rowID=node=>node.closest('.chat-entry')?.dataset.id;
 let anchor;
 const offset=node=>node.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
 trace.pin=()=>{
  const view=viewport(scroller);
  const block=historyBlocks().find(node=>{
   const rect=box(node);return rowID(node)&&pixels(rect,view)&&rect[1]>=view[1]+16;
  });
  if(!block)return null;
  anchor={id:rowID(block),text:block.textContent,offset:offset(block),frame:trace.frames.length};
  return anchor;
 };
 const read=()=>{
  const streamBox=box(stream),streamClip=viewport(stream),view=viewport(scroller);
  const entries=[...stream.querySelectorAll('.aieyra-t-row')];
  const rows=entries.filter(row=>pixels(box(row),streamClip,view));
  const user=[...scroller.querySelectorAll('.chat-entry.user')].findLast(row=>row.querySelector('.chat-text')?.textContent.includes(input));
  const voice=document.getElementById('voice');
  const block=anchor&&historyBlocks().find(node=>rowID(node)===anchor.id&&node.textContent===anchor.text);
  return {frame:trace.frames.length+1,ms:performance.now(),form:document.body.dataset.form,
   phase:document.getElementById('presence')?.dataset.state,kind:stage.dataset.kind,
   turnID:user?.dataset.id,delivery:user?.dataset.delivery,
   rows:rows.map(row=>[row.dataset.operationId||'',row.dataset.state,row.dataset.detailState]),
   thoughtRow:rows.some(row=>row.dataset.kind==='thought'),clock:drawn(clock)?clock.textContent:'',
   animating:entries.filter(row=>row.getAnimations().some(animation=>animation.animationName==='aieyraToolIn'&&animation.playState==='running')).map(row=>row.dataset.operationId),
   scrollTop:scroller.scrollTop,view,stream:streamBox,streamHidden:stream.hidden,stage:box(stage),voice:box(voice),
   reading:anchor?(block&&pixels(box(block),view)?offset(block):null):undefined,
   identity:box(status.parentElement),status:box(status),time:box(clock)};
 };
 const onSend=event=>{
  if(!event.target.closest('#send'))return;
  trace.before=read();
  const sample=()=>{trace.frames.push(read());trace.raf=requestAnimationFrame(sample);};
  trace.raf=requestAnimationFrame(sample);
  document.removeEventListener('click',onSend,true);
 };
 document.addEventListener('click',onSend,true);
 trace.stop=()=>{document.removeEventListener('click',onSend,true);cancelAnimationFrame(trace.raf);return {before:trace.before,frames:trace.frames};};
 window.__aieyraReplayExecution=trace;
}

async function scrollEyraHistory(home,call){
 const before=await wire.waitFor('主动阅读前首页已跟随到底',()=>wire.evaluate(home,()=>{
  const node=document.getElementById('conversation'),rect=node.getBoundingClientRect();
  const max=node.scrollHeight-node.clientHeight;
  return node.scrollTop>=160&&max-node.scrollTop<=4&&{x:Math.round(rect.left+rect.width/3),y:Math.round(rect.top+48),top:node.scrollTop};
 }),5000);
 await call({op:'scroll',selector:'#conversation',x:before.x,y:before.y,dy:-320,ms:180});
 return wire.waitFor('用户已上滚并停在历史正文',()=>wire.evaluate(home,top=>{
  const trace=window.__aieyraReplayExecution,frames=trace.frames.slice(-6),last=frames.at(-1);
  const latest=document.getElementById('home-return-bottom');
  return last?.scrollTop<=top-48&&!latest.hidden&&frames.every(frame=>Math.abs(frame.scrollTop-last.scrollTop)<.5)&&trace.pin();
 },before.top),6000);
}

function eyraExecutionGeometry(callID,frames,thought,thoughtDone,tool,final,expectedSeconds,anchor){
 // Chromium can quantize scroll offsets to a fraction of a CSS pixel at non-integer DPI.
 const tolerance=1;
 const elapsed=Number(/(\d+)s$/.exec(thoughtDone.clock)?.[1]);
 assert.equal(elapsed,expectedSeconds,callID+' 显示的思考时长必须使用 Core 完成边界');
 const bylines=[thought,thoughtDone,tool];
 for(const frame of bylines){
  assert(frame.identity&&frame.status&&frame.time&&Math.abs(frame.status[3]-frame.time[3])<=tolerance,
   callID+' 思考时间和状态不在同一行：'+JSON.stringify(frame));
 }
 const height=rect=>rect[3]-rect[1];
 assert(Math.abs(height(thought.identity)-height(thoughtDone.identity))<=tolerance,
  callID+' 思考结束改变了状态行高度：'+JSON.stringify(bylines.slice(0,2)));
 const bodyInset=frame=>frame.voice&&frame.identity?frame.voice[1]-frame.identity[3]:null;
 const layout={voiceInset:[thought,thoughtDone,tool,final].map(bodyInset),
  streamHeight:tool.stream&&height(tool.stream),finalStreamHeight:final.stream&&height(final.stream)};
 assert(layout.streamHeight>0&&tool.rows.length>thoughtDone.rows.length,callID+' 工具回执没有形成可见占位');
 if(thought.form===thoughtDone.form&&layout.voiceInset[0]!==null&&layout.voiceInset[1]!==null){
  assert(Math.abs(layout.voiceInset[0]-layout.voiceInset[1])<=tolerance,
   callID+' 思考结束插入了额外的正文上间距：'+JSON.stringify(layout));
 }
 if(anchor){
  const stable=frames.filter(frame=>frame.frame>anchor.frame);
  const moved=stable.find(frame=>frame.reading===null||Math.abs(frame.reading-anchor.offset)>tolerance);
  assert(stable.length&&!moved,callID+' 用户已上滚的正文被推走：'+JSON.stringify({anchor,moved}));
  layout.reading={row:anchor.id,offset:anchor.offset,frames:stable.length};
 }
 for(let index=1;index<frames.length;index++){
  const before=frames[index-1],after=frames[index];
  if(before.kind!=='final'||after.kind!=='final'||before.form!==after.form||before.streamHidden||!after.streamHidden||!before.voice||!after.voice)continue;
  // At this edge only the retired tool stream disappears. A change in the
  // final text's height is ordinary reflow and is measured at a separate edge.
  if(Math.abs(height(before.voice)-height(after.voice))>tolerance)continue;
  const offset=frame=>frame.voice[1]-frame.view[1];
  const viewportDelta=offset(after)-offset(before),scrollDelta=after.scrollTop-before.scrollTop;
  layout.retiredStream={frame:after.frame,viewportDelta,scrollDelta,contentDelta:viewportDelta+scrollDelta};
  assert(Math.abs(viewportDelta)<=2,callID+' 工具退场后已渲染的正文额外跳动：'+JSON.stringify(layout.retiredStream));
 }
 return layout;
}

async function eyra({home,owner,core,probe,check,picture}){
 const call=q=>probe.command(q),settings=settingsControls(probe);
 const model='gpt-5.4-hub-wire';
 const scratch=process.env.TEMP;
 if(!/^aieyra-ui-session-/.test(require('node:path').basename(scratch)))throw Error('需要隔离的 AIDEBUG 临时目录');
 const fixtureFile=marker=>{
  const file=require('node:path').join(scratch,randomUUID()+'.txt');
  require('node:fs').writeFileSync(file,marker,{flag:'wx'});return file;
 };
 const firstFile=fixtureFile('AIEYRA_READ_WIRE_OK');
 const executions=[1180,640].flatMap(width=>['no-preference','reduce'].flatMap(motion=>[1,2,3].map(number=>{
  const label=width+' '+(motion==='reduce'?'减少动效':'正常动效')+' '+number;
  const reply='本轮执行已确认 '+label+'。';
  const context=number===2?Array.from({length:16},(_,i)=>`阅读锚点 ${label} 第 ${i+1} 段。当前回放正在保留可滚动的对话正文。`).join('\n\n')+'\n\n':'';
  return {width,motion,number,input:'首页真实执行检查 '+label,reply,answer:context+reply,thought:'按本轮文件回执核对执行结果。',
   callID:`eyra-${width}-${motion}-${number}`,stdout:`AIEYRA_EYRA_${width}_${motion==='reduce'?'REDUCE':'MOTION'}_${number}`,
   finishThinking:Promise.withResolvers(),runTool:Promise.withResolvers(),finishReply:Promise.withResolvers()};
 })));
 for(const sample of executions)sample.path=fixtureFile(sample.stdout);
 const turns=[['样本松塔在左边','记住了，样本松塔在左边。'],['样本现在在哪里？','样本松塔还在左边。'],['检查当前文件内容',''],
  ...executions.map(sample=>[sample.input,sample.reply])];
 const executorText='请让执行者核对终端并回报',workerText='在当前项目运行终端回执检查',executorMarker='AIEYRA_EXECUTOR_CHAT_OK',executorRequests=[];
 const situations=[],requests=[],seenUrls=[],markers=turns.flatMap(([q,a],i)=>[[q,'user',i+1],[a,'assistant',i+1]]).filter(([text])=>text);
 const inputText=item=>{
  if(typeof item?.content==='string')return item.content;
  if(Array.isArray(item?.content))return item.content.map(p=>p.text||'').join('');
  return '';
 };
 const fixture={'GET /v1/models':()=>{seenUrls.push('GET /v1/models');return {object:'list',data:[{id:model,object:'model',api_protocol:'responses',context_window:65536,max_output_tokens:2048,tool_calls:true}]};},
  'POST /v1/responses':body=>{
   seenUrls.push('POST /v1/responses');
   const all=body.input||[];
   if(all.some(item=>item.type==='message'&&item.role==='user'&&[executorText,workerText].some(text=>inputText(item).includes(text)))){
    const worker=all.some(item=>item.role==='user'&&inputText(item).includes(workerText));
    const receipt=id=>all.find(item=>item.type==='function_call_output'&&item.call_id===id)?.output;
    const offered=(body.tools||[]).map(t=>t.name||t.function?.name).filter(Boolean);
    const invoke=(call_id,name,args)=>({type:'function_call',id:'fc_'+call_id,call_id,name,arguments:JSON.stringify(args)});
    const answer=(id,data)=>{
     assert(String(data).includes(executorMarker),'终端回执没有经委派链路返回');
     return {type:'message',id:'msg_'+id,role:'assistant',status:'completed',content:[{type:'output_text',text:executorMarker}]};
    };
    const next=()=>{
     if(worker){
      const tool=offered.find(name=>['terminal','exec_command'].includes(name));
      if(receipt('aria-run'))return answer('aria-reply',receipt('aria-run'));
      assert(tool,'执行者缺少终端授权 '+offered.join(','));
      return invoke('aria-run',tool,{...(tool==='terminal'?{action:'exec'}:{}),cmd:'Write-Output '+executorMarker,description:'验证执行者终端回执'});
     }
     assert(offered.includes('toolbox')&&!offered.some(t=>['terminal','exec_command'].includes(t)),'Mira 应通过工具库派工');
     if(!receipt('mira-link'))return invoke('mira-link','toolbox',{action:'open',name:'link'});
     const link=(id,args)=>invoke(id,'toolbox',{action:'call',name:'link',arguments:{request_id:'verify-terminal',...args}});
     if(!receipt('mira-send'))return link('mira-send',{action:'dispatch',brief:workerText});
     const generation=JSON.parse(receipt('mira-send')).data?.generation;
     assert(generation,'Mira 未收到派工代次');
     if(!receipt('mira-read'))return link('mira-read',{action:'task_result',generation,timeout_ms:18000});
     return answer('mira-reply',JSON.parse(receipt('mira-read')).data?.result);
    };
    const item=next(),id='resp_'+item.id;
    executorRequests.push({step:item.id,offered});
    const response={id,object:'response',status:'completed',model,output:[item],usage:{input_tokens:120,output_tokens:12,total_tokens:132}};
    if(!body.stream)return response;
    const events=[{type:'response.created',response:{id,status:'in_progress',model}},
     {type:'response.output_item.added',output_index:0,item:item.type==='message'?{...item,content:[]}:{...item,arguments:''}},
     {type:'response.output_item.done',output_index:0,item},{type:'response.completed',response}];
    return {stream:true,body:events.map(ev=>'event: '+ev.type+'\ndata: '+JSON.stringify(ev)+'\n\n').join('')};
   }
   const marker=item=>item.type==='message'?markers.find(([s,role])=>role===item.role&&inputText(item).includes(s)):null;
   const matched=all.map(marker).filter(Boolean),index=(matched.findLast(([,role])=>role==='user')?.[2]??0)-1;
   const toolNames=(body.tools||[]).map(t=>t.name||t.function?.name).filter(Boolean);
   if(index===0||index===1){
    // Keep only the projected acknowledgement. Raw messages and agent names
    // from the synthetic request stay outside the recorder.
    const items=all.map(inputText).filter(t=>t.includes('section: aieyra_situation\n'));
    const payload=items.at(-1)?.split('section: aieyra_situation\n').pop();
    let state;
    try{state=JSON.parse(payload);}catch{}
    situations.push({index,count:items.length,schema:state?.schema,
     hasOffice:state?.programs?.executor!==undefined&&state?.dispatch?.includes('executor')&&state?.details?.name==='programs',
     versioned:/^[a-f0-9]{64}$/.test(state?.version||''),total:state?.agent_total,
     bounded:Array.isArray(state?.agents)&&state.agents.length<=state.agent_total,
     source:state?.center?.source,available:state?.center?.available,state:state?.center?.state});
   }
   const execution=executions[index-3],callID=execution?.callID||'file-wire-1';
   const toolOut=all.findLast(item=>item.type==='function_call_output'&&item.call_id===callID);
   if(index>=0)requests.push({
    model:body.model,
    steps:matched.map(([,role,n])=>role+n),
    toolNames,
    promptCacheKey:body.prompt_cache_key||'',
    instructionsLen:String(body.instructions||'').length,
    ...(execution&&{callID,stream:body.stream===true}),
    hasToolOutput:!!toolOut,
    toolOutputText:toolOut?.output||'',
   });
   const id='resp-wire-'+requests.length;
   const usage={input_tokens:120,output_tokens:12,total_tokens:132,input_tokens_details:{cached_tokens:requests.length>1?96:0}};
   if(execution)return eyraExecutionResponse(model,id,usage,execution,toolOut,body.stream);
   // The research Home reads evidence directly. Aria owns terminal execution above.
   if(index===2&&!toolOut){
    const args=JSON.stringify({path:firstFile});
    if(!body.stream){
     return {id,object:'response',status:'completed',model,output:[{type:'function_call',id:'fc_1',call_id:'file-wire-1',name:'read_file',arguments:args}],usage};
    }
    const events=[
     {type:'response.created',response:{id,status:'in_progress',model}},
     {type:'response.output_item.added',output_index:0,item:{type:'function_call',id:'fc_1',call_id:'file-wire-1',name:'read_file',arguments:''}},
     {type:'response.function_call_arguments.delta',item_id:'fc_1',output_index:0,delta:args},
     {type:'response.output_item.done',output_index:0,item:{type:'function_call',id:'fc_1',call_id:'file-wire-1',name:'read_file',arguments:args}},
     {type:'response.completed',response:{id,status:'completed',model,output:[{type:'function_call',id:'fc_1',call_id:'file-wire-1',name:'read_file',arguments:args}],usage}},
    ];
    return {stream:true,body:events.map(ev=>'event: '+ev.type+'\ndata: '+JSON.stringify(ev)+'\n\n').join('')};
   }
   const text=index<0?'本机连接就绪':index===2?(toolOut?.output?.includes('AIEYRA_READ_WIRE_OK')?'文件回执已确认：AIEYRA_READ_WIRE_OK':'文件回执缺失'):turns[index][1];
   const msgItem={type:'message',id:'msg_'+requests.length,role:'assistant',status:'completed',content:[{type:'output_text',text}]};
   if(!body.stream){
    return {id,object:'response',status:'completed',model,output:[msgItem],usage};
   }
   const events=[
    {type:'response.created',response:{id,status:'in_progress',model}},
    {type:'response.output_item.added',output_index:0,item:{type:'message',id:msgItem.id,role:'assistant',content:[]}},
    {type:'response.output_text.delta',item_id:msgItem.id,output_index:0,content_index:0,delta:text},
    {type:'response.output_item.done',output_index:0,item:msgItem},
    {type:'response.completed',response:{id,status:'completed',model,output:[msgItem],usage}},
   ];
   return {stream:true,body:events.map(ev=>'event: '+ev.type+'\ndata: '+JSON.stringify(ev)+'\n\n').join('')};
  }
 };
 await loopback(fixture,async port=>{
  // AI-CHECK: eyra.model | chain | high
  await check('eyra.model',async()=>{
   await settings.open('providers');await settings.wait('#provider-preset + .glass-select');
   await settings.click('#provider-preset + .glass-select');
   await settings.click('.glass-select-list.shown [role=option][data-index="2"]');
   for(const [selector,value] of [['#provider-name','本机诊断样本'],['#provider-url','http://127.0.0.1:'+port+'/v1'],['#api-key','local-aidebug-fixture']]){
    await settings.click(selector);await settings.type(selector,value);
   }
   await settings.click('#provider-add-submit');await settings.wait('.key-line-fetch');await settings.click('.key-line-fetch');
   await settings.wait('.model-picker[open] .picker-check',12000);await settings.click('.model-picker[open] .picker-check');
   await settings.click('.model-picker[open] .picker-save');await settings.wait('#providers-pool .pool-edit',12000);
   await settings.click('#connection-tab');await settings.wait('#link-matrix + .glass-select');await settings.click('#link-matrix + .glass-select');
   await settings.click('.glass-select-list.shown [role=option][data-index="1"]');
   // 验证模型编辑弹窗上下文长度右侧输入默认无突兀边框，且连接参数切换无 DOM 推倒闪烁
   const wc=webContents.fromId((await call({op:'wait-surface',surface:'settings'})).id);
   await settings.click('#providers-tab');await settings.wait('#providers-pool .pool-edit');
   await settings.click('#providers-pool .pool-edit');
   await settings.wait('.model-editor[open] .me-length');
   const meLenStyle=await wire.evaluate(wc,()=>{
    const inp=document.querySelector('.model-editor[open] .me-length');
    const st=inp?getComputedStyle(inp):null;
    return st?{bg:st.backgroundColor,border:st.borderTopColor,align:st.textAlign}:null;
   });
   assert(meLenStyle&&(meLenStyle.bg==='rgba(0, 0, 0, 0)'||meLenStyle.bg==='transparent'),'模型弹窗上下文长度右侧不应有突兀背景框：'+JSON.stringify(meLenStyle));
   const length='.model-editor[open] .me-length';
   await settings.click(length);await settings.key('a',{selector:length,modifiers:['control']});
   await settings.type(length,'65536');await settings.click('.model-editor[open] [type=submit]');
   await wire.waitFor('本地回放模型上下文已保存',()=>wire.evaluate(wc,()=>!document.querySelector('.model-editor[open]')));
   await settings.click('#connection-tab');
   await settings.click('[data-save="links-status"]');await settings.wait('[data-save="links-status"][data-saved="true"]');
   const shot=await picture('settings');await settings.close();
   return {model,local:true,meLenStyle,shot};
  },'settings');
  // AI-CHECK: eyra.matrix | ui | high
  await check('eyra.matrix',()=>require('./matrix-home.cjs').verify({home,settings,call,picture,wire}));
  let executorSurface='home';
  // AI-CHECK: eyra.executor | function | high
  await check('eyra.executor',async()=>{
   const people=await contactCall(core)({action:'contacts'});
   const hidden=people.filter(row=>['executor','workspace','iris','operations'].includes(row.program));
   for(const program of ['executor','workspace'])assert(hidden.some(row=>row.program===program&&row.id),'保留 Code 角色 '+program);
   const contact=people.find(row=>row.program==='workstation');
   assert(contact?.id,'使用可见的 Vera 核对内置成员资料');
   await call({op:'click',selector:'#dock-sessions',ms:420});
   await call({op:'click',selector:'#sd-tab-people'});
   await revealContact(home,contact.id);
   assert(await wire.evaluate(home,ids=>![...document.querySelectorAll('#home-inbox [data-key]')]
    .some(n=>ids.includes(n.dataset.key)),hidden.map(row=>'person:'+row.id)),'历史程序角色不得出现在联系人抽屉');
   const member='#home-inbox [data-key='+JSON.stringify('person:'+contact.id)+']';
   assert(await wire.evaluate(home,sel=>!document.querySelector(sel+' .sd-person-actions'),member));
   await call({op:'click',selector:member+' .sd-person-open',ms:360});
   await call({op:'wait',selector:'.ce-profile[open] .ce-cancel'});
   assert(await wire.evaluate(home,()=>document.body.dataset.view==='home'));
   await call({op:'click',selector:'.ce-profile[open] .ce-cancel',ms:320});
   await call({op:'click',selector:'#dock-sessions',ms:420});
   await call({op:'click',selector:'#dock-code',ms:500});
   const route=await wire.waitFor('进入执行者所属项目',()=>wire.evaluate(home,()=>{
    const node=document.getElementById('code-module-view');
    return !node.hidden&&node.dataset.projectId;
   }),6000);
   const overlay=await call({op:'wait-surface',surface:'folded-overlay',ms:10000});
   executorSurface='folded-overlay';
   await call({op:'wait',surface:overlay.id,selector:'body[data-program-page=workspace][data-chat-transition=idle] .chat-layer-avatar',ms:8000});
   await call({op:'click',surface:overlay.id,selector:'.chat-layer-avatar',ms:400});
   const input={surface:overlay.id,selector:'#message:not(:disabled)'};
   await call({op:'wait',...input,ms:10000});
   const session=await wire.evaluate(home,async()=>{
    const b=await window.aieyra.conversation({action:'program_open',program:'executor',project_id:document.getElementById('code-module-view').dataset.projectId});
    if(!b.configured||!b.session?.id)throw Error(b.error||'执行者未配置');
    return b.session.id;
   });
   await call({op:'click',...input});
   await call({op:'type',...input,text:executorText});
   await call({op:'click',surface:overlay.id,selector:'#send'});
   const {activityData}=await import('../../核心/OS/Tool/presentation/receipt.mjs');
   const read=()=>wire.evaluate(home,id=>window.aieyra.conversation({action:'snapshot',id}),session);
   let snapshot;
   const record=await wire.waitFor('执行者会话可读回真实终端回执',async()=>{
    snapshot=await read();
    return snapshot.activity?.items?.find(item=>{
     if(!['terminal','exec_command'].includes(item.tool)||item.state!=='completed')return false;
     const data=activityData(item);
     return [data.output,data.text,data.content,data.result?.output].some(value=>
      typeof value==='string'&&value.split(/\r?\n/).some(line=>line.trim()===executorMarker));
    })?.id;
   },26000).catch(error=>{
    const items=(snapshot?.activity?.items||[]).map(item=>({tool:item.tool,state:item.state,data:Object.keys(activityData(item))}));
    throw Error(error.message+' · '+JSON.stringify({requests:executorRequests,state:snapshot?.agent?.state,error:snapshot?.error,items}));
   });
   await wire.waitFor('观察者会话显示执行者核验答复',()=>wire.evaluate(webContents.fromId(overlay.id),expected=>
    document.body.dataset.programPage==='workspace'&&document.querySelector('.program-messages')?.innerText.includes(expected),executorMarker),10000);
   const shot=await picture('folded-overlay');
   executorSurface='home';
   await call({op:'click',selector:'#dock-home',ms:450});
   await call({op:'wait',selector:'body[data-view=home] #os-launcher'});
   await call({op:'click',selector:'#screen .chat-layer-avatar',ms:460});
   await call({op:'wait',selector:'body[data-view=home] #conversation'});
   assert.deepEqual(executorRequests.map(r=>r.step).sort(),['fc_aria-run','fc_mira-link','fc_mira-read','fc_mira-send','msg_aria-reply','msg_mira-reply']);
   return {route,terminalReceipt:record,dispatched:true,shot};
  },()=>executorSurface);
  const send=async text=>{
   await call({op:'wait',selector:'#message',ms:12000});await call({op:'click',selector:'#message'});
   await call({op:'type',selector:'#message',text});
   // The input event can arrive before the compositor presents the button.
   // Require the exact draft and a visible hit target before the native click.
   await wire.waitFor('首页草稿与发送按钮就绪',()=>wire.evaluate(home,expected=>{
    const input=document.getElementById('message'),button=document.getElementById('send');
    if(!button||button.disabled||input?.value!==expected)return false;
    const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
    return Number(style.opacity)>=.98&&style.pointerEvents!=='none'&&
     button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
   },text),3000);
   await call({op:'click',selector:'#send'});
  };
  // AI-CHECK: eyra.chat | function | blocking
  await check('eyra.chat',async()=>{
   for(const [text,reply] of turns.slice(0,2)){
    await send(text);
    try{await call({op:'wait',selector:'#answer-stage[data-kind="final"] #voice',expect:{text:reply},ms:12000});}
    catch(error){
     const screen=await wire.evaluate(home,expected=>{
      const n=document.querySelector('#answer-stage'),body=document.querySelector('#conversation-content');
      const attempts=[];
      for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i);if(k?.startsWith('send-attempt:'))attempts.push([k,sessionStorage.getItem(k)]);}
      return {kind:n?.dataset.kind,visible:n?.checkVisibility(),
       inVoice:n?.textContent.includes(expected),inColumn:body?.textContent.includes(expected),
       msgVal:document.getElementById('message')?.value,
       view:document.body.dataset.view,
       form:document.body.dataset.form,
       readyAttr:document.getElementById('status-anchor')?.dataset.ready,
       sendRecovery:document.querySelector('.send-recovery:not([hidden])')?.textContent?.slice(0,200)||'',
       attempts,
       failure:body?.querySelector('.chat-failure-detail')?.textContent.slice(0,180),
       notice:document.getElementById('notice')?.textContent.slice(0,180)};
     },reply);
     const snapshot=await core('workspace.snapshot',{});
     throw Error(error.message+'；'+JSON.stringify({seenUrls,requests,screen,model:snapshot.model_name,ready:snapshot.ready,roles:(snapshot.roles||[]).map(r=>({role:r.role,state:r.state,err:r.error,last_error:r.last_error,failure:r.failure,caption:r.caption})),msgs:(snapshot.messages||[]).slice(-3).map(m=>({from:m.from,state:m.state,err:m.error,text:String(m.text||'').slice(0,80)}))}));
    }
   }
   assert.deepEqual(requests.map(r=>r.steps),[['user1'],['user1','assistant1','user2']]);
   assert(requests.every(r=>r.model===model&&r.promptCacheKey&&r.toolNames.includes('read_file')&&r.toolNames.includes('update_plan')&&r.toolNames.includes('delegate_task')&&!r.toolNames.some(name=>['use_terminal','apply_patch','edit_file'].includes(name))&&r.toolNames.includes('view_image')),JSON.stringify(requests));
   assert.equal(requests[0].promptCacheKey,requests[1].promptCacheKey,'跨轮 prompt_cache_key 必须稳定');
   const chatCheck=await wire.evaluate(home,()=>{
    const userAvatar=document.querySelector('#conversation-content .chat-entry.user .chat-avatar');
    const style=userAvatar?getComputedStyle(userAvatar):null;
    const plusBtn=document.getElementById('add-attachment');
    plusBtn?.click();
    const compactBtn=document.querySelector('#composer-menu .composer-menu-item[data-action="compact"]');
    const compactVisible=!!compactBtn&&!compactBtn.hidden;
    plusBtn?.click();
    const ghostAskReply=!!document.querySelector('.cts-item[data-tool="ask_user"], .chat-entry[data-ask-reply]');
    const bodyText=document.getElementById('screen')?.textContent||'';
    const hasLeakedReply=bodyText.includes('已回复提问');
    return {hasUserAvatar:!!userAvatar,avatarOverflow:style?.overflow,hasRingAfter:!!userAvatar&&getComputedStyle(userAvatar,'::after').content!=='none',compactVisible,ghostAskReply,hasLeakedReply};
   });
   assert(chatCheck.hasUserAvatar&&chatCheck.avatarOverflow==='visible'&&chatCheck.hasRingAfter&&chatCheck.compactVisible&&!chatCheck.ghostAskReply&&!chatCheck.hasLeakedReply,JSON.stringify(chatCheck));
   return {requests:requests.slice(),chatCheck,shot:await picture()};
  });
  // AI-CHECK: eyra.situation | chain | high
  await check('eyra.situation',async()=>{
   for(const index of [0,1]){
    const row=situations.findLast(x=>x.index===index);
    assert.ok(row&&row.count===1,'每个请求只应保留当前观测 '+JSON.stringify(situations));
    assert.equal(row.schema,'aieyra.situation/1');
    assert.ok(row.versioned&&row.bounded&&Number.isInteger(row.total));
    assert.ok(row.hasOffice,'母体未收到可调度角色与工具库入口');
   }
   const last=situations.at(-1);
   const receipt=(await core('workspace.snapshot',{})).eyra_situation;
   assert.equal(receipt?.delivery,'included');
   assert.equal(receipt.agent_total,last.total);
   assert.equal(receipt.center?.source,last.source);
   assert.equal(receipt.center?.state,last.state);
   assert.equal(receipt.center?.available,last.available);
   return {count:situations.length,compared:true,consistent:true};
  });
  // AI-CHECK: eyra.history | function | high
  await check('eyra.history',async()=>{
   await call({op:'key',key:'h',modifiers:['control']});
   await call({op:'wait',selector:'#panel .hx-search-toggle'});
   await call({op:'click',selector:'#panel .hx-search-toggle'});
   const selector='.hx-search-input';
   await call({op:'type',selector,text:turns[0][1]});
   await call({op:'wait',selector:'.hx-results .hx-hit mark',expect:{text:turns[0][1]},ms:12000});
   const hitLayout=await wire.evaluate(home,()=>{
    const hit=document.querySelector('.hx-results .hx-hit');
    if(!hit)return null;
    return {hasAvatar:!!hit.querySelector('.hx-hit-avatar,.role-ring,img'),hasAccent:!!hit.querySelector('.hx-hit-accent'),hasAuthor:!!hit.querySelector('strong'),hasTime:!!hit.querySelector('time'),hasExcerpt:!!hit.querySelector('.hx-hit-text')};
   });
   assert(hitLayout&&!hitLayout.hasAvatar&&hitLayout.hasAccent&&hitLayout.hasAuthor&&hitLayout.hasTime&&hitLayout.hasExcerpt,JSON.stringify(hitLayout));
   const shot=await picture();
   await call({op:'key',key:'Escape',selector});
   await call({op:'wait',selector:'#panel .hx-list'});
  const anchor=await wire.evaluate(home,()=>document.getElementById('panel-content').scrollTop);
  await call({op:'click',selector:'#panel .hx-search-toggle'});
  await call({op:'type',selector,text:turns[0][1]});
  await call({op:'wait',selector:'.hx-results .hx-hit mark',expect:{text:turns[0][1]},ms:12000});
  await call({op:'click',selector:'.hx-results .hx-hit'});
   const original=await wire.waitFor('定位到原历史消息',()=>wire.evaluate(home,text=>{
    const n=document.activeElement;
    return n?.classList.contains('hx-message')&&n.textContent.includes(text)&&n.dataset.historyId;
   },turns[0][1]),8000);
   const selection=await wire.evaluate(home,id=>{
    const message=document.activeElement,body=message?.querySelector('.chat-text');
    if(message?.dataset.historyId!==id||!body)return null;
    const text=document.createTreeWalker(body,NodeFilter.SHOW_TEXT).nextNode();
    if(!text||text.length<6)return null;
    const range=document.createRange();range.setStart(text,0);range.setEnd(text,6);
    const boxes=range.getClientRects();if(boxes.length!==1)return null;
    const r=boxes[0],x=Math.ceil(r.left+1),y=Math.round((r.top+r.bottom)/2),end=Math.floor(r.right-1);
    return end-x>12&&body.contains(document.elementFromPoint(x,y))&&body.contains(document.elementFromPoint(end,y))?{x,y,to:{x:end,y}}:null;
   },original);
   assert(selection,'定位后的已知历史正文必须能接收原生拖选');
   await call({op:'drag',...selection});
   await call({op:'click',selector:'.hx-selection:popover-open [data-aidebug="history.selection.edit"]'});
   await call({op:'wait',selector:'.hx-edit:modal textarea'});
   await call({op:'click',selector:'.hx-edit:modal [data-aidebug="history.selection.cancel"]'});
   await wire.waitFor('修改弹窗已从文档移除',()=>wire.evaluate(home,()=>!document.querySelector('.hx-edit')),4000);
   await call({op:'hover',selector:'#panel .hx-page-toggle',ms:280});
   assert(await wire.evaluate(home,()=>{
    const page=document.querySelector('#panel .hx-page-toggle'),r=page.getBoundingClientRect();
    return page.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&
     !document.querySelector('.paper-quick')?.checkVisibility({checkOpacity:true});
   }),'历史翻页和首页背景控件不能共用命中区域');
   await call({op:'click',selector:'#panel .hx-page-toggle'});
   const pager=await wire.evaluate(home,()=>{
    const nav=document.querySelector('#panel .hx-pagination'),strip=nav?.querySelector('.hx-page-strip'),toggle=nav?.querySelector('.hx-page-toggle'),searchToggle=document.querySelector('#panel .hx-search-toggle');
    return {
     sharedPages:!!nav?.classList.contains('ui-pages'),
     toggleRound:!!toggle?.classList.contains('ui-round-control'),
     searchRound:!!searchToggle?.classList.contains('ui-round-control'),
     stripOpen:!!strip&&!strip.hidden,
     pageNums:strip?.querySelectorAll('button.ui-page-number').length||0,
     controls:strip?.querySelectorAll('button.ui-round-control').length||0,
    };
   });
   assert(pager.sharedPages&&pager.toggleRound&&pager.searchRound&&pager.stripOpen&&pager.pageNums>=1&&pager.controls===2,JSON.stringify(pager));
   await call({op:'key',key:'Escape'});
   const locatedShot=await picture();
   await call({op:'key',key:'Escape'});
   await call({op:'wait',selector:'#panel',expect:{state:'hidden'}});
   return {found:true,original,returnedToHistory:true,selectionEditOpened:true,pager,anchor,shot,locatedShot};
  });
  // AI-CHECK: eyra.tools | function | blocking
  await check('eyra.tools',async()=>{
   await send(turns[2][0]);
   await call({op:'wait',selector:'#answer-stage[data-kind="final"] #voice',expect:{text:'文件回执已确认：AIEYRA_READ_WIRE_OK'},ms:20000});
   const shellReqs=requests.slice(2);
   assert.equal(shellReqs.length,2,'文件工具往返应产生两次 Responses 请求：'+JSON.stringify(shellReqs));
   assert(shellReqs[1].hasToolOutput&&shellReqs[1].toolOutputText.includes('AIEYRA_READ_WIRE_OK'),JSON.stringify(shellReqs));
   assert.equal(shellReqs[0].promptCacheKey,shellReqs[1].promptCacheKey,'文件工具两步之间 prompt_cache_key 必须一致');
   assert.equal(shellReqs[0].instructionsLen,shellReqs[1].instructionsLen,'文件工具两步之间 instructions 长度必须稳定');
   const liveShot=await picture();
   // Verify PTY floating / fullscreen / minimized-pill modes NEVER resurrect the retired right-side split terminal dock.
   const ptySession={session_id:301,generation:1,background:false,tty:true,state:'running',columns:108,rows:28,cmd:'pwsh -NoLogo',description:'交互式 PowerShell',workdir:'D:/Projects/Aieyra OS',preview_vt:'\x1b[38;2;169;198;255mPS D:\\Projects\\Aieyra OS>\x1b[0m echo ready\r\nready\r\n'};
   const inspectStage=()=>wire.evaluate(home,()=>{
    const stage=document.getElementById('shell-work-stage'),chat=document.querySelector('#screen .layered-chat-content');
    const fg=stage?.querySelector('.sw-fg'),bg=stage?.querySelector('.sw-bg'),pty=stage?.querySelector('.sw-pty'),pill=stage?.querySelector('.sw-pty-pill');
    const r=n=>n&&!n.hidden?{x:Math.round(n.getBoundingClientRect().x),y:Math.round(n.getBoundingClientRect().y),w:Math.round(n.getBoundingClientRect().width),h:Math.round(n.getBoundingClientRect().height)}:null;
    const workspace=document.getElementById('workspace-module-view').checkVisibility();
    return {shellWork:document.body.dataset.shellWork,layout:stage?.dataset.layout,ptyMode:stage?.dataset.ptyMode,chat:r(chat),stage:r(stage),fg:r(fg),bg:r(bg),pty:r(pty),pill:r(pill),workspace};
   });
   await wire.evaluate(home,pty=>window.__aieyraShellWorkspace.setPreviewFixture({operations:[],sessions:[pty],ptyMode:'fullscreen'}),ptySession);
   await new Promise(r=>setTimeout(r,220));
   const ptyFullState=await inspectStage();
   assert(ptyFullState.layout==='pty-full'&&ptyFullState.pty&&ptyFullState.pty.w>800&&!ptyFullState.fg&&!ptyFullState.bg&&!ptyFullState.workspace,JSON.stringify(ptyFullState));
   const ptyFullShot=await picture();
   await call({op:'click',selector:'#shell-work-stage .sw-pty .sw-actions .sw-chip:first-child'});
   await new Promise(r=>setTimeout(r,220));
   const ptyFloatState=await inspectStage();
   assert(ptyFloatState.layout==='pty-float'&&ptyFloatState.pty&&ptyFloatState.pty.w>=420&&ptyFloatState.pty.h>=260&&ptyFloatState.shellWork==='false'&&!ptyFloatState.fg&&!ptyFloatState.bg,JSON.stringify(ptyFloatState));
   const ptyFloatShot=await picture();
   // Click Minimize on floating PTY -> must collapse ONLY to pill, never open right-side fgPane or set shellWork=true!
   await call({op:'click',selector:'#shell-work-stage .sw-pty .sw-icon-btn[aria-label="收起为胶囊"]'});
   await new Promise(r=>setTimeout(r,220));
   const ptyMinState=await inspectStage();
   assert(ptyMinState.layout==='pty-pill'&&ptyMinState.shellWork==='false'&&!ptyMinState.fg&&!ptyMinState.bg&&!ptyMinState.pty&&ptyMinState.pill&&!ptyMinState.workspace,JSON.stringify(ptyMinState));
   const ptyMinShot=await picture();
   await wire.evaluate(home,()=>window.__aieyraShellWorkspace.setPreviewFixture(null));
   await new Promise(r=>setTimeout(r,180));
   const exitedState=await inspectStage();
   assert.equal(exitedState.shellWork,'false','退出终端预览后应恢复聊天态');
   return {executed:true,followUps:1,liveShot,ptyFullShot,ptyFloatShot,ptyMinShot,ptyFullState,ptyFloatState,ptyMinState};
  });
  // AI-CHECK: eyra.workflow | visual | high
  await check('eyra.workflow',async()=>{
   // 1. Verify post-completion live Halo (must remain gently dynamic, NOT static after task ends!)
   const settledHalo=await wire.evaluate(home,()=>{
    const p=document.getElementById('presence');
    const flow=p?.querySelector('.halo-flow');
    const flowStyle=flow?getComputedStyle(flow):null;
    const status=document.getElementById('eyra-work-status');
    const emRect=document.getElementById('emergence')?.getBoundingClientRect();
    const prRect=p?.getBoundingClientRect();
    const anims=p?p.getAnimations({subtree:true}).filter(a=>a.playState==='running').length:0;
    return {
     haloLive:p?.dataset.haloLive,
     state:p?.dataset.state,
     flowAnim:flowStyle?.animationName,
     flowPlay:flowStyle?.animationPlayState,
     runningAnims:anims,
     statusVisible:!!status&&!status.hidden,
     emTop:emRect?Math.round(emRect.top):null,
     prHeight:prRect?Math.round(prRect.height):null,
    };
   });
   assert(settledHalo.haloLive==='true'&&settledHalo.flowAnim&&settledHalo.flowAnim!=='none'&&settledHalo.flowPlay==='running'&&settledHalo.runningAnims>=1,'任务完成后 Eyra 最后一轮光圈仍应保持温和动态：'+JSON.stringify(settledHalo));
   const settledShot=await picture();

   // 2. Drive deep multi-tool workflow (3-mode Goal Loop plan + parallel batch + apply_patch + long exec_command + unified notes)
   const workflowOps=[
    {id:'wf-plan-1',call_id:'wf-plan-1',tool:'update_plan',revision:2,state:'completed',brief:'规划全栈升级',preview:{state:{mode:'goal',plan_doc:'Aieyra-OS-升级计划.md',objective:'全面验证 Eyra 工作流与光圈呈现',phases:[{title:'Phase A · 诊断',steps:[{id:'s1',text:'核对光圈与粘滞头像',status:'completed'},{id:'s2',text:'驱动多工具流与顶边锁位',status:'in_progress'}]},{title:'Phase B · 收尾',steps:[{id:'s3',text:'核验帧率与视觉截图',status:'pending'}]}]},changes:[{kind:'revise',summary:'调整阶段 B 验收项'}]}},
    {id:'wf-read-1',call_id:'wf-read-1',tool:'read_file',tool_round_id:'round-par-1',state:'completed',targets:['核心/OS/Client/Desktop/ui/companion.mjs'],preview:{start_line:1,end_line:120}},
    {id:'wf-read-2',call_id:'wf-read-2',tool:'read_file',tool_round_id:'round-par-1',state:'completed',targets:['中枢/UI/chat-tool-stream.mjs'],preview:{start_line:1,end_line:160}},
    {id:'wf-patch-1',call_id:'wf-patch-1',tool:'apply_patch',state:'completed',targets:['中枢/UI/chat-tool-stream.mjs'],preview:{added_lines:24,removed_lines:6,syntax_check:{checked:true,ok:true,tool:'node --check'},diff:'@@ chat-tool-stream.mjs @@\n+if (locked && scroller && scroller.scrollTop !== 0) scroller.scrollTop = 0;\n-el.scrollTop = maxScroll;'}},
    {id:'wf-sh-1',call_id:'wf-sh-1',tool:'exec_command',state:'completed',command:'go test ./Core/...',exit_code:0,output:Array.from({length:30},(_,i)=>`PASS test_case_${i+1} (0.01s)`).join('\n')},
    {id:'wf-sh-2',call_id:'wf-sh-2',tool:'exec_command',state:'running',command:'node 中枢/AIDEBUG/hub.mjs replay eyra',output:'[eyra] running deep workflow telemetry...\n[eyra] sampling 60fps frame stability...'},
   ];
   const perfAndWork=await wire.evaluate(home,async ops=>{
    const stream=window.__aieyraHomeToolStream;
    const scroller=document.getElementById('conversation');
    const em=document.getElementById('emergence');
    const pr=document.getElementById('presence');
    const status=document.getElementById('eyra-work-status');
    const prevState=pr?.dataset.state,prevStatus=status?.textContent,prevStatusHidden=status?.hidden;
    if(pr){pr.dataset.state='tool';pr.dataset.effect='terminal';}
    if(status){status.textContent='驱动多工具流与顶边锁位';status.hidden=false;}
    stream?.update({scope:'aidebug-wf-demo',active:true,operations:ops,notes:[{id:'wf-t1',kind:'thought',text:'已思考 3s',ts:1}]});
    const deltas=[];
    await new Promise(resolve=>{
     let last=performance.now(),n=0;
     const step=now=>{deltas.push(now-last);last=now;if(++n<24)requestAnimationFrame(step);else resolve();};
     requestAnimationFrame(step);
    });
    stream?.checkCeilingLock?.();
    await new Promise(r=>setTimeout(r,120));
    const scRect=scroller.getBoundingClientRect();
    const emRect=em.getBoundingClientRect();
    const prRect=pr.getBoundingClientRect();
    const stRect=status.getBoundingClientRect();
    const portraitOpacity=parseFloat(getComputedStyle(pr).getPropertyValue('--halo-portrait-opacity')||'1');
    const planSteps=document.querySelectorAll('.aieyra-tool-stream .aieyra-t-plan-step').length;
    const planMode=document.querySelector('.aieyra-tool-stream .aieyra-t-plan-mode')?.textContent||'';
    const batchCount=document.querySelectorAll('.aieyra-tool-stream .aieyra-t-row[data-kind="batch"]').length;
    const thoughtRows=document.querySelectorAll('.aieyra-tool-stream .aieyra-t-row[data-kind="thought"]').length;
    const latestDetailState=document.querySelector('.aieyra-tool-stream .aieyra-t-row:last-child')?.dataset?.detailState||'';
    const shellHint=document.querySelector('.aieyra-tool-stream .aieyra-t-row[data-kind="shell"] .aieyra-t-clip-hint')?.textContent||'';
    const sorted=deltas.slice().sort((a,b)=>a-b);
    const p95=sorted[Math.min(sorted.length-1,Math.floor(sorted.length*0.95))]||0;
    const longFrames=deltas.filter(d=>d>40).length;
    return {
     ceiling:document.body.dataset.aieyraCeiling||'free',
     scrollerScrollTop:Math.round(scroller.scrollTop),
     emVisible:emRect.top>=scRect.top-4&&emRect.bottom<=scRect.bottom+4&&emRect.height>=40,
     prVisible:prRect.top>=scRect.top-4&&prRect.height>=32,
     statusVisible:stRect.height>0&&stRect.top>=scRect.top-4&&stRect.bottom<=scRect.bottom+4,
     portraitOpacity,
     planSteps,
     planMode,
     batchCount,
     thoughtRows,
     latestDetailState,
     shellHint,
     rowCount:document.querySelectorAll('.aieyra-tool-stream .aieyra-t-row').length,
     perf:{frames:deltas.length,p95Ms:Number(p95.toFixed(1)),longFrames},
     restore:{prevState,prevStatus,prevStatusHidden},
    };
   },workflowOps);
   const workingShot=await picture();
   await wire.evaluate(home,r=>{
    window.__aieyraHomeToolStream?.clear?.();
    const pr=document.getElementById('presence');
    const status=document.getElementById('eyra-work-status');
    if(pr&&r.prevState)pr.dataset.state=r.prevState;
    if(status){status.textContent=r.prevStatus||'';status.hidden=!!r.prevStatusHidden;}
   },perfAndWork.restore);
   assert(perfAndWork.emVisible&&perfAndWork.prVisible&&perfAndWork.statusVisible,'工作态 Eyra 头像、光圈与状态必须在视口内保持可见：'+JSON.stringify(perfAndWork));
   assert(perfAndWork.portraitOpacity>0.2&&perfAndWork.portraitOpacity<0.8,'工作态 Eyra 头像应保持柔和半透明显现而非完全消失：'+JSON.stringify(perfAndWork));
   assert(perfAndWork.planSteps===3&&perfAndWork.planMode==='GOAL LOOP'&&perfAndWork.batchCount===1&&perfAndWork.thoughtRows===0&&perfAndWork.latestDetailState==='glance'&&perfAndWork.rowCount===5,'3 模式 Plan、并行批处理折叠、思考摘要与无提前折叠必须全部生效：'+JSON.stringify(perfAndWork));
   assert(perfAndWork.shellHint.includes('更早')&&!perfAndWork.shellHint.includes('还有 27'),'终端折叠行数提示必须区分可展开行与已省略行：'+perfAndWork.shellHint);

   // 3. Verify History sticky avatar on tall turns when scrolled to bottom
   await call({op:'key',key:'h',modifiers:['control']});
   await call({op:'wait',selector:'#panel .hx-turn',index:0});
   const historyAvatar=await wire.evaluate(home,()=>{
    const pc=document.getElementById('panel-content');
    const turn=document.querySelector('#panel .hx-turn.eyra');
    const ring=turn?.querySelector(':scope > .role-ring');
    if(!pc||!turn||!ring)return {ok:false};
    turn.dataset.origMinHeight=turn.style.minHeight||'';
    turn.style.minHeight='1600px';
    pc.scrollTop=pc.scrollHeight;
    const pcRect=pc.getBoundingClientRect();
    const rRect=ring.getBoundingClientRect();
    const pos=getComputedStyle(ring).position;
    const visible=rRect.top>=pcRect.top-4&&rRect.bottom<=pcRect.bottom+4&&rRect.height>=28;
    return {ok:true,position:pos,visible,ringTop:Math.round(rRect.top),panelTop:Math.round(pcRect.top)};
   });
   const historyShot=await picture();
   await wire.evaluate(home,()=>{
    const turn=document.querySelector('#panel .hx-turn.eyra');
    if(turn){turn.style.minHeight=turn.dataset.origMinHeight||'';delete turn.dataset.origMinHeight;}
   });
   await call({op:'key',key:'Escape'});
   await call({op:'wait',selector:'#panel',expect:{state:'hidden'}});
   assert(historyAvatar.ok&&historyAvatar.position==='sticky'&&historyAvatar.visible,'历史长对话滚底后 Eyra 头像必须通过 sticky 保持可见：'+JSON.stringify(historyAvatar));
   return {settledHalo,perfAndWork:{...perfAndWork,restore:undefined},historyAvatar,settledShot,workingShot,historyShot};
  });
  // AI-CHECK: eyra.records | chain | high
  await check('eyra.records',async()=>{
   const pane=await settings.open('requests');
   const count=await wire.waitFor('本机模型账本已显示',()=>wire.evaluate(pane,m=>{
    const rows=[...document.querySelectorAll('#request-rows .model')].filter(n=>n.textContent===m);
    return rows.length>=3&&rows.length;
   },model),10000);
   const shot=await picture('settings');await settings.close();
   return {model,displayed:count,shot};
  });
  // AI-CHECK: eyra.execution-turn | motion | high
  await check('eyra.execution-turn',async phase=>{
   const previous=new Set(),results=[];
   const status=async()=>{
    const snapshot=await core('workspace.snapshot',{});
    return {matrix:snapshot.roles?.find(role=>role.role==='matrix'),messages:snapshot.messages||[],live:snapshot.live?.matrix};
   };
   const baseline=(await status()).matrix?.activity?.items?.find(item=>item.call_id==='file-wire-1');
   assert(baseline?.id,'缺少上一轮 Core 文件回执');
   previous.add(baseline.id);
   const policy=home.debugger,attached=policy.isAttached(),size=desktopSize(owner,probe);
   let viewport;
   if(!attached)policy.attach('1.3');
   try{
    for(const sample of executions){
     const {width,motion,number,input,reply,callID,stdout}=sample;
     if(number===1){
      if(!viewport||motion==='no-preference')viewport=await size.set(width);
      await policy.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:motion}]});
      await wire.waitFor('首页媒体偏好 '+motion,()=>wire.evaluate(home,
       expected=>matchMedia('(prefers-reduced-motion: reduce)').matches===expected,motion==='reduce'));
     }
     phase(callID+' · 发送与思考');
     await wire.evaluate(home,watchEyraExecution,input);
     let measured,receipt,turnID,thought,thoughtDone,tool,final,reasoning,anchor;
     try{
      await send(input);
      turnID=await wire.waitFor('Core 已确认 '+callID,async()=>{
       const {messages,live}=await status();
       const user=messages.find(message=>message.from==='user'&&message.text===input);
       return user&&live?.turn_id===user.id&&live.reasoning_started_at>0&&user.id;
      },8000);
      thought=await wire.waitFor('首页已显示本轮思考计时 '+callID,()=>wire.evaluate(home,id=>{
       const frame=window.__aieyraReplayExecution.frames.at(-1);
       return frame?.turnID===id&&frame.clock&&frame.status&&frame;
      },turnID),6000);
      sample.finishThinking.resolve();
      reasoning=await wire.waitFor('Core 已提交思考时长 '+callID,async()=>{
       const {live}=await status();
       return live?.turn_id===turnID&&!live.reasoning_started_at&&live.reasoning_history?.length&&live.reasoning_history;
      },6000);
      thoughtDone=await wire.waitFor('首页已退出思考 '+callID,()=>wire.evaluate(home,previousFrame=>{
       const frame=window.__aieyraReplayExecution.frames.at(-1);
       return frame?.frame>previousFrame.frame&&frame.clock&&frame.status&&frame.phase!==previousFrame.phase&&frame;
      },thought),6000);
      phase(callID+' · 工具回执');
      sample.runTool.resolve();
      receipt=await wire.waitFor('Core 已提交本轮工具回执 '+callID,async()=>{
       const {matrix}=await status();
       return matrix?.activity?.items?.find(item=>item.call_id===callID&&item.turn_id===turnID&&['completed','exited'].includes(item.state));
      },12000);
      tool=await wire.waitFor('首页显示本轮已完成回执 '+callID,()=>wire.evaluate(home,id=>{
       const frame=window.__aieyraReplayExecution.frames.at(-1);
       return frame?.status&&frame.rows.some(([record,state])=>record===id&&state==='done')&&frame;
      },receipt.id),8000);
      await wire.waitFor('Responses 收到真实文件内容 '+callID,()=>requests.some(row=>row.callID===callID&&row.hasToolOutput&&row.toolOutputText.includes(stdout)),5000);
      assert.deepEqual(requests.filter(row=>row.callID===callID).map(row=>[row.stream,row.hasToolOutput]),[[true,false],[true,true]],callID);
      if(number===3){phase(callID+' · 用户主动上滚');anchor=await scrollEyraHistory(home,call);}
      phase(callID+' · 最终正文');
      sample.finishReply.resolve();
      final=await wire.waitFor('首页退出工作态 '+callID,()=>wire.evaluate(home,({after,reply})=>{
       const frame=window.__aieyraReplayExecution.frames.at(-1);
       const shown=document.getElementById('voice')?.textContent.includes(reply);
       return frame?.frame>after&&frame.kind==='final'&&shown&&frame;
      },{after:tool.frame,reply}),14000);
      if(number!==2)await wire.waitFor('上轮工具流已完整退出 '+callID,()=>wire.evaluate(home,()=>
       window.__aieyraReplayExecution.frames.at(-1)?.streamHidden),6000);
     }catch(error){
      const last=await wire.evaluate(home,()=>window.__aieyraReplayExecution.frames.at(-1));
      const {matrix}=await status();
      throw Error(callID+' · '+error.message+' · '+JSON.stringify({last,turnID,receipt:receipt?.id,
       state:matrix?.state,failure:matrix?.failure,requests:requests.filter(row=>row.callID===callID).map(row=>row.hasToolOutput)}));
     }finally{
      sample.finishThinking.resolve();sample.runTool.resolve();sample.finishReply.resolve();
      measured=await wire.evaluate(home,()=>{
       const trace=window.__aieyraReplayExecution.stop();delete window.__aieyraReplayExecution;return trace;
      });
     }
     const {before,frames}=measured;
     const pending=frames.find(frame=>frame.turnID===turnID&&frame.delivery==='pending');
     const violations=frames.filter(frame=>frame.thoughtRow||frame.rows.some(([id])=>previous.has(id)));
     assert(pending?.frame<thought.frame,callID+' 未在 Core 执行前采到发送确认窗口：'+JSON.stringify({first:frames[0],thought}));
     assert(!violations.length,callID+' 出现上一轮工具或独立思考行：'+JSON.stringify(violations.slice(0,3)));
     assert(!previous.has(receipt.id),callID+' 回执身份必须独立');
     const duration=reasoning.reduce((total,pass)=>total+pass.finished_at-pass.started_at,0);
     assert(duration>0,callID+' 缺少有效的 Core 思考时间段');
     const layout=eyraExecutionGeometry(callID,frames,thought,thoughtDone,tool,final,Math.max(1,Math.floor(duration/1000)),anchor);
     assert(final.streamHidden,callID+' 最终正文出现时首页工具流仍占据布局：'+JSON.stringify(final));
     const animation=frames.find(frame=>frame.animating.includes(receipt.id));
     assert.equal(!!animation,motion==='no-preference',callID+' 工具行进入动效与系统偏好不符：'+JSON.stringify(animation));
     previous.add(receipt.id);
     results.push({width,viewport:viewport.width,motion,number,turnID,callID,record:receipt.id,frames:frames.length,before,pending,thought,thoughtDone,tool,final,layout,
      ...(number===3&&{shot:await picture()})});
    }
   }finally{
    try{await policy.sendCommand('Emulation.setEmulatedMedia',{features:[]});}
    finally{if(!attached)policy.detach();size.restore();}
   }
   const stored=new Set((await status()).matrix?.activity?.items?.map(item=>item.id));
   assert([...previous].every(id=>stored.has(id)),'转入下轮后旧工具回执必须仍可从 Core 读取');
   return {frames:results.reduce((sum,row)=>sum+row.frames,0),archived:previous.size,turns:results};
  });
 });
}

// Historical readers stay available to inspect saved data offline. The desktop
// no longer mounts this program or exposes its account and canvas operations.
// AI-NODE: operations.entry | 已停用的运营入口 | 核心/OS/Program/operations/reader.cjs | operations.entry
// AI-NODE: operations.canvas | 运营历史资料 | 核心/OS/Program/operations/reader.cjs | operations.canvas, operations.snapshot
async function operations({home,handlers,check,core}){
 // AI-CHECK: operations.snapshot | chain | blocking
 await check('operations.snapshot',async()=>{
  const {project}=require('../../核心/OS/Program/operations/reader.cjs');
  const g={name:'Demo',kind:'token',cost:.26,rate:.4,base:1,matched:1,count:2,
   requests:2,credits:1,input:15,output:3,cache:0,missing:['pending'],drift:[],
   failures:1,lastFailure:Math.floor(Date.now()/1000),e404:0,e502:1,buckets:[1,0,0,0,0,0,0,1]};
  const snapshot={name:'New API',service:'fixture',at:Math.floor(Date.now()/1000),quoted:1,maxBonus:15,groups:[g]};
  assert.throws(()=>project({...snapshot,groups:[{...g,requests:3}]}));
  assert.equal(project({...snapshot,other:123}).other,undefined);
  return {offline:true,validated:true};
 });
 // AI-CHECK: operations.entry | ui | high
 await check('operations.entry',async()=>{
  const result=await wire.evaluate(home,async()=>({
   entry:!!document.querySelector('#dock-operations,#operations-module-view'),
   slot:(await window.aieyra.moduleState()).order.includes('operations'),
   bridge:!!window.aieyra.operationsSnapshot,
   loaded:performance.getEntriesByType('resource').some(r=>r.name.includes('/Program/operations/'))
  }));
  assert(!Object.values(result).some(Boolean));assert(!handlers.has('operationsSnapshot'));
  return result;
 });
 // AI-CHECK: operations.canvas | chain | high
 await check('operations.canvas',async()=>{
  await assert.rejects(core('workspace.operations',{action:'read'}),/运营画布不可用/);
  const rows=await core('workspace.conversation',{action:'contacts'});
  assert(!rows.some(c=>c.program==='operations'&&!c.archived_contact));
  return {disabled:true};
 });
}

async function workspace({home,owner,config,core,handlers,probe,check,picture,fault}){
 const call=q=>probe.command(q),size=desktopSize(owner,probe);
 const tab='#dock-workspace',page='#workspace-module-view',viewport=page+' .workspace-viewport',reset='[data-workspace-reset]';
 const waitView=selector=>call({op:'wait',selector});
 const click=(selector,ms=250,surface)=>call({op:'click',selector,ms,surface});
 const notice=handlers.get('notice'),notices=[];
 handlers.set('notice',(payload,...args)=>{
  if(payload.error)notices.push(payload.text);
  return notice(payload,...args);
 });
 const state=()=>wire.evaluate(home,selector=>{
  const pane=document.querySelector(selector);
  const rect=node=>node?.getBoundingClientRect().toJSON();
  const shown=node=>!!node?.checkVisibility({checkVisibilityCSS:true,checkOpacity:true});
  if(!shown(pane))return {visible:false};
  const bounds=rect(pane),x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
  const screen=document.getElementById('screen');
  const world=pane.querySelector('.workspace-world'),matrix=new DOMMatrixReadOnly(getComputedStyle(world).transform);
  return {visible:true,bounds,content:rect(document.getElementById('view-content')),hit:pane.contains(document.elementFromPoint(x,y)),
   children:world.childElementCount,homeVisible:shown(screen),
   shelf:shown(world.querySelector(':scope > .ws-cast-shelf'))&&!pane.querySelector('.ws-cast-launch,.ws-cast-plane'),
   resident:pane.querySelectorAll(':scope > .workspace-overlay > .iris-chat-layer > .ws-mini > .ws-artist[data-canvas-object="artist"]').length,
   planes:!!pane.querySelector(':scope > .workspace-overlay .ws-nav')&&!pane.querySelector('.ws-projects,.ws-coord,.ws-to-artist'),studio:!!pane.querySelector('.ws-studio'),
   camera:{x:matrix.e,y:matrix.f,scale:matrix.a},focused:document.activeElement===pane};
 },viewport);

 try{
  // AI-CHECK: workspace.entry | ui | high
  await check('workspace.entry',async()=>{
   const sizes=[];
   for(const width of [1180,640]){
    const geometry=await size.set(width);
    await waitView(tab);
    const dock=await wire.evaluate(home,()=>{
     const a=document.getElementById('dock-code'),b=document.getElementById('dock-workspace');
     const home=a.getBoundingClientRect(),workspace=b.getBoundingClientRect(),gap=parseFloat(getComputedStyle(a.parentElement).columnGap);
     const hit=b.contains(document.elementFromPoint(workspace.x+workspace.width/2,workspace.y+workspace.height/2));
     const reader=document.getElementById('conversation').getBoundingClientRect();
     return {hit,adjacent:Math.abs(workspace.left-home.right-gap)<2,icon:!!b.querySelector('svg'),reader:reader.width,
      view:document.body.dataset.view,canvasVisible:document.getElementById('workspace-module-view').checkVisibility()};
    });
    assert(dock.hit&&dock.adjacent&&dock.icon&&dock.view==='home'&&dock.reader>=300&&!dock.canvasVisible,JSON.stringify(dock));
    await click(tab);
    await waitView(viewport);
    const route=await wire.evaluate(home,()=>({
     view:document.body.dataset.view,selected:document.getElementById('dock-workspace').getAttribute('aria-current'),
     label:document.getElementById('route-title').textContent,
    }));
    assert.deepEqual(route,{view:'workspace-module-view',selected:'page',label:'Workspace'});
    await wire.evaluate(home,()=>{
     const changes=window.osCornerChanges=[];
     const corner=document.querySelector('.os-camera');
     const watch=new MutationObserver(()=>{
      const shown=!!corner.querySelector('.paper-quick[data-shown]');
      if(shown||changes.length){
       changes.push({shown,at:performance.now()});
       if(!shown)watch.disconnect();
      }
     });
     watch.observe(corner,{subtree:true,childList:true,attributes:true,attributeFilter:['data-shown']});
    });
    await call({op:'click',selector:'#dock-home',ms:0,frames:false});
    await waitView('body[data-view=home] #os-launcher');
    const deskPose=()=>wire.evaluate(home,()=>{
     const world=document.querySelector('#os-home .os-world');
     const t=new DOMMatrixReadOnly(getComputedStyle(world).transform);
     const corner=document.querySelector('.os-camera');
     return {x:t.e,y:t.f,scale:t.a,buttons:corner.querySelectorAll('button').length,
      visible:!!corner.querySelector('.paper-quick[data-shown]'),left:corner.getBoundingClientRect().left,width:innerWidth,
      changes:window.osCornerChanges,at:performance.now()};
    });
    const start=await deskPose();
    assert.equal(start.buttons,5);assert(start.left>start.width/2&&start.visible,JSON.stringify(start));
    await call({op:'hover',x:72,y:142,ms:1240});
    const hidden=await deskPose();assert.equal(hidden.visible,false,JSON.stringify(hidden));
    const duration=hidden.changes.at(-1)?.at-hidden.changes[0]?.at;
    assert(duration>=960&&duration<1400,JSON.stringify(hidden));
    await call({op:'scroll',x:72,y:142,dy:-130,ms:280});
    const closer=await deskPose();assert(closer.scale>start.scale,JSON.stringify(closer));
    await call({op:'hover',x:start.width-8,y:Math.floor(await wire.evaluate(home,()=>innerHeight))-8,ms:250});
    await click('.os-camera .canvas-fit',300);
    const reset=await deskPose();assert(reset.scale===1&&reset.x===0&&reset.y===0,JSON.stringify(reset));
    sizes.push({geometry,dock,route,start,hidden,closer,reset});
   }
   return {sizes,homeShot:await picture()};
  });
  // AI-CHECK: workspace.avatar | ui | high
  await check('workspace.avatar',async phase=>{
   const viewport=await size.set(1180),samples=[];
   await delay(460);
   for(const right of [true,false]){
    const a=await wire.evaluate(home,right=>{
     const n=document.querySelector('#screen .chat-layer-avatar'),b=n.getBoundingClientRect(),r=document.getElementById('screen').getBoundingClientRect();
     const trace=window.avatarTrace={frames:[],moves:0,styles:0};
     const observer=new MutationObserver(rs=>{trace.styles+=rs.length;});
     observer.observe(n.parentNode,{attributes:true,attributeFilter:['style','data-dragging']});
     const onmove=e=>{trace.moves++;trace.final=[e.screenX,e.clientX];trace.origin??=trace.final};document.addEventListener('pointermove',onmove,true);
     const start=performance.now();
     const sample=t=>{
      if(trace.end||t-start>6000){observer.disconnect();document.removeEventListener('pointermove',onmove,true);return;}
      const p=n.getBoundingClientRect();trace.frames.push([Math.round(t-start),Math.round(p.left)]);
      requestAnimationFrame(sample);
     };requestAnimationFrame(sample);
     return {x:b.x+b.width/2,y:b.y+b.height/2,to:right?r.right-5:r.left+5,top:r.top,height:r.height,width:r.width};
    },right);
    const point=x=>({x:Math.round(x*viewport.zoom),y:Math.round(a.y*viewport.zoom),globalX:Math.round(x*viewport.zoom),globalY:Math.round(a.y*viewport.zoom)});
    home.sendInputEvent({type:'mouseMove',...point(a.x)});await delay(40);
    home.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...point(a.x)});
    for(let i=1;i<=64;i++){home.sendInputEvent({type:'mouseMove',modifiers:['leftButtonDown'],...point(a.x+(a.to-a.x)*i/64)});await delay(12);}
    home.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...point(a.to)});
    await delay(180);
    const data=await wire.evaluate(home,()=>{
     const t=window.avatarTrace;t.end=true;
     const n=document.querySelector('#screen .chat-layer-avatar'),b=n.getBoundingClientRect(),r=document.getElementById('screen').getBoundingClientRect();
     return {...t,left:Math.round(b.left-r.left),right:Math.round(r.right-b.right),hit:n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),expanded:document.body.dataset.chatExpanded};
    });
    const gaps=data.frames.slice(1).map(([t],i)=>t-data.frames[i][0]),moving=data.frames.filter((v,i)=>i&&v[1]!==data.frames[i-1][1]);
    const metrics={frames:gaps.length+1,moving:moving.length,long:gaps.filter(g=>g>50).length,max:Math.max(...gaps),first:moving[0]?.[0],last:moving.at(-1)?.[0]};
    samples.push({a,metrics,data,shot:await picture()});phase({metrics,left:data.left,right:data.right,hit:data.hit});
   }
   assert(samples[0].data.right<=17&&samples[1].data.left<=17,'头像未到达两边');
   for(const {metrics,data} of samples)assert(data.hit&&data.expanded==='false'&&metrics.moving>=12&&data.moves>12,JSON.stringify(metrics));
   // Sample the shared portrait, including the final frame after animation
   // cleanup. A one-frame appearance at the destination is a real reversal.
   await click('#screen .chat-layer-avatar',550);
   await waitView('body[data-chat-expanded=true] #eyra-trigger');
   await wire.evaluate(home,()=>{
    const node=document.querySelector('#screen .chat-layer-avatar .role-ring');
    const frames=window.foldSamples=[],start=performance.now();
    const sample=t=>{
     if(t-start>1700||window.foldSamples!==frames)return;
     const r=node.getBoundingClientRect();
     if(r.width&&node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))frames.push([r.x+r.width/2,r.y+r.height/2]);
     requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
   });
   await click('#eyra-trigger',900);
   await waitView('body[data-chat-expanded=false][data-chat-transition=idle] #screen .chat-layer-avatar');
   const flight=await wire.evaluate(home,()=>{
    const points=window.foldSamples;delete window.foldSamples;
    const [x,y]=points.at(-1)||[];
    const distances=points.map(([a,b])=>Math.hypot(x-a,y-b));
    return {frames:points.length,travel:Math.max(0,...distances),reversal:Math.max(0,...distances.slice(1).map((v,i)=>v-distances[i])),
     endDrift:Math.max(0,...distances.slice(-3)),reduced:document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches};
   });
   assert(flight.frames>=3&&flight.reversal<2&&flight.endDrift<1,JSON.stringify(flight));
   assert(flight.reduced||flight.travel>20,JSON.stringify(flight));
   return {viewport,samples,flight};
  });
  // AI-CHECK: workspace.servers | ui | high
  await check('workspace.servers',async phase=>{
   phase('在隔离资料准备本机样例');
   const {Server}=require('../../核心/OS/Client/Desktop/node_modules/ssh2');
   const {generateKeyPairSync}=require('node:crypto');
   const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
   const token=randomUUID(),seen=new Set(),auth=[],samples=[];
   const server=new Server({hostKeys:[privateKey.export({type:'pkcs1',format:'pem'})]},c=>{
    seen.add(c);c.on('close',()=>seen.delete(c));c.on('error',()=>{});
    c.on('authentication',q=>{
     if(q.method==='password'&&q.username==='tester'&&q.password===token){auth.push(true);q.accept();}else q.reject(['password']);
    });
    c.on('session',accept=>{
     const session=accept();
     session.on('pty',a=>a()).on('window-change',a=>a?.());
     session.on('shell',a=>{const channel=a();channel.on('error',()=>{});channel.write('local-shell-ready\r\n');channel.on('data',d=>channel.write('echo '+d));});
     session.on('exec',(a,b,{command})=>{
      if(command!=='sh -s')return b();
      const channel=a();channel.on('error',()=>{});let bytes=0;
      channel.on('data',d=>bytes+=d.length);
      channel.on('end',()=>{
       samples.push(bytes);channel.write(JSON.stringify({host:'test',os:'Debian',kernel:'Linux',cores:4,cpu:12,load:'0.2',
        mem_total_kb:4194304,mem_avail_kb:3145728,io_read:103,io_write:121,net_rx:256,net_tx:40,uptime_s:3750,
        disks:[{mount:'/',total_kb:12582912,used_kb:4194304}],top:[{pid:9,name:'sample',cpu:1,mem:2}],containers:[{name:'sandbox',status:'Up'}]})+'\n');
       channel.exit(0);channel.end();
      });
     });
    });
   });
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
   const port=server.address().port,invoke=p=>wire.bounded('验收服务器 '+p.action,()=>wire.evaluate(home,async payload=>window.aieyra.serverDesk(payload),p),10000);
   let id;
   try{
    phase('从首页圆形图标打开服务器并检查表单');
    await size.set(1180);await waitView('#launch-servers');const desktop=await picture();
    await click('#launch-servers',410);await waitView('#sv-ask-add');
    const baseline=await invoke({action:'list'});assert(baseline.ok&&baseline.servers.length===0,'需要全新隔离资料');
    await click('#sv-ask-add');await waitView('#sv-save');
    await wire.evaluate(home,values=>{for(const [k,v] of Object.entries(values))document.querySelector('#sv-'+k).value=v;},
     {host:'127.0.0.1',port,user:'tester',name:'测试机',group:'开发',notes:'仅用于隔离验收'});
    const form=await picture();
    await wire.evaluate(home,t=>{document.querySelector('#sv-secret').value=t;},token);
    await click('#sv-save',450);
    const listed=await invoke({action:'list'});assert(listed.ok&&listed.servers.length===1,'服务器没有保存');
    const [row]=listed.servers;id=row.id;
    assert(!JSON.stringify(row).includes(token)&&!row.connected&&auth.length===0);
    await click('#sv-connect',550);await waitView('#sv-accept');assert.equal(auth.length,0);
    phase('检查本机样例的首次确认、终端与重连');
    const verify=await picture();await click('#sv-accept',750);
    await waitView('#sv-d-tiles .sv-tile:first-child');assert.equal(auth.length,1);assert(samples[0]>256);
    const dashboard=await picture();
    await click('#sv-d-actions button[aria-label="终端"]',520);
    await wire.waitFor('终端欢迎和回显',()=>wire.evaluate(home,()=>document.querySelector('#sv-terminal .xterm-rows')?.textContent.includes('local-shell-ready')),4200);
    const terminal=await picture();await click('#sv-t-close');
    await click('#sv-connect');await click('#sv-d-actions button[aria-label="编辑"]');
    await wire.evaluate(home,()=>{document.querySelector('#sv-name').value='本地验收';});
    await click('#sv-save');await click('#sv-connect',740);
    await waitView('#sv-d-tiles .sv-tile:first-child');assert.equal(auth.length,2);
    const check=(await invoke({action:'list'})).servers[0];
    assert(check.connected&&check.name==='本地验收'&&check.fingerprint&&!JSON.stringify(check).includes(token));
    await click('#sv-connect');await click('#sv-server-manage>summary');await click('[aria-label="移除服务器"]');await click('[aria-label="移除服务器"]');
    assert.equal((await invoke({action:'list'})).servers.length,0);id=null;
    await click('#dock-home');
    phase('核对宽窄窗口下图标与侧栏命中');
    const drawer=[];
    await click('#dock-sessions',440);
    for(const width of [1180,640]){
     await size.set(width);
     const geometry=await wire.waitFor('首页工具栏与头像分离，可点击全部四个工具',()=>wire.evaluate(home,()=>{
      if(document.body.classList.contains('workspace-sliding'))return null;
      const rect=selector=>document.querySelector(selector).getBoundingClientRect();
      const tray=rect('#os-launcher'),avatar=rect('#screen .chat-layer-avatar'),side=rect('#home-inbox');
      const controls=[...document.querySelectorAll('#os-launcher button')];
      const clear=tray.right<=innerWidth&&tray.left>=side.right&&(tray.left>=avatar.right||tray.bottom<=avatar.top);
      const time=document.getElementById('os-time'),r=time.getBoundingClientRect();
      const aligned=innerWidth-tray.right<=30&&r.left>=side.right-1&&r.right<=tray.left+1&&time.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      if(!avatar.width||!side.width||!clear||!aligned||controls.length!==4)return null;
      for(const c of controls){
       const r=c.getBoundingClientRect();
       if(!c.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return null;
      }
      return {left:tray.left,bottom:tray.bottom,avatarRight:avatar.right,avatarTop:avatar.top};
     }),3600);
     drawer.push({width,geometry,shot:await picture()});
    }
    await click('#dock-sessions',440);await size.set(1180);
    return {desktop,form,verify,dashboard,terminal,drawer,authenticated:auth.length,samples:samples.length};
   }finally{
    if(id)await invoke({action:'remove',id}).catch(()=>{});
    for(const c of seen)c.end();
    server.close();
   }
  });
  // AI-CHECK: workspace.tasks | ui | high
  await check('workspace.tasks',async phase=>{
   const inspect=()=>wire.evaluate(home,()=>{
    const bar=document.getElementById('os-tasks');
    const items=Array.from(bar.querySelectorAll('#os-launcher button[data-running]'),b=>{
     const r=b.getBoundingClientRect();
     return {id:b.id,active:b.getAttribute('aria-pressed')==='true',hit:b.contains(document.elementFromPoint(r.left+17,r.top+r.height/2))};
    });
    const pane=document.querySelector('#system-windows .os-float[data-active]');
    const surface=pane?.querySelector('.pc-main')||pane,project=pane?.querySelector('.pc-head:not([hidden])')?.getBoundingClientRect();
    return {items,title:pane?.querySelector('.os-caption strong')?.textContent,view:pane?.dataset.window||document.body.dataset.view,hidden:bar.hidden,tabs:!!document.querySelector('.pc-tabs,#matrix-computer-view'),top:bar.getBoundingClientRect().top,bottom:bar.getBoundingClientRect().bottom,
     titlebar:document.getElementById('status-anchor').getBoundingClientRect().bottom,body:surface?.getBoundingClientRect().top,aligned:!project||project.top>=bar.getBoundingClientRect().bottom-1||project.left>=bar.getBoundingClientRect().right};
   });
   phase('桌面固定导航与画布窗口分层');
   const moveHome=async(selector,dx,dy,expectedX=dx,expectedY=dy)=>{
    const read=()=>wire.evaluate(home,s=>{
     const node=document.querySelector(s),r=node.getBoundingClientRect(),tray=document.getElementById('os-launcher');
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),open:node.getAttribute('aria-expanded'),
      tray:getComputedStyle(tray).backgroundColor,box:getComputedStyle(tray).boxShadow,world:!!node.closest('.os-world')};
    },selector);
    const before=await read();
    const send=(type,x=0,y=0)=>home.sendInputEvent({type,x:before.x+x,y:before.y+y,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
    send('mouseMove');send('mouseDown');send('mouseMove',dx,dy);send('mouseUp',dx,dy);
    await delay(315);const after=await read();
    assert(before.world&&before.tray==='rgba(0, 0, 0, 0)'&&before.box==='none'&&after.open===before.open&&Math.abs(after.x-before.x-expectedX)<=2&&Math.abs(after.y-before.y-expectedY)<=2,JSON.stringify({before,after}));
   };
   const homeTransition=await require('./launcher-check.cjs')({home,wire,click,waitView,delay,picture,phase,call});
   const {boundShot}=homeTransition;
   const header='[data-window=environment] .os-caption',emblem=header+'-icon';
   await moveHome(header,27,22);
   await moveHome(emblem,-27,-22);
   assert.equal((await inspect()).view,'environment','移动图标不会触发收起');
   const heightInfo=()=>wire.evaluate(home,()=>{
    const f=document.querySelector('[data-window=environment]');return {h:f.offsetHeight,top:f.offsetTop,view:f.offsetParent.offsetHeight};
   });
   const initialSize=await heightInfo();
   const stretch=initialSize.view-initialSize.h+90;
   await moveHome('[data-window=environment] [data-edge=n]',0,-stretch);
   const taller=await heightInfo();
   assert(taller.h>taller.view+80&&Math.abs(taller.top+taller.h-initialSize.top-initialSize.h)<=1,JSON.stringify({initialSize,taller}));
   await moveHome('[data-window=environment] [data-edge=s]',0,-stretch);
   await call({op:'hover',x:await wire.evaluate(home,()=>innerWidth-7),y:await wire.evaluate(home,()=>innerHeight-7),ms:250});
   await click('.os-camera .canvas-fit',380);
   await click(emblem,380);assert.equal((await inspect()).view,'home');
   const corner=await wire.evaluate(home,()=>({x:innerWidth-7,y:innerHeight-7}));
   await call({op:'hover',...corner,ms:250});
   await click('.os-camera .canvas-fit',320);
   await click('#launch-environment',380);assert.equal((await inspect()).view,'environment');
   const fold=await wire.evaluate(home,()=>{
    const pane=document.querySelector('#system-environment-view .pc-main'),summary=pane.querySelector('.pc-detail summary');
    return {height:pane.clientHeight,content:pane.scrollHeight,below:Math.round(summary.getBoundingClientRect().bottom-pane.getBoundingClientRect().bottom),
     sizes:[...pane.querySelectorAll('.pc-tier,.pc-steps,.pc-project-system>.pc-summary,.pc-head,.pc-stats,.pc-actions,.pc-detail')].map(n=>[n.className,n.offsetHeight])};
   });
   assert(fold.below<=1,'环境页默认尺寸应可直接看到三层状态和操作 '+JSON.stringify(fold));await waitView('.pc-detail summary');
   await click('.pc-detail summary');
   await click('#launch-environment',400);await waitView('#launch-terminal');
   await click('#launch-terminal',400);await waitView('#system-terminal-view .pc-pty-bar');
   await click('#launch-terminal',390);await waitView('#launch-library');
   await click('#launch-library',380);await waitView('#lib-add');await click('#lib-add');
   const field='.lib-form input[name=id]';
   await click(field);await call({op:'type',selector:field,text:'keep-me'});
   const keep=await wire.evaluate(home,sel=>{const input=document.querySelector(sel);input.focus();input.setSelectionRange(1,4);return input.value;},field);
   phase('四个独立程序切换、窄窗命中与草稿');
   const wide=await inspect(),visible=await picture();
   for(const width of [640,1180]){
    await size.set(width);await delay(360);
    const result=await inspect();
    assert(result.title==='工具库'&&!result.hidden&&!result.tabs&&result.items.length===4&&result.items.every(i=>i.hit)&&result.items.filter(i=>i.active).length===1&&result.top>=result.titlebar-1&&result.bottom<=result.body+3&&result.aligned,JSON.stringify(result));
   }
   await click('#launch-environment',400);assert(await wire.evaluate(home,()=>document.querySelector('.pc-detail').open));
   const geometry=()=>wire.evaluate(home,()=>{
    const frame=document.querySelector('.os-float[data-window=environment]'),r=frame.getBoundingClientRect();
    const top=document.querySelector('#os-tasks').getBoundingClientRect().bottom;
    return {windows:document.querySelectorAll('.os-float-layer:not([hidden])').length,x:r.x,y:r.y,w:r.width,h:r.height,top,innerWidth,innerHeight};
   });
   const before=await geometry();
   assert.equal(before.windows,2);
   await click('[data-window=environment] [data-window-action=maximize]',380);
   const max=await geometry();
   assert(max.y>=max.top-1&&max.x+max.w===max.innerWidth&&max.h+max.y===max.innerHeight,JSON.stringify(max));
   phase('最小化期间反向恢复，保留最大化状态和同一个窗口');
   const countWindows=await wire.evaluate(home,async()=>{
    const task=document.querySelector('#launch-environment'),win=document.querySelector('[data-window=environment]');
    task.click();await new Promise(r=>requestAnimationFrame(r));task.click();
    await new Promise(r=>setTimeout(r,300));
    return [task.getAttribute('aria-pressed'),win.dataset.maximized,win.checkVisibility(),win.closest('.os-float-layer').inert,
      document.querySelectorAll('[data-window=environment]').length];
   });
   assert.deepEqual(countWindows,['true','true',true,false,1]);
   await click('#launch-environment',320);
   assert.equal((await inspect()).view,'library');
   await click('#launch-environment',360);
   assert.deepEqual(await geometry(),max);
   phase('最大化标题拖出、Esc 放弃，再拖出并保留自由位置');
   const press=async (abort)=>{
    const at=await wire.evaluate(home,()=>{
     const head=document.querySelector('[data-window=environment] .os-caption'),r=head.getBoundingClientRect();
     return {x:Math.floor(r.left+r.width*.45),y:Math.floor(r.top+r.height/2)};
    });
    const mouse=(type,x=0,y=0)=>home.sendInputEvent({type,x:at.x+x,y:at.y+y,button:'left',clickCount:1,
     modifiers:type==='mouseUp'?[]:['leftButtonDown']});
    mouse('mouseDown');mouse('mouseMove',37,49);
    let moved;
    try{
     // The free caption has a circular inset. Check the actual grip point,
     // independent of subpixel camera translations and the outer rectangle.
     await wire.waitFor('从最大化拖到普通窗口',()=>wire.evaluate(home,()=>{
      const f=document.querySelector('[data-window=environment]');
      return f.dataset.maximized==='false'&&f.hasAttribute('data-moving');
     }),2200);
     await delay(90);
     moved=await geometry();
     const grab=await wire.evaluate(home,()=>{
      const r=document.querySelector('[data-window=environment] .os-caption').getBoundingClientRect();
      return {y:r.y+r.height/2,top:r.top,bottom:r.bottom};
     });
     assert(Math.abs(moved.w-before.w)<.02&&Math.abs(grab.y-at.y-49)<=2,JSON.stringify({before,max,at,moved,grab}));
     if(abort){home.sendInputEvent({type:'keyDown',keyCode:'Escape'});home.sendInputEvent({type:'keyUp',keyCode:'Escape'});await delay(70);}
    }finally{mouse('mouseUp',37,49);}
    await delay(96);return {at,moved,after:await geometry()};
   };
   const cancelled=await press(true);
   assert.deepEqual(cancelled.after,max);
   const free=await press(false);
   assert.deepEqual(free.after,free.moved);
   assert(Math.abs((free.at.x+37-free.after.x)/free.after.w-.45)<.005);
   const windowShot=await picture();
   await click('[data-window=environment] [data-window-action=maximize]',380);
   assert.deepEqual(await geometry(),max);
   await click('[data-window=environment] [data-window-action=maximize]',380);
   assert.deepEqual(await geometry(),free.after);
   await click('[data-window=environment] [data-window-action=minimize]',380);
   assert.equal((await inspect()).view,'library');
   await click('#launch-environment',390);await click('#launch-library',380);
   const edit=await wire.evaluate(home,sel=>{const f=document.querySelector(sel);return [f.value,document.activeElement===f,f.selectionStart,f.selectionEnd];},field);
   assert.deepEqual(edit,[keep,true,1,4]);
   await click('#close-library');await waitView('.task-confirm[open]');
   const confirmation=await picture();await click('.task-confirm button:first-child');
   assert.equal((await inspect()).view,'library');
   assert.deepEqual(await wire.evaluate(home,sel=>{const f=document.querySelector(sel);return [f.value,document.activeElement===f,f.selectionStart,f.selectionEnd];},field),edit);
   await click('#close-library');await click('.task-confirm button:last-child',440);
   const after=await inspect();assert.equal(after.view,'environment');assert.equal(after.items.length,3);
   const dock=await picture();
   phase('分别关闭程序，固定入口全部保留');
   for(const key of ['terminal','servers','environment']){
    await wire.waitFor('固定入口保持可点击',()=>wire.evaluate(home,key=>{
     const b=document.getElementById('launch-'+key),r=b?.getBoundingClientRect();
     return !!r?.width&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&
       !b.getAnimations().some(a=>a.playState==='running');
    },key),2200);
    // Closing the foreground app may have already restored this task.
    // Pressing an active switch would minimize it and hide its close key.
    const selected=await wire.evaluate(home,key=>document.getElementById('launch-'+key).getAttribute('aria-pressed')==='true',key);
    if(!selected)await click('#launch-'+key,340);
    await wire.waitFor('当前任务的关闭按钮可命中',()=>wire.evaluate(home,key=>{
     const b=document.getElementById('close-'+key),r=b?.getBoundingClientRect();
     return b?.closest('.os-float')?.hasAttribute('data-active')&&r.width>0&&
      getComputedStyle(b).opacity==='1'&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },key),2200);
    if(key==='terminal'){
     const tabClose=await wire.evaluate(home,()=>!!document.querySelector('#system-terminal-view .pc-tab-close:not([hidden])'));
     if(tabClose){
      await click('#system-terminal-view .pc-tab-close',360);
      await wire.waitFor('停止当前终端标签',()=>wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.running==='false'),5000);
     }
    }
    await click('#close-'+key,430);
    const remaining=await inspect();
    assert(!remaining.items.some(item=>item.id==='launch-'+key),'关闭后仍在任务栏 '+key);
   }
   const end=await inspect();assert(!end.hidden&&end.items.length===0&&end.view==='home');
   assert.equal(await wire.evaluate(home,()=>document.querySelectorAll('#os-launcher button').length),4);
   return {wide,visible,confirmation,dock,edit,end,max,free,cancelled,countWindows,windowShot,boundShot,homeTransition,initialSize,taller};
  });
  // AI-CHECK: workspace.computer | ui | high
  await check('workspace.computer',async phase=>{
   const environment=require('./environment.cjs');
   phase('两种宽度下的环境状态和离线包完整性');
   const result=[];
   for(const width of [640,1180]){
    await size.set(width);await waitView('#launch-environment');
    await click('#launch-environment',360);
    await wire.waitFor('两份离线包 SHA-256 校验',()=>wire.evaluate(home,()=>document.querySelector('#system-environment-view [data-checked]')?.textContent),7000);
    const status=await wire.evaluate(home,()=>{
     const page=document.querySelector('#system-environment-view .pc-main');
     return {project:document.querySelector('#pc-environment-project')?.value,overflow:page.scrollWidth-page.clientWidth,
      verified:page.querySelector('[data-checked]')?.textContent,
      ready:page.innerText.includes('原生 Windows')&&page.innerText.includes('Debian 13')&&page.innerText.includes('本机 Docker')&&!!page.querySelector('[data-checked=true]')};
    });
    assert(status.ready&&status.overflow<=1&&status.project,JSON.stringify(status));
    const shot=await picture(),facts=await environment.facts({home,click,picture});
    result.push({width,status,shot,facts});
    await click('#dock-home');
   }
   await click('#launch-terminal',400);
   await waitView('.pc-terminal .xterm-screen');
   await wire.waitFor('打开终端即自动启动并显示 PowerShell 提示符',()=>wire.evaluate(home,()=>document.querySelector('.pc-terminal .xterm-rows')?.textContent.includes('PS')),9000);
   await wire.evaluate(home,()=>{window.ptyView=document.querySelector('.pc-terminal .xterm-screen');});
   await click('#launch-environment',380);await click('#launch-terminal',380);
   assert(await wire.evaluate(home,()=>window.ptyView===document.querySelector('.pc-terminal .xterm-screen')));
   await wire.evaluate(home,()=>localStorage.setItem('os.terminal.confirm','1'));
   await click('#close-terminal');await waitView('.task-confirm[open]');await click('.task-confirm button:first-child');
   await wire.evaluate(home,()=>localStorage.removeItem('os.terminal.confirm'));
   const shellId=()=>wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.sessionId||'');
   const runningID=await shellId();
   assert(runningID,'终端应能读到当前会话');
   phase('右键只提供当前活动进程的显式结束入口，关闭按钮默认保留');
   const actions=await wire.evaluate(home,()=>{
    document.querySelector('[data-window=terminal] .os-caption').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:340,clientY:180}));
    const el=document.querySelector('.os-window-menu:popover-open');
    const result=[...el.querySelectorAll('button')].map(n=>n.textContent);
    el.hidePopover();return result;
   });
   assert.deepEqual(actions,['最小化','关闭窗口','结束进程并关闭']);
   await click('[data-window=terminal] [data-window-action=close]',500);
   assert(await wire.evaluate(home,()=>!document.querySelector('.task-confirm[open]')&&!!document.querySelector('#launch-terminal[data-busy]')&&document.getElementById('system-terminal-view').hidden));
   await click('#launch-terminal',410);
   await waitView('.pc-terminal .xterm-screen');
   await wire.waitFor('保留进程后恢复同一个活动终端',async()=>await shellId()===runningID&&await wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.running==='true'&&document.querySelector('.pc-terminal .xterm-rows')?.textContent.includes('PS')),7000);
   await click('.pc-terminal',230);
   await home.insertText("Write-Output ('MATRIX-'+(7*6));exit 7");
   await call({op:'key',key:'Enter',ms:350});
   const receipt=await wire.waitFor('中文路径终端回读输出与退出码',()=>wire.evaluate(home,()=>{
    const view=document.querySelector('.pc-terminal .xterm-rows')?.textContent||'',code=document.getElementById('system-terminal-view')?.dataset.exitCode;
    return view.includes('MATRIX-42')&&code==='7'&&{code:'退出码 7',output:true};
   }),9000);
   const terminal=await picture();await click('#dock-home');await click('#launch-terminal',440);
   await wire.waitFor('重新打开终端，读取同一份日志',()=>wire.evaluate(home,()=>document.querySelector('.pc-terminal .xterm-rows')?.textContent.includes('MATRIX-42')),5000);
   phase('后台终端自行退出，回读最后输出前工作灯应自行熄灭');
   await click('#pc-new-tab',320);
   const second=await wire.waitFor('新的隔离 Windows 会话',async()=>{
    const id=await shellId();
    return id&&id!==runningID&&await wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.running==='true'&&
     document.querySelector('.pc-terminal .xterm-rows')?.textContent.includes('PS'))&&id;
   },9200);
   await click('.pc-terminal',150);
   await home.insertText("1..8 | ForEach-Object { Start-Sleep -Milliseconds 550; Write-Output ('FOCUS-'+(31+$_)) }; exit 9");
   await call({op:'key',key:'Enter',ms:155});
   await click('[data-window=terminal] [data-window-action=close]',370);
   const busy=()=>wire.evaluate(home,()=>!!document.querySelector('#launch-terminal[data-busy]'));
   assert(await busy());
   const elapsed=performance.now();
   await wire.waitFor('任务栏按后台进程实况清除运行标记',async()=>!await busy(),7500);
   const settle=Math.round(performance.now()-elapsed);
   assert(await wire.evaluate(home,()=>document.getElementById('system-terminal-view').hidden&&!document.querySelector('.task-confirm[open]')));
   await click('#launch-terminal',390);
   const log=await wire.waitFor('原 PTY 追回后台所有输出和真实退出码',()=>wire.evaluate(home,()=>{
    const text=document.querySelector('.pc-terminal .xterm-rows')?.textContent||'';
    const code=document.getElementById('system-terminal-view')?.dataset.exitCode;
    const lines=(text.match(/FOCUS-3[2-9]/g)||[]);
    return lines.length>=8&&code==='9'&&{lines,code:'退出码 9'};
   }),8600);
   assert.deepEqual(log.lines,Array.from({length:8},(_,i)=>'FOCUS-'+(32+i)));
   assert.equal(await shellId(),second);
   const hiddenReceipt=await picture();
   phase('同一项目直接进终端，再次打开无重复进程');
   const direct=await environment.direct({home,click,call,shellId,second,picture});
   const debian=process.env.AIEYRA_AIDEBUG_PC_LIVE==='debian'?
    await environment.debian({home,click,call,config,core,picture,phase}):undefined;
   await click('#dock-home');
   return {result,receipt,terminal,actions,direct,debian,keptProcess:true,background:{settle,log,hiddenReceipt}};
  });
  // AI-CHECK: workspace.library | ui | high
  await check('workspace.library',async phase=>{
   const envLive=process.env.AIEYRA_AIDEBUG_PC_LIVE==='1',shots=[];
   await click('#launch-library',360);await waitView('#lib-add');
   const switcher='[data-capability="read_file"]';
   await wire.waitFor('工具库读到真实目录',()=>wire.evaluate(home,sel=>!!document.querySelector(sel),switcher),6000);
   await wire.evaluate(home,sel=>document.querySelector(sel).scrollIntoView({block:'center',behavior:'instant'}),switcher);
   await waitView(switcher+'[data-enabled=true]');
   assert(await wire.evaluate(home,()=>!document.querySelector('#pc-library-project')&&!document.querySelector('#system-library-view [role=switch]')),'工具库应为全局观察视图，不显示项目切换与用户开关');
   await click(switcher+' summary');
   await waitView(switcher+' details[open]');
   assert.equal(await wire.evaluate(home,()=>document.querySelectorAll('[data-capability="read_file"] .lib-steps li').length),6);
   const directory=await require('./tool-directory.cjs').verify({home,config,core,click,call,picture,rpc:contactCall(core),phase});
   shots.push(await picture());
   const hasTool=await wire.evaluate(home,()=>!!document.querySelector('[data-tool="outline@1.0.0"]'));
   if(hasTool)await click('[data-tool="outline@1.0.0"]');
   if(!hasTool){
    await click('#lib-example');await click('#lib-save',420);
   }
   await waitView('#lib-verify');
   const candidate=await wire.evaluate(home,()=>({
    version:document.querySelector('.lib-row')?.dataset.tool,
    source:document.querySelector('.lib-item pre')?.textContent,
    enabled:!!document.querySelector('#lib-activate'),
   }));
   assert.equal(candidate.version,'outline@1.0.0');
   assert.equal(candidate.source,'LC_ALL=C sort -u');
   assert.equal(candidate.enabled,false);
   for(const width of [640,1180]){
    await size.set(width);
    const overflow=await wire.evaluate(home,()=>{const el=document.querySelector('.lib-item');return el.scrollWidth-el.clientWidth;});
    assert(overflow<2);shots.push(await picture());
   }
   if(envLive){
    const project=await wire.evaluate(home,()=>document.getElementById('pc-library-project')?.value||'默认项目');
    const local=async()=>(await core('workspace.computer',{action:'list',project})).computer;
    const baseline=await local(),owner=baseline.Projects[project].Owner;
    assert(!baseline.Images.local&&baseline.Projects[project].Backend==='local','实测应从独立空白镜像库开始');
    try{
     await click('#lib-verify',300);
     await wire.waitFor('隔离样例实际验证',()=>wire.evaluate(home,()=>!!document.getElementById('lib-activate')),45000);
     await click('#lib-activate',350);await click('#lib-trial',440);
     await wire.waitFor('从标准输出核对排序结果',()=>wire.evaluate(home,()=>document.querySelector('.lib-test pre')?.textContent==='Apple\nPear'),30000);
     shots.push(await picture());
     await click('#lib-run',340);
     await wire.waitFor('已保存执行结果',()=>wire.evaluate(home,()=>document.querySelector('.pc-window:not([hidden]) .pc-frame')?.dataset.busy==='false'),30000);
     const failure=await wire.evaluate(home,()=>document.querySelector('#system-library-view .pc-message')?.textContent);
     assert(!failure,'运行并保存失败 '+failure);
     await click('#lib-records',320);
     await waitView('.lib-history[data-action=run] button');
     const recent=await wire.evaluate(home,()=>Array.from(document.querySelectorAll('.lib-history'),n=>n.dataset.action));
     assert.deepEqual(recent.slice(0,4),['run','trial','activate','verify']);
     await click('.lib-history[data-action=run] button');
     await wire.waitFor('直接读取最新一次成果',()=>wire.evaluate(home,()=>document.querySelector('.lib-history pre')?.textContent==='Apple\nPear'),6000);
     shots.push(await picture());
     const ledger=async()=> (await core('workspace.computer',{action:'ledger',project})).value;
     const saved=await ledger(),first=saved.Rows[0];
     assert.equal(first.Action,'run');assert.equal(first.Actor,'用户');
     assert.match(first.ID,/^[0-9a-f]{24}$/);assert.match(first.Manifest,/^[0-9a-f]{64}$/);
     assert.match(first.Instance,/^[0-9a-f]{64}$/);
     assert.equal(first.Backend,'local');assert.equal(first.Active,'1.0.0');
     // Rotate an actual result out of the recent list through the isolated
     // user's normal permission writes. No further tool executions are needed.
     const started=Date.now();
     const updates=61-saved.Total;
     assert(updates>0&&updates<=60);
     for(let i=0;i<updates;i++){
      const response=await core('workspace.computer',{action:'activate',project,tool:first.Tool,version:first.Version,roles:i%2?[]:['Vera'],grant_revision:first.Revision+i});
      assert(response.ok,response.error);
     }
     const elapsed=Date.now()-started;
     await click('#lib-records',270);
     await wire.waitFor('固定页长和最新位置',()=>wire.evaluate(home,()=>document.querySelectorAll('.lib-history').length===20&&document.querySelector('.lib-history')?.dataset.position==='61'),5000);
     await wire.evaluate(home,()=>document.getElementById('lib-older').scrollIntoView({block:'center',behavior:'instant'}));
     await click('#lib-older');
     await wire.waitFor('继续读取前一页',()=>wire.evaluate(home,()=>document.querySelector('.lib-history')?.dataset.position==='41'),5000);
     await click('#lib-search');
     await call({op:'type',selector:'#lib-search',text:first.ID});
     await click('.lib-query button');
     await wire.waitFor('按编号找回已归档的成果',()=>wire.evaluate(home,()=>document.querySelectorAll('.lib-history').length===1&&!!document.querySelector('.lib-history[data-action=run]')),5000);
     await click('.lib-trace summary');
     await click('.lib-history[data-action=run] button');
     await wire.waitFor('归档的原始输出可核验',()=>wire.evaluate(home,()=>document.querySelector('.lib-history pre')?.textContent==='Apple\nPear'),5000);
     const snapshot=await wire.evaluate(home,()=>document.querySelector('.lib-trace dl')?.textContent);
     assert(snapshot.includes(first.Instance)&&snapshot.includes(first.Manifest)&&snapshot.includes('仅本人'));
     for(const width of [640,1180]){
      await size.set(width);
      const overflow=await wire.evaluate(home,()=>{const el=document.querySelector('.lib-item');return el.scrollWidth-el.clientWidth;});
      assert(overflow<2);shots.push(await picture());
     }
     candidate.ledger={total:(await ledger()).Total,updates,elapsed,oldPosition:first.Position,matched:true};
     await click('#launch-environment',410);
     assert((await local()).Images.local,'工具验证后有当前资料自己导入的镜像');
     await wire.waitFor('切回环境可见工具库导入的镜像',()=>wire.evaluate(home,()=>!!document.getElementById('pc-purge')),6000);
     await click('.pc-detail summary');
     await wire.evaluate(home,()=>document.getElementById('pc-repair').scrollIntoView({block:'center',behavior:'instant'}));
     const originalImage=(await local()).Images.local;
     await click('#pc-repair',360);
     await wire.waitFor('完整的离线镜像不会重复导入',()=>wire.evaluate(home,()=>document.querySelector('#system-environment-view .pc-message[data-tone="success"]')?.textContent.includes('无需重复导入')),20000);
     assert.equal((await local()).Images.local,originalImage);
     candidate.repairReused=true;
     await click('.pc-detail summary');
     await wire.evaluate(home,()=>document.getElementById('pc-purge').scrollIntoView({block:'center',behavior:'instant'}));
     shots.push(await picture());
     await click('#pc-purge');await click('.pc-confirm [type=submit]',950);
     await wire.waitFor('移除本次临时镜像',()=>wire.evaluate(home,()=>!document.getElementById('pc-purge')&&!!document.getElementById('pc-prepare')),20000);
     assert(!(await local()).Images.local,'界面的回收须实际完成');
     candidate.reclaimed=true;
    }finally{
     // Keep the UI purge assertion. On failure, only clean this isolated profile's import.
     const state=await local(),image=state.Images.local;
     if(image&&state.Projects[project]?.Owner===owner){
      const result=await core('workspace.computer',{action:'purge',project,backend:'local',confirm:image});
      assert(result.ok&&!result.computer.Images.local,'本轮隔离镜像未能回收');
     }
    }
   }
   await click('#dock-home');return {candidate,envLive,shots,directory};
  });
  // AI-CHECK: workspace.preview | function | high
  await check('workspace.preview',async()=>{
   const pc=await core('workspace.computer',{action:'list'});
   const project=Object.keys(pc.computer.Projects)[0];
   const folder=(await core('workspace.computer',{action:'folder',project,target:'output'})).value;
   const path=require('node:path'),fs=require('node:fs'),marker='Matrix-'+randomUUID().slice(0,9);
   assert.match(folder,/aieyra-foreground-/i);
   const html='<!doctype html><meta charset="utf-8"><title>'+marker+'</title><style>body{display:grid;place-content:center;height:85vh;background:#162034;color:#c8d9fa;font:600 36px system-ui}</style><main>'+marker+'</main>';
   fs.writeFileSync(path.join(folder,'index.html'),html,{flag:'wx'});
   const openOps=async()=>{
    if(!await wire.evaluate(home,()=>!!document.querySelector('#system-environment-view .pc-detail')?.open)){
     await click('#system-environment-view .pc-detail summary',220);
    }
   };
   await click('#launch-environment',350);await openOps();await waitView('#pc-publish');
   await click('#pc-publish');await click('.pc-confirm [type=submit]',550);
   const target=await wire.waitFor('共享页面由浏览器实际加载',()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getTitle()===marker),12500);
   const address=target.getURL(),viewed=await wire.evaluate(target,()=>document.querySelector('main')?.textContent);
   assert.equal(viewed,marker);
   const shared=(await core('workspace.computer',{action:'list',project})).preview;
   assert.equal(shared.url,address);assert.equal(shared.sha256,require('node:crypto').createHash('sha256').update(html).digest('hex'));
   const previewOf=async name=>(await core('workspace.computer',{action:'list',project:name})).preview;
   const shot=await picture(),other='验收-'+randomUUID().slice(0,8);
   const more=await core('workspace.computer',{action:'new',project:other});
   assert(more.ok);
   const back=async()=>{
    await click('#dock-home');await click('#launch-environment',350);
    await waitView('#pc-unpublish');
   };
   const selectProject=async name=>{
    await openOps();
    const index=await wire.evaluate(home,name=>Array.from(document.getElementById('pc-environment-project').options).findIndex(o=>o.value===name),name);
    assert(index>=0,'未在菜单中找到项目');
    await click('#pc-environment-project + .glass-select',300);
    await click('.glass-select-list.shown [role=option][data-index="'+index+'"]',360);
    await wire.waitFor('等待目标项目界面完成',()=>wire.evaluate(home,name=>
     document.getElementById('pc-environment-project')?.value===name&&
     document.querySelector('.pc-window:not([hidden]) .pc-frame')?.dataset.busy!=='true'&&!!document.querySelector('.pc-summary'),name),8000);
    return wire.evaluate(home,()=>({
     publish:!!document.getElementById('pc-publish'),end:!!document.getElementById('pc-unpublish')
    }));
   };
   const expiry=()=>wire.evaluate(home,()=>document.querySelector('.pc-share-time')?.dateTime||null);
   await back();
   assert.equal(await expiry(),shared.expires);
   const sharedShot=await picture();
   const unshared=await selectProject(other);
   assert.equal(await expiry(),null);
   assert(!(await previewOf(other)));
   const otherShot=await picture();
   assert.deepEqual(unshared,{publish:true,end:false},'新项目未共享，不能沿用原项目的预览入口');
   const second=(await core('workspace.computer',{action:'folder',project:other,target:'output'})).value;
   assert.match(second,/aieyra-foreground-/i);assert.notEqual(second,folder);
   const next=marker+'-B',htmlB=html.replaceAll(marker,next);
   fs.writeFileSync(path.join(second,'index.html'),htmlB,{flag:'wx'});
   await openOps();await click('#pc-publish');await click('.pc-confirm [type=submit]',550);
   const otherTab=await wire.waitFor('核对第二个项目的浏览器内容',()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getTitle()===next),12500);
   assert.equal(await wire.evaluate(otherTab,()=>document.querySelector('main')?.textContent),next);
   const sharedB=await previewOf(other);
   assert.equal(sharedB.url,otherTab.getURL());assert.notEqual(sharedB.url,address);
   assert.equal(sharedB.sha256,require('node:crypto').createHash('sha256').update(htmlB).digest('hex'));
   await back();
   assert.equal(await expiry(),sharedB.expires);
   assert.deepEqual(await selectProject(project),{publish:false,end:true});
   assert.equal(await expiry(),shared.expires);
   const prior=new Set(webContents.getAllWebContents().map(w=>w.id));
   await click('#pc-view-preview',420);
   const reopened=await wire.waitFor('切回首个项目打开原预览',()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&!prior.has(w.id)&&w.getTitle()===marker),10000);
   assert.equal(reopened.getURL(),address);
   assert.equal(await wire.evaluate(reopened,()=>document.querySelector('main')?.textContent),marker);
   await back();
   await click('#pc-unpublish',350);await openOps();await waitView('#pc-publish');
   assert(!(await previewOf(project)));
   assert.equal((await previewOf(other)).url,sharedB.url);
   assert.deepEqual(await selectProject(other),{publish:false,end:true});
   assert.equal(await expiry(),sharedB.expires);
   await click('#pc-unpublish',350);await openOps();await waitView('#pc-publish');
   assert(!(await previewOf(other)));
   const selectIn=async(page,name)=>{
    if(page==='terminal'){
     await click('#pc-more',280);
     await waitView('#pc-terminal-project + .glass-select');
    }
    const sel='#pc-'+page+'-project';
    const index=await wire.waitFor('重新读取同一项目清单',()=>wire.evaluate(home,([sel,name])=>{
     const i=Array.from(document.querySelector(sel).options).findIndex(o=>o.value===name);return i<0?false:{i};
    },[sel,name]),4500);
    await click(sel+' + .glass-select',310);
    await click('.glass-select-list.shown [role=option][data-index="'+index.i+'"]',410);
    await wire.waitFor('确认独立窗口项目归属',()=>wire.evaluate(home,([page,sel,name])=>{
     const frame=document.querySelector('.pc-window:not([hidden]) .pc-frame');
     if(frame?.dataset.busy==='true')return false;
     return page==='terminal'?document.getElementById('system-terminal-view')?.dataset.project===name:document.querySelector(sel)?.value===name;
    },[page,sel,name]),5000);
   };
   await click('#launch-terminal',400);
   assert.equal(await wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.project),project);
   await click('#pc-more',300);
   const history='#system-terminal-view select[aria-label="终端历史"]';
   await waitView(history+' + .glass-select');
   const initial=await wire.evaluate(home,sel=>{
    const el=document.querySelector(sel),opts=Array.from(el.options);
    const idx=opts.findIndex(n=>n.text.includes('退出码 7'));
    return {count:opts.length,id:el.value,latest:opts[0]?.value,targetIdx:idx>=0?idx:opts.length-1,targetId:opts[idx>=0?idx:opts.length-1]?.value};
   },history);
   assert(initial.count>=3&&initial.id===initial.latest&&initial.id!==initial.targetId);
   await click(history+' + .glass-select',300);
   await click('.glass-select-list.shown [role=option][data-index="'+initial.targetIdx+'"]',360);
   const returned=()=>wire.evaluate(home,id=>{
    const rows=document.querySelector('.pc-terminal .xterm-rows')?.textContent;
    const root=document.getElementById('system-terminal-view');
    return root?.dataset.sessionId===id&&root?.dataset.exitCode==='7'&&
     rows?.includes('MATRIX-42')&&!rows.includes('FOCUS-39');
   },initial.targetId);
   await wire.waitFor('选中本项目最早一段已结束的日志',returned,5500);
   await selectIn('terminal',other);
   await waitView('.pc-empty');
   assert.equal(await wire.evaluate(home,()=>!!document.querySelector('.pc-terminal')),false);
   await click('#launch-library',410);await waitView('#lib-records');
   assert(await wire.evaluate(home,()=>!document.querySelector('#pc-library-project')),'工具库不应挂载项目选择器');
   await click('#lib-records');
   await wire.waitFor('工具库运行记录视图正常渲染',()=>wire.evaluate(home,()=>!!document.querySelector('.lib-ledger')),5000);
   await click('#launch-environment',410);
   await selectProject(project);
   await click('#launch-terminal',410);await selectIn('terminal',project);
   await wire.waitFor('回到原项目时保留用户选中的会话编号、日志和退出码',returned,6000);
   await click('#dock-home');return {shot,sharedShot,otherShot,expiryScoped:true,content:true,closed:true,projects:2,reopened:true,independent:true,historyIsolated:true,terminalRestored:true,historyRows:initial.count,selectedExit:7};
  });
  // AI-CHECK: workspace.canvas | ui | high
  await check('workspace.canvas',async()=>{
   const results=[];
   for(const width of [1180,640]){
    const geometry=await size.set(width);
    await click(tab);
    await waitView(viewport);
    await waitView('.ws-artist');
    await waitView('.workspace-world>.ws-cast-shelf:not([hidden])');
    if(fault==='hidden-workspace')await wire.evaluate(home,s=>{document.querySelector(s).style.visibility='hidden';},viewport);
    const first=await state();
    assert(first.visible&&first.hit,faults.workspace['hidden-workspace'].detail+' '+JSON.stringify(first));
    assert(first.children===1&&first.shelf&&first.resident===1&&first.planes&&!first.studio&&!first.homeVisible&&
     ['x','y','width','height'].every(key=>Math.abs(first.bounds[key]-first.content[key])<1),JSON.stringify(first));
    const shot=await picture(),x=Math.round(first.bounds.x+first.bounds.width/2),y=Math.round(first.bounds.y+first.bounds.height/2);
    await call({op:'drag',selector:viewport,x,y,to:{x:x+54,y:y+40},ms:200});
    const drag=await state();
    assert(Math.abs(drag.camera.x-54)<3&&Math.abs(drag.camera.y-40)<3,JSON.stringify(drag.camera));
    await call({op:'scroll',selector:viewport,x,y,dy:-120,ms:260});
    const zoomed=(await state()).camera;
    const anchor=(camera,axis,point,start)=>(point-start-camera[axis])/camera.scale;
    assert(zoomed.scale>drag.camera.scale&&Math.abs(anchor(zoomed,'x',x,first.bounds.x)-anchor(drag.camera,'x',x,first.bounds.x))<2&&
     Math.abs(anchor(zoomed,'y',y,first.bounds.y)-anchor(drag.camera,'y',y,first.bounds.y))<2,JSON.stringify(zoomed));
    await click(viewport);
    await call({op:'key',selector:viewport,key:'ArrowLeft',ms:180});
    const keyboard=await state();
    assert(keyboard.focused&&Math.abs(keyboard.camera.x-zoomed.x-48)<1,JSON.stringify(keyboard));
    results.push({geometry,first,drag:drag.camera,zoom:zoomed,keyboard:keyboard.camera,shot});
    await click('#dock-home');
    await waitView('body[data-view=home] #os-launcher');
    assert.equal((await state()).visible,false);
    await click(tab);
    await waitView(viewport);
    assert.deepEqual((await state()).camera,keyboard.camera);
    assert(await wire.evaluate(home,()=>{
     const nav=document.querySelector('.ws-nav.canvas-toolbar'),n=nav.getBoundingClientRect();
     const pane=document.querySelector('.workspace-viewport'),r=pane.getBoundingClientRect();
     return n.top>innerHeight/2&&Math.abs(n.right-r.right)<=20&&getComputedStyle(pane).backgroundImage==='none'&&
       !nav.classList.contains('ws-glass')&&!!nav.querySelector('.canvas-fit')&&!document.querySelector('[data-workspace-zoom]');
    }));
    await click(viewport);await call({op:'key',selector:viewport,key:'=',ms:240});
    assert((await state()).camera.scale>keyboard.camera.scale);
    await call({op:'key',selector:viewport,key:'-',ms:240});
    assert(Math.abs((await state()).camera.scale-keyboard.camera.scale)<.001);
    const searchState=()=>wire.evaluate(home,()=>{
     const field=document.querySelector('.ws-goto');
     return {retired:!document.querySelector('.ws-grid,.ws-ruler'),open:!field.hidden,
      focus:document.activeElement===field,canvas:document.activeElement===document.querySelector('.workspace-viewport')};
    });
    assert((await searchState()).retired&&!(await searchState()).open);
    for(let step=0;step<2;step++)await call({op:'scroll',selector:viewport,x,y,dy:270,ms:350});
    assert((await state()).camera.scale<.6);
    assert((await searchState()).retired);
    const corner=()=>call({op:'hover',x:Math.floor(first.bounds.right)-8,y:Math.floor(first.bounds.bottom)-8,ms:230});
    await corner();await click('.ws-nav .ws-find');
    const opened=await searchState();assert(opened.open&&opened.focus&&opened.retired,JSON.stringify(opened));
    results.at(-1).numberSearch=await picture();
    await call({op:'key',key:'Escape',ms:200});
    const closed=await searchState();assert(!closed.open&&closed.canvas&&closed.retired,JSON.stringify(closed));
    results.at(-1).hidden=await picture();
    await corner();
    await click(reset);
    assert.deepEqual((await state()).camera,{x:0,y:0,scale:1});
    await click('#dock-home');
   }
   return {windows:results};
  });
  // AI-CHECK: workspace.guard | function | high
  await check('workspace.guard',async phase=>{
   const tab='#dock-code',viewport='#code-module-view .code-viewport';
   const rpc=contactCall(core),model='workspace-wire',inputText='Code 项目会话回放',reply='Mira已收到工作区消息。',requests=[];
   const contact=(await rpc({action:'contacts'})).find(row=>row.program==='workspace');
   assert.equal(contact?.name,'Mira');
   const waitGuard=expanded=>{
    // A visible WebContents can still be retiring. Require the same native
    // surface and hit rectangle on consecutive polls before issuing input.
    let previous='',stable=0;
    return wire.waitFor('Mira '+(expanded?'展开':'收起'),async()=>{
    const rows=await call({op:'surfaces'});
    const overlay=rows.find(row=>row.page==='folded-overlay'&&row.visible&&row.opacity>0);
    if(!overlay){stable=0;return null;}
    const ready=await wire.evaluate(webContents.fromId(overlay.id),expected=>{
     const d=document.body.dataset;
     const trigger=document.querySelector(expected?'.chat-layer-fold':'.chat-layer-avatar');
     // "presented" starts the native fade-in. It is possible to have a
     // 159px button inside a fully transparent window at this point.
     if(d.programPage!=='workspace'||d.programExpanded!==String(expected)||d.chatTransition!=='idle'||
        d.portalPresented!=='true'||d.frameReady!=='true'||!trigger?.checkVisibility({opacityProperty:true,visibilityProperty:true})||
        Number(getComputedStyle(document.body).opacity)<.99||getComputedStyle(trigger).pointerEvents==='none')return false;
     if(trigger.matches(':disabled')||trigger.closest('[inert],[aria-disabled="true"]'))return false;
     const r=trigger.getBoundingClientRect();
     if(!trigger.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return false;
     return [r.x,r.y,r.width,r.height].map(Math.round);
    },expanded);
    if(!ready){stable=0;return null;}
    const signature=JSON.stringify([overlay.id,overlay.bounds,ready]);
    stable=previous===signature?stable+1:1;previous=signature;
    return stable>=3&&overlay;
   },8000).catch(async e=>{
    const surfaces=await call({op:'surfaces'}),overlay=surfaces.find(r=>r.page==='folded-overlay'&&r.visible);
    const actual=overlay&&await wire.evaluate(webContents.fromId(overlay.id),()=>({...document.body.dataset}));
    throw Error(e.message+JSON.stringify({actual,visible:surfaces.filter(r=>r.visible).map(r=>r.page)}));
   });
   };
   const response=({messages,tools})=>{
    if(messages.some(item=>item.role==='user'&&JSON.stringify(item.content).includes(inputText)))requests.push({tools:tools?.length||0});
    return {id:'workspace-guard-reply',model,choices:[{index:0,message:{role:'assistant',content:reply},finish_reason:'stop'}],
     usage:{prompt_tokens:31,completion_tokens:9,total_tokens:40}};
   };
   const exercise=async port=>{
    await waitView('body[data-view=home] #os-launcher');
    wire.configureModel(config,port,{models:[model]});
    await size.set(1180);
    await waitView(tab);
    await click(tab);
    await waitView(viewport);
    const canvasBefore=await wire.evaluate(home,()=>{const r=document.querySelector('.code-viewport').getBoundingClientRect();return [r.left,r.width];});
    phase('左下光圈');
    let overlay=await waitGuard(false);
    const main=await call({op:'wait-surface',surface:'home'});
    assert(Math.abs(overlay.bounds.x-main.bounds.x)<=3&&
     Math.abs(overlay.bounds.y+overlay.bounds.height-main.bounds.y-main.bounds.height)<=3,JSON.stringify(overlay.bounds));
    const halo=await wire.evaluate(webContents.fromId(overlay.id),async()=>{
     const ring=document.querySelector('.chat-layer-avatar .role-ring');
     const reduced=document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
     const animation=ring?.getAnimations({subtree:true}).find(a=>a.playState==='running');
     const before=animation?.currentTime;
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     return {reduced,moving:!!animation&&animation.currentTime>before};
    });
    assert(halo.reduced||halo.moving,JSON.stringify(halo));
    const foldedShot=await picture(overlay.id);
    overlay=await waitGuard(false);
    await click('.chat-layer-avatar',250,overlay.id);
    overlay=await waitGuard(true);
    const portrait='.program-empty-identity .role-ring';
    await call({op:'wait',surface:overlay.id,selector:portrait,ms:4000});
    await click(portrait,300,overlay.id);
    await waitGuard(false);
    phase('顶栏展开');
    await click(tab);
    overlay=await waitGuard(true);
    const input={surface:overlay.id,selector:'#message:not(:disabled)'};
    await call({op:'wait',...input,ms:10000});
    phase('Mira 整层展开，只读项目地图不响应聊天留白拖动');
    assert(Math.abs(overlay.bounds.width-main.bounds.width)<=4,JSON.stringify({overlay:overlay.bounds,main:main.bounds}));
    const panel=webContents.fromId(overlay.id);
    const blank=await wire.evaluate(panel,()=>{
     const box=document.getElementById('program-panel-content'),r=box.getBoundingClientRect();
     for(let y=r.top+15;y<r.bottom-30;y+=18)for(let x=r.left+8;x<r.right-30;x+=20){
      const hit=document.elementFromPoint(x,y);
      if(hit===box||hit?.classList.contains('program-messages'))return {x:Math.round(x),y:Math.round(y)};
     }
    });
    assert(blank,'原生聊天阅读区应有留白');
    const pose=()=>wire.evaluate(home,()=>{
     const map=document.querySelector('.code-world'),r=map.getBoundingClientRect();
     return [r.x,r.y,r.width,r.height,map.childElementCount,getComputedStyle(map).transform];
    });
    const startPose=await pose();
    for(const sign of [1,-1]){
     const send=(type,n)=>panel.sendInputEvent({type,x:blank.x+18*n,y:blank.y+9*n,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
     send('mouseMove',0);send('mouseDown',0);send('mouseMove',sign);send('mouseUp',sign);
     await delay(240);assert.deepEqual(await pose(),startPose);
    }
    const project_id=await wire.evaluate(home,()=>document.querySelector('#code-module-view').dataset.projectId);
    assert(project_id);
    const before=await rpc({action:'program',program:'workspace',project_id});
    assert(before.configured&&before.session?.id&&before.contact.name==='Mira');
    // The catalogue also lists the paired executor. Opening Code must not
    // initialize that internal role or route a user message to it.
    const deputy=()=>rpc({action:'program',program:'executor',project_id});
    assert.equal((await deputy()).session?.id,undefined);
    assert.equal(requests.length,0,'打开程序或守卫不得触发模型请求');
    phase('实际会话发送');
    await call({op:'click',...input});
    await call({op:'type',...input,text:inputText});
    await click('#send',250,overlay.id);
    await wire.waitFor('Mira回复显示在守卫里',()=>wire.evaluate(webContents.fromId(overlay.id),expected=>
     document.body.dataset.programPage==='workspace'&&document.querySelector('.program-messages')?.innerText.includes(expected),reply),12000);
    assert(requests.length===1&&requests[0].tools>0,'Mira 应收到执行工具');
    const column=await wire.evaluate(home,()=>{
     const r=document.querySelector('.code-viewport').getBoundingClientRect();
     return {left:r.left,width:r.width,total:innerWidth,hit:!!document.elementFromPoint(r.right-42,r.top+42)?.closest('.code-viewport')};
    });
    assert.deepEqual([column.left,column.width],canvasBefore,'Mira 的展开不得挤压画布');
    const messages=webContents.fromId(overlay.id);
    const selection=await wire.evaluate(messages,async()=>{
     const rows=[...document.querySelectorAll('.program-messages .chat-entry .chat-text')].filter(n=>n.innerText.trim());
     const first=rows[0],last=rows.at(-1),sel=getSelection();
     const a=document.createTreeWalker(first,NodeFilter.SHOW_TEXT).nextNode();
     const b=document.createTreeWalker(last,NodeFilter.SHOW_TEXT).nextNode();
     sel.setBaseAndExtent(a,0,b,b.length);
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const result={count:rows.length,select:getComputedStyle(first).userSelect,one:first.contains(sel.focusNode),
       readable:sel.toString().trim().length>0,name:getComputedStyle(document.querySelector('.program-messages .chat-name')).userSelect};
     sel.removeAllRanges();return result;
    });
    assert(selection.count>=2&&selection.select==='text'&&selection.name==='none'&&selection.one&&selection.readable,JSON.stringify(selection));
    // The shared reader is capped by the user's chat width. Check the
    // composer against that reader and check the overlay against the window.
    const measureChat=id=>wire.evaluate(webContents.fromId(id),()=>{
     const rows=[...document.querySelectorAll('.program-messages .chat-entry')].map(row=>{
      const text=row.querySelector('.chat-text'),face=row.querySelector('.role-ring,.chat-avatar');
      if(!text?.innerText.trim())return null;
      const rect=text.getBoundingClientRect(),portrait=face?.getBoundingClientRect();
      return {width:rect.width,em:rect.width/parseFloat(getComputedStyle(text).fontSize),
        gap:portrait?rect.left-portrait.right:null,inside:rect.right<=innerWidth+1};
     }).filter(Boolean);
     const reader=document.querySelector('.layered-chat-content').getBoundingClientRect();
     const input=document.querySelector('#composer').getBoundingClientRect();
     return {width:innerWidth,reader:reader.width,input:input.width,left:input.left,right:input.right,rows};
    });
    const readable=layout=>layout.rows.length>=2&&layout.input>=layout.reader-64&&layout.left>=0&&layout.right<=layout.width+1&&layout.rows.every(row=>
     row.inside&&row.width>=layout.width*.48&&row.em>=9&&(row.gap==null||row.gap>=-1));
    const wideChat=await measureChat(overlay.id);
    const expandedShot=await picture(overlay.id);
    await click(tab);
    await waitGuard(false);
    const target=await wire.evaluate(home,selector=>{
     const pane=document.querySelector(selector),r=pane.getBoundingClientRect();
     const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
     return !document.querySelector('#code-module-view').hidden&&document.querySelector('#workspace-module-view').hidden&&
       pane.contains(document.elementFromPoint(x,y))&&{x,y};
    },viewport);
    assert(target,'收起守卫后 Code 画布应恢复命中');
    await call({op:'click',selector:viewport,x:target.x,y:target.y,ms:150});
    await waitGuard(false);
    assert.deepEqual(await pose(),startPose);
    phase('窄窗返回同一会话');
    await click('#dock-home');
    await waitView('body[data-view=home] #os-launcher');
    await size.set(640);
    await click(tab);
    overlay=await waitGuard(false);
    await click('.chat-layer-avatar',250,overlay.id);
    overlay=await waitGuard(true);
    await wire.waitFor('切回 Code 后复用消息',()=>wire.evaluate(webContents.fromId(overlay.id),expected=>
     document.querySelector('.program-messages')?.innerText.includes(expected),reply),8000);
    const after=await rpc({action:'program',program:'workspace',project_id});
    assert.equal(after.session?.id,before.session.id);
    assert.equal(requests.length,1);
    assert.equal((await deputy()).session?.id,undefined);
    assert.deepEqual(notices,[],'Code 项目打开和发送期间的系统报错');
    const narrowChat=await measureChat(overlay.id);
    const narrowShot=await picture(overlay.id);
    assert(readable(wideChat)&&readable(narrowChat),JSON.stringify({wideChat,narrowChat}));
    phase('连续两次缩放并切回，不重建会话或重复提交');
    const roundTrips=[];
    for(const width of [1180,640]){
     await click(tab);await waitGuard(false);await click('#dock-home');
     await waitView('body[data-view=home] #os-launcher');await size.set(width);await click(tab);
     overlay=await waitGuard(false);
     await click('.chat-layer-avatar',120,overlay.id);overlay=await waitGuard(true);
     const alive=await wire.waitFor('原消息和署名仍在',()=>wire.evaluate(webContents.fromId(overlay.id),expected=>
      document.querySelector('.program-messages')?.innerText.includes(expected),reply),5000);
     assert(alive);assert.equal((await rpc({action:'program',program:'workspace',project_id})).session?.id,before.session.id);
     roundTrips.push({width,zoom:overlay.zoom,alive});
    }
    assert.equal(requests.length,1);assert.deepEqual(notices,[]);
    return {name:contact.name,session:after.session.id,requests,halo,column,selection,wideChat,narrowChat,foldedShot,expandedShot,narrowShot,roundTrips};
   };
   try{
    return await loopback({'POST /v1/chat/completions':response},exercise);
   }catch(error){
    if(notices.length)error.message+=' · '+JSON.stringify(notices);
    throw error;
   }
  },'folded-overlay');
 }finally{handlers.set('notice',notice);size.restore();}
}

// Open the reader from a cold map. A check of the outer program surface
// alone cannot tell if the selected document or its scroll position was lost.
async function hubreturn({home,probe,check,picture}){
 const call=q=>probe.command(q),view=(fn,arg)=>wire.evaluate(home,fn,arg);
 const id='kb:共识/07-协同记录与执行依据.md',ring='.hub-neuron[data-node="'+id+'"] .hub-node-ring';
 const anchor='#usage-anchor',reader='#hub-doc-view';
 const read=()=>view(()=>{
  const map=document.querySelector('#hub-view .hub-network'),pane=document.getElementById('hub-doc-view');
  return {route:document.body.dataset.view,selected:document.querySelector('.hub-volume')?.dataset.selection,
   zoom:Number(map?.dataset.zoom),pan:map?.dataset.pan,top:pane?.scrollTop,visible:pane?.checkVisibility(),
   loaded:!!pane?.querySelector('.hub-reading[data-loaded=true]'),anchor:document.activeElement?.id==='usage-anchor',
   opened:!!document.querySelector('#document-viewer[data-kind=usage]:popover-open')};
 });
 // AI-CHECK: hubreturn.reading | ui | high
 await check('hubreturn.reading',async phase=>{
  phase('从首页进入中枢，滚轮放大并打开协同记录');
  await call({op:'click',selector:'#dock-hub',ms:500});
  await call({op:'wait',selector:ring,ms:35000});
  const start=await read();
  await call({op:'scroll',selector:ring,dy:-180,ms:450});
  const zoomed=await read();
  assert(zoomed.zoom>start.zoom,'滚轮没有放大地图');
  await call({op:'click',selector:ring,ms:430});
  await call({op:'wait',selector:reader+' .hub-reading[data-loaded=true]',ms:8500});
  phase('滚动正文到中途，记录节点、视角、位置和用量入口焦点');
  await call({op:'scroll',selector:reader,dy:320,ms:480});
  await view(()=>document.getElementById('usage-anchor').focus({preventScroll:true}));
  const before=await read();
  assert.equal(before.route,'hub-view');assert.equal(before.selected,id);
  assert(before.loaded&&before.visible&&before.anchor&&!before.opened&&before.zoom>start.zoom&&before.top>0,JSON.stringify(before));
  const first=await picture();
  phase('在原位展开中枢用量，切换时段后关闭');
  await call({op:'click',selector:anchor,ms:280});
  await wire.waitFor('当前中枢用量',()=>view(()=>document.querySelector('#document-viewer[data-kind=usage]:popover-open')?.dataset.usageOwner==='center'),5500);
  await call({op:'click',selector:'#usage-range-tabs button[data-range=week]',ms:240});
  assert(await view(()=>document.body.dataset.view==='hub-view'&&document.querySelector('#usage-range-tabs [aria-selected=true]')?.dataset.range==='week'));
  const usage=await picture();
  await call({op:'click',selector:anchor,ms:460});
  phase('核对关闭后的原位阅读和滚轮输入归属');
  const after=await read();
  assert.deepEqual(after,before,'用量浮层关闭后应恢复原阅读现场');
  const returned=await picture();
  await call({op:'scroll',selector:reader,dy:-150,ms:480});
  const resumed=await read();
  assert(resumed.top<after.top,'返回后正文没有响应滚轮');
  assert.deepEqual({...resumed,top:after.top},after,'继续阅读时地图或焦点发生变化');
  return {before,after,resumed,first,usage,returned};
 });
}

async function center({home,owner,config,core,probe,check,picture,gpuMemory,handlers}){
 const neural=require('./neural-check.cjs');
 async function overlayCoverage(){
  const layer=owner.contentView.children.find(v=>v.getVisible()&&v.webContents?.getURL().endsWith('/folded-overlay.html'));
  const box=layer?.getBounds(),zoom=home.getZoomFactor();
  return view(({box,zoom})=>{
   const stage=document.querySelector('#hub-view .hub-stage').getBoundingClientRect(),blocked=[];
   const centers=[],nodes=[],layout=document.querySelector('#hub-view .hub-stage').dataset.layout;
   let sense,growth,total=0;
   for(const n of document.querySelectorAll('#hub-view .hub-neuron')){
    const r=n.querySelector('.hub-node-ring').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    const target={id:n.dataset.node,zone:n.dataset.zone,x,y,r:r.width/2};
    nodes.push(target);
    if(n.hasAttribute('data-region'))centers.push(target);
    if(n.hasAttribute('data-heart')||n.dataset.node==='hub.growth'){
     const hit=document.elementFromPoint(x,y)?.closest('.hub-neuron')===n;
     const inside=r.left>=stage.left&&r.right<=stage.right&&r.top>=stage.top&&r.bottom<=stage.bottom;
     const point={...target,hit,inside};
     if(n.dataset.node==='hub.sensing')sense=point;
     else if(n.dataset.node==='hub.growth')growth=point;
    }
    if(box&&x*zoom>=box.x&&x*zoom<box.x+box.width&&y*zoom>=box.y&&y*zoom<box.y+box.height)
     blocked.push([n.dataset.node,Math.round(x),Math.round(y)]);
    total++;
   }
   if(box){
    const important='#hub-view .hub-neuron:is([data-region],[data-heart],[data-node="hub.growth"])';
    for(const el of document.querySelectorAll(important+' :is(.hub-node-ring,.hub-node-label,.chip-reading text,.hg-name,.hg-caption),#hub-view .hub-code-district-label text,#hub-view :is(.hub-bank-core,.hg-person,.hg-group)')){
     if(!el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}))continue;
     const r=el.getBoundingClientRect();
     if(r.left*zoom<box.x+box.width&&r.right*zoom>box.x&&r.top*zoom<box.y+box.height&&r.bottom*zoom>box.y)
      blocked.push([el.closest('.hub-neuron')?.dataset.node||el.closest('[data-bank]')?.dataset.bank||el.dataset.seat,el.getAttribute('class')]);
    }
   }
   const owners=new Map(centers.map(c=>[c.zone,c.id]));
   const links=new Set();
   for(const {dataset:{from,to}} of document.querySelectorAll('#hub-view path.hub-synapse')){
    links.add(from+'|'+to);links.add(to+'|'+from);
   }
   const separate=centers.length===9&&owners.size===9&&owners.get('dev.functions')==='hub.functions'&&owners.get('dev.library')==='hub.library'&&sense?.inside&&growth?.inside&&sense.hit&&growth.hit&&
    nodes.every(p=>p.id===owners.get(p.zone)||links.has(owners.get(p.zone)+'|'+p.id))&&
    [...centers,sense,growth].every(p=>nodes.every(q=>p.id===q.id||Math.hypot(p.x-q.x,p.y-q.y)>p.r+q.r));
   return {total,layout,sense,growth,separate,box,zoom,blocked};
  },{box,zoom});
 }
 let order;
 const seats={core:'母体',workspace:'项目观察者',iris:'Workspace 绘图',executor:'编程执行者',workstation:'电脑副将',browser:'互联网',link:'Link 协同',center:'神经中枢',center_lab:'沙箱验真',settings:'设置'};
 const call=q=>probe.command(q),size=desktopSize(owner,probe),view=(fn,arg)=>wire.evaluate(home,fn,arg);
 const click=selector=>call({op:'click',selector}),wait=(selector,ms)=>call({op:'wait',selector,ms});
 const key=key=>call({op:'key',key}),url=home.getURL();
 const waitView=name=>wire.waitFor(name,()=>view(value=>document.body.dataset.view===value,name),6000);
 const stage='#hub-view .hub-stage',graph='#hub-view .hub-network';
 const camera=()=>view(s=>{const d=document.querySelector(s).dataset;return {zoom:Number(d.zoom),pan:d.pan,lod:d.lod};},graph);
 const stagePoint=(x=.5,y=.5)=>view(([s,x,y])=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x+r.width*x,y:r.y+r.height*y};},[stage,x,y]);
 const scroll=(dy,target)=>call({op:'scroll',dy,ms:135,...(typeof target==='string'?{selector:target}:target)});
 const reset=async()=>{await key('0');return wire.waitFor('画布镜头复位',async()=>{const c=await camera();return c.zoom===1&&c.pan==='0,0'&&c.lod==='detail'&&c;},2500);};
 const node=id=>stage+' .hub-neuron[data-node='+JSON.stringify(id)+']';
 const nextPaint=()=>view(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
 const verifyPreview=key=>wire.waitFor('只读样件 '+key,()=>view(id=>{
  const el=document.querySelector('.hub-scene [data-component][inert]');
  return el?.dataset.component===id&&el.checkVisibility()&&el.offsetHeight>16&&el.scrollWidth<=el.clientWidth+1&&
   document.querySelector('#hub-node-card[data-kind=component] .hub-reading[data-loaded=true]')&&
   !el.querySelector('.hv-demo-state')?.checkVisibility();
 },key),4000);
 const selectFromMap=async id=>{
  await view(id=>{
   const n=[...document.querySelectorAll('.hub-neuron')].find(n=>n.dataset.node===id);
   if(!n)throw Error('节点缺失 '+id);
   n.focus({preventScroll:true});
   n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  },id);
  await wire.waitFor('地图直接选择 '+id,()=>view(id=>document.querySelector('.hub-volume').dataset.selection===id&&
   !document.querySelector('#hub-node-card').hidden,id),3600);
 };
 const singleSurface=async()=>{
  const info=await view(()=>{
   const p=document.querySelector('#hub-doc-view'),card=document.querySelector('#hub-node-card');
   const actions=[...p.querySelectorAll('button,input,select,details,summary,a[href],[role=button],[aria-expanded],[role=tab]')].filter(e=>!e.closest('[inert]'));
   const buttons=card.querySelectorAll('.hub-block-head button'),back=buttons[0];
   const r=back?.getBoundingClientRect(),t=card.querySelector('.hub-card-name').getBoundingClientRect();
   const center=rect=>rect.top+rect.height/2;
   const axis=[...card.querySelectorAll('.hub-block-head :is(.hub-back-fab svg,.hub-stat svg,.hub-stat b)')]
    .filter(e=>e.checkVisibility()).every(e=>Math.abs(center(e.getBoundingClientRect())-center(t))<=1);
   const peers=[...p.querySelectorAll('.hub-linked')].every(row=>{
    const label=row.querySelector('h3').getBoundingClientRect(),item=row.querySelector('.hub-peer')?.getBoundingClientRect();
    return !item||item.left<label.right||Math.abs(center(label)-center(item))<=1;
   });
   const aligned=axis&&peers&&buttons.length===1&&back.id==='hub-back-fab'&&back.checkVisibility()&&!back.disabled&&
    back.getAttribute('aria-label')==='返回地图'&&!!back.querySelector('svg path')&&
    r.left<t.left&&Math.abs(r.top+r.height/2-t.top-t.height/2)<2;
   return {actions:actions.map(e=>e.outerHTML.slice(0,90)),count:card.querySelectorAll('.hub-node-detail').length,
    aligned,overflow:p.scrollWidth-p.clientWidth,
    title:card.querySelector('.hub-card-name').textContent,kind:card.dataset.kind,rows:p.querySelectorAll('.hub-peer').length};
  });
  assert(info.count===1&&!info.actions.length&&info.aligned&&info.overflow<=2,JSON.stringify(info));return info;
 };

 const bounds=()=>view(()=>{
  const dock=document.getElementById('desktop-dock');
  const buttons=['dock-hub','api-bubble'].map(id=>document.getElementById(id))
   .filter(button=>button?.checkVisibility()).map(button=>{
    const {left,right}=button.getBoundingClientRect();return {id:button.id,left,right};
   });
  return {buttons,gap:parseFloat(getComputedStyle(dock).columnGap),dockEnd:dock.getBoundingClientRect().right};
 });
 function checkDockSpacing({buttons,gap,dockEnd}){
  const last=buttons.at(-1);
  assert(buttons[0]?.id==='dock-hub'&&last?.id==='api-bubble'&&last.right<=dockEnd+1&&
   buttons.slice(1).every((button,i)=>Math.abs(button.left-buttons[i].right-gap)<1.5),JSON.stringify({buttons,gap,dockEnd}));
 }
 wire.configureModel(config,1);
 const sample=await contactCall(core)({action:'contact_create',name:'中枢回放样本',request_id:randomUUID(),model_id:paths.load(config).settings.matrix_profile,tools:[]});
 try{
  const wide=await size.set(1180);
  // AI-CHECK: center.growth | ui | high
  await check('center.growth',async phase=>{
   phase('中枢直达地图，生长在图内，未登录不伪造数据');
   await click('#dock-hub');await waitView('hub-view');
   const growth=node('hub.growth');
   await wait(growth+' .hub-node-ring',35000);
   const summary=await wire.waitFor('地图直接显示唯一的生长节点',()=>view(()=>{
    const entry=document.querySelector('#hub-view [data-node="hub.growth"]');
    const state=entry?.dataset.growthState,summary=entry?.querySelector('.hg-caption')?.textContent;
    return state&&state!=='loading'&&summary&&entry.checkVisibility()&&{state,summary,
     nodes:document.querySelectorAll('#hub-view [data-node="hub.growth"]').length,
     oldBar:!!document.querySelector('#hub-view .hg-head,#hub-view [role=tablist],#hub-view [role=tab]')};
   }),8000);
   assert.equal(summary.nodes,1);assert.equal(summary.oldBar,false);
   phase('首次地图绘制后核对导航，冷开期间不得提前判空');
   const navigation=await wire.waitFor('首屏已绘制并收到同次可见回执',()=>view(()=>{
    const panel=document.getElementById('hub-view');
    const state=window[Symbol.for('aieyra.runtime.immune')]?.baseline?.snapshot();
    const receipt=state?.outcomes?.find(r=>r.node==='hub.map'&&r.kind==='navigation');
    return panel?.getAttribute('aria-busy')!=='true'&&receipt?.result==='ok'&&
     {result:receipt.result,empty:receipt.failed==='empty'&&receipt.failedAt>=(state.outcomeSince||0)};
   }),5500);
   assert(!navigation.empty,'中枢首屏加载时提前判空');
   const mapShot=await picture();
   const captionHit=await view(()=>{
    const text=document.querySelector('[data-node="hub.growth"] .hg-caption'),box=text.getBoundingClientRect();
    const target=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
    return text.checkVisibility()&&box.width>0&&box.height>=10&&text.contains(target);
   });
   assert(captionHit,'生长摘要须可见，文本中心应直接命中');
   await click(growth+' .hg-caption');
   await wait('#hub-node-card[data-kind=growth] .hg-panel');
   const result=await view(()=>{
    const detail=document.querySelector('#hub-growth');
    return {maps:document.querySelectorAll('.hub-network').length,issues:detail.querySelectorAll('.hg-issue').length,
     editable:detail.querySelectorAll('input,textarea,[contenteditable=true]').length,
     visible:detail.checkVisibility()&&document.querySelector('#hub-view .hub-stage').checkVisibility(),
     fits:detail.scrollWidth<=detail.clientWidth+1};
   });
   assert.equal(result.maps,1);assert.equal(result.editable,0);
   await singleSurface();
   if(summary.state!=='live')assert.equal(result.issues,0);
   assert(result.visible&&result.fits,JSON.stringify(result));
   Object.assign(result,{summary,mapShot,shot:await picture()});
   await key('Escape');
   await wire.waitFor('生长详情关闭后仍在原图',()=>view(()=>document.querySelector('#hub-node-card').hidden&&document.body.dataset.view==='hub-view'),4000);
   // A signed-out replay has no directory. Never seed the user's office or
   // write member names to evidence just to exercise a visible aggregate.
   const bundle=await view(()=>{
    const groups=[...document.querySelectorAll('#hub-view .hg-group')];
    for(const el of groups){
     const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
     if(r.width&&r.height&&document.elementFromPoint(x,y)?.closest('.hg-group')===el)
      return {x,y,count:Number(el.querySelector('b').textContent)};
    }
   });
   if(bundle){
    phase('生长聚合点直接展示该组成员，退出返回原聚合点');
    const pose=await camera();
    await call({op:'click',x:bundle.x,y:bundle.y,ms:180,frames:false});
    const group=await wire.waitFor('只读成员名单',()=>view(()=>{
     const card=document.querySelector('#hub-node-card[data-kind=growth]');
     const rows=[...card?.querySelectorAll('.hg-group-overview > .hg-group-list > .hg-group-member')||[]];
     if(!rows.length||card.hidden)return false;
     return {count:rows.length,heading:card.querySelector('#hub-node-name')?.textContent,
      readable:rows.every(r=>r.querySelector('strong')?.textContent.trim()&&r.querySelector('span')?.textContent.trim()&&
       ['working','online','offline','unknown'].includes(r.dataset.state)&&['true','false'].includes(r.dataset.self)),
      open:document.querySelectorAll('#hub-view .hg-group[aria-expanded=true]').length};
    }),2500);
    assert(group.readable&&group.count===bundle.count&&group.open===1&&group.heading==='共创成员 · '+group.count+' 人',JSON.stringify(group));
    await singleSurface();
    assert.deepEqual(await camera(),pose);
    await call({op:'key',key:'Escape',ms:140,frames:false});
    await wire.waitFor('恢复聚合点和地图焦点',()=>view(()=>document.querySelector('#hub-node-card').hidden&&
     document.activeElement?.matches('.hg-group[aria-expanded=false]')),2500);
    assert.deepEqual(await camera(),pose);
    result.memberGroup=group;
   }
   await click('#dock-hub');
   await wire.waitFor('返回中枢来源',()=>view(()=>document.body.dataset.view!=='hub-view'),4500);
   return {...result,navigation};
  });
  // AI-CHECK: center.sensing | function | high
  await check('center.sensing',async phase=>{
   const binding=await view(()=>window.aieyra.hub({action:'module',nodeId:'hub.sensing'}));
   assert(binding.ok&&binding.data.checks.some(row=>row.id==='center.sensing'),'桌面未装载感知独立检查');
   phase('核对隔离主窗的只读感知入口，空资料不要求已有测量');
   assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO,'感知回放仅限隔离主窗');
   const root=require('node:path').resolve(__dirname,'../../核心/OS');
   const {observeSense}=require('../../核心/OS/Client/Desktop/host/live-diagnostics.cjs');
   const {createHealthMonitor,observe}=await import('../../核心/OS/Client/Desktop/ui/health-model.mjs');
   const {measurementSnapshot,forAgent}=await import('./situation.mjs');
   const live=await observeSense(home,root);
   assert.equal(live.schema,'aieyra.hub.sense/1');
   assert(['waiting','learning','steady','rising','watch','alert','paused','stale'].includes(live.state));
   assert.equal(live.entries,live.signals.length);
   const absent=await observeSense(null,root);
   assert.equal(absent.state,'unavailable');
   assert.equal(forAgent({enabled:true,rows:[]}).state,'waiting');
   assert.equal(forAgent({enabled:true,invalid:true,rows:[]}).state,'invalid');

   phase('新窗复用已接受的基线，上一轮异常和失败回执不作为当前风险');
   // Keep the live monitor untouched. Only this in-memory owner sees the fixture.
   const since=Date.now(),frame={},busy={},marker='SYNTHETIC_PRIVATE_SENSE';
   for(let i=0;i<8;i++)observe(frame,'frame',12,since-920000+i*1000);
   observe(frame,'frame',48,since-900001);
   observe(busy,'busy',480,since-1);
   assert.equal(frame.status,'watch');assert.equal(busy.status,'alert');
   let raw=JSON.stringify({schema:1,enabled:true,series:{'hub.map/frame':frame,'os.home/busy':busy},
    outcomes:[{node:'hub.map',kind:'connection',result:'unreachable',at:since-1,url:marker}]});
   const owner=new EventTarget();
   owner.localStorage={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
   const monitor=createHealthMonitor(owner,{outcomeSince:since});
   try{
    const before=measurementSnapshot(monitor.snapshot());
    assert.equal(before.history.length,2);
    assert.equal(before.summary.state,'stale');
    assert.deepEqual([before.summary.alerts,before.summary.watches,before.summary.series,before.summary.stale],[0,0,0,2]);
    assert.equal(before.summary.outcomes[0]?.status,'stale');

    phase('本轮连续慢帧触发告警，恢复前不修改正常样本');
    const sample=value=>{
     monitor.record('hub.map','frame',value);
     const data=monitor.snapshot(),summary=measurementSnapshot(data).summary,agent=forAgent(data);
     assert.deepEqual(agent.signals,summary.signals);
     assert.equal(agent.state,summary.state);
     assert.equal(agent.series,1);
     const signal=agent.signals[0];
     assert.equal(signal.node,'hub.map');assert.equal(signal.kind,'frame');
     assert.equal(signal.baseline,12);
     return [agent.state,agent.watches,agent.alerts,signal.samples];
    };
    const watch=sample(48),alert=sample(48),recovered=sample(12);
    assert.deepEqual(watch,['watch',1,0,8]);
    assert.deepEqual(alert,['alert',0,1,8]);
    assert.deepEqual(recovered,['steady',0,0,9]);
    monitor.recordOutcome('hub.map','connection','unreachable');
    assert.equal(forAgent(monitor.snapshot()).state,'alert');
    monitor.recordOutcome('hub.map','connection','ok');
    const linked=forAgent(monitor.snapshot());
    assert.equal(linked.state,'steady');
    assert.equal(linked.outcomes[0].failed,'unreachable');
    monitor.setEnabled(false);assert.equal(forAgent(monitor.snapshot()).state,'paused');
    monitor.setEnabled(true);
    const resumed=forAgent(monitor.snapshot());
    assert.equal(resumed.state,'learning');assert.equal(resumed.trained,0);
    assert.equal(resumed.signals[0].baseline,null);
    assert.deepEqual(sample(12),['steady',0,0,10]);

    phase('复核十五分钟边界与对外摘要，排除私有字段和原始样本');
    const packet=monitor.snapshot(),at=packet.rows.find(r=>r.kind==='frame').at;
    assert.equal(forAgent(packet,at+899999).state,'steady');
    assert.equal(forAgent(packet,at+900000).state,'stale');
    packet.current=marker;
    packet.rows=packet.rows.map(r=>({...r,prompt:marker,session:marker}));
    packet.outcomes[0].url=marker;
    const safe=forAgent(packet,at);
    assert.equal(safe.focus,null);
    assert.equal(safe.signals.length,1);
    assert(!JSON.stringify(safe).includes(marker),'感知摘要包含非公开字段');
    assert(!('recent' in safe.signals[0])&&!('rows' in safe),'外发摘要不得包含训练序列');
    return {liveState:live.state,fixture:{expired:before.summary.stale,watch,alert,resumed:resumed.state,recovered,
     expiryMs:900000,privateFieldsExcluded:true}};
   }finally{monitor.close();}
  });
  // AI-CHECK: center.cultivation | chain | high
  await check('center.cultivation',async phase=>{
   const binding=await view(()=>window.aieyra.hub({action:'module',nodeId:'hub.cultivation'}));
   assert(binding.ok&&binding.data.checks.some(row=>row.id==='center.cultivation'),'桌面未装载栽培独立检查');
   const fs=require('node:fs/promises'),path=require('node:path'),{randomBytes,createHash}=require('node:crypto');
   const {cultivationRequest}=await import('./cultivation-worker.mjs');
   const {createDesktopHub}=await import('./desktop-status.mjs');
   const project='os',node='hub.cultivation',task='task-'+randomUUID();
   const secret=randomBytes(32).toString('hex'),agent='fixture-'+randomUUID();
   const scope=['fixture/'+task+'.mjs'],next='核对隔离回执 '+randomUUID();
   const profile=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'aieyra-cultivation-'));
   try{
    phase('空白资料经桌面只读入口查账，不创建账本');
    const hub=createDesktopHub({},{profile,observer:true});
    const snapshot=async fields=>{
     const result=await hub({action:'cultivation',request:{project,op:'snapshot',...fields}});
     assert(result.ok,'隔离账本未能从桌面宿主读回');
     return result.data;
    };
    const growth=async(...privateValues)=>{
     const data=await snapshot({view:'growth'}),json=JSON.stringify(data);
     assert.equal(data.schema,'aieyra.growth.flow/1');
     assert(![agent,secret,task,...scope,next,...privateValues].some(v=>json.includes(v)),'生长摘要泄露了个人供养明细');
     return data;
    };
    const empty=await growth();
    assert(empty.fleet.total===0&&empty.nodes.length===0&&!(await fs.readdir(profile)).includes('Cultivation'),'空白观察产生了记录');
    const denied=await hub({action:'cultivation',request:{project,op:'snapshot',refresh:true}});
    assert(!denied.ok&&denied.code==='HUB_READ_ONLY','观察入口不可同步计量');

    phase('同一供给者重新登记，迟到更正与同号重试只计一次');
    const registration={op:'register',project,agent,provider:'local-fixture',model:'Replay',version:'v1',secret};
    const {id:sid,status}=await cultivationRequest(profile,registration);
    assert(status==='pending'&&(await cultivationRequest(profile,registration)).id===sid,'供给者重复登记或状态错误');
    // Only the isolated handoff is relevant. No build score or artificial pass is supplied.
    const send=(op,fields={})=>cultivationRequest(profile,{project,op,sid,secret,...fields},async()=>({queue:[],nodes:{}}));
    await assert.rejects(send('self',{secret:randomBytes(32).toString('hex')}),/身份不匹配/);
    const receipt=await send('claim',{request:task,node,usage:'unknown'});
    const claim={request:task,node,input:480,output:120,cached:80,revision:1};
    const corrected=await send('claim',claim),retry=await send('claim',claim);
    assert(corrected.id===receipt.id&&corrected.revision===1&&retry.id===receipt.id&&retry.duplicate,'更正或重试改变了回执');
    await assert.rejects(send('claim',{...claim,output:121}),/冲突/);

    phase('本人找回中断编号，核对授权和范围后续接');
    const job={task,node,paths:scope,phase:'interrupted',expectedVersion:0,next};
    const saved=await send('checkpoint',job);
    assert(saved.version===1&&(await send('checkpoint',job)).duplicate,'检查点重试不应新增版本');
    const stalled=await growth(sid,receipt.id);
    assert(stalled.tasks.interrupted===1&&stalled.next.kind==='resume'&&stalled.next.node===node,'生长未发现中断的供养');
    const open=await send('next');
    assert(open.resumable.length===0&&open.openCheckpoints.items.length===1&&open.openCheckpoints.items[0].task===task,'仅凭检查点不得自动续接');
    assert(![...scope,next,secret].some(v=>JSON.stringify(open).includes(v)),'未授权的清单泄露了续接明细');
    const handoff={task,project,owner:sid,scope_paths:scope,checkpoint_version:1,binding_version:1};
    const context={binding_version:1,tasks:[{...handoff,permission:true}]};
    assert.equal((await send('next',{context:{...context,binding_version:2}})).resumable.length,0);
    const plan=await send('next',{context}),self=await send('self',{assignments:true,context});
    for(const rows of [plan.resumable,self.resumable]){
     assert(rows.length===1&&rows[0].task===task&&rows[0].node===node&&rows[0].bindingVerified&&
      rows[0].checkpoint_version===1&&rows[0].firstStep===next,'续接未匹配本人原单');
    }
    const proof=createHash('sha256').update(JSON.stringify([receipt.id,corrected.revision,saved.version])).digest('hex');
    const completed={...job,phase:'completed',expectedVersion:1,next:'',proof};
    assert.equal((await send('checkpoint',completed)).version,2);
    assert((await send('checkpoint',completed)).duplicate,'完成重试应复用同一版本');
    const closed=await send('next',{context});
    assert(!closed.resumable.length&&!closed.openCheckpoints.items.length,'已完成工单被再次推荐续接');

    phase('完成与验收分开，重复提名只留一次审计');
    const pending=await growth(sid,receipt.id,proof);
    assert(pending.tasks.completed===1&&pending.tasks.linked===0&&pending.queue.pending===0,'完成记录不可代替提名');
    const offer={node,domain:'engineering',kind:'signal',receipt:receipt.id,proof};
    const proposal=await send('nominate',offer),repeat=await send('nominate',offer);
    assert(proposal.state==='pending'&&repeat.duplicate&&repeat.id===proposal.id,'重复提名未返回原候选');
    const audit=await snapshot({sid,focus:node});
    assert(audit.work.length===1&&audit.work[0].id===proposal.id&&audit.work[0].state==='pending','候选归属或状态错误');
    for(const [op,id] of [['registered',sid],['claim-corrected',receipt.id],['proposed',proposal.id]]){
     const rows=audit.history.filter(row=>row.op===op);
     assert(rows.length===1&&rows[0].subject===id,'审计记录缺失或重复 '+op);
    }
    const final=await growth(sid,receipt.id,proof,proposal.id),source=final.sources.claimed;
    assert(source.receipts===1&&source.input===480&&source.output===120&&source.cached===80&&
     !final.sources.unknown.receipts&&!final.sources.metered.receipts&&!final.sources.estimated.receipts,'自报用量被重复或混合计入');
    assert(final.fleet.total===1&&final.fleet.pending===1&&final.tasks.total===1&&final.tasks.linked===1&&
     !final.tasks.interrupted&&final.queue.pending===1&&final.queue.awaitingActivation===1&&
     final.queue.accepted===0&&final.next.kind==='supplier'&&final.next.node===node,'供给尚待人工核对');
    return {isolated:true,observer:true,registered:final.fleet.total,receipts:source.receipts,claimed:source.input+source.output,
     cached:source.cached,interrupted:stalled.tasks.interrupted,resumed:plan.resumable.length,completed:final.tasks.completed,
     linked:final.tasks.linked,pending:final.queue.pending,accepted:final.queue.accepted,auditUnique:true,privacy:true};
   }finally{
    await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
   }
  });
  // AI-CHECK: center.entry | ui | high
  const auditMode=process.env.AIEYRA_AIDEBUG_CENTER;
  const audit=()=>require('./neural-audit.cjs');
  await check('center.entry',async phase=>{
   await view(()=>{
    window.__hubResizeFailures=0;
    window.addEventListener('error',e=>{if(/ResizeObserver loop/i.test(e.message))window.__hubResizeFailures++;});
   });
   order=await neural.prepare({config,handlers,home});
   const entry=await wait('#dock-hub'),layout=await bounds();checkDockSpacing(layout);
   assert.equal(entry.name,'中枢');assert.equal(entry.geometry.partial,false);
   await call({op:'click',selector:'#dock-sessions',ms:420});
   await wire.waitFor('侧栏联系人已就位',()=>view(async()=>{
    const b=document.getElementById('sd-tab-people'),a=b?.getBoundingClientRect();
    if(!a?.width)return false;
    await new Promise(requestAnimationFrame);
    const r=b.getBoundingClientRect();
    return b.isConnected&&Math.abs(a.x-r.x)<.1&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),3000);
   await click('#sd-tab-people');
   await revealContact(home,sample.id);
   await call({op:'click',selector:'#home-inbox [data-key="person:'+sample.id+'"] .sd-person-talk',ms:500});await waitView('conversation-view');
   await click('#dock-hub');await waitView('hub-view');
   await wait(node('hub.growth')+' .hub-node-ring',35000);
   assert(await view(()=>document.querySelector('#hub-view .hub-stage').checkVisibility()&&!document.querySelector('#hub-view [role=tab]')),'中枢应直接展示原地图');
   const rightEdge=await wire.waitFor('从会话直达中枢，菜单收起且右侧恢复为画布',()=>view(()=>{
    const dock=document.getElementById('dock-sessions'),page=document.getElementById('view-surface');
    const button=document.querySelector('#hub-view .hub-stage'),r=button?.getBoundingClientRect();
    if(dock?.getAttribute('aria-expanded')!=='false'||document.body.dataset.sessionOverlay||
     document.body.classList.contains('workspace-sliding')||Math.abs(page.getBoundingClientRect().left)>1)return false;
    if(!r?.width||r.right>innerWidth+1||r.bottom>innerHeight+1||r.left<0||r.top<0)return false;
    return Math.abs(r.right-innerWidth)<2&&button.contains(document.elementFromPoint(r.right-30,r.bottom-32))&&{right:r.right,viewport:innerWidth};
   }),6000);
   assert.equal(home.getURL(),url);
   assert.equal((await call({op:'inspect',selector:'#dock-hub'})).states.expanded,'true');
   const veil=await view(()=>{
    const stage=document.querySelector('#hub-view .hub-stage'),body=document.body;
    return {wallpaper:body.classList.contains('has-space-background'),mask:getComputedStyle(body).getPropertyValue('--space-veil').trim(),
     extra:getComputedStyle(stage,'::before').content,stage:getComputedStyle(stage).backgroundColor};
   });
   if(veil.wallpaper){assert(veil.mask&&Number(veil.mask)>=0&&Number(veil.mask)<=1);assert.equal(veil.extra,'none','中枢伪元素遮挡壁纸');assert.equal(veil.stage,'rgba(0, 0, 0, 0)','画布重复叠加背景色');}
   let idle;
   if(auditMode==='idle'){
    await wait(node('core.image-service'));
    idle=await audit().idle({view,home,owner,gpuMemory,phase,hidden:false});
   }
   const energy=auditMode==='energy'?await require('./neural-energy.cjs')({view,home,phase}):undefined;
   return {wide,layout,rightEdge,veil,idle,energy,session:sample.sessions[0].id};
  });
  // AI-CHECK: center.neural | motion | high
  await check('center.neural',async phase=>{
   phase('将输入焦点移到工程主板');
   await wait(node('core.image-service'));
   const marker=await order.check();
   await call({op:'click',...await stagePoint(.96,.05),ms:120});
   await key('0');await delay(285);
   const inventory=()=>view(()=>{
    const nodes=Array.from(document.querySelectorAll('.hub-neuron')),bad=[],out=[];
    const stage=document.querySelector('.hub-stage'),rect=stage.getBoundingClientRect();
    for(const n of nodes){
     const r=n.querySelector('.hub-node-ring').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
     if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)out.push(n.dataset.node);
     const at=document.elementFromPoint(x,y)?.closest('.hub-neuron')?.dataset.node;
     if(at!==n.dataset.node)bad.push({want:n.dataset.node,at});
    }
    const scales=nodes.map(n=>n.transform.baseVal.getItem(1).matrix.a);
    return {count:nodes.length,keyboard:nodes.filter(n=>n.getAttribute('tabindex')==='0').length,projection:stage.dataset.projection,renderer:stage.dataset.renderer,
     fixed:!stage.hasAttribute('data-yaw'),out,bad,ratio:Math.max(...scales)/Math.min(...scales)};
   });
   phase('二维拓扑图的中心命中、等比缩放与键盘可达');
   const overview=await inventory();
   const native=await overlayCoverage();
   assert(native.separate&&!native.blocked.length,JSON.stringify(native));
   assert(overview.count>70&&overview.keyboard===overview.count&&overview.projection==='planar'&&overview.fixed&&overview.renderer==='canvas2d'&&Math.abs(overview.ratio-1)<.001,JSON.stringify(overview));
   assert(!overview.bad.length&&!overview.out.length,JSON.stringify(overview));
   const outside=await picture(),pose=await camera();
   const picking=await neural.samplePicking({view,call,picture,phase});
   const display=await neural.sampleDisplay({home,picture,expected:overview.count,call,size,phase});
   phase('节点右键拖动不选中、不移动，左拖时实际路径端点贴合交互层');
   const anchor=await view(()=>{
    const r=document.querySelector('#hub-view .hub-stage').getBoundingClientRect();
    const cx=r.left+r.width/2,cy=r.top+r.height/2;
    let best=null,dist=Infinity;
    for(const n of document.querySelectorAll('#hub-view .hub-neuron')){
     const b=n.querySelector('.hub-node-ring').getBoundingClientRect();
     const x=Math.round(b.left+b.width/2),y=Math.round(b.top+b.height/2);
     if(x+90>r.right)continue;
     if(document.elementFromPoint(x,y)?.closest('.hub-neuron')!==n)continue;
     const d=Math.hypot(x-cx,y-cy);
     if(d<dist){dist=d;best={x,y,node:n.dataset.node};}
    }
    return best;
   });
   assert(anchor,'未找到可用于右键检测的节点');
   const sweep=(type,dx=0)=>home.sendInputEvent({type,x:anchor.x+dx,y:anchor.y,button:'right',clickCount:1,modifiers:type==='mouseUp'?[]:['rightButtonDown']});
   const coordinates=()=>view(()=>[...document.querySelectorAll('.hub-neuron')].map(n=>n.getAttribute('transform')));
   const initialPositions=await coordinates();
   try{
    sweep('mouseDown');
    for(let i=1;i<=6;i++){sweep('mouseMove',i*12);await delay(18);}
    assert.deepEqual(await coordinates(),initialPositions);
   }finally{sweep('mouseUp',72);}
   await delay(105);
   assert.deepEqual(await coordinates(),initialPositions);
   assert.deepEqual(await camera(),pose);
   assert(await view(()=>document.getElementById('hub-node-card').hidden),'右键不能打开节点');
   let preview,midpoint;
   const move=(type,dx)=>home.sendInputEvent({type,x:anchor.x+dx,y:anchor.y,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
   const owners=Object.fromEntries(require('./code-city.json').blocks.map(block=>[block.id,block.hubZone]));
   assert(await view(neural.probeGeometry,owners),'需要使用真实 Canvas 2D');
   try{
    move('mouseDown',0);
    for(let i=1;i<=6;i++){move('mouseMove',i*12);await delay(19);}
    preview=await wire.waitFor('平移时线路端点与交互层的偏差',()=>view(()=>window.hubMeshSample),3500);
    assert(preview.drawn&&preview.attached&&preview.nodes===overview.count&&preview.bankEdges===Object.keys(owners).length&&preview.edges-preview.bankEdges>55&&preview.error<1,JSON.stringify(preview));
    midpoint=await picture();
   }finally{move('mouseUp',72);await view(()=>window.endHubMeshProbe?.());}
   await key('0');await delay(330);
   assert.deepEqual(await camera(),pose);
   phase('左拖、Alt+左拖、Shift+左拖保持画布平移而不触发旋转');
   const panCheck=async(label,button,mods)=>{
    const send=(type,dx=0)=>home.sendInputEvent({type,x:anchor.x+dx,y:anchor.y,button,clickCount:1,modifiers:type==='mouseUp'?mods.filter(m=>!m.endsWith('ButtonDown')):mods});
    try{
     send('mouseDown',0);
     for(let i=1;i<=5;i++){send('mouseMove',i*14);await delay(18);}
    }finally{send('mouseUp',70);}
    await delay(180);
    const state=await view(()=>{
     const s=document.querySelector('.hub-stage'),g=document.querySelector('.hub-network');
     return {pan:g.dataset.pan,fixed:!s.hasAttribute('data-yaw'),orbiting:!!s.dataset.orbiting,cardHidden:document.getElementById('hub-node-card').hidden};
    });
    assert(state.pan!=='0,0'&&state.fixed&&!state.orbiting&&state.cardHidden,label+': '+JSON.stringify(state));
    await key('0');await delay(320);
    assert.deepEqual(await camera(),pose);
    return state.pan;
   };
   preview.panGestures={
    left:await panCheck('左键拖动平移','left',['leftButtonDown']),
    altLeft:await panCheck('Alt+左键拖动平移','left',['alt','leftButtonDown']),
    shiftLeft:await panCheck('Shift+左键拖动平移','left',['shift','leftButtonDown']),
   };
   phase('空白处右拖半屏，全图各点不位移');
   const grab=await view(()=>{
    const stage=document.querySelector('.hub-stage'),r=stage.getBoundingClientRect();
    for(let y=50;y<r.height-60;y+=18)for(let x=65;x<r.width*.45;x+=20){
     const node=document.elementFromPoint(r.x+x,r.y+y);
     if(stage.contains(node)&&!node.closest('button,.hub-neuron,.hub-workbench,[data-orbit-control]'))
      return {x:Math.round(r.x+x),y:Math.round(r.y+y),distance:Math.floor(r.width*.50)};
    }
   });
   assert(grab);
   const positions=()=>view(()=>{
    const box=document.querySelector('.hub-stage').getBoundingClientRect();
    return Object.fromEntries([...document.querySelectorAll('.hub-neuron')].map(n=>{
     const r=n.querySelector('.hub-node-ring').getBoundingClientRect();
     return [n.dataset.node,[r.x+r.width/2-box.x-box.width/2,r.y+r.height/2-box.y-box.height/2]];
    }));
   });
   const front=await positions();
   const drag=(type,dx)=>home.sendInputEvent({type,x:grab.x+dx,y:grab.y,button:'right',clickCount:1,modifiers:type==='mouseUp'?[]:['rightButtonDown']});
   try{
    drag('mouseDown',0);
    for(let i=1;i<=12;i++){drag('mouseMove',Math.round(i*grab.distance/12));await delay(20);}
   }finally{drag('mouseUp',grab.distance);}
   await delay(130);
   assert.deepEqual(await positions(),front);
   assert.deepEqual(await camera(),pose);
   const rearNames=await view(()=>{
    const names=[...document.querySelectorAll('.hub-neuron[data-region] .hub-node-label')].filter(n=>n.getBoundingClientRect().width);
    const zones=names.map(n=>n.closest('.hub-neuron').dataset.zone).sort();
    return {visible:names.length,zones,noBottomChrome:!document.querySelector('.hub-orientation,.hub-navigation-hint')};
   });
   assert.deepEqual(rearNames.zones,require('./network.json').zones.map(z=>z.id).sort());
   assert(rearNames.noBottomChrome,JSON.stringify(rearNames));
   preview.rightDrag={fixed:front&&Object.keys(front).length,rearNames,shot:await picture()};
   await key('0');await delay(360);assert.deepEqual(await positions(),front);
   preview.flight=await neural.flightSample({home,phase});
   assert.deepEqual(await positions(),front);
   const snapshot=await view(()=>{
    const first=document.querySelector('.hub-neuron'),bounds=first.ownerSVGElement.viewBox.baseVal;
    return {w:bounds.width,h:bounds.height,nodes:[...document.querySelectorAll('.hub-neuron')].map(n=>[n.dataset.node,n.dataset.world])};
   });
   phase('空间网格绘制压力样本');
   const pressure=await require('./neural-load.cjs')(home,phase,gpuMemory);
   for(const row of pressure.scenes){
    assert(row.renderer==='canvas2d'&&row.count===row.copies*overview.count&&row.edges>0&&row.results.every(v=>v.fps>0),JSON.stringify(row));
   }
   if(pressure.config.software)assert(!pressure.config.composition.startsWith('enabled'),JSON.stringify(pressure.config));
   await key('0');await delay(345);
   phase('双击只保留节点详情，不进入二级地图');
   await call({op:'double',selector:node('core.image-service')+' .hub-node-ring',ms:540});
   const trace=await view(()=>({title:document.querySelector('.hub-crumb:not([hidden])')?.textContent,nodes:[...document.querySelectorAll('.hub-neuron[data-trace=on]')].map(n=>n.dataset.node),
    opacity:getComputedStyle(document.querySelector('.hub-neuron[data-trace=off]')||document.body).opacity}));
   assert(!trace.title&&!trace.nodes.length&&Number(trace.opacity)===1,JSON.stringify(trace));
   const inside=await picture();
   if(await view(()=>!document.querySelector('#hub-node-card').hidden))await key('Escape');
   await delay(330);assert.deepEqual(await camera(),pose);
   await view(()=>document.querySelector('#hub-view .hub-stage').focus({preventScroll:true}));
   await key('ArrowUp');await delay(160);
   const restored=await inventory();assert.deepEqual(restored,overview);
   phase('从待核对到完成，保留正在读的知识条目');
   await wire.waitFor('图像服务标记',()=>view(()=>document.querySelector('.hub-neuron[data-node="core.image-service"]')?.dataset.order==='等待核对'),4000);
   await call({op:'click',selector:node('hub.knowledge')+' .hub-node-ring',ms:450});
   await wait('#hub-doc-view .hub-brief');
   await wait('.hub-brief .hv-stage');
   const summary=await singleSurface();
   assert(await view(()=>document.querySelector('.hub-brief-links,.hub-scene .hv-stage')&&!document.querySelector('#hub-doc-view h1,.hub-brief-meter,.hub-open-guide')),JSON.stringify(summary));
   const knowledgeBrief=await picture();
   await selectFromMap('kb:INDEX.md');await wait('.hub-reading[data-loaded=true] h1');await singleSurface();
   const reading=()=>view(()=>{
    const card=document.getElementById('hub-node-card'),doc=document.getElementById('hub-doc-view');
    return {name:card.querySelector('h2').textContent,position:card.style.transform,scroll:doc.scrollTop,sample:doc.textContent.slice(0,54),scale:(getComputedStyle(card).scale==='none'?'1':getComputedStyle(card).scale),raf:document.querySelector('.hub-volume').dataset.rafRunning};
   });
   await view(()=>{document.getElementById('hub-doc-view').scrollTop=85;});
   const before=await reading();
   const recovery=await neural.fallbackWhileReading({home,picture});
   assert.deepEqual(await reading(),before);
   const activity=await order.finish();await delay(290);
   const after=await reading();
   assert.equal(after.raf,'false');assert.equal(Number(after.scale),1);assert.deepEqual(after,before);assert.deepEqual(await camera(),pose);
   assert(await view(()=>document.querySelector('.hub-neuron[data-node="core.image-service"]').dataset.order==='已完成'));
   const unchanged=await picture();
   await key('Escape');await delay(320);await reset();
   phase('服务只有回执时，不能把画布和原图标为通过');
   await call({op:'click',selector:node('core.image-service')+' .hub-node-ring',ms:410});
   await wait('.hub-brief .hv-delivery[data-stage="receipt"]');
   const delivery=await view(()=>{
    const path=document.querySelector('.hub-brief .hv-delivery');
    return {badge:document.querySelector('#hub-orders')?.dataset.status,steps:path.children.length,verified:path.querySelectorAll('[data-tone=good]').length,
     overflow:path.scrollWidth-path.clientWidth,showsUnknown:path.innerText.includes('原图未核')};
   });
   assert(delivery.badge==='等待核对'&&delivery.steps===3&&delivery.verified===0&&delivery.overflow<=1&&delivery.showsUnknown,JSON.stringify(delivery));
   delivery.shot=await picture();
   await key('Escape');await delay(320);await reset();
   const opened=['inventory','idle'].includes(auditMode)?await audit().inventory({view,phase,picture}):undefined;
   return {overview,native,opened,delivery,outside,knowledgeBrief,marker,picking,display,preview,midpoint,trace,inside,restored,reading:after,unchanged,activity,recovery,pressure,snapshot};
  });
  // AI-CHECK: center.map | function | high
  await check('center.map',async phase=>{
   phase('检查全景、区域菜单与详情卡');
   await call({op:'wait',selector:'#hub-view .hub-network .hub-node-ring',index:0,ms:35000});
   assert(await view(()=>document.querySelectorAll('#hub-view .hub-network .hub-node-ring').length>30&&document.querySelectorAll('#hub-view .hub-network path.hub-synapse').length>0));
   assert.equal(await view(()=>!!document.getElementById('hub-drill-hud')||!!document.getElementById('hub-top-overlay')),false);
   const showTools=()=>call({op:'hover',...corner,ms:260});
   const corner=await view(()=>({x:innerWidth-7,y:innerHeight-7}));
   await showTools();
   const controls=await view(()=>[...document.querySelectorAll('#hub-view :is(button,select,input,a,summary)')]
    .filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))
    .map(el=>el.matches('select.glass-select-native + button.glass-select')?el.previousElementSibling.id:el.dataset.edition||el.dataset.wall||el.id).sort());
   assert.deepEqual(controls,['blur','hub-zoom-fit','hub-zoom-minus','hub-zoom-plus','veil'],'中枢全景只保留原右下画布工具');
   assert(await view(()=>!document.querySelector('#city-find,.hub-tooltip,#hub-vitals,#hub-cluster-nodes,#hub-cluster-links,.hub-neuron[data-group=true]')));
   assert(await view(()=>!document.querySelector('.hub-orientation,.hub-navigation-hint')),'底栏与键盘操作提示条必须彻底移除');
   const single=await view(()=>({maps:document.querySelectorAll('#hub-view .hub-network').length,
    filter:!!document.getElementById('hub-edition-filter'),
    retired:!!document.querySelector('.hub-neuron[data-node="runtime.user"],.hub-neuron[data-node^="updates."],#hub-shared'),
    shared:document.querySelectorAll('.hub-neuron[data-node="os.home"]').length,
    browser:!!document.querySelector('.hub-neuron[data-node="browser.entry"]')}));
   assert.deepEqual(single,{maps:1,filter:false,retired:false,shared:1,browser:true});
   assert.deepEqual(require('./network.json').editions.map(recipe=>recipe.id),['research']);
   assert.equal(await view(()=>!!document.querySelector('#hub-local-llm-btn,#hub-sub-rail,.hub-neuron[data-node="hub.subconscious"]')),false);
   assert(await view(()=>!document.querySelector('#hub-record,.hub-record,.hub-neuron[data-node="hub.consensus"]')),'不再单设记录入口');
   assert.equal(await view(()=>getComputedStyle(document.querySelector('#hub-view .hub-stage')).backgroundImage),'none','无限画布背景网点必须已移除');
   const record=node('kb:共识/07-协同记录与执行依据.md')+' .hub-node-ring';
   await wait(record);await call({op:'hover',selector:record,ms:275});
   assert(await view(()=>!document.querySelector('.hub-neuron[data-rel],#hub-node-card:not([hidden])')));
   await call({op:'click',selector:record,ms:360});
   await wait('.hub-page-cover');await wait('.hub-reading[data-loaded=true]');await singleSurface();
   const recordState=()=>view(()=>{
    const doc=document.getElementById('hub-doc-view');
    return {visible:doc?.checkVisibility(),preview:doc?.textContent.slice(0,95),length:doc?.textContent.length,
      words:['公共工具','服务器管理','Eyra','会话','工位','浏览器'].filter(word=>doc?.textContent.includes(word)),
      edit:!document.getElementById('hub-md-toggle'),save:!document.getElementById('hub-doc-save'),
      title:document.querySelector('.hub-card-name')?.textContent};
   });
   await wire.waitFor('从开发知识库进入协同记录，沿用同一份只读协约',async()=>{
    const s=await recordState();return s.visible&&s.words.length===6&&s.edit&&s.save;
   },5000).catch(async error=>{await picture();throw Error(error.message+' '+JSON.stringify(await recordState()));});
   const recordShot=await picture();
   await key('Escape');await reset();
   await selectFromMap('kb:INDEX.md');await wait('.hub-reading[data-loaded=true] h1');
   const indexState=await singleSurface();
   assert(await view(()=>document.querySelector('.hub-reading h1').textContent.includes('知识索引')));
   const knowledgeShot=await picture();
   await key('Escape');await reset();
   await selectFromMap('kb:共识/03-模块共识矩阵.md');await wait('.hub-reading[data-loaded=true] h1');
   assert(await view(()=>document.querySelector('.hub-reading h1').textContent.includes('模块共识矩阵')&&
    document.querySelectorAll('.hub-reading tbody tr').length===12));
   await singleSurface();
   await key('Escape');
   await wire.waitFor('一次退出回到主板',()=>view(()=>document.getElementById('hub-node-card').hidden),3000);
   await reset();assert(await view(()=>!document.getElementById('hub-record')));
   phase('中枢地图保持只读，顶栏可操作 Nova 会话模型和用量');
   await showTools();
   const glance=await view(()=>({
    chrome:document.querySelectorAll('.hub-observation,#hub-find,.city-find').length,
    model:(()=>{
     const button=document.querySelector('#model-display');
     if(!button?.checkVisibility()||button.disabled)return false;
     const r=button.getBoundingClientRect();
     return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })(),search:document.querySelector('#city-search').hidden,
    usage:!!document.querySelector('#usage-anchor')?.checkVisibility(),ticker:!!document.querySelector('#usage-current')?.checkVisibility(),
    nodes:document.querySelectorAll('.hub-neuron').length
   }));
   assert(!glance.chrome&&glance.model&&!glance.ticker&&glance.usage&&glance.search&&glance.nodes>100,JSON.stringify(glance));
   glance.shot=await picture();
   glance.menus=await require('./menu-check.cjs').center({wire,home,call,picture,size});
   const base=await view(()=>{
    const fakeHealthyImpulses=document.querySelectorAll('#hub-view .hub-impulse:not([data-status=fail]):not([data-status=broken])').length;
    const tel=window[Symbol.for('aieyra.hub.telemetry')];
    tel?.emit('os.home','eyra.chat-column','stream');
    const sigCanvas=document.querySelector('#hub-view .hub-volume');
    const realPulses=Number(sigCanvas?.dataset.activePulses||0);
    const realRipples=Number(sigCanvas?.dataset.activeRipples||0);
    const activeEdges=document.querySelectorAll('#hub-view .hub-synapse[data-active=true]').length;
    const activeNodes=document.querySelectorAll('#hub-view .hub-neuron[data-active=true]').length;
    // Zero-flicker guarantee: NO Hub text element may carry any CSS transition or animation.
    const textEls=[...document.querySelectorAll('#hub-view .hub-node-label')];
    const animatedTexts=textEls.filter(el=>{
     const cs=getComputedStyle(el);
     const trDur=cs.transitionDuration.split(',').some(d=>parseFloat(d)>0);
     const anName=cs.animationName&&cs.animationName!=='none';
     return trDur||anName;
    }).length;
    const selfGovNodes=['hub.desktop-host','hub.visualizers','hub.library-preview','hub.live','ui.chat-stream'].every(id=>!!document.querySelector(`#hub-view .hub-neuron[data-node="${id}"]`));
    const defaultLod=document.querySelector('#hub-view .hub-network')?.dataset.lod;
    const retired=document.querySelectorAll('#hub-lens,.hub-zone-fence,.hub-zone-badge,.hub-macro-hub,.hub-os-orb,.hub-layer-depth').length;
    const regionIDs=[...document.querySelectorAll('#hub-view .hub-region')].map(el=>el.dataset.zone).sort();
    const regions=regionIDs.length;
    const regionRoots=[...document.querySelectorAll('#hub-view .hub-neuron[data-region]')];
    const regionChecks=regionRoots.map(el=>{
     const zone=el.dataset.zone,id=el.dataset.node,r=Number(el.querySelector('.hub-node-ring')?.getAttribute('width')||0)/2;
     const members=[...document.querySelectorAll(`#hub-view .hub-neuron[data-zone="${zone}"]`)].filter(m=>m!==el);
     const linked=members.every(m=>document.querySelector(`#hub-view path.hub-synapse[data-from="${id}"][data-to="${m.dataset.node}"],#hub-view path.hub-synapse[data-from="${m.dataset.node}"][data-to="${id}"]`));
     const pt=node=>{const m=(node.getAttribute('transform')||'').match(/translate\(([-\d.]+)\s+([-\d.]+)\)/);return m?{x:+m[1],y:+m[2]}:null;};
     const rp=pt(el),mps=members.map(pt).filter(Boolean);
     const box=mps.length?{minX:Math.min(...mps.map(p=>p.x)),maxX:Math.max(...mps.map(p=>p.x)),minY:Math.min(...mps.map(p=>p.y)),maxY:Math.max(...mps.map(p=>p.y))}:null;
     const centered=!box||mps.length<3||(rp.x>=box.minX-1&&rp.x<=box.maxX+1&&rp.y>=box.minY-1&&rp.y<=box.maxY+1);
     return {zone,id,r,members:members.length,linked,centered};
    });
    const libR=Number(document.querySelector('#hub-view .hub-neuron[data-node="hub.library"] .hub-node-ring')?.getAttribute('width')||0)/2;
    const kbR=Number(document.querySelector('#hub-view .hub-neuron[data-node="hub.knowledge"] .hub-node-ring')?.getAttribute('width')||0)/2;
    const leafRadii=[...document.querySelectorAll('#hub-view .hub-neuron:not([data-region],[data-heart],[data-node="hub.growth"]) .hub-node-ring')].map(c=>Number(c.getAttribute('width')||0)/2);
    const growthR=Number(document.querySelector('[data-node="hub.growth"] .hub-node-ring').getAttribute('width'))/2;
    const sizeHierarchy=growthR>libR&&regionChecks.every(item=>item.r===libR)&&libR===kbR&&kbR>2*Math.max(...leafRadii)&&Math.max(...leafRadii)>Math.min(...leafRadii);
    const noRegionHeader=!document.querySelector('#hub-view .hub-region-header');
    const groupNodes=document.querySelectorAll('#hub-view .hub-neuron[data-group=true]').length;
    const domains=(document.querySelector('#hub-view .hub-stage').aieyraCity?.books||[]).filter(id=>id.startsWith('domain.')).length;
    const zones=regions;
    const codeCity=document.querySelector('#hub-view .hub-stage').aieyraCity?.codeCity;
    const context=sigCanvas.getContext('2d');
    const volume=!!context&&!context.isContextLost()&&sigCanvas.checkVisibility()&&sigCanvas.dataset.cells===String(document.querySelectorAll('#hub-view .hub-neuron').length)&&
     sigCanvas.dataset.fibres===String(document.querySelectorAll('#hub-view .hub-edges .hub-synapse').length)&&
     Number(sigCanvas.dataset.codeBuildings)>=100&&Number(sigCanvas.dataset.codeStreets)>=100&&
     !document.querySelector('.hub-orbit-track,.hub-edge-canvas');
    const edgeCount=document.querySelectorAll('#hub-view path.hub-synapse').length;
    return {fakeHealthyImpulses,realPulses,realRipples,activeEdges,activeNodes,animatedTexts,textCount:textEls.length,selfGovNodes,defaultLod,retired,regions,regionIDs,rootIDs:regionChecks.map(r=>r.zone).sort(),regionRootCount:regionRoots.length,allRegionsLinked:regionChecks.every(x=>x.linked),allRegionsCentered:regionChecks.every(x=>x.centered),libR,kbR,leafRange:[Math.min(...leafRadii),Math.max(...leafRadii)],sizeHierarchy,noRegionHeader,groupNodes,domains,zones,codeCity,volume,edgeCount,noHeaderTime:!document.querySelector('#hub-view time')};
   });
   const expectedZones=require('./network.json').zones.map(z=>z.id).sort();
   assert.deepEqual(base.regionIDs,expectedZones,'图上区域与当前模块登记不符');
   assert.deepEqual(base.rootIDs,expectedZones,'每个区域应只有一个主节点');
   assert(base.fakeHealthyImpulses===0&&base.realPulses>=1&&base.realRipples>=1&&base.activeEdges>=1&&base.activeNodes>=1&&base.animatedTexts===0&&base.textCount>20&&base.selfGovNodes&&base.defaultLod==='detail'&&!base.retired&&base.regions===expectedZones.length&&base.regionRootCount===expectedZones.length&&base.allRegionsLinked&&base.allRegionsCentered&&base.sizeHierarchy&&base.noRegionHeader&&base.groupNodes===0&&base.domains===2&&base.zones===expectedZones.length&&base.volume&&base.edgeCount>=55&&base.noHeaderTime,JSON.stringify(base));
   const arc=await view(()=>{
    const track=document.querySelector('.hub-live-links [data-from="os.home"][data-to="eyra.chat-column"]');
    return {d:track?.querySelector('.hub-arc-base')?.getAttribute('d'),tracked:track?.hasAttribute('data-tracked'),
     duplicate:!!track?.querySelector('.hub-arc-beam'),overlay:document.querySelector('.hub-signal-plane')?.checkVisibility()};
   });
   assert(arc.tracked&&arc.d?.includes('C')&&arc.overlay&&!arc.duplicate,JSON.stringify(arc));
   const signalShot=await picture();
   const settledSignal=await wire.waitFor('信号结束后画布自动停绘',()=>view(()=>{
    const c=document.querySelector('#hub-view .hub-volume');
    return c?.dataset.rafRunning==='false'&&!Number(c.dataset.activePulses)&&!Number(c.dataset.activeRipples)&&
     {frame:+c.dataset.frame,visible:c.checkVisibility(),rafRunning:'false',activePulses:0};
   }),3000);
   await delay(130);
   const edgeLayer=await view(()=>{
    const canvas=document.querySelector('.hub-volume'),context=canvas.getContext('2d');
    return {frame:+canvas.dataset.frame,visible:canvas.checkVisibility(),base:+canvas.dataset.baseFrame,
     error:!context||context.isContextLost(),svg:getComputedStyle(document.querySelector('.hub-edges')).display!=='none'};
   });
   assert(edgeLayer.visible&&!edgeLayer.svg&&edgeLayer.base>0&&!edgeLayer.error&&
    edgeLayer.frame>0&&edgeLayer.frame===settledSignal.frame,JSON.stringify({edgeLayer,settledSignal}));
   await view(()=>window[Symbol.for('aieyra.hub.telemetry')].emit('os.home','eyra.chat-column','stream','隔离场景后续事件'));
   await wire.waitFor('静止后新事件重新唤醒动效',()=>view(()=>Number(document.querySelector('.hub-volume').dataset.activePulses)>0),1400);
   await wire.waitFor('后续事件播放后停止绘制',()=>view(()=>document.querySelector('.hub-volume').dataset.rafRunning==='false'),3500);
   const library='#hub-view .hub-neuron[data-node="hub.library"] .hub-node-ring';
   const idleMap=()=>view(()=>{
    const canvas=document.querySelector('.hub-volume'),svg=document.querySelector('.hub-network');
    return {selected:canvas.dataset.selection,focus:!!svg.dataset.focus,frame:canvas.dataset.frame,
     pulses:canvas.dataset.activePulses,branch:!!svg.dataset.branch,card:!document.getElementById('hub-node-card').hidden};
   });
   const tip=await idleMap();
   assert(!tip.selected&&!tip.focus&&!tip.branch&&!tip.card,JSON.stringify(tip));
   await call({op:'hover',selector:library,ms:170});
   assert.deepEqual(await idleMap(),tip,'经过芯片不产生重绘、高亮、脉冲或浮窗');
   for(const [x,y] of [[.21,.66],[.65,.29],[.96,.06]]){
    await call({op:'hover',...await stagePoint(x,y),ms:120});
    assert.deepEqual(await idleMap(),tip);
   }
   // Capturing may itself take longer than the dwell interval on a busy GPU.
   const hoverShot=await picture();
   const shot=await picture();
   const centerPoint=await stagePoint();
   await scroll(320,centerPoint);await delay(230);
   const spatial=await camera();
   assert(spatial.zoom<.7&&spatial.lod==='detail','工程图拉远仍保留可调查的节点');
   await key('0');await delay(330);
   assert.equal((await camera()).zoom,1);
   const chooseStation=async id=>{
    await view(value=>{
     const api=document.querySelector('#hub-view .hub-stage').aieyraCity;
     if(api.books.includes(value))api.inspectBook(value);
     else api.visitStation(value);
    },id);
    await delay(420);
   };
   await chooseStation('dev.library');
   const station=await wire.waitFor('基建库已经聚焦并完成放大',async()=>{
    const pose=await camera();
    return pose.zoom>1&&await view(()=>document.querySelector('.hub-region[data-current]')?.dataset.zone==='dev.library')&&pose;
   },5500);
   await call({op:'click',selector:library,ms:420});
   await wait('.hub-scene .hv-stage');
   await singleSurface();
   const shelf=await view(()=>{
    const report=document.querySelector('#hub-doc-view .hub-material-report[data-shelf=ui]');
    const demos=[...report.querySelectorAll('.hub-shelf-demo')];
    return {samples:demos.map(el=>el.dataset.sample).sort(),inert:demos.every(el=>el.inert),
     motion:report.querySelectorAll('.hub-shelf-motion .hub-shelf-row').length,
     visible:report.checkVisibility()&&!!report.querySelector('.hub-shelf-total')?.innerText,
     extra:!!document.querySelector('.hub-open-guide,.hub-shelf-help')};
   });
   assert.deepEqual(shelf.samples,require('./知识库/素材库/registry.json').components.map(c=>c.id).sort());
   assert(shelf.visible&&shelf.inert&&!shelf.extra&&shelf.motion===await view(()=>document.querySelectorAll('.hub-neuron[data-kind="motion-sample"]').length)&&shelf.motion>0,JSON.stringify(shelf));
   const stationShot=await picture();
   const resized=await view(()=>{
    const c=document.getElementById('hub-node-card'),grip=c.querySelector('.canvas-resize');
    const width=c.offsetWidth,press=key=>grip.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
    press('ArrowLeft');const delta=c.offsetWidth-width;press('Home');
    const source=document.querySelector('.hub-neuron[data-node="hub.library"]');
    return {delta,restored:Math.abs(c.offsetWidth-width)<=1,
     tint:source.style.getPropertyValue('--node-accent')===c.style.getPropertyValue('--hub-card-accent')};
   });
   assert(resized.delta<0&&resized.restored&&resized.tint,JSON.stringify(resized));
   await click('#hub-back-fab');await delay(350);assert.deepEqual(await camera(),station);
   await key('Escape');await delay(350);assert.equal((await camera()).zoom,1);
   const idle=await view(()=>[...document.querySelector('.hub-stage').getAnimations({subtree:true})]
    .filter(a=>a.effect?.getTiming().iterations===Infinity).length);
   assert.equal(idle,0,'空闲画布仍在循环播放');
   await chooseStation('os.root');
   const masterShot=await picture();
   const osMasterOk=await wire.waitFor('区域菜单打开 Aieyra OS 总纲展板',()=>view(()=>{
    const card=document.getElementById('hub-node-card');
    const title=card?.querySelector('.hub-card-name')?.textContent||'';
    const docText=document.getElementById('hub-doc-view')?.textContent||'';
    const scene=card?.querySelector('.hub-scene [data-scene=overview]');
    return card?.checkVisibility()&&title==='Aieyra OS'&&scene?.checkVisibility()&&scene.querySelectorAll('.hv-kpi').length===3&&
     docText.length>0&&{title,docLen:docText.length};
   }),3000);
   assert(osMasterOk);await singleSurface();
   await call({op:'click',selector:'#hub-back-fab',ms:260});
   await reset();
   await call({op:'click',selector:'#hub-view .hub-neuron[data-node="hub.library"] .hub-node-ring',ms:520});
   await wait('.hub-scene .hv-stage');await singleSurface();
   const focusedCard=await wire.waitFor('中枢单框显示概览和关联',()=>view(()=>{
    const card=document.getElementById('hub-node-card');
    const zoom=Number(document.querySelector('#hub-view .hub-network')?.dataset.zoom||1);
    const docView=document.getElementById('hub-doc-view');
    const docText=docView?.textContent||'';
    const panes=[...document.querySelectorAll('#hub-node-card .hub-glass-box')].filter(el=>el.checkVisibility());
    const backFab=document.getElementById('hub-back-fab');
    const hasFacts=!!docView.querySelector('.hub-scene .hv-stage')&&!/改动待验|共用元件|个分类/.test(card.innerText);
    const nodeBox=document.querySelector('#hub-view .hub-neuron[data-node="hub.library"] .hub-node-ring')?.getBoundingClientRect();
    const cardBox=card?.getBoundingClientRect();
    const head=card.querySelector('.hub-block-head'),area=panes[0]?.getBoundingClientRect();
    const stats=[...head.querySelectorAll('.hub-stat')].filter(s=>s.checkVisibility());
    const titleRect=head.querySelector('h2').getBoundingClientRect();
    const unified=panes.length===1&&panes[0].contains(docView)&&head.contains(document.querySelector('#hub-score-ring'))&&
     head.scrollWidth<=head.clientWidth+1&&stats.every(s=>s.getAttribute('aria-label'))&&
     docView.getBoundingClientRect().width>area.width*.85&&!card.querySelector('.hub-node-visual,.hub-card-summary,.hub-card-runtime');
    const screenPanel=card?.parentElement?.classList.contains('hub-stage')===true&&getComputedStyle(card).scale==='none'&&!card.closest('.hub-world');
    const stageBox=card.closest('.hub-stage').getBoundingClientRect();
    const direction=card.dataset.direction;
    const roomLeft=nodeBox.left-stageBox.left,roomRight=stageBox.right-nodeBox.right;
    const besideNode=direction==='right'?roomRight>=roomLeft-2&&cardBox.left>nodeBox.right:
     direction==='left'&&roomLeft>=roomRight-2&&cardBox.right<nodeBox.left;
    const libNode=document.querySelector('#hub-view .hub-neuron[data-node="hub.library"]');
    const libFocusOutline=libNode?getComputedStyle(libNode).outlineStyle:'';
    if(!card||card.hidden||!docText.trim()||panes.length!==1)return false;
    return {title:card.querySelector('.hub-card-name')?.textContent,zoom,screenPanel,panes:panes.length,hasFacts,unified,direction,besideNode,noBoxOutline:libFocusOutline==='none',hasBackFab:backFab.checkVisibility()};
   }),3500);
   assert(focusedCard.panes===1&&focusedCard.screenPanel&&focusedCard.hasBackFab&&focusedCard.hasFacts&&focusedCard.unified&&focusedCard.besideNode&&focusedCard.noBoxOutline,JSON.stringify(focusedCard));
   const detailShot=await picture();
   await call({op:'hover',selector:'.hub-brief',ms:130});
   assert(await view(()=>!document.querySelector('.hub-metric-hint:not([hidden])')&&!document.getElementById('hub-score-ring').matches('button,[role=button]')));
   const metricShot=await picture();
   phase('快速切换三十次，确认只有一张详情卡');
   const switches=await view(async()=>{
    const names=['browser.entry','hub.library','hub.knowledge'];
    const timings=[];
    for(let i=0;i<30;i++){
     const id=names[i%names.length],node=document.querySelector('.hub-neuron[data-node="'+id+'"]');
     if(!node)throw Error('节点缺失 '+id);
     const start=performance.now();
     node.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
     await new Promise(requestAnimationFrame);
     if(document.querySelectorAll('#hub-node-card .hub-node-detail').length!==1||
        document.querySelector('#hub-node-name').textContent!==node.getAttribute('aria-label'))throw Error('单框未跟随节点 '+id);
     timings.push(Math.round(performance.now()-start));
    }
    return timings;
   });
   assert.equal(switches.length,30);
   phase('Nova 的重复定位保持已展开节点，尊重用户视野');
   const held=await view(()=>{
    const stage=document.querySelector('.hub-stage'),card=document.querySelector('#hub-node-card');
    const id=stage.querySelector('.hub-volume').dataset.selection;
    const hint=detail=>document.dispatchEvent(new CustomEvent('hub:board-hint',{detail}));
    const test=()=>{
     if(!id||card.hidden||card.inert||stage.querySelector('.hub-volume').dataset.selection!==id)throw Error('定位消息打断当前阅读');
    };
    test();
    hint({action:'open_node',node_ids:[id],origin:'user_click'});test();
    hint({action:'reset',auto_focus:false});test();
    hint({action:'open_node',auto_focus:false,node_ids:['core.rpc']});test();
    return {id,stable:true};
   });
   phase('长文档在切换节点后保持只读，正文可再次查看');
   const selectDocument=async id=>{
    await view(id=>{
     const el=document.querySelector('.hub-neuron[data-node="'+id+'"]');
     el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    },id);
    if(id.startsWith('kb:'))await wait('.hub-reading[data-loaded=true] h1');
    else await wait('.hub-scene .hv-stage');
    await wire.waitFor('节点正文 '+id,()=>view(id=>{
     const card=document.querySelector('#hub-node-card'),body=document.querySelector('#hub-doc-view');
     return document.querySelector('.hub-volume').dataset.selection===id&&!card.hidden&&!card.inert&&
      !body.hidden&&(id.startsWith('kb:')?body.querySelector('.hub-reading')?.innerText.trim().length>24:
       !!body.querySelector('.hv-stage[data-scene="program"]')?.checkVisibility()&&!!body.innerText.trim());
    },id),3500);
   };
   await selectDocument('kb:INDEX.md');
   const readDoc=()=>view(()=>{
    const body=document.getElementById('hub-doc-view');
    return {title:body.querySelector('h1')?.textContent,length:body.textContent.length,
     canEdit:body.isContentEditable||!!document.querySelector('#hub-md-toggle,#hub-doc-editor,#hub-doc-save,#hub-node-card textarea')};
   });
   const readOnlyDocument=await readDoc();
   assert(!readOnlyDocument.canEdit&&readOnlyDocument.length>24);
   await selectDocument('browser.entry');
   assert.equal((await readDoc()).canEdit,false);
   await selectDocument('kb:INDEX.md');
   assert.deepEqual(await readDoc(),readOnlyDocument);
   await call({op:'wait',selector:'#hub-back-fab',ms:4000});
   await call({op:'click',selector:'#hub-back-fab',ms:220});
   await reset();
   phase('核对小窗口的上下留白，再恢复原始尺寸');
   // Effective viewport of a 1360 × 850 window at 150% application zoom.
   const sizeBefore=owner.getSize(),minBefore=owner.getMinimumSize();
   let smallPanel;
   try{
    owner.setMinimumSize(440,480);
    await call({op:'resize',width:906,height:567});
    await reset();
    await call({op:'click',selector:library,ms:540});
    smallPanel=await view(()=>{
     const box=selector=>document.querySelector(selector).getBoundingClientRect();
     const card=box('#hub-node-card .hub-glass-box');
     return {width:innerWidth,height:innerHeight,visible:card.width>0&&card.height>0,
      upperGap:Math.round(card.top-box('#hub-view').top),
      lowerGap:Math.round(box('#hub-view').bottom-card.bottom)};
    });
    assert(smallPanel.visible&&smallPanel.height<600&&smallPanel.upperGap>=5&&smallPanel.lowerGap>=5,JSON.stringify(smallPanel));
    smallPanel.shot=await picture();
    await call({op:'click',selector:'#hub-back-fab',ms:260});
   }finally{
    owner.setMinimumSize(...minBefore);
    await call({op:'resize',width:sizeBefore[0],height:sizeBefore[1]});
   }
   await reset();
   phase('从主板拆出中枢');
   const detachRes=await wire.bounded('中枢拆窗回执',()=>view(()=>window.aieyra.moduleAction({module:'hub',action:'detach'})),8000);
   assert(detachRes?.ok!==false&&detachRes?.modules?.hub?.detached===true,'中枢拆出独立窗口失败：'+JSON.stringify(detachRes));
   phase('核对主窗隐藏已拆出的中枢入口');
   await wire.waitFor('中枢拆出后主顶栏隐藏 #dock-hub',()=>view(()=>document.getElementById('dock-hub')?.hidden===true),3500);
   phase('核对拆窗回执对应的独立主板和节点');
   const detachedHubSurface=await wire.waitFor('中枢独立窗口内容已加载节点',async()=>{
    const wc=webContents.fromId(detachRes.modules.hub.web_contents_id);
    if(!wc||wc.isDestroyed()||wc.isLoadingMainFrame()||!wc.getURL().includes('hub-window.html'))return false;
    const n=await wire.bounded('独立主板节点',()=>wire.evaluate(wc,()=>{
     return document.querySelectorAll('#hub-view .hub-network .hub-node-ring').length;
    }),4000);
    return n>30&&{id:wc.id,nodes:n};
   },8000);
   phase('放回中枢并核对主窗回执');
   const dockRes=await wire.bounded('中枢放回回执',()=>view(()=>window.aieyra.moduleAction({module:'hub',action:'dock'})),8000);
   assert(dockRes?.ok!==false&&dockRes?.modules?.hub?.detached===false,'中枢放回 OS 失败：'+JSON.stringify(dockRes));
   phase('复核顶栏入口与来源会话');
   await wire.waitFor('中枢放回后恢复顶栏 #dock-hub',()=>view(()=>document.getElementById('dock-hub')?.hidden===false),3500);
   await waitView('conversation-view');
   assert.equal(await view(()=>document.body.dataset.conversationId),sample.sessions[0].id);
   await view(()=>{document.getElementById('dock-hub')?.focus();});
   return {shot,single,recordShot,knowledgeShot,indexState,stationShot,shelf,masterShot,osMasterOk,detailShot,metricShot,hoverShot,signalShot,smallPanel,nodeSwitchFrameMs:switches,held,glance,readOnlyDocument,focusedCard,detachedHubSurface,base,tip,station,readOnly:true,resumed:sample.sessions[0].id};
  });
  // AI-CHECK: center.city | function | high
  await check('center.city',async phase=>{
   await click('#dock-hub');await waitView('hub-view');await wait(node('hub.library')+' .hub-node-ring');await reset();
   phase('核对每个登记元件、全量源码和各区中心封装');
   const inventory=await view(()=>{
    const stage=document.querySelector('.hub-stage'),city=stage.aieyraCity.codeCity;
    const forms=[...stage.querySelectorAll('.hub-neuron[data-region]')].map(el=>el.dataset.form);
    return {...city,forms};
   });
   const city=require('./code-city.json');
   assert.equal(inventory.components,require('./知识库/素材库/registry.json').components.length);
   assert.equal(inventory.buildings,city.totalFiles);
   assert.equal(inventory.bridges,city.bridges.length);
   assert.equal(new Set(inventory.forms).size,require('./network.json').zones.length);
   assert(inventory.forms.includes('dev.functions')&&inventory.forms.includes('dev.library'));
   phase('停留半秒查看开发区直连，移开立即清理');
   const libTarget='#hub-view .hub-neuron[data-node="hub.library"] .hub-node-ring';
   await call({op:'hover',...await stagePoint(.06,.08),ms:50});
   for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'F',modifiers:['control']});
   await wait('#city-search input');
   assert(await view(()=>document.activeElement===document.querySelector('#city-search input')&&!document.querySelector('.city-find')));
   await key('Escape');
   await wire.waitFor('退出快捷查找后恢复画布焦点',()=>view(()=>document.querySelector('#city-search').hidden&&
    document.activeElement===document.querySelector('.hub-stage')),1500);
   const hoverStart=performance.now();
   await call({op:'hover',selector:libTarget,ms:170});
   const peek=()=>view(()=>{
    const el=document.querySelector('#hub-view .hub-readout');
    return {key:el.dataset.target||'',hidden:el.hidden,name:el.querySelector('h2').textContent,
     frame:document.querySelector('.hub-volume').dataset.baseFrame,
     passThrough:getComputedStyle(el).pointerEvents==='none',
     inBounds:el.getBoundingClientRect().right<=innerWidth&&el.getBoundingClientRect().bottom<=innerHeight,
     sample:el.querySelector('[data-component]')?.dataset.component||'',
     paths:document.querySelectorAll('.hub-probe-links path[data-from][data-to]').length,
     boxes:document.querySelectorAll('.hub-probe-links polygon').length,
     area:document.querySelector('.hub-stage').dataset.glance||'',
     rounded:getComputedStyle(el).borderTopLeftRadius,
     check:el.querySelector('.hub-health')?.textContent,
     graph:el.querySelector('.hub-flow svg')?.getAttribute('aria-label'),
     total:Number(el.querySelector('.hub-flow text')?.textContent),
     directions:[...el.querySelectorAll('.hub-flow b')].map(b=>Number(b.textContent)),
     selection:document.querySelector('.hub-volume').dataset.selection};
   });
   assert((await peek()).hidden);
   await wire.waitFor('左上固定区显示素材库关系',async()=>{const p=await peek();return p.key==='dev.library'&&p.paths>0&&!p.selection;},2100);
   const evidenceState=await peek();
   evidenceState.waitMs=Math.round(performance.now()-hoverStart);
   assert(evidenceState.inBounds&&evidenceState.passThrough&&!evidenceState.boxes&&evidenceState.rounded==='9px'&&evidenceState.graph&&evidenceState.total>0&&
    evidenceState.directions.reduce((a,b)=>a+b,0)===evidenceState.total&&evidenceState.waitMs>=490,JSON.stringify(evidenceState));
   const glance=await picture();
   await call({op:'hover',selector:'.hub-neuron[data-heart] .hub-node-ring',ms:665});
   const sensePeek=await wire.waitFor('感知悬停只显示重点，沿用同一组图标',()=>view(()=>{
    const panel=document.querySelector('.hub-readout[data-view=moments]'),rows=[...panel?.querySelectorAll('.hub-moment')||[]];
    return panel&&!panel.hidden&&rows.length>0&&rows.length<=3&&rows.every(row=>row.querySelector('svg')&&row.querySelector('dd')?.innerText.length)
      &&panel.scrollWidth<=panel.clientWidth+1&&panel.querySelector('.hub-flow').hidden&&{domains:rows.map(n=>n.dataset.id),length:panel.innerText.length};
   }),3000);
   sensePeek.shot=await picture();
   await call({op:'hover',...await stagePoint(.075,.065),ms:100});
   assert((await peek()).hidden&&!(await peek()).area);
   phase('核对右下五键与缩放复位');
   await call({op:'hover',...await view(()=>({x:innerWidth-7,y:innerHeight-7})),ms:280});
   const tools=await view(()=>[...document.querySelectorAll('.hub-zoom button')].map(n=>{
    const b=n.getBoundingClientRect();
    return {id:n.id,visible:n.checkVisibility()&&b.x>innerWidth/2&&b.bottom<innerHeight&&b.top>innerHeight/2&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')===n};
   }));
   assert(tools.length===5&&tools.every(t=>t.visible),JSON.stringify(tools));
   await call({op:'click',selector:'#hub-zoom-plus',ms:240});
   assert((await camera()).zoom>1);
   await call({op:'click',selector:'#hub-zoom-minus',ms:220});
   assert.equal((await camera()).zoom,1);
   await call({op:'click',selector:'#hub-zoom-fit',ms:270});
   phase('搜索工作区接口，从桌面字面引用打开真实分发与目录行');
   for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'F',modifiers:['control']});
   const field='#city-search input';
   const rpc=city.workspaceRPC.find(r=>r.name==='workspace.conversation');
   const caller=rpc.mentions.find(r=>r.file.endsWith('/host/main.cjs'));
   await wait(field);await call({op:'type',selector:field,text:rpc.name});
   const rpcResult='.city-result[data-city-id="code:'+caller.file+'"]';
   await wait(rpcResult);await click(rpcResult);
   const readLine=ref=>wire.waitFor('只读定位 '+ref.file+' L'+ref.line,async()=>{
    const found=await view(()=>{
     const line=document.querySelector('.city-source [data-current]');
     if(!line||document.querySelector('#hub-node-card').hidden)return false;
     return {id:document.querySelector('.hub-volume').dataset.selection,line:Number(line.dataset.line)};
    });
    return found.id==='code:'+ref.file&&found.line===ref.line&&found;
   },5000);
   const rpcSource={caller:await readLine(caller)};
   for(const [label,kind] of [['分发','dispatch'],['登记','catalog']]){
    const ref=rpc[kind];
    const item=await view(([label,ref])=>[...document.querySelectorAll('#hub-doc-view [data-relation="'+label+'"] .city-symbol')].find(e=>(e.dataset.tip||e.title)===ref.file+' L'+ref.line)?.textContent,[label,ref]);
    assert(item?.includes(rpc.name),String(item));rpcSource[kind]={id:'code:'+ref.file,line:ref.line};
    await singleSurface();
   }
   rpcSource.shot=await picture();
   await key('Escape');await delay(360);
   phase('搜索元件，区分素材库登记、具名导入和静态入口');
   for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'F',modifiers:['control']});
   await wait(field);await call({op:'type',selector:field,text:'box.dialog'});
   const modalResult='.city-result[data-city-id="lib:comp:box.dialog"]';
   await wait(modalResult);
   await call({op:'hover',selector:modalResult,ms:660});
   await wire.waitFor('弹窗样件仅在预览框内显示，搜索框保留焦点',()=>view(()=>{
    const modal=document.querySelector('.hub-readout [data-component="box.dialog"] .hv-dialog');
    const bg=getComputedStyle(document.querySelector('#city-search')).backgroundColor;
    return modal?.checkVisibility({opacityProperty:true,visibilityProperty:true})&&getComputedStyle(modal).opacity==='1'&&
     bg!=='rgba(0, 0, 0, 0)'&&modal.getBoundingClientRect().height>60&&!modal.open&&!!modal.closest('[inert]')&&
     document.activeElement===document.querySelector('#city-search input');
   }),2500);
   const popupShot=await picture();
   await key('Escape');await delay(160);
   for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'F',modifiers:['control']});
   await wait(field);await call({op:'type',selector:field,text:'box.infinite-canvas'});
   await wait('.city-result[data-city-id="lib:comp:box.infinite-canvas"]');
   const found=await picture();
   await key('Enter');
   const component=city.components.find(c=>c.key==='box.infinite-canvas');
   const current=()=>view(()=>document.querySelector('.hub-volume').dataset.selection);
   const ready=()=>wire.waitFor('元件入口与引用载入',()=>view(()=>{
    if(document.querySelector('.hub-volume').dataset.selection!=='lib:comp:box.infinite-canvas'||document.querySelector('#hub-node-card').dataset.framing)return false;
    const sections=[...document.querySelectorAll('#hub-doc-view .city-relation-row')];
    if(!document.querySelector('.hub-reading[data-loaded=true]')||sections.length<3)return false;
    return ['引用','登记','入口'].map(key=>sections.find(el=>el.firstChild.textContent===key)?.querySelectorAll('.city-symbol').length);
   }),5000);
   await verifyPreview('box.infinite-canvas');
   await singleSurface();
   const counts=await ready();
   assert.deepEqual(counts.slice(0,3),[component.named.length,component.registered.length,component.entries.length]);
   assert.equal(await current(),component.id);
   const ref=await view(()=>[...document.querySelectorAll('#hub-doc-view [data-relation="引用"] .city-symbol')].map(n=>n.dataset.tip||n.title).find(v=>v.startsWith('中枢/AIDEBUG/map.mjs')));
   assert(ref,ref);
   const detail=await picture();
   phase('引用均为原位文字，单独从地图核对源码');
   await key('Escape');await delay(300);
   for(const type of ['keyDown','keyUp'])home.sendInputEvent({type,keyCode:'F',modifiers:['control']});
   await wait(field);await call({op:'type',selector:field,text:'中枢/AIDEBUG/map.mjs'});
   const mapResult='.city-result[data-city-id="code:中枢/AIDEBUG/map.mjs"]';
   await wait(mapResult);await click(mapResult);
   const source=await wire.waitFor('载入实际源码行',()=>view(()=>{
    const lines=document.querySelectorAll('.city-source pre span');
    const line=document.querySelector('.city-source [data-current]')||lines[0];
    if(!line||lines.length<3||document.querySelector('#hub-md-toggle'))return false;
    const y=lines[2].getBoundingClientRect().y-lines[1].getBoundingClientRect().y;
    return {line:line.dataset.line,y,title:document.querySelector('#hub-node-name').textContent};
   }),4500);
   assert.equal(source.title,'map.mjs');assert(source.y>8);
   const checkCard=()=>view(()=>{
    const card=document.getElementById('hub-node-card'),r=card.getBoundingClientRect(),ratio=devicePixelRatio;
    const onGrid=n=>Math.abs(n*ratio-Math.round(n*ratio))<.04;
    return {ratio,aligned:onGrid(r.left)&&onGrid(r.top),scale:(getComputedStyle(card).scale==='none'?'1':getComputedStyle(card).scale),
     origin:[r.left,r.top],translate:getComputedStyle(card).translate,
     sharp:[card,card.querySelector('.city-source,.hub-reading')].every(el=>{
      const s=getComputedStyle(el);
      return s.transform==='none'&&s.scale==='none'&&s.filter==='none'&&!s.willChange.includes('transform');
     })};
   });
   const clarity=await checkCard();
   assert(clarity.aligned&&clarity.scale==='1'&&clarity.sharp,JSON.stringify(clarity));
   const preview=await picture();
   await singleSurface();
   await key('Escape');await delay(360);await reset();
   // Double-click must never create a nested map, even on a shared component.
   await view(()=>document.querySelector('.hub-neuron[data-node="lib:comp:box.infinite-canvas"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
   await delay(430);
   const tags=await view(()=>[...document.querySelectorAll('.hub-neuron[data-trace=on]')].map(n=>n.dataset.node));
   const contextOpacity=await view(()=>[...document.querySelectorAll('.hub-neuron[data-trace=off]')].slice(0,5).map(n=>Number(getComputedStyle(n).opacity)));
   assert(await view(()=>document.querySelector('#hub-node-card').hidden&&!document.querySelector('.hub-neuron[data-trace],.hub-crumb')));
   assert.deepEqual(tags,[]);assert.deepEqual(contextOpacity,[]);
   const trace=await picture();
   assert.equal((await camera()).zoom,1);
   phase('直接点选平铺的共用元件，核对唯一命中与源码关系');
   const bankTarget=(bank,expanded)=>view(([bank,expanded,available])=>{
    const label='#hub-view .hub-code-district-label[data-bank="'+bank+'"]';
    const texts=document.querySelectorAll(label+(expanded?' g[data-file] text':' g:not([data-file]) text'));
    if(!texts.length||expanded&&texts.length<Math.min(2,available))return false;
    const text=texts[Math.floor(texts.length/2)],r=text.getBoundingClientRect();
    return r.width&&{x:r.x+r.width/2,y:r.y+r.height/2,name:text.getAttribute('aria-label')||text.textContent,caption:text.textContent,count:texts.length};
   },[bank,expanded,city.buildings.filter(file=>file.block===bank).length]);
   const openTarget=async(bank,expanded=false)=>{
    const target=await wire.waitFor('可点选的分区或成员名称',()=>bankTarget(bank,expanded),3200);
    await call({op:'click',x:target.x,y:target.y,ms:expanded?600:470});
    return target;
   };
   const orientation=()=>view(()=>{const s=document.querySelector('#hub-view .hub-stage').dataset;
    return {travel:s.travel};});
   const homeView={...await camera(),...await orientation()};
   const localView=homeView;
   const chip=await view(()=>{
    const list=[...document.querySelectorAll('.hub-neuron[data-kind=lib-comp]')];
    const target=list.find(el=>el.dataset.node==='lib:comp:ctrl.pagination');
    return {name:target.getAttribute('aria-label'),id:target.dataset.node,count:list.length,unique:new Set(list.map(n=>n.dataset.node)).size};
   });
   assert.equal(chip.count,city.components.length);
   assert.equal(chip.unique,chip.count);
   const closeup=await picture();
   const direct=node(chip.id)+' .hub-node-ring';
   await call({op:'hover',selector:direct,ms:670});
   const previewUI=await wire.waitFor('预览同一元件样件',async()=>{const p=await peek();return p.sample&&p.key===chip.id&&p;},3500);
   const sampleShot=await picture();
   await call({op:'click',selector:direct,ms:410});
   assert((await peek()).hidden);
   const selected=await current();
   const item=city.components.find(c=>c.id===selected);
   assert(item&&item.name===chip.name,JSON.stringify({chip,selected}));
   phase('拖动标题栏，核对边界、失焦取消、正文和像素对齐');
   const box=()=>view(()=>{
    const el=document.getElementById('hub-node-card'),r=el.getBoundingClientRect(),head=el.querySelector('h2').getBoundingClientRect();
    const stage=el.closest('.hub-stage').getBoundingClientRect();
    const toolbarTop=document.querySelector('.hub-zoom').getBoundingClientRect().top;
    return {x:Math.round(head.x+head.width/2),y:Math.round(head.y+head.height/2),left:r.left,top:r.top,
     bounded:r.left>=stage.left-1&&r.top>=stage.top-1&&r.bottom<=stage.bottom+1&&r.bottom<=toolbarTop-6&&r.right<=stage.right+1,
     moving:!!el.dataset.moving,placed:!!el.dataset.placed};
   });
   const beforeMove=await box(),beforeCamera=await camera();
   function moveCard(type,base,dx,dy){
    home.sendInputEvent({type,x:base.x+dx,y:base.y+dy,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
   }
   try{
    moveCard('mouseDown',beforeMove,0,0);await delay(40);
    moveCard('mouseMove',beforeMove,-83,-38);await delay(75);
    moveCard('mouseMove',beforeMove,-128,-74);await delay(60);
   }finally{moveCard('mouseUp',beforeMove,-128,-74);}
   await delay(150);
   const afterMove=await box(),dragClarity=await checkCard();
   assert(afterMove.placed&&!afterMove.moving&&afterMove.bounded&&Math.hypot(afterMove.left-beforeMove.left,afterMove.top-beforeMove.top)>24&&dragClarity.sharp&&dragClarity.aligned,JSON.stringify({beforeMove,afterMove,dragClarity}));
   assert.deepEqual(await camera(),beforeCamera);
   assert.equal(await current(),selected);
   try{
    moveCard('mouseDown',afterMove,0,0);await delay(34);
    moveCard('mouseMove',afterMove,70,54);await delay(55);
    assert((await box()).moving);
    await view(()=>{window.dispatchEvent(new Event('blur'));});
    const cancelled=await box();
    assert(!cancelled.moving&&Math.abs(cancelled.left-afterMove.left)<1&&Math.abs(cancelled.top-afterMove.top)<1);
   }finally{moveCard('mouseUp',afterMove,70,54);}
   const dragged=await picture();
   const grip=await stagePoint(.48,.055);
   const turn=(type,delta)=>home.sendInputEvent({type,x:Math.round(grip.x+delta),y:Math.round(grip.y),
    button:'right',clickCount:1,modifiers:type==='mouseUp'?[]:['rightButtonDown']});
   try{
    turn('mouseDown',0);
    for(let n=1;n<=5;n++){turn('mouseMove',n*24);await delay(25);}
   }finally{turn('mouseUp',120);}
   await delay(140);
   const turned=await orientation(),afterTurn=await checkCard();
   assert(turned.travel===localView.travel&&afterTurn.aligned&&afterTurn.sharp,JSON.stringify({turned,localView,afterTurn}));
   assert.equal(await current(),selected);
   await key('Escape');await delay(350);
   assert.deepEqual({...await camera(),...await orientation()},localView);
   assert.deepEqual({...await camera(),...await orientation()},homeView);
   phase('逐个实点源码区中心，核对所属核心、完整目录和原位返回');
   const largest=city.blocks.slice().sort((a,b)=>b.totalFiles-a.totalFiles)[0];
   const bankSelector=id=>stage+' .hub-bank-core[data-bank-core="'+id+'"]';
   const bankPoint=id=>view(selector=>{
    const core=document.querySelector(selector),r=core?.querySelector('rect')?.getBoundingClientRect();
    if(!r?.width||!r.height)return false;
    const x=r.x+r.width/2,y=r.y+r.height/2;
    return document.elementFromPoint(x,y)?.closest('.hub-bank-core')===core&&{x,y};
   },bankSelector(id));
   const bankDetails=[];
   async function inspectBank(block,via){
    const {id,label,hubZone}=block,selector=bankSelector(id);
    const files=city.buildings.filter(file=>file.block===id).map(({id,path,lines})=>[id,path,lines]);
    const selection='bank:'+id;
    if(via==='core'){
     const point=await bankPoint(id);
     assert(point,'分区中心未命中 '+label);
     await call({op:'click',selector,...point,ms:95,frames:false});
    }else if(via==='label')await openTarget(id);
    else await call({op:'key',selector,key:via,ms:95,frames:false});
    await wire.waitFor('单击或按键直接显示 '+label,()=>view(selection=>{
     const panel=document.querySelector('#hub-node-card[data-kind=bank]');
     return !panel?.hidden&&panel?.querySelector('.hub-bank-overview')?.checkVisibility()&&
      document.querySelector('.hub-volume').dataset.selection===selection;
    },selection),2000);
    const detail=await view(({selector,files,hubZone})=>{
     const card=document.getElementById('hub-node-card'),overview=card.querySelector('.hub-bank-overview');
     const owner=[...document.querySelectorAll('#hub-view .hub-neuron[data-region]')].find(el=>el.dataset.zone===hubZone);
     const indexed=new Map(files.map(([id,path,lines])=>[id,{path,lines}]));
     const rows=[...card.querySelectorAll('.hub-bank-files li[data-bank-file]')];
     const invalid=rows.filter(row=>{
      const id=row.dataset.bankFile,file=indexed.get(id);
      indexed.delete(id);
      const shown=(row.querySelector('small')?.textContent||'')+row.querySelector('strong')?.textContent;
      const lines=row.querySelector('.hub-bank-lines')?.textContent;
      return !file||file.path!==row.dataset.path||file.path!==shown||file.lines!==Number(row.dataset.lines)||
       lines!==file.lines.toLocaleString('zh-CN')+' 行';
     });
     return {id:card.dataset.bankId,title:card.querySelector('#hub-node-name')?.textContent,
      active:document.querySelector(selector)?.getAttribute('aria-expanded'),
      owner:owner?.dataset.node,linked:overview.dataset.ownerId,zone:overview.dataset.ownerZone,
      count:rows.length,missing:indexed.size,wrong:invalid.length,summary:overview.innerText.trim().length};
    },{selector,files,hubZone});
    assert(detail.id===id&&detail.title===label&&detail.active==='true'&&detail.summary>0&&
     detail.owner&&detail.owner===detail.linked&&detail.zone===hubZone&&
     detail.count===files.length&&!detail.missing&&!detail.wrong,JSON.stringify({via,detail,expected:files.length}));
    await singleSurface();
    assert.deepEqual({...await camera(),...await orientation()},homeView);
    const shot=id===largest.id&&via==='core'?await picture():undefined;
    await call({op:'key',key:'Escape',ms:80,frames:false});
    await wire.waitFor('返回同一源码区 '+label,()=>view(selector=>{
     const core=document.querySelector(selector);
     return document.getElementById('hub-node-card').hidden&&!document.querySelector('.hub-volume').dataset.selection&&
      core?.getAttribute('aria-expanded')==='false'&&document.activeElement===core;
    },selector),1800);
    assert.deepEqual({...await camera(),...await orientation()},homeView);
    bankDetails.push({via,...detail,shot});
   }
   const bankIds=await view(()=>[...document.querySelectorAll('#hub-view .hub-bank-core')].map(el=>el.dataset.bankCore));
   assert.deepEqual(bankIds.sort(),city.blocks.map(b=>b.id).sort());
   for(const block of city.blocks)await inspectBank(block,'core');
   await inspectBank(largest,'label');await inspectBank(largest,'Enter');await inspectBank(largest,'Space');
   phase('主动进入文件最多的源码区，核对分区搜索、手动滚轮和源码');
   await call({op:'key',selector:bankSelector(largest.id),key:'Enter',modifiers:['shift'],ms:450});
   assert.equal(await current(),'');
   assert((await camera()).zoom>homeView.zoom);
   const dense=await picture();
   const findInBank='.city-area button:last-child';
   await click(findInBank);await wait(field);
   const scoped=await view(()=>({
    title:document.querySelector('#city-search input').placeholder,
    ids:[...document.querySelectorAll('.city-result')].map(n=>n.dataset.cityId)
   }));
   assert(scoped.title.includes(largest.label)&&scoped.ids.length>0);
   assert(scoped.ids.every(id=>city.buildings.some(b=>b.id===id&&b.block===largest.id)));
   const foreign=city.buildings.find(b=>b.block!==largest.id);
   await call({op:'type',selector:field,text:foreign.path});
   await wait('#city-results p');
   assert.equal(await view(()=>document.querySelectorAll('.city-result').length),0);
   await key('Escape');await delay(130);
   const scrollTarget=await bankPoint(largest.id),beforeBankWheel=await camera();
   assert(scrollTarget,'手动放大前必须命中原分区核心');
   await call({op:'scroll',selector:stage,...scrollTarget,dy:-120,ms:300});
   const afterBankWheel=await camera();
   assert(afterBankWheel.zoom>beforeBankWheel.zoom&&!(await current()),JSON.stringify({beforeBankWheel,afterBankWheel}));
   phase('在滚轮动画中点按空白，静止后的源码标题仍可直接选中');
   await view(async()=>{
    const canvas=document.querySelector('#hub-view .hub-stage'),r=canvas.getBoundingClientRect();
    const at={bubbles:true,cancelable:true,clientX:r.x+r.width*.5,clientY:r.y+r.height*.31};
    canvas.dispatchEvent(new WheelEvent('wheel',{...at,deltaY:48}));
    await new Promise(resolve=>requestAnimationFrame(resolve));
    canvas.dispatchEvent(new PointerEvent('pointerdown',{...at,pointerId:19,buttons:1}));
    canvas.dispatchEvent(new PointerEvent('pointerup',{...at,pointerId:19}));
   });
   const fileLabel=await openTarget(largest.id,true);
   const fileId=await current();
   const file=city.buildings.find(b=>b.id===fileId);
   assert(file?.block===largest.id&&file.name.startsWith(fileLabel.name.replace(/…$/,'')),JSON.stringify({fileId,fileLabel}));
   await wait('#hub-doc-view .hub-page-cover');
   await singleSurface();
   await wire.waitFor('打开焊盘对应的源码',()=>view(title=>
    document.querySelector('#hub-node-name').textContent===title&&!!document.querySelector('.city-source pre span'),file.name),4600);
   await key('Escape');await delay(350);
   await click('.city-area button:first-child');await delay(350);
   assert.deepEqual({...await camera(),...await orientation()},homeView);
   phase('减少动效时直接进入分区并原路返回');
   const reduce=on=>view(on=>{const old=document.body.classList.contains('reduce-motion');
    document.body.classList.toggle('reduce-motion',on);return old;},on);
   const originalMotion=await reduce(true);
   let quick;
   try{
    await call({op:'click',selector:direct,ms:110});
    assert.equal(await current(),chip.id);
    assert.deepEqual({...await camera(),...await orientation()},homeView);
    await key('Escape');await nextPaint();
    assert.deepEqual({...await camera(),...await orientation()},homeView);
    quick=await view(()=>{
     const stage=document.querySelector('#hub-view .hub-stage'),r=stage.getBoundingClientRect();
     const graph=stage.querySelector('.hub-network');
     for(let i=0;i<19;i++){
      stage.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-298,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));
     }
     const limit=Number(graph.dataset.zoom);
     for(let i=0;i<9;i++){
      stage.querySelector('.hub-neuron[data-node="hub.knowledge"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      stage.querySelector('#hub-zoom-fit').click();
     }
     return {limit,pan:graph.dataset.pan,card:!stage.querySelector('#hub-node-card').hidden};
    });
    assert(quick.limit===72&&quick.pan==='0,0'&&!quick.card,JSON.stringify(quick));
    await delay(260);
    assert.equal(await current(),'');
    assert.deepEqual({...await camera(),...await orientation()},homeView);
   }finally{await reduce(originalMotion);}
   await click('#dock-hub');await waitView('conversation-view');
   return {inventory,counts,found,detail,source,rpcSource,preview,trace,tags,contextOpacity,clarity,closeup,chip,turned,afterTurn,localView,homeView,bankDetails,beforeBankWheel,afterBankWheel,dense,fileLabel,fileId,glance,sensePeek,evidenceState,previewUI,sampleShot,popupShot,dragged,beforeMove,afterMove,tools,quick};
  });
  // AI-CHECK: center.wheel | motion | high
  await check('center.wheel',async phase=>{
   const energy=auditMode==='energy'?await require('./neural-energy.cjs')({view,home,phase}):undefined;
   const background=auditMode==='idle'?await audit().idle({view,home,owner,gpuMemory,phase,hidden:true}):undefined;
   await click('#dock-hub');await waitView('hub-view');
   await wait(node('hub.knowledge')+' .hub-node-ring');await reset();
   const target=node('hub.knowledge')+' .hub-node-ring',screenPose=()=>view(()=>{
    const world=document.querySelector('.hub-world'),matrix=new DOMMatrixReadOnly(world.style.transform);
    return {x:matrix.e,y:matrix.f,scale:matrix.a};
   });
   phase('窗口入场平移后，不按鼠标直接连续滚动仍锚定同一点');
   const offsetStage=dy=>view(dy=>{
    const el=document.querySelector('.hub-stage'),old=el.style.translate;
    el.style.translate=dy;
    const r=el.getBoundingClientRect();
    return {old,x:r.x,y:r.y};
   },dy);
   const movedStage=await offsetStage('0px 15px');
   let firstWheel;
   try{
    const initial=await screenPose(),point={x:475,y:342};
    const x=point.x-movedStage.x,y=point.y-movedStage.y;
    // A zooming label may cross the cursor between inspection and dispatch.
    // The stage owns the wheel, and the exact screen point must still hit it.
    for(let i=0;i<15;i++)await call({op:'scroll',selector:stage,...point,dy:-30,ms:14});
    await delay(230);
    const end=await screenPose(),ratio=end.scale/initial.scale;
    const error=Math.hypot(end.x+(x-initial.x)*ratio-x,end.y+(y-initial.y)*ratio-y);
    firstWheel={point,offset:15,steps:15,delta:-30,ratio,error};
    assert(ratio>1.9&&ratio<2.2&&error<.5,JSON.stringify(firstWheel));
   }finally{
    await offsetStage(movedStage.old);
    await reset();
   }
   await scroll(-240,target);await scroll(-240,target);await scroll(-240,target);
   const zoomed=await camera();
   assert(zoomed.zoom>2.0&&zoomed.lod==='detail'&&await view(()=>!document.getElementById('hub-drill-hud')),JSON.stringify(zoomed));
   await reset();
   // The map grows as programs are registered. A point in the old blank
   // centre can now be a hoverable SVG ring. Pick a clear patch on the
   // upper margin and keep the cursor there for the entire wheel burst.
   const margin=()=>view(selector=>{
    const canvas=document.querySelector(selector),rect=canvas.getBoundingClientRect();
    for(const u of [.32,.68,.5,.19,.81]){
     const x=Math.round(rect.left+rect.width*u),y=Math.round(rect.top+rect.height*.035);
     const clear=[-6,0,6].every(dx=>[-6,0,6].every(dy=>{
      const n=document.elementFromPoint(x+dx,y+dy);
      return n&&canvas.contains(n)&&!n.closest('[data-node],select,button,[role="button"]');
     }));
     if(clear)return {x,y};
    }
    throw Error('中枢上方没有可连续缩放的画布空白');
   },stage);
   const blank=await margin(),ownerZoom=home.getZoomFactor(),initial=await screenPose();
   await call({op:'scroll',selector:stage,...blank,dy:-120,ctrlKey:true,ms:210});
   const local=await screenPose();
   assert(local.scale>initial.scale*1.12&&home.getZoomFactor()===ownerZoom);
   await reset();
   // Continuous zoom-out monotonicity check (guard against camera bounce/jitter)
   await view(()=>{
    const world=document.querySelector('.hub-world');
    window.hubZoomOutFrames=[];
    window.hubZoomOutActive=true;
    const sample=()=>{
     const m=new DOMMatrixReadOnly(world.style.transform);
     window.hubZoomOutFrames.push({scale:m.a,time:performance.now()});
     if(window.hubZoomOutActive)requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
   });
   // The moving SVG can leave the pointer after hit-testing. The stage
   // receives the wheel even then. Keep the exact point and verify its route.
   const outAnchor=await margin(),outStart=await screenPose();
   for(let i=0;i<6;i++)await call({op:'scroll',selector:stage,...outAnchor,dy:120,ms:55});
   await delay(220);
   const outEnd=await screenPose();
   assert(outEnd.scale<outStart.scale,'连续六次缩小后画布比例未降低');
   const zoomOutFrames=await view(()=>{window.hubZoomOutActive=false;return window.hubZoomOutFrames;});
   let reversals=0;
   const intervals=[];
   for(let i=1;i<zoomOutFrames.length;i++){
    const a=zoomOutFrames[i-1],b=zoomOutFrames[i];
    if(b.scale>a.scale+1e-4)reversals++;
    if(Math.abs(b.scale-a.scale)>1e-5)intervals.push(b.time-a.time);
   }
   intervals.sort((a,b)=>a-b);
   assert(intervals.length>0,'未记录到滚轮缩放');
   const wheelTiming={reversals,anchor:outAnchor,from:outStart.scale,to:outEnd.scale,count:intervals.length,over33:intervals.filter(ms=>ms>33.34).length,
    median:+intervals[Math.floor(intervals.length/2)].toFixed(1),max:+intervals.at(-1).toFixed(1)};
   assert.equal(reversals,0,'中枢连续缩小时出现镜头回弹抖动：'+JSON.stringify({reversals,samples:zoomOutFrames.slice(0,24)}));
   await reset();
   const original=await screenPose();
   await call({op:'click',selector:target,ms:500});
   const opened=await screenPose();
   assert.deepEqual(opened,original,'单击展开不得移动全景');
   await view(()=>{
    const card=document.getElementById('hub-node-card'),world=document.querySelector('.hub-world');
    const read=()=>{const m=new DOMMatrixReadOnly(world.style.transform);return {x:m.e,y:m.f,scale:m.a};};
    document.getElementById('hub-back-fab').addEventListener('click',()=>{
     const start=performance.now(),rows=window.hubReturnFrames=[];
     const sample=at=>{rows.push({ms:at-start,opacity:+getComputedStyle(card).opacity,hidden:card.hidden,...read()});
      if(at-start<350)requestAnimationFrame(sample);};
     requestAnimationFrame(sample);
    },{once:true,capture:true});
   });
   const back=await call({op:'film',selector:'#hub-node-card',ms:390,interval:24,radius:175,
    action:{op:'click',selector:'#hub-back-fab',ms:0,frames:false}});
   // The recorder starts before pointer dispatch. Read the complete 350ms
   // series anchored to the actual click, even on a slow compositor.
   const frames=await wire.waitFor('返回动画采样完成',()=>view(()=>{
    const rows=window.hubReturnFrames;
    return rows?.at(-1)?.ms>=350&&rows;
   }),2500),settled=await screenPose();
   assert(frames.every(f=>Math.hypot(f.x-opened.x,f.y-opened.y)<1),'单击收起不得扰动阅读位置');
   assert(frames.some(f=>!f.hidden&&f.opacity>.08&&f.opacity<.96)&&frames.at(-1).hidden,JSON.stringify([frames.slice(0,4),frames.slice(-3)]));
   assert.deepEqual(settled,original);
   await call({op:'click',selector:target,ms:430});
   // Use the upper canvas margin for the interrupt. The centre of the
   // moving graph may cross a node ring between hit testing and mouse-down.
   const interruptPoint=await stagePoint(.5,.025);
   await key('Escape');
   await call({op:'scroll',selector:stage,...interruptPoint,dy:-110,ms:350});
   assert((await screenPose()).scale>original.scale*1.1,'滚轮未接管返回');
   await reset();
   return {zoomed,local,firstWheel,wheelTiming,background,energy,opening:opened,returnFrames:frames,back,restored:settled};
  });
  // AI-CHECK: center.domains | function | high
  await check('center.domains',async()=>{
   const visited=[];
   for(const [id,name] of [['runtime.core','核心内核'],['runtime.shell','桌面外壳'],['runtime.chat','对话与联系人'],['runtime.settings','设置与模型'],['runtime.immune','运行监测']]){
    await reset();
    const regionNode=node(id)+' .hub-node-ring';
    await call({op:'click',selector:regionNode,ms:500});
    await wire.waitFor('资源区域可见标题 '+name,()=>view(({id,name})=>{
     const title=document.querySelector('#hub-view:not([hidden]) #hub-node-card:not([hidden]) .hub-card-name');
     const node=document.querySelector('#hub-view .hub-neuron[data-node="'+id+'"]');
     return title?.checkVisibility()&&title.innerText.trim()===name&&node?.getAttribute('aria-expanded')==='true';
    },{id,name}),3000);
    const noBoxOutline=await view(sel=>getComputedStyle(document.querySelector(sel)).outlineStyle,node(id));
    assert.equal(noBoxOutline,'none','点击区域大圆不应出现矩形焦点外框');
    await wait('.hub-scene .hv-stage[data-scene]');
    const compact=await view(()=>{
     const root=document.querySelector('.hub-brief'),scene=root.querySelector('.hv-stage');
     return {id:scene.dataset.scene,width:scene.clientWidth,height:scene.clientHeight,
      clipped:root.scrollWidth-root.clientWidth,controls:scene.querySelectorAll('button,input').length,
      length:root.innerText.length,links:root.querySelectorAll('.hub-peer').length};
    });
    assert(compact.id&&compact.height>30&&!compact.controls&&compact.clipped<=2,JSON.stringify(compact));
    await singleSurface();
    const preview=await view(()=>{
     const box=document.querySelector('.hub-scene');
     return {text:box.innerText,overflow:box.scrollWidth-box.clientWidth,
      pipeline:[...box.querySelectorAll('.hv-pipe-step strong')].map(e=>e.textContent)};
    });
    assert(preview.overflow<=2,JSON.stringify(preview));
    if(id==='runtime.core'){assert.deepEqual(preview.pipeline,['收到任务','处理','保存']);assert(preview.text.includes('流程示意'));}
    if(id==='runtime.shell')assert(preview.text.includes('中枢')&&!preview.text.includes('个入口'),preview.text);
    if(id==='runtime.chat')assert(preview.text.includes('Aieyra OS 共创')&&preview.text.includes('艾拉团队'));
    if(id==='runtime.settings')assert(preview.text.includes('正文字号')&&preview.text.includes('动效'));
    if(id==='runtime.immune'){
     assert(preview.text.includes('留存记录'));
     await wire.waitFor('运行监测采用真实窗口采样',()=>view(()=>{
      const plot=document.querySelector('.hub-scene .hv-history-plot');
      const latest=document.querySelector('#hub-performance b')?.textContent;
      return plot?.checkVisibility()&&plot.querySelectorAll('i').length===14&&!!latest&&
       document.querySelector('.hub-scene .hv-kpi strong')?.textContent===latest&&
       plot.getAttribute('aria-label')?.endsWith(latest);
     }),4500);
    }
    const shot=await picture();visited.push({name,shot,compact});
    await click('#hub-back-fab');await reset();
   }
   return {visited};
  });
  // AI-CHECK: center.library | function | high
  await check('center.library',async phase=>{
   await reset();
   phase('平铺文档与共用元件，悬浮详情不重排');
   const fixed=()=>view(()=>{
    const all=[...document.querySelectorAll('.hub-neuron')];
    return {coords:all.map(e=>[e.dataset.node,e.getAttribute('transform')]),
     paths:[...document.querySelectorAll('.hub-edges .hub-synapse')].map(e=>e.getAttribute('d')),
     components:all.filter(e=>e.dataset.kind==='lib-comp').length,
     docs:all.filter(e=>e.dataset.kind==='kb-doc').length,
     groups:all.filter(e=>e.dataset.group==='true'||e.dataset.node.startsWith('kb:group:')||e.dataset.node.startsWith('lib:cat:')).length};
   });
   const snapshot=await fixed(),baseline=await camera();
   assert.equal(snapshot.groups,0);assert(snapshot.docs>=30&&snapshot.components>=41);
   assert.equal(new Set(snapshot.coords.map(([k])=>k)).size,snapshot.coords.length);
   const itemSel=node('lib:comp:ctrl.pagination')+' .hub-node-ring';
   await call({op:'hover',selector:itemSel,ms:660});
   assert.deepEqual(await fixed(),snapshot);
   const hoverShot=await picture();
   await call({op:'click',selector:itemSel,ms:370});
   await verifyPreview('ctrl.pagination');
   const firstSurface=await singleSurface();
   assert.deepEqual(await fixed(),snapshot);
   assert.deepEqual(await camera(),baseline);
   await call({op:'click',selector:itemSel,ms:240});
   assert(await view(()=>document.querySelector('#hub-node-card').hidden));
   await call({op:'click',selector:itemSel,ms:300});
   await verifyPreview('ctrl.pagination');
   assert.deepEqual(await singleSurface(),firstSurface);
   const paginationShot=await picture();
   await click('#hub-back-fab');
   assert.deepEqual(await fixed(),snapshot);
   const pasteChipSel=node('lib:comp:ctrl.paste-chip')+' .hub-node-ring';
   await wait(pasteChipSel);
   await call({op:'click',selector:pasteChipSel,ms:420});
   await verifyPreview('ctrl.paste-chip');await singleSurface();
   const pasteChipShot=await picture();
   await click('#hub-back-fab');
   await reset();
   const sessionItem=node('lib:comp:box.session-return')+' .hub-node-ring';
   await wait(sessionItem);
   await call({op:'click',selector:sessionItem,ms:480});
   await verifyPreview('box.session-return');await singleSurface();
   const sessionShot=await picture();
   await click('#hub-back-fab');await reset();
   const shellPreview=await require('./library-check.cjs')({phase,node,call,click,key,view,wait,reset,picture,waitFor:wire.waitFor});
   assert.deepEqual(await fixed(),snapshot);
   return {firstSurface,hoverShot,paginationShot,pasteChipShot,sessionShot,shellPreview,
    fixedNodes:snapshot.coords.length,fixedPaths:snapshot.paths.length,docs:snapshot.docs,components:snapshot.components};
  });
  // AI-CHECK: center.reading | visual | high
  await check('center.reading',async()=>{
   await reset();
   const spec='#hub-doc-view .markdown-table';
   const matrixItem=node('kb:共识/03-模块共识矩阵.md')+' .hub-node-ring';
   const coverage=await overlayCoverage();
   assert(coverage.total>100&&!coverage.blocked.length,'原生层覆盖 '+JSON.stringify(coverage));
   await wait(matrixItem);
   await call({op:'click',selector:matrixItem,ms:460});
   await wait('.hub-page-cover');
   await wait(spec);await singleSurface();
   const pose=await camera();
   const tableMetrics=await view(()=>{
    const pane=document.getElementById('hub-doc-view'),table=pane.querySelector('.hub-readable-table');
    const titles=[...table.querySelectorAll('thead th')].map(n=>n.textContent);
    const rows=[...table.querySelectorAll('tbody tr')];
    const fullWidth=rows.every(row=>[...row.cells].every(c=>getComputedStyle(c).display!=='grid'||
     Math.abs(c.getBoundingClientRect().width-table.getBoundingClientRect().width)<=2&&c.scrollWidth<=c.clientWidth+1));
    return {rows:rows.length,columns:titles.length,fullWidth,labels:rows.every(r=>[...r.children].every((c,i)=>c.dataset.field===titles[i])),
     overflow:table.scrollWidth-table.clientWidth,one:!pane.querySelector('button,input,details'),scroll:pane.scrollHeight-pane.clientHeight};
   });
   assert(tableMetrics.fullWidth&&tableMetrics.labels&&tableMetrics.rows===12&&tableMetrics.columns>=2&&tableMetrics.one&&tableMetrics.overflow<=2&&tableMetrics.scroll>0,JSON.stringify(tableMetrics));
   const reading=await view(()=>{
    const pane=document.getElementById('hub-doc-view'),cell=pane.querySelector('tbody tr:last-child td:last-child');
    pane.scrollTop=pane.scrollHeight;
    return {top:pane.scrollTop,lastColumn:cell.dataset.field,clipped:cell.scrollWidth-cell.clientWidth};
   });
   assert(reading.lastColumn&&reading.top>0&&reading.clipped<=2,JSON.stringify(reading));
   assert.deepEqual(await camera(),pose);
   const wideShot=await picture();
   await click('#hub-back-fab');await reset();
   return {tableMetrics,reading,wideShot};
  });
  // AI-CHECK: center.narrow | ui | medium
  await check('center.narrow',async()=>{
   const narrow=await size.set(640),layout=await bounds();checkDockSpacing(layout);
   if(await view(()=>document.body.dataset.view)==='hub-view')await click('#dock-hub');
   assert.equal(await view(()=>document.activeElement.id),'dock-hub');await key('Enter');await waitView('hub-view');
   await call({op:'wait',selector:'#hub-view .hub-network .hub-node-ring',index:0});
   const fits=await view(()=>{
    const root=document.querySelector('#hub-view'),stage=document.querySelector('#hub-view .hub-stage')?.getBoundingClientRect();
    return root.scrollWidth<=root.clientWidth+1&&!!stage&&stage.width>200&&stage.height>200;
   });
   assert(fits,'中枢窄窗溢出或画布尺寸异常');
   await reset();
   const overviewSize=await view(()=>!document.querySelector('.hub-observation,#hub-find,.city-find')&&document.querySelector('#city-search').hidden&&
    document.querySelector('.hub-neuron[data-heart]')?.checkVisibility());
   assert(overviewSize);
   const overview=await view(neural.observe);
   const shot=await picture();
   const native=await overlayCoverage();
   assert(native.separate&&!native.blocked.length,JSON.stringify(native));
   const lettering=neural.validateOverview(overview,native.total);
   assert(lettering.count>70);
   await call({op:'click',selector:node('lib:comp:ctrl.pagination')+' .hub-node-ring',ms:420});
   await verifyPreview('ctrl.pagination');
   const leaves=await view(()=>{
    const card=document.querySelector('#hub-node-card'),r=card.getBoundingClientRect(),s=card.closest('.hub-stage').getBoundingClientRect();
    return {bounded:r.left>=s.left&&r.right<=s.right+1&&r.top>=s.top&&r.bottom<=s.bottom+1,overflow:card.scrollWidth-card.clientWidth,
     count:document.querySelectorAll('.hub-neuron[data-kind=lib-comp]').length};
   });
   assert(leaves.bounded&&leaves.overflow<=2&&leaves.count>=41,JSON.stringify(leaves));
   const panelShot=await picture();
   await click('#hub-back-fab');await reset();
   await wire.waitFor('关闭悬浮层后地标可见',()=>view(()=>
    [...document.querySelectorAll('.hub-neuron[data-region] .hub-node-label')].every(el=>el.checkVisibility({checkVisibilityCSS:true}))),3500);
   await call({op:'click',selector:node('hub.knowledge')+' .hub-node-ring',ms:450});
   await wait('.hub-scene .hv-stage');await singleSurface();await key('Escape');await reset();
   await selectFromMap('kb:INDEX.md');await wait('.hub-reading[data-loaded=true] h1');
   const narrowIndex=await singleSurface(),narrowIndexShot=await picture();
   await key('Escape');await reset();
   await selectFromMap('kb:共识/03-模块共识矩阵.md');await wait('.hub-reading[data-loaded=true]');
   const guide=await singleSurface();
   const flowed=await view(()=>{
    const cell=document.querySelector('#hub-doc-view tbody td'),pane=document.getElementById('hub-doc-view');
    cell.scrollIntoView({block:'center',behavior:'instant'});
    return {field:cell.dataset.field,display:getComputedStyle(cell).display,content:getComputedStyle(cell,':before').content,
     scroll:pane.scrollTop,clip:cell.scrollWidth-cell.clientWidth};
   });
   assert(flowed.clip<=2&&flowed.field&&(flowed.display!=='grid'||flowed.content.includes(flowed.field)),JSON.stringify(flowed));
   const guideShot=await picture();
   await key('Escape');await delay(240);
   assert(await view(()=>document.getElementById('hub-node-card').hidden));await reset();
   const settings=settingsControls(probe);
   await settings.open('appearance');await waitView('settings-view');
   await click('#dock-hub');await waitView('hub-view');
   await call({op:'wait-surface',surface:'settings',visible:false});
   return {narrow,native,layout,shot,lettering,keyboard:true,settingsRestored:true,leaves,panelShot,narrowIndex,narrowIndexShot,guide,guideShot,flowed};
  });
  // AI-CHECK: center.readonly | chain | high
  await check('center.readonly',async()=>{
   const denied=await view(()=>Promise.all(['replay','map','evidence'].map(action=>window.aieyra.hub({action,scene:'contacts'}))));
   assert(denied.every(r=>r.ok===false));
   const rejected=await view(()=>Promise.all([
    {action:'doc_write',path:'INDEX.md',content:'isolated'},
    {action:'immune_dismiss',all:true},
    {action:'cultivation',request:{op:'snapshot',refresh:true}},
    ...['sync','status','limit','benchmark','nominate','verdict','recheck'].map(op=>({action:'cultivation',request:{op,confirmed:true}}))
   ].map(request=>window.aieyra.hub(request))));
   assert(rejected.every(r=>!r.ok&&r.code==='HUB_READ_ONLY'),'只读窗口不得修改工程、通告或授权');
   const badDoc=await view(()=>Promise.all([
    window.aieyra.hub({action:'doc_read',path:'../../Core/workspace.go'}),
    window.aieyra.hub({action:'doc_write',path:'../map.mjs',content:'x'}),
   ]));
   assert(badDoc.every(r=>r.ok===false),'知识库白名单必须拒绝越界或非 .md 路径');
   const status=await view(()=>window.aieyra.hub({action:'status'}));assert(status.ok&&status.data.links>0);
   assert.equal(status.data.checkedAt,null,'隔离中枢不得读取同构建的日常快照');
   assert.deepEqual(Object.fromEntries(status.data.link?.seats.map(s=>[s.id,s.label])),seats);
   assert(status.data.link.seats.every(s=>!s.events&&!s.actor),'诊断快照不发布工位事件和身份句柄');
   assert(status.data.link.seats.filter(s=>s.bound).every(s=>s.name&&s.state!=='sync'));
   assert(!('snippets' in status.data||'runs' in status.data||'root' in status.data));
   return {blockedWrites:rejected.length,denied:denied.length,badDocRejected:badDoc.length,nodes:(status.data.network?.nodes||[]).length,checkedAt:status.data.checkedAt};
  });
  // AI-CHECK: center.module-evidence | function | high
  await check('center.module-evidence',async phase=>{
   const module=await view(()=>window.aieyra.hub({action:'module',nodeId:'workspace.canvas'}));
   assert(module.ok&&module.data.node.target==='#workspace-module-view'&&module.data.checks.some(row=>row.id==='workspace.canvas'&&row.state==='unknown'));
   assert(module.data.dependencies.some(edge=>edge.from==='workspace.canvas'&&edge.to==='lib.canvas')&&module.data.documents.some(doc=>doc.kind==='plan'&&doc.state==='available'));
   const bad=await view(()=>window.aieyra.hub({action:'module_document',nodeId:'workspace.canvas',index:99,path:'../../private.md'}));
   assert.equal(bad.ok,false);
   await size.set(1180);await reset();
   const chipSurvey=()=>view(()=>{
    const node=document.querySelector('#hub-view .hub-neuron[data-heart]'),chip=node?.querySelector('.hub-chip');
    if(!chip)return null;
    const count=document.querySelectorAll('.hub-chip').length,rect=node.querySelector('.hub-node-ring').getBoundingClientRect();
    const names=[...chip.querySelectorAll('.chip-reading text')],lines=names.map(el=>el.getBoundingClientRect());
    const peers=[...document.querySelectorAll('.hub-neuron:not([data-heart]) .hub-node-ring,.hub-neuron:not([data-heart]) .hub-node-label')].map(n=>n.getBoundingClientRect());
    const overlap=lines.some(a=>peers.some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2));
    const centered=b=>Math.abs((b.left+b.right-rect.left-rect.right)/2)<1;
    const fits=lines[0]?.top>rect.bottom&&lines[1]?.top>lines[0]?.bottom&&lines.every(centered)&&Math.abs(rect.width-rect.height)<1;
    const visible=names.every(n=>n.checkVisibility({checkVisibilityCSS:true})&&n.children.length>=1&&n.children.length<=2);
    const textHit=lines.some(r=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.hub-neuron'));
    return {state:node.dataset.health,count,lines:lines.length,visible,overlap,textHit,fits,iconWidth:rect.width,
     source:chip.querySelector('.chip-reading').dataset.source,metric:chip.querySelector('.chip-reading').dataset.metric,
     label:node.getAttribute('aria-label'),description:node.getAttribute('aria-description'),loop:chip.getAnimations({subtree:true}).some(a=>a.effect.getTiming().iterations===Infinity)};
   });
   const activeChip=await chipSurvey(),chipShot=await picture();
   assert(activeChip?.count===1&&activeChip.label==='中枢感知'&&activeChip.description?.includes('，')&&activeChip.lines===2&&activeChip.source&&activeChip.metric&&activeChip.visible&&activeChip.fits&&!activeChip.overlap&&!activeChip.textHit&&!activeChip.loop,JSON.stringify(activeChip));
   await call({op:'click',selector:node('workspace.canvas')+' .hub-node-ring',ms:460});
   await wait('.hub-scene .hv-stage');
   const workspaceSurface=await singleSurface();await key('Escape');await reset();
   await call({op:'click',selector:node('hub.sensing')+' .hub-node-ring',ms:420});
   await wait('.hq-sense-brief strong');
   const insight=()=>view(()=>document.querySelector('.hq-content').innerText);
   const healthShot=await picture(),geometry=await singleSurface();
   assert.equal(geometry.kind,'sense');
   phase('中枢和 Agent 读取同一份观测，连续展示日志、验证与协作');
   const dataDir=require('../../核心/OS/Client/Desktop/src/paths.cjs').dataDir(config);
   assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
   const desk=await require('../../核心/OS/Client/Desktop/host/modules/registry.cjs').connect(dataDir,'os');
   assert(desk,'隔离桌面注册表当前不可用');
   let chipProof;
   try{
    const before=await desk.request('ui_sense');
    assert.equal(before.schema,'aieyra.hub.sense/1');
    assert.equal(before.focus,'hub.map');assert(before.series>0&&before.entries===before.signals.length);
    assert(!JSON.stringify(before).includes('SYNTHETIC_PRIVATE'));
    await assert.rejects(desk.request('ui_sense',{reset:true}),/只读/);
    await wire.waitFor('五项观测、四项核对与可读的近期记录',()=>view(()=>{
     const p=document.querySelector('.hq-content');
     return p.querySelectorAll('.hq-moment').length===5&&p.querySelectorAll('.hq-observed>span').length===4&&
      !!p.querySelector('.hq-log-screen .hq-log-item')&&!!p.querySelector('.hq-global .hq-grid')&&!!p.querySelector('.hq-supply');
    }),5000);
    const logLayout=await view(()=>{
     const list=document.querySelector('.hq-log-screen'),pane=document.getElementById('hub-doc-view');
     const rows=[...list.querySelectorAll('.hq-log-item')];
     list.scrollIntoView({block:'start',behavior:'instant'});
     return {count:rows.length,actions:rows.filter(n=>n.dataset.source==='action').length,
      clipped:rows.filter(n=>n.scrollWidth>n.clientWidth+2||[...n.children].some(c=>c.scrollWidth>c.clientWidth+2)).length,
      nested:list.scrollHeight-list.clientHeight,position:pane.scrollTop};
    });
    assert(logLayout.count&&logLayout.actions>0&&!logLayout.clipped&&logLayout.position>0&&logLayout.nested<=1,JSON.stringify(logLayout));
    const logShot=await picture();
    await delay(420);
    assert.equal(await view(()=>document.getElementById('hub-doc-view').scrollTop),logLayout.position);
    await view(()=>document.querySelector('.hq-outcomes').scrollIntoView({block:'start',behavior:'instant'}));
    const historyShot=await picture();
    await view(()=>{document.getElementById('hub-doc-view').scrollTop=0;});
    const resumed=await chipSurvey(),restored=await desk.request('ui_sense');
    assert.notEqual(resumed.state,'paused');
    assert.equal(restored.schema,before.schema);
    assert.notEqual(restored.state,'paused');
    assert.equal(restored.focus,'hub.map');
    assert(restored.series>0&&restored.entries===restored.signals.length);
    assert(!JSON.stringify(restored).includes('SYNTHETIC_PRIVATE'));
    chipProof={activeChip,resumed,agent:before,restored,logLayout,logShot,historyShot,chipShot};
   }finally{desk.close();}

   await singleSurface();
   assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
   const profile=require('../../核心/OS/Client/Desktop/src/paths.cjs').dataDir(config);
   const {inbox}=await import('./cultivation-worker.mjs');
   const secret=randomUUID().replaceAll('-',''),account=inbox(profile,{project:'os',op:'register',
    agent:'Demo',model:'Test-Model',version:'v1',provider:'local-fixture',secret});
   const submit=(op,fields)=>inbox(profile,{project:'os',op,sid:account.id,secret,...fields});
   const receipt=submit('claim',{node:'hub.knowledge',request:'isolated.1',input:530,output:70,cached:22});
   assert(submit('claim',{node:'hub.knowledge',request:'isolated.1',input:530,output:70,cached:22}).duplicate);
   assert.throws(()=>submit('status',{state:'active',confirmed:true}));
   phase('首次接入先给一个可选入口，同一待查操作不重复');
   await wire.waitFor('协作来源自动出现',()=>view(()=>!!document.querySelector('.hq-content [data-work-plan=newbie]')),11000);
   const firstPlan=await view(()=>{
    const panel=document.querySelector('.hq-content [data-work-plan]');
    panel.scrollIntoView({block:'start',behavior:'instant'});
    const entries=[...panel.querySelectorAll('[data-work-node]')];
    return {nodes:entries.map(e=>e.dataset.workNode),checks:entries.map(e=>e.dataset.workCheck).filter(Boolean),
     first:entries.filter(e=>e.dataset.workReason==='start').length,
     overflow:panel.scrollWidth-panel.clientWidth};
   });
   assert(firstPlan.nodes.length>0&&firstPlan.first<=1&&firstPlan.overflow<=1,JSON.stringify(firstPlan));
   if(firstPlan.first)assert.equal(firstPlan.nodes.length,1);
   assert.equal(new Set(firstPlan.checks).size,firstPlan.checks.length);
   await nextPaint();firstPlan.shot=await picture();
   await view(()=>{
    document.querySelector('#hub-doc-view').scrollTop=0;
   });
   await nextPaint();
   const proposal=submit('nominate',{node:'hub.knowledge',domain:'knowledge',kind:'signal',receipt:receipt.id,
    proof:require('node:crypto').createHash('sha256').update('isolated signal').digest('hex')});
   await wire.waitFor('成果摘要自动更新，保留待复核状态',()=>view(()=>
    document.querySelector('.hq-content [data-work-plan]')?.textContent.includes('待复核')&&
    document.querySelector('.hq-content .hq-meter div:nth-child(2) strong')?.textContent==='1'),11000);
   assert(await view(()=>!document.querySelector('.hq-content input,.hq-content textarea,.hq-content .hq-meter-sync')&&
    ![...document.querySelectorAll('.hq-content button')].some(b=>/提交复核|独立验收|永久撤销|记录参考|重新送审|核对本机计量/.test(b.innerText)&&!b.matches('[data-work-node]'))));
   await singleSurface();
   assert((await insight()).includes('外部自报')&&(await insight()).includes('600 tokens'));
   assert((await insight()).includes('能力记录'));
   await view(()=>document.querySelector('.hq-supply').scrollIntoView({block:'start',behavior:'instant'}));
   const supplyShot=await picture();
   const audit=submit('self',{});
   assert.equal(audit.recent.find(v=>v.id===proposal.id).state,'pending');
   assert.deepEqual(audit.underReview,['hub.knowledge']);
   const workPlan=await view(()=>{
    const p=document.querySelector('.hq-content [data-work-plan]');
    return {pending:p.textContent.includes('待复核'),nodes:[...p.querySelectorAll('[data-work-node]')].map(n=>n.dataset.workNode)};
   });
   assert(workPlan.pending&&!workPlan.nodes.includes('hub.knowledge'),JSON.stringify(workPlan));
   await call({op:'click',selector:'#hub-back-fab',ms:300});
   await reset();
   await view(()=>{
    const el=document.querySelector('.hub-neuron[data-node="link.canvas"]')||document.querySelector('.hub-neuron[data-node="link.entry"]');
    if(!el)throw Error('未找到 Link 节点');
    el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
   });
   phase('Link 的服务和团队数据在同一处展示');
   await wait('#hub-doc-view .hub-brief');
   await wait('.hub-scene [data-scene=office] .hv-kpi:first-child strong');
   const officeBrief=await view(()=>{
    const pane=document.querySelector('#hub-doc-view');
    return {values:[...pane.querySelectorAll('.hv-kpi strong')].map(el=>el.innerText),
     guide:!!pane.querySelector('h1'),lines:document.getElementById('hub-lines').checkVisibility(),
     team:document.getElementById('hub-team').checkVisibility(),overflow:pane.scrollWidth-pane.clientWidth};
   });
   await singleSurface();
   assert(Number(officeBrief.values[0])===Object.keys(seats).length
    &&officeBrief.values.length===3&&!officeBrief.guide&&!officeBrief.lines&&officeBrief.overflow<=1,JSON.stringify(officeBrief));
   officeBrief.shot=await picture();
   await click('#hub-back-fab');await reset();await call({op:'click',selector:node('hub.sensing')+' .hub-node-ring',ms:300});
   phase('检查感知、活动、验证与工作记录均直接可读');
   await wait('.hq-sense-brief strong');await singleSurface();
   assert(await view(()=>!!document.querySelector('.hq-global progress')&&document.querySelectorAll('.hq-observed>span').length===4));
   const contour=await view(()=>{
    const ring=document.querySelector('.hub-neuron[data-heart] .hub-node-ring'),pin=document.querySelector('.hub-peek-pin');
    const ratio=el=>el?.tagName==='rect'?Number(el.getAttribute('rx'))*2/Number(el.getAttribute('width')):0;
    return {ring:ratio(ring),pin:ratio(pin)};
   });
   assert(contour.ring>0&&contour.ring<.5&&Math.abs(contour.ring-contour.pin)<.001,JSON.stringify(contour));
   const senseShot=await picture();
   const overlay=()=>view(()=>{
    const card=document.getElementById('hub-node-card'),r=card.getBoundingClientRect();
    const panel=document.getElementById('hub-module-details');
    return {x:r.x,y:r.y,w:r.width,h:r.height,metrics:card.querySelectorAll('.hq-moment strong').length,
     overflow:panel.scrollWidth-panel.clientWidth};
   });
   const floating=await overlay(),posed=await camera();
   assert(floating.metrics===5&&floating.overflow<=1,JSON.stringify(floating));
   const backgroundPoint=await view(()=>{
    const stage=document.querySelector('#hub-view .hub-stage'),r=stage.getBoundingClientRect();
    const panel=document.getElementById('hub-node-card').getBoundingClientRect();
    // The card may open on either side. Verify that the wheel is over
    // the actual stage, outside both the floating card and the dock.
    for(const y of [r.top+24,r.top+46,r.top+r.height*.32]){
     for(const x of [(r.left+panel.left)/2,(r.right+panel.right)/2,r.left+18,r.right-18]){
      if(x<r.left+8||x>r.right-8||x>=panel.left-4&&x<=panel.right+4&&y>=panel.top-4&&y<=panel.bottom+4)continue;
      const hit=document.elementFromPoint(x,y);
      if(hit&&stage.contains(hit)&&!hit.closest('.hub-workbench,button,.hub-neuron,[data-orbit-control],.city-guide,.hub-bank-core'))return {x,y};
     }
    }
    return null;
   });
   assert(backgroundPoint,'感知面板之外需有可滚轮操作的地图区域');
   await call({op:'scroll',selector:stage,...backgroundPoint,dy:-111,ms:365});
   const moved=await camera(),afterZoom=await overlay();
   assert(moved.zoom>posed.zoom,JSON.stringify({posed,moved}));
   assert.deepEqual(afterZoom,floating);
   await view(()=>document.querySelector('#hub-node-card .canvas-resize').focus({preventScroll:true}));
   await key('ArrowLeft');await nextPaint();
   const resized=await overlay();
   assert(resized.w<floating.w&&resized.overflow<=1,JSON.stringify({resized,floating}));
   const compact=await view(()=>{
    const grid=document.querySelector('.hq-content'),items=[...grid.querySelectorAll('.hq-moment')];
    const frame=document.getElementById('hub-module-details').getBoundingClientRect();
    const first=items[0].getBoundingClientRect();
    return {width:grid.clientWidth,overflow:grid.scrollWidth-grid.clientWidth,
     clipped:items.filter(n=>n.scrollWidth>n.clientWidth+1).length,
     firstVisible:first.top>=frame.top&&first.bottom<=frame.bottom,labels:items.length};
   });
   assert(compact.firstVisible&&compact.overflow<=1&&compact.labels===5&&!compact.clipped,JSON.stringify(compact));
   chipProof.compact=compact;
   chipProof.compactShot=await picture();
   phase('窄卡片原位查看最近动态和检查依据');
   await wire.waitFor('窄卡片日志就绪',()=>view(()=>document.querySelectorAll('.hq-log-screen .hq-log-item').length>0),4000);
   await view(()=>document.querySelector('.hq-history').scrollIntoView({block:'nearest',behavior:'instant'}));
   await nextPaint();
   chipProof.systemShot=await picture();
   await view(()=>document.querySelector('.hq-global').scrollIntoView({block:'start',behavior:'instant'}));
   await nextPaint();
   await singleSurface();assert((await insight()).includes('本版验证'));
   const overviewShot=await picture();
   await key('Escape');await delay(340);
   assert.deepEqual(await camera(),moved);
   const resizeWarnings=await view(()=>window.__hubResizeFailures);
   assert.equal(resizeWarnings,0);
   return {chipProof,contour,floating,afterZoom,resized,resizeWarnings,module:module.data.node.id,geometry,workspaceSurface,officeBrief,healthShot,supplyShot,firstPlan,workPlan,senseShot,overviewShot};
  });
 }finally{size.restore();}
}

async function models({owner,probe,config,check,picture}){
 wire.configureModel(config,1,{models:['wire-primary','wire-template']});
 {
  const {settings,version}=paths.load(config);
  for(const profile of settings.api_profiles)profile.parameters.max_tokens=1024;
  paths.save(config,require('../../核心/OS/Client/Desktop/src/model-pool.cjs').synchronize(settings),version);
 }
 const settings=settingsControls(probe),size=desktopSize(owner,probe);
 const toggle='.template-toggle[aria-controls="link-template-matrix-slot"]',primary='#link-matrix',template='#link-template-matrix';
 try{
  // AI-CHECK: models.binding | function | high
  await check('models.binding',async phase=>{
   phase('核对会话连接、协议、当前授权与模型卡片显示');
   // No user profile, key or network. Exercise the shipping desktop projection
   // with stale vision metadata, including a protocol and endpoint switch.
   const {entry}=require('../../核心/OS/Client/Desktop/src/model-setup.cjs');
   const {features}=require('../../核心/OS/Client/Desktop/src/image-capabilities.cjs');
   const ds={id:'ds',provider:'deepseek',kind:'chat',connection_id:'wire-ds',model:'deepseek-flash',
    adapter:'deepseek',api_protocol:'responses',base_url:'https://api.deepseek.com/v1',enabled:true,
    vision:true,tool_calls:true,context_window:128000,parameters:{}};
   const gpt={...ds,id:'gpt',adapter:'openai',provider:'custom',connection_id:'wire-gpt',model:'gpt-5.4',base_url:'https://api.openai.com/v1'};
   const coverage=[];
   for(const [key,p,vision,search] of [
    ['flash',ds,true,true],['flash-chat',{...ds,api_protocol:'chat_completions'},true,false],
    ['flash-messages',{...ds,api_protocol:'anthropic_messages'},true,false],
    ['pro',{...ds,model:'deepseek-v4-pro'},false,false],
    ['gpt',gpt,true,true],['mini',{...gpt,model:'gpt-5.4-mini'},true,true],
    ['nano',{...gpt,model:'gpt-5.4-nano'},true,false],
    ['chat',{...gpt,api_protocol:'chat_completions'},true,false],
    ['relay',{...gpt,base_url:'https://relay.invalid/v1'},false,false],
    ['path',{...gpt,endpoint_path:'proxy'},false,false],
    ['package',{...gpt,adapter_package:{id:'local'}},false,false],
    ['disabled',{...gpt,enabled:false},false,false],
    ['unknown',{...gpt,model:'gpt-5.4-unlisted'},false,false],
    ['return',ds,true,true]
   ]){
    const info=entry(structuredClone(p)),flags=features(p);
    assert.equal(info.vision,vision,key);
    assert.equal(info.info.vision===true,vision,key);
    assert.equal(flags.tool_search===true,search,key);
    assert.equal(flags.tool_search_status===true,search&&p.adapter==='openai',key);
    coverage.push({key,vision,search});
   }
   return {coverage,network:false};
  });
  // AI-CHECK: models.controls | ui | high
  await check('models.controls',async()=>{
   await size.set(1180);let pane=await settings.open('connection');
   const read=(fn,arg)=>wire.evaluate(pane,fn,arg);
   await settings.wait(primary+' + .glass-select');
   const layout=await read(()=>[...document.querySelectorAll('.role-box')].map(row=>{
    const name=row.querySelector('.link-name'),toggle=row.querySelector('.template-toggle'),model=row.querySelector('select'),labels=[name,...row.querySelectorAll('.param-name')];
    const css=getComputedStyle(row.querySelector('button.glass-select'));
    return {name:row.querySelector('.link-name').textContent,aligned:labels.every(n=>Math.abs(n.getBoundingClientRect().x-name.getBoundingClientRect().x)<1&&getComputedStyle(n).font===getComputedStyle(name).font),inline:model.value?!!toggle?.closest('.role-inline'):!toggle,border:css.border,body:document.body.className,full:['Top','Left','Right','Bottom'].every(k=>parseFloat(css['border'+k+'Width'])>0&&css['border'+k+'Style']==='solid'&&css['border'+k+'Color']!=='rgba(0, 0, 0, 0)'),checked:toggle?.getAttribute('aria-checked')};
   }));
   assert(layout.length===3&&layout.every(r=>r.aligned&&r.inline&&r.full&&r.checked!=='true'),JSON.stringify(layout));
   await settings.click(toggle);await settings.wait(template+' + .glass-select');await settings.click(template+' + .glass-select');
   const menuShot=await picture('settings');await settings.click('.glass-select-list.shown [role=option][data-index="1"]');
   const chosen=await wire.waitFor('参数来源落盘',()=>read(q=>document.querySelector(q)?.value,template));
   await settings.click('[data-save="links-status"]');await settings.wait('[data-save="links-status"][data-saved="true"]');
   const wide=await picture('settings');await settings.close();const narrow=await size.set(640);pane=await settings.open('connection');
   await settings.wait(template+' + .glass-select');
   assert.equal(await read(q=>document.querySelector(q)?.value,template),chosen);
   const fits=await read(()=>{const row=document.querySelector('.role-box'),bounds=row.getBoundingClientRect();return [...row.querySelectorAll('button.glass-select,.template-toggle')].filter(b=>b.checkVisibility()).every(b=>{const r=b.getBoundingClientRect();return r.left>=bounds.left-1&&r.right<=bounds.right+1;});});
   assert(fits);
   // Verify context compression range + click-to-edit inline custom input
   assert(await read(()=>document.querySelectorAll('.context-row input[type="range"]').length===1&&!!document.querySelector('.context-row .range-value-btn')));
   const customContext=await read(()=>{
    const btn=document.querySelector('.context-row .range-value-btn');
    btn.click();
    const edit=document.querySelector('.context-row .range-inline-edit');
    const opened=!edit.hidden;
    edit.value='320K';
    edit.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    return {opened,afterText:btn.textContent,editHidden:edit.hidden};
   });
   assert(customContext.opened&&customContext.afterText==='320K'&&customContext.editHidden,'上下文压缩点击自定义输入失败：'+JSON.stringify(customContext));
   const narrowShot=await picture('settings');await settings.click(toggle);await settings.click('[data-save="links-status"]');await settings.wait('[data-save="links-status"][data-saved="true"]');
   assert.equal(await read(q=>document.querySelector(q).getAttribute('aria-checked'),toggle),'false');
   return {layout,chosen,customContext,wide,narrow,menuShot,narrowShot};
  },'settings');
  // AI-CHECK: models.identity | function | high
  await check('models.identity',async()=>{
   const pane=await settings.open('providers');await wire.waitFor('模型池就绪',()=>wire.evaluate(pane,()=>!!document.querySelector('#providers-pool .pool-edit')));
   // Verify Key visibility eye toggle on provider add form
   const keyEye=await wire.evaluate(pane,()=>{
    const inp=document.getElementById('api-key');
    const btn=inp?.parentElement?.querySelector('.key-eye-btn');
    if(!inp||!btn)return {ok:false};
    const before=inp.type;
    btn.click();
    const shown=inp.type;
    const pressed=btn.getAttribute('aria-pressed');
    btn.click();
    const hidden=inp.type;
    return {ok:before==='password'&&shown==='text'&&pressed==='true'&&hidden==='password',before,shown,pressed,hidden};
   });
   assert(keyEye.ok,'服务商 Key 眼睛显隐切换失败：'+JSON.stringify(keyEye));
   // Verify each fixed section including intentionally empty text.
   const promptsPane=await settings.open('prompts');
   const promptTabs=await wire.evaluate(promptsPane,()=>[...document.querySelectorAll('#prompt-modes button')].map(n=>n.textContent));
   assert.deepEqual(promptTabs,['人格','工作','安全']);
   for(const [tab,id]of [['fixed','prompt-editor'],['safety','safety-prompt-editor'],['task','task-prompt-editor']]){
    await wire.evaluate(promptsPane,key=>document.getElementById(key+'-tab').click(),tab);
    await wire.waitFor('分区 '+tab,()=>wire.evaluate(promptsPane,key=>{
     const field=document.getElementById(key);
     return field?.checkVisibility()&&!field.disabled&&!document.getElementById('dynamic-tab')&&!document.getElementById('work-tab');
    },id));
   }
   const workPromptShot=await picture('settings');
   await settings.open('providers');await wire.waitFor('模型池就绪',()=>wire.evaluate(pane,()=>!!document.querySelector('#providers-pool .pool-edit')));
   const chip=await wire.evaluate(pane,()=>document.querySelector('#providers-pool .pool-edit')?.closest('[data-profile]').dataset.profile);
   const match='#providers-pool [data-profile="'+chip+'"] .pool-edit';
   const get=()=>paths.load(config).settings.api_profiles.find(p=>p.id===chip);
   const before=get();await settings.click(match);await settings.wait('.model-editor[open] .me-length');
   assert.equal(before.parameters?.max_tokens,1024);
   await settings.click('.model-editor[open] .me-length');
   await settings.click('.model-editor[open] .me-icon');await settings.key('a',{selector:'.model-editor input[aria-label="显示名称"]',modifiers:['control']});
   await settings.type('.model-editor input[aria-label="显示名称"]','星港测试');await settings.click('.model-editor [type=submit]');
   await wire.waitFor('只改显示名',()=>get().name==='星港测试');assert.equal(get().model,before.model);
   assert.equal(get().context_override,before.context_override);
   assert.equal(get().compact_preset,before.compact_preset);
   assert.equal(get().compact_at_tokens,before.compact_at_tokens);
   assert.equal(get().parameters?.max_tokens,before.parameters.max_tokens);
   // Persistence can complete before the editor has relinquished its backdrop.
   await wire.waitFor('保存已生效且模型配置入口重新可点',()=>wire.evaluate(pane,selector=>{
    const button=document.querySelector(selector);
    if(!button||button.disabled||document.querySelector('.model-editor[open]'))return false;
    const box=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
   },match),6000);
   await settings.click(match);await settings.wait('.model-editor[open] .me-length');
   assert.equal(await wire.evaluate(pane,()=>document.querySelector('#model-editor-title').textContent),'星港测试');
   const shot=await picture('settings');await settings.click('.model-editor[open] .me-x');return {sameId:chip,sameRequestModel:before.model,keyEye,promptTabs,workPromptShot,shot};
  },'settings');
  // AI-CHECK: models.key-switch | ui | high
  await check('models.key-switch',async phase=>{
   phase('载入保留思考强度但缺少参数定义的旧模型');
   await settings.close();
   await size.set(1120);
   wire.configureModel(config,1,{models:['gpt-6.3-astra']});
   const {settings:s,version}=paths.load(config),p=s.api_profiles[0];
   p.adapter='openai';p.api_protocol='responses';p.context_window_source='synced_model_reference';
   p.parameter_specs=[{key:'stream',type:'boolean'},{key:'max_tokens',type:'integer',min:1,max:8192}];
   p.parameters.max_tokens=1024;p.parameters.model_options={reasoning_effort:'high'};
   delete p.model_reference;
   const second='wire-switch';
   s.provider_connections.push({...s.provider_connections[0],id:second,api_key:'fixture-two'});
   const pool=require('../../核心/OS/Client/Desktop/src/model-pool.cjs');
   paths.save(config,pool.synchronize(s),version);
   const selector='.key-line[data-key-id="'+second+'"] .key-switch';
   const show=async enabled=>{
    const pane=await settings.open('providers');
    await wire.waitFor('设置重开已读回两把密钥',()=>wire.evaluate(pane,()=>document.querySelector('#providers-body .provider-sum')?.textContent.includes('2 把 Key')),6000);
    if(!await wire.evaluate(pane,q=>!!document.querySelector(q),selector))await settings.click('#providers-body .provider-row');
    await settings.wait(selector+'[aria-checked="'+enabled+'"]:enabled',5000);
   };
   await show(true);
   let disabledShot;
   for(const enabled of [false,true]){
    phase((enabled?'启用':'禁用')+'另一把密钥并重开核对');
    await settings.click(selector);
    await settings.wait(selector+'[aria-checked="'+enabled+'"]:enabled',5000);
    const disk=paths.load(config).settings;
    assert.equal(disk.provider_connections.find(c=>c.id===second).enabled,enabled);
    assert.equal(disk.matrix_profile,p.id);
    assert.equal(disk.api_profiles.find(x=>x.id===p.id).parameters.model_options.reasoning_effort,'high');
    await settings.close();await show(enabled);
    if(!enabled)disabledShot=await picture('settings');
   }
   return {disabledShot,shot:await picture('settings'),reopened:true,effortPreserved:true};
  },'settings');
 }finally{size.restore();}
}
const {liveCoding}=require('./live-coding-suite.cjs');
// A local model fixture drives the shipped Core, browser bridge and Electron
// webContents. Only random synthetic page content is read into the evidence.
async function browser({home,owner,folder,config,core,probe,check,picture}){
 const captureHost=async file=>{
  await require('../../核心/OS/AIDEBUG/window-contrast.cjs').captureWindow(owner,require('node:path').join(folder,file));
  return file;
 };
 const rpc=contactCall(core),call=q=>probe.command(q);
 const nonce=randomUUID().slice(0,8),model='navi-fixture';
 const bio='隔离回放职责 '+nonce,marker='回放提示 '+nonce;
 const click=selector=>call({op:'click',selector,ms:360});
 const actions=[];
 let address,verified=false,failure='';
 const page='<!doctype html><meta charset=utf-8><title>Navi · 本地测试</title><style>body{font:18px system-ui;max-width:38em;margin:9% auto;background:#182331;color:#eff8ff}button,input{font:inherit;color:inherit;border:1px solid #6795b5;border-radius:9px;background:#233849;padding:12px;margin:6px}output{display:block;color:#83e5c9;margin:1em}</style><h1>行程备忘</h1><p>核对码 '+nonce+'</p><label>目的地 <input id="dest" autocomplete="off"></label><button id="save">记录</button><output id="receipt"></output><script>const key="navi-"+document.querySelector("p").textContent,result=document.querySelector("#receipt");const saved=sessionStorage.getItem(key);if(saved){result.textContent=saved;result.dataset.restored="true"}let count=0;document.querySelector("#save").onclick=()=>{const entry="已记录 "+document.querySelector("#dest").value+" · "+(++count);sessionStorage.setItem(key,entry);result.textContent=entry}</script>';
 const respond=({messages,tools})=>{
  const names=(tools||[]).map(t=>t.function?.name||t.name);
  const reply=message=>({id:'navi-'+randomUUID(),model,choices:[{index:0,message:{role:'assistant',...message},finish_reason:message.tool_calls?'tool_calls':'stop'}],usage:{prompt_tokens:95,completion_tokens:22,total_tokens:117}});
  const invoke=(action,more)=>{
   actions.push(action);
   return reply({content:null,tool_calls:[{id:'call_'+actions.length,type:'function',function:{name:'browser',arguments:JSON.stringify({action,...more})}}]});
  };
  try{
   const role=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
   assert(role.includes(bio)&&role.includes(marker),'模型未收到已保存的职责或提示词');
   assert.deepEqual([...names].sort(),['browser','update_plan','work_computer']);
   const last=messages.findLast(m=>m.role==='tool');
   if(!last){assert.equal(actions.length,0);return invoke('open',{url:address});}
   const result=JSON.parse(last.content);
   assert(result.ok,result.error?.message+' '+(result.data?.error||''));
   const data=result.data;
   assert(data.text?.includes(nonce),'no local page nonce');
   const pick=tag=>{
    const el=data.elements.find(e=>e.tag===tag);
    assert(el,'missing '+tag);
    return {tab_id:data.tab_id,revision:data.revision,element_id:el.id};
   };
   if(actions.length===1)return invoke('fill',{...pick('input'),value:'港湾-'+nonce});
   if(actions.length===2)return invoke('click',pick('button'));
   if(actions.length===3)return invoke('snapshot',{tab_id:data.tab_id});
   assert.equal(actions.length,4);
   assert(data.text.includes('已记录 港湾-'+nonce+' · 1'),'unexpected form result');
   verified=true;return reply({content:'本地表单已核实 '+nonce});
  }catch(e){failure=e.message.slice(0,280);return reply({content:'停止测试'});}
 };
 await loopback({'GET /fixture':()=>({fixtureHTML:page}),'GET /download':()=>({downloadSample:nonce}),'GET /cancel':()=>({downloadSample:nonce,cancel:true}),'POST /v1/chat/completions':respond},async port=>{
  address='http://127.0.0.1:'+port+'/fixture';
  wire.configureModel(config,port,{models:[model]});
  // AI-CHECK: browser.entry | ui | high
  await check('browser.entry',async()=>{
   const people=await rpc({action:'contacts'}),navi=people.find(c=>c.program==='browser');
   assert.equal(navi?.name,'Navi');
   assert.equal(people.find(c=>c.program==='workstation')?.name,'Vera');
   assert.equal(people.find(c=>c.program==='executor')?.name,'Aria');
   assert.equal(people.find(c=>c.program==='workspace')?.name,'Mira');
   await click('#dock-sessions');await click('#sd-tab-people');
   await revealContact(home,navi.id);
   const row='#home-inbox [data-key="person:'+navi.id+'"]';
   await call({op:'wait',selector:row});
   const roles=await picture();
   await click(row+' .sd-person-open');
   await call({op:'wait',selector:'.contact-editor[open] #ce-tab-api'});
   await click('.contact-editor[open] #ce-tab-api');
   await call({op:'wait',selector:'.ce-model:not([disabled])'});
   const preview=await wire.evaluate(home,()=>({
    text:document.querySelector('.ce-name')?.value.includes('Navi')&&!document.querySelector('.ce-role-preview'),
    grants:!!document.querySelector('.ce-role-tools,.ce-grants'),
    controls:['.ce-model','.ce-think-row','#ce-budget','.ce-image','.ce-video'].every(s=>document.querySelector(s))
   }));
   assert(preview.text&&preview.controls&&!preview.grants,JSON.stringify(preview));
   const editor=await picture();
   const policy=await require('./tool-directory.cjs').editor({core,home,picture});
   const draft=await wire.evaluate(home,({bio,marker})=>{
    for(const [field,value] of [['.ce-bio',bio],['.ce-prompt',marker]]){
     document.querySelector(field==='.ce-bio'?'#ce-tab-appearance':'#ce-tab-prompt').click();
     const el=document.querySelector('.contact-editor '+field);
     el.value=field==='.ce-bio'?value:el.value+'\n'+value;
     el.dispatchEvent(new Event('input',{bubbles:true}));
    }
    document.querySelector('#ce-tab-api').click();
    for(const key of ['.ce-image','.ce-video']){
     const row=document.querySelector(key);
     if(row.disabled||!row.querySelector('option[value^="model/"]'))return false;
     row.value=row.querySelector('option[value^="model/"]').value;
     row.dispatchEvent(new Event('change',{bubbles:true}));
    }
    const limit=document.querySelector('#ce-budget');limit.value='64K';limit.dispatchEvent(new Event('change',{bubbles:true}));
    return document.querySelector('.ce-bio').value===bio&&document.querySelector('.ce-prompt').value.includes(marker);
   },{bio,marker});
   assert(draft);
   await click('.contact-editor .ce-save');
   await wire.waitFor('角色保存后关闭编辑器',()=>wire.evaluate(home,()=>!document.querySelector('.contact-editor[open]')),4000);
   const saved=await rpc({action:'contact',id:navi.id});
   assert.equal(saved.description,bio);
   assert(saved.prompt.includes(marker));
   assert.deepEqual([...saved.tools].sort(),[...navi.tools].sort());
   assert(await wire.evaluate(home,async id=>{
    const pool=await window.aieyra.onboard({action:'pool',op:'view'});
    return pool.media_roles.some(r=>r.id===id&&r.effective.image.mode==='custom'&&r.effective.video.mode==='custom')&&pool.models.some(m=>m.compact_at_tokens===64000);
   },navi.id));
   await click(row+' .sd-person-open');await click('.contact-editor[open] #ce-tab-api');
   await wire.waitFor('重开后压缩和媒体选择与模型连接一致',()=>wire.evaluate(home,()=>
    document.querySelector('#ce-budget').value==='64K'&&['.ce-video','.ce-image'].every(s=>document.querySelector(s).value.startsWith('model/'))));
   await click('.contact-editor .ce-cancel');
   await click('#dock-sessions');
   return {roles,editor,preview,policy,saved:true,tools:saved.tools};
  });
  // AI-CHECK: browser.cold | ui | high
  await check('browser.cold',async phase=>{
   phase('直接从顶栏首次打开浏览器，使用隔离的本地首页');
   assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
   const storage=require('../../核心/OS/Client/Desktop/src/paths.cjs').privatePath(config,'browser');
   const fs=require('node:fs'),path=require('node:path');
   fs.mkdirSync(storage,{recursive:true});
   fs.writeFileSync(path.join(storage,'preferences.json'),JSON.stringify({version:1,homepage:address,search_engine:'auto',new_tab:'homepage'}),{flag:'wx'});
   const started=performance.now();
   await click('#browser-bubble');
   const shell=await wire.waitFor('首个浏览器标签',async()=>{
    const message=await wire.evaluate(home,()=>document.getElementById('browser-error').textContent.trim());
    if(message)throw Error(message);
    return (await call({op:'surfaces'})).find(s=>s.page==='browser-shell'&&s.visible);
   },10000);
   const tab=await wire.waitFor('本地首页加载',()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getURL()===address&&!w.isLoading()),9000);
   assert(await wire.evaluate(tab,()=>!!document.getElementById('dest')));
   const firstPageMs=Math.ceil(performance.now()-started);
   // The last pixel belongs to the real web page, so hit it on that view.
   const corner=await wire.evaluate(tab,()=>({x:innerWidth-6,y:innerHeight-6}));
   tab.sendInputEvent({type:'mouseMove',...corner});await delay(275);
   const openBounds=await wire.evaluate(home,()=>{
    const page=document.querySelector('#browser-surface').getBoundingClientRect();
    const host=document.querySelector('#browser-view');
    return {gap:host.getBoundingClientRect().bottom-page.bottom,background:getComputedStyle(host).backgroundColor,
     buttons:document.querySelectorAll('.paper-quick[data-program=browser],.paper-quick:not([hidden])').length};
   });
   assert(openBounds.buttons===0&&Math.abs(openBounds.gap)<2&&openBounds.background!=='rgba(0, 0, 0, 0)',JSON.stringify(openBounds));
   const shot=await captureHost('browser-cold.png');
   phase('反复切回同一标签，检查导航栏和容器没有反复挂载或改变高度');
   const reentry=[];
   for(let i=0;i<3;i++){
    const shellView=webContents.fromId(shell.id);
    await wire.evaluate(shellView,()=>{
     const bar=document.getElementById('chrome');
     window.__barProbe={heights:[],observer:new ResizeObserver(()=>window.__barProbe.heights.push(bar.offsetHeight))};
     window.__barProbe.observer.observe(bar);
    });
    await click('#dock-home',215);
    await wire.waitFor('离开后原生浏览器隐藏',async()=>!(await call({op:'surfaces'})).some(s=>s.id===shell.id&&s.visible),3500);
    const now=performance.now();
    await call({op:'click',selector:'#browser-bubble',ms:28});
    await wire.waitFor('原容器已就绪',async()=>(await call({op:'surfaces'})).some(s=>s.id===shell.id&&s.visible),4500);
    const elapsed=Math.ceil(performance.now()-now);
    phase('从独立宿主时钟采样嵌入导航栏 '+(i+1));
    // A fully covered WebContentsView can legitimately stop its own rAF.
    // Sample from the host as well as the renderer's ResizeObserver.
    const frames=[];
    for(let frame=0;frame<7;frame++){
     await delay(20);
     frames.push(await wire.bounded('浏览器导航栏几何',()=>wire.evaluate(shellView,()=>document.getElementById('chrome').offsetHeight),2500));
    }
    const history=await wire.evaluate(shellView,()=>{
     const sample=window.__barProbe;sample.observer.disconnect();delete window.__barProbe;return sample.heights;
    });
    frames.push(...history);
    assert(frames.length>=7&&frames.every(h=>h===0),JSON.stringify(frames));
    assert(!tab.isDestroyed()&&await wire.evaluate(tab,()=>!!document.getElementById('dest')&&performance.getEntriesByType('navigation').length===1));
    reentry.push({elapsed,frames});
   }
   const restoredShot=await captureHost('browser-restored.png');
   const coldGuard=await wire.waitFor('初始导航按钮',async()=>(await call({op:'surfaces'})).find(s=>s.page==='browser-guard'&&s.visible),4000);
   assert(await wire.evaluate(webContents.fromId(shell.id),()=>document.querySelector('nav').inert&&document.getElementById('chrome').offsetHeight===0));
   await call({op:'click',surface:coldGuard.id,selector:'.program-icon-button',ms:320});
   phase('关闭首页，释放窗口后交给 Navi');
   // Closing the last tab creates a replacement homepage. Close the actual
   // window so the subsequent Navi test owns a fresh browser instance.
   await call({op:'click',surface:shell.id,selector:'#browser-menu',ms:300});
   await call({op:'click',surface:shell.id,selector:'#panel-content [data-tool=close]',ms:400});
   await wire.waitFor('已关闭首页',async()=>tab.isDestroyed()&&await wire.evaluate(home,()=>document.getElementById('browser-view').hidden),6000);
   assert(!(await call({op:'surfaces'})).some(s=>s.page==='browser-shell'&&s.visible),'浏览器关闭后自动重开');
   return {shot,local:true,closed:true,firstPageMs,openBounds,reentry,restoredShot};
  });
  // AI-CHECK: browser.surface | function | blocking
  await check('browser.surface',async phase=>{
   const binding=await rpc({action:'program_open',program:'browser'});
   const id=binding.session?.id;assert(id,'Navi session not configured');
   phase('本地测试页');
   await rpc({action:'send',id,request_id:randomUUID(),message:'打开本地测试页并核实记录'});
   let lastState;
   await wire.waitFor('Navi 本地表单',async()=>{
    if(failure)throw Error(failure);
    const state=await rpc({action:'snapshot',id});
    lastState=state.agent?.state;
    if(state.agent?.state==='failed')throw Error(state.agent.error||'Navi failed');
    if(lastState==='completed'&&!verified)throw Error('Navi 完成前缺少本地表单回执');
    return verified&&state.agent?.state==='completed';
   },65000).catch(error=>{
    throw Error(error.message+' · 状态 '+(lastState||'未知')+' · 操作 '+(actions.join(' / ')||'尚未发出'));
   });
   phase('验证同一真实页面');
   // A program task may already have selected this page. A second tab click would open Navi.
   if(!await wire.evaluate(home,()=>document.querySelector('#browser-view:not([hidden])')?.checkVisibility()))await click('#browser-bubble');
   // A native page and the folded Agent correctly cover the HTML mount.
   await wire.waitFor('浏览器挂载',()=>wire.evaluate(home,()=>document.querySelector('#browser-view:not([hidden])')?.checkVisibility()),6000);
   const target=await wire.waitFor('本地浏览器渲染页面',()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getURL()===address),6500);
   const partition=target.session.storagePath;
   assert.match(require('node:path').basename(partition),/^agent-navi-[a-f0-9]{24}$/);
   const {session}=require('electron');
   const privateSession=session.fromPath(require('node:path').join(require('node:path').dirname(partition),'agent-default'));
   const specimen={url:address,name:'aieyra_test_'+nonce,value:nonce};
   await target.session.cookies.set(specimen);
   assert.equal((await target.session.cookies.get({url:address,name:specimen.name})).length,1);
   assert.equal((await privateSession.cookies.get({url:address,name:specimen.name})).length,0);
   await target.session.cookies.remove(address,specimen.name);
   assert.notEqual(target.backgroundThrottling,false);
   const text=await wire.evaluate(target,()=>document.querySelector('output').textContent);
   assert.equal(text,'已记录 港湾-'+nonce+' · 1');
   const surface=await wire.waitFor('浏览器可见标签',async()=>(await call({op:'surfaces'})).find(x=>x.id===target.id&&x.visible),6500);
   const shot=await picture(surface.id);
   const body=await picture();
   phase('导航条与工具折叠');
   const surfaceOf=page=>wire.waitFor(page,async()=>(await call({op:'surfaces'})).find(s=>s.page===page&&s.visible),5500);
   const shell=await surfaceOf('browser-shell'),guard=await surfaceOf('browser-guard');
   const bar=fn=>wire.evaluate(webContents.fromId(shell.id),fn);
   // Folded portraits may keep a 479px transparent text lane. Check the
   // actual control and the menu hit area, not the overlay width alone.
   const overlay=(await call({op:'surfaces'})).find(s=>s.visible&&s.page==='folded-overlay');
   if(overlay){
    const wc=webContents.fromId(overlay.id);
    const expanded=()=>wire.evaluate(wc,()=>{
     const btn=document.querySelector('.chat-layer-fold:not([hidden]):enabled');
     return !!btn?.checkVisibility({visibilityProperty:true,opacityProperty:true})&&getComputedStyle(btn).pointerEvents!=='none';
    });
    if(overlay.bounds.height>shell.bounds.height*.8&&await expanded()){
     await call({op:'click',surface:overlay.id,selector:'.chat-layer-fold:not([hidden])',ms:350});
    }
    await wire.waitFor('收回 Navi，释放导航栏',async()=>{
     const layer=(await call({op:'surfaces'})).find(s=>s.visible&&s.id===overlay.id);
     return !layer||layer.bounds.y>=shell.bounds.y+55||layer.bounds.x+layer.bounds.width<=shell.bounds.x+shell.bounds.width-50;
    },4500);
   }
   const windowShot=await captureHost('browser-window.png');
   phase('图标、顶栏和快捷键');
   const hints=await require('./browser-hints.cjs')({shell:webContents.fromId(shell.id),guard:webContents.fromId(guard.id),call,target,captureHost,picture});
   // The folded native toolbar has no pixels. Capture it after the open
   // transition and keep the full-window cold shot for the folded state.
   const toolbar=await picture(shell.id),icon=await picture(guard.id);
   const menuInput=q=>call({surface:shell.id,ms:300,...q});
   phase('在原标签下方输入');
   const addressGeometry=()=>bar(()=>{
    const el=id=>document.getElementById(id);
    const input=el('address'),tab=document.querySelector('.tab.selected [role=tab]');
    const field=input.getBoundingClientRect(),bar=document.querySelector('.browser-navigation').getBoundingClientRect(),r=tab.getBoundingClientRect();
    return {chromeHeight:el('chrome').getBoundingClientRect().height,id:tab.dataset.identity,count:el('tabs').childElementCount,x:r.x,width:r.width,focused:document.activeElement===input,
     shown:tab.checkVisibility({visibilityProperty:true})&&tab.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
     compact:field.top>=bar.bottom&&field.right<=innerWidth&&field.width>=90&&field.width<=450&&field.height>=22&&input===document.elementFromPoint(field.x+20,field.y+10),
     open:el('address-toggle').getAttribute('aria-expanded')==='true',active:input.selectionEnd-input.selectionStart===input.value.length};
   });
   const beforeInput=await addressGeometry();
   const checkInput=async()=>{
    const g=await addressGeometry();
    assert(g.open&&g.focused&&g.compact&&g.active&&g.shown&&g.id===beforeInput.id&&g.count===beforeInput.count,JSON.stringify(g));
    return g;
   };
   await menuInput({op:'click',selector:'#address-toggle'});
   const expanded=await checkInput();
   assert(Math.abs(expanded.width-beforeInput.width)<1&&Math.abs(expanded.x-beforeInput.x)<1);
   assert.equal(expanded.chromeHeight,beforeInput.chromeHeight);
   await wire.waitFor('独立输入框显示时原网页保持可见',async()=>await bar(()=>document.getElementById('panel-backdrop').hidden)&&
    (await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),3500);
   await captureHost('browser-input.png');
   await menuInput({op:'key',key:'Escape'});
   assert(!(await addressGeometry()).open);
   await bar(()=>document.querySelector('.tab.selected [role=tab]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true,detail:2})));
   await delay(300);await checkInput();
   await wire.evaluate(webContents.fromId(shell.id),url=>{
    const input=document.getElementById('address');input.value=url;input.dispatchEvent(new Event('input',{bubbles:true}));input.form.requestSubmit();
   },address+'#same-tab');
   await wire.waitFor('已编辑的页面阻止覆盖',()=>bar(()=>document.getElementById('notice')?.textContent.includes('Page has edits')),4500);
   assert.equal(target.getURL(),address);
   assert.equal(await wire.evaluate(target,()=>document.getElementById('dest').value),'港湾-'+nonce);
   // 只有隔离页内的记录确已持久化，才由使用者明确刷新并重试原标签导航。
   await menuInput({op:'click',selector:'#reload',ms:450});
   await wire.waitFor('重新载入本页保存的记录',async()=>!target.isLoading()&&
    await wire.evaluate(target,()=>document.querySelector('output[data-restored]')?.textContent)===text,6500);
   await menuInput({op:'click',selector:'#address-toggle',ms:300});
   await checkInput();
   await wire.evaluate(webContents.fromId(shell.id),url=>{
    const input=document.getElementById('address');input.value=url;input.dispatchEvent(new Event('input',{bubbles:true}));input.form.requestSubmit();
   },address+'#same-tab');
   await wire.waitFor('原标签导航',()=>target.getURL()===address+'#same-tab',4500);
   assert.equal((await addressGeometry()).id,beforeInput.id);
   assert.equal((await addressGeometry()).count,beforeInput.count);
   await wire.evaluate(target,()=>history.replaceState(null,'',location.pathname));
   await delay(260);
   await menuInput({op:'click',selector:'#browser-menu'});
   const menu=await bar(()=>{
    const rect=id=>document.getElementById(id).getBoundingClientRect();
    const anchor=rect('browser-menu'),panel=rect('browser-panel'),nav=document.querySelector('.browser-navigation');
    return {right:Math.abs(panel.right-anchor.right),gap:panel.top-anchor.bottom,overflow:nav.scrollWidth-nav.clientWidth,
     hamburger:document.querySelectorAll('#browser-menu path').length===3,height:panel.height,available:document.documentElement.getBoundingClientRect().bottom-panel.top,
     bottom:document.documentElement.getBoundingClientRect().bottom-panel.bottom,strip:!!document.getElementById('browser-tools'),
     tools:[...document.querySelectorAll('#panel-content [data-tool]')].map(b=>b.dataset.tool),
     focus:document.activeElement?.dataset.tool};
   });
   assert(menu.hamburger&&menu.height>=menu.available-48&&menu.gap>=0&&menu.right<=20&&menu.bottom>=0&&!menu.strip&&menu.overflow<=1,JSON.stringify(menu));
   for(const id of ['downloads','find','profiles','copy','passwords','bookmarks','new'])assert(menu.tools.includes(id),id);
   assert.equal(menu.focus,'new');
   menu.shot=await picture(shell.id);
   menu.windowShot=await captureHost('browser-drawer.png');
   await menuInput({op:'key',key:'ArrowDown'});
   assert.equal(await bar(()=>document.activeElement?.dataset.tool),'find');
   await menuInput({op:'key',key:'Escape'});
   assert(await bar(()=>document.getElementById('browser-panel').hidden&&document.activeElement?.id==='browser-menu'));
   await wire.waitFor('菜单收起并恢复网页',async()=>(await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),4000);
   assert.equal(await wire.evaluate(target,()=>document.querySelector('output').textContent),text);
   phase('页内查找、收藏和快速反向');
   await menuInput({op:'click',selector:'#browser-menu'});
   await menuInput({op:'click',selector:'#panel-content [data-tool=find]'});
   const find=await bar(()=>{
    const field=document.getElementById('find-query'),rect=field.parentElement.getBoundingClientRect();
    const top=document.getElementById('chrome').offsetHeight;
    const focus=field===document.activeElement;
    field.value='记录';field.dispatchEvent(new Event('input'));
    return {focus,top,y:rect.top,width:rect.width,right:innerWidth-rect.right};
   });
   assert(find.focus&&find.top===beforeInput.chromeHeight&&find.y>find.top&&find.width<=380&&find.right>=0,JSON.stringify(find));
   const hits=()=>bar(()=>document.getElementById('find-count').textContent);
   await wire.waitFor('原网页首次查找',async()=>await hits()==='1 / 2',5500);
   await menuInput({op:'click',selector:'#find-next'});
   await wire.waitFor('下一处文本',async()=>await hits()==='2 / 2',4000);
   await captureHost('browser-find.png');
   await menuInput({op:'click',selector:'#find-previous'});
   await wire.waitFor('上一处文本',async()=>await hits()==='1 / 2',4000);
   await menuInput({op:'key',key:'Escape'});
   assert(await bar(()=>document.getElementById('find-bar').hidden));
   await menuInput({op:'click',selector:'#bookmarks-button'});
   await menuInput({op:'click',selector:'#bookmark-current'});
   await wire.waitFor('收藏后当前按钮保持焦点',()=>bar(()=>document.activeElement?.id==='bookmark-current'&&!!document.querySelector('.bookmark-row')),4000);
   await captureHost('browser-bookmarks.png');
   await menuInput({op:'click',selector:'.bookmark-row .icon-button'});
   await wire.waitFor('移除后收藏状态已复原',()=>bar(()=>!document.querySelector('.bookmark-row')&&document.getElementById('bookmark-current').getAttribute('aria-pressed')==='false'),4000);
   await menuInput({op:'click',selector:'#panel-close'});
   for(const ms of [55,50,55,300])await menuInput({op:'click',selector:'#address-toggle',ms});
   assert(await bar(()=>document.getElementById('address-track').hidden&&document.getElementById('browser-panel').hidden));
   assert.equal(await wire.evaluate(target,()=>document.querySelector('output').textContent),text);
   const oldSize=owner.getSize(),oldMin=owner.getMinimumSize();
   try{
    owner.setMinimumSize(400,450);
    const narrow=await call({op:'resize',width:420,height:530});
    assert(narrow.size[0]<=422,JSON.stringify(narrow.size));
    await wire.waitFor('窄窗浏览器导航',()=>bar(()=>innerWidth<=540),4500);
    await menuInput({op:'click',selector:'#address-toggle'});await checkInput();
    await captureHost('browser-input-narrow.png');await menuInput({op:'key',key:'Escape'});
    await menuInput({op:'click',selector:'#browser-menu'});
    menu.narrow=await bar(()=>{
     const panel=document.getElementById('browser-panel'),anchor=document.getElementById('browser-menu'),r=panel.getBoundingClientRect();
     const nav=anchor.closest('nav');
     return {overflow:nav.scrollWidth-nav.clientWidth,visible:r.height>0&&r.top>=anchor.getBoundingClientRect().bottom&&r.bottom<=document.documentElement.getBoundingClientRect().bottom,
      bookmarks:!!panel.querySelector('[data-tool=bookmarks]'),width:innerWidth};
    });
    assert(menu.narrow.visible&&menu.narrow.overflow<=1&&menu.narrow.bookmarks,JSON.stringify(menu.narrow));
    menu.narrowShot=await captureHost('browser-narrow.png');
    await menuInput({op:'click',selector:'#panel-content [data-tool=downloads]'});
    assert(await bar(()=>document.getElementById('browser-panel').dataset.kind==='downloads'));
    await menuInput({op:'click',selector:'#panel-close'});
    phase('窄窗折叠标签和宽窗复原');
    for(let n=1;n<=2;n++){
     const prior=(await addressGeometry()).id;
     await menuInput({op:'click',selector:'#new-tab'});
     await wire.waitFor('新标签加入堆叠并完成切换',async()=>{
      const current=await addressGeometry();
      return current.count===beforeInput.count+n&&current.id!==prior&&
       await bar(()=>document.querySelector('#tabs .tab:last-child')?.matches('.selected:not(.loading)'));
     },12000);
    }
    assert(await bar(()=>!document.getElementById('tab-stack').hidden&&document.querySelectorAll('#tabs .tab-extra').length>0));
    await menuInput({op:'click',selector:'#tab-stack'});
    assert.equal(await bar(()=>document.querySelectorAll('#panel-content [data-tab-id]').length),beforeInput.count+2);
    // Let the native popup and its actual keyboard target settle after
    // creating both tabs. Never send Escape to the page behind the popup.
    await wire.waitFor('窄窗口标签列表取得键盘焦点',async()=>webContents.fromId(shell.id).isFocused()&&
     await bar(()=>document.getElementById('browser-panel').contains(document.activeElement)&&
      !document.getElementById('browser-panel').getAnimations().some(a=>a.playState==='running')),4500).catch(async error=>{
       const focused=await bar(()=>({id:document.activeElement?.id,tag:document.activeElement?.tagName,
        tab:!!document.activeElement?.dataset.tabId,focus:document.hasFocus(),kind:document.getElementById('browser-panel').dataset.kind}));
       throw Error(error.message+' '+JSON.stringify(focused));
      });
    await menuInput({op:'key',key:'Escape'});
   }finally{
    owner.setMinimumSize(...oldMin);
    await call({op:'resize',width:oldSize[0],height:oldSize[1]});
   }
   await wire.waitFor('重新展开全部标签',()=>bar(()=>innerWidth>700&&document.getElementById('tab-stack').hidden&&!document.querySelector('#tabs .tab-extra')),5000);
   for(let n=1;n>=0;n--){
    await menuInput({op:'click',selector:'#tabs .tab.selected button:last-child'});
    await wire.waitFor('只关闭新标签',async()=>(await addressGeometry()).count===beforeInput.count+n,5000);
   }
   assert.equal((await addressGeometry()).id,beforeInput.id);
   assert.equal(await wire.evaluate(target,()=>document.querySelector('output').textContent),text);
   const dragOut=async()=>{
    const p=await wire.evaluate(home,()=>{
     const b=document.querySelector('#browser-bubble'),r=b.getBoundingClientRect();
     const path=b.querySelector(':scope > svg path')?.getAttribute('d');
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),bottom:Math.ceil(r.bottom),path};
    });
    assert(p.path&&p.x>0&&p.y>0,JSON.stringify(p));
    const send=(type,y)=>home.sendInputEvent({type,x:p.x,y,button:'left',clickCount:1,modifiers:type==='mouseMove'?['leftButtonDown']:[]});
    const read=()=>wire.evaluate(home,()=>window.aieyra.moduleState());
    const preview=()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getURL().startsWith('data:text/html')&&w.getURL().includes('detach-ready'));
    const begin=async()=>{
     home.focus();home.sendInputEvent({type:'mouseMove',x:p.x,y:p.y});
     await delay(60);send('mouseDown',p.y);await delay(48);send('mouseMove',p.bottom+3);
     const wc=await wire.waitFor('拖出共享原生图标',preview,4500);
     await wire.waitFor('首幅图标就绪',()=>wire.evaluate(wc,()=>document.querySelector('img')?.naturalWidth),3500);
     return wc;
    };
    const sample=async(wc,y)=>{
     send('mouseMove',y);await delay(180);
     return wire.evaluate(wc,path=>{
      const i=document.querySelector('img'),r=i.getBoundingClientRect();
      const same=i.classList.contains('face')||atob(i.src.split(',')[1]).includes(path);
      return {w:r.width,h:r.height,same,ready:i.classList.contains('ready'),
       animation:getComputedStyle(i).animationName,reduced:document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches,
       bare:document.body.innerText.trim()===''&&document.body.children.length===1};
     },p.path);
    };
    try{
     const wc=await begin(),small=await sample(wc,p.bottom+4),middle=await sample(wc,p.bottom+16);
     const full=await sample(wc,p.bottom+48),far=await sample(wc,p.bottom+104);
     const frames=[small,middle,full,far];
     assert(frames.every(f=>f.same&&f.bare&&Math.abs(f.h-f.w)<.01),JSON.stringify(frames));
     assert(!middle.ready&&small.w<middle.w&&middle.w<full.w&&full.w<=60.1&&full.ready&&Math.abs(full.w-far.w)<.1,JSON.stringify(frames));
     assert.equal(full.animation,full.reduced?'none':'detach-ready');
     assert(!(await read()).modules.browser.detached);
     const shot=await wc.capturePage(undefined,{stayHidden:true});
     assert(!shot.isEmpty());require('node:fs').writeFileSync(require('node:path').join(folder,'browser-drag.png'),shot.toPNG());
     const back=await sample(wc,p.y);assert(!back.ready&&back.w<small.w);
     home.sendInputEvent({type:'keyDown',keyCode:'Escape'});home.sendInputEvent({type:'keyUp',keyCode:'Escape'});
     await wire.waitFor('取消清除预览',()=>wc.isDestroyed(),3000);send('mouseUp',p.y);
     assert(!(await read()).modules.browser.detached);
     await delay(190);
     const next=await begin();await sample(next,p.bottom+87);send('mouseUp',p.bottom+87);
     const result=await wire.waitFor('松手后只迁移原浏览器',async()=>{
      const state=await read();
      return state.modules?.browser?.detached&&next.isDestroyed()&&state;
     },6000);
     return {...result,drag:{small,middle,full,far,back}};
    }finally{if(preview())send('mouseUp',p.y);}
   };
   const checkPlacement=async(action,detached)=>{
    phase('浏览器窗口 '+action);
    const state=detached?await dragOut():await wire.evaluate(home,action=>window.aieyra.moduleAction({module:'browser',action}),action);
    assert(state?.ok!==false&&state?.modules?.browser?.detached===detached,'浏览器未完成 '+action+' '+JSON.stringify(state?.modules?.browser));
    await wire.waitFor('复核同一标签可见',async()=>!target.isDestroyed()&&(await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),6000);
    const same=await wire.evaluate(target,()=>({text:document.querySelector('output')?.textContent,width:innerWidth,height:innerHeight}));
    assert.equal(same.text,text);
    assert(same.width>100&&same.height>100);
    return {...same,drag:state.drag,shot:await picture(target.id)};
   };
   const detached=await checkPlacement('detach',true);
   const docked=await checkPlacement('dock',false);
   assert.notEqual(webContents.fromId(shell.id).backgroundThrottling,false);
   phase('隔离下载与取消');
   const download=async cancel=>{
    let finish,fail,timeout;
    const done=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
    const handle=(_event,item,contents)=>{
     if(contents!==target)return;
     const save=item.getSavePath();
     item.once('done',(_e,state)=>finish({state,save}));
     if(cancel)item.cancel();
    };
    target.session.on('will-download',handle);
    try{
     timeout=setTimeout(()=>fail(Error('未收到测试下载回执')),8000);
     target.downloadURL(new URL(cancel?'/cancel':'/download',address).href);
     const {state,save}=await done;
     assert.equal(state,cancel?'cancelled':'completed');
     const path=require('node:path'),dir=path.resolve(partition,'../../downloads');
     assert.equal(path.dirname(path.dirname(save)),dir);
     if(!cancel)assert.equal(require('node:fs').readFileSync(save,'utf8'),nonce);
     return state;
    }finally{clearTimeout(timeout);target.session.removeListener('will-download',handle);}
   };
   const downloads=[await download(false),await download(true)];
   phase('前后台绘制与计时');
   const sample=async(active=false)=>{
    const cpu=()=>app.getAppMetrics().find(p=>p.pid===target.getOSProcessId())?.cpu.cumulativeCPUUsage;
    await wire.evaluate(target,active=>{
     const r=window.__testActivity={frames:0,ticks:0,start:performance.now()};
     function frame(){r.frames++;if(active)document.querySelector('h1').style.opacity=(.94+Math.sin(r.frames/8)*.06).toString();r.request=requestAnimationFrame(frame);}
     r.request=requestAnimationFrame(frame);r.timer=setInterval(()=>r.ticks++,20);
    },active);
    const start=cpu();await delay(1300);const end=cpu();
    const result=await wire.evaluate(target,()=>{
     const r=window.__testActivity;
     clearInterval(r.timer);cancelAnimationFrame(r.request);delete window.__testActivity;
     document.querySelector('h1').style.removeProperty('opacity');
     return {frames:r.frames,ticks:r.ticks,visibility:document.visibilityState,ms:Math.round(performance.now()-r.start)};
    });
    return {...result,cpuMs:Number.isFinite(end-start)?Math.round((end-start)*1000):null};
   };
   const render={foreground:await sample(),working:await sample(true)};
   await click('#dock-home');
   await wire.waitFor('网页已让出内容区',async()=>!(await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),5000);
   render.background=await sample();
   assert.equal(render.background.visibility,'hidden');
   assert(render.background.frames<=2,JSON.stringify(render));
   await click('#browser-bubble');
   await wire.waitFor('浏览器返回原标签',async()=>(await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),6000);
   assert.equal(await wire.evaluate(target,()=>document.querySelector('output').textContent),text);
   await click('#dock-sessions');await click('#sd-tab-groups');
   await click('#home-inbox [data-public-room="eyra"]');
   await wire.waitFor('会话覆盖原生浏览器',async()=>!(await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),5000);
   await click('#dock-sessions');
   await wire.waitFor('收起菜单返回原页面',async()=>(await call({op:'surfaces'})).some(s=>s.id===target.id&&s.visible),6000);
   assert.equal(await wire.evaluate(target,()=>document.querySelector('output').textContent),text);
   return {render,downloads,hints,partitionIsolated:true,throttling:[target.backgroundThrottling,webContents.fromId(shell.id).backgroundThrottling],actions,nonce,shot,body,toolbar,icon,windowShot,menu,result:text,detached,docked};
  });
 });
}

const studio=ctx=>require('./studio.cjs')({...ctx,size:desktopSize(ctx.owner,ctx.probe)});
const partners=ctx=>require('./partners.cjs')({...ctx,loopback,rpc:contactCall(ctx.core),size:desktopSize(ctx.owner,ctx.probe)});
const capacity=ctx=>require('./capacity.cjs')({...ctx,size:desktopSize(ctx.owner,ctx.probe)});
const handover=ctx=>require('./handover.cjs')({...ctx,loopback,size:desktopSize(ctx.owner,ctx.probe)});
const sera=ctx=>require('./sera.cjs')({...ctx,loopback,rpc:contactCall(ctx.core),settings:settingsControls(ctx.probe),size:desktopSize(ctx.owner,ctx.probe)});
// AI-CHECK: homecold.first-input | chain | high
// AI-CHECK: homearchive.first-input | chain | high
// AI-CHECK: homearchive.recovery | chain | high
const homeStart=scene=>async ctx=>{
 const cold=require('../../核心/OS/AIDEBUG/ui-probe/home-cold.cjs');
 const sample=await ctx.check(scene+'.first-input',phase=>cold({...ctx,phase,scene}));
 if(scene==='homearchive')await ctx.check('homearchive.recovery',phase=>cold.recovery({...ctx,phase,draft:sample.draft}));
};
const scenes={homecold:homeStart('homecold'),homearchive:homeStart('homearchive'),foundation:ctx=>require('./foundation.cjs')({...ctx,settings:settingsControls(ctx.probe)}),operations,browser,studio,capacity,partners,handover,sera,reading:require('./reading.cjs'),topbar,popups,pages:pagination,contacts,appearance,eyra,workspace,center,hubreturn,models,link:require('./link-coordination.cjs'),'live-coding':liveCoding};
module.exports={run};
