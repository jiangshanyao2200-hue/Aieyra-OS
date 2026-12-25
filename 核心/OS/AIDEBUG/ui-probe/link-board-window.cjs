'use strict';
// Standalone Electron proof. Only an ephemeral foreground test office is eligible.
// AI-CHAIN: link.entry -> link.sharing | 从独立 Link 打开共享、切换项目、恢复草稿并验证窄屏提交 | link | link.sharing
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
  const expand=async()=>{
    await wait(()=>!!document.querySelector('#station-board:popover-open .share-scope[data-scope="SCOPE-1"] summary'));
    await run(()=>document.querySelector('.share-scope[data-scope="SCOPE-1"]:not([open]) summary')?.click());
  };
  await expand();
  await wait(()=>document.querySelector('#station-board:popover-open')?.innerText.includes('Client/Home'));
  assert(await run(()=>['回合后收取','仅主动发送','待处理','共享动态'].every(t=>document.getElementById('share-list').innerText.includes(t))));
  await capture('link-board.png');
  assert(await run(()=>{
    const list=document.getElementById('share-list');
    document.querySelector('#share-nav [data-section="动态"]').click();
    return list.scrollTop>0&&list.querySelector('.share-followup')?.textContent.includes('正在核对记录')&&
      list.querySelector('.share-diagnostic')?.textContent.includes('当前')&&document.querySelector('#share-build').hidden;
  }));
  await run(()=>{
    document.querySelector('#share-issue').click();
    document.getElementById('share-target').selectedIndex=1;
    document.getElementById('share-category').value='layout';
    document.getElementById('share-brief').value='确认接入先后次序';
    const picker=document.getElementById('share-project');
    picker.value='aieyra-ui';picker.dispatchEvent(new Event('change'));
  });
  await wait(()=>document.querySelector('#share-list')?.innerText.includes('共享动态')&&
    !document.querySelector('#share-list').textContent.includes('Client/Home'));
  assert(await run(()=>{
    if(!document.querySelector('#share-form').hidden||document.querySelector('#share-brief').value)return false;
    document.querySelector('#share-compose').click();
    document.querySelector('#share-brief').value='另一个项目的草稿';
    const picker=document.getElementById('share-project');
    picker.value='os';picker.dispatchEvent(new Event('change'));
    return true;
  }));
  await expand();
  await wait(()=>document.querySelector('#share-list')?.innerText.includes('Client/Home')&&
    document.getElementById('share-brief').value==='确认接入先后次序');
  assert(await run(()=>document.querySelector('#share-target').selectedIndex===1&&
    document.querySelector('#share-category').value==='layout'&&!document.querySelector('#share-detail').hidden));
  await run(()=>document.getElementById('share-send').click());
  await wait(()=>document.getElementById('share-list').innerText.includes('确认接入先后次序'));
  await run(()=>{
    document.getElementById('share-compose').click();
    document.getElementById('share-brief').value='项目成员可按序补读';
    document.getElementById('share-send').click();
  });
  await wait(()=>document.getElementById('share-list').innerText.includes('项目成员可按序补读'));
  assert(await run(()=>document.querySelector('.share-scope[open]')?.innerText.includes('Client/Home')));
  win.setContentSize(490,500);
  await run(()=>document.getElementById('share-issue').click());
  await wait(()=>innerWidth<550&&document.getElementById('share-form').hidden===false);
  assert(await run(()=>{
    const p=document.getElementById('station-board'),r=p.getBoundingClientRect();
    return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&p.scrollWidth<=p.clientWidth+1;
  }));
  await capture('link-board-narrow.png');
  win.destroy();app.exit(0);
}).catch(e=>{console.error(e);app.exit(1);});
