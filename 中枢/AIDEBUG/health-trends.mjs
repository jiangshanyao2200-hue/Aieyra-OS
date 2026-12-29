// AI-CHAIN: hub.runtime-telemetry -> core.provider | 接入时按请求账本尾部核对首字节与终态异常的连续变化 | center | center.map
import fs from 'node:fs';
import path from 'node:path';
import ownership from '../../核心/OS/Contracts/storage/ownership.cjs';
import profiles from '../../核心/OS/Contracts/storage/profile.cjs';
import paths from '../../核心/OS/Contracts/storage/paths.cjs';

const windowMs=15*60_000,windows=4;
const maxTasks=12,maxFiles=4,maxBytes=128*1024,maxLines=256;
const kinds=new Set(['model','iris_chat','compact','greeting','context_clean','project_review','continuity']);
const outcomes=new Set(['succeeded','failed','stream_error']);
const metrics={
 firstByteMs:{label:'首字节中位耗时',unit:'ms',minimum:5,
  verify:'打开设置中的请求记录，按同一线路和模型核对各时段首次成功请求的首字节耗时，另查重传和输入规模变化。'},
 failureRate:{label:'终态异常率',unit:'%',minimum:10,
  verify:'打开设置中的请求记录，核对同一线路和模型的失败与断流数，排除取消和重传，再比较下一时段的终态异常率。'},
};
const round=n=>Math.round(n*10)/10;
function median(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
}

// Use the storage contract without binding a config, changing the active profile or
// walking historical sessions. Only the current generation of each ledger is read.
function ledgers(root,coverage){
 ownership.available(root);
 const marker=profiles.readMarker(root);
 if(marker&&marker.state!=='ready')throw Error();
 const areas=paths.describe(root);
 const area=id=>{
  const a=areas.find(row=>row.id===id);
  return path.join(root,marker?a.profile_relative:a.relative);
 };
 const result=[];
 function add(dir,scope){
  const file=path.join(dir,'usage.jsonl');
  try{
   const st=fs.lstatSync(file,{bigint:true});
   if(!st.isFile()||st.nlink!==1n){coverage.skipped++;return;}
   result.push({scope,file,st});
  }catch(err){if(err.code!=='ENOENT')coverage.skipped++;}
 }
 const conv=area('conversations'),tasks=path.join(area('tasks'),'os-tasks');
 ownership.checkPath(conv);
 add(conv,'conversation');
 ownership.checkPath(tasks);
 let dir;
 try{
  dir=fs.opendirSync(tasks,{bufferSize:1});
  for(let i=0;i<=maxTasks;i++){
   const entry=dir.readSync();
   if(!entry)break;
   if(i===maxTasks){coverage.limited=true;break;}
   if(!entry.isDirectory()||entry.isSymbolicLink())continue;
   const sub=path.join(tasks,entry.name);
   if(fs.lstatSync(sub).isDirectory())add(sub,'task');
  }
 }catch(err){if(err.code!=='ENOENT')coverage.skipped++;}
 finally{dir?.closeSync();}
 if(result.length>maxFiles)coverage.limited=true;
 result.sort((a,b)=>a.scope!==b.scope?(a.scope==='conversation'?-1:1):Number(b.st.mtimeMs-a.st.mtimeMs));
 return result.slice(0,maxFiles);
}

function readTail({file,st},coverage){
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const opened=fs.fstatSync(fd,{bigint:true});
  if(!opened.isFile()||opened.nlink!==1n||opened.dev!==st.dev||opened.ino!==st.ino||
     opened.size!==st.size||opened.size>BigInt(Number.MAX_SAFE_INTEGER))throw Error();
  const size=Number(opened.size),length=Math.min(size,maxBytes);
  const buf=Buffer.alloc(length);
  const read=length?fs.readSync(fd,buf,0,length,size-length):0;
  coverage.bytesRead+=read;
  if(read!==length)throw Error();
  // Skip a possibly torn first line. Slice from the end before splitting even on a
  // ledger containing thousands of tiny or empty rows.
  let from=0,end=length;
  if(end&&buf[end-1]===10)end--;
  for(let n=0;n<maxLines;n++){
   const pos=end?buf.lastIndexOf(10,end-1):-1;
   if(pos<0){from=length<size?from:0;break;}
   from=pos+1;end=pos;
  }
  if(size>length&&!from)return {clipped:true,lines:[]};
  return {clipped:size>length||from>0,lines:buf.toString('utf8',from).split('\n')};
 }finally{fs.closeSync(fd);}
}

