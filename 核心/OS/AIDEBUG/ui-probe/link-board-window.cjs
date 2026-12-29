'use strict';
// Standalone Electron proof. Only an ephemeral foreground test office is eligible.
// AI-CHAIN: link.entry -> link.sharing | 从独立 Link 核对只读动态、项目切换和窄屏协作收件箱 | link | link.sharing
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {AIEYRA_TEST_ORIGIN:origin,AIEYRA_TEST_RUNTIME:expectedID,TEMP:scratch}=process.env;
assert(/^aieyra-ui-session-/.test(path.basename(scratch)));
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)&&!/:1793[256]$/.test(origin));
app.setPath('userData',path.join(scratch,'BoardView'));
app.whenReady().then(async()=>{
  const info=await (await fetch(origin+'/api/health',{redirect:'error'})).json();
  assert.equal(info.runtime_id,expectedID);
  const win=new BrowserWindow({show:false,width:1190,height:775,useContentSize:true,
    webPreferences:{backgroundThrottling:false,paintWhenInitiallyHidden:true,contextIsolation:true,sandbox:true}});
  const wc=win.webContents;
  const run=func=>wc.executeJavaScript('('+func.toString()+')()',true);
  async function wait(check){
    for(let n=0;n<70;n++){if(await run(check))return;await delay(125);}
    throw Error('Shared panel state: '+await run(()=>document.querySelector('#station-board')?.innerText));
  }
  const capture=async name=>{
    await run(async()=>{await document.fonts.ready;});
    await wc.capturePage(undefined,{stayHidden:true,stayAwake:true});
    wc.invalidate();
    await delay(950);
    const image=await wc.capturePage(undefined,{stayHidden:true});
    assert(!image.isEmpty());
    await fs.writeFile(path.join(scratch,name),image.toPNG());
  };
  await win.loadURL(origin+'/');
  await wait(()=>document.querySelectorAll('.seat').length>=4);
  await run(()=>document.getElementById('open-share').click());
  await wait(()=>document.querySelector('#station-board:popover-open [data-feed="scope:1"]')?.innerText.includes('调整首页的消息区域'));
  assert(await run(()=>{
    const list=document.getElementById('share-list');
    return list.querySelector('[data-feed="issue:2"]')?.innerText.includes('正在核对记录')&&
      list.querySelector('[data-feed="scope:1"] .feed-author')?.innerText.trim()&&
      getComputedStyle(list).scrollbarWidth==='none'&&getComputedStyle(list).overflowY==='auto'&&
      !list.querySelector('time,details,button,input,select,form')&&!list.textContent.includes('隔离计划的原话样本');
  }));
  await capture('link-board.png');
  await run(()=>document.getElementById('inbox-view').click());
  const hasReservation=()=>document.querySelector('#collaboration-inbox .inbox-row[data-kind=owned]')?.innerText.includes('Client/Home');
  await wait(hasReservation);
  await run(()=>{
    const picker=document.getElementById('share-project');
    picker.value='aieyra-ui';picker.dispatchEvent(new Event('change'));
  });
  await wait(()=>{
    const inbox=document.getElementById('collaboration-inbox');
    return document.getElementById('share-project').value==='aieyra-ui'&&
      !!inbox.querySelector('.inbox-empty,.inbox-row')&&!inbox.textContent.includes('Client/Home')&&
      !document.getElementById('share-list').querySelector('[data-feed="scope:1"]');
  });
  await run(()=>{
    const picker=document.getElementById('share-project');
    picker.value='os';picker.dispatchEvent(new Event('change'));
  });
  await wait(hasReservation);
  win.setContentSize(490,500);
  await wait(()=>innerWidth<550&&document.querySelector('#collaboration-inbox')?.checkVisibility());
  assert(await run(()=>{
    const p=document.getElementById('station-board'),r=p.getBoundingClientRect();
    const list=document.getElementById('collaboration-inbox');
    return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&p.scrollWidth<=p.clientWidth+1&&
      list.scrollWidth<=list.clientWidth+1&&getComputedStyle(list).scrollbarWidth==='none'&&
      getComputedStyle(list).overflowY==='auto'&&!list.querySelector('time,details,button,input,select,form')&&
      !/静默记录|等待主动查收|隔离计划的原话样本/.test(list.textContent);
  }));
  await capture('link-board-narrow.png');
  win.destroy();app.exit(0);
}).catch(e=>{console.error(e);app.exit(1);});
