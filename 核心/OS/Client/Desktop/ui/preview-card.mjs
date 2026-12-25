// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: previewCardData; renderPreviewCard
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/preview-card.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Only bounded, locally captured bitmap data enters the common tooltip window.
export function previewCardData(value){
 if(!value||typeof value!=='object')return null;
 const title=String(value.title||'程序预览').slice(0,120),state=String(value.state||'').slice(0,120);
 const url=typeof value.url==='string'&&value.url.length<=4*1024*1024&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(value.url)?value.url:'';
 const module=['home','hub','browser','settings','servers','control','market'].includes(value.module)?value.module:'';
 const width=Number(value.width),height=Number(value.height);
 const geometry=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0&&width<=32768&&height<=32768?{width,height}:{width:16,height:10};
 return {title,state,url,...geometry,...(module?{module}:{})};
}
export function renderPreviewCard(host,value){
 const data=previewCardData(value),doc=host.ownerDocument;
 if(!data)return;
 // Polling a bitmap updates the same nodes. Replacing the image every time
 // discards its decoded frame and visibly flashes while the new one decodes.
 const owner=data.module||'home';
 let image=host.dataset.module===owner?host.querySelector('img'):null;
 host.setAttribute('aria-label',data.title+'预览');host.dataset.module=owner;
 if(!image){
   // Use the same CSS frame for the placeholder and the next decoded image.
   image=doc.createElement('img');image.alt='';host.replaceChildren(image);
   const canvas=doc.createElement('canvas');canvas.width=320;canvas.height=180;
   const c=canvas.getContext('2d');c.fillStyle='#191d23';c.fillRect(0,0,320,180);c.fillStyle='#303843';c.fillRect(0,0,320,16);
   if(data.module==='settings'){c.fillRect(9,26,56,144);for(let y=30;y<150;y+=30){c.fillStyle='#4a5767';c.fillRect(78,y,46,5);c.fillStyle='#343d49';c.fillRect(143,y-4,149,14);}}
   else if(data.module==='hub'){c.strokeStyle='#5e819a';for(let i=0;i<9;i++){const x=155+93*Math.cos(i*2*Math.PI/9),y=100+54*Math.sin(i*2*Math.PI/9);c.beginPath();c.moveTo(155,100);c.lineTo(x,y);c.stroke();c.beginPath();c.arc(x,y,4,0,2*Math.PI);c.fillStyle='#a3c5d6';c.fill();}}
   else{c.fillStyle='#485563';c.beginPath();c.arc(48,64,13,0,Math.PI*2);c.fill();c.fillRect(73,58,74,5);c.fillRect(73,71,137,4);c.fillRect(38,148,244,13);}
   image.src=canvas.toDataURL();image.dataset.frame='default';
 }
 if(!data.url||image.getAttribute('src')===data.url){delete image.dataset.pending;return;}
 if(image.dataset.pending===data.url)return;
 image.dataset.pending=data.url;const pending=doc.createElement('img');pending.src=data.url;
 const apply=()=>{if(image.dataset.pending===data.url){image.src=data.url;image.dataset.frame='captured';delete image.dataset.pending;}};
 if(pending.decode)void pending.decode().then(apply,()=>{if(image.dataset.pending===data.url)delete image.dataset.pending;});else apply();
}
