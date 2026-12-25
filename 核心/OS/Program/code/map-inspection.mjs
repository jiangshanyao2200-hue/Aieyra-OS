// AI-CHAIN: code.canvas -> lib.canvas | Shared Hub hover and anchored detail, no project writes. | partners | partners.navigation
import {bindBoardHover,bindInspectionDrag,createBoardReadout} from '../../../../中枢/AIDEBUG/board-observer.mjs';
import {attachPanelResize,expansionPlacement,keepInside} from '../../../../中枢/UI/spatial-domain.mjs';
import {inspectMap} from './project-map.mjs';

export function setupMapInspection(viewport,read,active,signal){
 const doc=viewport.ownerDocument,win=doc.defaultView;
 const add=(host,tag,cls,text)=>{
  const el=doc.createElement(tag);el.className=cls;
  if(text!=null)el.textContent=text;
  host.append(el);return el;
 };
 const preview=createBoardReadout(viewport),tip=viewport.querySelector('.hub-readout');
 const panel=add(viewport,'section','hub-node-detail code-detail');
 panel.hidden=true;panel.dataset.canvasInput='';panel.setAttribute('role','region');
 const head=add(panel,'header','hub-block-head');
 const name=add(head,'h2','hub-card-name'),close=add(head,'button','code-dismiss','×');
 close.type='button';close.setAttribute('aria-label','关闭详情');
 const scroll=add(panel,'div','hub-doc-view');scroll.tabIndex=0;
 const minHeight=160,area=()=>({width:viewport.clientWidth,height:viewport.clientHeight});
 let selected='',hot='',pinned=false,frame=0,signature='';
 const drag=bindInspectionDrag(panel,area,paint);
 const resize=attachPanelResize(panel,{label:'调整详情大小',
  limits:()=>({minWidth:240,minHeight,maxWidth:area().width-16,maxHeight:area().height-16}),
  apply:size=>{panel.style.width=size?size.width+'px':'';panel.style.height=size?size.height+'px':'';paint();}});
 const spot=el=>el?.closest?.('[data-inspect]');
 const target=key=>read()?.targets.get(key);
 const file=key=>target(key)?.dataset.file||'';
 const hover=bindBoardHover(viewport,{
  locate(el){
   const key=spot(el)?.dataset.inspect;
   if(active()&&!selected&&key&&!viewport.dataset.moving)return {key};
  },
  show({key}){
   const facts=target(key)&&inspectMap(read(),key);
   if(!facts||selected)return;
   hot=key;preview.show(facts);read().trace(file(key));paint();
  },
  hide(){hot='';preview.clear();read()?.trace(file(selected));}
 });
 const cancelFrame=()=>{if(frame){win.cancelAnimationFrame?.(frame);frame=0;}};
 signal?.addEventListener('abort',cancelFrame,{once:true});
 function schedule(){
  if((selected||hot)&&!frame)frame=win.requestAnimationFrame(()=>{frame=0;paint();});
 }
 function paint(){
  const source=target(selected||hot);
  if(!source||!active())return;
  const box=selected?panel:tip;
  const root=viewport.getBoundingClientRect();
  const v=area();
  if(!v.width||!v.height||!root.width||!root.height)return;
  const node=source.querySelector('.map-kind')||source;
  const r=node.getBoundingClientRect(),label=source.querySelector('.map-label')?.getBoundingClientRect();
  const sx=v.width/root.width||1,sy=v.height/root.height||1;
  const left=label?.width?Math.min(label.left,r.left):r.left;
  const right=label?.width?Math.max(label.right,r.right):r.right;
  const anchor={x:(left-root.left)*sx,y:(r.top-root.top)*sy,width:(right-left)*sx,height:r.height*sy};
  const bounds={x:12,y:12,width:v.width-24,height:v.height-24};
  const nav=viewport.parentElement.querySelector('.code-nav')?.getBoundingClientRect();
  const reserved=nav?[{x:(nav.left-root.left)*sx,y:(nav.top-root.top)*sy,width:nav.width*sx,height:nav.height*sy}]:[];
  // Keep the project and its two people readable together, including the stacked layout.
  const gap=15,peers=[],group=source.matches('.map-project,.map-step');
  if(group)for(const key of ['project','role:workspace','role:executor']){
   const peer=target(key);
   if(!peer||peer===source)continue;
   const rect=peer.getBoundingClientRect();
   peers.push({x:(rect.left-root.left)*sx,y:(rect.top-root.top)*sy,width:rect.width*sx,height:rect.height*sy});
  }
  const bottom=Math.max(anchor.y+anchor.height,...peers.map(p=>p.y+p.height));
  const room=Math.floor((reserved[0]?.y??v.height)-bottom-2*gap),fits=group&&room>=minHeight;
  if(fits)anchor.height=bottom-anchor.y;
  // An explicit resize or drag takes precedence over the initial fit above the toolbar.
  if(selected&&(!panel.dataset.placed||panel.style.height)){
   panel.style.maxHeight=fits&&room<490&&!panel.style.height?room+'px':'';
  }
  const size={width:box.offsetWidth,height:box.offsetHeight};
  const where=expansionPlacement(anchor,size,bounds,peers,{gap,reserved});
  const pos=keepInside(where,size,v,10);
  const result=box===panel?drag.constrain({left:pos.x,top:pos.y},size.width,size.height):{left:pos.x,top:pos.y};
  box.style.left=Math.round(result.left)+'px';box.style.top=Math.round(result.top)+'px';
 }
 function reset(focus=false){
  cancelFrame();
  const old=target(selected);
  hover.cancel();drag.reset();resize.cancel();
  old?.setAttribute('aria-expanded','false');
  selected='';signature='';pinned=false;panel.hidden=true;scroll.replaceChildren();
  read()?.trace('');if(focus)(old||viewport).focus({preventScroll:true});
 }
 function refresh(reused=false){
  if(reused&&hot&&!selected){
   const facts=target(hot)&&inspectMap(read(),hot);
   if(facts){preview.show(facts);read().trace(file(hot));schedule();return;}
  }
  hover.cancel();
  if(!selected)return;
  const source=target(selected),facts=source&&inspectMap(read(),selected);
  if(!facts){reset();return;}
  source.setAttribute('aria-expanded','true');
  read().trace(file(selected));
  const token=JSON.stringify([selected,facts.moments,facts.blocks,facts.name,facts.accent]);
  if(signature!==token){
   signature=token;
   panel.style.setProperty('--zone-ink',facts.accent);
   panel.setAttribute('aria-label',facts.name+' 详情');
   name.textContent=facts.name;
   const fragment=doc.createDocumentFragment(),metrics=add(fragment,'div','code-stats');
   for(const item of facts.moments){
    const group=add(metrics,'div','');
    add(group,'small','',item.label);add(group,'b','',item.value);
   }
   for(const block of facts.blocks){
    const area=add(fragment,'section','code-facts');
    add(area,'h3','',block.title);
    for(const [label,value,meta] of block.rows){
     const row=add(area,'div','code-fact');
     add(row,'span','',label);add(row,'strong','',value);
     if(meta)add(row,'small','',meta);
    }
   }
   const offset=pinned?scroll.scrollTop:0;
   scroll.replaceChildren(fragment);scroll.scrollTop=offset;
  }
  panel.hidden=false;pinned=true;paint();
 }
 function select(key,keyboard=false){
  if(!key||selected===key){reset(keyboard);return;}
  reset();selected=key;refresh();
  if(keyboard)scroll.focus({preventScroll:true});
 }
 close.onclick=()=>reset(true);
 viewport.addEventListener('click',e=>{
  if(!active()||e.defaultPrevented||panel.contains(e.target))return;
  select(spot(e.target)?.dataset.inspect);
 },{signal});
 win.addEventListener('keydown',e=>{
  if(!active()||e.defaultPrevented||e.isComposing)return;
  if(e.key==='Escape'&&selected&&!doc.querySelector('dialog:modal')&&!panel.hasAttribute('data-resizing')){
   e.preventDefault();e.stopImmediatePropagation();reset(true);return;
  }
  if(e.key!=='Enter'&&e.key!==' ')return;
  const node=spot(e.target);
  if(!node||!viewport.contains(node))return;
  e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)select(node.dataset.inspect,true);
 },{signal,capture:true});
 const observer=new win.ResizeObserver(schedule);
 observer.observe(viewport);
 signal.addEventListener('abort',()=>{observer.disconnect();win.cancelAnimationFrame(frame);reset();resize.destroy();panel.remove();tip.remove();},{once:true});
 return {refresh,reset,schedule,get selected(){return selected;}};
}
