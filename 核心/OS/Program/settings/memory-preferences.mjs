// AI-CHAIN: settings.main -> core.rpc | The host owns memory consent and the per-request limit. | eyra | eyra.chat
export function setupMemoryPreferences(api,doc){
 const toggle=doc.getElementById('memory-enabled'),budget=doc.getElementById('memory-budget');
 const status=doc.getElementById('memory-state');
 let snapshot,visible=false,saving=false,resyncNeeded=false,epoch=0,disposed=false;
 function render(message){
  const value=snapshot?.settings,on=value?.memory_enabled===true;
  toggle.disabled=!snapshot||saving;
  budget.disabled=!on||saving;
  toggle.setAttribute('aria-checked',String(on));
  toggle.textContent=snapshot?(on?'已开启':'已关闭'):'未读取';
  if(value){
   const saved=String(value.memory_surface_tokens);
   let custom=budget.querySelector('[data-custom]');
   if(custom&&custom.value!==saved)custom.remove();
   if(!Array.from(budget.options).some(opt=>opt.value===saved)){
    const entry=doc.createElement('option');entry.dataset.custom='';entry.value=saved;
    entry.textContent='自定义 · '+saved;budget.append(entry);
   }
   budget.value=saved;
  }
  status.textContent=message||(on?'每次只带少量偏好。需要时再回忆原文和日记。':'关闭时不读写长期记忆，已有记录保留。');
 }
 async function load(patch){
  if(disposed||!visible||saving||patch&&!snapshot)return;
  const mine=++epoch;
  saving=!!patch;
  if(!patch){snapshot=undefined;resyncNeeded=false;}
  render(patch?'正在保存':'正在读取');
  let needResyncAfter=false;
  try{
   const r=await api.onboard({action:'onboarding_preferences',...(patch?{patch,expected_version:snapshot.version}:{})});
   if(disposed||mine!==epoch)return;
   if(!r?.ok||!r.version||typeof r.settings?.memory_enabled!=='boolean'||!Number.isFinite(r.settings?.memory_surface_tokens)){
    throw new Error('preferences');
   }
   snapshot=r;
   saving=false;
   render();
   needResyncAfter=resyncNeeded&&visible;
  }catch{
   if(disposed||mine!==epoch)return;
   saving=false;
   if(patch){
    if(!visible){
     resyncNeeded=true;
     render('设置已变化，请核对当前值后重试。');
     return;
    }
    resyncNeeded=false;
    const reloadPromise=load();
    const reloadEpoch=epoch;
    await reloadPromise;
    if(!disposed&&visible&&epoch===reloadEpoch&&snapshot)render('设置已变化，请核对当前值后重试。');
    return;
   }
   render('未能读取记忆设置，请重新打开个人设置。');
  }finally{
   if(mine===epoch&&!disposed){
    saving=false;
    toggle.disabled=!snapshot;budget.disabled=!snapshot?.settings.memory_enabled;
   }
  }
  if(needResyncAfter&&!disposed&&visible&&mine===epoch){
   resyncNeeded=false;
   await load();
  }
 }
 toggle.onclick=()=>snapshot&&load({memory_enabled:!snapshot.settings.memory_enabled});
 budget.onchange=()=>snapshot?.settings.memory_enabled&&load({memory_surface_tokens:Number(budget.value)});
 return {
  visibility(next){
   if(visible===next||disposed)return;
   visible=next;
   if(visible){
    if(saving)resyncNeeded=true;
    else void load();
   }else if(!saving)epoch++;
  },
  close(){disposed=true;resyncNeeded=false;epoch++;toggle.onclick=budget.onchange=null;}
 };
}
