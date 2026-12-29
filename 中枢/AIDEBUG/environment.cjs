// AI-CHAIN: os.matrix -> core.rpc | Optional private, offline Debian replay. A fresh disposable AIDEBUG profile is mandatory. | workspace | workspace.computer
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const show=(home,sel)=>wire.evaluate(home,s=>{
 const el=document.querySelector(s);
 if(!el)throw Error('未找到 '+s);
 el.scrollIntoView({block:'nearest',behavior:'instant'});
},sel);

async function facts({home,click,picture}){
 await show(home,'.pc-installed summary');
 await click('.pc-installed summary',260);
 const result=await wire.evaluate(home,()=>{
  const page=document.getElementById('system-environment-view');
  const facts=page.querySelector('.pc-installed');
  const rows=Array.from(facts.querySelectorAll('.pc-metric b'),n=>n.textContent);
  return {tiers:page.querySelector('.pc-main').children.length,verified:facts.dataset.verified,
   stage:page.querySelector('.pc-stage').textContent,location:/Debian$/i.test(rows[0]),host:rows[1],space:rows[2],size:rows[3],estimate:rows[4],disk:rows[5],
   overflow:Math.max(...[facts,page.querySelector('.pc-main'),...page.querySelectorAll('.pc-tier,.pc-project-system')].map(n=>n.scrollWidth-n.clientWidth))};
 });
 assert(result.tiers===3&&result.verified==='true'&&result.stage==='未启用'&&result.location&&result.overflow<2,JSON.stringify(result));
 assert.match(result.size,/MiB/);assert.match(result.space,/MiB|GiB/);
 await show(home,'#pc-review-package');
 const shot=await picture();
 await click('#pc-review-package',120);
 await wire.waitFor('重新检查可用空间后保留焦点和展开状态',()=>wire.evaluate(home,()=>{
  const fact=document.querySelector('.pc-installed');
  return fact.open&&fact.getAttribute('aria-busy')==='false'&&document.activeElement?.id==='pc-review-package';
 }),6000);
 await show(home,'.pc-installed summary');await click('.pc-installed summary',150);
 await show(home,'#pc-native-terminal');
 return {...result,shot};
}

async function direct({home,click,call,shellId,second,picture}){
 const start=async()=>{
  await click('#launch-environment',360);
  await show(home,'#pc-native-terminal');
  await click('#pc-native-terminal',420);
  return wire.waitFor('从环境直达选中项目的 Windows 终端',async()=>{
   const id=await shellId();
   return id&&id!==second&&await wire.evaluate(home,()=>{
    const term=document.getElementById('system-terminal-view');
    return term.closest('.os-float[data-active]')&&term.checkVisibility()&&term.dataset.target==='windows'&&
     term.dataset.running==='true'&&term.querySelector('.xterm-rows')?.textContent.includes('PS');
   })&&id;
  },11000);
 };
 const id=await start();
 assert.equal(await start(),id,'再次进入只能接回同一活动终端');
 await wire.waitFor('后台刷新不抢走当前终端光标',()=>wire.evaluate(home,()=>{
  const term=document.querySelector('[data-window=terminal][data-active]');
  return !!term&&term.contains(document.activeElement);
 }),4300);
 await click('.pc-terminal',145);
 await home.insertText("Write-Output ('MATRIX-'+(6*7)+'-DIRECT'); exit 11");
 await call({op:'key',key:'Enter',ms:230});
 const receipt=await wire.waitFor('独立终端正常退出',()=>wire.evaluate(home,()=>{
  const code=document.getElementById('system-terminal-view')?.dataset.exitCode;
  const text=document.querySelector('.pc-terminal .xterm-rows')?.textContent||'';
  return text.includes('MATRIX-42-DIRECT')&&code==='11'&&{code:'退出码 11',reused:true};
 }),7500);
 return {...receipt,shot:await picture()};
}

