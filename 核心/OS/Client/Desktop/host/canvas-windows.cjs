'use strict';
const {createProgramDrafts}=require('./program-drafts.cjs');
const {inlineState}=require('./dock-surfaces.cjs');

// AI-CHAIN: topbar.order -> desktop.extensions | Code 和 Workspace 的独立窗接管原项目 | topbar, workspace | topbar.detach, workspace.entry
const canvasPage=id=>id==='code'||id==='workspace';

// The inline programs share the home renderer. The detached page has a
// different renderer, so each transfer needs a save acknowledgement from
// the previous owner. A cold launch has no former editor to wait for.
function createCanvasWindows({extensions,home,window,activePage,navigate}){
 const gates=new Map(),moving=new Set();
 const detached=id=>extensions.window(id)?.placement==='detached';
 function authorize(id,sender){
  const separate=detached(id);
  if(!canvasPage(id)||!sender||sender!==(separate?extensions.contents(id):home()))
   throw Error('程序窗口已切换，请在当前窗口继续操作');
  if(separate)return;
  if(!gates.has(id))gates.set(id,createProgramDrafts({
   contents:home,channel:'workspace:workspacePrepareClose',program:id,hold:true
  }));
 }
 function resume(){
  for(const [id,gate] of gates)if(!moving.has(id)&&!detached(id))gate.resume();
 }
 function acknowledge(sender,p){
  const gate=gates.get(p.program);
  if(!gate)throw Error('程序尚未准备交接');
  return gate.acknowledge(sender,p);
 }
 function adapter(id,base){
  return {...base,
   state:()=>inlineState(base.state(),window(),home(),activePage(),id),
   open:()=>detached(id)?base.open():navigate(id),
   close:()=>detached(id)?base.close():activePage()===id?navigate('home'):{ok:true},
   async detach(args){
    if(detached(id))return base.open();
    moving.add(id);
    try{
     await gates.get(id)?.prepare();
     const result=await base.detach(args);
     await extensions.ready(id);
     return result;
    }catch(error){
     // A failed document load must not strand the only editable page in
     // an empty shell. The normal dock path still guards any live editor.
     if(detached(id))await base.dock();
     throw error;
    }finally{moving.delete(id);resume();}
   },
  };
 }
 function notifyOrder(payload){
  const native=detached('workspace'),target=native?extensions.contents('workspace'):home();
  if(target&&!target.isDestroyed())target.send(native?'extension:canvasOrder':'workspace:canvasOrder',payload);
 }
 return {authorize,acknowledge,adapter,resume,notifyOrder};
}
module.exports={canvasPage,createCanvasWindows};
