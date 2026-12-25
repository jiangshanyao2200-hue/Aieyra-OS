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

module.exports=async function link({home,owner,config,core,folder,probe,check,picture,officialAccount,extensions}){
 const call=q=>probe.command(q);
 const reveal=async()=>call({surface:'link',op:'hover',...await view(()=>({x:innerWidth-6,y:innerHeight-6})),ms:220});
 const onLink=async q=>{
  if(['click','hover'].includes(q.op)&&['#minus','#plus','#fit','#open-share','#copy-access'].includes(q.selector))await reveal();
  return call({surface:'link',...q});
 };
 const click=(selector,ms=210)=>onLink({op:'click',selector,ms});
 const wait=(selector,ms=6500)=>onLink({op:'wait',selector,ms});
 const waitFor=(name,fn)=>wire.waitFor(name,fn,8500);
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
  return {order:rows.map(r=>r.id),lines:new Set(rows.map(r=>r.y)).size,width:innerWidth,
   visible:rows.every(r=>r.x>=-1&&r.right<=innerWidth+1&&r.y>=-1&&r.bottom<=innerHeight+1),
   separate:rows.every((r,i)=>rows.slice(i+1).every(o=>r.right<=o.x+1||r.bottom<=o.y+1))};
 });
 const resize=async width=>{
  const native=await call({op:'resize',width,height:720});
  assert(Math.abs(native.size[0]-width)<=2,JSON.stringify(native.size));
  const surface=native.surfaces.find(item=>item.page==='link'&&item.visible);
  const {viewport}=await onLink({op:'viewport'});
  assert(surface&&Math.abs(surface.bounds.width-viewport.width*surface.zoom)<=3,JSON.stringify({surface,viewport}));
  return {native:native.size[0],css:viewport.width,zoom:surface.zoom,dpr:viewport.dpr};
 };
 const min=owner.getMinimumSize(),original=owner.getSize();
 owner.setMinimumSize(440,480);
 try{
  // AI-CHECK: link.entry | chain | blocking
  await check('link.entry',async phase=>{
   phase('隔离办公室配置');
   await fs.mkdir(path.join(data,'config'),{recursive:true});
   await fs.writeFile(path.join(data,'config/control.json'),JSON.stringify({coordination_mode:'local',foreground_only:true,
    local_projects:[{id:'os',name:'OS',root:path.join(path.dirname(config),'Project'),source:'AGENTS.md'}]}),{flag:'wx'});
   await resizeHost(1180);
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
   assert(source.mother&&source.programs?.length===10&&source.programs.includes('iris')&&team?.length===11,JSON.stringify(source));
   assert.deepEqual([...team].sort(),['core',...source.programs].sort());
   await waitFor('系统角色来自当前发行目录',()=>view(()=>document.querySelectorAll('.seat[data-program]').length===9));
   await fit();
   await waitFor('工位首帧已停止合成缩放',()=>view(()=>!document.querySelector('#surface[data-moving]')));
   const roster=await view(()=>Object.fromEntries([...document.querySelectorAll('.seat[data-program]')].map(n=>[n.dataset.program,
     [n.querySelector('.name span').textContent,n.querySelector('.name small').textContent,n.dataset.state]])));
   const roles={core:['Eyra · Vera','系统协同'],executor:['Aria · Mira','Code 项目'],iris:['Iris','Workspace 绘图'],browser:['Navi','互联网'],
     link:['Lino','Link 协同'],center:['Nova','神经中枢'],settings:['Sera','设置'],center_lab:['Vex','沙箱验真'],operations:['Orin','运营分析']};
   const teamShot='link-team.png',idleShot='link-standby.png',zoomShot='link-vector.png';
   const capture=async name=>require('../window-contrast.cjs').captureWindow(owner,path.join(folder,name));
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
    return !document.querySelector('#growth-open, #growth-office .gl-surface, dialog#growth-office')&&el.checkVisibility()
     &&getComputedStyle(el).pointerEvents==='none'&&!el.querySelector('button:not([hidden]),.gl-desk')
     &&r.top>0&&r.bottom<=innerHeight&&el.innerText.includes('艾拉共创团队')&&el.innerText.includes('登录');
   }));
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
   assert.deepEqual(studio,{centered:true,colors:9,transparent:true,crisp:true});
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
    return {note:radius('station-note'),detail:radius('pair-detail'),menu:radius('map-options'),button:radius('fit')};
   });
   assert(corners.note===corners.detail&&corners.note<=10&&corners.note>corners.menu&&corners.menu>corners.button&&corners.button>0,JSON.stringify(corners));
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
   phase('公开摘要自动冒泡');
   const summary=await wire.waitFor('公开工位气泡',()=>view(async selector=>{
    const bubble=document.querySelector(selector+' .speech');
    if(!bubble?.checkVisibility({visibilityProperty:true})||!bubble.textContent.includes('画布记录已核对'))return;
    const feed=await fetch('/api/canvas-chat?recent=bubbles').then(r=>r.json());
    return {publicOnly:feed.scope==='bubbles'&&feed.messages.every(row=>!('body' in row)),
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
   phase('项目标题留白与同席投递矢量回执');
   const routesAtRest=await view(()=>{
    const labels=[...document.querySelectorAll('#zones h2')],clip=document.querySelector('#route-labels path');
    const covers=(x,y)=>clip?.isPointInFill(new DOMPoint(x,y));
    const lanes=labels.map(n=>{
     const z=n.__data__,name=n.firstElementChild;
     return name?.offsetWidth>0&&!covers(z.left+z.width/2,z.top+name.offsetHeight/2)&&covers(z.left+z.width/2,z.top-8);
    });
    return {zones:lanes.length,clear:lanes.every(Boolean),
     clipped:getComputedStyle(document.querySelector('#lines path')).clipPath.includes('route-labels'),
     mark:!!document.querySelector('#delivery-lines .delivery-pin')&&!document.querySelector('#delivery-lines circle')};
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
   return {source,roster,studio,matrixOrder,spread,reversal,roundTrip,teamShot,idleShot,zoomShot,empty,vector,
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
   assert(counts.team===9&&counts.unique===9&&counts.members===11&&counts.outside>=2&&counts.symbols>=2&&counts.active&&!counts.old,JSON.stringify(counts));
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
    return {scale:bar.querySelector('.canvas-zoom output').textContent,compact:document.getElementById('copy-access').hidden,more:!document.getElementById('copy-access-more').hidden,corner:bar.querySelectorAll('.paper-quick button,.canvas-zoom button,.canvas-fit').length,merged:['open-share','copy-access'].every(id=>bar.querySelector('.link-corner-actions #'+id))&&!document.querySelector('.station-actions'),controls:[...bar.querySelectorAll('button:not([hidden])')].map(button=>{
     const {width,height}=button.getBoundingClientRect();
     return {id:button.id,label:button.getAttribute('aria-label'),width,height,glyph:!!button.querySelector('svg path,i[data-icon]')};
    })};
   });
   assert.equal(tools.corner,5,JSON.stringify(tools));
   assert(tools.merged,JSON.stringify(tools));
   assert.equal(tools.scale,Math.round(before.scale*100)+'%');
   const wide=await projectRow();
   assert(wide.order.length===5&&wide.lines===1&&wide.separate&&wide.visible,JSON.stringify(wide));
   assert.equal(tools.compact,tools.more,JSON.stringify(tools));
   assert(['open-share',tools.compact?'map-more':'copy-access','minus','plus','fit'].every(id=>tools.controls.some(c=>c.id===id&&c.label&&c.glyph&&Math.min(c.width,c.height)>=32)),JSON.stringify(tools));
   if(tools.compact){
    await reveal();
    await click('#map-more');
    assert(await view(()=>document.querySelector('#map-options:popover-open #copy-access-more')?.checkVisibility()));
    await click('#map-more');
   }
   const original=zoom();
   const near=await onLink({op:'scroll',...before.at,dy:-140,ms:340});
   const first=await readPose();
   const enlarged=await projectRow();
   assert.equal(enlarged.lines,1);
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
   phase('同项目五席同排、窄窗换行和复位');
   const wideShot=await picture('link');
   await resize(440);await fit();
   phase('核查宿主缩放后的实际宽度与窄画布复制入口');
   const size=await view(()=>{
    const canvas=document.getElementById('canvas'),surface=document.getElementById('surface');
    const state={width:surface.clientWidth,max:canvas.style.maxWidth,margin:canvas.style.marginLeft,
      direct:!document.getElementById('copy-access').hidden,menu:!document.getElementById('copy-access-more').hidden};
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
    await waitFor('窄画布工具折入更多',()=>view(()=>document.getElementById('surface').clientWidth<=440&&
      document.getElementById('copy-access').hidden&&!document.getElementById('map-more').hidden));
    await reveal();
    await click('#map-more');
    await waitFor('窄窗接入命令可达',()=>view(()=>document.querySelector('#map-options:popover-open #copy-access-more')?.checkVisibility()));
    await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-compact-copy.png'));
    await click('#map-more');
   }finally{
    if(size.width>440)await view(prev=>{
     const node=document.getElementById('canvas');
     node.style.maxWidth=prev.max;node.style.marginLeft=prev.margin;
    },size);
   }
   await waitFor('恢复实际宿主宽度',()=>view(w=>document.getElementById('surface').clientWidth===w,size.width));
   await fit();
   const narrow=await waitFor('五席换行且相互无遮挡',async()=>{
    const snapshot=await projectRow();
    return snapshot.order.length===5&&snapshot.lines>1&&snapshot.visible&&snapshot.separate&&snapshot;
   });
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
   await waitFor('宽窗重新显示复制命令',()=>view(()=>!document.getElementById('copy-access').hidden&&document.getElementById('copy-access-more').hidden));
   const restored=await projectRow();
   assert.equal(restored.lines,1);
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
   assert(agent.work_report_current&&agent.presence.source==='agent_report'&&progress.at>stale.presence.at);
   await waitFor('工作工位显示本轮报工',async()=>{
    const s=await stationState(fixture.worker);return s?.state==='working'&&s.brief==='工位详情';
   });
   const active=await stationState(fixture.worker);
   assert.deepEqual(active,{state:'working',label:'工作中',brief:'工位详情',animation:'signal-flow'});
   return {active,motion,advanced,activeReportAt:progress.at,retainedTransport:stale.connected,probeAt:stale.presence.at,renewedAt:renewal.at,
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
   const oldStatus=officialAccount.status,oldRefresh=officialAccount.refresh;
   try{
    const sample={signedIn:true,user:{name:'Link 样本账号',quota:1500000,usedQuota:500000,requestCount:8}};
    officialAccount.status=()=>sample;officialAccount.refresh=async()=>sample;extensions.broadcast('accountChanged',sample);
    await waitFor('独立窗用户入口可用',()=>wire.evaluate(bar,()=>document.querySelector('#account-status')?.checkVisibility()));
    const accountCard=await openCard('#account-status');
    toolbar.account=await picture(accountCard);
    assert(await wire.evaluate(webContents.fromId(accountCard),()=>document.body.innerText.includes('Link 样本账号')));
    await closeCard(accountCard);
   }finally{
    officialAccount.status=oldStatus;officialAccount.refresh=oldRefresh;extensions.broadcast('accountChanged',oldStatus());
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
   await waitFor('接岗反馈按时结束',()=>view(()=>!document.getElementById('activity').textContent));
   await delay(3200);
   assert.equal(await view(()=>document.getElementById('activity').textContent),'');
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
    return box&&list.querySelector('details[data-feed="issue:2"]')&&list.querySelector('details[data-feed="scope:1"]')&&
      document.querySelector('#share-summary').textContent.trim().length>0&&!!document.querySelector('#share-members .feed-member-line');
   }));
   assert(await view(()=>{
    const board=document.querySelector('#station-board'),list=document.querySelector('#share-list');
    return board.getAttribute('aria-label')==='项目动态'&&board.scrollWidth<=board.clientWidth+1&&list.scrollWidth<=list.clientWidth+1&&
      !board.querySelector('form,input,textarea,[contenteditable=true],#share-issue,#share-compose,#share-send,#share-brief,#share-nav')&&
      !board.textContent.includes('隔离计划的原话样本')&&!board.querySelector('details[open]')&&
      [...list.querySelectorAll('.feed-row')].every(row=>row.querySelector('.feed-headline')?.textContent.trim())&&
      !document.querySelector('#open-share').hasAttribute('aria-describedby');
   }));
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-board.png'));
   phase('逐条查看跟进原文、认领路径与来源');
   for(const [id,expected] of [['issue:2',['核对上一回合','正在核对记录','ISSUE-2']],['scope:1',['调整首页的消息区域','Client/Home','SCOPE-1']]]){
    const item='#share-list details[data-feed="'+id+'"]';
    await view(q=>document.querySelector(q+' summary').scrollIntoView({block:'center',behavior:'instant'}),item);
    await click(item+' summary');
    const evidence=await view(q=>document.querySelector(q+'[open]')?.innerText||'',item);
    assert(expected.every(t=>evidence.includes(t)),JSON.stringify({id,evidence}));
    await click(item+' summary');
   }
   phase('成员接续信息折叠展示，不泄露私聊或将失联标为已收取');
   await click('#share-more summary');
   await waitFor('工位诊断和接续记录可读',()=>view(()=>{
    const list=document.querySelector('#share-more[open] #share-members'),rows=[...list?.querySelectorAll('.feed-member-line')||[]];
    const native=rows.find(n=>n.textContent.includes('原生探测失联工位'));
    return Boolean(native&&!native.textContent.includes('手动查收')&&rows.length>=2&&rows.every(row=>
      row.querySelector('.feed-member-top strong')?.textContent.trim()&&row.textContent.includes('最后步骤')&&row.textContent.includes('接续')));
   }));
   await require('../window-contrast.cjs').captureWindow(owner,path.join(folder,'link-delivery.png'));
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
     if(!stage?.checkVisibility()||!['项目动态','隔离窗口','进行中','认领','待处理'].every(s=>stage.innerText.includes(s)))return;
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
