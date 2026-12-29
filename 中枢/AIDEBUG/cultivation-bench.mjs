// Optional CLI-only public lookup. No model, agent, version, project or token
// ever goes on the wire. No arbitrary endpoints, provider APIs or code loading.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {cultivationFile} from './cultivation-store.mjs';
const source='https://raw.githubusercontent.com/SWE-bench/swe-bench.github.io/HEAD/data/leaderboards.json';
const day=86400000;
const cacheLimit=1048576;
const name=s=>typeof s==='string'&&s.length<=110?s.trim().replaceAll(' ','-'):'';
function cachedRow(row){
 return !!row?.model&&name(row.model)===row.model&&typeof row.release==='string'&&/^\d{8}$/.test(row.release)&&
  row.harness==='mini-SWE-agent'&&!!row.version&&name(row.version)===row.version&&row.version!=='0.0.0'&&
  Number.isFinite(row.date)&&Number.isFinite(row.score)&&row.score>=0&&row.score<=100;
}
export function normalizeBoard(raw){
 const board=raw?.leaderboards?.find?.(b=>b.name==='Verified');
 if(!Array.isArray(board?.results))throw Error('找不到 Verified 公共数据');
 const rows=[];
 for(const r of board.results){
  if(!r?.checked||!Number.isFinite(r.resolved)||r.resolved<0||r.resolved>100)continue;
  const model=name(r.model_display),release=String(r.model_release_date),harness=name(r.agent);
  const version=name(r['mini-swe-agent_version']);
  if(!model||!/^\d{8}$/.test(release)||harness!=='mini-SWE-agent'||!version||version==='0.0.0')continue;
  const date=Date.parse(r.date);
  if(Number.isFinite(date))rows.push({model,release,harness,version,date,score:r.resolved});
 }
 if(!rows.length||rows.length>5000)throw Error('公开测评缺少可比版本');
 return rows;
}
export function compareBoard(rows,identity,at,now=Date.now()){
 const exact=rows.filter(v=>v.model===identity.model&&v.release===identity.version);
 const result=exact.map(row=>{
  const sample=rows.filter(v=>v.version===row.version&&v.harness===row.harness);
  return {harness:row.harness,version:row.version,model:row.model,release:row.release,date:row.date,score:row.score,
   position:1+sample.filter(v=>v.score>row.score).length,entries:sample.length,stale:now-row.date>45*day};
 });
 return {suite:'SWE-bench Verified',source,fetched:at,ageDays:Math.floor((now-at)/day),referenceOnly:true,
  scope:'仅统计同一版本 mini-SWE-agent 已核对且具有模型发布日期的记录，按解决率降序并列。名次限定于这一子集。',
  status:result.length?'matched':'no-exact-release',result};
}
export async function lookupVerified(profile,identity,{fetcher=fetch,now=Date.now()}={}){
 let data,dir,file;
 try{
  dir=path.dirname(cultivationFile(profile));
  file=path.join(dir,'swe-verified-v1.json');
  const st=fs.lstatSync(file);
  if(st.isFile()&&st.size<cacheLimit){
   const stored=JSON.parse(fs.readFileSync(file,'utf8'));
   if(Number.isSafeInteger(stored.at)&&stored.at>=0&&now>=stored.at&&Array.isArray(stored.rows)&&
    stored.rows.length>0&&stored.rows.length<=5000&&stored.rows.every(cachedRow))data=stored;
  }
 }catch{}
 if(data&&now-data.at<day)return compareBoard(data.rows,identity,data.at,now);
 try{
  const res=await fetcher(source,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('不可用');
  let size=0;const chunks=[];
  for await(const chunk of res.body){
   size+=chunk.byteLength;if(size>12*1024*1024)throw Error('公开数据过大');
   chunks.push(chunk);
  }
  const rows=normalizeBoard(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  const encoded=JSON.stringify({rows,at:now});
  // Never discard the last offline copy for a response the reader rejects.
  if(file&&Buffer.byteLength(encoded)<cacheLimit){
   const tmp=path.join(dir,'.bench-'+randomUUID()+'.tmp');
   try{
    cultivationFile(profile);
    fs.mkdirSync(dir,{recursive:true});
    const target=fs.lstatSync(file,{throwIfNoEntry:false});
    if(!target||target.isFile()){
     fs.writeFileSync(tmp,encoded,{flag:'wx',mode:0o600});
     fs.renameSync(tmp,file);
    }
   }catch{try{fs.unlinkSync(tmp);}catch{}}
  }
  return compareBoard(rows,identity,now,now);
 }catch{
  return data?{...compareBoard(data.rows,identity,data.at,now),offline:true}:{source,referenceOnly:true,status:'unavailable',result:[]};
 }
}
