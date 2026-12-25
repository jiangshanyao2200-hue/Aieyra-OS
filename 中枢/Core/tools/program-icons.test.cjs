'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..');
const desktop=path.join(root,'核心/OS/Client/Desktop');
const legacy=path.join(root,'核心/OS/Program/official/link/product/desktop');
const {appId,programIcon,setProgramWindowIdentity}=require(path.join(desktop,'host/windows-program-identity.cjs'));
const {marks,sizes}=require('./program-icons.cjs');
const identities=require(path.join(desktop,'assets/programs/identity.json'));
const read=id=>fs.readFileSync(programIcon(id));
function group(ico){
 assert.equal(ico.readUInt32LE(0),65536);
 const frames=[];
 for(let i=0;i<ico.readUInt16LE(4);i++){
  const p=6+i*16,n=ico[p]||256,at=ico.readUInt32LE(p+12),end=at+ico.readUInt32LE(p+8);
  assert.equal(ico[p+1]||256,n);assert.equal(ico.readUInt16LE(p+6),32);
  assert.ok(end<=ico.length);
  const png=ico.subarray(at,end);
  assert.equal(png.readUInt32BE(0),0x89504e47);
  assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);
  frames.push({n,png});
 }
 return frames;
}
test('OS and all registered program symbols have real multiscale Windows assets',()=>{
 const ids=Object.keys(marks);
 for(const id of Object.keys(identities)){
  assert.ok(fs.existsSync(programIcon(id)),id);
  if(id!=='home')assert.ok(ids.includes(identities[id].icon||id));
 }
 for(const row of require(path.join(desktop,'host/module-catalog.json'))){
  if(row.detachable!==false)assert.ok(identities[row.id]);
 }
 for(const id of ids)assert.deepEqual(group(read(id)).map(f=>f.n),sizes,id);
 assert.deepEqual(read('home'),fs.readFileSync(path.join(desktop,'assets/os.ico')));
 assert.equal(programIcon('hub'),programIcon('center'));
 assert.equal(new Set(ids.map(id=>read(id).toString('base64'))).size,ids.length);
});
test('Link standalone, native launcher and shared host use one mark',()=>{
 const ico=read('link'),png=group(ico).at(-1).png;
 assert.deepEqual(ico,fs.readFileSync(path.join(desktop,'assets/link.ico')));
 for(const key of ['icon','link-mark']){
  assert.deepEqual(ico,fs.readFileSync(path.join(legacy,key+'.ico')));
  assert.deepEqual(png,fs.readFileSync(path.join(legacy,key+'.png')));
 }
 for(const file of ['中枢/Core/cmd/aieyra-link/resource_windows_amd64.syso',...(process.env.AIEYRA_CHECK_LINK_EXE?['Aieyra Link.exe']:[])]){
  const binary=fs.readFileSync(path.join(root,file));
  for(const image of group(ico))assert.ok(binary.includes(image.png),file+' '+image.n);
 }
});
test('native window and taskbar use the same mark through group changes',{skip:process.platform!=='win32'},()=>{
 for(const id of ['link','servers','link','settings','hub','browser','coding','code','workspace','contacts','home']){
  const host={setIcon(icon){this.icon=icon;},setAppDetails(value){this.value=value;}};
  setProgramWindowIdentity(host,id,{createFromBuffer:data=>data});
  assert.deepEqual(host.icon,group(read(id)).at(-1).png,id);
  assert.equal(host.value.appIconPath,programIcon(id));
  assert.equal(host.value.appId,appId(id));
  if(['contacts','workspace','code','coding'].includes(id)){
   assert.ok(host.value.relaunchCommand.endsWith(' -module '+(id==='coding'?'code':id)));
   assert.notEqual(host.value.appId,appId('home'));
  }
  if(id==='hub')assert.match(host.value.relaunchCommand,/-module hub$/);
 }
});
