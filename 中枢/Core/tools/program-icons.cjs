'use strict';
// Run with the bundled Electron. The renderer is offscreen and reads only these
// vectors. There is no desktop capture and no dependency on an image editor.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'../../..');
const assets=path.join(root,'核心/OS/Client/Desktop/assets');
const legacy=path.join(root,'核心/OS/Program/official/link/product/desktop');
const sizes=[16,20,24,32,40,48,64,96,128,256];

// All distances use the OS mark's 256-unit grid. Preserve its open centre,
// 20-unit weight, external margin and continuous circular silhouette.
const marks={
 link:'<path d="M122 98l13-13a25 25 0 0 1 35 35l-13 13M134 158l-13 13a25 25 0 0 1-35-35l13-13M109 147l38-38"/>',
 center:'<path d="M69 130h28l17-44 29 84 16-40h28"/>',
 browser:'<path d="M170 86l-25 59-59 25 25-59z" fill="currentColor" stroke-width="7"/><circle cx="128" cy="128" r="10" fill="#292d34" stroke="none"/>',
 settings:'<path d="M80 101h12m33 0h51M80 155h51m33 0h12"/><circle cx="108" cy="101" r="16"/><circle cx="148" cy="155" r="16"/>',
 code:'<path d="m101 99-31 29 31 29m54-58 31 29-31 29m-17-74-20 90"/>',
 coding:'<path d="M82 94l34 34-34 34m52-1h42"/>',
 workspace:'<rect x="80" y="81" width="96" height="94" rx="19"/><path d="M115 81v94m0-55h61"/>',
 servers:'<path d="M85 98h86m-86 30h86m-86 30h86"/>',
 contacts:'<circle cx="111" cy="107" r="22"/><path d="M71 165c2-34 78-34 80 0M152 86a22 22 0 0 1 0 42m14 15c11 4 17 11 18 22"/>',
 operations:'<path d="M88 158v-24m40 24V88m40 70v-45"/>'
};

function vector(id,size){
 const small=size<=24;
 let mark=marks[id];
 if(small){
  if(id==='contacts')mark='<circle cx="128" cy="103" r="25" fill="currentColor" stroke="none"/><path d="M76 169c12-42 92-42 104 0"/>';
  if(id==='code')mark='<path d="m104 94-34 34 34 34m48-68 34 34-34 34"/>';
  if(id==='workspace')mark='<rect x="80" y="81" width="96" height="94" rx="16"/><path d="M119 81v94"/>';
  if(id==='link')mark='<path d="M122 98l12-12a25 25 0 0 1 36 36l-12 12m-24 24-12 12a25 25 0 0 1-36-36l12-12m14 22 32-32"/>';
  if(id==='settings')mark='<path d="M86 103h84M86 153h84"/><circle cx="110" cy="103" r="20" fill="currentColor" stroke="none"/><circle cx="146" cy="153" r="20" fill="currentColor" stroke="none"/>';
  if(id==='browser')mark='<path d="M167 89l-25 53-53 25 25-53z" fill="currentColor" stroke-width="7"/>';
 }
 const weight=size<=20?19:size<=32?17:15;
 const ring=size===16?22:20;
 const group=(color,extra)=>'<g color="'+color+'" stroke="currentColor"><circle cx="128" cy="128" r="92" stroke-width="'+(ring+extra)+'"/><g stroke-width="'+(weight+extra)+'">'+mark+'</g></g>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 256 256" fill="none" stroke-linejoin="round" stroke-linecap="round">'+
        '<circle cx="128" cy="128" r="103" fill="#171b23" fill-opacity=".82"/>'+
        '<g opacity=".48">'+group('#121721',Math.max(3,256/size*1.05))+'</g>'+group('#f4f4f4',0)+'</svg>';
}

