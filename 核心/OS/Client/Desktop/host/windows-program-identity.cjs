'use strict';
const path=require('node:path');
const fs=require('node:fs');
const programs=require('../assets/programs/identity.json');
const root=path.resolve(__dirname,'../../..');
const edition=require('./edition.cjs').readRuntimeEdition({env:process.env,hostDir:__dirname});
const productName=edition.product;
const executable=path.join(root,'..','..',edition.exe);
const appIdPrefix=edition.appId;
const pixels=new Map();

function appId(id){
  id=programs[id]?.owner||id;
  return id==='home'?appIdPrefix:appIdPrefix+'.'+id[0].toUpperCase()+id.slice(1);
}

function programEntry(){return executable;}

// Grouping and relaunch follow the existing owner. The visible window keeps
// its page's mark, including when the page is attached or detached again.
function programIcon(id){
  if(!Object.hasOwn(programs,id))throw Error('Unknown program icon');
  return path.join(root,'Client/Desktop/assets/programs',(programs[id].icon||id)+'.ico');
}

function setProgramWindowIdentity(win,id,nativeImage){
  if(process.platform!=='win32'||!Object.hasOwn(programs,id))return;
  const iconPath=programIcon(id);
  id=programs[id].owner||id;
  const name=programs[id].name;
  if(!pixels.has(iconPath)){
    // Electron's image decoder accepts PNG; Windows Shell resolves the ICO.
    const ico=fs.readFileSync(iconPath);
    let largest=0,png;
    for(let i=0;i<ico.readUInt16LE(4);i++){
      const entry=6+i*16,size=ico[entry]||256;
      if(size<=largest)continue;
      largest=size;
      const start=ico.readUInt32LE(entry+12);
      png=ico.subarray(start,start+ico.readUInt32LE(entry+8));
    }
    pixels.set(iconPath,nativeImage.createFromBuffer(png));
  }
  win.setIcon(pixels.get(iconPath));
  const module=id==='center'||id==='hub'?'hub':['link','settings','browser','code','workspace','contacts','servers'].includes(id)?id:'';
  const linkLauncher=path.join(path.dirname(executable),'Aieyra Link.exe');
  const relaunch=module==='link'&&fs.existsSync(linkLauncher)?'"'+linkLauncher+'"':'"'+executable+'"'+(module?' -module '+module:'');
  win.setAppDetails({
    appId:appId(id),
    appIconPath:iconPath,
    appIconIndex:0,
    relaunchCommand:relaunch,
    relaunchDisplayName:id==='home'?productName:name,
  });
}
module.exports={appId,programEntry,programIcon,setProgramWindowIdentity};
