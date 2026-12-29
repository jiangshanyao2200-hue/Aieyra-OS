// AI-CHAIN: settings.main -> desktop.ipc | settingsUpdates 用户可见时读取更新事务
// Keep build and verification identifiers in the expandable record.
const humanText=value=>typeof value==='string'?value.replace(/\b[0-9a-f]{8,}\b/gi,'…').trim():'';
function versionText(value,fallback='未提供'){
 const label=humanText(value).replace(/[-+.\s]*….*$/,'').trim();
 return label||fallback;
}
export function setupUpdates(api,doc){
 const $=id=>doc.getElementById(id);
 const phases=Object.assign(Object.create(null),{disabled:'本地构建',login_required:'需要登录',idle:'等待检查',available:'发现新版本',reviewed:'核对完成',needs_build:'需要重新编译',validated:'验证通过',waiting_idle:'等待空闲',handoff:'正在交接',committed:'更新完成',rolled_back:'已回滚',rejected:'本次不采用',failed:'更新未完成',deferred:'已暂缓',prepared:'候选已准备'});
 const formatTime=value=>{if(!value)return '';const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString():'';};
 let visible=false,closed=false,busy=false,refreshPending=false,timer,state,assist;
 let accountEpoch=0;
 const repository=setupRepository(api,doc,()=>state,controls);
 const signedIn=s=>s?.phase!=='login_required'&&
  (s?.repositorySignedIn??s?.signedIn??(!repository&&s?.enabled))===true;
 const actions=['check','review','quick','defer','assist'];
 const button=key=>$('update-'+key);
 const running=s=>s?.quick?.running||!!s?.operation||['waiting_idle','handoff'].includes(s?.phase);
 function controls(){
  const s=state,repo=repository?.snapshot();
  const ready=signedIn(s)&&!running(s)&&!busy&&!repo?.busy;
  const system=!!(s?.enabled&&s?.release?.id&&!['committed','idle'].includes(s.phase)&&!s.manual);
  const download=system&&s.release.download;
  const eligible=system&&!download?.requiresBaseline&&download?.kind!=='unavailable';
  const review=eligible&&!s.reviewDigest&&signedIn(s);
  button('check').disabled=s?!ready:!!busy;
  button('check').textContent=repo?.checking||busy==='check'?'检查中…':s?'检查更新':'重新读取状态';
  button('review').hidden=!review;
  button('review').disabled=!ready||!review;
  button('quick').hidden=!!review;
  button('quick').disabled=!ready||(system?
    !eligible||!s.reviewDigest||!!s.conflicts||s.phase==='needs_build':!repo?.updates);
  button('quick').textContent=system||!repo?.updates?'立即更新':'选择更新文件';
  button('assist').hidden=!s?.enabled||!signedIn(s);
  button('defer').hidden=!system||!signedIn(s)||!['available','reviewed','needs_build','prepared','validated'].includes(s.phase);
  for(const key of ['defer','assist'])button(key).disabled=!ready||button(key).hidden;
  button('rollback').disabled=!ready||!repo?.backup;
  $('rollback-note').textContent=!signedIn(s)?'':repo?.backup?'可恢复上次共创文件更新前的备份。':
   repo?.checked?'当前没有可安全恢复的共创文件备份。':'检查更新后可查看能否恢复上次文件备份。';
 }
 function paint(s){
  clearTimeout(timer);timer=undefined;
  const active=running(s),auth=signedIn(s);
  repository?.status(s.repositorySignedIn===true&&auth,active);
  const pending=s.enabled&&auth&&s.release&&!['committed','idle'].includes(s.phase);
  // Only suppress an impossible transfer. Legacy and manual channels keep their own controls.
  const download=pending&&!s.manual&&s.release.download;
  const blocked=download?.requiresBaseline?'本机的官方文件清单缺失或无效。可请 Sera 查看原因，修复后再检查更新。':
    download?.kind==='unavailable'?'此版本没有匹配当前设备的更新包，请稍后再检查。':'';
  $('release-account').textContent=auth?'Aieyra 已登录':'未登录';
  $('release-account').dataset.signedIn=String(auth);
  $('release-version').textContent=versionText(s.currentVersion,'本机构建');
  $('release-latest').textContent=!s.enabled?'本机构建':!auth?'登录后检查':s.release?.version?
   versionText(s.release.version):s.checkedAt&&s.phase==='idle'?'已是最新':'待检查';
  // Local install type and account access are independent. Show both.
  $('release-phase').textContent=s.phase==='disabled'?phases.disabled:
   s.repositorySignedIn===false?'需要登录':(typeof s.phase==='string'&&phases[s.phase])||'正在核对';
  $('release-message').textContent=s.quick?.text||(s.phase==='available'&&blocked)||s.reason||(s.phase==='login_required'?'登录 Aieyra 后可检查更新。':s.phase==='idle'&&s.checkedAt?'本次检查没有发现新版本。':'检查只读取版本信息。安装前会核对签名和本地修改。');
  const local=s.local;
  if(!s.enabled){
   const hints=Object.assign(Object.create(null),{current:'运行版本与磁盘程序一致，文件摘要已核对。',restart:'磁盘上已有另一构建。保留当前工作，重启后加载。',damaged:'程序文件与构建记录不一致，请先核对本机文件。',unknown:local?.reason||'无法确认当前文件版本。'});
   $('release-message').textContent=(typeof local?.state==='string'&&hints[local.state])||'当前使用本机构建。可在下方核对共创文件，整包随本机构建更新。';
  }
  const message=$('release-message');
  const summary=humanText(s.release?.summary||s.release?.notes).slice(0,240);
  if(!auth)message.textContent='请先在设置中登录 Aieyra，再检查或安装更新。';
  else if(pending&&s.conflicts&&!active)message.textContent='系统更新有 '+s.conflicts+' 项冲突。请在高级选项中核对本地修改。';
  else if(pending&&!blocked&&!active&&!s.quick?.text&&['available','reviewed'].includes(s.phase))
   message.textContent=[summary,s.manual?'此版本需从官网安装。':s.reviewDigest?'文件已核对。确认更新后，系统将在空闲时重启。':'更新前需要先下载并核对文件。'].filter(Boolean).join(' ');
  else message.textContent=humanText(message.textContent);
  const facts=$('release-facts');facts.replaceChildren();
  function add(label,value){
   const line=doc.createElement('div'),dt=doc.createElement('dt'),dd=doc.createElement('dd');
   dt.textContent=label;dd.textContent=value;line.append(dt,dd);facts.append(line);
  }
  if(s.currentVersion)add('本机版本',s.currentVersion);
  if(local?.running)add('运行版本',local.running.slice(0,12));
  if(local?.installed)add('磁盘版本',local.installed.slice(0,12));
  const builtAt=formatTime(local?.builtAt);
  if(builtAt)add('构建时间',builtAt);
  if(s.enabled)add('安装渠道',typeof s.channel==='string'?s.channel:'官方渠道');
  if(auth&&s.release?.version)add('目标版本',s.release.version);
  // A queued offer can supersede the rollback before this page is opened.
  const last=s.lastResult;
  if(auth&&s.enabled&&last?.version&&['rolled_back','failed'].includes(last.phase)
    &&(last.version!==s.release?.version||last.phase!==s.phase)){
   add('上次更新',last.version+' · '+phases[last.phase]);
  }
  if(blocked&&s.phase!=='available')add('安装条件',blocked);
  const checkedAt=formatTime(s.checkedAt);
  if(checkedAt)add('上次检查',checkedAt);
  if((auth||s.repositorySignedIn===undefined)&&s.impact&&typeof s.impact==='object'){
   const c=s.impact.counts&&typeof s.impact.counts==='object'?s.impact.counts:{};
   add('变更范围','配置 '+(c.config??0)+' · 扩展 '+(c.extensions??0)+' · 源码与资源 '+(c.source??0)+' · 程序 '+(c.compiled??0));
   if(Array.isArray(s.impact.conflicts)&&s.impact.conflicts.length)add('冲突文件',s.impact.conflicts.join(' / '));
  }
  if(auth&&s.reviewDigest)add('本地修改',(s.localChanges||0)+' 项 · '+(s.conflicts||0)+' 项冲突');
  add('更新方式',s.enabled?'核对后安装 · 任务空闲时重启':'随本地构建更新');
  controls();
  // A restarted desktop can show a recovered plan before the helper has
  // written its final receipt. Keep only this visible, unresolved view live.
  const recovering=s.enabled&&s.phase==='prepared'&&s.release?.id&&!s.candidateDigest;
  if(visible&&(active||recovering))timer=setTimeout(()=>request('status'),active?1200:3000);
 }
 async function request(action){
  if(closed||!visible)return;
  if(action!=='status'){
   const target=button(action);
   if(!signedIn(state)||target.hidden||target.disabled||repository?.snapshot().busy)return;
   if(action==='quick'&&!(state.enabled&&state.release?.id&&!['committed','idle'].includes(state.phase)&&!state.manual)){
    repository?.chooseUpdates();return;
   }
  }
  // 状态读取可以合并，按钮动作不可重放。旧回执不覆盖读取期间收到的新版通知。
  if(busy){if(action==='status')refreshPending=true;return;}
  clearTimeout(timer);timer=undefined;busy=action;
  const epoch=accountEpoch;
  if(action!=='status')repository?.lock();
  controls();
  const p={action:action==='review'?'review_update':action==='check'&&!state?.enabled?'integrity':action};
  if(action==='assist'){
   if(!assist||assist.session_id!==state.homeSession)assist={session_id:state.homeSession,request_id:crypto.randomUUID()};
   Object.assign(p,assist);
  }
  if(['quick','defer','review'].includes(action))p.release_id=state?.release?.id;
  // Bind a one-click decision to the review visible in this window.
  if(action==='quick'||action==='defer')Object.assign(p,{
   expected_phase:state.phase,review_round:state.reviewRound||'',review_digest:state.reviewDigest||'',candidate_digest:state.candidateDigest||''
  });
  if(action!=='status')$('release-message').textContent=action==='review'?'正在下载和核对文件…':action==='check'?'正在检查可用版本…':'正在处理…';
  try{
   const r=await api.settingsUpdates(p);
   if(r?.ok===false||!r)throw Error(r?.error||'无法读取更新状态');
   if(closed||accountEpoch!==epoch)return;
   state=r;if(r.accepted)assist=null;
   if(!visible||refreshPending)return;
   const tab=$('updates-tab');if(tab)delete tab.dataset.available;
   paint(state);
   if(action==='check'&&signedIn(state)&&repository)await repository.check();
   if(closed||accountEpoch!==epoch||!visible)return;
   if(r.accepted){$('release-message').textContent='已交给 Sera，可在设置会话中查看核对结果。';}
  }catch(err){
   if(closed||accountEpoch!==epoch||!visible||refreshPending)return;
   // On refusal, refresh the evidence under the buttons without replaying the decision.
   if(action==='quick'||action==='defer'){
    try{
     const current=await api.settingsUpdates({action:'status'});
     if(epoch===accountEpoch&&current&&current.ok!==false)state=current;
    }catch{}
    if(closed||accountEpoch!==epoch||!visible||refreshPending)return;
   }
   if(action==='status'){
    state=null;repository?.reset();
    $('release-facts').replaceChildren();
    $('release-latest').textContent='待检查';
    $('release-account').textContent='登录状态待确认';
    $('release-account').dataset.signedIn='false';
    $('release-phase').textContent='读取失败';
   }else if(state)paint(state);
   $('release-message').textContent=humanText(err.message)||'暂时无法读取更新状态。';
  }finally{
   busy=false;
   if(!closed)controls();
   if(refreshPending){refreshPending=false;if(visible&&!closed)void request('status');}
  }
 }
 // 登录恢复后可能仍是原候选，不一定有新版通知。只重读状态，不重放确认。
 let accountQueued=false;
 const stopAccount=api.onAccountChanged?.(()=>{
  if(closed)return;
  accountEpoch++;state=null;assist=null;clearTimeout(timer);
  repository?.reset();
  $('release-facts').replaceChildren();
  $('release-phase').textContent='正在核对';
  $('release-latest').textContent='待检查';
  $('release-account').textContent='正在确认登录状态';
  $('release-account').dataset.signedIn='false';
  $('release-message').textContent='';
  $('update-advanced').open=false;
  controls();
  if(!visible||accountQueued)return;
  accountQueued=true;
  queueMicrotask(()=>{accountQueued=false;void request('status');});
 });
 const unsubscribe=api.onSettingsChanged?.(change=>{
  if(closed||change?.method!=='updateAvailable')return;
  const tab=$('updates-tab');if(tab)tab.dataset.available='true';
  if(visible)void request('status');
 });
 button('rollback').onclick=()=>{if(!button('rollback').disabled)repository?.confirmRollback();};
 for(const key of actions)button(key).onclick=()=>request(key==='check'&&!state?'status':key);
 return {visibility(shown){visible=shown;clearTimeout(timer);timer=undefined;if(shown)void request('status');},close(){if(closed)return;closed=true;repository?.reset();clearTimeout(timer);timer=undefined;for(const key of [...actions,'rollback']){const b=button(key);if(b)b.onclick=null;}if(typeof unsubscribe==='function')unsubscribe();if(typeof stopAccount==='function')stopAccount();}};
}