// AgentUsage (Contracts/protocol/accounting.go). Compare like routes locally.
// Neither the grouping key nor any source string is returned or retained.
function groupRows(lines,now,coverage){
 const groups=new Map();
 let oldest=now;
 for(const line of lines){
  if(!line)continue;
  coverage.rows++;
  if(line.length>8192)continue;
  let u;
  try{u=JSON.parse(line)?.usage;}catch{continue;}
  if(typeof u?.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(u.at))continue;
  const at=Date.parse(u.at);
  if(!Number.isFinite(at))continue;
  if(at>now){coverage.future++;continue;}
  oldest=Math.min(oldest,at);
  const age=now-at;
  if(age>=windows*windowMs){coverage.stale++;continue;}
  if(!kinds.has(u.kind)||!outcomes.has(u.outcome))continue;
  const route=[u.host,u.model];
  if(u.adapter!=null)route.push(u.adapter.base,u.adapter.enhancement??'-',u.adapter.package??'-');
  if(route.some(s=>typeof s!=='string'||!s.trim()||s.length>192))continue;
  const key=JSON.stringify([u.kind,...route]);
  if(!groups.has(key))groups.set(key,{kind:u.kind,buckets:Array.from({length:windows},()=>new Map())});
  const bucket=groups.get(key).buckets[windows-1-Math.floor(age/windowMs)];
  // Millisecond duplicates cannot establish independent support for a trend.
  if(bucket.has(at))continue;
  const failed=u.outcome!=='succeeded',ms=u.timing?.first_byte_ms;
  const measured=!failed&&(u.attempt==null||u.attempt===1)&&Number.isSafeInteger(ms)&&ms>=0&&
    ms<=windowMs&&(u.duration_ms==null||Number.isSafeInteger(u.duration_ms)&&ms<=u.duration_ms);
  const size=Number.isSafeInteger(u.input_tokens)&&u.input_tokens>0?u.input_tokens:null;
  bucket.set(at,{at,failed,ms:measured?ms:null,size});
  coverage.eligible++;
 }
 return {groups,oldest};
}

function measure(bucket,metric){
 const rate=metric==='failureRate';
 const rows=[...bucket.values()].filter(row=>rate||row.ms!==null);
 const samples=rows.length;
 if(samples<metrics[metric].minimum)return null;
 const times=rows.map(row=>row.at);
 if(Math.max(...times)-Math.min(...times)<60_000)return null;
 if(rate){
  const failures=rows.filter(row=>row.failed).length;
  return {samples,failures,value:round(failures*100/samples)};
 }
 const values=rows.map(row=>row.ms),value=median(values);
 const sizes=rows.map(r=>r.size).filter(n=>n!==null);
 return {samples,value,mad:median(values.map(x=>Math.abs(x-value))),
  inputSize:sizes.length>=samples*.8?median(sizes):null};
}

// Back-test the first two increments against the fourth window. A persistent
// step can merit review without supporting a slope. The empirical envelope
// assumes comparable traffic. For rates include the worst-case binomial SE.
function project(points,metric,now){
 const rate=metric==='failureRate';
 const counts=points.map(p=>p.samples);
 if(Math.max(...counts)>3*Math.min(...counts))return null;
 if(!rate){
  const sizes=points.map(p=>p.inputSize).filter(n=>n!==null);
  if(sizes.length&&sizes.length!==windows)return null;
  if(sizes.length&&Math.max(...sizes)>Math.max(1024,3*Math.min(...sizes)))return null;
 }
 const [a,b,c,d]=points.map(p=>p.value);
 const changes=[b-a,c-b,d-c],min=Math.min(...changes),max=Math.max(...changes);
 const error=Math.abs(c+(c-a)/2-d);
 if(min<=0||max>2*min||error>min/2)return null;
 if(rate?points.some(p=>p.samples<20):points.some(p=>p.mad>min))return null;
 const margin=Math.max(min/2,...points.map(p=>rate?50/Math.sqrt(p.samples):p.mad));
 const low=round(Math.max(0,d+min-margin)),high=round(Math.min(rate?100:windowMs,d+max+margin));
 if(low>=high)return null;
 return {horizonMs:windowMs,until:now+windowMs,low,high,backtestError:round(error)};
}

