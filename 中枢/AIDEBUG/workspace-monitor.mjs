import fs from 'node:fs';
import path from 'node:path';
import {Worker} from 'node:worker_threads';
import {project,sources} from './project-sources.mjs';

export function readInWorker(options){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./hub.mjs',import.meta.url),{workerData:{...options,kind:'aieyra-workspace'},execArgv:[]});
  worker.once('message',resolve);
  worker.once('error',reject);
  worker.once('exit',code=>reject(Error('工作区读取失败（'+code+'）')));
 });
}
function stamp(file){
 const s=fs.statSync(file,{throwIfNoEntry:false});
 return s?[s.ino,s.size,s.mtimeMs,s.ctimeMs].join('/'):'-';
}
function watchSources(dirty,snapshotPath){
 const watchers=[];
 for(const dir of [...sources,'中枢/依赖']){
  try{
   const watcher=fs.watch(project(dir),{recursive:true,persistent:false},(_,name)=>{
    if(name&&/(^|[\\/])(?:node_modules|\.git|__pycache__|runtime-bundle|testdata|simulator)([\\/]|$)/.test(name))return;
    dirty();
   });
   watcher.on('error',()=>{watcher.close();dirty();});
   watchers.push(watcher);
  }catch{ /* The timed digest refresh also covers unavailable watches. */ }
 }
 try{
  const watcher=fs.watch(path.join(path.dirname(snapshotPath),'runs'),{recursive:true,persistent:false},(_,name)=>{
   if(!name||/(^|[\\/])identity\.json$/.test(name))dirty();
  });
  watcher.on('error',()=>{watcher.close();dirty();});
  watchers.push(watcher);
 }catch{ /* No replay directory before the first local observation. */ }
 return ()=>watchers.forEach(w=>w.close());
}

// Visible clients ask only for a revision. Filesystem notifications cause no
// reads until then. A single worker is shared across parallel IPC requests.
export function createWorkspaceMonitor(options,{scan=readInWorker,watch=watchSources,stat=stamp,now=Date.now}={}){
 let version=1,cache,active,signature,stop,checked=0,dirtyAt=0;
 function invalidate(){version++;dirtyAt=now();}
 function probe(){
  stop??=watch(invalidate,options.snapshotPath);
  const key=[options.snapshotPath,options.exe,options.exe+'.build.json'].map(stat).join('|');
  if(key!==signature||now()-checked>60000){signature=key;checked=now();invalidate();}
  return version;
 }
 async function read(){
  for(let i=0;i<3;i++){
   const revision=probe();
   if(cache?.status.workspace.revision===revision)return cache;
   if(!active)active=scan({...options,revision}).then(value=>{
    if(probe()===revision)cache=value;
   }).finally(()=>{active=null;});
   await active;
   if(cache?.status.workspace.revision===version)return cache;
  }
  throw Error('工程持续变更，稍后重试');
 }
 return {read,current(){return cache?.status.workspace.revision===probe()?cache:null;},revision(){
  const current=probe();
  return cache&&now()-dirtyAt<300?cache.status.workspace.revision:current;
 },close(){stop?.();stop=null;cache=null;invalidate();}};
}