// Bound comparison work for large or minified source files. Keep both texts
// available when computing a line-by-line alignment would block the renderer.
function renderComparison(doc,content,before,after){
 const block=(label,text)=>{
  const pre=doc.createElement('pre');pre.textContent=text;pre.tabIndex=0;
  pre.setAttribute('aria-label',label);content.append(label,pre);
  return pre;
 };
 content.replaceChildren();
 if(before===after){content.textContent='文件内容一致。';return;}
 if(before.length+after.length>240000)return fullText();
 const a=before?before.split('\n'):[],b=after?after.split('\n'):[];
 let start=0,n=a.length,m=b.length;
 while(start<n&&start<m&&a[start]===b[start])start++;
 while(n>start&&m>start&&a[n-1]===b[m-1]){n--;m--;}
 const rows=n-start,cols=m-start,width=cols+1;
 if(rows+cols>1600||rows*cols>300000)return fullText();
 const costs=new Uint16Array((rows+1)*width);
 for(let i=rows-1;i>=0;i--)for(let j=cols-1;j>=0;j--){
  const k=i*width+j;
  costs[k]=a[start+i]===b[start+j]?1+costs[k+width+1]:Math.max(costs[k+1],costs[k+width]);
 }
 const pre=block('− 本机　+ 仓库','');
 function line(sign,number,text){
  const span=doc.createElement('span');
  span.dataset.change=sign==='+'?'add':sign==='−'?'delete':'same';
  span.textContent=sign+' '+number+'  '+text.replace(/\r$/,'␍')+'\n';
  pre.append(span);
 }
 for(let k=Math.max(0,start-2);k<start;k++)line(' ',k+1,a[k]);
 let i=0,j=0;
 while(i<rows||j<cols){
  const k=i*width+j;
  if(i<rows&&j<cols&&a[start+i]===b[start+j]){
   line(' ',start+j+1,b[start+j]);i++;j++;
  }else if(j===cols||i<rows&&costs[k+width]>=costs[k+1]){
   line('−',start+i+1,a[start+i]);i++;
  }else{
   line('+',start+j+1,b[start+j]);j++;
  }
 }
 for(let k=m;k<Math.min(m+2,b.length);k++)line(' ',k+1,b[k]);
 function fullText(){
  block('本机',before||'（空）');block('仓库',after||'（空）');
 }
}

