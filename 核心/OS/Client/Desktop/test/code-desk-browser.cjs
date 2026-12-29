// AI-CHAIN: code.canvas -> desktop.ipc | Local Chrome rehearsal, synthetic project. | partners | partners.navigation
// node code-desk-browser.cjs [playwright package directory] [optional evidence directory]
'use strict';
const {chromium}=require(process.argv[2]||'playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {documentRequest}=require('../host/code-documents.cjs');
const root=path.resolve(__dirname,'../../../../..');
const base='https://code.test/';
const source='src/billing/active.ts',text='// 当前项目 · 收款通知\nexport const reminder = {\n  leadMinutes: 5,\n  retryMinutes: 5,\n  title: "付款提醒"\n}\n';
const names=[source,'src/billing/index.ts','src/billing/ledger.ts','src/shared/labels.ts','src/shared/theme.css','tests/active.test.ts','settings.json'];
const nodes=names.map((path,i)=>({path,links:i<3?2:0,kind:'code'}));
const portrait=id=>'data:image/png;base64,'+fs.readFileSync(path.join(root,'核心/OS/Theme/official/default/library/avatars/av-'+id+'.png')).toString('base64');
async function main(){
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const ctx=await browser.newContext({viewport:{width:1260,height:756},serviceWorkers:'block'});
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='https://code.test')return r.abort();
   if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset=utf-8><style>body{margin:0;background:#0a111d;color:white;font-family:system-ui}#code-module-view{position:absolute;inset:0}.code-nav{display:flex}</style><link rel="stylesheet" href="/核心/OS/Program/code/code.css"><button id="dock-code" hidden>Code</button><section id="code-module-view"><div class="code-viewport"><div class="code-world"></div></div><div class="code-notice" hidden></div><div class="code-nav"></div></section>'});
   const f=path.resolve(root,decodeURIComponent(u.pathname).slice(1));
   if(!f.startsWith(root+path.sep)||!/\.(css|mjs)$/.test(f)||!fs.existsSync(f))return r.abort();
   return r.fulfill({path:f,contentType:f.endsWith('css')?'text/css':'text/javascript'});
  });
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  page.setDefaultTimeout(4200);
  const sender={},check=async()=>'epoch-1';check.commit=(_,cb)=>cb();
  let writes=0,approve=false,content=false,version='v1',body=text,declined=0;
  const dialog={showMessageBox:async()=>({response:approve?1:0})};
  const digest=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
  let loseReply=false,receipt,queries=0;
  async function navigate(action,p){
   if(action==='status')return {binding:'grant',connected:true,read_content:content,name:'试验项目'};
   if(action==='document_list')return {binding:'grant',files:names.filter(n=>n.includes(p.query)).map(path=>({path}))};
   if(action==='document_search')return {binding:'grant',matches:[{path:source,line:3,snippet:'leadMinutes: 5'}]};
   if(action==='document_read')return {binding:'grant',text:body,path:p.path,version,editable:true,eol:'LF'};
   if(action==='document_proposal')return {binding:'grant',proposal:{proposal_id:'aria-test',path:source,version,text:body.replace('付款提醒','付款通知'),change:{line:5}}};
   if(action==='document_proposal_discard'){declined++;return {discarded:true};}
   if(action==='document_receipt'){
    queries++;assert.equal(p.request_id,receipt.request_id);assert.equal(p.expected_sha,receipt.sha256);
    assert.equal(p.text,undefined);assert.equal(p.approved,undefined);
    return {...receipt,state:'current'};
   }
   if(p.version!==version)throw Error('版本已变化');
   if(action==='document_preview')return {binding:'grant',path:p.path,sha256:digest(p.text),preview_id:'preview',change:{before:body,after:p.text,line:1},dependencies:[{path:'src/billing/index.ts',sha256:digest('caller')}],expires_at:new Date(Date.now()+50000).toISOString()};
   if(action==='document_apply'){
    if(writes===1||writes===3)assert.equal(p.proposal_id,'aria-test');
    if(writes===2){assert.equal(p.proposal_id,undefined);assert.equal(p.dependencies[0].sha256,digest('caller'));}
    assert.equal(p.approved,true);writes++;version+='-saved';body=p.text;
    receipt={binding:'grant',path:p.path,version,saved:true,verified:true,request_id:p.request_id,sha256:digest(body)};
    if(loseReply){loseReply=false;throw Error('写入回复丢失');}
    return receipt;
   }
   throw Error(action);
  }
  const sampleTime=Date.now()-60000;let receiptId=1;
  await page.exposeFunction('nextReceipt',()=>++receiptId);
  await page.exposeFunction('fixtureRequest',async p=>{
   if(p.action==='allow_content'){content=true;return {};}
   if(p.action?.startsWith('document_'))return documentRequest({p,check,sender,navigate,dialog});
   return {connected:true,content,name:'账单助手',files:names.length,links:2,revision:1,nodes,edges:[[0,1],[1,2]],steps:[{role:'executor',action:'edit_file',path:source,line:3,receipt:'r'+receiptId,at:sampleTime+receiptId}]};
  });
  await page.goto(base);
  await page.evaluate(async()=>{
   const {setupCodeProgram}=await import('/核心/OS/Program/code/code.mjs');
   window.work=setupCodeProgram({current:'code-module-view',register(){}},document,{
    codeProject:async p=>({ok:true,value:p?.action==='list'?{current:'proj-demo',projects:[{id:'proj-demo',name:'账单助手'}]}:{id:window.testId||'proj-demo',name:'画布 1'}}),codeMap:async p=>{
     if(window.testBoard&&!p.action)return window.testBoard;
     const data=await window.fixtureRequest(p);
     if(!p.action)window.fixtureDesk?.observe(data);
     return data;
    }
   });
  });
  const see=sel=>page.locator(sel).first().waitFor({state:'visible'});
  if(process.argv[3])fs.mkdirSync(process.argv[3],{recursive:true});
  const snap=async name=>{if(process.argv[3])await page.screenshot({path:path.join(process.argv[3],name+'.png')});};
  const click=sel=>page.locator(sel).first().click();
  await see('.map-file');
  await page.evaluate(()=>{
   document.querySelector('.code-nav').dataset.corner='idle';
   const style=document.createElement('style');
   style.textContent='.canvas-toolbar[data-corner=idle]{opacity:0;pointer-events:none}';
   document.head.append(style);
  });
  const observer=async()=>{
   assert.equal(await page.locator('.code-projects,.code-chooser,.code-read-source,.code-review-proposal,.code-desk:visible,.map-network button').count(),0);
   assert.equal(await page.locator('.map-network .map-project h2').innerText(),'账单助手');
  };
  await observer();await page.waitForTimeout(440);
  await snap('00-canvas');
  assert.equal(await page.locator('.map-receipt').getAttribute('d'),null);
  const changeReceipt=()=>page.evaluate(async()=>{
   await window.nextReceipt();document.dispatchEvent(new CustomEvent('code-map-refresh'));
  });
  await changeReceipt();
  await page.waitForFunction(()=>document.querySelector('.map-receipt')?.getAnimations().length===1);
  await page.waitForTimeout(750);
  assert.equal(await page.locator('.map-receipt').evaluate(el=>el.getAnimations().length),0);
  await page.emulateMedia({reducedMotion:'reduce'});await changeReceipt();
  await page.waitForFunction(()=>document.querySelector('.map-step[data-author="executor"]')?.dataset.receipt.includes('r3'));
  assert.equal(await page.locator('.map-receipt').evaluate(el=>el.getAnimations().length),0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(x=>x.name.endsWith('/codemirror.mjs'))),false);
  await page.locator('.map-file[data-file="'+source+'"]').dispatchEvent('click');
  await page.waitForFunction(f=>document.querySelector('.map-file[data-file="'+f+'"]')?.dataset.selected==='true',source);
  assert.equal(await page.locator('.code-detail,.hub-readout').count(),0);
  await observer();
  await page.keyboard.press('Escape');await page.keyboard.press('Control+Shift+f');
  await observer();
  assert.equal(await page.locator('.code-desk,.code-project-bar,.code-viewport button:visible,.code-nav button').count(),0);
  assert.deepEqual(await page.locator('.code-viewport button').evaluateAll(buttons=>buttons.map(b=>b.className)),[]);
  assert.equal(await page.locator('.code-world .map-network .map-step[data-author]').count(),2);
  assert.equal(await page.locator('.code-world .map-network .flow-feed .flow-entry[data-role=executor]').count(),1);
  assert.equal(await page.evaluate(()=>document.querySelector('#code-module-view').innerText.includes('未关联')),false);
  assert.equal(await page.evaluate(()=>document.querySelector('#code-module-view').innerText.includes('退出码')),false);
  assert.equal(writes,0);
  assert.deepEqual(errors,[]);
  console.log('PASS · observer only / receipts / reduced motion / keyboard cannot open editor');
  await checkCanvas(page,snap);
  assert.equal(writes,0);assert.deepEqual(errors,[]);
  // The old editor has no mount point in production. Keep its isolated draft
  // and recovery checks independent of the observer-only entry above.
  await page.addStyleTag({content:'#code-module-view .code-desk:not([hidden]){display:block!important;position:absolute;inset:0;z-index:12;background:#112035;overflow:auto}.code-desk [hidden]{display:none!important}'});
  await page.evaluate(async()=>{
   const {setupCodeDesk}=await import('/核心/OS/Program/code/code-desk.mjs');
   const root=document.getElementById('code-module-view'),controller=new AbortController();
   const refresh=()=>document.dispatchEvent(new CustomEvent('code-map-refresh'));
   const desk=window.fixtureDesk=setupCodeDesk(root,{codeMap:p=>window.fixtureRequest(p)},
    {active:()=>true,signal:controller.signal,refresh});
   const canvas=window.work;
   window.work={checkDrafts:desk.checkDrafts,holdEditor(){desk.checkDrafts();canvas.holdEditor();},
    resumeEditor:canvas.resumeEditor,close(){controller.abort();canvas.close();}};
  });
  await page.keyboard.press('Control+Shift+f');
  await see('.desk-empty button');
  assert.equal(await page.locator('.cm-editor').count(),0);
  await click('.desk-empty button');await click('.desk-file[data-path="'+source+'"]');await see('.cm-content');
  assert.ok((await page.locator('.cm-content').innerText()).includes('leadMinutes'));
  await page.keyboard.press('Control+Shift+f');await page.fill('.desk-query','leadMinutes');await page.press('.desk-query','Enter');
  await see('.desk-file').catch(async e=>{console.error(await page.locator('.desk-files').innerText(),await page.locator('.desk-message').innerText());throw e;});
  await click('.desk-file');await see('.desk-pos');
  await snap('01-code');
  await page.locator('.cm-content').focus();
  await page.keyboard.press('Control+a');await page.keyboard.insertText(text.replace('leadMinutes: 5','leadMinutes: 12'));
  await click('.desk-aria');await page.getByText(/提案文件存在个人草稿/).waitFor();
  await page.locator('.cm-content').focus();
  await page.keyboard.press('Control+s');await see('.desk-diff h3');
  await snap('02-diff');
  await click('.desk-actions .desk-primary');
  await page.getByText('已取消保存，草稿未改动').waitFor();
  assert.equal(writes,0);
  await page.getByRole('button',{name:'继续编辑'}).click();
  await click('.desk-head [aria-label="返回项目地图"]');
  assert.match(await page.evaluate(()=>{try{window.work.holdEditor();return 'lost';}catch(e){return e.message;}}),/未保存/);
  await observer();await page.keyboard.press('Control+Shift+f');await see('.desk-recovery-row');
  await page.getByText('放弃草稿…',{exact:true}).click();await page.getByText('保留草稿',{exact:true}).click();
  await page.getByText('打开 '+source,{exact:true}).click();await see('.cm-content');
  assert.ok((await page.locator('.cm-content').innerText()).includes('leadMinutes: 12'));
  version='v2';body=text.replace('retryMinutes: 5','retryMinutes: 9');
  await click('.desk-head [aria-label="核对磁盘版本"]');
  await page.getByText('比较版本',{exact:true}).waitFor();
  await click('.desk-head .desk-primary');await see('.desk-change.base');
  assert.equal(writes,0);
  await click('.desk-actions .desk-primary');await see('.desk-diff h3');
  await page.setViewportSize({width:430,height:560});
  await snap('03-narrow');
  assert.ok(await page.locator('.code-desk').evaluate(el=>el.scrollWidth<=el.clientWidth));
  approve=true;await click('.desk-actions .desk-primary');
  await page.getByText(/已保存并回读文件/).waitFor();
  assert.equal(writes,1);assert.ok(body.includes('leadMinutes: 12'));assert.ok(body.includes('retryMinutes: 9'));
  await click('.desk-aria');await see('.desk-diff h3');
  await page.getByRole('button',{name:'退回提案'}).click();await page.getByText(/已退回提案/).waitFor();
  assert.equal(declined,1);assert.equal(writes,1);
  const beforeAgent=body;
  await click('.desk-aria');await see('.desk-diff h3');
  loseReply=true;
  await click('.desk-actions .desk-primary');await page.getByText(/已通过原请求核实/).waitFor();
  assert.ok(body.includes('付款通知'));assert.equal(writes,2);
  assert.equal(queries,1);
  await click('.desk-undo');await page.getByText(/撤销上次保存 ·/).waitFor();
  assert.equal(writes,2);assert.ok((await page.locator('.desk-change.next').innerText()).includes('付款提醒'));
  await snap('04-undo');
  approve=false;await click('.desk-actions .desk-primary');await page.getByText('已取消保存，草稿未改动').waitFor();
  assert.equal(writes,2);assert.equal(queries,1);
  approve=true;await click('.desk-actions .desk-primary');await page.getByText(/已撤销并回读文件/).waitFor();
  assert.equal(body,beforeAgent);assert.equal(writes,3);assert.equal(await page.locator('.desk-undo').isVisible(),false);
  await click('.desk-aria');await see('.desk-diff h3');await click('.desk-actions .desk-primary');
  await page.getByText(/已保存并回读文件/).waitFor();
  version='external';body='external edit';
  await click('.desk-undo');await page.getByText(/已停止撤销/).waitFor();
  assert.equal(writes,4);assert.equal(body,'external edit');assert.equal(queries,1);
  assert.equal(await page.evaluate(()=>{
   window.work.holdEditor();const locked=document.getElementById('code-module-view').inert;
   window.work.resumeEditor();return locked&&!document.getElementById('code-module-view').inert;
  }),true);
  await click('.desk-head [aria-label="核对磁盘版本"]');
  await page.getByText('已核对磁盘版本',{exact:true}).waitFor();
  await page.locator('.cm-content').focus();
  await page.keyboard.press('Control+a');await page.keyboard.insertText('local change');
  body='someone else edited';version='external2';
  await click('.desk-head [aria-label="核对磁盘版本"]');await page.getByText('比较版本',{exact:true}).click();
  await page.fill('.desk-manual','partly merged');
  await click('.desk-head [aria-label="返回项目地图"]');
  await observer();await page.keyboard.press('Control+Shift+f');await see('.desk-recovery-row');
  await page.getByText('打开 '+source,{exact:true}).click();await page.getByText('比较版本',{exact:true}).click();
  assert.equal(await page.inputValue('.desk-manual'),'partly merged');
  await click('.desk-head [aria-label="返回项目地图"]');
  await observer();await page.keyboard.press('Control+Shift+f');await see('.desk-recovery-row');
  await page.getByText('放弃草稿…',{exact:true}).click();await page.getByText('确认放弃这份草稿',{exact:true}).click();
  await page.evaluate(()=>window.work.checkDrafts());
  assert.equal(body,'someone else edited');assert.equal(writes,4);
  await click('.desk-head [aria-label="返回项目地图"]');await page.keyboard.press('Control+Shift+f');
  await page.getByRole('button',{name:'文件',exact:true}).click();await click('.desk-file');await see('.cm-content');
  await page.locator('.cm-content').focus();await page.keyboard.insertText('private draft text');
  content=false;
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('code-map-refresh')));
  await page.locator('.cm-editor').waitFor({state:'detached'});
  await observer();await page.keyboard.press('Control+Shift+f');await see('.desk-recovery-row');
  const masked=await page.locator('.code-desk').innerText();
  assert.ok(!masked.includes(source)&&!masked.includes('private draft text'));
  await page.getByText('放弃草稿…',{exact:true}).click();
  await page.getByText('确认放弃这份草稿',{exact:true}).click();
  await page.evaluate(()=>window.work.checkDrafts());assert.equal(writes,4);
  await page.evaluate(()=>window.work.close());
  assert.deepEqual(errors,[]);
  console.log('PASS · Code map / permission / lazy editor / search / preview / cancel / draft / external conflict / narrow / apply / lost reply / guarded undo / handoff / recovery / manual merge / revoke');
 }finally{await browser.close();}
}
async function checkCanvas(page,snap){
 const view=page.locator('.code-viewport'),world=page.locator('.code-world');
 const network=world.locator('.map-network'),flow=world.locator('.code-flow');
 const camera=()=>network.evaluate(el=>el.style.transform);
 const press=async key=>{await page.keyboard.press(key);await page.waitForTimeout(390);};
 const move=async(x,y,dx,dy)=>{
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});await page.mouse.up();
 };
 const project=async(id,board)=>{
  await page.evaluate(({id,board})=>{
   window.testId=id;window.testBoard=board;
   document.dispatchEvent(new CustomEvent('code-map-refresh'));
  },{id,board});
  await page.waitForFunction(id=>document.getElementById('code-module-view').dataset.projectId===id,id);
  await page.waitForTimeout(420);
 };
 const activity=detail=>page.evaluate(detail=>document.dispatchEvent(new CustomEvent('code-activity',{detail})),detail);
 const box=async selector=>{
  const b=await page.locator(selector).first().boundingBox();
  assert(b,selector);
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height};
 };
 const within=(n,target,tolerance=2)=>assert.ok(Math.abs(n-target)<tolerance,n+' vs '+target);
 const file='.map-file[data-file="'+source+'"]';
 const focusNode=async selector=>{
  const p=await box(selector);await page.mouse.move(p.x,p.y);
  await page.waitForTimeout(180);
  // Hover must never pop up a readout or blocking modal on the canvas.
  assert.equal(await view.locator('.hub-readout,.code-detail').count(),0);
  await page.mouse.click(p.x,p.y);
  assert.equal(await page.locator(selector).first().getAttribute('data-selected'),'true');
  assert.equal(await view.locator('.hub-readout,.code-detail').count(),0);
 };
 const initial=await camera();
 await focusNode(file);await snap('05-focus');
 await press('Escape');assert.equal(await camera(),initial);
 assert.equal(await page.locator(file).evaluate(n=>n===document.activeElement),true);
 for(const key of ['Enter','Space']){
  await press(key);assert.equal(await page.locator(file).getAttribute('data-selected'),'true');await press('Escape');
 }
 for(const selector of ['.map-project','.map-step[data-author=workspace]','.map-step[data-author=executor]']){
  await focusNode(selector);
  const p=await box(selector);await page.mouse.click(p.x,p.y);
  assert.equal(await page.locator(selector).first().getAttribute('data-selected'),null);
 }
 assert.equal(initial,await camera());
 const pan=async target=>{
  const items=['.map-step[data-author=workspace]',target,'.flow-feed .flow-entry[data-role=executor]'];
  const before=await Promise.all(items.map(box)),p=before[2];
  await move(p.x,p.y,65,-36);
  const after=await Promise.all(items.map(box));
  for(const [i,b] of before.entries()){
   within(after[i].x-b.x,65);within(after[i].y-b.y,-36);
  }
  const focus=after[1],distance=after[0].x-focus.x;
  await page.mouse.move(focus.x,focus.y);await page.mouse.wheel(0,-180);await page.waitForTimeout(300);
  const zoomed=await box(target);
  within(zoomed.x,focus.x);within(zoomed.y,focus.y);
  assert.ok(Math.abs((await box(items[0])).x-zoomed.x)>Math.abs(distance)*1.1);
  console.log('PASS · same camera',target,JSON.stringify({drag:[after[0].x-before[0].x,after[2].y-before[2].y],anchorError:[zoomed.x-focus.x,zoomed.y-focus.y]}));
 };
 await pan(file);
 await view.focus();await press('0');assert.equal(await camera(),initial);
 for(const key of ['a','w','s','d','+','-']){
  const was=await camera();await press(key);assert.notEqual(was,await camera(),key);
 }
 await press('d');await page.mouse.dblclick(65,58);await page.waitForTimeout(400);
 assert.equal(initial,await camera());
 const at=Date.now()-5400;
 const live={id:'proj-demo',turnKey:'a',working:true,observer:true,executor:true,turnStartedAt:at,
  observerAvatar:portrait('02'),executorAvatar:portrait('08'),observerPhase:'tool',executorPhase:'tool',
  steps:[{id:'check',role:'executor',tool:'exec_command',state:'completed',startedAt:at,finishedAt:at+900,exitCode:7},
   {id:'note',role:'workspace',tool:'project_map',action:'survey',state:'running',startedAt:at+1000},
   {id:'write',role:'executor',tool:'edit_file',state:'running',startedAt:at+1200,target:'src/new.ts'}]};
 await activity(live);await page.waitForTimeout(380);
 const fresh='.map-file[data-file="src/new.ts"]';
 assert.equal(await network.count(),1);assert.equal(await network.locator('.map-file').count(),8);
 // A survey has no file target. Even a recent note from that actor must not
 // animate a second route to an unrelated source in the same turn.
 const checkTarget=async()=>{
  assert.equal(await network.locator('.map-transit.live-active').count(),1);
  assert.equal(await network.locator('.map-transit.executor.live-active').count(),1);
  assert.deepEqual(await network.locator('.map-file[data-live-target]').evaluateAll(files=>files.map(n=>n.dataset.file)),['src/new.ts']);
  assert.equal(await network.locator('.map-transit').evaluateAll(paths=>paths.some(el=>el.getAnimations().some(a=>a.effect.getTiming().iterations===Infinity))),false);
 };
 await checkTarget();
 assert.equal(await network.locator('.flow-entry[data-state=failed]').count(),1);
 assert.equal(await network.locator('.flow-issue').innerText(),'运行命令未通过');
 assert.equal(await network.locator('.flow-subject').innerText(),'new.ts');
 await pan(fresh);const held=await camera();
 const data={connected:true,name:'账单助手',files:7,nodes,edges:[[0,1]],pending:2,notes:[{path:source,author:'workspace',text:'已核对过期提醒'}],
  agreement:[{section:'criteria',text:'以回执为准'}],steps:[
   {role:'workspace',action:'note',path:source,at:at+3000,receipt:'read'},
   {role:'executor',action:'edit_file',change:'update',path:source,at:at+2000,receipt:'edit',added:12,removed:3,line:8,hunks:2}]};
 await project(live.id,data);assert.equal(held,await camera());
 await checkTarget();
 assert.equal(await world.locator(file+'[data-shared][data-evidence]').count(),1);
 await view.focus();await press('0');await snap('06-live');
 // A receipt selects its real map node without changing the camera.
 const receipt=flow.locator('.flow-entry[data-role=executor][data-file="src/new.ts"]').first();
 const beforeSelect=await camera();
 for(const action of ['click','focus']){
  if(action==='focus')await page.mouse.move(3,3);
  await receipt[action]();
  assert.equal(await network.locator(fresh+'[data-tracked]').count(),1,action);
  if(action==='focus'&&await network.locator(fresh).getAttribute('data-selected')!=='true')await press('Enter');
  assert.equal(await network.locator(fresh).getAttribute('data-selected'),'true',action);
  assert.equal(await receipt.evaluate(row=>row.hasAttribute('data-linked')),true,action);
  if(action==='click')await snap('06-receipt-selection');
  await press('Escape');
  assert.equal(await network.locator('.map-file[data-selected]').count(),0);
  assert.equal(await flow.locator('.flow-entry[data-linked]').count(),0);
  assert.equal(await camera(),beforeSelect);
 }
 // Measure rendered coordinates, including the camera and counter-scaling.
 // Both the flat grid and directory overview must leave the files accessible.
 const checkPlacement=async label=>{
  const metrics=await network.evaluate(root=>{
   const rect=node=>node.getBoundingClientRect();
   const viewport=rect(root.closest('.code-viewport')),wide=viewport.width>=800;
   const inside=r=>r.width>0&&r.height>0&&r.top>=viewport.top-2&&r.bottom<=viewport.bottom+2&&r.left>=viewport.left-2&&r.right<=viewport.right+2;
   const errors=[];
   const [left,right]=['workspace','executor'].map(role=>{
    const face=root.querySelector('.map-step[data-author='+role+'] .map-agent-avatar');
    const portrait=rect(face),x=portrait.left+portrait.width/2;
    const list=rect(root.querySelector('.flow-column[data-role='+role+'] .flow-list'));
    if(!face.naturalWidth||!inside(portrait)||!inside(list)||!face.checkVisibility({opacityProperty:true,visibilityProperty:true}))errors.push(role+' hidden');
    if(list.top<portrait.bottom-2||x<list.left-2||x>list.right+2)errors.push(role+' detached');
    return {portrait,list};
   });
   if(left.list.right>right.list.left+2||left.portrait.right>right.portrait.left+2)errors.push('columns overlap');
   const files=[...root.querySelectorAll('.map-file')].map(node=>rect(node.querySelector('.map-kind')));
   const project=rect(root.querySelector('.map-project'));
   for(const r of [...files,project]){
    if(!inside(r))errors.push('outside viewport');
    if(wide?(r.left<left.list.right-2||r.right>right.list.left+2):r.bottom>Math.min(left.portrait.top,right.portrait.top)+2)errors.push('outside map area');
   }
   const span=Math.max(...files.map(r=>r.right))-Math.min(...files.map(r=>r.left));
   return {errors,wide,left,right,project,count:files.length,span};
  });
  assert.deepEqual(metrics.errors,[],label+' '+JSON.stringify(metrics));
  assert.ok(metrics.count>=8&&metrics.span>0,label+' missing file grid');
  console.log('PASS · map and both role columns',label,metrics.count,'files in',Math.round(metrics.span),'px');
 };
 // Live stream, consensus and Mira's observation note must all render directly on canvas without clicking any node, and without any exit code jargon.
 const checkReadable=async label=>{
  const metrics=await flow.evaluate(root=>{
   const cards=[...root.querySelectorAll('.flow-entry')];
   const actions=cards.map(row=>row.querySelector('.flow-operation'));
   const limits=root.closest('.code-viewport').getBoundingClientRect();
   const visible=el=>{
    const list=el.closest('.flow-list'),area=list.getBoundingClientRect(),start=list.scrollTop;
    const fits=r=>r.width>0&&r.height>0&&r.left>=Math.max(area.left,limits.left)-1&&r.right<=Math.min(area.right,limits.right)+1&&
     r.top>=Math.max(area.top,limits.top)-1&&r.bottom<=Math.min(area.bottom,limits.bottom)+1;
    const r=el.getBoundingClientRect();
    if(fits(r))return true;
    if(list.scrollHeight<=list.clientHeight||!['auto','scroll'].includes(getComputedStyle(list).overflowY))return false;
    // A short native viewport may need its own scroll. Every row still has
    // to fit in full there, without moving the map or scrolling the page.
    list.scrollTop+=Math.round((r.top-area.top)*list.offsetHeight/area.height);
    const reachable=fits(el.getBoundingClientRect());
    list.scrollTop=start;
    return reachable;
   };
   return {cards:cards.length,clipped:cards.filter(el=>!visible(el)).length,
    size:Math.min(...actions.map(el=>parseFloat(getComputedStyle(el).fontSize)*el.getBoundingClientRect().height/el.offsetHeight))};
  });
  assert.ok(metrics.cards>=6&&metrics.size>=12&&metrics.clipped===0,label+' '+JSON.stringify(metrics));
  console.log('PASS · readable live activity',label,JSON.stringify(metrics));
 };
 await checkReadable('wide');await checkPlacement('wide');
 const checkPortraitRoom=async (label,side,size)=>{
  const result=await flow.evaluate(async (root,{side,size})=>{
   const bounds={x:side==='right'?innerWidth-size:0,y:innerHeight-size,width:size,height:size};
   const update=visible=>document.dispatchEvent(new CustomEvent('code-overlay-bounds',
    {detail:{program:'workspace',visible,bounds}}));
   update(true);
   await new Promise(r=>setTimeout(r,400));
   const items=[...root.closest('.map-network').querySelectorAll('.flow-entry,.flow-col-head,.flow-center,.map-agent,.map-project,.map-kind')];
   const hits=items.filter(n=>{
    const r=n.getBoundingClientRect(),list=n.closest('.flow-list')?.getBoundingClientRect();
    const top=Math.max(r.top,list?.top??0),bottom=Math.min(r.bottom,list?.bottom??innerHeight);
    return r.width&&bottom>top&&bottom>bounds.y+1&&top<innerHeight&&r.right>bounds.x+1&&r.left<bounds.x+size-1;
   }).map(n=>[n.className,Math.round(n.getBoundingClientRect().left),Math.round(n.getBoundingClientRect().right),bounds.x,size,root.style.paddingInline]);
   const outside=items.some(n=>n.getBoundingClientRect().right>innerWidth+1||n.getBoundingClientRect().left< -1);
   return {hits,outside};
  },{side,size});
  await snap(label);
  assert.deepEqual(result,{hits:[],outside:false},label+' '+JSON.stringify(result));
  await checkReadable(label);
 };
 const hidePortrait=async ()=>{
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('code-overlay-bounds',{detail:{visible:false,program:'workspace'}})));
  await page.waitForTimeout(400);
 };
 await checkPortraitRoom('06-left','left',158);
 await checkPortraitRoom('06-right','right',188);
 await hidePortrait();
 const canvasText=await flow.innerText();
 assert.match(canvasText,/以回执为准/);
 assert.match(canvasText,/已核对过期提醒/);
 assert.match(canvasText,/\+12.*−3/);
 assert.match(canvasText,/未通过/);
 assert.doesNotMatch(await view.innerText(),/退出码/);
 await focusNode('.map-step[data-author=executor]');await snap('07-executor-focus');await press('Escape');
 const many={...data,files:80,nodes:[...nodes,...Array.from({length:41},(_,i)=>({path:'src/path'+i+'.ts'}))]};
 await project(live.id,many);await snap('08-groups');await checkReadable('groups');
 await checkPlacement('groups');
 assert.equal(await network.locator('.map-file').count(),49);
 for(const width of [1180,640]){
  await page.setViewportSize({width,height:790});
  await project(live.id,data);
  await checkPlacement('fit-'+width);await snap('08-fit-'+width);
  await checkPortraitRoom('08-right-'+width,'right',158);
  await hidePortrait();
 }
 await page.setViewportSize({width:430,height:730});await page.waitForTimeout(430);
 await project(live.id,data);await snap('09-narrow');await checkReadable('narrow');await checkPlacement('narrow');
 await checkPortraitRoom('09-right','right',158);
 await checkPortraitRoom('09-left','left',142);
 await hidePortrait();
 await project('proj-second',{connected:false,name:'画布 2'});
 const standby=async label=>{
  const project=world.locator('.map-network[data-standby] .map-project');
  const mark=project.locator('.map-link-mark svg');
  await mark.waitFor({state:'visible',timeout:4000});
  assert.equal(await world.locator('.map-step[data-author]').count(),2);
  assert.equal(await world.locator('.map-file,.map-connect').count(),0);
  const text=await world.innerText();
  assert.match(text,/Mira/);assert.match(text,/Aria/);
  assert.doesNotMatch(text,/账单助手|active\.ts|画布\s*\d|在对话中输入|\/关联项目|连接本地文件夹/);
  assert.equal((text.match(/等待关联/g)||[]).length,1,label);
  assert.equal((await project.innerText()).trim(),'等待关联');
  assert.equal(await project.locator('h2:visible').count(),1);
  assert.equal(await project.locator('svg:visible').count(),1);
  // Match the shared OS asset rather than accepting any decorative SVG.
  assert.ok(await mark.evaluate(async svg=>{
   const {mountProgramIcon}=await import('/核心/OS/Client/Desktop/ui/program-icons.mjs');
   const host=document.createElement('span');
   mountProgramIcon(host,'link');
   const expected=host.querySelector('svg');
   return svg.getAttribute('viewBox')===expected.getAttribute('viewBox')&&svg.innerHTML.trim()===expected.innerHTML.trim();
  }),label+' should use the OS link icon');
  const layout=await network.evaluate(root=>{
   const box=node=>node.getBoundingClientRect();
   const bounds=box(root.closest('.code-viewport'));
   const link=root.querySelector('.map-link-mark svg'),heading=root.querySelector('.map-project h2');
   const icon=box(link),title=box(heading);
   const visible=[link,heading].every(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true}));
   const group=selector=>{
    const node=root.querySelector(selector);
    const parts=[node,...node.querySelectorAll('.map-who,.map-duty,h2')].map(box).filter(r=>r.width&&r.height);
    return {left:Math.min(...parts.map(r=>r.left)),right:Math.max(...parts.map(r=>r.right)),
     top:Math.min(...parts.map(r=>r.top)),bottom:Math.max(...parts.map(r=>r.bottom))};
   };
   const seats=['.map-step[data-author=workspace]','.map-project','.map-step[data-author=executor]'].map(group);
   const inside=seats.every(r=>r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1);
   return {seats,inside,visible,separate:seats[0].right<=seats[1].left&&seats[1].right<=seats[2].left,
    below:title.top>=icon.bottom&&Math.abs(title.left+title.width/2-icon.left-icon.width/2)<2};
  });
  assert.ok(layout.visible&&layout.inside&&layout.separate&&layout.below,label+' '+JSON.stringify(layout));
  await snap(label);
  const start=await camera(),popups=[];
  const popup=()=>popups.push('popup'),dialog=d=>{popups.push(d.type());return d.dismiss();};
  page.on('popup',popup);page.on('dialog',dialog);
  try{
   for(const key of ['click','Enter','Space']){
    if(key==='click')await project.click();
    else{await project.focus();await page.keyboard.press(key);}
    await page.waitForTimeout(120);
    assert.equal(await page.locator('.hub-readout,.code-detail,.code-chooser,dialog:visible,[role=dialog]:visible,[popover]:popover-open,.code-desk:visible').count(),0,label+' '+key);
    assert.deepEqual(popups,[],label+' '+key);
    await page.keyboard.press('Escape');
   }
   assert.equal(await camera(),start);
   assert.equal(await project.getAttribute('data-selected'),null);
  }finally{
   page.off('popup',popup);page.off('dialog',dialog);
  }
 };
 await standby('10-standby-narrow');
 await activity({...live,id:'proj-second'});await page.waitForTimeout(400);
 assert.equal(await network.count(),1);
 assert.doesNotMatch(await view.innerText(),/账单助手|active\.ts|画布\s*\d|未关联|退出码/);
 assert.equal(await world.locator('button,[role=button]').count(),0);
 await snap('11-unindexed');await pan(fresh);
 await activity({id:'proj-second',working:false,steps:[]});
 await page.waitForTimeout(420);await standby('12-idle-return');
 await page.setViewportSize({width:1260,height:756});
 await page.waitForTimeout(450);await standby('13-standby-wide');
 // Monitor actual animations during first presentation and repeated reads.
 // A snapshot taken only after settling would miss a replay of short pulses.
 const monitor=()=>page.evaluate(()=>{
  const seen=new Set();
  let frame;
  const sample=()=>{
   const graph=document.querySelector('#code-module-view[data-project-id="proj-history"] .map-network');
   for(const node of graph?.querySelectorAll('.map-receipt,.map-transit,.map-pulse,.flow-entry')||[]){
    if(node.getAnimations().some(a=>!(a instanceof CSSTransition)&&a.playState==='running'))seen.add(node.getAttribute('class'));
   }
   frame=requestAnimationFrame(sample);
  };
  sample();
  window.endReplayCheck=()=>{cancelAnimationFrame(frame);return [...seen];};
 });
 const noReplay=async label=>assert.deepEqual(await page.evaluate(()=>window.endReplayCheck()),[],label);
 // Reproduce the distinct read and focus actions seen during a real handoff.
 const trial={...live,id:'proj-check',executorPhase:'waiting',turnStartedAt:at,steps:[
  {role:'workspace',tool:'project_map',action:'board',id:'read',state:'completed',startedAt:at,finishedAt:at+40},
  {role:'workspace',tool:'project_map',action:'board',id:'pin',state:'completed',startedAt:at+200,finishedAt:at+260},
  {role:'workspace',tool:'link',action:'task_result',id:'await',state:'running',startedAt:at+300},
  {role:'executor',tool:'project_map',action:'verify',id:'version',state:'completed',startedAt:at+400,finishedAt:at+480}]};
 const trialMap={...data,focus:source,notes:[],agreement:[],steps:[
  {role:'executor',action:'verify',path:source,at:at+420,receipt:'v',after:'3d474912'.repeat(8)},
  {role:'executor',action:'edit_file',path:source,at:at+360,receipt:'e',line:3,added:1,removed:1,after:'3d474912'.repeat(8)},
  {role:'workspace',action:'focus',path:source,at:at+220,receipt:'f'}]};
 await project(trial.id,trialMap);await activity(trial);await page.waitForTimeout(420);
 assert.equal(await flow.locator('.flow-task').innerText(),'Aria 已核验，待回信');
 assert.match(await flow.locator('.flow-totals').innerText(),/active.ts.*L3/);
 assert.equal(await network.locator('.map-step[data-ready] .map-stage-label').innerText(),'已核验，待回信');
 assert.equal(await network.locator('.map-checks i[data-role=executor]').count(),1);
 assert.equal(await flow.getByText('查看项目地图',{exact:true}).count(),1);
 const focusRow=flow.locator('.flow-entry[data-trace]').filter({hasText:'聚焦 active.ts'});
 for(const key of ['click','Enter','Space']){
  if(key==='click')await focusRow.click();
  else{await page.mouse.move(4,4);await focusRow.focus();await press(key);}
  assert.equal(await network.locator('.map-file[data-selected]').getAttribute('data-file'),source);
  assert.match(await flow.locator('.flow-verdict').innerText(),/active.ts.*Aria 已核验.*3d474912/);
  assert.ok(await flow.locator('.flow-verdict').isVisible());
  if(key==='click')await snap('13-reference');
  await press('Escape');
 }
 assert.equal(await flow.locator('.flow-version:not(:empty)').innerText(),'#3d474912');
 await snap('13-verified');
 // A visible focus/note must not hide an older, still-current check on this file.
 const reviewMap={...trialMap,steps:[
  {role:'workspace',action:'verify',path:source,at:at+2020,receipt:'wv',after:'3d474912'.repeat(8)},
  ...trialMap.steps]};
 const reviewLive={...trial,steps:[...trial.steps,
  {role:'workspace',tool:'project_map',action:'verify',id:'wv',state:'completed',startedAt:at+2000,finishedAt:at+2070},
  ...Array.from({length:12},(_,i)=>({id:'post'+i,role:'workspace',tool:'exec_command',state:'completed',at:at+2200+i*100})),
  {role:'workspace',tool:'read_file',id:'visible-file',target:source,state:'completed',at:at+3600}]};
 await project(trial.id,reviewMap);await activity(reviewLive);await page.waitForTimeout(340);
 const both=flow.locator('.flow-entry[data-verified][data-linked]');
 const checkLane=flow.locator('.flow-list[data-role=workspace]');
 assert.equal(await checkLane.evaluate(n=>n.scrollTop),0);
 await network.locator('.map-file[data-file="'+source+'"]').click();
 assert.equal(await both.count(),2);
 assert.ok(await both.evaluateAll(els=>els.every(n=>{
  const r=n.getBoundingClientRect(),l=n.closest('.flow-list').getBoundingClientRect();
  return r.top>=l.top-1&&r.bottom<=l.bottom+1;
 })));
 assert.match(await flow.locator('.flow-verdict').innerText(),/Mira、Aria.*3d474912/);
 assert.ok(await checkLane.evaluate(n=>n.scrollTop>0));
 await snap('13-paired');
 await press('Escape');
 assert.equal(await checkLane.evaluate(n=>n.scrollTop),0);
 await activity(trial);
 await project(trial.id,{...trialMap,steps:[{role:'executor',action:'stale',path:source,at:at+520,receipt:'s'},...trialMap.steps]});
 assert.equal(await network.locator('.map-checks i').count(),0);
 assert.match(await flow.locator('.flow-issue').innerText(),/active.ts.*待复核/);
 console.log('PASS · verified files, invalidation and distinct click / keyboard focus');
 const archive={...many,steps:[{role:'workspace',action:'verify',path:source,at:at-80000,receipt:'history'}],notes:[],pending:0};
 const history={id:'proj-history',turnKey:'previous',working:false,observerAvatar:live.observerAvatar,executorAvatar:live.executorAvatar};
 await monitor();
 await project(history.id,archive);
 await noReplay('opening a project must not animate old receipts');
 const roles=['workspace','executor'];
 const row=(role,i)=>({role,id:role+'-'+i,tool:'read_file',target:many.nodes[7+i].path,
  state:'completed',startedAt:at-50000+i*1000,finishedAt:at-49900+i*1000});
 history.steps=Array.from({length:32},(_,i)=>roles.map(role=>row(role,i))).flat();
 await activity(history);await page.waitForTimeout(410);
 const lane=role=>flow.locator('.flow-column[data-role='+role+'] .flow-list');
 const laneRange=role=>flow.locator('.flow-column[data-role='+role+'] .flow-range').innerText();
 const mira=lane('workspace'),aria=lane('executor');
 for(const role of roles){
  const list=lane(role);
  assert.equal(await list.locator('.flow-entry[data-kind=call]').count(),32);
  assert.match(await laneRange(role),/1–\d+ \/ 3[23].*↓/);
  assert.equal(await list.locator('.flow-entry').first().getAttribute('data-file'),row(role,31).target);
  assert.ok(await list.evaluate(n=>n.scrollHeight>n.clientHeight+100),role+' should have its own scroll range');
 }
 await checkPlacement('history');
 assert.equal(await network.locator('.map-transit.live-active,.map-file[data-live-target]').count(),0);
 await snap('14-history');
 await monitor();
 await activity(history);
 await project(history.id,archive);
 await view.focus();await press('0');
 await noReplay('polling and resetting the camera must not replay history');
 const historyCamera=await camera();
 // Selecting an off-screen file reveals that file in both role histories.
 // Hovering it or clearing the temporary selection preserves the reading position.
 const historyFile=network.locator('.map-file[data-file="'+row('executor',2).target+'"]');
 await historyFile.focus();
 for(const list of [mira,aria])assert.equal(await list.evaluate(n=>n.scrollTop),0);
 await press('Enter');
 for(const list of [mira,aria]){
  const visible=await list.evaluate(n=>{
   const first=n.querySelector('[data-linked]'),box=n.getBoundingClientRect(),r=first?.getBoundingClientRect();
   return n.scrollTop>0&&r?.top>=box.top-1&&r.bottom<=box.bottom+1;
  });
  assert.ok(visible,'pin did not reveal this file in both streams');
 }
 await snap('14-pin');
 await press('Escape');
 for(const list of [mira,aria])assert.equal(await list.evaluate(n=>n.scrollTop),0);
 assert.equal(await camera(),historyCamera);
 console.log('PASS · map selection reveals both role histories and Escape restores them');

 const wheel=async list=>{
  const b=await list.boundingBox();
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
  await page.mouse.wheel(0,181);
  await page.waitForFunction(role=>document.querySelector('.flow-column[data-role='+role+'] .flow-list')?.scrollTop>10,await list.getAttribute('data-role'));
  await page.waitForTimeout(220);
  assert.equal(await camera(),historyCamera,'wheel in a scrollable stream changed the map');
 };
 await wheel(mira);
 assert.match(await laneRange('workspace'),/↑/);
 assert.equal(await aria.evaluate(list=>list.scrollTop),0);
 const anchor=await mira.evaluate(list=>{
  const {top,bottom}=list.getBoundingClientRect();
  const row=[...list.children].find(n=>n.getBoundingClientRect().top>=top&&n.getBoundingClientRect().bottom<=bottom);
  return row&&{path:row.dataset.file,offset:row.getBoundingClientRect().top-top};
 });
 assert.ok(anchor?.path,'no fully readable receipt in the scrolled list');
 const anchorOffset=()=>mira.evaluate((list,path)=>{
  const row=[...list.children].find(n=>n.dataset.file===path);
  return row?.getBoundingClientRect().top-list.getBoundingClientRect().top;
 },anchor.path);
 await snap('15-reading');
 await activity({...history,steps:[...history.steps,...roles.map(role=>row(role,32))]});
 await page.waitForTimeout(360);
 assert.equal(await aria.locator('.flow-entry').first().getAttribute('data-file'),row('executor',32).target);
 assert.equal(await mira.locator('.flow-entry').first().getAttribute('data-file'),row('workspace',32).target);
 assert.equal(await aria.evaluate(list=>list.scrollTop),0,'the unscrolled side lost its newest entry');
 within(await anchorOffset(),anchor.offset);
 await snap('16-reading-after-insert');
 await wheel(aria);within(await anchorOffset(),anchor.offset);
 await snap('17-independent-scroll');
 console.log('PASS · latest first / no replay / both streams scroll independently / preserved reading anchor');
 await project('proj-demo',null);
 await page.locator(file).waitFor({state:'visible'});
 assert.equal(await network.locator(fresh).count(),0);
 console.log('PASS · direct on-canvas stream / zero hover readout / zero exit code / focus tracing / camera / outside 48 / project switch / idle pair');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
