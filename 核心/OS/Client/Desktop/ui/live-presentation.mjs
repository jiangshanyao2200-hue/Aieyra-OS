// Only a module explicitly registered by the owning page can be refreshed.
// Each request has a new import URL even if a view is detached and remounted.
let revision=0;
export function watchPresentation(url,apply){
 if(typeof window==='undefined')return ()=>{};
 let generation=0,closed=false;
 const load=async ticket=>{
  const next=new URL(url);
  next.searchParams.set('_aieyra_code',String(++revision));
  try{
   const candidate=await import(next.href);
   if(closed||ticket!==generation)return false;
   return (await apply(candidate))!==false;
  }catch(error){
   if(!closed&&ticket===generation)console.warn('界面模块更新失败',url.pathname,error);
   return false;
  }
 };
 const reload=event=>{
  const detail=event.detail;
  if(closed||!Array.isArray(detail)||!detail.includes(url.href))return;
  const job=load(++generation).then(applied=>({file:url.href,applied}));
  if(Array.isArray(detail.receipts))detail.receipts.push(job);
 };
 window.addEventListener('aieyra:presentation-updated',reload);
 return ()=>{
  closed=true;++generation;
  window.removeEventListener('aieyra:presentation-updated',reload);
 };
}
