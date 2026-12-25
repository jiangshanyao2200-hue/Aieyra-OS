'use strict';
const {waitForPage}=require('./dock-surfaces.cjs');

// Only collect typed error metadata. Arbitrary messages, URLs and stacks may
// contain conversation content even when their source is a first-party page.
function createErrorJournal(){
 const entries=[],bound=new WeakSet();
 const push=entry=>{entries.push(entry);if(entries.length>100)entries.shift();};
 function attach(wc,page=''){
  if(!wc||wc.isDestroyed()||bound.has(wc))return;
  bound.add(wc);
  const label=String(page||'').replace(/[^a-z0-9._-]/gi,'').slice(0,48);
  const record=(kind,level,line)=>{
   push({at:new Date().toISOString(),contents_id:wc.id,...(label?{page:label}:{}),kind,level,line:Number.isSafeInteger(line)?line:0});
  };
  wc.on('console-message',(event,level,message,line)=>{
   const data=typeof level==='object'?level:event;
   const severity=data?.level??level;
   if(severity!=='error'&&severity!==3)return;
   const value=String(data?.message??message??'');
   const error=value.match(/\b(TypeError|RangeError|SyntaxError|ReferenceError|URIError|Error)\b/)?.[1]||'error';
   record(/^Uncaught|unhandled rejection/i.test(value)?'pageerror':'console.error',error,data?.lineNumber??line);
  });
  wc.on('render-process-gone',()=>record('renderer-gone','error',0));
 }
 function recordIpcError(method,code='Error',contentsId=0){
  const cleanMethod=String(method||'').replace(/[^a-z0-9._:/-]/gi,'').slice(0,64)||'unknown';
  const cleanCode=String(code||'Error').replace(/[^a-z0-9._-]/gi,'').slice(0,64)||'Error';
  push({at:new Date().toISOString(),contents_id:Number.isSafeInteger(contentsId)?contentsId:0,page:'ipc',kind:'ipc.error',method:cleanMethod,level:cleanCode,line:0});
 }
 return {
  attach,
  recordIpcError,
  read:(wc,limit)=>entries.filter(row=>row.contents_id===wc.id).slice(-limit),
  readAll:(limit=20)=>entries.slice(-limit),
  stats:()=>{
   const byKind={},byPage={};
   for(const row of entries){
    byKind[row.kind]=(byKind[row.kind]||0)+1;
    const p=row.page||('wc:'+row.contents_id);
    byPage[p]=(byPage[p]||0)+1;
   }
   return {total:entries.length,byKind,byPage};
  },
 };
}

