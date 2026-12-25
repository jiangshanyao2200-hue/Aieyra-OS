// A queue is per checkout and Windows profile. The office need not be running.
// The executable, receipt and generated network are one publication.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';

const here=fileURLToPath(import.meta.url);
const workspace=path.resolve(path.dirname(here),'../..');
const profile=JSON.parse(fs.readFileSync(new URL('../Core/profile.json',import.meta.url),'utf8'));

export function queueFile(root=workspace,base=process.env.LOCALAPPDATA){
 if(!base||!path.isAbsolute(base)||profile.schema!==1)throw Error('无法确认本机研发资料目录');
 const id=createHash('sha256').update(fs.realpathSync.native(root).replaceAll('\\','/').toLowerCase()).digest('hex').slice(0,20);
 return path.join(base,profile.installation,profile.diagnostics,'link-build',id+'.sqlite3');
}
const schema='CREATE TABLE IF NOT EXISTS jobs (seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,pid INTEGER NOT NULL,kind TEXT NOT NULL,scene TEXT NOT NULL,queued INTEGER NOT NULL,started INTEGER,ended INTEGER,result TEXT)';
const fields='seq,kind,scene,queued,started,ended,result';
const alive=pid=>{
 if(!Number.isSafeInteger(pid)||pid<1)return false;
 try{process.kill(pid,0);return true;}catch(e){return e.code!=='ESRCH';}
};

function transaction(file,fn,{read=false,now=Date.now(),running=alive}={}){
 if(!read)fs.mkdirSync(path.dirname(file),{recursive:true});
 const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
 const db=new DatabaseSync(file,{readOnly:read,enableDoubleQuotedStringLiterals:false});
 try{
  db.exec('PRAGMA busy_timeout='+(read?'120':'5000'));
  if(read)return fn(db);
  db.exec(schema);
  db.exec('CREATE TABLE IF NOT EXISTS observations(seq INTEGER PRIMARY KEY, detail TEXT NOT NULL)');
  db.exec('BEGIN IMMEDIATE');
  for(const row of db.prepare('SELECT seq,pid FROM jobs WHERE ended IS NULL').all()){
   // Never evict a slow build. Only the death of its owning process frees it.
   if(!running(row.pid))db.prepare("UPDATE jobs SET ended=?,result='interrupted' WHERE seq=?").run(now,row.seq);
  }
  const result=fn(db);
  db.exec('COMMIT');
  return result;
 }finally{db.close();}
}

export function queueStatus(file=queueFile()){
 if(!fs.existsSync(file))return {state:'idle',jobs:[],recent:[]};
 return transaction(file,db=>{
  const rows=db.prepare('SELECT '+fields+',pid FROM jobs WHERE ended IS NULL ORDER BY seq').all();
  const jobs=rows.filter(r=>alive(r.pid)).map(({pid,...r})=>r);
  const recent=db.prepare('SELECT '+fields+' FROM jobs WHERE ended IS NOT NULL ORDER BY ended DESC,seq DESC LIMIT 4').all();
  if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='observations'").get()){
   const detail=db.prepare('SELECT detail FROM observations WHERE seq=?');
   for(const job of [...jobs,...recent]){
    const info=detail.get(job.seq);
    if(info)job.observation=JSON.parse(info.detail);
   }
  }
  return {state:jobs.length?'busy':'idle',jobs,recent};
 },{read:true});
}

export function enqueue(file,kind,scene='',pid=process.pid){
 if(!['build','replay'].includes(kind)||!alive(pid)||!/^[a-z0-9.-]{0,60}$/.test(scene))throw Error('无效的构建或回放请求');
 const ticket={file,pid,id:randomUUID(),kind,scene};
 transaction(file,db=>{
  ticket.seq=db.prepare('INSERT INTO jobs(id,pid,kind,scene,queued) VALUES(?,?,?,?,?)')
   .run(ticket.id,pid,kind,scene,Date.now()).lastInsertRowid;
  db.exec('DELETE FROM jobs WHERE ended IS NOT NULL AND seq NOT IN (SELECT seq FROM jobs WHERE ended IS NOT NULL ORDER BY seq DESC LIMIT 48)');
  db.exec('DELETE FROM observations WHERE seq NOT IN (SELECT seq FROM jobs)');
 });
 return ticket;
}

