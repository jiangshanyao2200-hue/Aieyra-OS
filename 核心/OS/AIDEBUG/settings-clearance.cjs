'use strict';
const path=require('node:path');
const {evaluate,waitFor}=require('./desktop-wire.cjs');
const {captureWindow}=require('./window-contrast.cjs');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

module.exports=async function({root,pane,extensions,moduleRuntime,zoom}){
 const results=[];
 async function avatarGeometry(overlay){
  const {size,button,scale}=await evaluate(overlay.webContents,()=>{
   const node=document.querySelector('.chat-layer-avatar'),style=getComputedStyle(node);
   return {size:parseFloat(style.getPropertyValue('--eyra-avatar')),button:node.getBoundingClientRect().toJSON(),scale:window.innerWidth};
  });
  const bounds=overlay.getBounds(),z=overlay.webContents.getZoomFactor();
  return {size,button,bounds,zoom:z,viewport:scale,matched:Math.abs(bounds.width-(size+48)*z)<=2&&Math.abs(bounds.height-(size+48)*z)<=2&&
   Math.abs(button.width-size-16)<=1&&button.left>=0&&button.right*z<=bounds.width+1&&button.bottom*z<=bounds.height+1};
 }
 for(const placement of ['attached','detached']){
  if(placement==='detached')await moduleRuntime.action({module:'settings',action:'detach'});
  const page=extensions.window('settings'),owner=page.host||page.owner;
  owner.setMinimumSize(440,480);owner.show();owner.focus();

  for(const width of [460,600,1000,1248]){
   owner.setSize(width,750);
   if(zoom&&width===1248){
    await pause(200);
    for(let i=0;i<6&&pane.getZoomFactor()<zoom-.001;i++){
     pane.sendInputEvent({type:'keyDown',keyCode:'=',modifiers:['control']});
     pane.sendInputEvent({type:'keyUp',keyCode:'=',modifiers:['control']});await pause(80);
    }
    if(pane.getZoomFactor()<zoom-.001)throw Error('Requested interface zoom was not applied');
   }
   for(const tab of ['profile','appearance','aieyra','providers','connection','requests','prompts','updates']){
    await evaluate(pane,tab=>{
     document.getElementById(tab+'-tab').click();
     if(tab==='appearance')document.getElementById('look-tab-layout').click();
     document.getElementById('settings-body').scrollTo({top:0,behavior:'instant'});
    },tab);
    await pause(350);
    const overlay=await waitFor('visible settings Agent '+placement+' '+width+' '+tab,()=>owner.contentView.children.findLast(v=>
     v.getVisible()&&v.webContents?.getURL().endsWith('/folded-overlay.html')));
    const pb=page.view.getBounds(),ob=overlay.getBounds(),z=pane.getZoomFactor();
    const metrics=await evaluate(pane,()=>{
     const body=document.getElementById('settings-body');
     const rect=body.getBoundingClientRect();const avatarY=rect.bottom-32;
      const sideX=rect.right-18,hit=document.elementFromPoint(sideX,avatarY);
      return {sideHit:!!hit&&body.contains(hit),scrollRoom:parseFloat(getComputedStyle(body,'::after').height)||0,left:rect.left,right:rect.right,bottom:rect.bottom,height:body.clientHeight,innerWidth,
      reserve:getComputedStyle(body).getPropertyValue('--settings-overlay-space')};
    });
    const gap=ob.y-(pb.y+metrics.bottom*z);
    const overlaps=pb.x+metrics.right*z>ob.x && pb.x+metrics.left*z<ob.x+ob.width;
    const row={placement,width,tab,metrics,gap,overlaps,native:ob,passed:gap<0&&metrics.sideHit&&(tab==='prompts'?metrics.scrollRoom===0:!overlaps||metrics.scrollRoom>0)&&metrics.height>100};
    if(zoom&&tab==='appearance'){
     row.avatar=await avatarGeometry(overlay);
     row.shellZoom=owner.webContents.getZoomFactor();
     row.passed&&=row.avatar.matched&&row.avatar.size===200&&Math.abs(row.shellZoom-z)<.001&&Math.abs(row.avatar.zoom-z)<.001;
    }
    if(tab==='profile'&&width===1000){
     await waitFor('profile portrait and Halo loaded',()=>evaluate(pane,()=>{
      const slot=document.querySelector('#avatar-eyra'),face=slot?.querySelector('img'),halo=slot?.querySelector('svg');
      if(!face||!halo)return false;
      return face.complete&&face.naturalWidth>0;
     }));
     const portrait=await evaluate(pane,()=>{
      const slot=document.querySelector('#avatar-eyra'),halo=slot.querySelector('svg'),img=slot.querySelector('img');
      const face=img.getBoundingClientRect(),ring=halo.getBoundingClientRect();
      return {aspect:face.width/face.height,dx:Math.abs(face.x+face.width/2-ring.x-ring.width/2),dy:Math.abs(face.y+face.height/2-ring.y-ring.height/2),
       fill:getComputedStyle(halo.querySelector('.halo-edge')).fill,opacity:+getComputedStyle(img).opacity,names:[...document.querySelectorAll('.identity-controls input')].map(n=>{
        const s=getComputedStyle(n);return {background:s.backgroundColor,image:s.backgroundImage,shadow:s.boxShadow,border:s.borderTopWidth};
       })};
     });
     row.portrait=portrait;row.passed&&=Math.abs(portrait.aspect-1)<.02&&portrait.dx<2&&portrait.dy<2&&portrait.fill==='none'&&portrait.opacity>.9&&portrait.names.length>=2&&portrait.names.every(n=>n.image==='none'&&n.shadow==='none'&&n.border==='0px'&&n.background==='rgba(0, 0, 0, 0)');
    }
    if(tab==='appearance'){
     const file=placement+'-'+width+'-layout.png';await captureWindow(owner,path.join(root,file));row.file=file;
     row.firstScreen=await evaluate(pane,()=>{
      const clip=document.getElementById('settings-body').getBoundingClientRect();
      const rails=[...document.querySelectorAll('#look-fields input[type=range]')];
      return {open:document.getElementById('look-stage').checkVisibility(),visible:rails.filter(node=>{
       const rect=node.getBoundingClientRect();return rect.top>=clip.top&&rect.bottom<=clip.bottom;
      }).length,total:rails.length};
     });
     row.passed&&=row.firstScreen.total===4&&(zoom?row.firstScreen.visible>0:row.firstScreen.visible===4);
     row.zoom=z;
     const sample=await evaluate(pane,async()=>{
      const slider=document.querySelector('[data-look-field="horizontal"] input[type=range]')||
       [...document.querySelectorAll('#look-fields .slider-field')].find(l=>l.textContent.includes('水平位置')).querySelector('input[type=range]');
      slider.scrollIntoView({block:'center',behavior:'instant'});await new Promise(requestAnimationFrame);
      const r=slider.getBoundingClientRect(),x=r.left+r.width*.78,y=r.top+r.height/2;
      return {x,y,hit:document.elementFromPoint(x,y)===slider,before:slider.value,key:slider.closest('[data-look-field]').dataset.lookField};
     });
     const point={x:Math.round(sample.x*z),y:Math.round(sample.y*z)},ox=pb.x+point.x,oy=pb.y+point.y;
     const intercepted=owner.contentView.children.slice(owner.contentView.children.indexOf(page.view)+1).some(v=>{
      const r=v.getBounds();return v.getVisible()&&ox>=r.x&&ox<r.x+r.width&&oy>=r.y&&oy<r.y+r.height;
     });
     if(sample.hit&&!intercepted){
      pane.sendInputEvent({type:'mouseMove',...point});
      for(const type of ['mouseDown','mouseUp'])pane.sendInputEvent({type,...point,button:'left',clickCount:1});
      await pause(100);
     }
     const after=await evaluate(pane,key=>document.querySelector('[data-look-field="'+key+'"] input[type=range]').value,sample.key);
     row.click={...sample,intercepted,after};row.passed&&=sample.hit&&!intercepted&&after!==sample.before;
     // Restore the draft so the next window can hit the same track location.
     await evaluate(pane,({key,before})=>{
      const slider=document.querySelector('[data-look-field="'+key+'"] input[type=range]');
      slider.value=before;slider.dispatchEvent(new Event('input',{bubbles:true}));
     },sample);
    }
    results.push(row);
   }
  }
  if(placement==='detached'){
   await evaluate(pane,()=>document.getElementById('appearance-tab').click());
   if(zoom){
    await evaluate(pane,()=>{
     document.getElementById('look-tab-people').click();
     const slider=document.querySelector('[data-look-field="eyraAvatar"] input[type=range]');
     slider.value=140;slider.dispatchEvent(new Event('input',{bubbles:true}));
     document.getElementById('look-save').click();
    });
    const saved=await waitFor('resize current detached avatar after save',async()=>{
     const overlay=owner.contentView.children.find(v=>v.getVisible()&&v.webContents?.getURL().endsWith('/folded-overlay.html'));
     if(!overlay)return false;
     const g=await avatarGeometry(overlay);
     return g.matched&&g.size===140&&g;
    });
    results.at(-1).resaved=saved;
   }
   for(const [width,height] of [[1180,750],[460,480],[460,750]]){
    owner.setSize(width,height);await pause(350);
    await waitFor('always visible preview',()=>evaluate(pane,()=>document.getElementById('look-stage').checkVisibility()&&!document.querySelector('#appearance-settings summary')));
   }
  }
 }
 return results;
};