// Runs only in the shell or the board. No selector can address arbitrary
// HTML, files, settings, external documents, or a hidden input.
async function perform(p){
 const shown=n=>!!n&&n.isConnected&&!n.closest('[inert],[hidden]')&&n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!!n.getClientRects().length;
 const byId=id=>document.getElementById(id);
 const canvas=byId('workspace-module-view');
 const iris=p.includeReply&&shown(canvas)?canvas.querySelector('.iris-chat-layer'):null;
 const summary=()=>{
  const nodes=[...document.querySelectorAll('#conversation-content .chat-entry')].filter(shown);
  const assistant=nodes.filter(n=>n.matches('.eyra:not(.progress):not(.talk):not([data-thought=true]):not([data-system=true]):not([data-greeting=true])')).at(-1);
  const voice=byId('voice'),stage=byId('answer-stage');
  const current=shown(voice)&&!!voice.textContent.trim()&&!['status','work','thinking','question'].includes(stage?.dataset.kind);
  const receipts=[...document.querySelectorAll('#conversation .turn-tool-lines,#conversation .turn-tool-round,#conversation .chat-work-status')].filter(shown);
   const code=byId('code-module-view');
   const embedded=p.includeReply&&['code','workspace','operations'].find(name=>shown(byId(name+'-module-view')));
   return {view:document.body.dataset.view||'',expanded:document.body.dataset.chatExpanded==='true',
    ...embedded&&{embedded},
    ...embedded==='code'&&/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(code.dataset.projectId)&&{projectId:code.dataset.projectId},
    ...iris&&{irisOpen:shown(iris.querySelector('.ws-artist-text')),
      irisProject:/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(canvas.dataset.projectId)?canvas.dataset.projectId:null,
      irisReady:shown(iris.querySelector('.ws-artist'))||shown(iris.querySelector('.ws-artist-text')),
      irisReply:[...iris.querySelectorAll('.ws-answer')].filter(shown).at(-1)?.innerText?.trim().slice(0,512)||''},
   messageCount:nodes.length+Number(current),toolCards:{visible:receipts.length,streaming:receipts.some(r=>r.closest('[data-streaming=true]'))},
   ...p.includeReply&&{latestReply:(current?voice:assistant?.querySelector('.chat-text'))?.innerText?.trim().slice(0,512)||'',streaming:current?stage.dataset.kind!=='final':assistant?.dataset.streaming==='true'}};
 };
 if(p.action==='chat')return summary();
 const allowed=['dock-home','dock-hub','api-bubble','dock-link','dock-sessions','dock-contacts','browser-bubble',
  'dock-code','dock-workspace','dock-operations',
  'eyra-trigger','message','send','hub-module-toggle','hub-viz-toggle','hub-view','hub-node-card','hub-doc-view','conversation','composer'];
 const key=p.key??p.selector;
 let target;
 if(p.point){
  const [x,y]=p.point;
  if(x<0||y<0||x>=innerWidth||y>=innerHeight)throw Error('坐标超出可见区域');
  target=document.elementFromPoint(x,y)?.closest('button,textarea,input,[data-node]');
 }else if(key){
   if(iris&&['.ws-artist','.ws-artist-text'].includes(key))target=iris.querySelector(key);
   else if(/^#?[a-z][a-z0-9-]{0,63}$/i.test(key))target=byId(key.replace(/^#/,''));
  else if(/^\.(hub-[\w-]{1,48})$/.test(key)||/^\[data-(?:node|aidebug)="[a-z0-9_.:-]{1,80}"\]$/i.test(key))target=document.querySelector(key);
 }else return summary();
 const inBoard=target?.closest('#hub-view');
 const artist=iris&&target&&iris.contains(target)&&target.matches('.ws-artist,.ws-artist-text');
 if(!target||!artist&&!allowed.includes(target.id)&&!(inBoard&&target.matches('button:not(#hub-doc-save,#hub-md-toggle),.hub-neuron,input[type=search]')))throw Error('请选择受支持的顶栏、聊天或主板控件');
 const r=target.getBoundingClientRect(),visible=shown(target)&&r.right>0&&r.bottom>0&&r.x<innerWidth&&r.y<innerHeight;
 const control={id:target.id||target.dataset.node||'',visible,disabled:target.disabled===true,bounds:[r.x,r.y,r.width,r.height]};
 if(p.action==='read_dom')return control;
 if(!visible||control.disabled||document.querySelector('dialog:modal'))throw Error('控件不可见、不可用或被对话框遮挡');
 if(p.action==='type'){
   const irisInput=artist&&target.matches('textarea.ws-artist-text');
   if(target.id!=='message'&&!irisInput&&!(inBoard&&target.matches('input[type=search]')))throw Error('只支持首页、Iris 输入框与主板搜索框');
  if(target.readOnly)throw Error('该输入框只读');
   if(p.submit&&(!irisInput&&target.id!=='message'||!p.text.trim()))throw Error('只允许提交有效的对话消息');
   if(irisInput&&target.value.trim())throw Error('Iris 有未提交的草稿');
  target.focus({preventScroll:true});
  target.value=p.text;
  target.dispatchEvent(new Event('input',{bubbles:true}));
  if(p.submit){
   // Input and the send button have separate layout/opacity transitions.
   // Never submit an edited draft, or repeat a click while awaiting the RPC.
   const send=irisInput?iris.querySelector('.ws-primary'):byId('send'),end=performance.now()+1600;
   while((!shown(send)||send.disabled)&&performance.now()<end)await new Promise(done=>setTimeout(done,32));
   const sameSurface=irisInput?shown(canvas)&&iris.contains(send)&&iris.querySelector('.ws-artist')?.dataset.state!=='active':document.body.dataset.view==='home';
   if(target.value!==p.text||!shown(target)||!shown(send)||send.disabled||!sameSurface||
      document.querySelector('dialog:modal'))throw Error('发送前页面或草稿已变化');
   send.click();
  }
  return {...control,typed:p.text.length,submitted:!!p.submit};
 }
 if(target.matches('.hub-neuron'))return {nodeId:target.dataset.node};
 if(!target.matches('button,textarea,input'))throw Error('该控件不可点击');
 const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
 if(!p.point&&!target.contains(hit))throw Error('控件中心被遮挡');
 target.click();
 return control;
}

function createActions({journal,programView,home,runtimeAction,boardSurface,navigate,observe,activePage,isSandbox}){
 let busy=false;
 const read=async(wc,p)=>{
  const result=await wc.executeJavaScript('(async()=>{try{return {value:await ('+perform.toString()+')('+JSON.stringify(p)+')}}catch(e){return {error:e.message}}})()');
  if(result.error)throw Error(p.action+' · '+result.error);
  return result.value;
 };
 async function run(p){
  const {action}=p;
  if(!isSandbox&&!['console_errors','read_dom'].includes(action))throw Error('日常实例仅允许只读观察');
  if(action==='frames_begin'||action==='frames_end'){
   const {frameSample}=require('../../../../../中枢/AIDEBUG/desktop-probe.cjs');
   return {ok:true,sample:await frameSample(home,action==='frames_begin')};
  }
  if(action.startsWith('hub_'))return boardSurface({action:action==='hub_select'?'focus':action.slice(4),nodeId:p.nodeId??p.neuron,query:p.query});
  if(action==='navigate'){
   const module=p.module;
   await runtimeAction({module,action:'open'});
   const ui=await waitForPage(async()=>{
    const result=await observe();
    const ready=result.surfaces.some(s=>s.visible&&!s.loading&&!s.crashed&&(
     // Opening Contacts addresses its own window. A selected tab on the
     // home drawer can be stale, and a detached chat has a different owner.
     module==='contacts'?s.id===safeId(module)&&['contacts-view','group-view','growth-room-view'].includes(s.view):
     module==='hub'?s.view==='hub-view':module==='home'?s.id===home.id&&s.view==='home':
     s.id===safeId(module)||s.id===home.id&&activePage()===module&&[module+'-view',module+'-module-view'].includes(s.view)));
    return ready&&result;
   },'导航后目标页面未就绪');
   return {ok:true,module,...ui};
  }
  const which=p.surface||'home';
  if(action==='console_errors'){
   const limit=p.limit??20;
   if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('limit 范围为 1 至 100');
   if(which==='all')return {ok:true,surface:'all',errors:journal.readAll(limit),stats:journal.stats()};
   const view=programView(which),wc=view.contents;
   if(which==='home'&&wc!==home)throw Error('首页已变化');
   return {ok:true,errors:journal.read(wc,limit)};
  }
  const view=programView(which),wc=view.contents;
  if(which==='home'&&wc!==home)throw Error('首页已变化');
  if(action==='expand_chat'||action==='collapse_chat'){
   const expand=action==='expand_chat';
   if(which!=='home')throw Error('请使用 home 表面');
   if(expand)navigate('eyra');
   else await read(wc,{action:'click',key:'#dock-home'});
   const chat=await waitForPage(async()=>{
    const summary=await read(wc,{action:'chat',includeReply:true});
    return summary.view==='home'&&summary.expanded===expand&&summary;
   },'首页对话栏尚未切换');
   return {ok:true,...chat};
  }
  if(!['click','type','read_dom'].includes(action))throw Error('未知单步操作');
  const {key,selector,point,text,submit}=p;
  if([key,selector,point].filter(v=>v!==undefined).length>1||
    [key,selector].some(v=>v!==undefined&&(typeof v!=='string'||!v||v.length>128))||
    point!==undefined&&(action!=='click'||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)))throw Error('请指定一个 key、selector 或 point');
  if(action==='click'&&!key&&!selector&&!point)throw Error('click 需要 key、selector 或 point');
  if(action==='type'&&(typeof text!=='string'||text.length>4096||submit!==undefined&&typeof submit!=='boolean'))throw Error('type 需要不超过 4096 字的 text 和可选布尔值 submit');
  const before=activePage();
  const result=await read(wc,{action,key,selector:selector??(action==='type'&&!key?'#message':undefined),point,text,submit,includeReply:isSandbox});
  if(result.nodeId)return boardSurface({action:'focus',nodeId:result.nodeId});
  if(action==='click'&&result.id==='dock-hub'&&before!=='hub'){
   await waitForPage(()=>activePage()==='hub'||safeId('hub'),'中枢未打开');
   await boardSurface({action:'inspect'});
  }else if(action==='click'&&result.id==='dock-hub'){
   await waitForPage(()=>activePage()!=='hub','中枢尚未收起');
  }else if(action==='click'&&result.id==='dock-home'){
   await waitForPage(()=>activePage()==='home','首页尚未就绪');
  }
  return {ok:true,...result,...action==='click'&&await observe()};
 }
 function safeId(module){try{return programView(module).contents.id;}catch{return null;}}
 return async p=>{
  if(busy)throw Error('上一步界面操作尚未结束');
  busy=true;
  try{return await run(p);}finally{busy=false;}
 };
}
module.exports={createErrorJournal,createActions};
