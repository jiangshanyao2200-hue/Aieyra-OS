'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {evaluate,waitFor}=require('../desktop-wire.cjs');
const {captureWindow}=require('../window-contrast.cjs');
// The DOM can be ready while the compositor still shows only the corner
// controls. Verify contrast in the actual seat rectangles of the saved frame.
function paintedSeats(image,{rects,w,h}){
 const {width,height}=image.getSize(),pixels=image.toBitmap();
 if(!width||!height||pixels.length!==width*height*4)return 0;
 let count=0;
 for(const [l,t,r,b] of rects){
  const x0=Math.max(0,Math.ceil(l*width/w)),x1=Math.min(width,Math.floor(r*width/w));
  const y0=Math.max(0,Math.ceil(t*height/h)),y1=Math.min(height,Math.floor(b*height/h));
  let low=255,high=0,ink=0;
  for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){
   const i=(y*width+x)*4;
   const value=pixels[i+3]?Math.max(pixels[i],pixels[i+1],pixels[i+2]):0;
   low=Math.min(low,value);high=Math.max(high,value);
   if(pixels[i+3]>48)ink++;
  }
  if(ink>=16&&high-low>=24)count++;
 }
 return count;
}
// Resolve actual hit targets in the current renderer, including Windows UI scaling.
async function pointClick(wc,selector){
 const point=await waitFor(selector+' hittable',()=>evaluate(wc,selector=>{
  const node=document.querySelector(selector);if(!node?.checkVisibility())return null;
  const b=node.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
  return node.contains(document.elementFromPoint(x,y))?{x,y}:null;
 },selector));
 const zoom=wc.getZoomFactor(),x=Math.round(zoom*point.x),y=Math.round(zoom*point.y);
 wc.focus();wc.sendInputEvent({type:'mouseMove',x,y});
 for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,x,y,button:'left',clickCount:1});
}
async function openProgramIcon(wc,open){
 // Reparenting and the native compass animation both change the hit target.
 // Resolve it only once the host owns focus and the button is stationary.
 const state=()=>evaluate(wc,()=>{
  const button=document.querySelector('.program-icon-button');
  if(!button?.checkVisibility()||button.getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getTiming().iterations===1))return null;
  const r=button.getBoundingClientRect();
  return {expanded:button.getAttribute('aria-expanded'),x:r.x,y:r.y,w:r.width,h:r.height};
 });
 let last;
 const settled=await waitFor('browser compass settled',async()=>{
  const value=await state(),stable=value&&last===JSON.stringify(value);
  last=JSON.stringify(value);return stable&&value;
 },6000);
 if(settled.expanded!==String(open))await pointClick(wc,'.program-icon-button');
 await waitFor('program icon expanded='+open,async()=>(await state())?.expanded===String(open),4500);
}
module.exports=async function({home,extensions,moduleRuntime,browser,folder,report,save,config}){
 const read=(wc,fn,arg)=>evaluate(wc,fn,arg);
 const phase=value=>{report.phase=value;save();};
 const record=(control,result)=>{report.actions.push({control,result});save();};
 const tab=async(id,button)=>{
  await read(home,id=>document.getElementById(id).click(),button);
  await waitFor(id+' visible',()=>moduleRuntime.state().modules[id]?.visible,12000);
 };
 phase('browser');
 const site=http.createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<title>Local page</title><body style="margin:0;padding:74px 24px 24px;background:#86b29e"><input id="note" aria-label="Page note"></body>'));
 await new Promise(resolve=>site.listen(0,'127.0.0.1',resolve));
 try{
  await tab('browser','browser-bubble');const group=await waitFor('browser group',()=>browser.status().groups.find(g=>g.owner==='program/browser'));
  const url='http://127.0.0.1:'+site.address().port+'/review';
  await browser.execute('program/browser',{action:'open',group_id:group.id,url});
  const active=()=>browser.captureTarget(),page=await waitFor('local page',()=>{const wc=active()?.contents;return wc?.getURL()===url&&wc;});
  const {surface:shell,icon}=active();
  await waitFor('浏览器工具栏的菜单入口可见且面板收起',()=>read(shell,()=>{
   const menu=document.getElementById('browser-menu');
   return menu?.checkVisibility()&&menu.getAttribute('aria-expanded')==='false'&&!document.querySelector('#browser-panel')?.checkVisibility();
  }));
  const launch=await read(icon,()=>({controls:[...document.querySelectorAll('.program-icon-button')].map(el=>({title:el.title,open:el.getAttribute('aria-expanded'),visible:el.checkVisibility()})),page:location.pathname.split('/').pop()}));
  record('browser initial controls',launch);
  fs.writeFileSync(path.join(folder,'browser-start.png'),(await shell.capturePage(undefined,{stayAwake:true})).toPNG());
  assert.equal(launch.controls.length,1);
  // Mouse events are queued. Verify the fixture before testing whether an
  // overlay preserves it, so a late focus event is not reported as a menu bug.
  await pointClick(page,'#note');
  await waitFor('local note focused',()=>read(page,()=>document.activeElement===document.querySelector('#note')),4000);
  await page.insertText('preserved');
  await waitFor('local note populated before opening menus',()=>read(page,()=>document.querySelector('#note')?.value==='preserved'),4000);
  await openProgramIcon(icon,false);
  await read(icon,()=>document.activeElement.blur());
  icon.sendInputEvent({type:'mouseMove',x:500,y:160});
  const status=()=>read(icon,()=>{
   const node=document.querySelector('.program-readout');
   return node?.checkVisibility()?node.textContent:'';
  });
  const label=await waitFor('single browser status',async()=>{
   const value=await status();return ['浏览中','你在操作','协作中'].includes(value)&&value;
  },3000);
  assert((await read(icon,()=>document.querySelector('.program-icon-button').title)).endsWith('Local page'));
  await captureWindow(active().owner,path.join(folder,'browser-collapsed.png'));
  record('browser icon status',{label});
  async function openAddress(){
   await waitFor('navigation presentation settled',()=>read(shell,()=>!document.getElementById('chrome').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect?.getTiming().iterations===1)));
   const owner=active().owner;
   owner.focus();page.focus();
   // The detached shell loads independently of the existing page. Don't
   // dispatch a shortcut to whichever view happened to own the last frame.
   if(owner.isFocusable())await waitFor('browser page owns keyboard focus',async()=>
    active()?.owner===owner&&active()?.contents===page&&owner.isFocused()&&page.isFocused()&&await read(page,()=>document.hasFocus()),4500);
   page.sendInputEvent({type:'keyDown',keyCode:'L',modifiers:['control']});
   page.sendInputEvent({type:'keyUp',keyCode:'L',modifiers:['control']});
   return waitFor('focused address in the orbit menu',()=>read(shell,()=>{
    const input=document.querySelector('#address');if(!input||document.activeElement!==input)return null;
    const box=input.getBoundingClientRect(),panel=document.querySelector('.browser-navigation').getBoundingClientRect();
    const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===input;
    const chrome=document.querySelector('#address-track').getBoundingClientRect();
    const tabs=document.querySelector("#tabs").checkVisibility({visibilityProperty:true});
    if(document.querySelector('#chrome').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect?.getTiming().iterations===1))return null;
    return box.width>80&&hit&&{width:box.width,inside:box.top>=panel.bottom-1&&box.bottom<=chrome.bottom+1&&box.top>=chrome.top-1&&box.left>=chrome.left&&box.right<=chrome.right+1&&chrome.right<=innerWidth+1&&chrome.left>=0&&tabs,hit,
     address:[box.x,box.top,box.bottom],toolbar:[panel.top,panel.bottom],chrome:[chrome.top,chrome.bottom],tabs};
   }),4500).catch(async error=>{
    record('address focus failure',await read(shell,()=>({
     width:innerWidth,body:document.body.className,active:document.activeElement.id,focused:document.hasFocus(),hiddenPage:document.hidden,tabs:document.querySelector('#tabs').checkVisibility(),
     rect:document.querySelector('#address').getBoundingClientRect().toJSON(),hidden:document.querySelector('#address-track').hidden,
     anim:document.querySelector('#chrome').getAnimations({subtree:true}).map(a=>a.animationName||a.playState)
    })));
    fs.writeFileSync(path.join(folder,'address-failed.png'),(await shell.capturePage(undefined,{stayAwake:true})).toPNG());
    throw error;
   });
  }
  const address=await openAddress();record('address geometry',address);assert(address.width>80&&address.inside&&address.hit,JSON.stringify(address));
  const material=()=>{const chrome=document.querySelector('#chrome'),s=getComputedStyle(chrome);return {toolbar:s.backgroundColor,navigation:getComputedStyle(document.querySelector('.browser-navigation')).backgroundColor,filter:s.backdropFilter,extra:chrome.getBoundingClientRect().height};};
  const barHeight=address.toolbar[1]-address.toolbar[0];
  const original=await read(shell,material);
  assert.ok(barHeight>0&&Math.abs(original.extra-barHeight)<1,'the address popup must not resize the page');
  const topbar=()=>{const s=getComputedStyle(document.querySelector('#status-anchor'));return {surface:s.backgroundColor,filter:s.backdropFilter,shadow:s.boxShadow};};
  const bar=await read(home,topbar);
  // The browser owns a solid navigation strip above remote content. Compare it across placements.
  assert.equal(original.toolbar,original.navigation);assert.match(original.toolbar,/^rgb\(/);record('main and browser titlebar materials',{bar,original});
  await pointClick(shell,'#address-toggle');await waitFor('address closed',async()=>active()?.contents===page&&await read(shell,()=>document.querySelector('#address-track').hidden));
  await captureWindow(active().owner,path.join(folder,'browser-titlebar.png'));
  for(let i=0;i<4;i++){
   await pointClick(shell,'#bookmarks-button');
   const backdrop=await waitFor('bookmarks overlay above live page',async()=>{
    // A native shellView keeps the original WebContentsView live under its panel.
    // A standalone shell without a shellView uses an authenticated page snapshot.
    const overlay=await read(shell,()=>{
     const panel=document.querySelector('#browser-panel'),close=document.querySelector('#panel-close'),n=document.querySelector('#panel-backdrop');
     if(!panel.checkVisibility()||document.querySelector('#bookmarks-button').getAttribute('aria-expanded')!=='true')return null;
     const r=close.getBoundingClientRect();
     if(!close.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return null;
     return n.checkVisibility()&&n.complete&&n.naturalWidth&&n.dataset.identity||'live';
    });
    if(overlay==='live'&&(page.isDestroyed()||page.getURL()!==url||!(await read(page,()=>document.querySelector('#note').value==='preserved'))))return null;
    return overlay;
   },5000).catch(async e=>{
    const state=await read(shell,()=>[...document.querySelectorAll('#browser-panel,#address-track,#panel-backdrop,#bookmarks-button')].map(n=>[n.id,n.hidden,n.checkVisibility(),n.getAttribute('aria-expanded'),n.naturalWidth]));
    record('bookmark click',state);throw e;
   });
   if(!i){record('shared titlebar surface and painted menu',{...address,...original,backdrop});fs.writeFileSync(path.join(folder,'browser-menu.png'),(await shell.capturePage()).toPNG());}
   await read(shell,()=>document.querySelector('#panel-close').click());
   await waitFor('original live page again',async()=>active()?.contents===page&&await read(shell,()=>!document.querySelector('#browser-panel').checkVisibility()),4000);
  }
  assert.equal(await read(page,()=>document.querySelector('#note').value),'preserved');
  record('4 browser menu open and close cycles',true);
  await moduleRuntime.action({module:'browser',action:'detach'});
  const standalone=await waitFor('standalone browser with original page',()=>active()?.detached&&active().contents===page&&active().owner);
  const wide=standalone.getBounds();standalone.focus();standalone.setMinimumSize(460,480);standalone.setSize(460,750);
  await waitFor('same browser controls after reparenting',()=>active()?.owner===standalone&&active().icon===icon&&active().surface===shell,5000);
  // The first narrow frame can precede the host's zoom and titlebar. Wait
  // for both to settle before collapsing the controls and sending Ctrl+L.
  const {fit}=require('../../Client/Desktop/src/interface-zoom.cjs');
  let previous;
  const narrow=await waitFor('narrow browser titlebar and viewport ready',async()=>{
   const [width,height]=standalone.getContentSize(),zoom=fit(1,width,height,480,380);
   const ready=await read(standalone.webContents,()=>{
    const mark=document.querySelector('.module-mark');
    return document.body?.dataset.module==='browser'&&mark?.checkVisibility()&&!mark.disabled&&typeof mark.onclick==='function';
   });
   const viewport=await read(shell,()=>innerWidth);
   const match=ready&&Math.abs(shell.getZoomFactor()-zoom)<.001&&Math.abs(viewport*zoom-width)<2&&viewport>=360&&viewport<510;
   const stable=match&&previous===viewport;previous=match?viewport:null;
   return stable&&viewport;
  },10000);
  await openProgramIcon(icon,false);await waitFor('narrow browser has a status readout',status);
  const hit=await openAddress();assert(hit.width>80&&hit.hit&&hit.inside);
  const separate=await read(standalone.webContents,topbar),panel=await read(shell,material);
  assert.equal(panel.navigation,panel.toolbar);assert.equal(original.toolbar,panel.toolbar);assert.equal(original.filter,panel.filter);
  await waitFor('窄窗顶栏展开完成',()=>read(shell,()=>Math.abs(document.querySelector('#chrome').offsetHeight-document.querySelector('.browser-navigation').offsetHeight)<=1));
  await pointClick(shell,'#address-toggle');
  const navigation=await read(shell,()=>[...document.querySelectorAll('.nav-actions button')].filter(n=>n.checkVisibility()).map(node=>node.getBoundingClientRect().toJSON()));
  assert(navigation.length>=2);assert(navigation.every(r=>r.top===navigation[0].top&&r.width>=28&&r.right<=narrow));
  await pointClick(shell,'#browser-menu');await pointClick(shell,'#panel-content [data-tool=downloads]');await pointClick(shell,'#panel-close');
  await captureWindow(standalone,path.join(folder,'browser-narrow.png'));
  record('standalone browser',{...separate,address:hit,zoom:shell.getZoomFactor(),width:standalone.getBounds().width,viewport:narrow,navigation});
  standalone.setBounds(wide);
  await moduleRuntime.action({module:'browser',action:'dock'});
  await waitFor('same redocked page',()=>!active()?.detached&&active()?.contents===page);
  assert.equal(await read(page,()=>document.getElementById('note').value),'preserved');
 }finally{site.closeAllConnections();await new Promise(resolve=>site.close(resolve));}
 phase('link');
 assert.equal(config,process.env.AIEYRA_FOREGROUND_DEMO);
 const office=path.join(require('../../Client/Desktop/src/paths.cjs').dataDir(config),'Programs','Link Office','config');
 fs.mkdirSync(office,{recursive:true});
 fs.writeFileSync(path.join(office,'control.json'),JSON.stringify({coordination_mode:'local',foreground_only:true,local_projects:[{id:'os',name:'OS',root:path.join(path.dirname(config),'Project'),source:'AGENTS.md'}]}),{flag:'wx'});
 await read(home,()=>document.getElementById('api-bubble').click());
 await extensions.ready('settings');const settings=extensions.contents('settings');
 await waitFor('settings ready',()=>read(settings,()=>document.getElementById('status-anchor')?.dataset.ready==='true'));
 async function personal(blur,veil){
  const r=await read(settings,async({blur,veil})=>{
   const {profile}=await window.aieyra.profile();
   const c=document.createElement('canvas');c.width=80;c.height=80;const x=c.getContext('2d');x.fillStyle='#72bc80';x.fillRect(0,0,80,80);
   return window.aieyra.saveProfile({...profile,background:c.toDataURL('image/jpeg'),backgroundBlur:blur,backgroundOpacity:veil});
  },{blur,veil});assert.equal(r.ok,true,r.error);
 }
 await personal(6,.21);await pointClick(home,'#dock-link');
 let link;
 try{link=await waitFor('Link office renderer',()=>extensions.contents('link'));await extensions.ready('link');}
 catch(error){
  record('Link navigation from apps',{view:await read(home,()=>document.body.dataset.view),module:moduleRuntime.state().modules.link});
  throw error;
 }
 assert.ok(![17932,17935,17936].includes(Number(new URL(link.getURL()).port)));
 const canvas=async(mode,transitionMs=0)=>{
  let png,attempts=0,last='',samples=0,failedImage;
  // Keep a bounded, content-free trace. A timeout alone cannot distinguish a
  // pending layout from a stable view whose bitmap still has no station ink.
  const start=performance.now(),elapsed=()=>Math.round(performance.now()-start);
  const trace={transitionMs,stages:{},last:null};
  (report.linkPaint??={})[mode]=trace;
  function sample(stage,detail){
   const ms=elapsed();
   const stat=trace.stages[stage]??={count:0,firstMs:ms};
   stat.count++;stat.lastMs=ms;
   trace.last={stage,ms,...detail};
  }
  const info=await waitFor('Link '+mode+' painted seats',async()=>{
   const before=elapsed();
   const frame=await read(link,()=>{
    const seats=[...document.querySelectorAll('.seat[data-program]')],surface=document.querySelector('#surface');
    const pending=stage=>({stage,count:seats.length,hidden:document.hidden,w:innerWidth,h:innerHeight});
    if(!document.querySelector('#canvas')?.dataset.runtimeId)return pending('runtime');
    if(!seats.length||!surface?.hasAttribute('data-ready'))return pending('mount');
    if(surface.dataset.view!=='stations')return pending('view');
    if(surface.hasAttribute('data-arranging'))return pending('arranging');
    if(surface.hasAttribute('data-moving'))return pending('moving');
    const rects=[];
    for(const seat of seats){
     const {left,top,right,bottom}=seat.getBoundingClientRect(),style=getComputedStyle(seat);
     if(style.visibility!=='visible'||Number(style.opacity)===0||right-left<8||bottom-top<8||
        left<0||top<0||right>innerWidth||bottom>innerHeight)continue;
     rects.push([left,top,right,bottom].map(Math.round));
    }
    if(rects.length<Math.min(2,seats.length))return {...pending('clipped'),visible:rects.length};
    const descriptions=[...document.querySelectorAll('.paper-quick [data-wall]')].map(b=>b.getAttribute('aria-description'));
    return {count:seats.length,ready:document.documentElement.dataset.linkReady,public:!!document.querySelector('#world>#growth-office'),descriptions,rects,w:innerWidth,h:innerHeight};
   });
   samples++;
   const timing={domMs:elapsed()-before};
   if(frame.stage){last='';sample(frame.stage,{...frame,...timing});return null;}
   const visible={...timing,w:frame.w,h:frame.h,count:frame.count,visible:frame.rects.length};
   const key=JSON.stringify([frame.w,frame.h,frame.rects]);
   if(key!==last){last=key;sample('geometry',visible);return null;}
   const captureStart=elapsed();
   const image=await link.capturePage(undefined,{stayAwake:true});attempts++;
   const capture={...visible,captureMs:elapsed()-captureStart};
   if(image.isEmpty()){sample('empty',capture);return null;}
   const painted=paintedSeats(image,frame);
   if(painted<Math.min(2,frame.count)){failedImage=image;sample('unpainted',{...capture,painted});return null;}
   sample('painted',{...capture,painted});
   png=image.toPNG();
   return {...frame,painted,samples,attempts};
  },12000).catch(error=>{
   trace.elapsedMs=elapsed();trace.samples=samples;trace.attempts=attempts;
   try{
    const state=moduleRuntime.state().modules.link;
    trace.host={visible:state?.visible,detached:state?.detached,sameContents:extensions.contents('link')===link,destroyed:link.isDestroyed()};
    if(failedImage)fs.writeFileSync(path.join(folder,'link-'+mode+'-last-unpainted.png'),failedImage.toPNG());
   }catch{trace.diagnosticsIncomplete=true;}
   throw error;
  });
  trace.elapsedMs=elapsed();
  record('Link '+mode,info);
  assert.equal(info.ready,'true');assert.ok(info.public);
  fs.writeFileSync(path.join(folder,'link-'+mode+'.png'),png);
  return info;
 };
 const first=await canvas('attached');
 await moduleRuntime.action({module:'link',action:'detach'});
 await personal(13,.36);
 await waitFor('independent appearance',()=>read(link,()=>document.querySelector('[data-wall="blur"]')?.getAttribute('aria-description')?.includes('13px')),5500);
 const second=await canvas('detached');
 assert.equal(first.count,second.count);assert.equal(extensions.contents('link'),link);
 assert.ok(first.descriptions.some(t=>t.includes('21%'))&&second.descriptions.some(t=>t.includes('36%')));
 const dockStart=performance.now();
 await moduleRuntime.action({module:'link',action:'dock'});
 const returned=await canvas('returned',Math.round(performance.now()-dockStart));
 assert.equal(first.count,returned.count);assert.equal(extensions.contents('link'),link);
};
