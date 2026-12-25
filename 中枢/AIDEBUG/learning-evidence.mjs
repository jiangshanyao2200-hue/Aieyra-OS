// AI-CHAIN: hub.replays -> hub.sensing | 从隔离回放按检查提取结果，身份和观察值分开核对 | center | center.module-evidence
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

export const digest=data=>createHash('sha256').update(data).digest('hex');
const hash=/^[0-9a-f]{64}$/, buildId=/^[0-9a-f]{32}$/;
const batches=/^(smoke|final|ship|clean)\d*-(topbar|appearance|popups|center|contacts)-dir\.txt$/;
const roles=new Set(['link','center','center_lab','core','workstation','executor','workspace','iris','settings','browser','operations']);
const valid=(test,reason)=>{if(!test)throw new Error(reason)};
const fields=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,typeof obj?.[k]==='boolean'?obj[k]:null]));
const finite=n=>Number.isFinite(n)?n:null;
const yes=value=>typeof value==='boolean'?value:null;
const parse=raw=>JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
const time=value=>Number.isFinite(Date.parse(value))?Date.parse(value):null;
const errorDetail=check=>{
 try{return typeof check.detail==='string'&&check.detail.length<8192?parse(check.detail.split('\n')[0]):null}catch{return null}
};
// This particular injected drag omitted globalX/globalY. Its zero delta
// demonstrates an instrumentation error and must never label a product fault.
const badPointerReceipt='29c002a93dd88a7a8b3effd4f788a25549ac2706b492c3a3f15d4fb7151a64eb';

function drag(v){
 const delta=k=>Number.isFinite(v?.from?.[k])&&Number.isFinite(v?.moved?.[k])?v.moved[k]-v.from[k]:null;
 const x=finite(v?.measured?.gap?.x),name=v?.native?.evidence?.boxes?.find?.(a=>a[0]==='model-name');
 return {hit:yes(v?.measured?.gap?.hit),nativeHit:finite(v?.native?.hits?.gap),
  usage:finite(v?.native?.hits?.usage),close:finite(v?.native?.hits?.close),
  zoom:finite(v?.factor??v?.native?.now),x,dx:delta('x'),dy:delta('y'),
  transparentNameAtX:name&&x!==null?name[5]==='0'&&name[1]<=x&&x<name[1]+name[2]:null};
}

// The classifier never sees the oracle, a free-form error, the check's total
// duration, the screenshot, a session identifier or a user-controlled string.
function project(check){
 const value=check.value??{};
 const one=(rule,program,facts)=>[{rule,program,facts}];
 switch(check.id){
  case 'topbar.window-drag':return one('drag','shell',drag(value.from?value:errorDetail(check)));
  case 'topbar.scale-drag':return (Array.isArray(value)?value:[errorDetail(check)]).map(v=>({rule:'drag',program:'shell',facts:drag(v)}));
  case 'topbar.program-usage':{
   if(!Array.isArray(value))return one('usage','shell',{});
   return value.filter(v=>roles.has(v?.program)).map(({program,before:b,panel:p,after:a})=>({
    rule:'usage',program,facts:{...fields(a,['closed','samePage','draft','focus']),
     route:[b?.view,p?.view,a?.view].every(v=>typeof v==='string'&&v.length)?b.view===p.view&&a.view===b.view:null,
     owner:p?.owner?p.owner===program:null,scroll:Number.isFinite(b?.scroll)&&Number.isFinite(a?.scroll)?b.scroll===a.scroll:null,
     toggled:Array.isArray(a?.opens)?JSON.stringify(a.opens)==='["true","false"]':null}
   }));
  }
  case 'popups.click-ownership':return one('popup','shell',fields(value,['pointerStayed','outsideDismiss','escapeDismiss']));
  case 'popups.notices':return one('bell','shell',{same:yes(value.toggles?.same),sequence:Array.isArray(value.toggles?.states)?
   JSON.stringify(value.toggles.states)==='["true","false","true","false","true"]':null});
  case 'contacts.profile':return one('focus','contacts',fields(value,['unchanged','focusRestored','explicitEdit']));
  case 'appearance.reduced':return one('reduced','settings',{visible:yes(value.ring?.visible),still:
   typeof value.ring?.animation==='string'?value.ring.animation==='none':null});
  case 'appearance.corners':{
   const dock=value.quick?.workspaceDock??errorDetail(check)?.dock;
   const groups=dock?.workspace;
   return one('dock','workspace',{buttons:finite(dock?.keys),hit:Array.isArray(groups)?
    groups.flat().length===6&&groups.flat().every(t=>t?.hit===true):null});
  }
  case 'center.wheel':{
   const frames=value.returnFrames;
   if(!Array.isArray(frames)||frames.length<3||frames.length>300||!frames.every(f=>
     [f.ms,f.x,f.y,f.opacity].every(Number.isFinite)))return one('animation','center',{});
   const gaps=frames.slice(1).map((f,i)=>f.ms-frames[i].ms);
   if(gaps.some(x=>x<=0))return one('animation','center',{});
   const p95=gaps.sort((a,b)=>a-b)[Math.ceil(gaps.length*.95)-1];
   return one('animation','center',{samples:frames.length,frameP95:Math.round(p95*100)/100,
    transition:frames.some(f=>!f.hidden&&f.opacity>.08&&f.opacity<.96),closed:yes(frames.at(-1).hidden),
    fixed:frames.every(f=>Math.hypot(f.x-frames[0].x,f.y-frames[0].y)<1)});
  }
  default:return [];
 }
}

