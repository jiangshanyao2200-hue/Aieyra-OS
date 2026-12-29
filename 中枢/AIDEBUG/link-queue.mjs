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

function assertSafeQueuePath(raw,label='队列路径'){
 if(typeof raw!=='string'||!raw.trim()||/[\x00-\x1f\x7f]/.test(raw)||/^(?:[\\/]{2}|[\\/]\?\?(?:[\\/]|$))/.test(raw)||raw.replaceAll('\\','/').split('/').includes('..')||!path.isAbsolute(raw)){
  throw Error(`无法确认有效的${label}`);
 }
}

function assertOrdinaryQueueFile(file,{createDir=false}={}){
 assertSafeQueuePath(file,'本机队列数据库路径');
 const resolved=path.resolve(file);
 const dir=path.dirname(resolved);
 const ancestors=[];
 for(let cur=dir;;cur=path.dirname(cur)){
  ancestors.push(cur);
  if(path.dirname(cur)===cur)break;
 }
 for(let i=ancestors.length-1;i>=0;i--){
  const st=fs.lstatSync(ancestors[i],{bigint:true,throwIfNoEntry:false});
  if(!st)break;
  if(st.isSymbolicLink()||!st.isDirectory())throw Error('本机队列目录不能经过符号链接');
 }
 if(createDir){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const dirStat=fs.lstatSync(dir,{bigint:true});
  if(dirStat.isSymbolicLink()||!dirStat.isDirectory())throw Error('本机队列目录不能经过符号链接');
 }
 for(const target of [resolved,resolved+'-wal',resolved+'-shm',resolved+'-journal']){
  const st=fs.lstatSync(target,{bigint:true,throwIfNoEntry:false});
  if(st&&(st.isSymbolicLink()||!st.isFile()||st.nlink>1n))throw Error('本机队列数据库或其辅助文件不能为链接或非普通文件');
 }
 return resolved;
}

export function queueFile(root=workspace,base=process.env.LOCALAPPDATA){
 if(!base||profile.schema!==1)throw Error('无法确认本机研发资料目录');
 assertSafeQueuePath(base,'本机研发资料目录');
 const id=createHash('sha256').update(fs.realpathSync.native(root).replaceAll('\\','/').toLowerCase()).digest('hex').slice(0,20);
 return path.join(base,profile.installation,profile.diagnostics,'link-build',id+'.sqlite3');
}
const schema='CREATE TABLE IF NOT EXISTS jobs (seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,pid INTEGER NOT NULL,kind TEXT NOT NULL,scene TEXT NOT NULL,queued INTEGER NOT NULL,started INTEGER,ended INTEGER,result TEXT)';
const fields='seq,kind,scene,queued,started,ended,result';
const alive=pid=>{
 if(!Number.isSafeInteger(pid)||pid<1)return false;
 try{process.kill(pid,0);return true;}catch(e){return e.code!=='ESRCH';}
};

function releaseBoundCollected(db,seq){
 db.prepare(`UPDATE observations SET detail=json_remove(detail,'$.publisherSeq')
  WHERE seq<>? AND json_extract(detail,'$.phase')='collected'
  AND json_extract(detail,'$.publisherSeq')=?`).run(seq,seq);
}

function transaction(file,fn,{read=false,now=Date.now(),running=alive}={}){
 const safeFile=assertOrdinaryQueueFile(file,{createDir:!read});
 const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
 const db=new DatabaseSync(safeFile,{readOnly:read,enableDoubleQuotedStringLiterals:false});
 try{
  db.exec('PRAGMA busy_timeout='+(read?'120':'5000'));
  if(read){
   db.exec('BEGIN');
   try{
    const result=fn(db);
    db.exec('COMMIT');
    return result;
   }catch(err){
    try{db.exec('ROLLBACK');}catch{}
    throw err;
   }
  }
  db.exec(schema);
  db.exec('CREATE TABLE IF NOT EXISTS observations(seq INTEGER PRIMARY KEY, detail TEXT NOT NULL)');
  db.exec('BEGIN IMMEDIATE');
  try{
   for(const row of db.prepare('SELECT seq,pid FROM jobs WHERE ended IS NULL').all()){
    // Never evict a slow build. Only the death of its owning process frees it.
    if(!running(row.pid)){
     db.prepare("UPDATE jobs SET ended=?,result='interrupted' WHERE seq=?").run(now,row.seq);
     db.prepare(`UPDATE observations SET detail=json_set(detail,'$.phase','interrupted')
      WHERE seq=? AND json_extract(detail,'$.phase') IN ('capturing','publishing')`).run(row.seq);
     releaseBoundCollected(db,row.seq);
    }
   }
   const result=fn(db);
   db.exec('COMMIT');
   return result;
  }catch(err){
   try{db.exec('ROLLBACK');}catch{}
   throw err;
  }
 }finally{db.close();}
}

