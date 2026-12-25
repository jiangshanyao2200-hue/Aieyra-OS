'use strict';
// Noninteractive drag feedback. No bridge or API is exposed to the document.
const {ipcRenderer}=require('electron');
let start=18;
ipcRenderer.on('module-drag:frame',(_event,{art,size,reduced,level,drop})=>{
 if(drop){document.body.classList.add('drop');return;}
 const icon=document.querySelector('img');
 if(!icon)return;
 if(art){
  start=size;
  document.body.classList.toggle('reduced',reduced);
  icon.classList.toggle('face',art.startsWith('data:image/png;'));
  icon.src=art;
 }
 const end=Math.min(38,start*1.8),t=level/100;
 document.body.style.setProperty('--reveal',String(t*t*(3-2*t)));
 document.body.classList.toggle('detached',level===100);
 icon.style.setProperty('--scale',String((start+(end-start)*t*(2-t))/60));
 icon.classList.toggle('ready',level===100);
});