function folder(pointer,area,pattern){
 const dir=pointer.trim(), leaf=path.basename(dir);
 valid(path.isAbsolute(dir)&&!dir.startsWith('\\\\')&&pattern.test(leaf)&&
   path.basename(path.dirname(dir))===area&&path.basename(path.dirname(path.dirname(dir)))==='AIDEBUG','pointer-scope');
 valid(!fs.lstatSync(dir).isSymbolicLink()&&fs.realpathSync(dir)===path.resolve(dir),'indirect-run');
 return {dir,leaf};
}

export function collect(root){
 const records=[],excluded=[],runs=[],seen=new Set();
 let bytesRead=0,filesRead=0;
 const read=(file,limit)=>{
  const info=fs.lstatSync(file);
  valid(info.isFile()&&!info.isSymbolicLink()&&info.size<=limit,'file-shape');
  const bytes=fs.readFileSync(file);
  filesRead++;bytesRead+=bytes.length;
  return bytes;
 };
 function admit(pointer,source,rows){
  if(seen.has(source.receipt)){excluded.push({pointer,reason:'duplicate-receipt'});return}
  seen.add(source.receipt);
  runs.push({...source,pointer,selected:rows.length});
  for(const row of rows)records.push({...row,source});
 }
 function replay(pointer,scene){
  const {dir,leaf}=folder(read(path.join(root,pointer),1024).toString().replace(/^\uFEFF/,''),'runs',
   /^\d{4}-\d\d-\d\dT[\d.-]+Z-[\w-]+-[\w-]{6}$/);
  const meta=parse(read(path.join(dir,'identity.json'),256000));
  const raw=read(path.join(dir,'observation.json'),8000000), o=parse(raw), receipt=digest(raw);
  const build=meta.build?.build_id;
  valid(leaf.includes('-'+scene+'-')&&meta.schema==='aieyra.hub.evidence/1'&&buildId.test(build)&&hash.test(meta.binarySHA)&&
   hash.test(meta.runtime)&&hash.test(meta.scenario)&&meta.receiptSHA===receipt&&meta.binarySHA===o.binarySHA256,'identity-mismatch');
  valid(meta.fault==null&&meta.scene===scene&&typeof o.passed==='boolean'&&o.report?.passed===o.passed&&
   meta.probeExit===(o.passed?0:1)&&o.report?.replays?.length===1,'replay-mismatch');
  const replay=o.report.replays[0];
  valid(!replay.fault&&replay.scene===scene&&Array.isArray(replay.checks)&&replay.checks.length<=256,'replay-scope');
  valid(!o.passed||replay.checks.every(c=>c.status==='pass'),'contradictory-checks');
  valid(digest(read(path.join(dir,'trace.jsonl'),24000000))===o.traceSHA256,'trace-mismatch');
  const built=time(meta.build.built_at),at=time(meta.finished);
  valid(built&&at&&at>=built,'build-time');
  const source={kind:'isolated-window',path:'runs/'+leaf+'/observation.json',receipt,trace:o.traceSHA256,
   scene,build,built,at,runtime:meta.runtime,scenario:meta.scenario,frozen:meta.frozen===true};
  const rows=[];
  for(const check of replay.checks){
   const projected=project(check);
   for(const row of projected){
    const oracle=check.status==='pass'?false:check.status==='fail'&&projected.length===1?true:null;
    // A changed toolbar contract or a group failure is insufficient to label a particular UI defect.
    const reason=receipt===badPointerReceipt?'probe-missing-global-coordinates':oracle===null?'blocked-or-unattributed':
     row.rule==='dock'&&row.facts.hit===null?'contract-unconfirmed':null;
    rows.push({...row,check:check.id,oracle,reason,spanMs:finite(check.durationMs)});
   }
  }
  admit(pointer,source,rows);
 }
 function prototype(name){
  const dir=path.join(root,name);
  valid(!fs.lstatSync(dir).isSymbolicLink(),'indirect-run');
  const raw=read(path.join(dir,'observation.json'),8000000),o=parse(raw);
  valid(digest(read(path.join(dir,'trace.jsonl'),24000000))===o.traceSHA256,'trace-mismatch');
  const replay=o.report?.replays?.[0];
  valid(replay?.scene==='topbar'&&Array.isArray(replay.checks)&&!replay.fault,'prototype-shape');
  const rows=[];
  for(const check of replay.checks.filter(c=>['topbar.window-drag','topbar.scale-drag'].includes(c.id))){
   for(const row of project(check))rows.push({...row,check:check.id,oracle:null,reason:'unfrozen-prototype',
    probeResult:['pass','fail','blocked'].includes(check.status)?check.status:'unknown',spanMs:finite(check.durationMs)});
  }
  admit(name,{kind:'prototype',path:name+'/observation.json',receipt:digest(raw),trace:o.traceSHA256,
   scene:'topbar',build:null,built:null,at:null,frozen:false},rows);
 }
 function bridge(pointer){
  const log=read(path.join(root,pointer),64000).toString();
  const line=log.split(/\r?\n/).find(l=>/^联测通过 · /.test(l));
  valid(line,'bridge-incomplete');
  const {dir,leaf}=folder(line.slice('联测通过 · '.length),'agent-tests',/^\d{4}-\d\d-\d\dT[\d.-]+Z-[\da-f]{8}$/);
  const raw=read(path.join(dir,'agent-test.json'),1000000),b=parse(raw);
  const matched=runs.find(r=>r.kind==='isolated-window'&&r.frozen&&r.build===b.build&&
   r.runtime===b.sources?.runtime&&r.scenario===b.sources?.scenario);
  valid(matched&&b.schema==='aieyra.agent-test/1'&&b.mode==='local'&&b.stable===true&&b.passed===true&&
   time(b.started)>=matched.built&&Number.isFinite(b.elapsedMs)&&b.elapsedMs>=0&&Array.isArray(b.results)&&b.results.length<=32,'bridge-identity');
  const source={kind:'local-agent',path:'agent-tests/'+leaf+'/agent-test.json',receipt:digest(raw),
   scene:'agent',build:b.build,built:matched.built,at:time(b.started)+b.elapsedMs,
   runtime:matched.runtime,scenario:matched.scenario,frozen:true};
  const rows=[];
  for(const item of b.results){
   valid(roles.has(item.id)&&typeof item.ok==='boolean','agent-role');
   for(const phase of ['before','working','after']){
    const proof=item[phase], file=item.id+'-'+phase+'.png';
    valid(proof?.name===file&&digest(read(path.join(dir,file),8000000))===proof.sha256,'agent-capture');
   }
   const rule=item.id==='iris'||item.id==='link'?'delivery':'task';
   const facts=fields(item,['open','read','response','confirmed']);
   if(rule==='task')Object.assign(facts,{tool:yes(item.toolOK),changed:item.before.sha256!==item.after.sha256});
   rows.push({rule,program:item.id,facts,oracle:!item.ok,spanMs:finite(item.ms),check:'agent.'+item.id});
  }
  rows.push({rule:'cleanup',program:'gateway',check:'agent.protocol',
   facts:{pending:finite(b.protocol?.pending),failed:finite(b.protocol?.failed)},oracle:!b.passed,spanMs:finite(b.elapsedMs)});
  admit(pointer,source,rows);
 }
 const files=fs.readdirSync(root).filter(s=>batches.test(s)||/^(smoke|final|ship|clean)\d*-bridge\.log$/.test(s)).sort();
 valid(files.length>0&&files.length<=64,'evidence-batch-size');
 for(const name of [...files.filter(n=>batches.test(n)),...files.filter(n=>!batches.test(n))]){
  try{if(batches.test(name))replay(name,name.match(batches)[2]);else bridge(name)}
  catch(error){excluded.push({pointer:name,reason:/^[a-z-]+$/.test(error.message)?error.message:'invalid-or-missing-file'})}
 }
 for(const name of ['proto3-topbar','proto4-topbar']){
  if(fs.existsSync(path.join(root,name,'observation.json'))){
   try{prototype(name)}catch{excluded.push({pointer:name,reason:'invalid-prototype'})}
  }
 }
 return {records,runs,excluded,bytesRead,filesRead};
}
