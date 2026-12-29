// A renderer keeps ownership until durable saving succeeds. A late timeout
// from an earlier transfer cannot reactivate a page leased by its successor.
export function bindCanvasHandoff(api,{workspace,saveCode,resumeCode,onError=()=>{}}){
 const held=new Map();
 const resume=(program,id)=>{
  if(held.get(program)!==id)return;
  held.delete(program);
  if(program==='workspace')workspace?.resumeEditor();
  if(program==='code')resumeCode?.();
 };
 return api.workspaceOnPrepareClose?.(async({type,program,id})=>{
  if(type==='resume-drafts'){resume(program,id);return;}
  if(type!=='prepare-drafts'||!['code','workspace'].includes(program))return;
  held.set(program,id);
  let ok=false;
  try{
   if(program==='workspace')await workspace?.releaseEditor?.();
   else await saveCode?.();
   ok=true;
  }catch(error){onError(error.message);}
  if(held.get(program)!==id)return;
  try{
   const result=await api.canvasPrepared({id,program,ok});
   if(!ok||result?.ok===false)resume(program,id);
  }catch(error){resume(program,id);onError(error.message);}
 });
}