async function debian({home,click,call,config,core,picture,phase}){
 assert.equal(process.env.AIEYRA_AIDEBUG_PC_LIVE,'debian');
 assert.equal(process.env.AIEYRA_FOREGROUND_DEMO,config);
 const scratch=fs.realpathSync(os.tmpdir());
 const root=fs.realpathSync(path.dirname(config));
 assert.match(path.basename(scratch),/^aieyra-ui-debian-/);
 assert.match(path.relative(scratch,root),/^aieyra-foreground-[A-Za-z0-9]+$/);
 const initial=(await core('workspace.computer',{action:'list'})).computer;
 const names=Object.keys(initial.Projects);
 assert.equal(names.length,1);const project=names[0],owner=initial.Projects[project].Owner;
 assert(!initial.Distro&&!initial.Projects[project].Container&&!initial.Images.debian&&!initial.Images.local);
 assert.match(initial.ID,/^[a-f0-9]{24}$/);assert.match(owner,/^[a-f0-9]{24}$/);
 const request=async(action,args={})=>{
  const result=await core('workspace.computer',{action,project,...args});
  assert(result.ok,action+' 未完成');
  return result;
 };
 const current=async()=>{
  const value=(await request('list')).computer;
  assert(value.ID===initial.ID&&Object.keys(value.Projects).length===1&&value.Projects[project]?.Owner===owner);
  return value;
 };
 const folder=fs.realpathSync((await request('folder',{target:'output'})).value);
 assert(folder.startsWith(root+path.sep)&&!fs.readdirSync(folder).length);
 const out=path.join(folder,'native.txt');
 const bytes=Buffer.from('debian-13 /work UI-42\n'),hash=b=>createHash('sha256').update(b).digest('hex');
 const inspect=()=>{assert.deepEqual(fs.readFileSync(out),bytes);return hash(fs.readFileSync(out));};
 const shot={},action=async(sel,ms=270)=>{await show(home,sel);await click(sel,ms);};
 const ready=(desc,sel,limit=19500)=>wire.waitFor(desc,()=>wire.evaluate(home,s=>{
  const frame=document.querySelector('#system-environment-view .pc-frame');
  return frame?.dataset.busy!=='true'&&frame?.querySelector(s)?.checkVisibility();
 },sel),limit);
 const sample=()=>wire.evaluate(home,()=>({
  stats:Array.from(document.querySelectorAll('.pc-stats b'),n=>n.textContent),
  state:document.querySelector('.pc-project-system .pc-summary small')?.textContent
 }));
 phase('校验独立资料，按阶段在界面中启用专用 Debian');
 let closed=false;
 try{
  const openDetail=async sel=>{if(!await wire.evaluate(home,s=>!!document.querySelector(s)?.open,sel))await action(sel+' summary');};
  await click('#launch-environment',365);
  await openDetail('.pc-installed');
  const install='.pc-debian #pc-install:enabled';
  await ready('仅全新的项目可启用',install);
  await action(install,180);
  const progress=await wire.waitFor('安装五段进度',()=>wire.evaluate(home,()=>{
   const el=document.querySelector('.pc-steps');
   return el?.dataset.phase&&el.querySelectorAll('li').length===5&&{phase:Number(el.dataset.phase),steps:el.querySelectorAll('li').length};
  }),6000);
  shot.install=await picture();
  await ready('已完成离线装配与引擎自检','.pc-stage[data-ready=true]',40000);
  await openDetail('.pc-detail');
  await ready('专用引擎选中','#pc-prepare:enabled');
  const state=await current();
  assert.equal(state.Distro,'ready');assert.equal(state.Projects[project].Backend,'debian');
  shot.ready=await picture();
  phase('进入新项目，核查系统标识、挂载点与真实退出码');
  await action('#pc-prepare');
  await ready('项目已运行','#pc-enter:enabled',32000);
  const started=await sample(),p=(await current()).Projects[project];
  assert.equal(await wire.evaluate(home,()=>document.querySelector('.pc-guest')?.textContent),'1 个项目运行中');
  assert.equal(p.Status,'运行中');assert(p.Container&&p.Image&&p.Stats);
  assert.match(started.stats[1],/iB/);
  await show(home,'#pc-enter');shot.project=await picture();
  await click('#pc-enter',360);
  await wire.waitFor('进入专用 Debian 的 PTY',()=>wire.evaluate(home,()=>{
   const pane=document.getElementById('system-terminal-view');
   return pane.closest('.os-float[data-active]')&&pane.checkVisibility()&&pane.dataset.target==='debian'&&
    pane.dataset.running==='true'&&pane.querySelector('.xterm-rows')?.textContent.includes('$');
  }),16000);
  await click('.pc-terminal',160);
  await home.insertText(". /etc/os-release; printf '%s-%s %s UI-%d\\n' \"$ID\" \"$VERSION_ID\" \"$PWD\" $((6*7)) | tee /output/native.txt; exit 13");
  await call({op:'key',key:'Enter',ms:200});
  await wire.waitFor('终端回显 Debian 版本和工作路径',()=>wire.evaluate(home,()=>{
   return document.querySelector('.pc-terminal .xterm-rows')?.textContent.includes('debian-13 /work UI-42')&&document.getElementById('system-terminal-view')?.dataset.exitCode==='13';
  }),13000);
  const before=inspect();
  shot.shell=await picture();
  await click('#launch-environment',390);
  await ready('环境更新','#pc-hibernate');
  phase('休眠和恢复同一项目，核对持久输出后回收');
  await action('#pc-hibernate');
  await openDetail('.pc-detail');
  await ready('单个项目休眠完成','#pc-prepare:enabled');
  const sleeping=await sample();
  assert(await wire.evaluate(home,()=>!document.querySelector('.pc-guest')));
  assert.match(sleeping.state,/已休眠/);assert.equal(inspect(),before);
  await show(home,'#pc-prepare');shot.suspended=await picture();
  await action('#pc-prepare');await ready('项目复用原容器','#pc-enter:enabled',30000);
  const after=inspect(),resumed=(await current()).Projects[project];
  assert.equal(resumed.Container,p.Container);assert.equal(resumed.Status,'运行中');
  await action('#pc-remove');await click('.pc-confirm [type=submit]',300);
  await openDetail('.pc-detail');
  await ready('刚才的项目已回收','#pc-prepare:enabled');
  assert(!(await current()).Projects[project].Container);assert.equal(inspect(),before);
  await openDetail('.pc-detail');await action('#pc-uninstall');
  await click('.pc-confirm [type=submit]',340);
  await openDetail('.pc-installed');
  await ready('确认已移除本次专用实例','#pc-install:enabled',32000);
  const end=await current();assert(!end.Distro&&!end.Images.debian&&!end.Images.local);
  assert.equal(inspect(),before);closed=true;
  await openDetail('.pc-detail');
  assert(await wire.evaluate(home,()=>document.getElementById('pc-prepare').disabled),'不得在移除内置系统后隐式改用本机 Docker');
  phase('移除测试系统，旧日志仍可查，转回同一个项目的 Windows 进程');
  assert(await wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.running==='false'&&document.querySelector('.pc-terminal .xterm-rows')?.textContent.includes('debian-13 /work UI-42')));
  await action('#pc-native-terminal',400);
  await wire.waitFor('返回同一项目的 Windows 终端',()=>wire.evaluate(home,()=>{
   const pane=document.getElementById('system-terminal-view');
   return !!pane?.closest('[data-window=terminal][data-active]')&&pane.dataset.running==='true'&&pane.dataset.target==='windows'&&pane.querySelector('.xterm-rows')?.textContent.includes('PS');
  }),9600);
  await click('.pc-terminal',170);
  await home.insertText("Write-Output ('MATRIX-'+(6*7)+'-RESTORED'); exit 14");
  await call({op:'key',key:'Enter',ms:250});
  await wire.waitFor('退出返回的 Windows 终端',()=>wire.evaluate(home,()=>document.getElementById('system-terminal-view')?.dataset.exitCode==='14'),7600);
  return {progress,started,sleeping,version:'debian-13',cwd:'/work',before,after,sameContainer:true,removed:true,shot};
 }finally{
  // Never stop an active terminal. Do not switch engines to recover an error.
  if(!closed){
   const now=await current(),p=now.Projects[project];
   if(now.Distro&&p.Backend==='debian'&&p.Container&&!(p.Users||[]).length)await request('remove');
   const end=await current();
   if(end.Distro&&!end.Projects[project].Container)await request('uninstall',{confirm:initial.ID});
  }
 }
}
module.exports={facts,direct,debian};
