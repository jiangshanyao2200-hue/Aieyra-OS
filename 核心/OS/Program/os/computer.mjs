// AI-NODE: os.matrix | 首页环境、终端与工具库 | workspace.computer | workspace.computer, workspace.tasks, workspace.library
import {createPtyController} from '../../Client/Desktop/ui/shell-workspace.mjs';
import {setupGlassSelects} from '../../Client/Desktop/ui/glass-select.mjs';
import {desktopIcon} from './launcher.mjs';
import {installSummary} from './install-summary.mjs';

import {activeSession,terminalRoster,terminalHistory} from './terminal-roster.mjs';
export {activeSession};
const node=(tag,cls='',text='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
};
function button(name,click,kind=''){
 const btn=node('button',kind,name);btn.type='button';btn.onclick=click;return btn;
}
function choice(title,items,current,onChange){
 const input=node('select');input.setAttribute('aria-label',title);
 for(const [value,label] of items)input.add(new Option(label,value,false,value===current));
 input.onchange=()=>onChange(input.value);return input;
}
function metric(label,value){
 const row=node('div','pc-metric');row.append(node('small','',label),node('b','',value||'—'));return row;
}
const timeLabel=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'尚未采集';

function sessionStatus(row){
 if(!row)return ['idle','未启动'];
 if(activeSession(row))return row.state==='starting'?['starting','启动中']:['live','运行中'];
 if(row.exit_code==null)return ['ended','已中断'];
 return [row.exit_code===0?'done':'ended','退出码 '+row.exit_code];
}
function tabState(tab,tone,label){
 if(tab.dataset.state===tone&&tab.dataset.status===label)return;
 tab.dataset.state=tone;tab.dataset.status=label;
 tab.setAttribute('aria-label',tab.title+'，'+label);
}

// Only the selected project's history is projected. The native field remains
// the full dated list and the tabs never infer order from random session IDs.
function terminalTabs(rows,selected,host,choose){
 const group=node('div','pc-pty-sessions'),tabs=node('div','pc-pty-tabs'),history=node('div','pc-pty-history');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','终端会话');
 const items=rows.map((r,i)=>[String(r.session_id),'#'+(rows.length-i)+'  '+timeLabel(r.started_at)]);
 const pick=choice('终端历史',items,String(selected.session_id),value=>choose(Number(value)));
 history.append(pick);history.hidden=rows.length===1;
 group.append(tabs,history);
 // Scrolling a tab into view must never scroll an ancestor or move the desktop camera.
 function reveal(tab){
  const left=tab.offsetLeft,right=left+tab.offsetWidth;
  if(left<tabs.scrollLeft)tabs.scrollLeft=left;
  else if(right>tabs.scrollLeft+tabs.clientWidth)tabs.scrollLeft=right-tabs.clientWidth;
 }
 let active;
 const buttons=rows.map((r,i)=>{
  const tab=button('',()=>choose(r.session_id),'pc-pty-tab'),current=r===selected;
  const date=new Date(r.started_at),ordinal=String(rows.length-i).padStart(2,'0');
  const time=Number.isFinite(date.getTime())?date.toTimeString().slice(0,5):'';
  tab.id='pc-pty-tab-'+i;tab.title='会话 '+items[i][1];
  tab.setAttribute('role','tab');tab.setAttribute('aria-controls',host.id);
  tab.setAttribute('aria-selected',String(current));tab.tabIndex=current?0:-1;
  tab.append(node('span','pc-pty-number',ordinal));
  if(time)tab.append(node('span','pc-pty-time',time));
  tabState(tab,...sessionStatus(r));
  if(current){active=tab;host.setAttribute('aria-labelledby',tab.id);}
  // Manual activation: arrows only move focus. Enter or Space switches logs.
  tab.onkeydown=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   const n=buttons.length,key=e.key;
   const next=key==='ArrowLeft'?(i+n-1)%n:key==='ArrowRight'?(i+1)%n:key==='Home'?0:key==='End'?n-1:-1;
   if(next<0)return;
   e.preventDefault();e.stopPropagation();
   tab.tabIndex=-1;buttons[next].tabIndex=0;
   buttons[next].focus({preventScroll:true});reveal(buttons[next]);
  };
  return tab;
 });
 tabs.append(...buttons);
 // A restored or resized window can now be narrower than the selected tab's
 // previous offset. Defer reveal to the next animation frame so observing the
 // strip never forces synchronous layout reads inside ResizeObserver delivery.
 let sizingFrame=0;
 const flushSizing=()=>{
  sizingFrame=0;
  if(tabs.clientWidth)reveal(tabs.contains(document.activeElement)?document.activeElement:active);
 };
 const scheduleSizing=()=>{
  if(typeof window.requestAnimationFrame!=='function'){flushSizing();return;}
  if(!sizingFrame)sizingFrame=window.requestAnimationFrame(flushSizing);
 };
 const sizing=new window.ResizeObserver(scheduleSizing);
 sizing.observe(tabs);
 return {group,active,close:()=>{if(sizingFrame){window.cancelAnimationFrame?.(sizingFrame);sizingFrame=0;}sizing.disconnect();}};
}

