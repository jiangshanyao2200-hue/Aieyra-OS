'use strict';
// Run with the desktop Electron binary. Only synthetic conversations reach the real folded renderer.
const assert=require('node:assert/strict');
const {app,BrowserWindow,ipcMain,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {evaluate,waitFor}=require('../../../AIDEBUG/desktop-wire.cjs');
const profile=path.join(os.tmpdir(),'AieyraOS-portrait-replay');
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
const output=process.env.AIEYRA_PORTRAIT_EVIDENCE;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const rows=[{id:'answer',sender_id:'agent',kind:'body',text:'A short reply'}];
const identity={name:'Sera',role:'conversation',ring:'pulse',avatar:'',glyph:'S'};
function observe(){
 const get=s=>document.querySelector(s);
 const read=()=>{
  const d=document.body.dataset;
  const reader=get('.program-recent');
  const rect=reader.getBoundingClientRect();
  const faces=[];
  for(const [kind,selector] of [['mini','.chat-layer-avatar .role-ring'],['empty','.program-empty-identity > .role-ring'],['row','.chat-entry.eyra:not(.brief) .role-ring'],['legacy','#eyra-trigger']]){
   const node=get(selector);
   if(!node?.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
   const r=node.getBoundingClientRect();
   if(!r.width||!r.height)continue;
   faces.push({kind,x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),h:Math.round(r.height)});
  }
  const arrival=get('.pulsar-layer .pulsar-ring:last-child');
  const effect=arrival?.getAnimations()[0]?.effect;
  const delayed=!!effect&&effect.getComputedTiming().localTime<effect.getTiming().delay;
  return {revision:+d.frameRevision,state:d.chatTransition,open:d.chatExpanded==='true',display:getComputedStyle(reader).display,
   delayed,premature:delayed&&Number(getComputedStyle(arrival).opacity)>0,
   top:Math.round(rect.top),bottom:Math.round(rect.bottom),faces,entries:reader.querySelectorAll('.chat-entry').length,
   hasEmpty:!reader.querySelector('.program-empty-identity').hidden};
 };
 const frames=[];
 window.portraitTest={read,frames};
 function sample(){if(!get('.program-recent'))return;frames.push(read());requestAnimationFrame(sample);}
 sample();
}
// Use the actual page DOM and stylesheet order without starting Core or a user session.
async function checkPage(pane,home){
 await pane.loadFile(path.resolve(__dirname,'../ui/'+(home?'index':'conversation')+'.html'));
 return evaluate(pane,async home=>{
  const doc=document,by=id=>doc.getElementById(id);
  const {setupChatLayer}=await import('./layered-chat.mjs');
  const {createChatLayoutMotion}=await import('./chat-reading.mjs');
  const {createEmptyChatIdentity}=await import('../../../../../中枢/UI/role-identity.mjs');
  const {setupChatColumn}=await import('./chat-column.mjs');
  const {mountComposer}=await import('./composer-surface.mjs');
  const body=doc.body,root=by(home?'conversation':'conversation-scroll'),messages=by(home?'conversation-content':'conversation-messages');
  const identity={name:'Sera',role:'conversation',ring:'pulse',avatar:'',glyph:'S'};
  body.hidden=false;body.dataset.visible='true';body.style.setProperty('--eyra-avatar','92px');
  const bar=by('bottom-bar');
  if(home){
   const {mountEyraInstrument}=await import('./eyra-instrument.mjs');
   Object.assign(body.dataset,{view:'home',form:'chat',eyraPlacement:'chat',desktopPage:'home'});
   by('os-home').hidden=false;by('screen').hidden=false;bar.hidden=false;mountEyraInstrument();
   by('answer-stage').hidden=true;
  }
  mountComposer();
  const empty=home?null:createEmptyChatIdentity(doc);
  if(empty){messages.before(empty.node);empty.update(identity);}
  const live=home?by('eyra-trigger'):empty.node.querySelector('.role-ring');
  const layer=setupChatLayer({content:root,nodes:[root,bar],container:home?by('screen'):body,collapsible:home,initialOpen:true});
  const motion=createChatLayoutMotion(root);
  const column=setupChatColumn(messages,{getProfile:()=>({})});
  await doc.fonts.ready;
  // Match the fully presented composer before sending our first live turn.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const position=node=>{
   const box=root.getBoundingClientRect(),r=node.getBoundingClientRect();
   return {y:Math.round(r.top+r.height/2-box.top),height:Math.round(r.height),space:Math.round(box.height),over:root.scrollHeight-root.clientHeight};
  };
  const first=position(live);
  if(home){
   layer.set(false,{animate:false});
   layer.set(true);
   await new Promise(resolve=>setTimeout(resolve,440));
  }
  const reopened=position(live);
  const rows=Array.from({length:12},(_,i)=>({id:'row-'+i,from:'eyra',identity,text:'Short reply '+i}));
  if(home){by('emergence').hidden=true;root.classList.add('has-conversation');}
  else empty.update(null);
  const read=()=>position(messages.querySelector('.chat-entry.eyra .role-ring'));
  column.paint(rows.slice(0,1),{motion:false});
  const one=read(),before=motion.capture(),points=[];
  column.paint(rows.slice(0,2),{motion:false});
  motion.commit(before);
  const deadline=performance.now()+1800;
  do{
   const current=read();
   points.push(current.y-current.space+one.space);
   await new Promise(resolve=>requestAnimationFrame(resolve));
  }while(motion.active&&performance.now()<deadline);
  const two=read();
  if(home){root.dataset.working='true';body.dataset.form='work';body.dataset.eyraPlacement='work';}
  const working=read();
  column.paint(rows,{motion:false});root.scrollTop=0;
  const many=read();
  root.scrollTop=root.scrollHeight;
  const end=position(messages.lastElementChild.querySelector('.role-ring'));
  motion.close();column.close();layer.close();
  return {first,reopened,one,two,working,many,end,points,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
 },home);
}
// Replay native-sized frames on both sides of an imaginary parent viewport.
// Use the shared geometry and a shipped portrait, never a user's saved profile.
async function checkProgramPortrait(win,{send,settle,drain,snapshot}){
 const pane=win.webContents,avatar='data:image/png;base64,'+fs.readFileSync(path.resolve(__dirname,'../../../Theme/official/default/library/avatars/av-02.png')).toString('base64');
 const person={...identity,name:'Mira',glyph:'M',avatar},width=960,height=640,avatarSize=120,centre=(avatarSize+48)/2;
 const report={};
 const frame=async (side,{full=false,open=false,state='idle',label='',attention='',details=false,configured=true}={})=>{
  const {bounds,mini}=await evaluate(pane,async geometry=>{
   const {chatLayerBounds,chatCompactPlacement,chatMiniPosition}=await import('./layered-chat.mjs');
   const bounds=chatLayerBounds(geometry);
   return {bounds,mini:chatMiniPosition(chatCompactPlacement(geometry),bounds)};
  },{width,height,avatarSize,position:{x:side==='right'?1:0,y:1},full,details});
  if(!full&&!details){
   assert.deepEqual([bounds.width,bounds.height,mini.room],[avatarSize+48,avatarSize+48,0]);
  }
  // Pin the hidden, frameless window on integral device pixels. Resizing about
  // a centred origin at 150% DPI otherwise grows Chromium's viewport by 2px.
  win.setBounds({x:0,y:0,width:bounds.width,height:bounds.height});
  await send(open,{program:'workspace',task_id:'mira',identity:person,name:person.name,configured,profile:{chatLayout:{eyraAvatar:84}},
   active:state==='tool',chat_attention:attention,label,layout:{width,scale:1},viewportHeight:height,mini_position:mini,ringSize:avatarSize,
   instrument:{data:{name:person.name,state,role:person.role,effect:'map'},avatar,avatarHidden:false,label:person.name}});
  return bounds;
 };
 const compact=async (side,key,options={})=>{
  const bounds=await frame(side,options);
  const last=await settle();
  assert.deepEqual(last.faces.map(f=>f.kind),['mini'],key);
  const v=await evaluate(pane,async()=>{
   const button=document.querySelector('.chat-layer-mini .chat-layer-avatar');
   const ring=button.querySelector(':scope > .role-ring'),face=ring.querySelector('img.role-face');
   await face?.decode();
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const visible=node=>!!node?.checkVisibility({opacityProperty:true,visibilityProperty:true});
   const r=ring.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   return {x,y,size:r.width,viewport:[innerWidth,innerHeight],hit:button.contains(document.elementFromPoint(x,y)),
    face:visible(face)&&face.naturalWidth>0&&face.getBoundingClientRect().width>75,
    halo:visible(ring.querySelector('.halo'))&&ring.dataset.haloLive==='true',state:ring.dataset.state,tool:ring.dataset.toolMark,
    description:button.getAttribute('aria-description'),attention:button.dataset.attention||'',badge:getComputedStyle(button,'::after').content,
    caption:visible(document.querySelector('.chat-layer-details')),side:button.parentNode.dataset.captionSide,
    background:getComputedStyle(button).backgroundColor};
  });
  report[key]={bounds,...v};
  const info=key+' '+JSON.stringify(report[key]);
  assert.deepEqual(v.viewport,[bounds.width,bounds.height],info);
  assert.ok(v.face&&v.halo&&v.hit&&Math.abs(v.size-avatarSize)<1,info);
  assert.equal(v.background,'rgba(0, 0, 0, 0)',info);
  assert.ok(Math.abs(bounds.x+v.x-(side==='right'?width-centre:centre))<=1&&Math.abs(bounds.y+v.y-(height-centre))<=1,info);
  assert.equal(v.caption,!!options.details,info);
  if(options.details)assert.equal(v.side,side==='left'?'right':'left',info);
  assert.equal(v.attention,options.attention||'',info);
  if(options.attention){
   const decision=options.attention==='decision';
   assert.equal(v.badge,decision?'"?"':'"!"',info);
   assert.match(v.description,decision?/回复/:/问题|失败/,info);
  }else{
   assert.equal(v.badge,'none',info);
   assert.equal(v.description,options.details?null:options.label||null,info);
  }
  if(options.state==='tool')assert.deepEqual([v.state,v.tool],['tool','map'],info);
  else assert.equal(v.state,options.state||'idle',info);
  assert.equal(win.isVisible(),false);
  await snapshot(key);
 };
 const tool={state:'tool',label:'正在查看项目'};
 await compact('left','idle-left',{configured:false});
 await compact('left','tool-left',tool);
 await compact('left','work-left',{...tool,details:true});
 await compact('right','work-right',{...tool,details:true});
 await compact('right','decision-right',{state:'waiting_user',attention:'decision'});
 await compact('right','failure-right',{state:'error',attention:'failure'});
 await compact('right','idle-right');
 await drain();
 await frame('right',{full:true,open:true});
 await wait(110);await snapshot('mira-opening');
 const open=await settle();
 assert.deepEqual(open.faces.map(f=>f.kind),['empty']);
 await snapshot('mira-expanded');
 await frame('right',{full:true});
 await wait(110);await snapshot('mira-closing');
 const closed=await settle();
 assert.deepEqual(closed.faces.map(f=>f.kind),['mini']);
 assert.ok(Math.abs(closed.faces[0].x-(width-centre))<=1);
 await compact('right','refolded-right');
 const frames=await drain();
 assert.ok(frames.every(f=>f.faces.length<=1&&!f.premature),'overlapping portraits in Program transition');
 if(output)fs.writeFileSync(path.join(output,'program-portrait.json'),JSON.stringify({report,frames}));
 console.log('Program portraits',Object.keys(report).length,'states,',frames.length,'transition frames');
}
async function run(){
 const errors=[],win=new BrowserWindow({width:1060,height:740,useContentSize:true,show:false,frame:false,transparent:true,webPreferences:{
  preload:path.resolve(__dirname,'../host/folded-preload.cjs'),sandbox:true,contextIsolation:true,backgroundThrottling:false,offscreen:true
 }});
 const pane=win.webContents;
 assert.ok(pane.isOffscreen()&&!win.isVisible());
 session.defaultSession.webRequest.onBeforeRequest((d,done)=>done({cancel:/^https?:/.test(d.url)||/\/(host\/entry|ui\/conversation)\.mjs$/.test(d.url)}));
 pane.on('console-message',e=>{if(e.level==='error')errors.push([e.message.slice(0,190),e.sourceId,e.lineNumber]);});
 let revision=0,transition=0,opened=false,ack=0,entries=[],release;
 const deferred=()=>new Promise(resolve=>{release=()=>{release=null;resolve({entries});};});
 const history=new Set();
 ipcMain.handle('ui:tip',()=>null);
 ipcMain.handle('folded:action',()=>({ok:true}));
 ipcMain.handle('folded:painted',(_,v)=>{ack=v.revision;return {ok:true};});
 ipcMain.handle('folded:read',(_,p)=>{
  if(p.action==='chat_material')return {ok:true,values:{},defaults:{veil:.18,blur:12}};
  return p.action==='chat_page'&&history.has(p.task_id)?deferred():{entries};
 });
 const send=async (open,patch={})=>{
  if(opened!==open)transition++;
  const closing=opened&&!open;
  opened=open;
  const [width,height]=win.getContentSize();
  pane.send('folded:frame',{program:'settings',layered:true,expanded:open,layer_closing:closing,layer_transition:transition,
   frame_revision:++revision,surfaceWidth:width,surfaceHeight:height,surfaceScale:1,task_id:'empty',core_epoch:'test',
   identity,configured:true,ready:true,input:open||closing,mini_position:{x:16,bottom:16},compact:true,ringSize:100,
   messages:[],receipts:[],body:'',name:'Sera',profile:{},layout:{width,scale:1},viewportHeight:height,composerHeight:48,
   instrument:{data:{name:'Sera',state:'idle',role:'conversation'},avatar:'',avatarHidden:true,glyph:'S',label:'Sera'},...patch});
  for(let i=0;ack!==revision&&i<160&&!errors.length;i++)await wait(10);
  assert.equal(ack,revision,JSON.stringify(errors));
 };
 const read=()=>evaluate(pane,()=>window.portraitTest.read());
 const settle=()=>waitFor('portrait settled',async()=>{const v=await read();return v.state==='idle'&&v.revision===revision&&v;},3500);
 const drain=()=>evaluate(pane,()=>window.portraitTest.frames.splice(0));
 const snapshot=async label=>{
  if(!output)return;
  const image=await pane.capturePage({x:0,y:0,width:win.getContentSize()[0],height:win.getContentSize()[1]},{stayHidden:true});
  fs.writeFileSync(path.join(output,label+'.png'),image.toPNG());
 };
 const samples={};
 const record=async label=>{
  const last=await settle();await wait(40);
  const values=await drain();samples[label]=values;
  const live=values.filter(x=>x.faces.length>0),ys=live.flatMap(f=>f.faces.map(a=>a.y));
  console.log(label,values.length,JSON.stringify({min:Math.min(...ys),duplicates:live.filter(x=>x.faces.length>1).length,block:live.filter(x=>x.display==='block').length}));
  return last;
 };
 try{
  if(output)fs.mkdirSync(output,{recursive:true});
  await win.loadFile(path.resolve(__dirname,'../ui/folded-overlay.html'));
  await send(false);
  pane.send('folded:visibility',{visible:true});
  await evaluate(pane,observe);
  await wait(70);await drain();
  await send(true);
  await wait(125);await snapshot('opening');
  const empty=await record('empty');
  await snapshot('empty');
  await send(false);
  await wait(110);await snapshot('closing');
  await record('close');
  await send(false);await send(true);await wait(92);await send(false);await wait(84);await send(true);
  await record('reverse');
  await send(false,{task_id:'slow'});await settle();await drain();
  entries=rows;history.add('slow');
  await send(true,{task_id:'slow'});
  await waitFor('delayed history',()=>!!release,1500);
  await wait(165);const waiting=await read();release();
  await wait(550);
  const restored=await record('history');
  await snapshot('history');
  await send(false,{task_id:'slow'});await settle();await drain();
  await send(true,{task_id:'slow'});await wait(95);await send(false,{task_id:'slow'});await wait(100);await send(true,{task_id:'slow'});
  await record('reverseHistory');
  await send(false,{task_id:'first'});await settle();await drain();
  entries=[];
  await send(true,{task_id:'first'});
  await wait(110);
  await send(true,{task_id:'first',messages:[{id:'first-reply',identity,from:'eyra',text:'Arrived during flight'}]});
  const firstReply=await record('firstReply');
  assert.deepEqual(firstReply.faces.map(f=>f.kind),['row']);
  win.setContentSize(586,520);
  await send(false,{task_id:'narrow',program:'link',reduced:true});await settle();await drain();
  entries=[];
  await send(true,{task_id:'narrow',program:'link',reduced:true});
  const narrow=await record('narrow');
  await send(true,{task_id:'narrow',program:'link',reduced:true,messages:[{id:'short',identity,from:'eyra',text:'New reply'}]});
  const live=await record('live');
  await send(false,{task_id:'narrow',program:'link',reduced:true});
  await record('compact');
  // A delayed response from a previous program must never regain a portrait.
  history.add('old');
  await send(true,{task_id:'old',program:'settings'});
  await waitFor('previous program',()=>!!release,1500);
  await send(true,{task_id:'fresh',program:'workspace',ready:false});
  entries=rows;release();await wait(70);
  const switched=await record('switch');
  assert.equal(switched.entries,0);
  assert.deepEqual(switched.faces.map(f=>f.kind),['empty']);
  entries=[];
  await checkProgramPortrait(win,{send,settle,drain,snapshot});
  win.setContentSize(1060,740);
  for(const home of [true,false]){
   const result=await checkPage(pane,home);
   const {first,reopened,one,two,working,many,end,points,reduced}=result;
   const label=home?'home':'contacts';
   if(output)fs.writeFileSync(path.join(output,label+'.json'),JSON.stringify(result));
   console.log(label,'first',first.y,'one',one.y,'two',two.y,'moving',new Set(points).size);
   for(const v of [first,reopened,one,end])assert.ok(v.y>v.space*.65&&v.y+v.height/2<=v.space+1,JSON.stringify(v));
   // The composer reserve can settle between measurements. Compare to its own edge.
   assert.ok(Math.abs((first.space-first.y)-(reopened.space-reopened.y))<2&&one.y>two.y+one.height*.75);
   assert.ok(Math.abs(two.y-working.y)<2&&many.over>0&&many.y>=many.height/2);
   const endY=two.y-two.space+one.space;
   assert.ok(reduced||points.some(y=>y>endY+2&&y<one.y-2),JSON.stringify(points));
   assert.ok(points.every((y,i)=>y>=endY-2&&y<=(points[i-1]??one.y)+2),JSON.stringify(points));
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(empty.faces.map(f=>f.kind),['empty']);
  assert.deepEqual(restored.faces.map(f=>f.kind),['row']);
  assert.deepEqual(narrow.faces.map(f=>f.kind),['empty']);
  assert.deepEqual(live.faces.map(f=>f.kind),['row']);
  assert.ok(Math.abs(narrow.faces[0].x-live.faces[0].x)<=1&&Math.abs(narrow.faces[0].y-live.faces[0].y)<=1);
  for(const [label,frames] of Object.entries(samples)){
   assert.ok(frames.length>0,label);
   for(const f of frames){
    assert.ok(!f.premature,label+' showed the arrival ring before its delay');
    assert.ok(f.faces.length<=1,label+' has duplicate portraits '+JSON.stringify(f));
    assert.notEqual(f.display,'block',label+' changed reading layout');
    if(f.faces.length)assert.ok(f.faces[0].y>=f.bottom*.6,label+' flashed above the reader '+JSON.stringify(f));
   }
  }
  assert.deepEqual(waiting.faces.map(f=>f.kind),['mini']);
 }finally{
  if(output)fs.writeFileSync(path.join(output,'frames.json'),JSON.stringify(samples));
  win.destroy();
 }
}
app.whenReady().then(run).then(()=>app.exit(0),e=>{console.error(e);app.exit(1);});
