const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setImmediate}=require('node:timers/promises');
const {EventEmitter}=require('node:events');
const {createSurfaceMenu}=require('../host/surface-menu.cjs');

function fixture(t){
 let handle,popup,frame;
 const contents=()=>Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,getZoomFactor:()=>1.25,setZoomFactor(){},setWindowOpenHandler(){},
  setBackgroundThrottling(){},send(_,data){if(data.items?.length)frame=data;},
  async loadURL(url){this.mainFrame={url};},
 });
 const child=contents(),owner=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isFocused:()=>true,webContents:contents(),contentView:{children:[{webContents:child}]},
  getContentBounds:()=>({x:25,y:25,width:1200,height:800}),
 });
 const electron={
  BrowserWindow:class extends EventEmitter{
   constructor(){super();popup=this;this.webContents=contents();}
   hide(){}destroy(){}setBounds(){}isDestroyed(){return false;}isFocused(){return false;}
  },
  ipcMain:{handle(_,fn){handle=fn;},removeHandler(){}},
  screen:{getCursorScreenPoint:()=>({x:0,y:0}),getDisplayMatching:()=>({workArea:{x:0,y:0,width:1920,height:1080}})},
 };
 const menu=createSurfaceMenu({electron,win:owner,offscreen:true});
 t.after(()=>menu.close());
 function open(request_id){
  const pending=menu.open({request_id,x:10,y:50,anchor:{x:600,y:0,width:24,height:40},
   items:[{id:'read:notice'}],rows:[],attachment:{kind:'topbar',width:400,maxHeight:450}});
  const sender=popup.webContents;
  if(!frame)sender.emit('did-finish-load');
  const command=(action,options)=>handle({sender,senderFrame:sender.mainFrame},
   {id:frame.id,revision:frame.revision,action,...options});
  assert.ok(command('size',{width:400,height:300}).ok);
  assert.ok(command('painted').ok);
  return pending;
 }
 const press=(x=760,wc=owner.webContents,type='mouseDown')=>wc.emit('before-mouse-event',{},{type,x,y:20,button:'left'});
 return {open,menu,owner,child,press,blur:()=>popup.emit('blur')};
}

test('a native blur and the owning button press are one toggle at fractional zoom',async t=>{
 const {open,menu,owner,press,blur}=fixture(t);
 for(const order of ['blur-first','press-first']){
  let settled=false;
  const pending=open(order).then(()=>{settled=true;});
  if(order==='blur-first')blur();
  press();
  if(order==='press-first')blur();
  press(760,owner.webContents,'mouseUp');
  menu.dismiss('old',owner);
  menu.dismiss(order,{});
  await setImmediate();
  assert.equal(settled,false);
  menu.dismiss(order,owner);
  await pending;
  assert.equal(settled,true);
  assert.equal(owner.webContents.listenerCount('before-mouse-event'),0);
 }
});

test('adjacent buttons, page clicks, dragged releases, and outside blur still dismiss the native menu',async t=>{
 const {open,press,blur,child}=fixture(t);
 for(const [i,act] of [()=>press(780),()=>press(760,child),()=>{press();press(740,undefined,'mouseUp');},blur].entries()){
  let settled=false;
  open('menu-'+i).then(()=>{settled=true;});
  act();
  await setImmediate();
  assert.equal(settled,true);
 }
});
