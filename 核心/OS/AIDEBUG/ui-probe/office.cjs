'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {fileURLToPath}=require('node:url');
const {BrowserWindow}=require('electron');
const createSession=require('./session.cjs');
const {bounded}=require('../desktop-wire.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));

module.exports=async function({home,extensions,folder,report,save,config,core,officialAccount,handlers}){
 const privateRoot=path.dirname(path.dirname(config)),box=path.join(privateRoot,'ui-commands');
 if(path.resolve(process.env.AIEYRA_UI_COMMANDS||'.')!==box||!fs.statSync(box).isDirectory())throw Error('isolated UI command channel required');
 const emit=(file,value)=>{
  const temp=path.join(box,file+'.tmp');
  fs.writeFileSync(temp,JSON.stringify(value),'utf8');fs.renameSync(temp,path.join(box,file));
 };
 const owner=BrowserWindow.fromWebContents(home)||BrowserWindow.getAllWindows().find(w=>w.contentView.children.some(c=>c.webContents===home));
 owner.show();owner.focus();
 async function nativeHit(point){
  emit('hit.json',point);
  const answer=path.join(box,'hit-result.json'),until=Date.now()+3000;
  while(!fs.existsSync(answer)){if(Date.now()>until)throw Error('private desktop hit test timed out');await pause(10);}
  const row=JSON.parse(fs.readFileSync(answer,'utf8'));fs.unlinkSync(answer);return row;
 }
 let gpuSeq=0;
 async function gpuMemory(){
  const target=require('electron').app.getAppMetrics().find(row=>/^GPU$/i.test(row.type));
  if(!target||!Number.isInteger(target.pid))return {reason:'no GPU process on this renderer'};
  const answer=path.join(box,'gpu-result.json'),until=Date.now()+3800,seq=++gpuSeq;
  emit('gpu.json',{seq,pid:target.pid});
  while(Date.now()<until){
   if(fs.existsSync(answer)){
    const row=JSON.parse(fs.readFileSync(answer,'utf8'));fs.unlinkSync(answer);
    if(row.seq===seq)return row.data;
   }
   await pause(20);
  }
  return {reason:'GPU process counters unavailable within 3.8 s'};
 }
 const probe=createSession({home,extensions,folder,report,nativeHit});report.steps=[];
 const root=path.resolve(__dirname,'../../../..'),loaded=new Set();
 function add(file){
  if(!file)return;
  const relative=path.relative(root,file);
  if(relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||relative.split(path.sep).includes('node_modules')||
   !/[.](?:[cm]?js|html|css|json)$/i.test(file)||!fs.existsSync(file))return;
  loaded.add(file);
 }
 async function rememberResources(){
  for(const win of BrowserWindow.getAllWindows()){
   if(win.isDestroyed()||!win.isVisible())continue;
   const panes=[win.webContents,...win.contentView.children.map(view=>view.webContents).filter(Boolean)];
   for(const contents of new Set(panes)){
    if(contents.isDestroyed()||!contents.getURL().startsWith('file:'))continue;
    const resources=await bounded('loaded resources #'+contents.id,()=>contents.executeJavaScript(`(()=>{
     const files=new Set([location.href,...performance.getEntriesByType('resource').map(r=>r.name)]);
     function sheet(css){if(css.href)files.add(css.href);try{for(const rule of css.cssRules)if(rule.styleSheet)sheet(rule.styleSheet);}catch{}}
     for(const css of document.styleSheets)sheet(css);
     return [...files].filter(url=>url.startsWith('file:'));
    })()`),3000).catch(()=>[]);
    for(const url of resources)add(fileURLToPath(url));
   }
  }
  for(const file of Object.keys(require.cache))add(file);
  report.loadedSources=Object.fromEntries([...loaded].sort().map(file=>[
   path.relative(root,file).replaceAll(path.sep,'/'),createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  ]));
 }
 let idle=Date.now();
 try{
  emit('ready.json',{ready:true,folder,home:home.id});
  for(let n=1;;n++){
   const request=path.join(box,'request-'+n+'.json');
   while(!fs.existsSync(request)){
    if(Date.now()-idle>15*60000)throw Error('UI probe idle timeout');
    await pause(35);
   }
   const q=JSON.parse(fs.readFileSync(request,'utf8'));
   if(q.op==='end'){emit('reply-'+n+'.json',{ok:true});break;}
   let result;
   try{
    let value;
    if(q.op==='parity'){
     try{value=await require('./parity.cjs')({home,owner,extensions,folder,report,save,config,core,handlers,probe});}
     finally{await rememberResources();}
    }else if(q.op==='replay'){
     const impl=require('../../../../中枢/AIDEBUG/replays.cjs');
     const progress=(count,id)=>emit('progress-'+n+'-'+count+'.json',{id});
     try{value=await impl.run(q,{home,owner,extensions,folder,report,save,config,core,officialAccount,handlers,probe,rememberResources,progress,gpuMemory});}
     finally{await rememberResources();}
    }else value=await probe.command(q);
    result={ok:true,value};
   }catch(e){
    result={ok:false,error:e.message};
    report.failures.push({command:n,op:q.op,error:e.message});
   }
   report.steps.push({command:n,op:q.op,ok:result.ok});save();
   emit('reply-'+n+'.json',result);idle=Date.now();
  }
 }finally{await probe.close();save();}
};
