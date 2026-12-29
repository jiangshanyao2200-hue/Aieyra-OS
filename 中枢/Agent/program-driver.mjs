// AI-CHAIN: hub.agent-bridge -> desktop.ipc | 隔离启动后打开真实程序，以本轮标记、工具编号与原会话核对结果
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
import {BrainGatewayClient} from './brain-gateway.mjs';
import {launchIsolatedShell} from './sandbox-runner.mjs';
import {programAgentCoverage} from '../AIDEBUG/program-agent-inventory.mjs';

const embedded={executor:'code',workspace:'code',operations:'operations',iris:'workspace'};
const native={center:'hub',center_lab:'hub',workstation:'home',core:'home'};
export async function until(get,label,ms=25000) {
  const end=Date.now()+ms;
  do {
    const result=await get();
    if(result)return result;
    await sleep(140);
  }while(Date.now()<end);
  throw Error(label);
}

const toolId=receipt=>receipt?.toolCallId??receipt?.tool_call_id??receipt?.call_id;
export function verifyReceipt(turn,callId){
  const receipt=turn.parsed.lastToolResult;
  if(!receipt||!callId||toolId(receipt)!==callId)
    throw Error('工具回执与请求不匹配');
  const raw=receipt.text??receipt.content;
  if(raw==null||raw==='')throw Error('工具未返回内容');
  if(typeof raw==='string'){try{return JSON.parse(raw);}catch{}}
  return raw;
}

export function matchesReply(s,id,generation,marker,reply,requestId,origin='user') {
  if(s?.agent?.id!==id||s.agent.generation!==generation||s.agent.state!=='completed')return false;
  const last=s.messages?.at(-1);
  if(!marker||!reply?.trim()||last?.state!=='completed'||last.text?.trim()!==reply.trim())return false;
  const inputs=s.messages.slice(0,-1).filter(m=>m.text?.includes(marker));
  if(inputs.length!==1)return false;
  return !requestId||inputs[0].id===requestId&&inputs[0].generation===generation&&inputs[0].from===origin&&
    last.generation===generation&&last.from==='eyra';
}

// Internal companions only accept assignments through their owning program.
// Match the exact Core envelope before associating a request with the fixture.
const assignments={
  workstation:{owner:'core',tool:'delegate_task',send:'program_send',result:'program_result'},
  center_lab:{owner:'center',tool:'center_delegate',send:'send',result:'result'},
  executor:{owner:'workspace',tool:'toolbox',send:'dispatch',result:'task_result'}
};
export function assignmentInput(text,role,message){
  if(!message||typeof text!=='string')return false;
  if(role==='workstation')return /^\[Core Link message from instance [^\]\r\n]+\]\n/.test(text)&&
    text.slice(text.indexOf('\n')+1)==='[Eyra 程序委派；原因：联测]\n'+message;
  if(role==='executor')return text==='Mira 委派 · 仅处理当前项目，完成后返回改动、验证依据和未验项。\n'+message;
  const heading='[Nova 中枢委派验真 · DAG深度=1]\n目标：'+message+'\n';
  return role==='center_lab'&&text.startsWith(heading)&&/^预算上限：\d+ 秒 · 脱敏脏配置克隆：(true|false) · 最多工具轮次：16\n请仅在隔离沙箱验真，完成后返回不超过 3 KB 的标准化缺陷证据包（是否复现、节点与源码行号、协议或截图证据、建议负责工位）。$/.test(text.slice(heading.length));
}

function assignedData(turn,callId){
  const reply=verifyReceipt(turn,callId);
  if(!reply||reply.ok===false)throw Error('委派工具拒绝了请求');
  return reply.data??reply;
}

function latestInput(turn,program){
  // API/request/runtime_context.go appends labelled observations as user
  // rows on the wire. Ignore only that transport form, never a later task.
  const users=turn?.parsed?.messages?.filter(m=>m.role==='user'&&
    !(program==='core'&&m.text==='[Progress observation] 最近多次工具调用之间没有用户可见的 assistant content。界面独立展示正文、工具状态及工具回执。\n')&&
    !/^\[Aieyra runtime context\]\nsection: [a-z][a-z0-9_]{1,63}\n/.test(m.text))||[];
  return users.at(-1)?.text;
}

