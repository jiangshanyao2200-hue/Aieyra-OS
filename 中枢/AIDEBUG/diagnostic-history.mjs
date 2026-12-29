// A record is an observed failed assertion or a new isolated recheck.
// A read, a silent period or a normal desktop signal cannot resolve it.
import fs from 'node:fs';
import path from 'node:path';

const schema='aieyra.hub.repair-history/1';
const maxRows=2048, maxBytes=512*1024;
const validBuild=id=>typeof id==='string'&&/^[a-f0-9]{32}$/i.test(id);
const validId=id=>typeof id==='string'&&/^[a-z][a-z0-9.-]{1,95}$/.test(id);
const known=(graph,id)=>validId(id)&&Object.hasOwn(graph?.checks||{},id)&&!!graph.checks[id]?.scene;
const plain=(p,dir=false)=>{
 const s=fs.lstatSync(p,{throwIfNoEntry:false});
 if(s&&(s.isSymbolicLink()||!(dir?s.isDirectory():s.isFile()&&s.nlink===1&&s.size<=maxBytes)))
  throw Error('复验记录位置或容量异常');
 return !!s;
};

function location(profileDir,write=false){
 if(!profileDir||!path.isAbsolute(profileDir))throw Error('需要本机资料目录');
 const dir=path.join(profileDir,'center');
 for(const p of [profileDir,dir]){
  if(!plain(p,true)&&write){fs.mkdirSync(p,{recursive:true});plain(p,true);}
 }
 return path.join(dir,'repair-history.json');
}

function load(file){
 if(!plain(file))return [];
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 if(data?.schema!==schema||!Array.isArray(data.rows)||data.rows.length>maxRows)throw Error('复验记录格式异常');
 return data.rows.map(({id,build,at,state})=>{
  if(!validId(id)||!validBuild(build)||!Number.isSafeInteger(at)||at<=0||!['failed','verified'].includes(state))
   throw Error('复验记录内容异常');
  return {id,build,at,state};
 });
}

function failures(graph,rows,buildId,now){
 if(!validBuild(buildId))return [];
 return rows.filter(r=>known(graph,r.id)&&graph.checks[r.id].scene===r.scene&&
  r.basis==='isolated-window'&&r.status==='fail'&&r.observedState==='fail'&&!!r.run&&
  Date.parse(r.finished)>0&&Date.parse(r.finished)<=now)
  .map(r=>({id:r.id,build:buildId,at:Date.parse(r.finished),state:'failed'}));
}
const key=r=>[r.id,r.build,r.at].join('/');

export function recordHistory({profileDir,graph,buildId,rows=[],verified=[],now=Date.now()}){
 if(!validBuild(buildId))throw Error('未确认构建，不能登记复验');
 const passed=new Set(verified);
 const incoming=failures(graph,rows,buildId,now);
 for(const r of rows)if(passed.has(r.id)&&known(graph,r.id)&&graph.checks[r.id].scene===r.scene&&
  r.basis==='isolated-window'&&r.status==='pass'&&r.observedState==='pass'&&r.run&&
  Date.parse(r.finished)>0&&Date.parse(r.finished)<=now)
  incoming.push({id:r.id,build:buildId,at:Date.parse(r.finished),state:'verified'});
 if(!incoming.length)return {added:0};
 const file=location(profileDir,true),temp=file+'.pending';
 // Exclusive creation serializes readers of the old generation who intend to write.
 // An interrupted writer leaves the last committed generation readable.
 let owned=false;
 try{
  const fd=fs.openSync(temp,'wx',0o600);
  owned=true;
  let added=0;
  try{
   const prev=load(file),map=new Map(prev.map(r=>[key(r),r]));
   for(const row of incoming){
    const old=map.get(key(row));
    if(old&&old.state!==row.state)throw Error('同一回执状态冲突');
    if(!old){map.set(key(row),row);added++;}
   }
   if(!added)return {added};
   const rows=[...map.values()].sort((a,b)=>a.at-b.at).slice(-maxRows);
   const body=JSON.stringify({schema,rows});
   if(Buffer.byteLength(body)>maxBytes)throw Error('复验记录超出限额');
   fs.writeFileSync(fd,body);fs.fsyncSync(fd);
  }finally{fs.closeSync(fd);}
  fs.renameSync(temp,file);
  owned=false;
  return {added};
 }finally{if(owned)fs.rmSync(temp,{force:true});}
}

export function diagnosticHistory({profileDir,graph,buildId,rows=[],now=Date.now(),limit=8}={}){
 const scope='仅比较相同检查编号的实测失败和独立复验。历史成功不能代替当前构建的实测。';
 const empty={schema,state:'unavailable',entries:0,items:[],scope};
 let saved;
 try{saved=load(location(profileDir));}catch{return empty;}
 if(saved.some(r=>r.at>now))return empty;
 const events=new Map(saved.filter(r=>known(graph,r.id)).map(r=>[key(r),r]));
 const current=failures(graph,rows,buildId,now);
 for(const row of current)events.set(key(row),row);
 const groups=new Map();
 for(const r of [...events.values()].sort((a,b)=>a.at-b.at)){
  let group=groups.get(r.id);
  if(!group){
   group={id:r.id,scene:graph.checks[r.id].scene,failures:0,recurrences:0,lastFailure:null,lastVerified:null};
   groups.set(r.id,group);
  }
  if(r.state==='failed'){
   if(group.lastVerified&&group.lastVerified>group.lastFailure&&group.lastVerified<r.at)group.recurrences++;
   group.failures++;
   group.lastFailure=r.at;
  }else group.lastVerified=r.at;
  group.at=r.at;
  group.sameBuild=r.build===buildId;
 }
 const live=new Set(current.map(r=>r.id));
 const items=[...groups.values()].filter(r=>r.failures).map(r=>({...r,
  state:live.has(r.id)?'failing':r.lastVerified>r.lastFailure?'rechecked':'unconfirmed',
 })).sort((a,b)=>Number(live.has(b.id))-Number(live.has(a.id))||b.at-a.at);
 return {schema,state:events.size?'available':'empty',entries:saved.length,
  incidents:items.length,recurring:items.filter(r=>r.recurrences).length,items:items.slice(0,limit),scope};
}