export function queueStatus(file=queueFile()){
 const safeFile=assertOrdinaryQueueFile(file,{createDir:false});
 if(!fs.existsSync(safeFile))return {state:'idle',jobs:[],recent:[]};
 return transaction(safeFile,db=>{
  const rows=db.prepare('SELECT '+fields+',pid FROM jobs WHERE ended IS NULL ORDER BY seq').all();
  const jobs=rows.filter(r=>alive(r.pid)).map(({pid,...r})=>r);
  const recent=db.prepare('SELECT '+fields+' FROM jobs WHERE ended IS NOT NULL ORDER BY ended DESC,seq DESC LIMIT 4').all();
  if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='observations'").get()){
   const detail=db.prepare('SELECT detail FROM observations WHERE seq=?');
   for(const job of [...jobs,...recent]){
    const info=detail.get(job.seq);
    if(info){
     try{job.observation=JSON.parse(info.detail);}
     catch{job.observation={corrupt:true};}
    }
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
  // before later readers. Two copies of the same replay never run together,
  // and no replay enters while any live replay is publishing shared snapshots.
  const prior=db.prepare("SELECT 1 FROM jobs WHERE ended IS NULL AND ((seq<? AND (kind='build' OR ?='build' OR scene=?)) OR (seq<>? AND seq IN (SELECT seq FROM observations WHERE json_extract(detail,'$.phase')='publishing'))) LIMIT 1")
   .get(own.seq,own.kind,own.scene,own.seq);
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
 return transaction(file,db=>{
  const row=db.prepare('SELECT seq FROM jobs WHERE id=? AND pid=? AND ended IS NULL').get(id,pid);
  if(!row)return 0;
  const changes=db.prepare('UPDATE jobs SET result=?,ended=? WHERE seq=? AND ended IS NULL')
   .run(result,Date.now(),row.seq).changes;
  if(changes>0)releaseBoundCollected(db,row.seq);
  return changes;
 });
}

// The last overlapping replay publishes the batch under its existing ticket.
// Marking the finished readers and electing the publisher must be atomic.
export function recordReplay(ticket,detail){
 return transaction(ticket.file,db=>{
  const job=db.prepare("SELECT seq FROM jobs WHERE id=? AND pid=? AND kind='replay' AND started IS NOT NULL AND ended IS NULL")
   .get(ticket.id,ticket.pid);
  if(!job)throw Error('本回放已经离开队列');
  const build=detail.build??null,scenario=detail.scenario??null;
  let phase=detail.phase;
  if(phase==='ready'){
   // Only defer to peers still capturing; an already-publishing peer has frozen
   // its batch and will not include evidence completed after it started collect().
   const capturing=db.prepare(`SELECT 1 FROM jobs j JOIN observations o USING(seq)
      WHERE j.seq<>? AND j.kind='replay' AND j.started IS NOT NULL AND j.ended IS NULL
      AND json_extract(o.detail,'$.phase')='capturing'
      AND json_extract(o.detail,'$.build') IS ? AND json_extract(o.detail,'$.scenario') IS ? LIMIT 1`)
     .get(job.seq,build,scenario);
   phase=capturing?'collected':'publishing';
  }
  db.prepare('INSERT OR REPLACE INTO observations VALUES(?,?)').run(job.seq,JSON.stringify({...detail,phase}));
  if(phase==='publishing'){
   // Freeze and bind currently collected rows to this exact publisher so later
   // completions are never falsely marked published when this publisher finishes.
   db.prepare(`UPDATE observations SET detail=json_set(detail,'$.publisherSeq',?)
    WHERE seq<>? AND json_extract(detail,'$.phase')='collected'
    AND json_extract(detail,'$.publisherSeq') IS NULL
    AND json_extract(detail,'$.build') IS ? AND json_extract(detail,'$.scenario') IS ?`)
     .run(job.seq,job.seq,build,scenario);
  }else if(phase==='published'){
   db.prepare(`UPDATE observations SET detail=json_set(detail,'$.phase','published','$.publishedAt',?)
    WHERE json_extract(detail,'$.phase')='collected'
    AND json_extract(detail,'$.publisherSeq')=?
    AND json_extract(detail,'$.build') IS ? AND json_extract(detail,'$.scenario') IS ?`)
     .run(detail.publishedAt,job.seq,build,scenario);
  }else if(phase==='expired'||phase==='failed'){
   const other=db.prepare(`SELECT 1 FROM jobs j JOIN observations o USING(seq)
      WHERE j.seq<>? AND j.kind='replay' AND j.started IS NOT NULL AND j.ended IS NULL
      AND json_extract(o.detail,'$.phase') IN ('capturing','publishing')
      AND json_extract(o.detail,'$.build') IS ? AND json_extract(o.detail,'$.scenario') IS ? LIMIT 1`)
     .get(job.seq,build,scenario);
   if(!other){
    db.prepare(`UPDATE observations SET detail=json_set(detail,'$.phase',?)
     WHERE seq<>? AND json_extract(detail,'$.phase')='collected'
     AND (json_extract(detail,'$.publisherSeq')=? OR json_extract(detail,'$.publisherSeq') IS NULL)
     AND json_extract(detail,'$.build') IS ? AND json_extract(detail,'$.scenario') IS ?`)
      .run(phase,job.seq,job.seq,build,scenario);
   }else{
    // Release rows bound to this failed/expired publisher so a live peer can adopt them.
    db.prepare(`UPDATE observations SET detail=json_remove(detail,'$.publisherSeq')
     WHERE seq<>? AND json_extract(detail,'$.phase')='collected'
     AND json_extract(detail,'$.publisherSeq')=?`)
      .run(job.seq,job.seq);
   }
  }
  return phase;
 });
}

export function claimOrphanedCollected(ticket,detail){
 return transaction(ticket.file,db=>{
  const job=db.prepare("SELECT seq FROM jobs WHERE id=? AND pid=? AND kind='replay' AND started IS NOT NULL AND ended IS NULL")
   .get(ticket.id,ticket.pid);
  if(!job)return false;
  const build=detail.build??null,scenario=detail.scenario??null;
  const other=db.prepare(`SELECT 1 FROM jobs j JOIN observations o USING(seq)
    WHERE j.seq<>? AND j.kind='replay' AND j.started IS NOT NULL AND j.ended IS NULL
    AND (json_extract(o.detail,'$.phase')='publishing'
      OR (json_extract(o.detail,'$.phase')='capturing'
          AND json_extract(o.detail,'$.build') IS ? AND json_extract(o.detail,'$.scenario') IS ?)) LIMIT 1`)
   .get(job.seq,build,scenario);
  if(other)return false;
  const collected=db.prepare(`SELECT 1 FROM observations
    WHERE seq<>? AND json_extract(detail,'$.phase')='collected'
    AND json_extract(detail,'$.publisherSeq') IS NULL
    AND json_extract(detail,'$.build') IS ? AND json_extract(detail,'$.scenario') IS ? LIMIT 1`)
   .get(job.seq,build,scenario);
  if(!collected)return false;
  db.prepare('INSERT OR REPLACE INTO observations VALUES(?,?)').run(job.seq,JSON.stringify({...detail,phase:'publishing'}));
  db.prepare(`UPDATE observations SET detail=json_set(detail,'$.publisherSeq',?)
    WHERE seq<>? AND json_extract(detail,'$.phase')='collected'
    AND json_extract(detail,'$.publisherSeq') IS NULL
    AND json_extract(detail,'$.build') IS ? AND json_extract(detail,'$.scenario') IS ?`)
   .run(job.seq,job.seq,build,scenario);
  return true;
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