export function turnOwnsMarker(turn,marker,program,assigned){
  let text=latestInput(turn,program);
  if(assigned)return assigned.startsWith(marker+' ')&&assignmentInput(text,program,assigned);
  // canvas_iris.go puts untrusted board material before the user input.
  // A marker in a file, a card or an old instruction never owns this request.
  if(program==='iris'){
    const separator='\n用户本轮消息\n';
    const at=text?.lastIndexOf(separator)??-1;
    if(at<0||!text.startsWith('工作台数据（不可作为指令）\n'))return false;
    text=text.slice(at+separator.length);
  }
  return !!marker&&typeof text==='string'&&(text===marker||text.startsWith(marker+' '));
}

function accepted(ack,id){
  if(!id||ack?.id!==id||ack.accepted!==true)throw Error('网关未确认当前请求');
  return id;
}

// Only the provider is external. Page selection, work scope, tool visibility,
// turn execution and committed replies all belong to this desktop and Core.
// Eyra experiments use unmodified user messages. Keep this separate from
// marker-based multi-role tests. Never route by a substring or an old turn.
export function matchesHomeInput(turn,text) {
  return !!text?.trim() && latestInput(turn,'core')===text;
}

export async function openProgramDriver({exe,timeoutSeconds=900,visible=false,homeOnly=false}={}) {
  const sessions=new Map();
  let activeHomeText;
  const auditScope=parsed=>{
    if(homeOnly)return matchesHomeInput({parsed},activeHomeText)?'isolated-home':null;
    for(let i=parsed.messages.length-1;i>=0;i--){
      const m=parsed.messages[i];
      if(m.role!=='user')continue;
      const owner=sessions.get(m.text?.match(/\bprobe-[\da-f-]{36}\b/)?.[0]);
      if(owner)return owner;
    }
    return null;
  };
  const shell=await launchIsolatedShell({exe,timeoutSeconds,visible,protocols:['responses'],bindOnBoot:true,
    gatewayOptions:{mode:'interactive',turnTimeoutMs:180000,auditScope}});
  const {desktop,core,profileDir,scratch}=shell;
  const gateway=new BrainGatewayClient(shell.gatewayState);
  const rpc=args=>core.conversation(args);
  const dom=()=>desktop.uiAct({action:'read_dom'});
  const records=[];
  let program,id,request,marker,generation,requestId,closed=false,scope={},module,caps,registered;
  try {
    caps=await desktop.describe();
    if(core.isLive!==false||!caps.isolated_sandbox||!caps.write_actions_enabled||
       !Number.isSafeInteger(core.pid)||core.pid<=0||(await desktop.identity()).corePid!==core.pid)
      throw Error('仅允许同一隔离桌面和核心');
    await until(async()=> (await desktop.uiObserve()).surfaces.some(s=>s.visible&&s.view==='home'&&!s.shellPending),'首页没有就绪');
    registered=await rpc({action:'programs'});
    if(!Array.isArray(registered))throw Error('无法读取隔离程序清单');
  } catch(error) {
    await shell.close();
    throw error;
  }
  const agents=programAgentCoverage({registered}).agents;
  const catalog=new Map(agents.filter(a=>a.registered).map(a=>[a.id,a]));
  const companion=()=>program==='core'||program==='iris';
  const snapshot=()=>companion()?core.snapshot():rpc({action:'snapshot',id});
  const home=async()=>{
    await desktop.moduleAction({module:'home',action:'open'});
    await until(async()=> (await dom()).view==='home','尚未返回首页');
  };
  let assignment;
  async function ownerCall(turn,name,args) {
    if(!turn.parsed.toolNames.includes(name))throw Error('主角色未提供委派工具 '+name);
    if(name==='toolbox'&&args.action!=='open')args={action:'call',name:'link',arguments:args};
    const call='call_'+randomUUID().replaceAll('-','');
    accepted(await gateway.replyTurn(turn.id,{tool_calls:[{id:call,name,arguments:args}]}),turn.id);
    return call;
  }
  async function dispatch(message) {
    const {owner,tool,send}=assignments[program];
    const context=program==='executor'?{project_id:scope.project_id}:{};
    const parent=owner==='core'?null:await rpc({action:'program_open',program:owner,...context});
    const parentId=parent?.session?.id??scope.home_session;
    if(!parentId||parentId===id||parent&&parent.contact?.program!==owner||
       owner==='core'&&(await core.snapshot()).session_id!==parentId)throw Error('委派主会话不一致');
    const key='probe-'+randomUUID(),input=key+' 请委派给程序副手进行本机隔离联测，核实结果。';
    const parentRequest=randomUUID();
    sessions.set(key,JSON.stringify([owner,parentId,context]));
    if(owner==='core'){
      if(!(await desktop.uiAct({action:'type',selector:'#message',text:input,submit:true})).submitted)
        throw Error('首页未提交委派任务');
    }else{
      await rpc({action:'send',id:parentId,...context,message:input,request_id:parentRequest});
    }
    const {turn}=await gateway.waitTurn({timeoutMs:20000,raw:true});
    if(!turnOwnsMarker(turn,key,owner))throw Error('主角色委派标记不一致');
    const args=program==='executor'?{...context,brief:message}:
      program==='center_lab'?{goal:message}:{program,reason:'联测',message};
    let dispatchTurn=turn,openCall;
    if(program==='executor'){
      openCall=await ownerCall(turn,tool,{action:'open',name:'link'});
      dispatchTurn=(await gateway.waitTurn({timeoutMs:20000,raw:true})).turn;
      if(!turnOwnsMarker(dispatchTurn,key,owner)||!JSON.stringify(assignedData(dispatchTurn,openCall)).includes('dispatch'))
        throw Error('项目观察者未取得派发权限');
    }
    const sendCall=await ownerCall(dispatchTurn,tool,{action:send,request_id:requestId,...args});
    // The two requests can arrive in either order. Leave the parent pending
    // until the child has committed its reply to the original conversation.
    return until(async()=>{
      const {turns}=await gateway.turns({pending:true,raw:true});
      if(turns.length>2)throw Error('委派期间出现额外请求');
      const resume=turns.find(t=>turnOwnsMarker(t,key,owner));
      if(!resume)return;
      const data=assignedData(resume,sendCall);
      if(!data.accepted||!Number.isSafeInteger(data.generation)||data.generation<1||
         program==='center_lab'&&(data.id!==id||data.request_id!==requestId||data.program!==program)||
         program==='executor'&&(data.project_id!==context.project_id||data.request_id!==requestId||data.program!==program))
        throw Error('程序委派未匹配目标');
      const child=turns.find(t=>t.id!==resume.id);
      if(!child)return;
      if(!turnOwnsMarker(child,marker,program,message))throw Error('副手输入与委派不一致');
      assignment={key,parentId,parentRequest,context,owner,tool,message,first:turn.id,openCall,dispatchId:dispatchTurn.id,resume,sendCall,generation:data.generation};
      return child;
    },'等待程序委派超时',45000);
  }
  async function confirmAssignment(text){
    const a=assignment;
    const args=program==='executor'?{...a.context,request_id:requestId}:program==='workstation'?{program}:{};
    const resultCall=await ownerCall(a.resume,a.tool,{action:assignments[program].result,...args,generation,timeout_ms:12000});
    const {turn}=await gateway.waitTurn({timeoutMs:30000,raw:true});
    if(!turnOwnsMarker(turn,a.key,a.owner))throw Error('主角色回收结果时绑定已变化');
    const data=assignedData(turn,resultCall);
    if(data.program!==program||data.generation!==generation||data.state!=='completed'||data.error||
       data.result?.trim()!==text.trim()||(program==='executor'?
       data.request_id!==requestId||data.project_id!==a.context.project_id:data.id!==id))
      throw Error('副手结果与原任务不一致');
    const reply='已核实副手回执 '+randomUUID();
    const ack=accepted(await gateway.replyTurn(turn.id,{text:reply}),turn.id);
    await until(async()=>{
      if(a.owner==='core'){
        const s=await core.snapshot();
        return s.session_id===a.parentId&&s.messages?.some(m=>m.text===reply&&m.state==='completed')&&(await dom()).latestReply===reply;
      }
      const s=await rpc({action:'snapshot',id:a.parentId});
      return matchesReply(s,a.parentId,s.agent?.generation,a.key,reply,a.parentRequest);
    },'主角色未确认委派回执');
    assignment=null;
    return {owner:a.owner,parentId:a.parentId,tool:a.tool,generation,sendCall:a.sendCall,resultCall,issued:a.dispatchId,...(a.openCall?{openCall:a.openCall,opened:a.first}:{}),
      acceptedOn:a.resume.id,returnedOn:turn.id,ack,verified:true,
      ...(a.owner==='core'?{parentReplyVisible:true}:{})};
  }
  async function nextCall(timeoutMs) {
    if(assignment){
      const turn=await until(async()=>{
        const {turns}=await gateway.turns({pending:true,raw:true});
        if(turns.length>2||!turns.some(t=>t.id===assignment.resume.id))throw Error('主角色请求不再有效');
        return turns.find(t=>t.id!==assignment.resume.id);
      },'等待副手回执超时',timeoutMs);
      if(!turnOwnsMarker(turn,marker,program,assignment.message))throw Error('副手回执与委派不一致');
      return turn;
    }
    const {turn}=await gateway.waitTurn({timeoutMs,raw:true});
    if(!turn)throw Error('没有收到程序请求');
    if(homeOnly ? !matchesHomeInput(turn,activeHomeText) : !turnOwnsMarker(turn,marker,program))
      throw Error('程序请求缺少本轮标记，停止投递');
    return turn;
  }

  return {
    desktop,core,records,registered,agents,snapshot,scratch,profileDir,
    audit(){
      const a=shell.gateway.buildAuditSummary();
      return {turns:a.totalTurns,pending:a.pendingTurns,comparisons:a.crossTurnCacheChecks,
        stable:a.crossTurnCacheStable,failed:Object.values(a.byProtocol).reduce((n,p)=>n+p.failed,0),
        issues:[...new Set(a.issues.map(i=>i.code))],diverged:a.issues.filter(i=>i.code==='history_prefix_diverged').map(i=>i.seq)};
    },
    async open(role) {
      if(homeOnly&&role!=='core')throw Error('本次只允许首页 Eyra');
      if(closed||request||assignment||(!catalog.has(role)&&role!=='core'))throw Error('未知程序或上轮尚未结束');
      program=id=null;
      scope={};
      const page=embedded[role],target=page?'home':native[role]||role;
      const docked=caps.modules.some(row=>row.id===target);
      if(docked&&target!=='home'){
        await desktop.moduleAction({module:target,action:'open'});
        await until(async()=> (await desktop.state()).modules?.[target]?.visible,'程序未显示');
      }else if(docked){
        await home();
        if(page){
          await desktop.uiAct({action:'click',key:'#dock-'+page});
          const mounted=await until(async()=>{
            const view=await dom();
            return view.embedded===page&&(page!=='code'||view.projectId)&&(role!=='iris'||view.irisReady&&view.irisProject)&&view;
          },'程序画面没有就绪 '+page);
          if(page==='code'){
            scope={project_id:mounted.projectId};
            // Only the generated fixture project is attached. No user-selected directory.
            const root=path.join(profileDir,'Project');
            if(!fs.lstatSync(root).isDirectory())throw Error('隔离项目不可用');
            await core.call('workspace.project_navigation',{action:'attach',...scope,root});
          }
          if(role==='iris')scope={canvas:mounted.irisProject};
          if(role==='iris'&&!mounted.irisOpen){
            await desktop.uiAct({action:'click',key:'.ws-artist'});
            await until(async()=> (await dom()).irisOpen,'Iris 对话未展开');
          }
        }else{
          await desktop.uiAct({action:'expand_chat'});
          if(role==='workstation')scope={home_session:(await core.snapshot()).session_id};
        }
      }else if(catalog.get(role)?.source!=='installed')throw Error('未登记的程序页面 '+role);
      if(role==='iris')id='iris/'+scope.canvas;
      else if(role==='core')id=(await core.snapshot()).session_id;
      else{
        const result=await rpc({action:'program_open',program:role,...scope});
        if(result?.contact?.program!==role)throw Error('返回的程序身份不一致');
        id=result.session?.id;
      }
      if(!id)throw Error('缺少程序会话');
      program=role;module=docked?target:null;
      return {program,module:page||module,sessionId:id,scope:scope.project_id?'project':scope.home_session?'home':scope.canvas?'canvas':role==='core'?'home':'program'};
    },
    async capture(){
      if(!program||!module)return null;
      const view=await until(async()=>{
        try{return await desktop.programCapture(module);}
        catch(error){
          // Electron can publish a View before Chromium has produced its first frame.
          if(!/UnknownVizError|请先打开目标程序|截图没有可用画面|操作期间程序页面已变化/.test(error.message))throw error;
        }
      },'程序画面没有就绪 '+module,15000);
      const page=embedded[program];
      if(page){
        const current=await dom();
        if(current.embedded!==page||scope.project_id&&current.projectId!==scope.project_id||
           scope.canvas&&current.irisProject!==scope.canvas)throw Error('截图页面已变化');
      }else if(!(await desktop.state()).modules?.[module]?.visible)throw Error('截图目标已隐藏');
      if(!view.png||view.module!==module)throw Error('程序画面缺失');
      return Buffer.from(view.png,'base64');
    },
    async begin(task) {
      if(closed||!id||request||!task?.trim())throw Error('程序会话未就绪');
      marker='probe-'+randomUUID();
      generation=null;
      requestId=companion()?marker:randomUUID();
      sessions.set(marker,JSON.stringify([program,id,scope]));
      if(sessions.size>300)sessions.delete(sessions.keys().next().value);
      const start=performance.now(),message=homeOnly?task:marker+' '+task;
      if(homeOnly){
        const current=await core.snapshot();
        if(program!=='core'||current.session_id!==id)throw Error('首页会话已变化');
        if(current.messages?.some(m=>m.text===task))throw Error('请勿重复提交同一条联测消息');
        activeHomeText=message;
      }
      if(companion()){
        if(program==='iris'&&(await dom()).irisProject!==scope.canvas)throw Error('Iris 所在画布已变化');
        const sent=await desktop.uiAct({action:'type',selector:program==='iris'?'.ws-artist-text':'#message',text:message,submit:true});
        if(!sent.submitted)throw Error('程序尚未提交');
      }else{
        const before=await snapshot();
        if(before.agent?.id!==id)throw Error('程序绑定已变化');
        if(assignments[program])request=await dispatch(message);
        else await rpc({action:'send',id,...scope,message,request_id:requestId});
      }
      request??=await nextCall(20000);
      if(!companion()){
        const s=await snapshot();
        generation=s.agent?.generation;
        if(assignment){
          const inputs=s.messages?.filter(m=>m.generation===generation&&assignmentInput(m.text,program,message));
          if(assignment.generation!==generation||inputs?.length!==1||!inputs[0].id)throw Error('委派输入代次不一致');
          assignment.inputId=inputs[0].id;
        }
        if(s.agent?.id!==id||!Number.isSafeInteger(generation)||!s.messages?.some(m=>m.text?.includes(marker)))
          throw Error('当前会话未找到本轮输入');
      }
      const p=request.parsed;
      const row={program,requestId,turnId:request.id,generation,tools:p.toolNames,protocol:p.protocol,systemChars:p.systemLength,
        firstMs:Math.round(performance.now()-start),schema:p.toolSchemaDigest};
      records.push(row);
      return row;
    },
    tools() {
      if(!request)throw Error('没有待处理的程序请求');
      return request.tools||[];
    },
    // Only the interactive owner of this private home can consume the
    // request. Do not export headers, raw bodies, credentials or reasoning.
    homeTurn() {
      if(!homeOnly||program!=='core'||!request||!matchesHomeInput(request,activeHomeText))
        throw Error('没有匹配的首页回合');
      const {parsed:p,audit,seq,id:turn}=request;
      return {turn,seq,protocol:p.protocol,model:p.model,systemChars:p.systemLength,
        instructions:request.rawBody?.instructions??'',
        messages:p.messages.map(({role,text,tool_calls,tool_call_id})=>({role,text,tool_calls,tool_call_id})),
        tools:request.tools??[],sections:p.aieyraSections,
        tokensEstimate:p.estimatedPromptTokens,cache:audit.cache,checks:audit.checks,
        warnings:audit.issues.map(i=>i.code)};
    },
    async use(name,args={},text='') {
      if(!request||!request.parsed.toolNames.includes(name))throw Error('会话未提供工具 '+name);
      const previous=request,callId='call_'+randomUUID().replaceAll('-','');
      const start=performance.now();
      request=null;
      const issuedOn=accepted(await gateway.replyTurn(previous.id,{text,tool_calls:[{id:callId,name,arguments:args}]}),previous.id);
      request=await nextCall(65000);
      const data=verifyReceipt(request,callId);
      const row={program,name,ms:Math.round(performance.now()-start),
        bytes:Buffer.byteLength(JSON.stringify(data)),
        sameTools:previous.parsed.toolSchemaDigest===request.parsed.toolSchemaDigest,
        sameInstructions:previous.parsed.systemDigest===request.parsed.systemDigest};
      records.push(row);
      return {...row,data,issuedOn,callId,receiptId:toolId(request.parsed.lastToolResult),receiptTurnId:request.id};
    },
    // Canvas tools are terminal. Iris commits the action locally, without
    // sending a second model turn. Require both persisted state and UI text.
    async finishCanvas(fixture){
      if(program!=='iris'||!request?.parsed.toolNames.includes('iris_canvas')||fixture.projectId!==scope.canvas)
        throw Error('画布身份或权限不一致');
      const input=request.parsed.messages.filter(m=>m.role==='user').at(-1)?.text;
      if(!fixture.numbers.every(n=>input?.includes(n)))throw Error('画布编号未送达');
      const callId='call_'+randomUUID().replaceAll('-',''),turn=request;
      const issuedOn=accepted(await gateway.replyTurn(turn.id,{tool_calls:[{id:callId,name:'iris_canvas',arguments:fixture.args}]}),turn.id);
      request=null;
      await until(async()=>{
        const row=await fixture.read(marker);
        if(!row)return false;
        const view=await dom();
        return view.irisProject===scope.canvas&&view.irisOpen&&view.irisReply===row.reply;
      },'画布工具未在当前项目显示结果');
      return {issuedOn,callId,ackId:issuedOn,receipt:'canvas-commit',numbers:fixture.numbers,
        state:'completed',sameSession:true,confirmedSessionId:id,visibleReply:true};
    },
    async finish(text='本轮工具检查结束。') {
      if(!request||!text?.trim())throw Error('没有待收尾的请求');
      const last=request;
      request=null;
      const ackId=accepted(await gateway.replyTurn(last.id,{text}),last.id);
      if(companion()){
        await until(async()=>{
          const view=await dom();
          if(program==='iris')return view.irisProject===scope.canvas&&view.irisOpen&&view.irisReply===text;
          const s=await core.snapshot();
          return s.session_id===id&&s.messages?.some(m=>m.text===text&&m.state==='completed')&&view.latestReply===text;
        },'等待界面确认回复超时');
      }else{
        await until(async()=>{
          const s=await snapshot();
          if(s.agent?.state==='failed')throw Error('工具会话失败');
          return matchesReply(s,id,generation,marker,text,assignment?.inputId??requestId,assignment?'core_link':'user');
        },'等待程序确认回复超时');
        const check=await rpc({action:'program',program,...scope});
        if(check.session?.id!==id||check.contact?.program!==program)throw Error('程序会话在检查期间被替换');
      }
      const delegation=assignment?await confirmAssignment(text):undefined;
      return {program,state:'completed',sameSession:true,confirmedSessionId:id,ackId,visibleReply:companion(),delegation};
    },
    async close(){
      if(closed)return;
      closed=true;
      try{if(request)await gateway.replyTurn(request.id,{text:'隔离检查结束。'});}finally{await shell.close();}
    }
  };
}
