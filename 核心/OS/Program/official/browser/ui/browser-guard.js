'use strict';
import {mountProgramIcon} from '../../../../Client/Desktop/ui/program-icons.mjs';
// Keep the handoff barrier, but leave the page beside the icon interactive.
const button=document.querySelector('.program-icon-button'),api=window.aieyraBrowserIcon;
const readout=button.querySelector('.program-readout'),compass=button.querySelector('.compass');
mountProgramIcon(compass,'browser');
let expanded,motion,fade;
function place(open,reduced){
 if(expanded===open)return;
 const changed=expanded!==undefined&&expanded!==open;
 const from=getComputedStyle(compass).transform;
 const opacity=readout.hidden?'0':getComputedStyle(readout).opacity;
 expanded=open;motion?.cancel();fade?.cancel();
 button.dataset.folded=String(!open);readout.hidden=false;
 if(!changed||reduced||matchMedia('(prefers-reduced-motion:reduce)').matches){
  readout.hidden=open;return;
 }
 // Start at the last painted position on reversal. The icon shrinks at
 // the floating badge first, then moves into its slot in the toolbar.
 const end=getComputedStyle(compass).transform;
 const middle='translate(11px, 10px) scale(1)';
 const ease='cubic-bezier(.2,.68,.28,1)';
 motion=compass.animate([{transform:from,easing:'cubic-bezier(.34,.12,.32,1)'},{transform:middle,offset:open?.4:.58,easing:ease},{transform:end}],
  {duration:open?260:285});
 const own=fade=readout.animate([{opacity},{opacity:open?0:1}],
  {duration:open?130:175,delay:open||opacity!=='0'?0:90,fill:'backwards',easing:'ease-out'});
 own.onfinish=()=>{if(own===fade)readout.hidden=open;};
}
document.addEventListener('pointerdown',()=>{if(button.hidden)window.aieyraTakeover();});
button.onclick=()=>api.open();
button.onkeydown=event=>{
 if(event.key==='Escape'&&button.getAttribute('aria-expanded')==='true'){event.preventDefault();api.open();}
};
api.onState(state=>{
 document.documentElement.lang=state.language||'zh-CN';
 button.hidden=!state.icon;
 if(readout.textContent!==state.status)readout.textContent=state.status;
 button.dataset.darkPage=String(!!state.darkPage);
 button.dataset.owner=state.owner||'idle';
 place(!!state.expanded,!!state.reduced);
 button.title=state.expanded?state.label:state.label+'\n'+state.description;
 button.setAttribute('aria-label',state.label);
 button.setAttribute('aria-expanded',String(state.expanded));
 button.setAttribute('aria-description',[state.description,state.status].filter(Boolean).join(' · '));
 document.body.classList.toggle('reduce-motion',state.reduced);
 for(const [key,value] of Object.entries(state.variables||{}))document.body.style.setProperty(key,value);
});
api.onFocus(()=>button.focus({preventScroll:true}));
