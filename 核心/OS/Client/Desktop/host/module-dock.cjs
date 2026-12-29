'use strict';
const registry=require('./modules/registry.cjs');
const paths=require('../src/paths.cjs');

const walk=['inventory','navigation','hub-profile','contact-lab'];
const actions=['open','detach','dock','close','restart'];
const board=['inspect','focus','trace','reset','search'];
const queries=['find','module','context','impact','trace','city','subsystems','doctor','telemetry','evidence_plan','heal_plan','review_digest','growth_status'];
const readOnly=['console_errors','read_dom'];
const steps=[...readOnly,'navigate','click','type','expand_chat','collapse_chat','hub_select','hub_search','hub_trace','hub_reset','frames_begin','frames_end'];
const operations={hub:['surface','health'],settings:['sol-response'],link:['seats','surface'],browser:['tabs'],servers:['list'],workspace:['projects'],'internal-link':['status']};
const schema=(properties={},required=[])=>({type:'object',properties,required});
const oneOf=values=>({type:'string',enum:values});
const string={type:'string'},bool={type:'boolean'};
function choice(key,value,values){
 if(!values.includes(value))throw Error('无效的 '+key+'，可选 '+values.join(' / '));
 return value;
}
function createHandlers({runtimeState,runtimeAction,runtimeHandoff,diagnostics,uiObserve,uiSense,uiWalk,identity,programCheck,programCapture,
 presence,navigate,uiAct,hubQuery,isolatedSandbox=false}){
 const state=()=>runtimeState()||{};
 const modules=()=> (state().catalog||[]).map(({id,title,host,detachable})=>({
  id,title,host,detachable:detachable!==false,aliases:id==='hub'?['center']:id==='code'?['coding']:[],
 }));
 const checkMatrix=()=>Object.fromEntries(Object.entries(operations).filter(([id])=>id==='internal-link'||modules().some(m=>m.id===id)));
 const resolve=(p,check=false)=>{
  const catalog=modules(),name=p.module;
  const id=catalog.find(m=>m.id===name||m.aliases.includes(name))?.id||name;
  choice('module',id,check?Object.keys(checkMatrix()):catalog.map(m=>m.id));
  return {...p,module:id};
 };
 const denyWrite=()=>{if(!isolatedSandbox)throw Error('日常实例仅允许只读观察，请在隔离沙箱执行交互。');};
 const handlers={
  state:runtimeState,diagnostics,ui_observe:uiObserve,identity,
  ui_sense:(args={})=>{
   if(Object.keys(args).length)throw Error('ui_sense 仅支持无参只读摘要');
   if(!uiSense)throw Error('当前实例未提供态势');
   return uiSense();
  },
  ui_walk:p=>{
   const action=choice('action',p.action,walk);
   if(action!=='inventory')denyWrite();
   return uiWalk(p);
  },
  program_check:p=>{
   const args=resolve(p,true);
   choice('operation',p.operation,operations[args.module]);
   if(args.module==='hub'&&p.operation==='surface'){
    choice('action',p.action??'inspect',board);
    if(p.action&&p.action!=='inspect')denyWrite();
   }
   if(args.module==='link'&&args.operation==='surface'){
    if(args.action!==undefined&&args.action!=='inspect'||Object.keys(args).some(k=>!['module','operation','action'].includes(k)))
     throw Error('Link 工位仅支持固定只读检查');
   }
   return programCheck(args);
  },
  program_capture:p=>programCapture(resolve(p)),
  module_action:p=>{
   const action=choice('action',p.action??'open',actions);
   if(['close','restart','dock'].includes(action))denyWrite();
   if(!p.module&&(!p.action||p.action==='open'))return runtimeAction(p);
   return runtimeAction(resolve(p));
  },
  ...(runtimeHandoff?{runtime_handoff:p=>runtimeHandoff(p.module?resolve(p):p)}:{}),
  presence:()=>({main_open:state().main_open!==false,frame:presence()}),
  settings:()=>{denyWrite();return navigate('settings');},
  ui_act:p=>{
   const action=choice('action',p.action,steps);
   if(!readOnly.includes(action))denyWrite();
   if(p.surface!==undefined)choice('surface',p.surface,['home','hub','all']);
   return uiAct(action==='navigate'?resolve(p):p);
  },
  hub_query:p=>hubQuery({...p,action:choice('action',p.action??p.operation,queries)}),
  describe:()=>{
   const catalog=modules(),module=oneOf(catalog.flatMap(m=>[m.id,...m.aliases]));
   const matrix=checkMatrix(),node={nodeId:string,neuron:string,query:string};
   const params={
    ui_walk:schema({action:oneOf(walk)},['action']),
    program_check:schema({module,operation:oneOf([...new Set(Object.values(matrix).flat())]),action:oneOf(board),...node},['module','operation']),
    program_capture:schema({module},['module']),
    module_action:schema({module,action:{...oneOf(actions),default:'open'},x:{type:'integer'},y:{type:'integer'},drawer:oneOf(['people']),fromTab:bool}),
    runtime_handoff:schema({module,force:bool,upgrade:bool}),
    ui_act:schema({action:oneOf(steps),module,surface:oneOf(['home','hub','all']),key:string,selector:string,point:{type:'array',minItems:2,maxItems:2,items:{type:'number'}},
      text:{type:'string',maxLength:4096},submit:bool,limit:{type:'integer',minimum:1,maximum:100},...node},['action']),
    hub_query:schema({action:oneOf(queries),query:string,nodeId:string,targets:{type:'array',maxItems:32,items:string},view:oneOf(['all','requests','host','summary','alerts','config','blindspots','hygiene','full']),windowHours:{type:'integer',minimum:1,maximum:168},maxRows:{type:'integer',minimum:1,maximum:2000},limit:{type:'integer',minimum:1,maximum:50}},['action']),
   };
   return {ok:true,schema:'aieyra.desktop-dock.describe/1',protocol:'aieyra-module/1',
    handlers:Object.fromEntries(['ping',...Object.keys(handlers)].map(name=>[name,params[name]||schema()])),modules:catalog,
    ui_walk:isolatedSandbox?walk:['inventory'],program_check:matrix,module_action:isolatedSandbox?actions:['open','detach'],surface:board,ui_act:isolatedSandbox?steps:readOnly,hub_query:queries,
    arguments:{navigate:['module'],click:['key | selector | point'],type:['text'],focus:['nodeId'],hub_select:['nodeId'],hub_trace:['nodeId'],
     hub_search:['query'],search:['query'],module:['nodeId'],trace:['nodeId'],impact:['nodeId'],find:['query'],city:['query']},
    isolated_sandbox:isolatedSandbox,write_actions_enabled:isolatedSandbox};
  },
 };
 return handlers;
}

function createModuleDock(options){
 const {config,version,buildId=''}=options;
 let published;
 async function start(){
  published=await registry.publish({id:'os',configDir:paths.dataDir(config),version,buildId,handlers:createHandlers(options)});
 }
 return {start,close:()=>published?.close()};
}
module.exports={createModuleDock,createHandlers};
