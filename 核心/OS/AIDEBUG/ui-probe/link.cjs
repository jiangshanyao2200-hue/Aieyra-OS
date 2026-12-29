'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {execFile}=require('node:child_process');
const http=require('node:http');
const {promisify}=require('node:util');
const {createHash}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const {webContents}=require('electron');
const wire=require('../desktop-wire.cjs');
const paths=require('../../Client/Desktop/src/paths.cjs');

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const assembly=path.resolve(__dirname,'../../../..');
const linkPath='核心/OS/Program/official/link';
const program=path.join(assembly,linkPath);
const resolveOffice=config=>path.join(paths.dataDir(config),'Programs','Link Office');

module.exports=async function link({home,owner,config,core,folder,probe,check,picture,officialAccount,extensions,handlers}){
 const call=q=>probe.command(q);
 const reveal=async()=>call({surface:'link',op:'hover',...await view(()=>({x:innerWidth-6,y:innerHeight-6})),ms:220});
 const onLink=async q=>{
  if(['click','hover'].includes(q.op)&&['#minus','#plus','#fit','#open-share','#copy-access'].includes(q.selector))await reveal();
  return call({surface:'link',...q});
 };
 const click=(selector,ms=210)=>onLink({op:'click',selector,ms});
 const wait=(selector,ms=6500)=>onLink({op:'wait',selector,ms});
 const waitFor=(name,fn,timeout=8500)=>wire.waitFor(name,fn,timeout);
 const actualConfig=path.resolve(process.env.AIEYRA_FOREGROUND_DEMO||'.'),scratch=await fs.realpath(process.env.TEMP);
 const data=resolveOffice(config),rel=path.relative(scratch,data);
 assert(actualConfig===path.resolve(config)&&/^aieyra-ui-session-/.test(path.basename(scratch))&&rel&&!path.isAbsolute(rel)&&!rel.startsWith('..'+path.sep));
 let wc,origin,fixture,embedded;
 const view=(fn,arg)=>wire.bounded('读取 Link 页面 '+fn.toString().slice(0,90),()=>wire.evaluate(wc,fn,arg),3500);
 const host=(fn,arg)=>wire.evaluate(home,fn,arg);
 const selected=()=>view(()=>{
  const anchors=document.querySelectorAll('.seat[aria-expanded=true]');
  const pane=document.getElementById('pair-detail');
  return {openSeats:anchors.length,seat:anchors[0]?.dataset.seat,controls:anchors[0]?.getAttribute('aria-controls'),
   detailHidden:pane.hidden,transform:document.getElementById('world').style.transform};
 });
 const expectClosed=async()=>{
  const status=await selected();
  assert.equal(status.openSeats,0);
  assert.equal(status.seat,undefined);
  assert.equal(status.detailHidden,true);
  return status;
 };
 const mapPose=()=>view(()=>{
  const m=new DOMMatrixReadOnly(getComputedStyle(document.getElementById('world')).transform);
  const seats=Object.fromEntries([...document.querySelectorAll('#nodes .seat')].map(node=>{
   const r=node.getBoundingClientRect();
   return [node.dataset.seat,[r.x,r.y,r.width,r.height]];
  }));
  const plane=['html','body','#board','#canvas','#surface','#world','#nodes'].map(s=>{
   const n=document.querySelector(s);return [s,n.getBoundingClientRect().top,n.scrollTop];
  });
  return {x:m.e,y:m.f,scale:m.a,seats,plane};
 });
 const floating=async before=>{
  await waitFor('详情悬浮在工位图上层',()=>view(()=>document.querySelector('#surface[data-pair-phase=expanded] > #pair-detail:not([hidden])')?.checkVisibility()));
  const panel=await view(()=>{
   const pane=document.getElementById('pair-detail'),r=pane.getBoundingClientRect();
   return {x:r.x,y:r.y,width:r.width,height:r.height,
    inside:r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
    front:pane.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
    anchors:document.querySelectorAll('.seat[aria-controls=pair-detail][aria-expanded=true]').length};
  });
  assert(panel.inside&&panel.front&&panel.anchors===1,JSON.stringify(panel));
  const current=await mapPose();
  assert.deepEqual([current.x,current.y,current.scale],[before.x,before.y,before.scale],'打开详情时镜头改变');
  if(JSON.stringify(current.plane)!==JSON.stringify(before.plane)){
   const layout=await view(()=>[document.documentElement,document.body].map(n=>{
    const s=getComputedStyle(n);
    return [n.tagName,n.className,s.position,s.margin,s.padding,s.top,s.translate,s.transform,s.height,n.getAnimations().map(a=>a.animationName)];
   }));
   assert.deepEqual(current.plane,before.plane,'打开详情时容器移动 '+JSON.stringify(layout));
  }
  assert.deepEqual(current.seats,before.seats,'打开详情时工位坐标改变');
  return {...panel,seats:Object.keys(current.seats).length,scale:current.scale};
 };
 const wheelOnMap=async (target,dy=-110)=>{
  const before=await mapPose(),ui=wc.getZoomFactor();
  const event=await onLink({op:'scroll',...target,dy,ms:300});
  const after=await mapPose();
  assert(event.receipt&&after.scale>before.scale&&ui===wc.getZoomFactor(),JSON.stringify({target,before:before.scale,after:after.scale}));
  return {before:before.scale,after:after.scale};
 };
 const selector=id=>'.seat[data-seat='+JSON.stringify(id)+']';
 const available=()=>onLink({op:'wait-surface',ms:38000});
 const officeMenu=async name=>{
  await call({op:'context',selector:'#dock-link',ms:150});
  const {id}=await call({op:'wait-surface',surface:'surface-menu',ms:5000});
  return call({op:'click',surface:id,selector:'[role=menuitem]',name,ms:140});
 };
 const ready=()=>wait('#fit',10000);
 const seed=async (...args)=>{
  const {stdout}=await promisify(execFile)('python',['-X','utf8','-B',path.join(__dirname,'link-fixture.py'),origin,...args],
   {windowsHide:true,timeout:48000,env:{...process.env,AIEYRA_LINK_TEST_ROOT:data}});
  return JSON.parse(stdout);
 };
 const readOffice=route=>wire.bounded('本机办公室 '+route,()=>new Promise((resolve,reject)=>{
  const request=http.get(origin+route,{agent:false,signal:AbortSignal.timeout(4500)},response=>{
   const chunks=[];
   response.on('data',chunk=>chunks.push(chunk));
   response.on('end',()=>resolve({status:response.statusCode,body:Buffer.concat(chunks)}));
   response.on('error',reject);
  });
  request.on('error',reject);
 }),5000);
 const ensureVisible=async seat=>{
  if(await view(()=>document.getElementById('surface').dataset.view!=='stations'))await fit();
  await wait(seat);
 };
 const stationState=id=>view(q=>{
  const node=document.querySelector(q);
  return node&&{state:node.dataset.state,label:node.querySelector('.seat-state-label').textContent,
   brief:node.querySelector('.seat-brief').textContent,animation:getComputedStyle(node.querySelector('.status-signal i')).animationName};
 },selector(id));
 const fit=async()=>{
  // The native child surface and its toolbar can commit on different frames.
  await reveal();
  await waitFor('复位按钮位置稳定',()=>view(async()=>{
   const button=document.getElementById('fit');
   const rect=()=>button.getBoundingClientRect(),start=rect();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const end=rect();
   return end.width>0&&start.x===end.x&&start.y===end.y&&button.contains(document.elementFromPoint(end.x+end.width/2,end.y+end.height/2));
  }));
  await click('#fit',330);
 };
 const projectRow=()=>view(()=>{
  const rows=[...document.querySelectorAll('#nodes .seat[data-project="os"]')].map(el=>{
   const rect=el.getBoundingClientRect();
   return {id:el.dataset.seat,x:rect.x,y:Math.round(rect.y),right:rect.right,bottom:rect.bottom};
  }).sort((a,b)=>a.y-b.y||a.x-b.x);
  const bands=[...new Set(rows.map(r=>r.y))].map(y=>rows.filter(r=>r.y===y).length);
  return {order:rows.map(r=>r.id),lines:bands.length,bands,width:innerWidth,
   layout:document.getElementById('surface').dataset.projectLayout,
   visible:rows.every(r=>r.x>=-1&&r.right<=innerWidth+1&&r.y>=-1&&r.bottom<=innerHeight+1),
   separate:rows.every((r,i)=>rows.slice(i+1).every(o=>r.right<=o.x+1||r.bottom<=o.y+1))};
 });
 const resize=async width=>{
  const native=await call({op:'resize',width,height:720});
  assert(Math.abs(native.size[0]-width)<=2,JSON.stringify(native.size));
  // Docking and resizing can commit native bounds, CSS width and zoom on
  // different frames. Re-sample the same embedded view without resizing it again.
  let surface,viewport,previous='';
  await waitFor('Link 窗口、页面宽度和缩放一致',async()=>{
   const rows=await call({op:'surfaces'});
   surface=rows.find(item=>item.id===embedded.id&&item.page==='link'&&item.visible);
   if(!surface){previous='';return false;}
   ({viewport}=await onLink({op:'viewport'}));
   if(!viewport.width||!(surface.zoom>0)||Math.abs(surface.bounds.width-viewport.width*surface.zoom)>3){
    previous='';return false;
   }
   const key=[surface.id,surface.bounds.width,surface.zoom,viewport.width,viewport.dpr].join('/');
   const settled=previous===key;previous=key;return settled;
  }).catch(error=>{throw Error(error.message+' '+JSON.stringify({surface,viewport}));});
  assert.equal(surface.id,embedded.id);
  assert(Math.abs(surface.bounds.width-viewport.width*surface.zoom)<=3,JSON.stringify({surface,viewport}));
  return {native:native.size[0],css:viewport.width,zoom:surface.zoom,dpr:viewport.dpr};
 };
 // These read-only samples live only inside the temporary replay process.
 // Keep the original renderer, preload, IPC access checks and surface rules.
 const avatar='data:image/png;base64,'+(await fs.readFile(path.join(__dirname,'../../Client/Desktop/assets/os.png'))).toString('base64');
 const photo=id=>({ok:true,avatar:id===71?avatar:''});
 const people=[
  {id:21,name:'青禾',username:'青禾公开名',accountCard:true,joined:true,online:true,updated:1},
  {id:71,name:'清溪',username:'清溪本人名',station:'开发席',hasAvatar:true,accountCard:false,joined:true,online:true,updated:1},
  {id:91,name:'隐藏姓名',username:'私有登录名',nickname:'私有昵称',station:'整理工位',accountCard:false,online:false,updated:1}
 ];
 const capture=async name=>require('../window-contrast.cjs').captureWindow(owner,path.join(folder,name));
 async function publicDesks(phase){
  const bridge=require('../../Client/Desktop/host/growth-surface.cjs'),original=bridge.growthSurface;
  let seat=71,offline=false;
  const rejected=[];
  const client={growth(p){
   if(offline)return {ok:false,state:'offline',error:'隔离断线'};
   if(p.action==='avatar')return photo(p.seat);
   if(p.action==='directory')return {ok:true,seat,seats:people,edges:[]};
   if(p.action==='grants')return {ok:true,grants:[]};
   if(p.action==='agenda')return {ok:true,seat,seq:1,admin:false,canMerge:false,joined:true,
    self:people.find(m=>m.id===seat),issues:[],tracks:p.member?[{member:p.member,seat:'os-test',ref:'SCOPE-1',
     station:'测试工位',title:'核对公开议程',paths:['sample.mjs']}]:[]};
   rejected.push(p.action);return {ok:false};
  }};
  const local={localStatus:()=>({leaderConnected:true,leaderOnline:false,member:seat,worker:'test'}),read:()=>[]};
  const signal=()=>wc.send('link:identity-changed',true);
  const synced=(id,timeout)=>waitFor('共创目录显示当前账号',()=>view(id=>{
   const a=document.querySelector('#growth-office'),self=a.querySelectorAll('.gl-desk[data-self=true]');
   return a.querySelector('.gl-sync').dataset.sync==='live'&&self.length===1&&Number(self[0].dataset.seat)===id&&
    a.querySelectorAll('.gl-desk').length===3&&a.dataset.connected==='true';
  },id),timeout);
  try{
   phase('隔离目录样本 · 本人突出、他人只读、领导空闲仍保有归属');
   bridge.growthSurface=(c,area,p,...rest)=>area==='link'?original(client,area,p,null,local):original(c,area,p,...rest);
   signal();await synced(71);await fit();
   const peer='.gl-desk[data-seat="21"]';
   const desk=await view(q=>{
    const self=document.querySelector('.gl-desk[data-self=true]'),other=document.querySelector(q);
    return {mine:self.querySelector('.name small').textContent,ratio:self.getBoundingClientRect().width/other.getBoundingClientRect().width};
   },peer);
   assert.equal(desk.mine,'我');assert(desk.ratio>1.1);
   await waitFor('本人可见头像解码成功',()=>view(()=>document.querySelector('.gl-desk[data-self=true] img.role-face')?.naturalWidth>0));
   const names=()=>view(()=>Object.fromEntries([...document.querySelectorAll('.gl-desk')].map(n=>[n.dataset.seat,n.querySelector('.name span').textContent])));
   const before=await names();
   await capture('link-self.png');
   assert.deepEqual(before,{21:'青禾公开名',71:'清溪本人名',91:'整理工位'});
   await click(peer,390);
   await waitFor('他人仅有公开议程',()=>view(()=>{
    const pane=document.querySelector('#pair-detail .gl-seat-popover');
    return pane?.checkVisibility()&&pane.innerText.includes('青禾公开名')&&pane.innerText.includes('核对公开议程')&&
     !pane.querySelector('input,textarea,form')&&!/邀请|接入|认领|发送/.test(pane.innerText);
   }));
   await capture('link-peer.png');await click('.gl-pop-close');
   phase('断连一轮保留工位并自动恢复');
   offline=true;
   // Allow one normal 20 s poll, then one 10 s retry, with rendering headroom.
   await waitFor('正在重连且工位保留',()=>view(()=>document.querySelector('.gl-sync')?.dataset.sync==='retrying'&&
    document.querySelectorAll('.gl-desk[data-online=true]').length===2),25500);
   await capture('link-retry.png');offline=false;await synced(71,15500);
   phase('全览计入共创工位，切号清除原本人标识');
   for(let i=0;i<8&&await view(()=>document.getElementById('surface').dataset.view==='stations');i++)await click('#minus',230);
   await waitFor('项目全览计入三个公开工位',()=>view(()=>{
    const g=document.querySelector('#project-names [data-kind=community]');
    return g?.checkVisibility({visibilityProperty:true})&&g.innerText.includes('3 个工位');
   }));
   await capture('link-community-overview.png');await fit();seat=21;signal();await synced(21);
   const after=await names();
   await capture('link-switch.png');
   assert.deepEqual(after,{21:'青禾公开名',71:'开发席',91:'整理工位'});
   assert(await view(()=>!document.querySelector('.gl-desk[data-seat="71"] img.role-face')&&
    !/清溪本人名|私有登录名|隐藏姓名|私有昵称/.test(document.querySelector('#growth-office').innerText)));
   assert.deepEqual(rejected,[]);
   return {source:'隔离目录样本',desk,readOnly:true,reconnected:true,overviewCount:3,switched:true,before,after};
  }finally{
   bridge.growthSurface=original;
   wc.send('link:identity-changed',false);
  }
 }
 async function inspectHub(phase){
  phase('隔离中枢样本 · 本人与所绑定工位的动作和只读议程');
  const handler=handlers.get('hub'),{growthAgenda}=require('../../Client/Desktop/host/growth-surface.cjs');
  const until=Date.now()+120000;
  const track={seat:'os-123456789abc',member:71,station:'核验工位',ref:'SCOPE-1',
   title:'核对文件状态',activity:'testing',working:true,until,paths:['sample.mjs']};
  const sample={growth:p=>{
   if(p.action==='avatar')return photo(p.seat);
   if(p.action==='directory')return {ok:true,seat:71,seats:people,more:false};
   assert.equal(p.action,'agenda');
   return {ok:true,seq:1,seat:71,validUntil:until,issues:[],tracks:[track],review:{pending:0,ready:0},counts:{working:1,active:1}};
  }};
  const self='.hg-person[data-self=true][data-seat="71"]';
  const station='.hg-person[data-kind=station][data-member="71"]';
  try{
   handlers.set('hub',(p,...a)=>p?.action==='growth'?growthAgenda(sample,null,p):handler(p,...a));
   await call({op:'click',selector:'#dock-hub',ms:330});
   await call({op:'wait',selector:'#hub-view [data-node="hub.growth"] .hg-caption',ms:20000});
   await call({op:'key',key:'0'});
   await waitFor('中枢分开显示本人和所属工位',()=>host(([a,b])=>{
    const own=document.querySelector(a),work=document.querySelector(b);
    const roster=Array.from(document.querySelectorAll('.hg-person'),n=>n.textContent).join(' ');
    return own?.checkVisibility()&&own.textContent.includes('清溪本人名 · 我')&&work?.checkVisibility()&&work.textContent.includes('核验工位')
     &&roster.includes('青禾公开名')&&roster.includes('整理工位')&&!/私有登录名|隐藏姓名|私有昵称/.test(roster);
   },[self,station]));
   const evidence=[];
   for(const [selector,title] of [[self,'我的开发议程'],[station,'工位任务']]){
    await call({op:'click',selector,ms:420});
    const result=await waitFor(title,()=>host(title=>{
     const panel=document.querySelector('#hub-growth'),t=panel?.innerText||'';
     // The fixture's username contains 本人 even when it labels the owner of
     // a station. Only the banner's status line identifies the account view.
     const status=panel?.querySelector('.hg-member-info > strong')?.textContent;
     const account=title==='我的开发议程';
     const active=document.querySelectorAll('.hg-branch[data-reporting=true]');
     const related=active.length===1&&active[0].dataset.member==='71'&&active[0].dataset.seat==='os-123456789abc';
     return panel?.checkVisibility()&&t.includes(title)&&status===(account?'本人 · 工位工作中':'报工 · 测试')&&
      t.includes('核对文件状态')&&t.includes('报工 · 测试')&&t.includes('登记 1 项')&&t.includes('sample.mjs')&&
      related&&!document.querySelector('.hg-sprout,.hg-beam[data-state=working]')&&
      {title,readOnly:!panel.querySelector('textarea,input,[contenteditable=true]'),
       owner:status.startsWith('本人 · '),status};
    },title));
    assert(result.readOnly);assert.equal(result.owner,selector===self);
    await capture(selector===self?'hub-self.png':'hub-station.png');evidence.push(result);
    await call({op:'key',key:'Escape',ms:240});
    await waitFor('关闭议程后回到中枢地图',()=>host(()=>document.getElementById('hub-node-card').hidden));
   }
   return evidence;
  }finally{
   handlers.set('hub',handler);home.send('workspace:growthChanged');
  }
 }
 async function inspectSurfaces(phase){
  const base=handlers.get('settingsUpdates'),room=handlers.get('growthRoom');
  const settings=async selector=>call({op:'click',surface:'settings',selector,ms:260});
  const result={};
  try{
   phase('本机设置 · 未登录的版本与操作门禁');
   await call({op:'click',selector:'#api-bubble'});
   const pane=webContents.fromId((await call({op:'wait-surface',surface:'settings'})).id);
   await settings('#updates-tab');
   const readUpdates=()=>wire.evaluate(pane,()=>{
    const el=id=>document.getElementById(id);
    return {phase:el('release-phase').textContent,account:el('release-account').textContent,
     version:el('release-version').textContent,check:!el('update-check').disabled,rollback:!el('update-rollback').disabled};
   });
   result.local=await waitFor('未登录仍显示本地构建',async()=>{
    const r=await readUpdates();return r.phase==='本地构建'&&r.account==='未登录'&&r.version&&r;
   });
   assert(!result.local.check&&!result.local.rollback);
   await capture('settings-local.png');
   phase('隔离设置样本 · 登录后检查、按需差异、无备份禁用恢复');
   const status={...await base({action:'status'}),repositorySignedIn:true,signedIn:true};
   const requests=[];
   handlers.set('settingsUpdates',async p=>{
    requests.push(p);
    if(['status','integrity'].includes(p.action))return status;
    if(p.action==='repository_check')return {ok:true,round:'local-round',version:'1.2.3',rollback:null,canDiff:true,
     files:[{path:'sample.mjs',state:'update',base:'abc',local:'abc',digest:'def'}]};
    if(p.action==='repository_diff'&&p.round==='local-round'&&p.path==='sample.mjs'){
     const lines=Array.from({length:36},(_,i)=>'第 '+(i+1)+' 行').join('\n');
     return {ok:true,before:'更新前正文\n'+lines+'\n原稿末行',after:'更新后正文\n'+lines+'\n新版末行'};
    }
    return {ok:false};
   });
   await settings('#profile-tab');await settings('#updates-tab');
   await waitFor('隔离登录样本可以检查',async()=>{const s=await readUpdates();return s.account==='Aieyra 已登录'&&s.check;});
   await settings('#update-check');
   await waitFor('文件结果已就绪',()=>wire.evaluate(pane,()=>!!document.querySelector('#repo-files details')));
   assert(!requests.some(p=>p.action==='repository_diff'));
   await settings('#update-advanced > summary');
   await settings('#repo-files details > summary');
   await waitFor('差异显示原稿和新版',()=>wire.evaluate(pane,()=>{
    const text=document.querySelector('#repo-files').innerText;return text.includes('更新前正文')&&text.includes('更新后正文');
   }));
   result.sample=await readUpdates();assert(!result.sample.rollback);
   assert.deepEqual(requests.filter(p=>p.action.startsWith('repository_')).map(p=>p.action),['repository_check','repository_diff']);
   const revealLine=async (wc,selector)=>{
    await wire.evaluate(wc,q=>document.querySelector(q).scrollIntoView({block:'center',behavior:'instant'}),selector);
    await waitFor('正文和操作位于可见区域 '+selector,()=>wire.evaluate(wc,q=>{
     const n=document.querySelector(q),r=n.getBoundingClientRect();
     const at=document.elementFromPoint(r.left+Math.min(25,r.width/2),r.top+r.height/2);
     return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&!!at&&(n.contains(at)||at.contains(n));
    },selector));
    await delay(160);
   };
   await revealLine(pane,'#repo-files [data-change=delete]');
   await capture('settings-diff.png');
   await revealLine(pane,'#repo-files [data-change=add]:last-child');
   assert(await wire.evaluate(pane,()=>document.querySelector('#repo-files [data-change=add]:last-child').innerText.includes('新版末行')));
   await capture('settings-diff-end.png');
   await revealLine(pane,'#repo-apply');
   await capture('settings-bottom.png');
   handlers.set('settingsUpdates',base);
   await call({op:'key',key:'Escape',surface:'settings'});await call({op:'wait-surface',surface:'settings',visible:false});
   phase('隔离联系人样本 · 展示公开用户名和工位名，隐藏私有资料');
   let viewer=71,notifyAccount;
   const forbidden=[];
   const messages=people.map(({id,...card},i)=>({...card,id:i+1,seat:id,voice:'owner',kind:'discuss',
    content:'共创群核验消息 '+(i+1),at:new Date().toISOString()}));
   handlers.set('growthRoom',require('../../Client/Desktop/host/contacts-room.cjs').createContactsRoom({
    subscribe(fn){notifyAccount=fn;},status:()=>({signedIn:true,user:{id:viewer}}),
    async growth(p){
     const seat=viewer;
     if(p.action==='avatar'){
      if(p.seat===91||p.seat===71&&seat!==71)forbidden.push(p.seat);
      return photo(p.seat);
     }
     if(p.action==='directory'){
      // Let the first room messages arrive before the switched directory.
      if(seat===21)await delay(550);
      return {ok:true,seat,seats:people,more:false};
     }
     if(p.action==='room')return {ok:true,seat,messages,unchanged:p.last===messages.length};
     if(p.action==='discuss')forbidden.push('discuss');
     return {ok:true,seat};
    }
   }));
   home.send('workspace:growthChanged');
   const select=selector=>call({op:'click',selector,ms:410});
   await select('#dock-sessions');await select('#sd-tab-people');
   result.contacts=await waitFor('共创公开身份与隐私边界',()=>host(()=>{
    const all=[...document.querySelectorAll('#home-inbox [data-growth-seat]')].filter(n=>n.checkVisibility());
    const text=all.map(n=>n.innerText).join(' ');
    return all.length===3&&{rows:all.length,redacted:!/私有昵称|私有登录名|隐藏姓名/.test(text),
     publicName:text.includes('青禾公开名'),ownName:text.includes('清溪本人名'),station:text.includes('整理工位')};
   }));
   await revealLine(home,'#home-inbox [data-growth-seat="91"]');
   await capture('contacts-public.png');
   assert.deepEqual(result.contacts,{rows:3,redacted:true,publicName:true,ownName:true,station:true});
   phase('隔离共创群 · 换号时消息先到，核对本人标记、群成员与隐藏头像');
   await select('#sd-tab-groups');await select('#home-inbox [data-public-room="eyra"]');
   const inspectRoom=async (id,area)=>waitFor('群聊身份与名片 '+id+' '+area,()=>host(([id,area])=>{
    const root=document.querySelector(area);
    if(!root?.checkVisibility())return;
    const row=n=>root.querySelector('[data-growth-seat="'+n+'"]');
    const name=n=>row(n)?.querySelector('.chat-name')?.textContent||'';
    const me=row(id);
    if(!name(21).includes('青禾公开名')||!name(71).includes(id===71?'清溪本人名':'开发席')||
       !name(91).includes('整理工位')||me?.dataset.growthSelf!=='true')return;
    if(area==='.gr-messages'&&me.querySelector('.gr-badge')?.textContent!=='我')return;
    const portrait=row(71).querySelector('img.role-face');
    if(id===71?!portrait?.naturalWidth:!!portrait)return;
    return {self:root.querySelectorAll('[data-growth-self=true]').length,
     hidden:!row(91).querySelector('img.role-face')&&!/私有登录名|隐藏姓名|私有昵称/.test(root.innerText)};
   },[id,area]));
   result.room=[];
   for(const id of [71,21]){
    if(id!==viewer){viewer=id;notifyAccount(true);home.send('workspace:growthChanged');}
    for(const area of ['.gr-messages','.gr-members']){
     if(area==='.gr-members')await select('.gr-room [data-members]');
     const received=await inspectRoom(id,area);
     assert.deepEqual(received,{self:1,hidden:true});
     result.room.push({id,area,...received});
     await capture('room-'+id+'-'+area.slice(4)+'.png');
     if(area==='.gr-members')await select('.gr-room [data-drawer-close]');
    }
   }
   assert.deepEqual(forbidden,[]);
   await host(()=>document.querySelector('.gr-room textarea').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
   if(await host(()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')==='true'))await select('#dock-sessions');
   return result;
  }finally{
   handlers.set('settingsUpdates',base);handlers.set('growthRoom',room);home.send('workspace:growthChanged');
  }
 }
 const min=owner.getMinimumSize(),original=owner.getSize();
 owner.setMinimumSize(440,480);
 try{
  // Exercise the real public directory polling cycle in its own check.
  // AI-CHECK: link.directory | chain | blocking
  let directory;
  await check('link.directory',async phase=>{
   phase('隔离办公室配置');
   await fs.mkdir(path.join(data,'config'),{recursive:true});
   // The isolated legacy recovery case explicitly tests inbox probes. Daily offices stay passive.
   await fs.writeFile(path.join(data,'config/control.json'),JSON.stringify({coordination_mode:'local',foreground_only:true,station_inbox_probes:true,
    local_projects:[{id:'os',name:'OS',root:path.join(path.dirname(config),'Project'),source:'AGENTS.md'}]}),{flag:'wx'});
   await resizeHost(1180);
   let surfaces;
   try{
    surfaces=await inspectSurfaces(phase);
    surfaces.growth=await inspectHub(phase);
   }catch(error){
    await capture('link-related-failure.png').catch(()=>{});
    throw error;
   }
   phase('顶栏打开 Link');
   await call({op:'click',selector:'#dock-link',ms:80});
   embedded=await available();wc=webContents.fromId(embedded.id);await ready();
   origin=new URL(wc.getURL()).origin;
   assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
   assert(!/:(17932|17935|17936)$/.test(origin));
   phase('无外部接入时读取完整团队');
   const board=await core('workspace.snapshot',{view:'internal_link'});
   const team=await view(async()=> (await window.linkDesktop.osSeats())?.map(s=>s.id));
   const source={mother:!!board.mother,conversation:!!board.mother?.id,programs:board.programs?.map(s=>s.program),team};
   assert(source.mother&&source.programs?.length===9&&source.programs.includes('iris')&&!source.programs.includes('operations')&&team?.length===10&&!team.includes('operations'),JSON.stringify(source));
   assert.deepEqual([...team].sort(),['core',...source.programs].sort());
   await waitFor('系统角色来自当前发行目录',()=>view(()=>document.querySelectorAll('.seat[data-program]').length===8));
   await fit();
   await waitFor('工位首帧已停止合成缩放',()=>view(()=>!document.querySelector('#surface[data-moving]')));
   const roster=await view(()=>Object.fromEntries([...document.querySelectorAll('.seat[data-program]')].map(n=>[n.dataset.program,
     [n.querySelector('.name span').textContent,n.querySelector('.name small').textContent,n.dataset.state]])));
   const roles={core:['Eyra · Vera','系统协同'],executor:['Aria · Mira','Code 项目'],iris:['Iris','Workspace 绘图'],browser:['Navi','互联网'],
     link:['Lino','Link 协同'],center:['Nova','神经中枢'],settings:['Sera','设置'],center_lab:['Vex','沙箱验真']};
   const teamShot='link-team.png',idleShot='link-standby.png',zoomShot='link-vector.png';
   await capture(teamShot);
   phase('公共工位常驻本地工位同一画布');
   // The section is a world-space label. Only signed-in desks and actions
   // take pointer input, so blank space can still pan the office.
   await waitFor('公共工位与本地工位共用画布',()=>view(()=>{
    const el=document.querySelector('#surface > #world > #growth-office');
    return el?.checkVisibility()&&el.querySelector('h2.project-zone.team-zone')?.checkVisibility()
     &&el.parentElement===document.querySelector('#nodes')?.parentElement;
   }));
   await waitFor('公共区域身份就绪',()=>view(()=>document.querySelector('#growth-office')?.dataset.state==='signedOut'));
   assert(await view(()=>{
    const el=document.querySelector('#growth-office'),r=el.getBoundingClientRect();
    const title=el.querySelector('h2 .gl-title'),status=title?.querySelector('.gl-sync[role=status]');
    return !document.querySelector('#growth-open, #growth-office .gl-surface, dialog#growth-office')&&el.checkVisibility()
     &&getComputedStyle(el).pointerEvents==='none'&&!el.querySelector('button:not([hidden]),.gl-desk')
     &&r.top>0&&r.bottom<=innerHeight&&title?.querySelector('.gl-heading')?.textContent==='Aieyra OS 共创'
     &&status?.dataset.sync==='signedOut'&&status.checkVisibility()&&status.innerText.includes('登录')
     &&!el.querySelector('.gl-peer-form')&&!el.innerText.includes('未接入项目领导工位');
   }));
   const publicOffice=await publicDesks(phase);
   await waitFor('隔离样本退出并清空旧工位',()=>view(()=>document.querySelector('.gl-sync')?.dataset.sync==='signedOut'&&!document.querySelector('.gl-desk')));
   directory={source,roster,roles,surfaces,publicOffice,teamShot,idleShot,zoomShot};
   return {source,roster,surfaces,publicOffice,teamShot};
  },'link');

  // AI-CHECK: link.entry | chain | blocking
  await check('link.entry',async phase=>{
   const {source,roster,roles,surfaces,publicOffice,teamShot,idleShot,zoomShot}=directory;
   await fit();
   const original=await mapPose();
   await capture('link-eyra-area.png');
   assert.deepEqual((await mapPose()).seats,original.seats);
   const spread=await view(()=>{
    const rects=[...document.querySelectorAll('.seat[data-program]')].map(s=>s.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
    const board=document.querySelector('#surface').getBoundingClientRect();
    return {width:board.width,offset:Math.abs(rects[0].left+rects.at(-1).right-board.left-board.right)/2,
     horizontal:rects.every((r,i)=>Math.abs(r.top-rects[0].top)<1&&(!i||r.left>=rects[i-1].right-1))};
   });
   assert(spread.width<1058||spread.horizontal&&spread.offset<3,JSON.stringify(spread));
   assert.deepEqual(Object.keys(roster).sort(),Object.keys(roles).sort());
   for(const [id,expected] of Object.entries(roles))assert.deepEqual(roster[id].slice(0,2),expected,id);
   assert(await view(()=>document.querySelector('.team-zone')?.textContent==='艾拉 AI 团队'&&
     !document.querySelector('.seat[data-permanent],.seat .work-orbit,.seat .seat-art img,.seat .seat-art canvas,.seat .seat-art image')&&
     [...document.querySelectorAll('.seat[data-program]')].every(n=>n.dataset.project==='eyra-team'&&
      n.querySelector('.studio path')&&getComputedStyle(n.querySelector('.seat-art'),'::before').content==='none')));
   phase('工位层次、透明背景与清晰轮廓');
   const studio=await view(()=>{
     const team=[...document.querySelectorAll('.seat[data-program]')];
     const centered=team.every(n=>{
       const rect=q=>n.querySelector(q).getBoundingClientRect();
       const title=rect('.name span'),role=rect('.name small'),status=rect('.seat-state'),desk=n.getBoundingClientRect();
       return [title,role,status].every(r=>r.height>0&&Math.abs(r.left+r.right-desk.left-desk.right)<2)
         &&title.bottom<=role.top+.5&&role.bottom<=status.top+.5&&status.bottom<=desk.bottom+.5;
     });
     return {centered,colors:new Set(team.map(n=>getComputedStyle(n.querySelector('.studio')).color)).size,
       transparent:['html','body','#surface','#canvas'].every(sel=>{
         const style=getComputedStyle(document.querySelector(sel));return style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.backgroundImage==='none';
       }),crisp:!document.querySelector('#studio-light,.studio .aura,.studio radialGradient,.studio filter')&&team.every(el=>
        getComputedStyle(el.querySelector('.seat-art'),'::after').boxShadow==='none')};
   });
   assert.deepEqual(studio,{centered:true,colors:Object.keys(roles).length,transparent:true,crisp:true});
   phase('同项目拖动换位、取消和还原，不触发单击展开');
   const orderAt=()=>view(()=>[...document.querySelectorAll('.seat[data-program]')].filter(n=>n.dataset.program).map(n=>{
    const r=n.getBoundingClientRect();
    return {id:n.dataset.program,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
   }).sort((a,b)=>a.y-b.y||a.x-b.x));
   const beforeOrder=await orderAt();
   const swapDesk=async (cancel,pressOnly=false)=>{
    const [from,to]=beforeOrder,k=wc.getZoomFactor();
    const move=(type,p)=>wc.sendInputEvent({type,x:Math.round(p.x*k),y:Math.round(p.y*k),button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
    move('mouseMove',from);move('mouseDown',from);
    if(!pressOnly){
     move('mouseMove',{x:(from.x+to.x)/2,y:(from.y+to.y)/2});await delay(44);move('mouseMove',to);await delay(66);
    }
    const dragging=await view(()=>!!document.querySelector('.seat[data-target=selected]'));
    if(cancel){wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});}
    move('mouseUp',pressOnly?from:to);await delay(390);
    assert.equal(dragging,!pressOnly,'工位拖动起点或目标格状态不符');
    assert(await view(()=>!document.querySelector('[data-lifting],.seat[data-target]')&&document.querySelector('#pair-detail').hidden));
    return orderAt();
   };
   // A cancelled press below the drag threshold can still generate a click.
   assert.deepEqual(await swapDesk(true,true),beforeOrder);
   assert.deepEqual(await swapDesk(true),beforeOrder);
   const matrixOrder=await swapDesk(false);
   assert.deepEqual(matrixOrder.map(r=>r.id),[beforeOrder[1].id,beforeOrder[0].id,...beforeOrder.slice(2).map(r=>r.id)]);
   assert.deepEqual(await swapDesk(false),beforeOrder);
   phase('待命工位无简报和历史仍响应鼠标');
   const standby='.seat[data-program=core]';
   await onLink({op:'hover',selector:standby,ms:300});
   assert(await view(()=>document.querySelector('#station-note').hidden&&document.querySelector('#pair-detail').hidden));
   const standbyPose=await mapPose();
   await click(standby,390);
   const standbyPanel=await floating(standbyPose);
   const empty=await view(()=>document.getElementById('pair-detail').innerText);
   assert(empty.includes('Eyra')&&empty.includes('Vera'),empty);
   const seatSize=()=>view(()=>document.querySelector('#pair-detail').offsetWidth);
   const widthBefore=await seatSize();
   await view(()=>document.querySelector('#pair-detail .canvas-resize').focus());
   await onLink({op:'key',key:'ArrowRight',ms:200});
   assert.equal(await seatSize(),widthBefore+8);
   const resizedPanel=await floating(standbyPose);
   await onLink({op:'key',key:'Home',ms:200});
   assert.equal(await seatSize(),widthBefore);
   await capture(idleShot);
   await click(standby,510);
   assert(await view(()=>document.querySelector('#pair-detail').hidden));
   assert.deepEqual(await mapPose(),standbyPose);
   phase('两席共四人，单击悬浮、滚轮缩放整图并按 Escape 收回');
   assert(await view(()=>document.querySelectorAll('.seat[data-pair] .portrait').length===4&&document.querySelectorAll('.seat .member-state').length===4));
   const beforeDesk=await mapPose();
   await click('.seat[data-program=executor]',320);
   await waitFor('两人的工作详情',()=>view(()=>document.querySelector('#surface[data-pair-phase=expanded] .pair-detail:not([hidden])')?.innerText.includes('Mira')));
   const corners=await view(()=>{
    const radius=id=>parseFloat(getComputedStyle(document.getElementById(id)).borderTopLeftRadius);
    return {note:radius('station-note'),detail:radius('pair-detail'),button:radius('fit')};
   });
   assert(corners.note===corners.detail&&corners.note<=10&&corners.note>corners.button&&corners.button>0,JSON.stringify(corners));
   const pairPanel=await floating(beforeDesk);
   await capture('link-partners.png');
   const detailZoom=await wheelOnMap({selector:'#pair-detail'});
   const zoomed=await mapPose(),afterWheel=await floating(zoomed);
   assert.equal(afterWheel.width,pairPanel.width,'滚动详情只缩放工位地图');
   assert(await view(()=>document.querySelectorAll('.pair-person').length===2));
   await view(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
   await waitFor('悬浮详情收起',()=>view(()=>document.querySelector('#pair-detail').hidden));
   await delay(280);assert.deepEqual(await mapPose(),zoomed,'关闭详情改变了用户手动缩放的镜头');
   await fit();
   phase('同一工位中断收起并恢复，随后切到另一席且释放焦点标记');
   const reversal=await view(async()=>{
    const seat=document.querySelector('.seat[data-pair=executor]'),other=document.querySelector('.seat[data-pair=core]');
    const pane=document.getElementById('pair-detail'),surface=document.getElementById('surface');
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const until=async done=>{
     const start=performance.now();do{await frame();if(done())return;}while(performance.now()-start<1200);
     throw Error('工位未完成切换 '+surface.dataset.pairPhase);
    };
    const key=value=>seat.dispatchEvent(new KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true}));
    key('Enter');await frame();key(' ');await frame();
    const prevented=pane.inert||pane.hidden;
    key('Enter');await until(()=>surface.dataset.pairPhase==='expanded');
    const correct=pane.innerText.includes('Mira')&&seat.getAttribute('aria-expanded')==='true'&&!pane.inert;
    other.click();await until(()=>surface.dataset.pairPhase==='expanded');
    const switched=!seat.hasAttribute('aria-controls')&&other.getAttribute('aria-controls')===pane.id&&pane.innerText.includes('Vera')&&!pane.innerText.includes('Mira');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    await until(()=>pane.hidden);
    const clean=![...document.querySelectorAll('.seat')].some(n=>n.hasAttribute('aria-controls')||n.style.translate||n.getAttribute('aria-expanded')==='true');
    return {prevented,correct,switched,clean};
   });
   assert.deepEqual(reversal,{prevented:true,correct:true,switched:true,clean:true});
   await delay(260);await fit();
   phase('输入框保留光标与阅读位置，滚轮仍然缩放地图');
   const field=await view(()=>{
    const panel=document.getElementById('access-fallback'),n=document.getElementById('access-command');
    if(!panel.hidden||n.value)return false;
    panel.hidden=false;n.value='Link\n'.repeat(32);n.focus({preventScroll:true});n.setSelectionRange(1,1);n.scrollTop=42;
    return n.scrollTop;
   });
   assert(field>0);
   let inputZoom;
   try{
    inputZoom=await wheelOnMap({selector:'#access-command'});
    assert(await view(top=>{
     const n=document.getElementById('access-command');
     return document.activeElement===n&&n.selectionStart===1&&n.scrollTop===top;
    },field));
   }finally{
    await view(()=>{document.getElementById('access-command').value='';document.getElementById('access-fallback').hidden=true;});
   }
   phase('移除搜索后键盘焦点直接落到画布工位');
   assert(await view(()=>{
     if(document.querySelector('#find-station,#station-search,#station-query,#station-results'))return false;
     const seat=document.querySelector('.seat[data-program=executor]');
     seat.focus({preventScroll:true});
     const find=new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true,cancelable:true});
     seat.dispatchEvent(find);
     return !find.defaultPrevented&&document.activeElement===seat&&!document.querySelector('#station-search:popover-open');
   }));
   await fit();
   phase('高倍 SVG 重绘与文字几何');
   const at=await view(q=>{
     const r=document.querySelector(q+' .art').getBoundingClientRect();
     return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
   },'.seat[data-program=executor]');
   assert(await view(({x,y})=>!!document.elementFromPoint(x,y)?.closest('.seat[data-program=executor]'),at));
   const seatZoom=await wheelOnMap(at,-320);
   for(let i=0;i<2;i++){
    const gap=await view(()=>{
     const seat=document.querySelector('.seat[data-program=executor]'),r=seat.getBoundingClientRect();
     const x=r.left+r.width/2,y=r.top+r.height/2;
     for(const [a,b] of [[x,r.bottom+4],[x,r.top-4],[r.left-4,y],[r.right+4,y]]){
      const el=document.elementFromPoint(a,b);
      if(el?.closest('#surface')&&!el.closest('.seat,.pair-detail,button'))return {x:Math.round(a),y:Math.round(b)};
     }
    });
    assert(gap,'工位附近应能找到缩放空白区');
    await onLink({op:'scroll',...gap,dy:-320,ms:164});
   }
   await onLink({op:'hover',selector:'#fit',ms:350});
   const vector=await view(()=>{
     const svg=document.querySelector('.seat[data-program=executor] .studio'),r=svg.getBoundingClientRect();
     const w=document.getElementById('world');
     return {width:r.width,scale:new DOMMatrixReadOnly(getComputedStyle(w).transform).a,cache:getComputedStyle(w).willChange,
       paths:svg.querySelectorAll('path').length,visible:r.left<innerWidth&&r.right>0&&r.bottom>0&&r.top<innerHeight};
   });
   await capture(zoomShot);
   assert(vector.visible&&vector.paths>8&&vector.width>284&&vector.scale>=2.6&&vector.cache==='auto',JSON.stringify(vector));
   await fit();
   phase('短窗放大保留工位，从画面边缘缩到 Link 后原点放回');
   await call({op:'resize',width:440,height:480});
   await fit();
   const roundTrip=await view(async()=>{
    const surface=document.getElementById('surface'),world=document.getElementById('world');
    const scale=()=>new DOMMatrixReadOnly(getComputedStyle(world).transform).a;
    const zoom=async(x,y,deltaY,steps=1)=>{
     for(let i=0;i<steps;i++)surface.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,deltaY,cancelable:true}));
     await new Promise(r=>setTimeout(r,320));
    };
    const fitted=scale();
    await zoom(80,innerHeight/2,-20);
    const enlarged=scale(),near=surface.dataset.view;
    await zoom(80,innerHeight/2,320,6);
    const far=surface.dataset.view;
    const r=surface.querySelector('.desk-group[data-kind=whole]').getBoundingClientRect();
    await zoom(r.left+r.width/2,r.top+r.height/2,-320,6);
    const visible=[...surface.querySelectorAll('.seat .art')].filter(el=>{
     const b=el.getBoundingClientRect();
     return b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight;
    }).length;
    return {fitted,enlarged,near,far,restored:surface.dataset.view,visible};
   });
   assert(roundTrip.enlarged>roundTrip.fitted&&roundTrip.near==='stations'&&roundTrip.far==='link'&&
    roundTrip.restored==='stations'&&roundTrip.visible>0,JSON.stringify(roundTrip));
   await resizeHost(1180);await fit();
   phase('隔离工位与历史');
   fixture=await seed();
   phase('工位首帧与适应窗口');
   await wire.waitFor('工位完成首帧布局',()=>view(q=>document.querySelector(q+'.seat')?.checkVisibility(),selector(fixture.worker)));
   await fit();
   await wait(selector(fixture.worker)+' .seat-art');
   const fitted=await view(()=>[...document.querySelectorAll('#nodes .seat')].every(seat=>
    seat.querySelector('.seat-state')?.textContent.trim()&&!seat.getAnimations().some(animation=>animation.transitionProperty==='transform')));
   assert(fitted);
   phase('复位后确认本轮发言工位正在工作');
   assert.equal((await seed('report-active-worker',fixture.current)).seat,fixture.worker);
   await waitFor('公开摘要的发言工位在线',async()=>{
    const worker=await stationState(fixture.worker);
    return worker?.state==='working'&&worker.brief==='工位详情';
   });
   phase('公开摘要自动冒泡');
   assert.equal((await seed('announce-worker')).seat,fixture.worker);
   const summary=await wire.waitFor('公开工位气泡',()=>view(async selector=>{
    const bubble=document.querySelector(selector+' .speech');
    if(!bubble?.checkVisibility({visibilityProperty:true})||!bubble.textContent.includes('画布记录已核对'))return;
    const feed=await fetch('/api/canvas-chat?recent=bubbles').then(r=>r.json());
    return {publicOnly:feed.scope==='bubbles'&&feed.messages.some(row=>row.brief==='画布记录已核对')&&
      feed.messages.every(row=>!('body' in row)),
     single:document.querySelectorAll(selector+' .speech').length===1,noBody:!bubble.textContent.includes('AIDEBUG_PRIVATE_BODY')};
   },selector(fixture.worker)),18000);
   assert.deepEqual(summary,{publicOnly:true,single:true,noBody:true});
   await waitFor('公开摘要布局与复位镜头均已停止',()=>view(()=>!document.querySelector('#surface[data-moving],#surface[data-arranging]')));
   const speakerPose=await mapPose();
   // A real click at the measured desk centre must not pre-scroll the page.
   const [sx,sy,sw,sh]=speakerPose.seats[fixture.worker];
   await onLink({op:'click',selector:selector(fixture.worker),x:Math.round(sx+sw/2),y:Math.round(sy+sh/2),ms:390});
   await waitFor('展开区仅显示当前公开发言',()=>view(()=>{
    const panel=document.querySelector('#station-note:not([hidden]) .note-exchange');
    return panel?.innerText.includes('画布记录已核对')&&!panel.textContent.includes('AIDEBUG_PRIVATE_BODY');
   }));
   const exchangePanel=await floating(speakerPose);
   await capture('link-exchange.png');
   await click(selector(fixture.worker),480);
   assert.deepEqual(await mapPose(),speakerPose);
   phase('项目标题留白、真实提及共用工位连线与回执落点');
   const routesAtRest=await view(()=>{
    const labels=[...document.querySelectorAll('#zones h2')],clip=document.querySelector('#route-labels path');
    const covers=(x,y)=>clip?.isPointInFill(new DOMPoint(x,y));
    const lanes=labels.map(n=>{
     const z=n.__data__,name=n.firstElementChild;
     return name?.offsetWidth>0&&!covers(z.left+z.width/2,z.top+name.offsetHeight/2)&&covers(z.left+z.width/2,z.top-8);
    });
    const paths=[...document.querySelectorAll('#lines path')];
    const pairs=new Set(paths.map(p=>JSON.stringify([p.__data__.a,p.__data__.b].sort())));
    return {zones:lanes.length,clear:lanes.every(Boolean),
     clipped:paths.length>0&&paths.every(p=>p.getTotalLength()>0&&getComputedStyle(p).clipPath.includes('route-labels')),
     mark:pairs.size===paths.length&&paths.every(p=>p.__data__.interactionAt>0&&p.__data__.a!==p.__data__.b)&&
      !document.querySelector('#delivery-lines,#speech-lines,#lines marker,#lines circle')&&
      !!document.querySelector('#nodes .seat .seat-arrival')};
   });
   assert(routesAtRest.zones>0&&routesAtRest.clear&&routesAtRest.clipped&&routesAtRest.mark,JSON.stringify(routesAtRest));
   const speechShot=await picture('link'),windowShot='link-speech.png';
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,windowShot));
   phase('页面加载的资源');
   const routes=JSON.parse(await fs.readFile(path.join(program,'os-assets.json'),'utf8'));
   const loadedURLs=new Set(await view(()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname)));
   const resources=Object.fromEntries(await Promise.all(
    ['/infinite-canvas.mjs','/spatial-domain.mjs','/infinite-canvas.css','/ui-foundation.css','/os-fonts.css','/os-appearance.css'].map(async route=>{
    const reply=await readOffice(route);
    assert(reply.status===200&&loadedURLs.has(route),route+' not loaded by the native renderer');
    const digest=sha(reply.body);
    assert.equal(digest,sha(await fs.readFile(path.join(assembly,routes[route]))),route);
    return [route,digest];
   })));
   phase('外观尺寸与背景');
   const screen=await waitFor('OS 外观进入 Link',()=>view(()=>document.body.dataset.osAppearance==='true'&&({
    hosted:document.documentElement.dataset.osHosted,header:!!document.querySelector('#board > header'),
    font:getComputedStyle(document.body).fontFamily,corner:document.body.dataset.uiCorners,
    tools:document.querySelector('.zoom-tools').getBoundingClientRect().toJSON(),height:innerHeight,width:innerWidth,
    background:getComputedStyle(document.getElementById('canvas')).backgroundImage})));
   assert(screen.hosted==='true'&&!screen.header&&screen.tools.right>=screen.width-24&&screen.tools.bottom>=screen.height-24&&screen.font.includes('Aieyra Inter'));
   assert(!/repeating-|url\(/.test(screen.background),screen.background);
   phase('画布截图');
   return {source,roster,surfaces,publicOffice,studio,matrixOrder,spread,reversal,roundTrip,teamShot,idleShot,zoomShot,empty,vector,
    standbyPanel,resizedPanel,pairPanel,exchangePanel,detailZoom,seatZoom,inputZoom,
    surface:embedded.id,office:fixture.office,port:new URL(origin).port,screen,corners,resources,speechShot,windowShot,summary,routesAtRest,shot:await picture('link')};

  },'link');

  // AI-CHECK: link.team | chain | high
  await check('link.team',async()=>{
   // The observation sweep may already be checking the idle fixture while
   // the previous scenario takes screenshots. Report actual work here.
   const activeSymbol=await seed('report-symbol');
   assert.equal(activeSymbol.seat,fixture.other);
   await waitFor('自绘图标与单行滚动简报',()=>view(id=>{
    const seat=[...document.querySelectorAll('.seat')].find(s=>s.dataset.seat===id);
    const brief=seat?.querySelector('.seat-brief[data-scroll]');
    if(!brief||!seat.querySelector('.studio[data-mark=custom]'))return false;
    const state=seat.querySelector('.seat-state');
    return brief.textContent==='核对本地资料与新版工位图标的显示效果'&&
      brief.getBoundingClientRect().top>=state.getBoundingClientRect().bottom-1&&
      brief.firstElementChild.getAnimations().some(a=>a.animationName==='link-brief-read');
   },fixture.other));
   const counts=await view(()=>({
    team:document.querySelectorAll('.seat[data-program]').length,
    members:new Set([...document.querySelectorAll('.seat[data-program]')].flatMap(n=>n.dataset.pair?[...n.querySelectorAll('.member-state')].map(m=>m.dataset.member):[n.dataset.program])).size,
    unique:new Set([...document.querySelectorAll('.seat[data-program]')].map(n=>n.dataset.program)).size,
    outside:document.querySelectorAll('.seat:not([data-program]):not([data-project=eyra-team])').length,
    symbols:document.querySelectorAll('.seat:not([data-program]) .studio[data-mark]:has(.sweep)').length,
    active:document.querySelectorAll('.seat[data-state=working] .status-signal').length,
    old:!!document.querySelector('.work-orbit,#inspector,[data-permanent=archive],.studio .emitter,.studio .readout')
   }));
   assert(counts.team===8&&counts.unique===8&&counts.members===10&&counts.outside>=2&&counts.symbols>=2&&counts.active&&!counts.old,JSON.stringify(counts));
   return counts;
  },'link');

  // AI-CHECK: link.program-chat | function | high
  await check('link.program-chat',async phase=>{
   const overlay=()=>call({op:'wait-surface',surface:'folded-overlay',ms:5000});
   const {id}=await overlay();
   const onAvatar=async()=>{
    await waitFor('原生浮层已收回',async()=>{
     const layer=(await call({op:'surfaces'})).find(row=>row.id===id&&row.visible);
     return layer&&layer.bounds.width<450;
    });
    return call({op:'wait',surface:id,selector:'.chat-layer-avatar:not([hidden])',ms:6500});
   };
   const expanded=()=>call({op:'wait',surface:id,selector:'.chat-layer-fold:not([hidden])',ms:6500});
   await onAvatar();
   // Check real progress after the shared idle deadline, without hovering the portrait.
   const portrait=()=>wire.evaluate(webContents.fromId(id),()=>{
    const ring=document.querySelector('.chat-layer-mini:not([hidden]) .chat-layer-avatar .role-ring');
    const flow=ring?.querySelector('.halo-flow');
    if(!flow)return null;
    const style=getComputedStyle(flow);
    return {role:ring.dataset.role,live:ring.dataset.haloLive,state:ring.dataset.state,rest:document.body.dataset.haloRest,
     visible:document.body.dataset.visible,paused:ring.dataset.haloPaused,opacity:style.opacity,play:style.animationPlayState,
     animation:style.animationName,offset:style.strokeDashoffset,rotation:style.transform,
     rotate:style.vectorEffect==='none',width:parseFloat(style.strokeWidth)};
   });
   await waitFor('原生角色经过空闲时限',async()=>(await portrait())?.rest==='true');
   const first=await portrait();await delay(440);const second=await portrait();
   const moving=first.rotate?first.rotation!==second.rotation:first.offset!==second.offset;
   assert([first,second].every(p=>p.live==='true'&&p.state==='idle'&&p.play==='running'&&Number(p.opacity)>0&&p.width>0)&&moving,JSON.stringify({first,second}));
   assert.equal(await view(()=>document.getElementById('link-chat')),null);
   const geometry=await view(async()=>{
    const face=await window.linkDesktop.avatarBounds(),tools=document.querySelector('.zoom-tools').getBoundingClientRect();
    return {face,left:tools.left,right:tools.right,width:innerWidth};
   });
   assert(geometry.face&&geometry.face.left<geometry.width*.32&&geometry.face.hitRight<geometry.left,JSON.stringify(geometry));
   await call({op:'click',surface:id,selector:'.chat-layer-avatar',ms:230});
   await expanded();
   const openShot=await picture(id);
   await call({op:'click',surface:id,selector:'.chat-layer-fold',ms:230});
   await onAvatar();
   await call({op:'click',selector:'#dock-link'});await expanded();
   await call({op:'click',selector:'#dock-link'});await onAvatar();
   phase('头像折回后在办公室下一次轮询前归还右下角');
   const restored=await wire.waitFor('折叠命中区与工具栏同步',()=>view(async()=>{
    const face=await window.linkDesktop.avatarBounds();
    const bar=document.querySelector('.zoom-tools'),rect=bar.getBoundingClientRect();
    const reserved=document.getElementById('portrait-space').getBoundingClientRect();
    if(!face||face.hitRight>=rect.left||Math.abs(reserved.right-face.hitRight)>8||
      document.getElementById('copy-access').hidden||innerHeight-rect.bottom>65)return null;
    return {width:innerWidth,hitRight:face.hitRight,barLeft:rect.left,gap:innerHeight-rect.bottom};
   }),1300);
   return {geometry,restored,openShot,programTabToggle:true,portrait:[first,second]};
  },'link');

  // AI-CHECK: link.zoom | motion | high
  await check('link.zoom',async phase=>{
   await fit();
   const readPose=()=>view(()=>{
    const surface=document.getElementById('surface'),r=surface.getBoundingClientRect();
    const m=new DOMMatrixReadOnly(getComputedStyle(document.getElementById('world')).transform);
    const at={x:Math.round(r.left+r.width*.47),y:Math.round(r.top+r.height*.46)};
    const blank=(x,y)=>{const el=document.elementFromPoint(x,y);return el?.closest('#surface')&&!el.closest('.seat,.pair-detail,button,.desk-group');};
    for(let n=0;n<240;n+=6){
     const point=[[n,0],[-n,0],[0,n],[0,-n]].find(([dx,dy])=>blank(at.x+dx,at.y+dy));
     if(point){at.x+=point[0];at.y+=point[1];break;}
    }
    return {x:r.left+m.e,y:r.top+m.f,scale:m.a,at};
   });
   const before=await readPose(),zoom=()=>wc.getZoomFactor();
   await reveal();
   const tools=await view(()=>{
    const bar=document.querySelector('.zoom-tools.canvas-toolbar');
    return {scale:bar.querySelector('.canvas-zoom output').textContent,compact:document.getElementById('copy-access').hidden,more:!!document.getElementById('map-more'),corner:bar.querySelectorAll('.paper-quick button,.canvas-zoom button,.canvas-fit').length,merged:['open-share','copy-access'].every(id=>bar.querySelector('.link-corner-actions #'+id))&&!document.querySelector('.station-actions'),controls:[...bar.querySelectorAll('button:not([hidden])')].map(button=>{
     const {width,height}=button.getBoundingClientRect();
     return {id:button.id,label:button.getAttribute('aria-label'),width,height,glyph:!!button.querySelector('svg path,i[data-icon]')};
    })};
   });
   assert.equal(tools.corner,5,JSON.stringify(tools));
   assert(tools.merged,JSON.stringify(tools));
   assert.equal(tools.scale,Math.round(before.scale*100)+'%');
   const wide=await projectRow();
   assert(wide.layout==='collaboration'&&wide.order.length===5&&wide.separate&&wide.visible,JSON.stringify(wide));
   assert.deepEqual(wide.bands,[1,3,1]);
   assert(!tools.compact&&!tools.more,JSON.stringify(tools));
   assert(['open-share','open-inbox','copy-access','minus','plus','fit'].every(id=>tools.controls.some(c=>c.id===id&&c.label&&c.glyph&&Math.min(c.width,c.height)>=32)),JSON.stringify(tools));
   const original=zoom();
   const near=await onLink({op:'scroll',...before.at,dy:-140,ms:340});
   const first=await readPose();
   const enlarged=await projectRow();
   assert.deepEqual(enlarged.bands,wide.bands);
   assert(enlarged.separate);
   assert.deepEqual(enlarged.order,wide.order);
   await onLink({op:'scroll',...before.at,dy:140,ctrlKey:true,ms:340});
   const last=await readPose();
   const sample=(pose,at)=>[(at.x-pose.x)/pose.scale,(at.y-pose.y)/pose.scale];
   const drift=(from,to)=>Math.hypot(...sample(to,before.at).map((v,i)=>v-sample(from,before.at)[i]))*to.scale;
   assert(near.receipt&&first.scale>before.scale*1.19&&Math.abs(last.scale-before.scale)<.003&&drift(before,first)<2&&drift(before,last)<2,JSON.stringify({before,first,last}));
   assert.equal(zoom(),original);
   const homeZoom=home.getZoomFactor();
   await call({op:'scroll',selector:'#dock-link',dy:-120,ctrlKey:true,effect:'interface-zoom',ms:330});
   await waitFor('全局界面放大到原生 Link',()=>home.getZoomFactor()>homeZoom&&zoom()===home.getZoomFactor());
   const changed=zoom();
   await call({op:'scroll',selector:'#dock-link',dy:120,ctrlKey:true,effect:'interface-zoom',ms:330});
   await waitFor('原生比例恢复',()=>home.getZoomFactor()===homeZoom&&zoom()===original);
   await fit();
   phase('同项目五席协作排列、窄窗适配和复位');
   const wideShot=await picture('link');
   await resize(440);await fit();
   phase('核查宿主缩放后的实际宽度与窄画布复制入口');
   const size=await view(()=>{
    const canvas=document.getElementById('canvas'),surface=document.getElementById('surface');
    const state={width:surface.clientWidth,max:canvas.style.maxWidth,margin:canvas.style.marginLeft,
      direct:!document.getElementById('copy-access').hidden,menu:!!document.getElementById('map-more')};
    return state;
   });
   assert.notEqual(size.direct,size.menu,JSON.stringify(size));
   // The shell can scale a 440 DIP window to 552 CSS pixels. Exercise a
   // 440 CSS pixel container too, without changing the user's zoom setting.
   try{
    if(size.width>440)await view(()=>{
     const node=document.getElementById('canvas');
     node.style.maxWidth='440px';node.style.marginLeft='auto';
    });
    await reveal();
    await waitFor('窄窗可直接复制接入命令',()=>view(()=>{
     const button=document.getElementById('copy-access'),rect=button.getBoundingClientRect();
     return document.getElementById('surface').clientWidth<=440&&button.checkVisibility()&&rect.left>=0&&rect.right<=innerWidth&&!document.querySelector('#map-more,#map-options');
    }));
    await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-compact-copy.png'));
   }finally{
    if(size.width>440)await view(prev=>{
     const node=document.getElementById('canvas');
     node.style.maxWidth=prev.max;node.style.marginLeft=prev.margin;
    },size);
   }
   await waitFor('恢复实际宿主宽度',()=>view(w=>document.getElementById('surface').clientWidth===w,size.width));
   await fit();
   const narrow=await waitFor('五席保持协作排列且相互无遮挡',async()=>{
    const snapshot=await projectRow();
    return snapshot.order.length===5&&snapshot.lines>1&&snapshot.visible&&snapshot.separate&&snapshot;
   });
   assert.deepEqual(narrow.bands,wide.bands);
   assert.deepEqual(narrow.order,wide.order);
   await waitFor('气泡避开换行后的工位',()=>view(()=>{
    const desks=[...document.querySelectorAll('#nodes .seat')].map(el=>el.getBoundingClientRect());
    return [...document.querySelectorAll('.seat .speech')].every(el=>{
     if(!el.checkVisibility({visibilityProperty:true}))return true;
     const box=el.getBoundingClientRect();
     return desks.every(d=>d.right<=box.left||d.left>=box.right||d.bottom<=box.top||d.top>=box.bottom);
    });
   }));
   const narrowShot=await picture('link');
   await resize(1180);await fit();
   await waitFor('宽窗重新显示复制命令',()=>view(()=>!document.getElementById('copy-access').hidden&&!document.getElementById('map-more')));
   const restored=await projectRow();
   assert.deepEqual(restored.bands,wide.bands);
   assert(restored.separate&&restored.visible);
   assert.deepEqual(restored.order,wide.order);
   return {before,first,last,tools,anchorError:drift(before,first),uiZoom:[original,changed,zoom()],
    project:{wide:wide.lines,hostWidth:size.width,compactWidth:Math.min(size.width,440),narrow:narrow.lines,scaled:enlarged.lines,restored:restored.lines,wideShot,narrowShot}};
  },'link');

  // AI-CHECK: link.presence | chain | high
  await check('link.presence',async()=>{
   const guideReply=await readOffice('/api/office/guide');
   assert.equal(guideReply.status,200);
   const symbolGuide=JSON.parse(guideReply.body).station_symbol;
   assert.equal(symbolGuide.default,'system');
   assert.equal(symbolGuide.customize,'on_user_request');
   const readSeat=async id=>{
    const reply=await readOffice('/api/local-stations?view=canvas');
    assert.equal(reply.status,200);
    return JSON.parse(reply.body).seats.find(s=>s.id===id);
   };
   await wire.waitFor('无回应工位超时',async()=>{
    const s=await stationState(fixture.silent);return s?.state==='lost'&&s.label==='失联';
   },22000);
   const stale=await readSeat(fixture.silent);
   const native=await waitFor('原生探测暂无结果，有效链路等待回报',async()=>{
    const row=await readSeat(fixture.unreachable);
    return row?.presence?.source==='station_channel'&&row.presence.state==='deferred'&&row;
   });
   assert(stale.connected&&stale.presence.source==='station_inbox'&&!stale.work_report_current);
   assert(native.connected&&!native.work_report_current);
   assert.equal(native.presence.reason,'execution_unconfirmed');
   await waitFor('仍可联络但不得显示工作中',async()=>(await stationState(fixture.unreachable))?.state==='deferred');
   assert.deepEqual(await stationState(fixture.unreachable),{state:'deferred',label:'待回报',brief:'',animation:'none'});
   const route=await seed('native-probe-inbox',String(fixture.nativeRegisteredAt));
   assert.equal(route.misrouted,0);
   assert.deepEqual(await stationState(fixture.silent),{state:'lost',label:'失联',brief:'',animation:'none'});
   const gray=()=>view(q=>{
    const node=document.querySelector(q);
    return getComputedStyle(node.querySelector('.art')).filter.includes('grayscale(1)')&&
      getComputedStyle(node.querySelector('.name')).filter.includes('grayscale(1)')&&!node.querySelector('.speech');
   },selector(fixture.silent));
   assert.equal(await gray(),true,'失联工位保留身份，头像与名称转灰，收起旧发言');
   const lostShot=await picture('link');
   const renewal=await seed('renew-probe-seat');
   const renewed=await readSeat(fixture.silent);
   assert(renewal.state==='connected'&&renewal.at>stale.presence.at&&renewed.connected);
   assert.deepEqual(renewed.presence,stale.presence);
   assert(!renewed.work_report_current);
   await seed('ack-probe');
   await waitFor('探测回执恢复待命',async()=>{
    const s=await stationState(fixture.silent);return s?.state==='idle'&&s.label==='待命';
   });
   const restored=await readSeat(fixture.silent);
   assert.equal(await gray(),false,'探测签收后撤销灰色');
   assert(restored.presence.source==='station_inbox'&&restored.presence.state==='idle'&&restored.presence.at>stale.presence.at);
   assert.deepEqual(await stationState(fixture.silent),{state:'idle',label:'待命',brief:'',animation:'none'});
   const instrument=()=>view(q=>document.querySelector(q+' .studio').getAnimations({subtree:true})
     .filter(a=>a.animationName?.startsWith('link-')).map(a=>[a.animationName,a.currentTime]),selector(fixture.silent));
   assert.deepEqual(await instrument(),[]);
   const recoveredShot=await picture('link');
   const report=await seed('report-probe-seat');
   await waitFor('新报工刷新工位状态',async()=>{
    const s=await stationState(fixture.silent);return s?.state==='working'&&s.brief==='复核探测';
   });
   const working=await readSeat(fixture.silent);
   assert(working.work_report_current&&working.presence.source==='agent_report'&&report.at>restored.presence.at);
   assert.deepEqual(await stationState(fixture.silent),{state:'working',label:'工作中',brief:'复核探测',animation:'signal-flow'});
   const motion=await instrument();await delay(170);
   const advanced=await instrument();
   assert(motion.length&&advanced[0]?.[1]>motion[0][1],JSON.stringify({motion,advanced}));
   // Keep the active control reporting across the two timeout and recovery phases.
   const progress=await seed('report-active-worker',fixture.current);
   assert.equal(progress.seat,fixture.worker);
   const agent=await readSeat(fixture.worker);
   assert(agent.work_report_current&&agent.presence.source==='agent_report'&&progress.at>stale.presence.at&&
    agent.actor_id===fixture.actor&&agent.runtime.work_report?.task===fixture.current&&agent.runtime.work_report.at===progress.at);
   // The office verdict may describe a peer with no task. Check its report
   // prefix, then verify this worker's exact heartbeat and ticket on the same frame.
   const stationProof=await waitFor('工位画布读回本轮报工和在办工单',()=>view(({q,actor,task,at})=>{
    const node=document.querySelector(q),desk=node?.__data__,runtime=desk?.runtime;
    const report=runtime?.work_report,ticket=desk?.task;
    if(report?.at!==at||node?.dataset.state!=='working'||node.querySelector('.seat-brief')?.textContent!=='工位详情')return;
    const proof=window[Symbol.for('aieyra.link.station-proof')]();
    if(!proof)return;
    const reported=Math.trunc(at*1000),label=node.querySelector('.seat-state-label');
    return {scenario:proof.scenario,first:proof.observed?.[0],
     fresh:Number.isSafeInteger(proof.startedAt)&&Number.isSafeInteger(proof.at)&&
      reported<=proof.startedAt&&proof.startedAt<=proof.at&&proof.at<=Date.now()&&
      proof.at<reported+45000&&proof.at<runtime.lease_until*1000,
     assigned:desk.work_report_current===true&&desk.actor_id===actor&&runtime.seat_id===node.dataset.seat&&
      report.task===task&&ticket?.id===task&&ticket.status==='doing'&&ticket.project===desk.project&&
      (ticket.owner||ticket.assignee)===actor,
     rendered:node.dataset.actor===actor&&label?.textContent.trim()==='工作中'&&label.checkVisibility()};
   },{q:selector(fixture.worker),actor:fixture.actor,task:fixture.current,at:progress.at}));
   assert.deepEqual(stationProof,{scenario:'link.station',first:'report',fresh:true,assigned:true,rendered:true});
   const active=await stationState(fixture.worker);
   assert.deepEqual(active,{state:'working',label:'工作中',brief:'工位详情',animation:'signal-flow'});
   return {active,stationProof,motion,advanced,activeReportAt:progress.at,retainedTransport:stale.connected,probeAt:stale.presence.at,renewedAt:renewal.at,
    acknowledgedAt:restored.presence.at,reportedAt:report.at,nativeProbeInbox:route.misrouted,
    lostShot,recoveredShot,workingShot:await picture('link')};
  },'link');

  // AI-CHECK: link.focus | visual | high
  await check('link.focus',async()=>{
   const worker=selector(fixture.worker);
   await fit();await ensureVisible(worker);
   const initial=await view(q=>{
    const seat=document.querySelector(q);
    return {readOnly:!document.querySelector('.seat:not([role=button][aria-expanded=false]),#inspector,#roster-view,.archive-entry,#station-note:not([hidden])'),
      display:seat.innerText, cursor:getComputedStyle(seat).cursor};
   },worker);
   // Only the short title belongs on the desk. The long report is checked
   // below after clicking the corresponding station.
   assert(initial.readOnly&&initial.cursor==='pointer'&&initial.display.includes('工位详情')&&!initial.display.includes('正在检查详情读位'),JSON.stringify(initial));
   const old=await expectClosed();
   await onLink({op:'hover',selector:worker,ms:300});
   assert(await view(()=>document.querySelector('#pair-detail').hidden));
   const workerPose=await mapPose();
   await click(worker,430);
   const briefPanel=await floating(workerPose);
   const expanded=await selected();
   assert.equal(expanded.openSeats,1);
   assert.equal(expanded.seat,fixture.worker);
   assert.equal(expanded.controls,'pair-detail');
   assert.equal(expanded.detailHidden,false);
   await waitFor('简报可在浮层内阅读',()=>view(()=>{
    const note=document.querySelector('#station-note:not([hidden])');
    return note?.checkVisibility()&&note.closest('#pair-detail')&&getComputedStyle(note).pointerEvents==='auto';
   }));
   const note=()=>view(()=>document.getElementById('station-note').innerText);
   const brief=await note();
   assert(brief.includes('整理工位详情')&&brief.includes('正在检查详情读位')&&!brief.includes('最近完成')&&!brief.includes('旧版窗口'),brief);
   const panel=await view(()=>{
    const el=document.getElementById('station-note');
    const read=cls=>el.querySelector(cls)?.textContent;
    return {who:read('.note-name'),label:read('.note-status'),task:read('.note-title'),progress:read('.note-brief'),
      mark:!!el.querySelector('.note-mark svg'),fits:el.scrollHeight<=el.clientHeight+1,
      stacked:!!el.querySelector('.note-caption .note-document svg')&&!el.querySelector('.note-channel')&&
        el.querySelector('.note-caption').getBoundingClientRect().bottom<=el.querySelector('.note-brief').getBoundingClientRect().top};
   });
   assert(panel.who&&panel.label==='工作中'&&panel.task==='整理工位详情'&&panel.progress.includes('正在检查详情读位')&&panel.mark&&panel.fits,JSON.stringify(panel));
   assert(panel.stacked,'简报图标与正文需要分行展示');
   await onLink({op:'hover',selector:'#fit',ms:160});
   // Public status updates can cross a minute boundary during the interaction.
   const message=t=>t.replace(/\d{2}:\d{2}/g,'');
   assert.equal(message(await note()),message(brief));
   const clear=await view(async q=>{
    const note=document.getElementById('station-note').getBoundingClientRect(),seat=document.querySelector(q).getBoundingClientRect();
    const face=await window.linkDesktop.avatarBounds();
    const hit=rect=>rect.right>face.hitLeft&&rect.left<face.hitRight&&rect.bottom>face.top&&rect.top<face.bottom;
    return face&&!hit(note)&&!hit(seat);
   },worker);
   assert(clear,'头像遮挡简报或工位');
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-brief.png'));
   const shot=await picture('link');
   await click(worker,470);
   assert(await view(()=>document.getElementById('station-note').hidden));
   assert.deepEqual(await selected(),old);
   assert.deepEqual(await mapPose(),workerPose);
   await view(q=>document.querySelector(q).focus({preventScroll:true}),worker);
   await onLink({op:'key',key:'Escape',ms:100});
   assert(await view(()=>document.getElementById('station-note').hidden));
   const blank=await view(()=>{
    const free=(x,y)=>{
     const el=document.elementFromPoint(x,y);
     return el?.closest('#surface')&&!el.closest('button,.seat,.pair-detail');
    };
    // Prefer the painted title. Its text must stay out of the native selection during a pan.
    for(const label of document.querySelectorAll('#zones .project-zone>span')){
     const r=label.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
     if(r.width&&r.height&&free(x,y)&&free(x+66,y+25))return {x,y};
    }
    for(const x of [22,46,80])for(const y of [28,68,108])if(free(x,y)&&free(x+66,y+25))return {x,y};
   });
   assert(blank,'No free area to verify empty clicks and pan');
   await onLink({op:'click',...blank,ms:0});
   await expectClosed();
   await onLink({op:'drag',...blank,to:{x:blank.x+66,y:blank.y+25},ms:100});
   assert.notEqual((await selected()).transform,old.transform);
   await expectClosed();
   assert(await view(()=>!String(getSelection())&&!document.querySelector('#surface[data-dragging]')&&
    [...document.querySelectorAll('#zones .project-zone>span')].every(n=>getComputedStyle(n).userSelect==='none')),
    '画布平移后残留拖动状态或项目名选区');
   for(let i=0;i<5&&await view(()=>document.getElementById('surface').dataset.view!=='projects');i++)await click('#minus',230);
   await delay(430);
   const names=await view(()=>({names:document.getElementById('project-names').textContent,
    visible:document.querySelector('#project-names .desk-group .group-art')?.checkVisibility({visibilityProperty:true}),
    station:document.querySelector('#nodes .seat')?.checkVisibility({visibilityProperty:true}),
    groups:document.querySelectorAll('#project-names .desk-group').length,buttons:document.querySelectorAll('#project-names button').length}));
   assert(names.visible&&!names.station&&!names.buttons&&names.groups>=3&&names.names.includes('画布设计')&&names.names.includes('素材库'),JSON.stringify(names));
   await expectClosed();
   const projects=await picture('link');
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-projects.png'));
   const pose=(await selected()).transform;
   await click('#project-names .desk-group[data-project=os]',220);
   assert.equal((await selected()).transform,pose,'观察工位不应触发点击跳转');
   for(let i=0;i<9&&await view(()=>document.getElementById('surface').dataset.view!=='link');i++)await click('#minus',220);
   await delay(425);
   const far=await view(()=>{
     const n=document.querySelector('#project-names .desk-group[data-kind=whole]');
     const box=n?.querySelector('svg').getBoundingClientRect();
     return {count:document.querySelectorAll('#project-names article').length,name:n?.querySelector('strong').textContent,
       width:box?.width,visible:n?.checkVisibility({visibilityProperty:true}),moving:n?.getAnimations({subtree:true}).length};
   });
   assert(far.count===1&&far.name==='Link'&&far.width>130&&far.visible&&!far.moving,JSON.stringify(far));
   const totalShot=await picture('link');
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-whole.png'));
   await fit();await delay(430);await ensureVisible(worker);
   return {initial,brief,panel,briefPanel,expanded,shot,projects,far,totalShot,windowShot:'link-brief.png'};
  },'link');

  // AI-CHECK: link.reading | function | high
  await check('link.reading',async()=>{
   const worker=selector(fixture.worker);
   assert.equal(await view(()=>document.querySelector('#seat-tools,.office-sections,.archive-entry,.archive-library,#chat-scroll')),null);
   const item=fixture.attachment;
   const reply=await readOffice('/api/fixed-stations/archive/'+item.id+'/file');
   assert.equal(reply.status,200);
   assert.equal(sha(reply.body),item.sha);
   const completion=await seed('complete-worker',fixture.current);
   try{
    await waitFor('工作完成切换待命',async()=>(await stationState(fixture.worker))?.state==='idle');
   }catch(error){
    const live=JSON.parse((await readOffice('/api/local-stations?view=canvas')).body);
    const agent=live.seats.find(s=>s.id===fixture.worker);
    error.message+=' '+JSON.stringify({completion,presence:agent?.presence,shown:await stationState(fixture.worker)});
    throw error;
   }
   await click(worker,370);
   const history=await waitFor('展开仅保留已完成任务',()=>view(()=>{
    const el=document.querySelector('#station-note:not([hidden])');return el?.innerText.includes('已结束的核对')&&el.innerText;
   }));
   assert(history.includes('最近完成')&&history.includes('整理工位详情')&&!history.includes('正在检查详情读位'),history);
   const shot=await picture('link');
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-completed.png'));
   await click(worker,470);
   assert(await view(()=>document.getElementById('station-note').hidden));
   assert.equal(completion.seat,fixture.worker);assert(completion.acknowledged>0);
   return {history,shot,windowShot:'link-completed.png',archiveDigest:item.sha,
    acknowledged:completion.acknowledged,detailReviews:completion.detail_reviews};
  },'link');

  // AI-CHECK: link.placement | ui | high
  await check('link.placement',async()=>{
   // In auto-fit the usable viewport changes with the native host. A manual
   // camera must keep its exact world transform when moved to another host.
   const initial=await selected();
   await click('#plus',360);
   const state=await selected();
   assert.notEqual(initial.transform,state.transform);
   await call({op:'click',selector:'#dock-home',ms:230});
   await onLink({op:'wait-surface',visible:false});
   await call({op:'click',selector:'#dock-link',ms:230});
   assert.equal((await available()).id,embedded.id);
   assert.deepEqual(await selected(),state);
   wire.configureModel(config,1,{models:['wire-alpha','wire-beta']});
   await officeMenu('在独立窗口中打开');
   const detached=await waitFor('原生 Link 独立窗',async()=>(await call({op:'surfaces'})).find(s=>s.page==='link'&&s.visible&&s.window!==embedded.window));
   assert.equal(detached.id,embedded.id);assert.notEqual(detached.window,embedded.window);
   assert.deepEqual(await selected(),state);
   const detachedShot=await picture('link');
   const shell=(await call({op:'surfaces'})).find(s=>s.document==='settings-window'&&s.window===detached.window&&s.visible);
   assert(shell,'Link 独立窗应有同一个原生窗口的标题栏');
   const bar=webContents.fromId(shell.id),toolbar={};
   const closed=await host(()=>window.aieyra.moduleExit({mode:'os'}));
   assert.equal(closed.main_open,false,'仅退出 OS 主界面');
   assert.equal(closed.modules.link.detached,true);
   const openCard=async selector=>{
    // Font and model resolution can change the width of the entire bar.
    // Move the pointer only after the requested button has settled.
    let lastBox='',since=0;
    await waitFor('标题栏布局稳定 '+selector,async()=>{
     const box=await wire.evaluate(bar,q=>{
      const button=document.querySelector(q);
      return button?.checkVisibility()&&!button.disabled?JSON.stringify(button.getBoundingClientRect()):'';
     },selector);
     if(!box||box!==lastBox){lastBox=box;since=Date.now();return false;}
     return Date.now()-since>250;
    });
    await call({op:'click',surface:shell.id,selector,ms:160});
    return (await call({op:'wait-surface',surface:'surface-menu',visible:true,ms:5500})).id;
   };
   const closeCard=async id=>{
    await call({op:'key',surface:id,key:'Escape'});
    await call({op:'wait-surface',surface:'surface-menu',visible:false,ms:3500});
   };
   await waitFor('独立窗模型入口可用',()=>wire.evaluate(bar,()=>document.querySelector('#model-display')?.checkVisibility()));
   const modelCard=await openCard('#model-display');
   toolbar.models=await picture(modelCard);
   const choice=await wire.evaluate(webContents.fromId(modelCard),()=>{
    const items=[...document.querySelectorAll('button[role=menuitemradio]')];
    const index=items.findIndex(el=>el.textContent.includes('wire-beta'));
    return index>=0?'.surface-model-item:nth-of-type('+(index+1)+') > button[role=menuitemradio]':'';
   });
   assert(choice,'独立窗应显示第二个本机样本模型');
   await call({op:'click',surface:modelCard,selector:choice,ms:180});
   const confirm='.surface-model-drawer:not([hidden]) .sm-btn-confirm';
   await call({op:'wait',surface:modelCard,selector:confirm,ms:3000});
   await call({op:'click',surface:modelCard,selector:confirm,ms:220});
   await call({op:'wait-surface',surface:'surface-menu',visible:false,ms:3500});
   toolbar.switched=await waitFor('Link 会话切换并读回第二个模型',()=>wire.evaluate(bar,async()=>{
    const invoke=(method,args)=>window.aieyraExtension.program({method,args});
    const [binding,pool]=await Promise.all([invoke('conversation',{action:'program',program:'link'}),invoke('onboard',{action:'pool',op:'view'})]);
    return !!binding.session?.id&&!!pool.models?.some(m=>m.id===binding.session.model_id&&[m.name,m.model].some(s=>s?.includes('wire-beta')));
   }));
   const rejected=await wire.evaluate(bar,async()=>{
    const api=args=>window.aieyraExtension.program({method:'conversation',args});
    const active=await api({action:'program',program:'link'});
    const bad=async args=>{try{return (await api(args))?.ok===false;}catch{return true;}};
    const clear={action:'session_model',id:active.session.id,revision:active.session.revision,model_id:''};
    return [await bad({...clear,id:'unowned-test-session'}),await bad({...clear,revision:clear.revision+99})];
   });
   assert.deepEqual(rejected,[true,true]);
   const usageCard=await openCard('#usage-anchor');
   toolbar.usage=await picture(usageCard);
   const usage=await wire.evaluate(webContents.fromId(usageCard),()=>document.body.innerText);
   assert(['本次总用量','发给模型','模型回复','输入缓存命中','对话容量已用'].every(s=>usage.includes(s)),usage);
   await closeCard(usageCard);
   // The next Lino replay supplies a different local model pool. Clear the
   // explicit override through the same menu before replacing those profiles.
   const resetCard=await openCard('#model-display');
   const first='button[role=menuitemradio]';
   assert(await wire.evaluate(webContents.fromId(resetCard),q=>/跟随|默认模型/.test(document.querySelector(q)?.textContent),first));
   await call({op:'click',surface:resetCard,selector:first,index:0,ms:220});
   await call({op:'wait-surface',surface:'surface-menu',visible:false,ms:3500});
   toolbar.restored=await waitFor('Link 恢复默认模型',()=>wire.evaluate(bar,async()=>{
    const binding=await window.aieyraExtension.program({method:'conversation',args:{action:'program',program:'link'}});
    return !!binding.session?.id&&!binding.session.model_override;
   }));
   const oldStatus=officialAccount.status,oldRefresh=officialAccount.refresh,oldIfNeeded=officialAccount.refreshIfNeeded;
   try{
    const sample={signedIn:true,user:{name:'Link 样本账号',quota:1500000,usedQuota:500000,requestCount:8}};
    officialAccount.status=()=>sample;officialAccount.refresh=officialAccount.refreshIfNeeded=async()=>sample;
    extensions.broadcast('accountChanged',sample);
    await waitFor('独立窗用户入口可用',()=>wire.evaluate(bar,()=>document.querySelector('#account-status')?.checkVisibility()));
    const accountCard=await openCard('#account-status');
    toolbar.account=await picture(accountCard);
    assert(await wire.evaluate(webContents.fromId(accountCard),()=>document.body.innerText.includes('Link 样本账号')));
    await closeCard(accountCard);
   }finally{
    officialAccount.status=oldStatus;officialAccount.refresh=oldRefresh;officialAccount.refreshIfNeeded=oldIfNeeded;
    extensions.broadcast('accountChanged',oldStatus());
   }
   const opened=await host(()=>window.aieyra.moduleAction({module:'home',action:'open'}));
   assert.equal(opened.main_open,true);
   assert.equal(opened.modules.link.detached,true);
   assert.equal((await available()).id,detached.id);
   // Reopening OS activates its main window. Select the same detached HWND
   // before sending a physical mouse click, as a user returning to Link would.
   const linkWindow=require('electron').BrowserWindow.fromWebContents(bar);
   linkWindow.focus();
   await waitFor('重新选中原有独立 Link 窗口',()=>linkWindow.isFocused());
   await call({op:'click',surface:shell.id,selector:'#module-dock',ms:180});
   await onLink({op:'wait-surface',visible:false});
   await call({op:'click',selector:'#dock-link',ms:210});
   assert.equal((await available()).id,embedded.id);
   assert.deepEqual(await selected(),state);
   const width=await resize(640);
   await fit();const worker=selector(fixture.worker);
   await ensureVisible(worker);
   const narrowPose=await mapPose();
   await click(worker,430);
   await floating(narrowPose);
   await waitFor('窄窗简报可在浮层内阅读',()=>view(()=>{
    const note=document.querySelector('#station-note:not([hidden])');
    return note?.checkVisibility()&&note.closest('#pair-detail')&&getComputedStyle(note).pointerEvents==='auto';
   }));
   const geometry=await view(()=>{
    const el=document.querySelector('#station-note'),r=el.getBoundingClientRect();
    return {x:r.x,right:r.right,bottom:r.bottom,y:r.y,viewport:innerWidth,height:innerHeight};
   });
   assert(geometry.x>=0&&geometry.y>=0&&geometry.right<=geometry.viewport+1&&geometry.bottom<=geometry.height+1,JSON.stringify(geometry));
   const narrowShot=await picture('link');
   const pageBefore=await view(()=>performance.timeOrigin);
   await wire.bounded('原生 Link 重新载入',()=>new Promise((resolve,reject)=>{
    if(wc.isDestroyed()){reject(Error('Link renderer was destroyed'));return;}
    wc.once('did-finish-load',resolve);wc.reload();
   }),15000);
   assert.notEqual(await view(()=>performance.timeOrigin),pageBefore);
   await ready();await wait(worker);
   await expectClosed();
   assert(await view(()=>!document.querySelector('#inspector,#roster-view,.seat[aria-pressed]')));
   return {embedded,detached,detachedShot,toolbar,width,narrowShot,geometry};
  },'link');

  // AI-CHECK: link.arrival | motion | high
  await check('link.arrival',async()=>{
   await fit();
   const lead=await seed('lead-link');
   await waitFor('总负责人兼管 Link，原工位保留一张卡片',()=>view(({actor,count})=>{
    const cards=[...document.querySelectorAll('#nodes .seat[data-project="os"]')];
    const chief=cards.find(s=>s.dataset.actor===actor);
    return cards.length===count && new Set(cards.map(s=>s.dataset.actor)).size===count &&
      chief?.dataset.permanent==='core' && chief.dataset.duty==='maintainer' &&
      chief.querySelector('.name span').textContent==='总负责人' &&
      chief.querySelector('.name small').textContent==='兼管 Link' &&
      !document.querySelector('.seat[data-permanent=maintainer]');
   },lead));
   await fit();
   assert(await view(()=>[...document.querySelectorAll('.seat[data-permanent=core] .name > :is(span,small)')]
    .every(el=>el.clientWidth>0 && el.scrollWidth<=el.clientWidth+1)));
   const combinedShot=await picture('link');
   const single=await seed('lead-all');
   await waitFor('总负责人兼管 Link 和中枢时，工位只出现一次',()=>view(actor=>{
    const seats=[...document.querySelectorAll('#nodes .seat')].filter(s=>s.dataset.actor===actor);
    const [desk]=seats;
    return seats.length===1 && desk.dataset.duties==='core maintainer center' &&
      desk.querySelector('.name span').textContent==='Aieyra领导工位' &&
      desk.getAttribute('aria-label').includes('中枢负责人') &&
      [...desk.querySelectorAll('.name span,.name small')].every(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1);
   },single.actor));
   const leadershipShot=await picture('link');
   const duties=['maintainer','center'];
   const {actor}=await seed('fixed-duty');
   const arrival=await waitFor('新工位的接岗回馈',()=>view(value=>{
    const text=document.querySelector('#activity').textContent;
    const seats=[...document.querySelectorAll('.seat')].filter(n=>n.dataset.actor===value);
    const active=seats.some(s=>s.querySelector('.seat-arrival').getAnimations().length);
    if(text.includes('已接任')&&active&&seats.length===1&&seats[0].matches('[data-duties~=center]'))
      return {text,duties:seats[0].dataset.duties.split(' '),active};
   },actor));
   assert.deepEqual(arrival.duties,duties);
   assert(arrival.active&&arrival.text.includes('接岗验证工位')&&arrival.text.includes('中枢负责人'));
   arrival.caption=await waitFor('接岗动效保留读屏通知且无底部文字栏',()=>view(()=>{
    const node=document.querySelector('#activity');
    const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
    if(!node.textContent.includes('接岗验证工位')||node.getAttribute('role')!=='status'||
        node.closest('[hidden],[aria-hidden=true],[inert]')||style.display==='none'||style.visibility==='hidden'||
        rect.width>1||rect.height>1||style.clipPath!=='inset(50%)'||style.pointerEvents!=='none')return;
    return {width:rect.width,height:rect.height,role:node.role,clipped:true};
   }));
   await capture('link-bottom-live.png');
   assert(await view(actor=>document.querySelector('.seat[data-permanent=core]:not([data-duty])')?.dataset.actor===actor,lead.actor));
   await waitFor('同一工位的双岗归属',()=>view(([actor,duties])=>duties.every(duty=>{
    const seat=document.querySelector('.seat[data-duties~='+duty+']');
    return seat?.dataset.actor===actor&&seat.querySelector('.name span').textContent==='接岗验证工位'&&seat.querySelector('.name small').textContent&&
      seat.querySelector('.seat-state-label').textContent==='工作中'&&seat.querySelector('.seat-brief').textContent==='核对接岗画布';
   }),[actor,duties]));
   // Arrival feedback starts immediately. The working signal waits for
   // auto-fit to finish, since the canvas pauses it while moving.
   const sample=previous=>view(async({actor,previous})=>{
    const read=()=>{
     const surface=document.querySelector('#surface[data-view=stations]:not([data-arranging]):not([data-moving])');
     const seat=surface?.querySelector('.seat[data-duties~=center][data-state=working]:not([data-offscreen])');
     const bar=seat?.querySelector('.status-signal i');
     if(seat?.dataset.actor!==actor||!bar?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return;
     const {animationName,animationPlayState,transform}=getComputedStyle(bar);
     const animation=bar.getAnimations().find(a=>a.animationName==='signal-flow');
     if(animationName!=='signal-flow'||animationPlayState!=='running'||transform==='none'||
        animation?.playState!=='running'||!Number.isFinite(animation.currentTime))return;
     return {bar,animation,transform,time:animation.currentTime,camera:getComputedStyle(document.getElementById('world')).transform};
    };
    const start=read();
    if(!start)return;
    // An arriving desk can have a live signal one frame before auto-fit starts.
    let frame;
    for(let i=0;i<2;i++){
     await new Promise(resolve=>requestAnimationFrame(resolve));
     frame=read();
     if(!frame||frame.bar!==start.bar||frame.camera!==start.camera||frame.animation!==start.animation)return;
    }
    if(frame.time<=start.time)return;
    const {transform,time,camera}=frame;
    if(!previous||camera===previous.camera&&time>previous.time&&transform!==previous.transform)return {transform,time,camera};
   },{actor,previous});
   assert(await view(()=>!document.querySelector('.work-orbit')&&
      document.querySelector('.seat[data-duties~=center] .art svg path')!==null));
   const started=Date.now();
   const first=await wire.waitFor('画布停稳，接岗工位恢复工作动效',()=>sample(null),2400);
   const resumedMs=Date.now()-started;
   await delay(220);
   const second=await wire.waitFor('同一工位的工作指示条在可见区域持续运动',()=>sample(first),1200);
   assert.notEqual(first.transform,second.transform);
   assert(first.time<second.time&&first.camera===second.camera);
   const shot=await picture('link');
   const attached=wc.debugger.isAttached();
   if(!attached)wc.debugger.attach('1.3');
   try{
    await wc.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const staticSeat=await waitFor('减少动效保留工位状态',()=>view(()=>{
     const seat=document.querySelector('.seat[data-duties~=center]'), art=seat.querySelector('.status-signal i');
     const {animationName,display}=getComputedStyle(art);
     return animationName==='none'&&display!=='none'&&{animationName,display,state:seat.dataset.state};
    }));
    assert.equal(staticSeat.state,'working');
   }finally{
    if(attached)await wc.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]});
    else wc.debugger.detach();
   }
   // A pending delivery may reclaim the live region after the arrival.
   const arrivalEnded=()=>view(()=>{
    const node=document.getElementById('activity');
    const receipt=node.querySelector(':scope > .delivery-activity[data-phase]');
    return !node.classList.contains('away')&&!node.textContent.includes('已接任')&&
     (!node.textContent||!!receipt&&node.childNodes.length===1&&!!receipt.querySelector('.delivery-stage'));
   });
   await waitFor('接岗反馈按时结束并归还读屏区域',arrivalEnded);
   await delay(3200);
   assert.equal(await arrivalEnded(),true);
   for(const duty of duties)await ensureVisible('.seat[data-duties~='+duty+']');
   // Verify detached Link hides its OS topbar icon (matching Hub & Settings) and restores it when docked back.
   const detachRes=await wire.evaluate(home,()=>window.aieyra.moduleAction({module:'link',action:'detach'}));
   assert(detachRes?.ok!==false&&detachRes?.modules?.link?.detached===true,'Link 拆出独立窗口失败：'+JSON.stringify(detachRes));
   await waitFor('Link 拆出后主顶栏隐藏 #dock-link',()=>wire.evaluate(home,()=>document.getElementById('dock-link')?.hidden===true),3500);
   const dockRes=await wire.evaluate(home,()=>window.aieyra.moduleAction({module:'link',action:'dock'}));
   assert(dockRes?.ok!==false&&dockRes?.modules?.link?.detached===false,'Link 放回 OS 失败：'+JSON.stringify(dockRes));
   await waitFor('Link 放回后恢复顶栏 #dock-link',()=>wire.evaluate(home,()=>document.getElementById('dock-link')?.hidden===false),3500);
   // Docking restores the tab. Reopen the actual surface before the next check.
   await onLink({op:'wait-surface',visible:false});
   await call({op:'click',selector:'#dock-link',ms:210});
   assert.equal((await available()).id,embedded.id);
   await ready();
   return {arrival,signal:[first.transform,second.transform],resumedMs,signalTimes:[first.time,second.time],camera:first.camera,shot,combinedShot,leadershipShot,detachedTopbarHidden:true};
  },'link');
  let sharing;
  // AI-CHECK: link.channel | chain | high
  await check('link.channel',async phase=>{
   phase('个人与项目状态、原工位接入和签认');
   await promisify(execFile)(path.join(program,'product/runtime/python/python.exe'),['-B','-X','utf8',path.join(__dirname,'link-join.test.py')],
     {windowsHide:true,timeout:30000,env:process.env});
   phase('临时项目并发认领、交接与补读');
   await promisify(execFile)('python',['-X','utf8','-B',path.join(__dirname,'link-board-test.py')],
     {windowsHide:true,timeout:20000,env:process.env});
   phase('实测工位首发、自收签认、回合后收取与补读');
   sharing=await seed('channels');
   assert(sharing.claims===1&&sharing.issues===1&&sharing.unread===3);
   const response=await readOffice('/api/station-board?project=os');
   assert.equal(response.status,200);
   const info=JSON.parse(response.body.toString('utf8'));
   const sample=info.stations.find(row=>row.actor===sharing.left);
   assert(sample.traffic.sent_day>=1&&sample.traffic.read_day>=1&&!info.followups);
   assert(info.groups.some(group=>group.refs.includes('SCOPE-1')&&group.paths.includes('Client/Home')));
   assert(sample?.communication==='on_demand'&&sample.receipt==='acknowledged'&&sample.first_send==='received');
   return {communication:sample.communication,receipt:sample.receipt,firstSend:sample.first_send};
  },'link');
  // AI-CHECK: link.sharing | chain | high
  await check('link.sharing',async phase=>{
   phase('中枢按独立节点定位项目共享，隔离验收不读取日常工位');
   const inspected=await host(()=>window.aieyra.hub({action:'module',nodeId:'link.sharing'}));
   assert(inspected.ok&&inspected.data.node.target==='#station-board'&&
     inspected.data.checks.some(c=>c.id==='link.sharing')&&
     inspected.data.linkFacts?.length===1&&inspected.data.linkFacts[0][1].includes('隔离窗口'));
   phase('右下角打开项目动态，公开事件可查且没有发送入口');
   await click('#open-share');
   await waitFor('认领与跟进已投影到只读动态',()=>view(()=>{
    const box=document.querySelector('#station-board:popover-open'),list=document.querySelector('#share-list');
    return box&&list.querySelector('article[data-feed="issue:2"]')?.innerText.includes('正在核对记录')&&
      list.querySelector('article[data-feed="scope:1"]')?.innerText.includes('调整首页的消息区域');
   }));
   assert(await view(()=>{
    const board=document.querySelector('#station-board'),list=document.querySelector('#share-list');
    return board.getAttribute('aria-label')==='项目动态'&&board.scrollWidth<=board.clientWidth+1&&list.scrollWidth<=list.clientWidth+1&&
      !board.querySelector('form,input,textarea,[contenteditable=true],#share-issue,#share-compose,#share-send,#share-brief,#share-nav')&&
      !board.textContent.includes('隔离计划的原话样本')&&!list.querySelector('button,details,time')&&
      getComputedStyle(list).scrollbarWidth==='none'&&getComputedStyle(list).overflowY==='auto'&&
      [...list.querySelectorAll('.feed-row')].every(row=>row.querySelector('i[data-icon][aria-label]')&&
        row.querySelector('.feed-author')?.textContent.trim()&&row.querySelector('.feed-headline')?.textContent.trim())&&
      !document.querySelector('#open-share').hasAttribute('aria-describedby');
   }));
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-board.png'));
   phase('协作收件箱显示公开认领人和路径，不展开私信');
   await click('#inbox-view');
   await waitFor('公开范围可见且列表保持只读',()=>view(()=>{
    const list=document.querySelector('#collaboration-inbox'),row=list.querySelector('.inbox-row[data-kind=owned]');
    return list.checkVisibility()&&document.querySelector('#share-list').hidden&&
      row?.querySelector('.feed-author')?.textContent.trim()&&row.innerText.includes('Client/Home')&&
      !/隔离计划的原话样本|等待主动查收|静默记录/.test(list.textContent)&&
      !list.querySelector('button,select,details,form,input,textarea,[contenteditable=true],time')&&
      getComputedStyle(list).scrollbarWidth==='none'&&getComputedStyle(list).overflowY==='auto'&&
      list.scrollWidth<=list.clientWidth+1;
   }));
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-delivery.png'));
   await click('#feed-view');
   await click('#open-share');
   await waitFor('关闭项目动态',()=>view(()=>!document.querySelector('#station-board:popover-open')));
   phase('从中枢画布打开 Link 项目共享并核对观察范围');
   await resizeHost(1180);
   await call({op:'click',selector:'#dock-hub',ms:330});
   const ring='#hub-view .hub-stage .hub-neuron[data-node="link.sharing"] .hub-node-ring';
   await call({op:'wait',selector:ring,ms:20000});
   await call({op:'key',key:'0'});
   await waitFor('中枢画布稳定',()=>host(()=>{
     const graph=document.querySelector('#hub-view .hub-network');
     return graph?.dataset.lod==='detail'&&Number(graph.dataset.zoom)===1;
   }));
   await call({op:'click',selector:ring,ms:530});
   const pane=await waitFor('中枢项目共享首屏直接展示观察范围',()=>host(()=>{
     const panel=document.querySelector('#hub-doc-view'),stage=panel?.querySelector('.hv-stage');
     if(!stage?.checkVisibility()||!['项目动态','隔离窗口','进行中','认领','待关注'].every(s=>stage.innerText.includes(s)))return;
     const values=[...stage.querySelectorAll('.hv-kpi strong')].map(x=>x.textContent);
     return {width:panel.clientWidth,overflow:panel.scrollWidth-panel.clientWidth,
      title:document.querySelector('#hub-node-name')?.textContent,
      actions:panel.querySelectorAll('button,a[href],summary,[role=button]').length,values};
   }));
   assert.equal(pane.title,'项目共享');
   assert.equal(pane.actions,0);
   assert.deepEqual(pane.values,['—','—','—']);
   assert(pane.width>0&&pane.overflow<=1);
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-hub.png'));
   await call({op:'click',selector:'#dock-link',ms:220});
   assert.equal((await available()).id,embedded.id);
   return {hubNode:inspected.data.node.id,pane,claims:sharing.claims,issues:sharing.issues,
     unread:sharing.unread,shot:'link-board.png',hubShot:'link-hub.png'};
  },'link');
 }finally{
  owner.setMinimumSize(...min);owner.setSize(...original);
 }
 async function resizeHost(width){await call({op:'resize',width,height:720});}
};
