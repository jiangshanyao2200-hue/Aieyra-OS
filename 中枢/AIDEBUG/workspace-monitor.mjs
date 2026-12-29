import fs from 'node:fs';
import path from 'node:path';
import {Worker} from 'node:worker_threads';
import {project,sources} from './project-sources.mjs';

export function readInWorker(options){
 const timeoutMs=Number.isFinite(options?.timeoutMs)&&options.timeoutMs>0?options.timeoutMs:30000;
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./hub.mjs',import.meta.url),{workerData:{...options,kind:'aieyra-workspace'},execArgv:[]});
  let settled=false;
  const done=(fn,val)=>{
   if(settled)return;
   settled=true;
   clearTimeout(timer);
   void worker.terminate();
   fn(val);
  };
  const timer=setTimeout(()=>{
   void worker.terminate();
   done(reject,Error('工作区读取超时'));
  },timeoutMs);
  timer.unref?.();
  worker.once('message',msg=>done(resolve,msg));
  worker.once('error',err=>done(reject,err));
  worker.once('exit',code=>done(reject,Error('工作区读取失败（'+code+'）')));
 });
}
function stamp(file){
 const s=fs.statSync(file,{throwIfNoEntry:false});
 return s?[s.ino,s.size,s.mtimeMs,s.ctimeMs].join('/'):'-';
}
function watchSources(dirty,snapshotPath,onDrop){
 const watchers=[];
 let closed=false;
 const drop=()=>{if(!closed){closed=true;for(const w of watchers){try{w.close();}catch{}}watchers.length=0;onDrop?.();}};
 for(const dir of [...sources,'中枢/依赖']){
  try{
   const watcher=fs.watch(project(dir),{recursive:true,persistent:false},(_,name)=>{
    if(name&&/(^|[\\/])(?:node_modules|\.git|__pycache__|runtime-bundle|testdata|simulator)([\\/]|$)/.test(name))return;
    dirty();
   });
   watcher.on('error',()=>{drop();dirty();});
   watchers.push(watcher);
  }catch{ /* The timed digest refresh also covers unavailable watches. */ }
 }
 let runsWatched=false;
 const runsDir=path.join(path.dirname(snapshotPath),'runs');
 const ensureRunsWatch=()=>{
  if(closed||runsWatched)return;
  try{
   const watcher=fs.watch(runsDir,{recursive:true,persistent:false},(_,name)=>{
    if(!name||/(^|[\\/])identity\.json$/.test(name))dirty();
   });
   watcher.on('error',()=>{
    try{watcher.close();}catch{}
    const idx=watchers.indexOf(watcher);
    if(idx>=0)watchers.splice(idx,1);
    runsWatched=false;
    dirty();
   });
   watchers.push(watcher);
   runsWatched=true;
  }catch{ /* No replay directory before the first local observation. */ }
 };
 ensureRunsWatch();
 const stop=()=>{closed=true;for(const w of watchers){try{w.close();}catch{}}watchers.length=0;};
 stop.ensureRunsWatch=ensureRunsWatch;
 return stop;
}

// Visible clients ask only for a revision. Filesystem notifications cause no
// reads until then. A single worker is shared across parallel IPC requests.
export function createWorkspaceMonitor(options,{scan=readInWorker,watch=watchSources,stat=stamp,now=Date.now}={}){
 let version=1,cache,active,signature,stop,checked=0,dirtyAt=0,closed=false;
 function invalidate(){version++;dirtyAt=now();}
 function probe(){
  if(closed)return version;
  stop??=watch(invalidate,options.snapshotPath,()=>{stop=null;});
  stop?.ensureRunsWatch?.();
  const key=[options.snapshotPath,options.exe,options.exe+'.build.json'].map(stat).join('|');
  if(key!==signature||now()-checked>60000){signature=key;checked=now();invalidate();}
  return version;
 }
 async function read(){
  for(let i=0;i<3;i++){
   if(closed)return null;
   const revision=probe();
   if(cache?.status.workspace.revision===revision)return cache;
   if(!active)active=scan({...options,revision}).then(value=>{
    if(!closed&&probe()===revision)cache=value;
   }).finally(()=>{active=null;});
   await active;
   if(closed)return null;
   if(cache?.status.workspace.revision===version)return cache;
  }
  throw Error('工程持续变更，稍后重试');
 }
 return {read,current(){return !closed&&cache?.status.workspace.revision===probe()?cache:null;},revision(){
  const current=probe();
  return !closed&&cache&&now()-dirtyAt<300?cache.status.workspace.revision:current;
 },close(){if(closed)return;closed=true;stop?.();stop=null;cache=null;invalidate();}};
}