function evaluate(group,metric,scope,route,now){
 const points=group.buckets.map(b=>measure(b,metric));
 if(points.some(p=>!p))return null;
 const {label,unit,verify}=metrics[metric];
 const [a,b,c,d]=points.map(p=>p.value),base=Math.max(a,b);
 const threshold=metric==='failureRate'?15:Math.max(250,base*.25);
 const elevated=Math.min(c,d)>=base+threshold/2&&d>=base+threshold&&d>=c-threshold/2;
 const forecast=elevated?project(points,metric,now):null;
 const counts=points.map(p=>p.samples);
 const basis='连续四个 15 分钟窗口，样本数依次为 '+counts.join('、')+
  (forecast?'。前三窗外推末窗的误差为 '+forecast.backtestError+(metric==='failureRate'?' 个百分点':'ms')+'，只回验一窗，范围为经验估计':'');
 const summary='第 '+route+' 组 '+group.kind+' '+label+' '+[a,b,c,d].join(' → ')+unit+
  (elevated?'，最近两窗持续偏高':'，未见连续退化')+
  (forecast?'。若负载相近，未来 15 分钟估计为 '+forecast.low+'–'+forecast.high+unit:'。仅列实测');
 return {nodeId:'core.provider',metric,unit,scope,route,kind:group.kind,state:elevated?'watch':'steady',
  windows:points.map(({inputSize,...point})=>point),confidence:forecast?'limited':'descriptive',basis,forecast,summary,verify};
}

export function readHealthTrends({profileDir,now=Date.now()}={}){
 const coverage={files:0,bytesRead:0,rows:0,eligible:0,stale:0,future:0,skipped:0,limited:false};
 const result={schema:'aieyra.hub.health-trends/1',source:'usage.jsonl',state:'unavailable',
  windowMs,series:[],alerts:[],coverage,reason:'指定资料目录没有可安全读取的当前请求账本'};
 if(typeof profileDir!=='string'||!path.isAbsolute(profileDir)||!Number.isSafeInteger(now)||now<=0)return result;
 result.asOf=now;
 let files;
 try{files=ledgers(profileDir,coverage);}catch{return result;}
 let route=0;
 for(const file of files){
  let tail;
  try{tail=readTail(file,coverage);}catch{coverage.skipped++;continue;}
  coverage.files++;
  const {groups,oldest}=groupRows(tail.lines,now,coverage);
  if(tail.clipped){
   coverage.limited=true;
   if(oldest>now-windows*windowMs)continue;
  }
  for(const group of groups.values()){
   route++;
   for(const metric of Object.keys(metrics)){
    const item=evaluate(group,metric,file.scope,route,now);
    if(item)result.series.push(item);
   }
  }
 }
 if(!coverage.files)return result;
 if(!result.series.length){
  result.state='insufficient';
  result.reason='近一小时缺少四个可比窗口。每窗需覆盖至少一分钟，首字节需 5 次首次成功，异常率需 10 次终态请求。';
  return result;
 }
 result.series.sort((a,b)=>Number(b.state==='watch')-Number(a.state==='watch')||
  Number(!!b.forecast)-Number(!!a.forecast)||Number(b.metric==='failureRate')-Number(a.metric==='failureRate'));
 result.alerts=result.series.filter(item=>item.state==='watch').slice(0,5);
 if(result.series.length>10){coverage.limited=true;result.series.length=10;}
 result.state=result.alerts.length?'watch':'steady';
 result.reason=result.alerts.length?'有持续退化迹象，建议按同一线路复核':'已覆盖的可比窗口未见持续退化';
 return result;
}