function setupRepository(api,doc,current,changed){
 const $=id=>doc.getElementById('repo-'+id);
 if(!doc.getElementById('repository-update')||!$('files')?.append||!$('branches')?.querySelector)return;
 const note=$('feedback'),size=24,chosen=new Set();
 const labels={external:'仓库文件',blocked:'路径受保护',preview:'待发布',conflict:'需合并',same:'一致',new:'新增',local:'本地修改',update:'可更新'};
 let data,page=0,busy=false,epoch=0,allowed=false,locked=false,visible=[],matched=0;
 const advanced=doc.getElementById('update-advanced');
 const rollback=id=>doc.getElementById('rollback-'+id);
 let checking=false,confirmation=null;
 const backup=()=>data?.round&&typeof data.rollback?.id==='string'&&data.rollback.id&&data.rollback.available!==false?data.rollback:null;
 const updatable=r=>!!data?.version&&(r.state==='new'||r.state==='update');
 function cancelRollback(){
  confirmation=null;rollback('confirm').hidden=true;rollback('message').textContent='';
 }
 function confirmRollback(){
  if(!allowed||locked||busy||!backup())return;
  confirmation={round:data.round,backup_id:backup().id};
  rollback('message').textContent='恢复上次更新前的共创文件'+(Number.isInteger(backup().count)?'（'+backup().count+' 个）':'')+'？如果更新后又修改过文件，系统会停止恢复。';
  rollback('confirm').hidden=false;controls();rollback('cancel').focus();
 }
 function chooseUpdates(){
  if(!allowed||locked||busy||!data?.files.some(updatable))return;
  advanced.open=true;
  $('query').value='';$('filter').value='';page=0;render();
  $('query').focus({preventScroll:true});
  $('view').scrollIntoView({block:'nearest'});
 }
 const picked=conflict=>data?.files.filter(r=>chosen.has(r.path)&&(conflict?r.state==='conflict':updatable(r))).map(r=>r.path)||[];
 function controls(){
  const stop=!allowed||busy||locked;
  $('check').disabled=stop;
  $('page').disabled=stop||!visible.some(updatable);
  $('page').hidden=!visible.some(updatable);
  if($('clear'))$('clear').hidden=!chosen.size;
  if($('guide'))$('guide').hidden=!!data;
  $('check').textContent=checking?'核对中…':'核对文件';
  $('assist').hidden=!data?.files.some(r=>r.state==='conflict');
  $('apply').hidden=!data?.files.some(updatable);
  $('prev').hidden=$('next').hidden=matched<=size;
  $('assist').disabled=stop||!picked(true).length;
  $('apply').disabled=stop||!picked(false).length;
  $('files').inert=stop;
  if(data){
   const onPage=visible.filter(item=>chosen.has(item.path)).length;
   const hidden=chosen.size-onPage;
   const selection=hidden?'（本页 '+onPage+'，未显示 '+hidden+'）':'';
   $('range').textContent=(matched?page*size+1:0)+'–'+(page*size+visible.length)+' / '+matched+' · 已选 '+chosen.size+selection;
  }
  $('apply').textContent='更新所选文件'+(picked(false).length?' · '+picked(false).length:'');
  $('assist').textContent='请 Sera 提出合并方案'+(picked(true).length?' · '+picked(true).length:'');
  rollback('accept').disabled=stop||!confirmation;
  changed();
 }
 function reset(){
  epoch++;data=null;chosen.clear();visible=[];busy=false;checking=false;allowed=false;page=0;
  cancelRollback();$('latest').textContent='登录后检查';
  $('view').hidden=true;$('files').replaceChildren();$('query').value='';$('filter').value='';
  $('version').textContent='';$('summary')?.replaceChildren();$('branches').querySelector('div').replaceChildren();
  note.textContent='';controls();
 }
 function comparison(item,hashes){
  const details=doc.createElement('details'),heading=doc.createElement('summary');
  heading.textContent='文件差异';details.append(heading);
  const reason=doc.createElement('p');
  reason.textContent=({local:'只有本机修改过，更新时会保留。',conflict:'本机和仓库都有修改。可请 Sera 提出合并方案，原稿会保留。',new:'将新增此文件。',update:'仓库有新版，本机文件与上次基线一致。'})[item.state];
  details.append(reason,hashes);
  // Only request source when the signed repository advertises a preview.
  if(data.canDiff===true&&data.version){
   const turn=epoch,round=data.round;
   let loading=false;
   details.ontoggle=async()=>{
    if(!details.open||loading||locked||!allowed||busy||!details.isConnected||turn!==epoch||data?.round!==round)return;
    loading=true;
    const content=doc.createElement('div');content.textContent='正在核对文件内容…';details.append(content);
    try{
     const result=await api.settingsUpdates({action:'repository_diff',round,path:item.path});
     if(!details.isConnected||turn!==epoch||data?.round!==round)return;
     if(!result?.ok||typeof result.before!=='string'||typeof result.after!=='string')throw Error();
     renderComparison(doc,content,result.before,result.after);
    }catch{content.textContent='暂时无法预览内容，可重新核对文件。';}
   };
  }
  return details;
 }
 function render(){
  if(!data)return;
  $('view').hidden=false;
  const q=$('query').value.toLowerCase().trim(),filter=$('filter').value;
  const all=data.files.filter(r=>r.path.toLowerCase().includes(q)&&(!filter||(filter==='pending'?updatable(r):r.state===filter)));
  page=Math.max(0,Math.min(page,Math.ceil(all.length/size)-1));
  visible=all.slice(page*size,(page+1)*size);
  const summary=$('summary');
  if(summary){
   summary.replaceChildren();
   for(const [key,label] of [['','全部文件'],['pending','可更新'],['conflict','需合并'],['local','仅本机改动']]){
    const btn=doc.createElement('button'),count=doc.createElement('strong'),caption=doc.createElement('span');
    btn.type='button';btn.dataset.filter=key;btn.setAttribute('aria-pressed',String(key===filter));
    count.textContent=data.files.filter(f=>key==='pending'?updatable(f):!key||f.state===key).length;
    caption.textContent=label;btn.append(count,caption);
    btn.onclick=()=>{$('filter').value=key;page=0;render();};
    summary.append(btn);
   }
  }
  $('files').replaceChildren();$('files').scrollTop=0;
  if(!visible.length)$('files').textContent=q?'没找到匹配的文件，请换个文件名或目录。':data.files.length?'没有此状态的文件。':'当前目录还没有文件。';
  for(const item of visible){
   const line=doc.createElement('label'),box=doc.createElement('input'),name=doc.createElement('span'),status=doc.createElement('b'),hashes=doc.createElement('small');
   line.dataset.status=item.state;const split=item.path.lastIndexOf('/');
   name.textContent=item.path.slice(split+1);status.textContent=labels[item.state]||'未知';
   if(split>=0){const dir=doc.createElement('small');dir.textContent=item.path.slice(0,split+1);name.append(dir);}
   const hash=s=>s?s.slice(0,10):'—';
   hashes.textContent='本机 '+hash(item.local)+' · 基线 '+hash(item.base)+' · 仓库 '+hash(item.digest);
   line.title=item.path;
   box.setAttribute('aria-label',item.path+' · '+status.textContent);
   box.type='checkbox';box.checked=chosen.has(item.path);box.disabled=!updatable(item)&&item.state!=='conflict';
   box.onchange=()=>{
    if(box.checked&&chosen.size>=32){note.textContent='每批最多选择 32 个文件。';box.checked=false;return;}
    if(box.checked)chosen.add(item.path);else chosen.delete(item.path);
    controls();
   };
   line.append(box,name,status);$('files').append(line);
   if(updatable(item)||['local','conflict'].includes(item.state))$('files').append(comparison(item,hashes));
  }
  matched=all.length;
  $('prev').disabled=page===0;$('next').disabled=(page+1)*size>=all.length;
  controls();
 }
 async function request(action){
  if(!allowed||busy||locked||current()?.repositorySignedIn!==true)return;
  const turn=epoch,assist=action==='repository_assist',check=action==='repository_check';
  const payload={action},restore=action==='repository_rollback';
  if(restore){
   if(!confirmation||confirmation.round!==data?.round||confirmation.backup_id!==backup()?.id)return;
   Object.assign(payload,confirmation);
  }else if(!check){
   payload.paths=picked(assist);payload.round=data?.round;
   if(!payload.paths.length)return;
   if(assist)Object.assign(payload,{session_id:current()?.homeSession,request_id:crypto.randomUUID()});
  }
  cancelRollback();busy=true;checking=check;controls();
  note.textContent=restore?'正在核对备份…':check?'正在核对签发版本与本地文件…':assist?'正在拉取冲突对照稿…':'正在校验登录和所选文件…';
  try{
   const result=await api.settingsUpdates(payload);
   if(turn!==epoch)return;
   if(!result?.ok)throw Error(result?.error||'仓库操作没有完成');
   if(check){
    if(!Array.isArray(result.files)||!result.round)throw Error('文件清单不完整，请重新检查。');
    data=result;page=0;chosen.clear();$('query').value='';$('filter').value='';
    const score=r=>r.state==='conflict'?0:updatable(r)?1:r.state==='local'?2:3;
    data.files=[...data.files].sort((a,b)=>score(a)-score(b));
    const rows=data.files,conflicts=rows.filter(r=>r.state==='conflict').length;
    $('latest').textContent=data.version?versionText(data.version,'已签发'):'尚未签发';
    $('version').textContent=(data.branch||'主分支')+' · '+new Date().toLocaleTimeString('zh-CN',{hour12:false})+' 已核对';
    const branches=$('branches'),list=branches.querySelector('div');list.replaceChildren();branches.hidden=!data.branches?.length;
    for(const b of data.branches||[]){
     const row=doc.createElement('p');row.textContent=b.ref+' · '+(b.kind==='supply'?'Token 供养':'功能开发')+' · '+(b.state==='verified'?'待合并':'待审核');list.append(row);
    }
    const count=rows.filter(updatable).length;
    note.textContent=!data.version?'共创版本尚未签发，目前只能查看目录。':
     [count?count+' 个共创文件可更新':'共创文件无需更新',conflicts?conflicts+' 个冲突待核对':'',count||conflicts?'原稿会保留':''].filter(Boolean).join(' · ');
    render();
   }else if(assist)note.textContent='已交给 Sera 逐项核对，请在设置会话查看合并方案。';
   else{
    chosen.clear();$('view').hidden=true;data=null;visible=[];$('files').replaceChildren();
    note.textContent=restore?'已恢复备份。请重新检查更新。':'已更新 '+result.applied+' 个文件，原稿已备份。重新打开模块或重新构建后生效。';
    $('latest').textContent='待重新检查';
   }
  }catch(err){
   if(turn!==epoch)return;
   if(check||restore){
    data=null;visible=[];chosen.clear();$('view').hidden=true;$('files').replaceChildren();
    $('latest').textContent='待重新检查';
   }
   note.textContent=humanText(err?.message)||'暂时无法读取共创文件，请重新检查。';
  }finally{if(turn===epoch){busy=false;checking=false;controls();}}
 }
 $('query').oninput=$('filter').onchange=()=>{page=0;render();};
 if($('clear'))$('clear').onclick=()=>{chosen.clear();render();};
 $('page').onclick=()=>{for(const item of visible)if(updatable(item)&&chosen.size<32)chosen.add(item.path);render();};
 $('next').onclick=()=>{page++;render();};$('prev').onclick=()=>{page--;render();};
 for(const key of ['check','assist','apply'])$(key).onclick=()=>request('repository_'+key);
 rollback('cancel').onclick=()=>{cancelRollback();controls();doc.getElementById('update-rollback').focus();};
 rollback('accept').onclick=()=>request('repository_rollback');
 return {reset,chooseUpdates,confirmRollback,check:()=>request('repository_check'),
  snapshot:()=>({checked:!!data,backup:backup(),busy,checking,updates:data?.files.some(updatable)}),
  lock(){locked=true;cancelRollback();controls();},
  status(signedIn,running){
   if(!signedIn){reset();return;}
   if(!allowed)$('latest').textContent='待检查';
   allowed=true;locked=running;
   if(running)cancelRollback();
   controls();
  }
 };
}
