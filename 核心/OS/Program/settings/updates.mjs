// AI-CHAIN: settings.main -> desktop.ipc | settingsUpdates 用户可见时读取更新事务
export function setupUpdates(api,doc){
 const $=id=>doc.getElementById(id);
 const phases={disabled:'本地构建',login_required:'需要登录',idle:'等待检查',available:'发现新版本',reviewed:'核对完成',needs_build:'需要重新编译',validated:'验证通过',waiting_idle:'等待空闲',handoff:'正在交接',committed:'更新完成',rolled_back:'已回滚',rejected:'本次不采用',failed:'更新未完成',deferred:'已暂缓',prepared:'候选已准备'};
 let visible=false,closed=false,busy=false,refreshPending=false,timer,state,assist;
 const actions=['check','review','quick','defer','assist'];
 const button=key=>$('update-'+key);
 function paint(s){
  const running=s.quick?.running||!!s.operation||['waiting_idle','handoff'].includes(s.phase);
  const ready=s.enabled&&!running&&s.phase!=='login_required',pending=ready&&s.release&&!['committed','idle'].includes(s.phase);
  // Only suppress an impossible transfer. Legacy and manual channels keep their own controls.
  const download=pending&&!s.manual&&s.release.download;
  const blocked=download?.requiresBaseline?'本机的官方文件清单缺失或无效。可请 Sera 查看原因，修复后再检查更新。':
    download?.kind==='unavailable'?'此版本没有匹配当前设备的更新包，请稍后再检查。':'';
  $('release-version').textContent=s.currentVersion||'';
  $('release-phase').textContent=phases[s.phase]||'正在核对';
  $('release-message').textContent=s.quick?.text||(s.phase==='available'&&blocked)||s.reason||(s.phase==='login_required'?'登录 Aieyra 后可检查更新。':s.phase==='idle'&&s.checkedAt?'本次检查没有发现新版本。':'检查只读取版本信息。安装前会核对签名和本地修改。');
  const local=s.local;
  if(!s.enabled){
   const hints={current:'运行版本与磁盘程序一致，文件摘要已核对。',restart:'磁盘上已有另一构建。保留当前工作，重启后加载。',damaged:'程序文件与构建记录不一致，请先核对本机文件。',unknown:local?.reason||'无法确认当前文件版本。'};
   $('release-message').textContent=hints[local?.state]||'可核对正在运行的版本和磁盘程序。此版本未启用官方更新。';
  }
  const facts=$('release-facts');facts.replaceChildren();
  function add(label,value){
   const line=doc.createElement('div'),dt=doc.createElement('dt'),dd=doc.createElement('dd');
   dt.textContent=label;dd.textContent=value;line.append(dt,dd);facts.append(line);
  }
  if(local?.running)add('运行版本',local.running.slice(0,12));
  if(local?.installed)add('磁盘版本',local.installed.slice(0,12));
  if(local?.builtAt)add('构建时间',new Date(local.builtAt).toLocaleString());
  if(s.enabled)add('安装渠道',typeof s.channel==='string'?s.channel:'官方渠道');
  if(s.release)add('目标版本',s.release.version);
  // A queued offer can supersede the rollback before this page is opened.
  const last=s.lastResult;
  if(s.enabled&&s.phase!=='login_required'&&last?.version&&['rolled_back','failed'].includes(last.phase)
    &&(last.version!==s.release?.version||last.phase!==s.phase)){
   add('上次更新',last.version+' · '+phases[last.phase]);
  }
  if(blocked&&s.phase!=='available')add('安装条件',blocked);
  if(s.checkedAt)add('上次检查',new Date(s.checkedAt).toLocaleString());
  if(s.impact){
   const c=s.impact.counts;
   add('变更范围','配置 '+c.config+' · 扩展 '+c.extensions+' · 源码与资源 '+c.source+' · 程序 '+c.compiled);
   if(s.impact.conflicts.length)add('冲突文件',s.impact.conflicts.join(' / '));
  }
  if(s.reviewDigest)add('本地修改',(s.localChanges||0)+' 项 · '+(s.conflicts||0)+' 项冲突');
  add('更新方式',s.enabled?'核对后安装 · 任务空闲时重启':'随本地构建更新');
  button('check').disabled=s.enabled&&!ready;
  button('check').textContent=s.enabled?'检查更新':'核对本机版本';
  button('assist').hidden=!ready;
  button('review').hidden=!pending||s.manual||!!blocked||!!s.reviewDigest;
  button('defer').hidden=!pending||s.manual||!['available','reviewed','needs_build','prepared','validated'].includes(s.phase);
  button('quick').hidden=!pending||s.manual||!!blocked||!s.reviewDigest||!!s.conflicts||s.phase==='needs_build';
  for(const key of actions.slice(1))button(key).disabled=!ready;
  // A restarted desktop can show a recovered plan before the helper has
  // written its final receipt. Keep only this visible, unresolved view live.
  const recovering=s.enabled&&s.phase==='prepared'&&s.release?.id&&!s.candidateDigest;
  if(visible&&(running||recovering))timer=setTimeout(()=>request('status'),running?1200:3000);
 }
 async function request(action){
  if(closed||!visible)return;
  // 状态读取可以合并，按钮动作不可重放。旧回执不覆盖读取期间收到的新版通知。
  if(busy){if(action==='status')refreshPending=true;return;}
  clearTimeout(timer);busy=true;
  for(const key of actions)button(key).disabled=true;
  const p={action:action==='review'?'review_update':action==='check'&&!state.enabled?'integrity':action};
  if(action==='assist'){
   if(assist?.session_id!==state.homeSession)assist={session_id:state.homeSession,request_id:crypto.randomUUID()};
   Object.assign(p,assist);
  }
  if(['quick','defer','review'].includes(action))p.release_id=state?.release?.id;
  // Bind a one-click decision to the review visible in this window.
  if(action==='quick'||action==='defer')Object.assign(p,{
   expected_phase:state.phase,review_round:state.reviewRound||'',review_digest:state.reviewDigest||'',candidate_digest:state.candidateDigest||''
  });
  if(action!=='status')$('release-message').textContent=action==='review'?'正在下载和核对文件…':'正在处理…';
  try{
   const r=await api.settingsUpdates(p);
   if(r?.ok===false||!r)throw Error(r?.error||'无法读取更新状态');
   if(closed)return;
   state=r;if(r.accepted)assist=null;
   if(!visible||refreshPending)return;
   delete $('updates-tab').dataset.available;
   paint(state);
   if(r.accepted){$('release-message').textContent='已交给 Sera，可在设置会话中查看核对结果。';}
  }catch(err){
   if(closed||!visible||refreshPending)return;
   // On refusal, refresh the evidence under the buttons without replaying the decision.
   if(action==='quick'||action==='defer'){
    try{
     const current=await api.settingsUpdates({action:'status'});
     if(current&&current.ok!==false)state=current;
    }catch{}
    if(closed||!visible||refreshPending)return;
   }
   if(state)paint(state);else button('check').disabled=false;
   $('release-message').textContent=err.message;
  }finally{
   busy=false;
   if(refreshPending){refreshPending=false;if(visible&&!closed)void request('status');}
  }
 }
 // 登录恢复后可能仍是原候选，不一定有新版通知。只重读状态，不重放确认。
 let accountQueued=false;
 const stopAccount=api.onAccountChanged?.(()=>{
  if(closed||!visible||accountQueued)return;
  accountQueued=true;
  queueMicrotask(()=>{accountQueued=false;void request('status');});
 });
 const unsubscribe=api.onSettingsChanged?.(change=>{
  if(closed||change?.method!=='updateAvailable')return;
  $('updates-tab').dataset.available='true';
  if(visible)void request('status');
 });
 for(const key of actions)button(key).onclick=()=>request(key==='check'&&!state?'status':key);
 return {visibility(shown){visible=shown;clearTimeout(timer);if(shown)void request('status');},close(){if(closed)return;closed=true;clearTimeout(timer);if(typeof unsubscribe==='function')unsubscribe();if(typeof stopAccount==='function')stopAccount();}};
}
