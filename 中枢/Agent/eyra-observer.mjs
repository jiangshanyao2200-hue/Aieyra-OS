// Interactive inner/outer Eyra test. One JSON command per line on stdin.
// Only private --aidebug profiles, no binding to an existing desktop or upstream.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {openProgramDriver} from './program-driver.mjs';
import {coordinatedReplay} from '../AIDEBUG/link-queue.mjs';
import {dailyReference} from '../AIDEBUG/daily-probe.mjs';
import {root,sourceIdentity} from '../AIDEBUG/project-sources.mjs';

// The outer process independently checks the launch receipt and the recorded
// frames. A successful inner RPC alone never establishes what was shown.
export function verifyObservedFrames(dir,observation,binary,assets){
  const rows=observation?.report?.parity?.results||{},issues=[];
  if(!observation?.passed||observation.exitCode!==0||observation.binarySHA256!==binary)
    issues.push('invalid-probe-exit-or-binary');
  if(observation?.report?.parity?.phase!=='complete'||observation?.part!=='ui-probe')issues.push('incomplete-run');
  const loaded=observation?.report?.loadedSources||{};
  if(loaded['核心/OS/Client/Desktop/host/main.cjs']!==assets.entry||
     loaded['核心/OS/Client/Desktop/ui/index.html']!==assets.home)issues.push('entry-not-loaded');
  for(const name of ['eyra','code','contacts','settings','link','hub']){
    const file='parity-'+name+'.png',target=path.join(dir,'captures',file);
    let match=false;
    try{
      const contents=fs.readFileSync(target);
      match=contents.length>3000&&contents.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&
        digest(contents)===rows[name]?.screenshot&&observation.files[file]===rows[name].screenshot;
    }catch{}
    if(!match)issues.push('frame.'+name);
  }
  return {passed:!issues.length,issues};
}

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const clock=()=>Math.round(performance.now());
const allowed={
  read_file:['path','start_line','end_line'],
  glob_files:['pattern','path','max_results'],
  grep_search:['query','path','include','regex','case_sensitive','context_lines','max_results']
};
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const send=value=>console.log(JSON.stringify(value));

