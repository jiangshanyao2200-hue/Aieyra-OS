'use strict';
// Runs only inside the browser's isolated main-frame world. Draw the host's
// dispatched positions, never attach page input listeners or read form data.
function mountPointer({label,reduced}){
 globalThis.__aieyraPointer?.remove();
 const host=document.createElement('div');
 host.setAttribute('aria-hidden','true');
 const style={all:'initial',position:'fixed',left:'0',top:'0',width:'0',height:'0',overflow:'visible',
  display:'block',visibility:'visible','pointer-events':'none','z-index':'2147483647',isolation:'isolate'};
 for(const [key,value] of Object.entries(style))host.style.setProperty(key,value,'important');
 const shadow=host.attachShadow({mode:'closed'});
 const add=(parent,css)=>{
  const node=document.createElement('div');
  node.style.cssText='all:initial;display:block;position:absolute;pointer-events:none;box-sizing:border-box;'+css;
  parent.appendChild(node);return node;
 };
 const still=reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const cursor=add(shadow,'left:0;top:0;opacity:0;will-change:transform');
 const arrow=add(cursor,'left:-2px;top:-2px;width:21px;height:25px;transform-origin:2px 2px;filter:drop-shadow(0 2px 2px #06162580)');
 const shape='clip-path:polygon(0 0,100% 59%,60% 62%,78% 91%,57% 100%,40% 70%,9% 96%);';
 add(arrow,shape+'inset:0;background:white');
 add(arrow,shape+'left:2px;top:3px;width:14px;height:19px;background:#0d635b');
 const tag=add(cursor,'border-radius:10px 10px 10px 3px;border:1px solid #baffef70;background:#10473ff5;color:white;white-space:nowrap;font:600 11px/18px "Segoe UI","Microsoft YaHei",sans-serif;padding:1px 8px;box-shadow:0 2px 7px #02192440;');
 tag.textContent='Navi  ·  '+label;
 let timer;
 function remove(){
  clearTimeout(timer);host.remove();
  if(globalThis.__aieyraPointer?.remove===remove)delete globalThis.__aieyraPointer;
 }
 function show(x,y,phase,buttons){
  if(!host.isConnected)return false;
  const tx=Math.max(0,Math.min(innerWidth-1,x)),ty=Math.max(0,Math.min(innerHeight-1,y));
  cursor.style.opacity='1';cursor.style.transform='translate3d('+tx+'px,'+ty+'px,0)';
  arrow.style.transform=buttons?'scale(.82)':'none';
  const w=tag.offsetWidth;
  tag.style.left=(tx+w+20>innerWidth?-w-8:15)+'px';
  tag.style.top=(ty+49>innerHeight?-29:20)+'px';
  if(phase==='mousePressed'){
   const pulse=add(shadow,'width:32px;height:32px;border-radius:50%;background:#34deae50;border:2px solid #0c947a;box-shadow:0 0 0 2px white;');
   pulse.style.left=tx-16+'px';pulse.style.top=ty-16+'px';
   if(still)setTimeout(()=>pulse.remove(),180);
   else pulse.animate([{transform:'scale(.42)',opacity:1},{transform:'scale(1)',opacity:.94,offset:.36},
    {transform:'scale(1.5)',opacity:0}],{duration:550,easing:'ease-out',fill:'forwards'}).onfinish=()=>pulse.remove();
  }
  clearTimeout(timer);timer=setTimeout(()=>{
   if(still)remove();
   else host.animate([{opacity:1},{opacity:0}],{duration:175,fill:'forwards'}).onfinish=remove;
  },1000);
  return true;
 }
 document.documentElement.appendChild(host);
 globalThis.__aieyraPointer={show,remove};
 timer=setTimeout(remove,1600);
 return {width:innerWidth,height:innerHeight,still};
}
module.exports={mountPointer};