export function tryEnter(ticket,owner=ticket.pid){
 const acquired=transaction(ticket.file,db=>{
  const own=db.prepare('SELECT seq,kind,scene,started FROM jobs WHERE id=? AND pid=? AND ended IS NULL').get(ticket.id,ticket.pid);
  if(!own)throw Error('排队请求已失效');
  if(own.started)return ticket.pid===owner;
  // Readers in different scenes may overlap. A queued writer always goes
  // before later readers. Two copies of the same replay never run together.
  const prior=db.prepare("SELECT 1 FROM jobs WHERE ended IS NULL AND seq<? AND (kind='build' OR ?='build' OR scene=? OR seq IN (SELECT seq FROM observations WHERE json_extract(detail,'$.phase')='publishing')) LIMIT 1")
   .get(own.seq,own.kind,own.scene);
  if(prior)return false;
  if(!alive(owner))throw Error('本轮调用进程已退出');
  db.prepare('UPDATE jobs SET started=?,pid=? WHERE seq=?').run(Date.now(),owner,own.seq);
  return true;
 });
 if(acquired)ticket.pid=owner;
 return acquired;
}

export function leave({file,id,pid},result){
 if(!['passed','failed','expired','cancelled'].includes(result))throw Error('缺少本轮结果');
 return transaction(file,db=>db.prepare('UPDATE jobs SET result=?,ended=? WHERE id=? AND pid=? AND ended IS NULL')
  .run(result,Date.now(),id,pid).changes);
}

// The last overlapping replay publishes the batch under its existing ticket.
// Marking the finished readers and electing the publisher must be atomic.
export function recordReplay(ticket,detail){
 return transaction(ticket.file,db=>{
  const job=db.prepare("SELECT seq FROM jobs WHERE id=? AND pid=? AND kind='replay' AND started IS NOT NULL AND ended IS NULL")
   .get(ticket.id,ticket.pid);
  if(!job)throw Error('本回放已经离开队列');
  let phase=detail.phase;
  if(phase==='ready'){
   const other=db.prepare(`SELECT 1 FROM jobs j LEFT JOIN observations o USING(seq)
      WHERE j.seq<>? AND j.kind='replay' AND j.started IS NOT NULL AND j.ended IS NULL
      AND (o.seq IS NULL OR json_extract(o.detail,'$.phase') IN ('capturing','publishing')) LIMIT 1`).get(job.seq);
   phase=other?'collected':'publishing';
  }
  db.prepare('INSERT OR REPLACE INTO observations VALUES(?,?)').run(job.seq,JSON.stringify({...detail,phase}));
  if(phase==='published'){
   db.prepare(`UPDATE observations SET detail=json_set(detail,'$.phase','published','$.publishedAt',?)
    WHERE json_extract(detail,'$.phase')='collected' AND json_extract(detail,'$.build')=? AND json_extract(detail,'$.scenario')=?`)
     .run(detail.publishedAt,detail.build,detail.scenario);
  }
  return phase;
 });
}

export async function enter(kind,scene='',{file=queueFile(),pid=process.pid,signal}={}){
 // Until admission the waiting CLI owns the entry. Cancelling a queued
 // command must not leave the interactive PowerShell session in line.
 const ticket=enqueue(file,kind,scene);
 let announced=false;
 try{
  for(;;){
   signal?.throwIfAborted();
   if(!alive(pid))throw Error('本轮调用进程已退出');
   if(tryEnter(ticket,pid))return ticket;
   if(!announced){console.error('Link 正在排队，序号 #'+ticket.seq+'。当前构建或回放完成后继续。');announced=true;}
   await wait(750,undefined,{signal});
  }
 }catch(e){leave(ticket,'cancelled');throw e;}
}

export async function coordinatedReplay(scene,run){
 const ticket=await enter('replay',scene);
 let result='failed';
 try{
  const value=await run(ticket);
  if(value==='expired')result='expired';
  else if(!process.exitCode)result='passed';
  return value;
 }finally{leave(ticket,result);}
}

if(process.argv[1]&&path.resolve(process.argv[1])===here){
 const [op,value,result]=process.argv.slice(2);
 if(op==='build'){
  const pid=Number(value);
  if(pid!==process.ppid)throw Error('构建进程不匹配');
  const ticket=await enter('build','',{pid});
  console.log(ticket.id);
 }else if(op==='finish'){
  if(!leave({file:queueFile(),id:value,pid:process.ppid},result))throw Error('未找到本进程的构建记录');
 }else if(op==='status')console.log(JSON.stringify(queueStatus()));
 else throw Error('请选择 build、finish 或 status');
}