export function checkAction(tool,offered,filename){
  const {name,arguments:args}=tool??{};
  assert(Object.hasOwn(allowed,name)&&offered.includes(name),'未授权的工具');
  assert(args&&typeof args==='object'&&!Array.isArray(args)&&
    Object.keys(args).every(k=>allowed[name].includes(k)),'工具参数不匹配');
  const file=args.path;
  assert(file===filename||name!=='read_file'&&(file===undefined||file==='.'||file==='./'),'仅可查看本次项目副本');
  for(const glob of [args.pattern,args.include]){
    if(glob!==undefined)assert(typeof glob==='string'&&glob.length<=160&&!glob.includes('..')&&!/[:\\]|^\//.test(glob),'仅可匹配相对路径');
  }
}

// Provider cache is unknown in interactive mode. The gateway may synthesize
// usage for the UI. Its canonical JSON prefix is a diagnostic, never billing.
export function measure(turn){
  const {seq,systemChars,messages,tools,tokensEstimate,cache,checks,sections,warnings}=turn;
  return {seq,systemChars,toolCount:tools.length,messageCount:messages.length,
    toolChars:JSON.stringify(tools).length,sections:sections.map(s=>({name:s.name,chars:messages[s.index].text.length})),
    roles:messages.map(m=>[m.role,m.text?.length??0]),tokensEstimate,
    cache:{providerHit:null,sharedChars:cache.sharedPrefixChars,inputChars:cache.currentBlobChars,
      prefixFraction:cache.comparedToTurnId&&cache.currentBlobChars?cache.sharedPrefixChars/cache.currentBlobChars:null,
      systemStable:checks.systemPrefixStable??null,toolsStable:checks.toolSchemaStable??null,
      historyStable:checks.historyPrefixStable??null,firstDivergence:cache.firstDivergenceIndex},
    warnings};
}

// Keep the latest complete packet for recovery. A receiver on the same
// turn chain may replace a suffix only if its previous turn ID agrees.
export function stepPacket(previous,current) {
  if(!previous||previous.model!==current.model||previous.protocol!==current.protocol||
      previous.instructions!==current.instructions||
      JSON.stringify(previous.tools)!==JSON.stringify(current.tools)||
      JSON.stringify(previous.project)!==JSON.stringify(current.project)||
      JSON.stringify(previous.allowed)!==JSON.stringify(current.allowed))return current;
  let keep=0;
  while(keep<previous.messages.length&&keep<current.messages.length&&
    JSON.stringify(previous.messages[keep])===JSON.stringify(current.messages[keep]))keep++;
  if(!keep)return current;
  return {turn:current.turn,base:previous.turn,keep,messages:current.messages.slice(keep)};
}


// Each opt-in question owns a chain of single-use files in the fresh output
// directory. No watcher survives the question, and no response supplies a path.
export async function awaitDecision(dir,turn,readyAt,signal,{limit=120000,poll=65}={}){
  assert(/^turn_\d+_[a-z0-9]+$/.test(turn),'无效回合');
  const ready=path.join(dir,'ready.json'),tmp=ready+'.tmp';
  const seen=path.join(dir,'seen-'+turn),answer=path.join(dir,'reply-'+turn+'.json');
  const files=[seen,answer,ready,tmp];
  assert(files.every(f=>!fs.existsSync(f)),'本轮交接文件已存在');
  let pickup=null;
  try{
    fs.writeFileSync(tmp,JSON.stringify({turn}),{flag:'wx',mode:0o600});
    fs.renameSync(tmp,ready);
    for(;;){
      signal?.throwIfAborted();
      const elapsed=clock()-readyAt;
      assert(elapsed<limit,'等待内侧答复超时');
      if(pickup===null&&fs.existsSync(seen))pickup=elapsed;
      if(fs.existsSync(answer)){
        const meta=fs.lstatSync(answer);
        assert(meta.isFile()&&meta.size>0&&meta.size<=16384,'内侧答复文件无效');
        const value=JSON.parse(fs.readFileSync(answer,'utf8').replace(/^\uFEFF/,''));
        assert(value?.turn===turn&&typeof value.text==='string'&&value.text.length<=500,'内侧答复不匹配');
        return {cmd:{op:'reply',turn,text:value.text,tool:value.tool},
          handoff:{pickupMs:pickup,afterPickupMs:pickup===null?null:elapsed-pickup}};
      }
      await sleep(poll,undefined,{signal});
    }
  }finally{
    for(const f of files)if(fs.existsSync(f)&&!fs.lstatSync(f).isDirectory())fs.unlinkSync(f);
  }
}

export function summarize({events,requests,frames}){
  const sum=(rows,key)=>rows.reduce((n,x)=>n+(x[key]??0),0);
  const fullBytes=sum(requests.map(r=>r.delivery),'fullBytes');
  const stepBytes=sum(requests.map(r=>r.delivery),'stepBytes');
  const handoffs=events.flatMap(e=>e.handoff?[e.handoff]:[]);
  const toolRows=frames.filter(f=>f.name.endsWith('-tool.png')).map(f=>f.toolCards?.visible??null);
  const timed={submitMs:sum(events,'firstMs'),toolMs:sum(events,'roundTripMs'),
    insideAndRelayMs:sum(events,'insideAndRelayMs'),confirmationMs:sum(events,'visibleMs')};
  return {timed,sampledMs:Object.values(timed).reduce((n,x)=>n+x,0),toolRows,
    delegated:handoffs.length,acknowledged:handoffs.filter(x=>x.pickupMs!=null).length,
    deliveries:{fullBytes,stepBytes,savedFraction:fullBytes?1-stepBytes/fullBytes:null},providerHit:null};
}

function identify(exe){
  assert(path.dirname(fs.realpathSync(exe))===fs.realpathSync(root)&&fs.lstatSync(exe).isFile(),'请使用项目目录内的验收构建');
  const receipt=JSON.parse(fs.readFileSync(exe+'.build.json','utf8'));
  const binary=digest(fs.readFileSync(exe)),source=sourceIdentity({});
  assert(receipt.binarySHA===binary&&receipt.runtime===source.runtime,'验收构建与当前源码不一致');
  return {build:receipt.build.build_id,binary,...source};
}

async function run(dir,input,exe,queue,visible){
  const build=identify(exe);
  const file=path.basename(input),stat=fs.lstatSync(input);
  assert(stat.isFile()&&stat.size>0&&stat.size<=65536&&/^[\p{L}\p{N}_.-]+\.(?:txt|md|json|csv)$/iu.test(file),'仅接受一份已脱敏的小型文本样本');
  const bytes=fs.readFileSync(input);
  fs.mkdirSync(dir);
  const environment={profile:'isolated',desktop:visible?'interactive-desktop':'private-desktop',daily:false};
  const active=path.join(dir,'active.json'),report={build,queue,source:'interactive',environment,input:digest(bytes),requests:[],events:[],frames:[],complete:false};
  const save=()=>fs.writeFileSync(path.join(dir,'observation.json'),JSON.stringify(report,null,2));
  const step=path.join(dir,'step.json');
  let previous=null;
  const clear=()=>{for(const f of [active,step])if(fs.existsSync(f))fs.unlinkSync(f);};
  const abort=new AbortController();
  const start=clock();
  let driver,lines,timeout,current,readyAt,session,stable;
  const frame=async stage=>{
    const view=await driver.desktop.uiAct({action:'read_dom'});
    const png=await driver.capture();
    assert(png?.length>1024,'首页截图无效');
    const name=String(report.frames.length+1).padStart(2,'0')+'-'+stage+'.png';
    fs.writeFileSync(path.join(dir,name),png,{flag:'wx'});
    report.frames.push({name,sha:digest(png),expanded:view.expanded,toolCards:view.toolCards,
      replies:view.messageCount,streaming:view.streaming});
    return view;
  };
  const publish=()=>{
    const turn=driver.homeTurn();
    current=turn.turn;
    const metric=measure(turn);
    report.requests.push(metric);
    const context={turn:current,protocol:turn.protocol,model:turn.model,instructions:turn.instructions,
      project:{root:'.',access:'read_only',sampleCount:1},
      messages:turn.messages,tools:turn.tools,allowed:turn.tools.map(t=>t.name).filter(n=>Object.hasOwn(allowed,n))};
    const packet=stepPacket(previous,context);
    const whole=JSON.stringify(context),delta=JSON.stringify(packet);
    metric.delivery={fullBytes:Buffer.byteLength(whole),stepBytes:Buffer.byteLength(delta),kept:packet.keep??0};
    fs.writeFileSync(active,whole,{flag:'wx',mode:0o600});
    fs.writeFileSync(step,delta,{flag:'wx',mode:0o600});
    previous=context;
    save();
    readyAt=clock();
    send({event:'inside',turn:current,base:packet.base,allowed:context.allowed,seq:metric.seq,chars:metric.cache.inputChars});
  };
  try{
    driver=await openProgramDriver({exe,homeOnly:true,visible});
    const project=path.join(driver.profileDir,'Project');
    assert(fs.lstatSync(project).isDirectory()&&path.dirname(fs.realpathSync(project))===fs.realpathSync(driver.profileDir),'隔离项目异常');
    fs.writeFileSync(path.join(project,file),bytes,{flag:'wx'});
    session=(await driver.open('core')).sessionId;
    report.openMs=clock()-start;
    await frame('home');
    send({event:'ready',environment,queue,build:build.build,openMs:report.openMs,file});
    lines=createInterface({input:process.stdin,terminal:false});
    timeout=setTimeout(()=>lines.close(),600000);
    lines.once('close',()=>abort.abort());
    lines.on('line',line=>{
      try{if(JSON.parse(line)?.op==='stop')abort.abort();}catch{}
    });
    let replies=0;
    const applyReply=async(cmd,handoff)=>{
      assert(current&&cmd.turn===current&&cmd.op==='reply','回合不匹配');
      assert(typeof cmd.text==='string'&&cmd.text.length<=500,'请发简短纯文本');
      const elapsed=clock()-readyAt;
      if(cmd.tool){
        checkAction(cmd.tool,driver.tools().map(t=>t.name),file);
        clear();
        const {name,arguments:args}=cmd.tool;
        const result=await driver.use(name,args,cmd.text);
        const row={type:'tool',name,insideAndRelayMs:elapsed,...(handoff&&{handoff}),roundTripMs:result.ms,bytes:result.bytes,
          paired:result.receiptId===result.callId,ok:result.data?.ok!==false&&!result.data?.error};
        report.events.push(row);
        await sleep(230);
        await frame('tool');
        send(row);publish();
      }else{
        clear();
        const t=clock(),result=await driver.finish(cmd.text);
        const row={type:'answer',insideAndRelayMs:elapsed,...(handoff&&{handoff}),visibleMs:clock()-t,chars:cmd.text.length,
          sameSession:result.confirmedSessionId===session,visible:result.visibleReply,
          visibilityScope:'isolated-dom',dailyConfirmed:false};
        assert(row.sameSession&&row.visible,'首页未确认回复');
        current=null;replies++;
        report.events.push(row);
        await sleep(380);
        await frame('answer');save();send(row);
      }
    };
    for await(const line of lines){
      if(!line.trim())continue;
      const cmd=JSON.parse(line);
      if(cmd.op==='stop')break;
      if(cmd.op==='capture'){
        await frame('observe');save();send({event:'captured'});continue;
      }
      if(cmd.op==='user'){
        assert(!current&&typeof cmd.text==='string'&&cmd.text.trim()&&cmd.text.length<=4096,'请先完成当前对话');
        const {firstMs}=await driver.begin(cmd.text);
        report.events.push({type:'user',chars:cmd.text.length,firstMs});
        await frame('sent');
        publish();
        if(cmd.delegate===true){
          for(let count=0;current;count++){
            assert(count<10,'单次委派超过十次决策');
            const decision=await awaitDecision(dir,current,readyAt,abort.signal);
            await applyReply(decision.cmd,decision.handoff);
          }
        }
        continue;
      }
      await applyReply(cmd);
    }
    assert(!current&&replies>0,'对话中断或未完成');
    report.audit=driver.audit();
    assert(!report.audit.pending&&!report.audit.failed&&report.audit.turns===report.requests.length,'存在未核对的模型请求');
    stable=JSON.stringify(identify(exe))===JSON.stringify(build);
    assert(stable,'联测中源码变化');
    report.summary=summarize(report);
    report.complete=true;
  }finally{
    abort.abort();
    clearTimeout(timeout);
    lines?.close();
    process.stdin.pause();
    clear();
    report.daily=dailyReference({buildId:build.build,runtime:stable?build.runtime:undefined,stable,
      nodes:['os.home'],scene:'eyra.inside'});
    save();
    await driver?.close();
  }
  send({event:'done',requests:report.requests.length,frames:report.frames.length});
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [flag,out,file,exe]=process.argv.slice(2);
  assert(['--isolated','--visible-isolated'].includes(flag)&&out&&file,'--isolated | --visible-isolated <new-output-directory> <sanitized-file> [exe]');
  await coordinatedReplay('eyra.inside',ticket=>run(path.resolve(out),path.resolve(file),path.resolve(exe??'Aieyra OS.exe'),ticket.seq,flag==='--visible-isolated'));
}