// Each system program owns its renderer and pending work. Only Core owns
// the project, container and PTY. A focus change must not reopen a session.
export function setupComputer(api,navigation,browserPage,{page,launch,library,onChange}){
 const id='system-'+page+'-view',root=node('section','pc-window'),frame=node('div','pc-frame');
 const {label}=desktopIcon(page);
 root.id=id;root.setAttribute('aria-label',label);root.hidden=true;
 setupGlassSelects(root);
 const heading=node('label','pc-title','项目'),head=node('header','pc-head'),body=node('main','pc-main'),info=node('div','pc-message');
 info.setAttribute('role','status');info.hidden=true;
 const host=node('div','pc-terminal'),status=node('span','pc-live');
 if(page==='terminal'){
  host.id='pc-pty-panel';host.setAttribute('role','tabpanel');status.setAttribute('role','status');
 }
 frame.append(head,info,body);root.append(frame);
 let preview,resumePreview,activityTimer,deadline,dismiss,bundle;
 let running=false,state,current='默认项目',request='',target='windows',session,scope,epoch=0,terminal;
 const visible=()=>running&&!root.hidden&&!document.hidden&&document.body.dataset.visible!=='false';
 const foreground=()=>visible()&&!!root.closest('.os-float[data-active]:not([inert])');
 const project=()=>state?.Projects[current];
 const say=(text,tone='error')=>{info.textContent=text||'';info.hidden=!text;info.dataset.tone=tone;};
 const read=async payload=>{
  const data=await api.computer(payload);
  if(!data?.ok)throw Error(data?.error||'工作电脑暂不可用');
  return data;
 };
 const pending=()=>!!request;
 const activity=node('div','pc-actions pc-activity');
 activity.hidden=true;frame.insertBefore(activity,body);
 const history=terminalHistory();
 const roster=terminalRoster(()=>root.dispatchEvent(new Event('app-status')));
 const binding=()=>scope&&session?{owner:scope.task_id,project:current,target,session_id:session.session_id,generation:session.generation||0}:null;
 const matches=(a,b)=>!!a&&!!b&&a.owner===b.owner&&a.target===b.target&&a.session_id===b.session_id&&a.generation===b.generation;
 const liveSession=()=>roster.has(binding())?binding():null;
 const watchTasks=()=>visible()||(running&&page==='terminal'&&roster.size&&!document.hidden&&
   document.body.dataset.visible!=='false'&&document.body.hasAttribute('data-task-bar'));
 function syncDirectory(epoch){
  if(page==='library'&&visible())body.querySelector('.lib-directory')?.dispatchEvent(new CustomEvent('os-tool-epoch',{detail:epoch}));
 }
 if(page==='library'){
  const policy=e=>{if(e.detail?.source!=='library')syncDirectory();};
  window.addEventListener('os-tool-policy-changed',policy);
  window.addEventListener('beforeunload',()=>window.removeEventListener('os-tool-policy-changed',policy),{once:true});
 }
 let reading=false;
 async function syncActivity(){
  clearTimeout(activityTimer);
  if(!watchTasks()||reading)return;
  reading=true;
  const token=roster.revision;
  try{
   const value=await read({action:'activity',target:page});
   if(!running)return;
   if(Number.isSafeInteger(value.toolsEpoch))syncDirectory(value.toolsEpoch);
   if(page==='terminal'&&roster.observe(value.terminals,token)&&session){
    const blocked=roster.entries().some(r=>r.owner===scope?.task_id&&r.target===target&&!matches(r,binding()));
    if(blocked!==session.blocked){session.blocked=blocked;termState();}
   }
   activity.hidden=!value.member;
   if(value.member&&value.request!==activity.dataset.active){
    activity.dataset.active=value.request;
    activity.replaceChildren(node('span','',value.member+' 正在使用 '+value.project),button('停止并接手',async()=>{
     try{await read({action:'cancel',request:value.request});void syncActivity();}catch(e){say(e.message);}
    }));
   }
  }catch{activity.hidden=true;}
  finally{reading=false;if(watchTasks())activityTimer=setTimeout(syncActivity,!visible()?1300:activity.hidden?2100:480);}
 }
 async function run(action,fields={},after){
  if(pending())return;
  const ticket=request=crypto.randomUUID(),selected=fields.project??current;
  const wait=node('div','pc-wait');
  const abort=button('取消',async()=>{
   abort.disabled=true;
   try{
    const ended=await read({action:'cancel',request:ticket});
    if(ended.ok&&ticket===request)abort.textContent=action==='install'?'当前阶段完成后暂停':'正在取消';
   }catch(e){if(ticket===request){abort.disabled=false;say(e.message);}}
  });
  wait.append(node('span','','正在'+({open:'启动终端',stop:'停止终端',install:'校验并安装 Debian',probe:'采集状态',prepare:'准备项目',remove:'回收',uninstall:'移除专用系统'}[action]||'处理')),abort);
  let poll;
  if(action==='install'){
   const steps=node('ol','pc-steps');
   const marks=['校验','查 WSL 2','导入实例','装配引擎','自检'].map(name=>node('li','',name));
   steps.append(...marks);wait.prepend(steps);
   const sample=async()=>{
    if(ticket!==request||!wait.isConnected)return;
    try{
     const value=await read({action:'activity'});
     if(ticket!==request||!wait.isConnected)return;
     const n=value.installation;
     if(n){steps.setAttribute('aria-label','安装进度，第 '+n+' 步，共 5 步');steps.dataset.phase=String(n);}
     if(n)marks.forEach((el,i)=>{el.dataset.step=i+1===n?'active':i+1<n?'done':'wait';});
    }catch{}
    if(ticket===request&&wait.isConnected)poll=setTimeout(sample,370);
   };
   poll=setTimeout(sample,60);
  }
  frame.append(wait);frame.dataset.busy='true';head.inert=body.inert=true;say('');
  let value,done=false;
  try{
   const result=await read({action,project:selected,request:ticket,...fields});
   const next=result.computer||state;
   const owner=Object.hasOwn(next.Projects,selected)&&next.Projects[selected].Owner;
   if(!owner&&selected!==current)throw Error('项目已变化，请重新选择');
   state=next;
   if(result.computer)preview=owner&&result.preview?{...result.preview,owner}:undefined;
   value=result.value;done=true;
   if(result.computer&&action!=='list')onChange?.(action);
  }catch(e){say(e.message);}
  finally{clearTimeout(poll);request='';wait.remove();frame.dataset.busy='false';head.inert=body.inert=false;}
  const systemChange=['install','uninstall','sleep','probe'].includes(action);
  if(systemChange)bundle=null;
  if(!done){
   // A stopped installation may already own an imported system. Re-read
   // Core after a partial success so the next action continues its stage.
   if(state&&page==='environment'&&action!=='list'){
    if(systemChange)try{
     const recovery=await read({action:'list',project:current});
     if(!running||pending()||recovery.computer?.ID!==state.ID||recovery.computer?.Projects[current]?.Owner!==project()?.Owner)return;
     state=recovery.computer;
    }catch{}
    if(running&&!pending())await paint();
   }
   return;
  }
  try{if(after)await after(value);else await paint();}catch(e){say(e.message);}
 }
 const act=(label,action,args={},kind='')=>button(label,()=>run(action,args),kind);
 function promptLine(title,explain,confirm,field=false){
  if(pending()||dismiss)return;
  const box=node('section','pc-confirm'),form=node('form'),input=node('input');
  input.maxLength=40;input.placeholder='项目名';input.setAttribute('aria-label','项目名');input.required=true;
  const submit=button('确认',null,'pc-primary');submit.type='submit';
  form.append(node('h3','',title),node('p','',explain));if(field)form.append(input);
  const previous=document.activeElement;
  const close=()=>{
   if(!box.isConnected)return;
   box.remove();head.inert=body.inert=false;dismiss=null;
   if(foreground()&&previous?.isConnected)previous.focus({preventScroll:true});
  };
  dismiss=close;
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
  form.append(button('取消',close),submit);
  form.onsubmit=event=>{
   event.preventDefault();if(!box.isConnected)return;
   close();confirm(input.value.trim());
  };
  form.onkeydown=event=>{if(event.key==='Escape'){event.stopPropagation();close();}};
  box.append(form);frame.append(box);head.inert=body.inert=true;(field?input:form.querySelector('button')).focus();
 }
 function switchProject(name){
  if(name===current||pending())return;
  // A project label must never change the scope of the controls underneath it.
  // Keep the old selection until Core has returned the new owner's snapshot.
  return run('list',{project:name},()=>{
   current=name;
   return paint();
  });
 }
 function header(){
  const selector=choice('项目',Object.keys(state.Projects).map(n=>[n,n]),current,name=>{
   selector.value=current;void switchProject(name);
  });
  selector.id='pc-'+page+'-project';heading.htmlFor=selector.id;
  const add=button('＋',()=>promptLine('新项目','每个项目单独保存输入、成果和工具权限。',name=>run('new',{project:name},()=>{current=name;return paint();}),true),'pc-add');
  add.title='新建项目';add.setAttribute('aria-label',add.title);
  head.replaceChildren(heading,selector,add);
 }
 function previewActions(p,line){
  const row=node('div','pc-actions pc-share');
  line.append(row);
  const shared=preview?.owner===p.Owner&&preview.url&&Date.parse(preview.expires)>Date.now()?preview:null;
  const isCurrent=()=>row.isConnected&&page==='environment'&&project()?.Owner===p.Owner;
  const publish=()=>{
   const share=button('共享预览',()=>{
    if(!isCurrent())return;
    promptLine('共享项目预览','将「'+p.Name+'」输出目录的 index.html 生成本机快照。Aria、Vera、Eyra 与 Navi 可共同查看，5 分钟后自动失效。',()=>{
     if(!isCurrent())return;
     void run('publish',{},async()=>{
      await paint();
      if(visible()&&page==='environment'&&project()?.Owner===p.Owner&&preview?.owner===p.Owner)await browserPage.preview(preview.url);
     });
    });
   });
   share.id='pc-publish';row.replaceChildren(share);
  };
  if(!shared){publish();return;}
  const remaining=()=>Date.parse(shared.expires)-Date.now();
  const update=()=>{
   if(!isCurrent()||!visible())return;
   clearTimeout(deadline);
   if(remaining()>0){deadline=setTimeout(update,remaining()+10);return;}
   // Expiration only retires these controls. Keep open details, focus and scroll.
   preview=undefined;resumePreview=null;publish();
  };
  const view=button('查看预览',async()=>{
   if(!isCurrent()||remaining()<=0){update();return;}
   await run('list',{},async()=>{
    if(!isCurrent()||!visible())return;
    if(preview?.owner!==p.Owner||preview.url!==shared.url||remaining()<=0){
     await paint();say('项目共享已变化，请确认后再查看');return;
    }
    await browserPage.preview(shared.url);
   });
  });
  view.id='pc-view-preview';
  const close=button('结束共享',()=>{
   if(!isCurrent()||remaining()<=0){update();return;}
   void run('unpublish',{confirm:shared.url});
  });
  close.id='pc-unpublish';
  const end=node('time','pc-share-time',new Date(shared.expires).toLocaleTimeString('zh-CN',{hour12:false})+' 到期');
  end.dateTime=shared.expires;
  row.append(view,close,end);
  resumePreview=update;
 }
 function environment(p){
  const hero=node('div','pc-summary'),symbol=node('div','pc-symbol'),text=node('div'),line=node('div','pc-actions');
  const tile=desktopIcon('environment').svg;
  tile.firstElementChild.setAttribute('d','M4 8q0-3 3-3h7l3 4h9q2 0 2 3v12q0 3-3 3H7q-3 0-3-3zM4 13h24');
  symbol.append(tile);
  const enter=system=>launch('terminal',{system,project:current,owner:p.Owner,enter:true});
  // A project retains its chosen backend after the private system is
  // uninstalled. Never silently promote a click to the user's own Docker.
  const engines=[['local','本机 Docker']];
  if(state.Distro==='ready'||p.Backend==='debian')engines.push(['debian',state.Distro==='ready'?'内置 Docker':'内置未启用']);
  const backend=choice('容器引擎',engines,p.Backend,v=>{
   backend.value=p.Backend;
   if(v!==p.Backend)void run('probe',{backend:v},()=>paint());
  });
  backend.disabled=!!p.Container;
  const windows=node('section','pc-tier pc-native'),local=node('div','pc-symbol'),hostInfo=node('div','pc-tier-text');
  local.append(desktopIcon('terminal').svg);
  hostInfo.append(node('strong','','原生 Windows'),node('small','','默认可用'));
  const native=button('打开终端',()=>enter('windows'));native.id='pc-native-terminal';
  windows.append(local,hostInfo,native);
  const title=p.Status==='可创建'?'未创建':p.Status;
  text.append(node('strong','','项目环境'),node('small','',title+(p.Sampled?'，采集于 '+timeLabel(p.Sampled):'')));
  hero.append(symbol,text,head,backend);
  const stats=node('div','pc-stats'),[cpu,...mem]=(p.Stats||'').split('  /  ');
  stats.append(metric('CPU',cpu),metric('内存',mem.join(' ')),metric(p.Users?.length?'使用中':'最近使用',p.Users?.join('、')||p.LastActor||'暂无'),metric('回收',p.Keep?'手动':'空闲 5 分钟'));
  const primary=act(p.Container?'启动并核验':'创建环境','prepare',{backend:p.Backend},'pc-primary');
  primary.id='pc-prepare';primary.disabled=p.Backend==='debian';
  let inside;
  if(p.Container&&p.Status==='运行中'){
   inside=button('进终端',()=>enter('debian'),'pc-primary');
   inside.id='pc-enter';inside.disabled=p.Backend==='debian';
   const suspend=act('休眠','hibernate');suspend.id='pc-hibernate';
   line.append(inside,suspend);
  }else line.append(primary);
  line.append(act('刷新','probe',{backend:p.Backend}));
  if(p.Container){
   const remove=button('回收',()=>promptLine('回收项目容器','临时区 /work 将清空，项目成果 /output 和工具库会保留。',()=>run('remove')));
   remove.id='pc-remove';
   line.append(act(p.Keep?'恢复自动回收':'保留运行','keep',{keep:!p.Keep}),remove);
  }
  if(browserPage?.preview)previewActions(p,line);
  const detail=node('details','pc-detail'),rows=node('div','pc-details');
  detail.append(node('summary','','运行详情'),rows);
  for(const [key,value] of [['引擎',p.EngineVersion],['Compose',p.Compose],['Buildx',p.Builder],['镜像',p.Image],['容器',p.Container],['工作目录','/work   临时'],['项目目录','/input   只读      /output   持久化'],['配额','0.75 CPU    256 MiB    96 进程'],['网络','关闭，无映射端口'],['最近记录',p.Log?.join('\n')]]){
   rows.append(metric(key,value));
  }
  const dirs=node('div','pc-actions');
  for(const [key,label] of [['input','输入目录'],['output','输出目录'],['artifacts','工具成果']])dirs.append(button(label,()=>run('folder',{target:key},()=>{})));
  detail.append(dirs);
  const stage=state.Distro,base=node('section','pc-tier pc-debian'),about=node('div','pc-tier-text');
  const linux=node('div','pc-symbol'),verified=node('small','','正在校验离线包'),badge=node('span','pc-stage','核验中');
  const titleRow=node('div','pc-tier-name');titleRow.append(node('strong','','Debian 13 + Docker'),badge);
  linux.append(desktopIcon('environment').svg);
  about.append(titleRow,verified);base.append(linux,about);
  const actions=node('div','pc-tier-actions');
  if(!p.Container)actions.append(act('复用本机 Docker','probe',{backend:'local'}));
  const enable=button('启用 Debian',()=>run('install',{},()=>p.Container?paint():run('probe',{backend:'debian'})),'pc-primary');
  enable.id='pc-install';enable.disabled=true;
  if(stage!=='ready')actions.append(enable);
  let internal;
  if(stage==='ready'){
   const held=Object.values(state.Projects).filter(q=>q.Backend==='debian'&&q.Container&&q.Status==='运行中');
   if(!p.Container&&p.Backend!=='debian'){
    internal=act('选用内置引擎','probe',{backend:'debian'},'pc-primary');
    internal.disabled=true;actions.append(internal);
   }
   if(held.length){
    const live=node('span','pc-guest',held.length+' 个项目运行中');
    live.title='最后一个项目休眠或回收后，Matrix 会释放专用系统连接';
    actions.append(live);
   }
  }
  const location=node('details','pc-installed'),summary=node('summary','','位置与容量');
  const facts=node('div','pc-details');
  location.append(summary,facts);base.append(actions,location);
  const reload=button('重新检查',()=>inspect(true));
  reload.id='pc-review-package';
  const help=node('div','pc-capacity-note');
  help.append(node('small','','展开估计包含基础文件和引擎安装包。文件系统、镜像与项目数据另占空间。'),reload);
  location.append(help);
  async function inspect(force=false){
   if(force&&location.getAttribute('aria-busy')==='true')return;
   if(force)bundle=null;
   // Share one read across projects. A late result may not replace a new
   // inspection or detach a focused button while the user is reading.
   const attempt=bundle??=read({action:'bundle'}).catch(e=>({message:e.message}));
   location.setAttribute('aria-busy','true');reload.setAttribute('aria-disabled','true');
   enable.disabled=true;
   const info=await attempt;
   if(bundle!==attempt||!running||!body.contains(verified)||project()?.Owner!==p.Owner||state.Distro!==stage)return;
   if(!info.verified)bundle=null;
   const data=installSummary(stage,info);
   verified.textContent=data.note;verified.dataset.checked=String(data.verified);
   badge.textContent=data.label;
   badge.dataset.ready=String(data.ready);
   enable.textContent=data.next;enable.disabled=!data.available;
   if(internal)internal.disabled=!data.ready;
   if(p.Backend==='debian'){
    primary.disabled=!data.ready;
    if(inside)inside.disabled=!data.ready;
   }
   location.dataset.verified=String(data.verified);
   facts.replaceChildren(metric('位置',data.directory),metric('系统条件',data.status),
    metric('所在卷可用',data.storage),metric('随包文件',data.packed),
    metric('首次展开用量估计',data.estimate),metric('虚拟盘文件',data.disk));
   location.setAttribute('aria-busy','false');reload.removeAttribute('aria-disabled');
  }
  void inspect();
  if(state.Distro){
   const uninstall=button('移除专用系统',()=>promptLine('移除专用 Debian','永久删除该专用发行版内的文件和镜像。请先备份需要保留的内容。项目成果和工具库仍保留。',()=>run('uninstall',{confirm:state.ID})));
   uninstall.id='pc-uninstall';dirs.append(uninstall);
  }
  if(!p.Container&&state.Images[p.Backend]){
   const purge=button('释放镜像缓存',()=>promptLine('移除缓存','仅移除这一份已核验的基础镜像。下次使用时会从离线包导入。',()=>run('purge',{confirm:state.Images[p.Backend]})));
   const repair=button('修复镜像',()=>run('reimport',{},async value=>{
    await paint();say(value||'已导入独立基础镜像','success');
   }));
   repair.id='pc-repair';
   purge.id='pc-purge';dirs.append(purge,repair);
  }
  const workspace=node('section','pc-project-system');
  workspace.append(hero,stats,line,detail);
  body.append(windows,base,workspace);
  // The expiry guard checks the attached controls, including after a project switch.
  resumePreview?.();
 }

 let tabStrip;
 function termState(){
  if(session&&!activeSession(session))roster.finish(binding());
  const [tone,label]=sessionStatus(session);
  // Receipts arrive even when a prompt is idle. Avoid rewriting the live region
  // or setting the same disabled attributes on every PTY read.
  if(status.textContent!==label)status.textContent=label;
  if(status.dataset.state!==tone)status.dataset.state=tone;
  if(tabStrip)tabState(tabStrip.active,tone,label);
  const stop=body.querySelector('#pc-stop'),start=body.querySelector('#pc-start');
  const live=activeSession(session),unavailable=target==='debian'&&!project()?.Container;
  const blocked=!!(live||session?.blocked||unavailable);
  if(stop&&stop.disabled!==!live)stop.disabled=!live;
  if(start&&start.disabled!==blocked)start.disabled=blocked;
 }
 function connect(){
  if(!running)return;
  if(!visible()){clearTimeout(deadline);}
  else resumePreview?.();
  void syncActivity();terminal?.bind(scope,session,visible()&&page==='terminal');if(visible()&&session)terminal?.fit();
 }
 function terminalApi(action){
  return async payload=>{
   const {task_id,agent_id,generation,...args}=payload;
   const selected=state.Projects[current];
   if(selected?.Owner!==task_id||agent_id!==target)throw Error('终端项目已变化');
   const data=await read({action,project:selected.Name,target:agent_id,...args,confirm:task_id});
   const result={...data.value,generation:data.value.generation??0};
   return {ok:true,result,task_id,agent_id,generation};
  };
 }
 async function terminalPage(p,ticket,selectedID=0){
  if(!terminal)terminal=createPtyController({terminalRead:terminalApi('read'),terminalResize:terminalApi('resize'),terminalInput:terminalApi('input')},host,{onError:say,onReceipt:termState});
  const bar=node('div','pc-pty-bar'),system=node('div','pc-pty-target');
  const pick=choice('执行环境',[['windows','Windows'],['debian','Debian']],target,value=>{
   pick.value=target;
   if(ticket===epoch)return change({system:value});
  });
  pick.id='pc-target';system.append(pick);
  // Keep the project and environment controls available even if listing fails.
  bar.append(head,system);body.append(bar);
  const result=await read({action:'terminals',project:p.Name,target});
  if(ticket!==epoch||!running)return;
  const {rows,row}=history.choose(p.Owner,target,result.value||[],selectedID);
  session=row;
  if(session)session.generation??=0;
  scope={task_id:p.Owner,agent_id:target,generation:0};
  roster.refresh(p.Owner,p.Name,target,rows);
  const ownsBar=()=>ticket===epoch&&running&&!pending()&&!dismiss;
  if(session){
   session.blocked=rows.some(r=>r!==session&&activeSession(r));
   tabStrip=terminalTabs(rows,session,host,id=>{
    if(!ownsBar())return;
    if(id!==session.session_id)return paint(id);
    if(foreground())terminal.focus();
   });
   bar.append(tabStrip.group);
  }else bar.dataset.empty='true';
  const missing=target==='debian'&&!p.Container;
  const start=button('',()=>{
   if(!ownsBar()||start.disabled)return;
   return run('open',{target,confirm:p.Owner},r=>paint(r.session_id));
  },'pc-primary');
  start.id='pc-start';start.append(node('span','','启动'));start.title='启动终端';start.setAttribute('aria-label',start.title);
  const stop=button('',()=>{
   if(!ownsBar()||stop.disabled)return;
   const selected=liveSession();if(!selected)return;
   return run('stop',{target,session_id:selected.session_id,session_generation:selected.generation,confirm:p.Owner},()=>paint(selected.session_id));
  });
  stop.id='pc-stop';stop.append(node('span','','停止'));stop.title='停止当前终端';stop.setAttribute('aria-label',stop.title);
  const tools=node('div','pc-pty-tools');
  tools.append(start,stop);
  if(missing){
   start.hidden=true;
   tools.append(button('前往环境',()=>ownsBar()&&launch('environment',{project:current,owner:p.Owner}),'pc-go-environment'));
  }
  bar.append(status);
  if(!session){
   stop.hidden=true;
   const blank=node('div','pc-empty'),prompt=node('div','pc-prompt');
   prompt.setAttribute('aria-hidden','true');
   blank.append(prompt,node('h2','',target==='windows'?'PowerShell':'Debian 13'),
    node('small','',missing?'请先为当前项目创建容器。':target==='windows'?'在本机执行，使用当前 Windows 用户权限。':'临时文件放在 /work，保留的成果请写入 /output。'),tools);
   body.append(blank);termState();
  }else{
   bar.append(tools);body.append(host);termState();connect();
   requestAnimationFrame(()=>{
    if(ticket!==epoch||!running)return;
    if(foreground()&&!pending()&&!dismiss)terminal.focus();
   });
  }
 }
 async function paint(selectedID=0){
  if(!running)return;
  const ticket=++epoch;
  if(!state)return;
  if(!Object.hasOwn(state.Projects,current))current=Object.keys(state.Projects)[0];
  clearTimeout(deadline);resumePreview=null;
  tabStrip?.close();terminal?.bind(null,null,false);scope=session=tabStrip=null;
  header();body.replaceChildren();body.dataset.page=page;root.dispatchEvent(new Event('app-status'));
  try{
   if(page==='environment')environment(project());
   if(page==='terminal')await terminalPage(project(),ticket,selectedID);
   if(page==='library')await library?.({body,state,project:project(),button,node,choice,metric,run,promptLine,say,read,paint});
  }catch(e){if(ticket===epoch)say(e.message);}
 }
 function change({project:name=current,system=target,sessionId=0,enter=false,owner}={}){
  if(pending())return;
  dismiss?.();
  return run('list',{project:name},async()=>{
   if(!running)return;
   if(owner&&state.Projects[name]?.Owner!==owner)throw Error('项目已变化，请重新打开终端');
   current=name;target=system;
   const intended=epoch+1;
   await paint(sessionId);
   if(!enter||page!=='terminal'||epoch!==intended||pending()||!running||!scope||liveSession())return;
   if(scope.task_id!==owner||scope.agent_id!==system||session?.blocked)return;
   if(system==='debian'&&(!project()?.Container||project().Status!=='运行中'))throw Error('请先在环境中启动该项目');
   return run('open',{target,confirm:owner},row=>paint(row.session_id));
  });
 }
 // Only refresh an idle, visible projection. Never remount a draft, a
 // terminal or a confirmation dialog in response to another app's write.
 function refreshEnvironment(next,shared){
  const scroll=body.scrollTop,open=body.querySelector('.pc-detail')?.open,showInfo=body.querySelector('.pc-installed')?.open;
  // The launcher may still own focus during the first frame of another
  // program's activation. A background refresh must never raise this window.
  const focus=foreground()?document.activeElement:null;
  const focused=focus&&body.contains(focus)&&focus.id;
  const summary=focus?.matches('.pc-detail summary')&&body.contains(focus);
  state=next;preview=shared;
  clearTimeout(deadline);resumePreview=null;
  body.replaceChildren();environment(project());
  const detail=body.querySelector('.pc-detail');
  if(detail)detail.open=!!open;
  body.querySelector('.pc-installed').open=!!showInfo;
  body.scrollTop=scroll;
  const target=summary?detail?.querySelector('summary'):focused&&document.getElementById(focused);
  if(foreground()&&target&&body.contains(target))target.focus({preventScroll:true});
 }
 let menuTicket=0;
 async function refreshProjects(){
  const ticket=++menuTicket,own=current,old=state;
  if(!old||pending()||dismiss||!visible())return;
  try{
   const result=await read({action:'list',project:own});
   if(ticket!==menuTicket||old!==state||!visible()||pending()||dismiss||own!==current)return;
   const next=result.computer;
   if(!next||next.Projects[own]?.Owner!==project()?.Owner)return;
   const namesChanged=JSON.stringify(Object.keys(next.Projects))!==JSON.stringify(Object.keys(old.Projects));
   const nextProject=next.Projects[own];
   if(page==='environment'){
    const shared=result.preview?{...result.preview,owner:nextProject.Owner}:undefined;
    const key=(s,p)=>JSON.stringify([s.ID,s.Distro,s.Images,s.Projects[own],p]);
    if(key(next,shared)!==key(old,preview))refreshEnvironment(next,shared);
    else state=next;
   }else if(page==='terminal'&&target==='debian'&&!!nextProject.Container!==!!project().Container){
    state=next;await paint(session?.session_id);return;
   }else if(namesChanged)state={...old,Projects:{...next.Projects,[own]:project()}};
   if(namesChanged)header();
  }catch(e){if(ticket===menuTicket&&visible())say(e.message);}
 }
 const observer=new MutationObserver(connect);
 observer.observe(document.body,{attributes:true,attributeFilter:page==='terminal'?['data-visible','data-task-bar']:['data-visible']});
 document.addEventListener('workspace-view-change',connect);document.addEventListener('visibilitychange',connect);
 window.addEventListener('beforeunload',()=>{observer.disconnect();clearTimeout(deadline);clearTimeout(activityTimer);tabStrip?.close();terminal?.close();},{once:true});
 return {
  root,
  open(options){
   if(running){
    if((options?.project&&options.project!==current)||(options?.system&&options.system!==target)||options?.sessionId||options?.enter){
     if(pending()||dismiss)throw Error('请先完成当前操作');
     return change(options);
    }
    if(!state&&!pending())return change(options);
    void refreshProjects();return;
   }
   running=true;connect();return change(options);
  },
  focus(){if(visible()&&session){terminal?.focus();return true;}},
  refreshProjects,
  sync(){connect();if(running&&visible()&&page==='environment')void refreshProjects();},project:()=>current,busy:()=>page==='terminal'&&roster.size>0,
  liveSession,runningCount:()=>roster.size,background:()=>roster.entries().filter(r=>!matches(r,binding())),
  async prepareClose(confirm,{terminate=false,session:chosen}={}){
   if(terminate&&!matches(chosen,liveSession()))throw Error('终端已变化，请重新选择需要停止的会话');
   if(pending())throw Error('操作进行中，可先收起窗口，或在窗口内取消操作');
   if(page==='library'&&body.querySelector('.lib-form')&&!await confirm('关闭工具库将丢弃未保存的候选版本。','放弃并关闭'))return false;
   if(page==='terminal'&&liveSession()){
    const own=session,which=target,name=current,selected=liveSession();
    const ask=localStorage.getItem('os.terminal.confirm')==='1';
    const choice=terminate?'confirm':ask?await confirm('终端仍在运行。保留进程后，可从同一项目的终端接回。','停止并关闭','保留进程并关闭'):'keep';
    if(!choice||pending()||session!==own||current!==name||target!==which)return false;
    if(choice==='confirm'&&activeSession(own)){
     if(!matches(selected,liveSession()))return false;
     await read({action:'stop',target:which,project:name,session_id:own.session_id,session_generation:selected.generation,confirm:selected.owner,request:crypto.randomUUID()});
     roster.finish(selected);
     if(roster.size)await paint(own.session_id);
     else session=null;
    }
   }
   return !pending();
  },
  close(){
   running=false;epoch++;menuTicket++;roster.clear();history.clear();clearTimeout(deadline);clearTimeout(activityTimer);
   dismiss?.();terminal?.close();terminal=null;host.replaceChildren();
   tabStrip?.close();tabStrip=session=scope=state=preview=resumePreview=bundle=null;current='默认项目';target='windows';
   activity.hidden=true;activity.replaceChildren();delete activity.dataset.active;
   body.replaceChildren();head.replaceChildren();say('');
  }
 };
}