function pack(images){
 const header=Buffer.alloc(6+16*images.length);
 header.writeUInt16LE(1,2);
 header.writeUInt16LE(images.length,4);
 let cursor=header.length;
 images.forEach((image,i)=>{
  const at=6+16*i;
  header[at]=header[at+1]=sizes[i]%256;
  header.writeUInt16LE(1,at+4);
  header.writeUInt16LE(32,at+6);
  header.writeUInt32LE(image.length,at+8);
  header.writeUInt32LE(cursor,at+12);
  cursor+=image.length;
 });
 return Buffer.concat([header,...images]);
}

async function render(sources){
 const images=[];
 for(const [id,variants] of Object.entries(sources)){
  const pngs=[];
  for(const source of variants){
   const img=new Image();
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
   await img.decode();
   const canvas=document.createElement('canvas');
   canvas.width=img.width;canvas.height=img.height;
   canvas.getContext('2d').drawImage(img,0,0);
   pngs.push(canvas.toDataURL().split(',')[1]);
  }
  images.push({id,pngs});
 }
 const sheet=document.createElement('canvas');
 sheet.width=images.length*120;sheet.height=352;
 const ctx=sheet.getContext('2d');
 for(const [row,bg] of ['#20232a','#eef1f6'].entries()){
  const top=row*176;
  ctx.fillStyle=bg;ctx.fillRect(0,top,sheet.width,176);
  for(const [i,{id,pngs}] of images.entries()){
   const x=60+i*120;
   for(const [idx,cx,cy] of [[7,x,54],[0,x-31,120],[2,x,120],[3,x+35,120]]){
    const image=new Image();
    image.src='data:image/png;base64,'+pngs[idx];await image.decode();
    ctx.drawImage(image,cx-image.width/2,top+cy-image.height/2);
   }
   ctx.font='14px Segoe UI';ctx.textAlign='center';ctx.fillStyle=row?'#383c43':'#e6e9ef';
   ctx.fillText(id,x,top+159);
  }
 }
 return {images,sheet:sheet.toDataURL().split(',')[1]};
}

if(process.type==='browser'){
 const {app,BrowserWindow}=require('electron');
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-program-icons-'));
 app.setPath('userData',scratch);
 app.disableHardwareAcceleration();
 app.whenReady().then(async()=>{
  let window=null;
  try{
   window=new BrowserWindow({show:false,webPreferences:{offscreen:true,sandbox:true,nodeIntegration:false,contextIsolation:true}});
   await window.loadURL('about:blank');
   const targets=process.argv.slice(2).filter(id=>Object.hasOwn(marks,id));
   const sources=Object.fromEntries((targets.length?targets:Object.keys(marks)).map(k=>[k,sizes.map(s=>vector(k,s))]));
   const data=await window.webContents.executeJavaScript('('+render.toString()+')('+JSON.stringify(sources)+')');
   for(const {id,pngs} of data.images){
    const images=pngs.map(b=>Buffer.from(b,'base64'));
    const ico=pack(images);
    fs.writeFileSync(path.join(assets,'programs',id+'.ico'),ico);
    if(id==='link'){
     fs.writeFileSync(path.join(assets,'link.ico'),ico);
     for(const base of ['link-mark','icon']){
      fs.writeFileSync(path.join(legacy,base+'.ico'),ico);
      fs.writeFileSync(path.join(legacy,base+'.png'),images.at(-1));
     }
    }
   }
   if(process.env.AIEYRA_ICON_PREVIEW)fs.writeFileSync(process.env.AIEYRA_ICON_PREVIEW,Buffer.from(data.sheet,'base64'));
   window.destroy();window=null;
   try{fs.rmSync(scratch,{recursive:true,force:true});}catch{}
   app.exit(0);
  }catch(error){
   try{window?.destroy();}catch{}
   try{fs.rmSync(scratch,{recursive:true,force:true});}catch{}
   console.error(error);app.exit(1);
  }
 });
}
module.exports={sizes,vector,marks,pack};
