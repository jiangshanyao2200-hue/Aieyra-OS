// AI-NODE: os.matrix | 首页环境、终端与工具库 | workspace.computer | workspace.computer, workspace.tasks, workspace.library, workspace.preview
import {createPtyController} from '../../Client/Desktop/ui/shell-workspace.mjs';
import {setupGlassSelects} from '../../Client/Desktop/ui/glass-select.mjs';
import {desktopIcon} from './launcher.mjs';
import {installSummary} from './install-summary.mjs';
import {createTerminalEnhancer,sendSnippetToEyra} from './terminal-enhance.mjs';

import {activeSession,terminalRoster,terminalHistory} from './terminal-roster.mjs';
export {activeSession};

const WEBGL_STORAGE_KEY='os.terminal.webgl';
const QUICK_PRESETS=[
 {id:'pwsh',kind:'shell',target:'windows',shell:'pwsh',name:'PowerShell 7',badge:'PS7',detail:'本机现代 PowerShell'},
 {id:'powershell',kind:'shell',target:'windows',shell:'powershell',name:'Windows PowerShell',badge:'PS',detail:'系统内置 PowerShell'},
 {id:'cmd',kind:'shell',target:'windows',shell:'cmd',name:'命令提示符',badge:'CMD',detail:'经典 CMD (UTF-8)'},
 {id:'wsl',kind:'wsl',target:'windows',shell:'wsl',name:'WSL Linux',badge:'WSL',detail:'进入默认 WSL 发行版'},
];

const SVG_NS='http://www.w3.org/2000/svg';
const TERM_ICONS={
 pwsh:['M3 4.5 7.8 8 3 11.5','M8.5 11.5h4.5'],
 ps:['M3 4.5 7.8 8 3 11.5','M8.5 11.5h4.5'],
 cmd:['M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z','M4.5 6.5 6.8 8 4.5 9.5','M8 9.5h3'],
 wsl:['M8 2.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6Z','M2.5 8h11','M8 2.2c1.8 1.6 2.5 3.6 2.5 5.8s-.7 4.2-2.5 5.8c-1.8-1.6-2.5-3.6-2.5-5.8S6.2 3.8 8 2.2Z'],
 debian:['M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z','M2.5 5 8 8l5.5-3','M8 8v6'],
 plus:['M8 3.2v9.6','M3.2 8h9.6'],
 chevron:['M4.5 6.2 8 9.8l3.5-3.6'],
 search:['M7.2 2.8a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8Z','M10.6 10.6 13.4 13.4'],
 more:['M3.6 8h.01','M8 8h.01','M12.4 8h.01'],
 close:['M4.5 4.5 11.5 11.5','M11.5 4.5 4.5 11.5'],
 folder:['M2.2 4.5a1 1 0 0 1 1-1h3.1l1.3 1.5h5.2a1 1 0 0 1 1 1v5.8a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1V4.5Z'],
 spark:['M8 2.3c.6 2.8 2.9 5.1 5.7 5.7-2.8.6-5.1 2.9-5.7 5.7-.6-2.8-2.9-5.1-5.7-5.7 2.8-.6 5.1-2.9 5.7-5.7Z'],
 shield:['M8 2 13 4.2v3.7c0 3.1-2.1 5.3-5 6.1-2.9-.8-5-3-5-6.1V4.2L8 2Z'],
 bolt:['M9 2 4.5 8.5H8L7 14l4.5-6.5H8L9 2Z'],
 eye:['M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4Z','M8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z'],
};
function termSvg(name,cls=''){
 const svg=document.createElementNS(SVG_NS,'svg');
 svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','pc-ico'+(cls?' '+cls:''));
 for(const d of (TERM_ICONS[name]||TERM_ICONS.pwsh)){
  const p=document.createElementNS(SVG_NS,'path');p.setAttribute('d',d);svg.append(p);
 }
 return svg;
}
function shellIconKind(badge,target='windows'){
 const b=String(badge||'').toLowerCase();
 if(b.includes('wsl'))return 'wsl';
 if(b.includes('cmd'))return 'cmd';
 if(b.includes('deb')||target==='debian')return 'debian';
 return 'pwsh';
}

function shortSessionBadge(row,target='windows'){
 const raw=String(row?.description||'').trim();
 if(!raw)return target==='debian'?'Deb':'PS';
 if(/^wsl\b/i.test(raw))return 'WSL';
 return raw.length>8?raw.slice(0,8):raw;
}
function truncateDisplayPath(dir,fallback='项目工作区',maxLen=34){
 const clean=String(dir||'').trim();
 if(!clean)return fallback;
 const unix=clean.startsWith('/');
 const sep=unix?'/':'\\';
 const parts=clean.split(/[\\/]+/).filter(Boolean);
 if(!parts.length)return fallback;
 if(/^[a-f0-9]{24}$/i.test(parts.at(-1)))return fallback;
 const root=unix?'/':(/^[A-Za-z]:$/.test(parts[0])?parts[0]+sep:parts[0]);
 const tail=parts.length>1?parts.slice(-2).join(sep):parts[0];
 if(clean.length<=maxLen)return clean;
 const compact=(root.endsWith(sep)?root:root+sep)+'…'+sep+tail;
 if(compact.length<=maxLen)return compact;
 const last=parts.at(-1);
 const shortTail=(root.endsWith(sep)?root:root+sep)+'…'+sep+last;
 return shortTail.length<=maxLen?shortTail:'…'+sep+last.slice(-(maxLen-2));
}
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

// Render clean single-row browser-style terminal tabs: show all running sessions
// plus the currently selected session (if inspecting an ended log) so old closed
// runs never pile up in the tab strip. Full history stays accessible inside ⋯.
function terminalTabs(rows,selected,host,{target='windows',choose,stopTab,newTabBtn,launchMenuBtn}){
 const group=node('div','pc-pty-sessions'),strip=node('div','pc-pty-tab-strip'),tabs=node('div','pc-pty-tabs');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','终端会话');
 const visibleRows=rows.filter(r=>activeSession(r)||r===selected);
 const displayRows=visibleRows.length?visibleRows:[selected];
 // Scrolling a tab into view must never scroll an ancestor or move the desktop camera.
 function reveal(tab){
  const left=tab.offsetLeft,right=left+tab.offsetWidth;
  if(left<tabs.scrollLeft)tabs.scrollLeft=left;
  else if(right>tabs.scrollLeft+tabs.clientWidth)tabs.scrollLeft=right-tabs.clientWidth;
 }
 let active;
 const buttons=displayRows.map((r,i)=>{
  const tab=button('',()=>choose(r.session_id),'pc-pty-tab'),current=r===selected;
  const live=activeSession(r);
  const badge=shortSessionBadge(r,target);
  const ordinal=displayRows.length>1?' '+(i+1):'';
  const statusInfo=sessionStatus(r);
  tab.id='pc-pty-tab-'+i;
  tab.title=badge+(r.started_at?' · '+timeLabel(r.started_at):'');
  tab.setAttribute('role','tab');tab.setAttribute('aria-controls',host.id);
  tab.setAttribute('aria-selected',String(current));tab.tabIndex=current?0:-1;
  const dot=node('span','pc-tab-dot');dot.setAttribute('aria-hidden','true');
  const iconKind=shellIconKind(badge,target);
  const ico=termSvg(iconKind,'pc-tab-ico');ico.dataset.kind=iconKind;
  tab.append(dot,ico,node('span','pc-pty-number',badge+ordinal));
  if(live&&stopTab){
   const closeBtn=node('span','pc-tab-close');
   closeBtn.setAttribute('role','button');
   closeBtn.title='结束该终端';closeBtn.setAttribute('aria-label','结束 '+badge);
   closeBtn.append(termSvg('close'));
   closeBtn.onclick=e=>{e.stopPropagation();return stopTab(r);};
   tab.append(closeBtn);
  }
  tabState(tab,...statusInfo);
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
 strip.append(tabs);
 if(newTabBtn||launchMenuBtn){
  const split=node('div','pc-new-split');
  if(newTabBtn)split.append(newTabBtn);
  if(launchMenuBtn)split.append(launchMenuBtn);
  strip.append(split);
 }
 group.append(strip);
 // Defer reveal to the next animation frame so observing the strip never forces
 // synchronous layout reads inside ResizeObserver delivery.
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
 const disposeSelects=setupGlassSelects(root);
 const heading=node('label','pc-title','项目'),head=node('header','pc-head'),body=node('main','pc-main'),info=node('div','pc-message');
 info.setAttribute('role','status');info.hidden=true;
 const host=node('div','pc-terminal'),status=node('span','pc-live');
 if(page==='terminal'){
  host.id='pc-pty-panel';host.setAttribute('role','tabpanel');status.setAttribute('role','status');
 }
 frame.append(head,info,body);root.append(frame);
 let preview,resumePreview,activityTimer,deadline,dismiss,bundle;
 let running=false,state,current='默认项目',request='',target='windows',session,scope,epoch=0,terminal;
 let enhancer=null,stage=null,activePopover=null,currentCwd='',profilesCache=new Map(),lastRows=[],cwdBadge=null,perfBadge=null,launchAt=0;
 const visible=()=>running&&!root.hidden&&!document.hidden&&document.body.dataset.visible!=='false';
 const foreground=()=>visible()&&!!root.closest('.os-float[data-active]:not([inert])');
 const project=()=>state?.Projects[current];
 const say=(text,tone='error')=>{info.textContent=text||'';info.hidden=!text;info.dataset.tone=tone;};
 const read=async payload=>{
  // Mutations and page-specific reads are bound to the displayed environment.
  // A list refresh must still work after a switch or a removed container.
  const p=payload.project&&state?.Projects[payload.project];
  if(p&&payload.action!=='list'&&payload.action!=='new'){
   payload={...payload,expected_project:{Computer:state.ID,Owner:p.Owner,Backend:p.Backend,Container:p.Container||''}};
  }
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
    const action=({run:'运行隔离工具',catalog:'读取工具目录',propose:'提交候选'})[value.action]||'使用工作电脑';
    activity.replaceChildren(node('span','',value.member+' · '+value.project+' · '+action),button('停止并接手',async()=>{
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
  if(page==='terminal'||page==='library'){head.hidden=true;head.replaceChildren();return;}
  head.hidden=false;
  const selector=choice('项目',Object.keys(state.Projects).map(n=>[n,n]),current,name=>{
   selector.value=current;void switchProject(name);
  });
  selector.id='pc-'+page+'-project';heading.htmlFor=selector.id;
  const add=button('＋',()=>promptLine('新项目','每个项目单独保存输入、成果和工具权限。',name=>run('new',{project:name},()=>{current=name;return paint();}),true),'pc-add');
  add.title='新建项目';add.setAttribute('aria-label',add.title);
  head.replaceChildren(heading,selector,add);
 }
 function previewActions(p,liveLine,opsLine){
  const shared=preview?.owner===p.Owner&&preview.url&&Date.parse(preview.expires)>Date.now()?preview:null;
  const row=node('div','pc-actions pc-share');
  (shared?liveLine:opsLine).append(row);
  const isCurrent=()=>row.isConnected&&page==='environment'&&project()?.Owner===p.Owner;
  const publish=()=>{
   const share=button('',()=>{
    if(!isCurrent())return;
    promptLine('共享项目预览','将「'+p.Name+'」输出目录的 index.html 生成本机快照，5 分钟后自动失效。',()=>{
     if(!isCurrent())return;
     void run('publish',{},async()=>{
      await paint();
      if(visible()&&page==='environment'&&project()?.Owner===p.Owner&&preview?.owner===p.Owner)await browserPage.preview(preview.url);
     });
    });
   });
   share.id='pc-publish';share.append(termSvg('eye'),node('span','','共享预览'));share.title='共享项目输出预览';
   row.replaceChildren(share);
  };
  if(!shared){publish();return;}
  const remaining=()=>Date.parse(shared.expires)-Date.now();
  const update=()=>{
   if(!isCurrent()||!visible())return;
   clearTimeout(deadline);
   if(remaining()>0){deadline=setTimeout(update,remaining()+10);return;}
   // Expiration only retires these controls. Keep open details, focus and scroll.
   preview=undefined;resumePreview=null;opsLine.append(row);publish();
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
  const hero=node('div','pc-summary'),symbol=node('div','pc-symbol'),text=node('div'),liveLine=node('div','pc-actions pc-live-actions'),opsActions=node('div','pc-actions');
  const tile=desktopIcon('environment').svg;
  tile.firstElementChild.setAttribute('d','M4 8q0-3 3-3h7l3 4h9q2 0 2 3v12q0 3-3 3H7q-3 0-3-3zM4 13h24');
  symbol.append(tile);
  const enter=system=>launch('terminal',{system,project:current,owner:p.Owner,enter:true});
  // A project retains its chosen backend after the private system is
  // uninstalled. Never silently promote a click to the user's own Docker.
  const engines=[['local','本机 Docker']];
  if(state.Distro==='ready'||p.Backend==='debian')engines.push(['debian',state.Distro==='ready'?'内置沙箱':'内置未启用']);
  const backend=choice('隔离引擎',engines,p.Backend,v=>{
   backend.value=p.Backend;
   if(v!==p.Backend)void run('probe',{backend:v},()=>paint());
  });
  backend.disabled=!!p.Container;

  const envChip=(ico,label,cls='')=>{
   const c=node('span','pc-env-chip'+(cls?' '+cls:''));
   c.append(termSvg(ico),node('span','',label));
   return c;
  };
  const icoBtn=(ico,label,click,cls='')=>{
   const b=button('',click,cls);
   b.append(termSvg(ico),node('span','',label));
   return b;
  };

  // 1. Host Runtime Observability Card (native Windows, always online).
  const windows=node('section','pc-tier pc-native'),local=node('div','pc-symbol'),hostInfo=node('div','pc-tier-text');
  local.append(desktopIcon('terminal').svg);
  const winTitle=node('div','pc-tier-name'),winStage=node('span','pc-env-badge','在线');
  winStage.dataset.ready='true';
  winTitle.append(node('strong','','原生 Windows'),winStage);
  const winChips=node('div','pc-env-chips');
  winChips.append(envChip('spark','Eyra 主环境'),envChip('bolt','即时响应'));
  hostInfo.append(winTitle,winChips);
  const native=icoBtn('pwsh','终端',()=>enter('windows'),'pc-env-pill');native.id='pc-native-terminal';native.title='打开本机终端';
  windows.append(local,hostInfo,native);

  // 2. Workspace Runtime Observability Card (pure status view; manual ops tucked inside collapsed drawer).
  const engineLabel=p.Backend==='debian'?'内置沙箱':'本机 Docker';
  const projBadgeText=!p.Container?'自动托管':p.Status==='运行中'?'沙箱运行中':p.Status;
  const projTitle=node('div','pc-tier-name'),projStage=node('span','pc-env-badge',projBadgeText);
  if(!p.Container||p.Status==='运行中')projStage.dataset.ready='true';
  projTitle.append(node('strong','','运行观测'),projStage);
  const projChips=node('div','pc-env-chips');
  projChips.append(envChip('spark','Eyra 托管'),envChip('folder',p.Name),envChip('debian',engineLabel));
  const projSub=node('small','pc-obs-sub',!p.Container?'':p.Status==='已休眠'?'已休眠 · 产出已保留':p.Sampled?'更新于 '+timeLabel(p.Sampled):'');
  projSub.hidden=!projSub.textContent;
  text.append(projTitle,projChips,projSub);
  hero.append(symbol,text);

  // Live resource gauges only appear when a container is actually instantiated.
  const stats=node('div','pc-stats'),[cpu,...mem]=(p.Stats||'').split('  /  ');
  stats.append(metric('CPU',cpu),metric('内存',mem.join(' ')),metric(p.Users?.length?'使用中':'最近使用',p.Users?.join('、')||p.LastActor||'暂无'),metric('自动休眠',p.Keep?'手动保留':'空闲 5 分钟'));
  stats.hidden=!p.Container;

  const primary=icoBtn('plus',p.Container?'唤醒隔离':'创建隔离',()=>run('prepare',{backend:p.Backend}),'pc-env-soft');
  primary.id='pc-prepare';primary.disabled=p.Backend==='debian';
  let inside;
  if(p.Container&&p.Status==='运行中'){
   inside=icoBtn('pwsh','进终端',()=>enter('debian'),'pc-env-pill');
   inside.id='pc-enter';inside.disabled=p.Backend==='debian';
   const suspend=act('休眠','hibernate');suspend.id='pc-hibernate';
   liveLine.append(inside,suspend);
  }else opsActions.append(primary);
  if(p.Container){
   const remove=button('回收',()=>promptLine('回收项目隔离区','临时工作区 /work 将清空，产出文件 /output 会完整保留。',()=>run('remove')));
   remove.id='pc-remove';
   (p.Status==='运行中'?liveLine:opsActions).append(remove);
  }
  if(browserPage?.preview)previewActions(p,liveLine,opsActions);
  liveLine.hidden=!liveLine.children.length;

  const detail=node('details','pc-detail'),opsRow=node('div','pc-ops-row'),rows=node('div','pc-details');
  detail.append(node('summary','','运维与预览'));
  opsRow.append(head,backend);
  rows.append(metric('工作区',p.Name+' · '+engineLabel),
   metric('安全隔离','断网运行 · 产出保存至 /output'));
  for(const [key,value] of [['引擎',p.EngineVersion],['Compose',p.Compose],['Buildx',p.Builder],['镜像',p.Image],['容器',p.Container],['目录','/work 临时 · /output 持久'],['配额','0.75 CPU · 256 MiB · 96 进程'],['记录',p.Log?.join('\n')]]){
   if(value)rows.append(metric(key,value));
  }
  const dirs=node('div','pc-actions');
  for(const [key,label] of [['input','输入目录'],['output','输出目录'],['artifacts','工具成果']])dirs.append(button(label,()=>run('folder',{target:key},()=>{})));
  dirs.append(act('刷新','probe',{backend:p.Backend}));
  if(p.Container)dirs.append(act(p.Keep?'自动休眠':'保持常驻','keep',{keep:!p.Keep}));
  detail.append(opsRow,opsActions,rows,dirs);

  // 3. Linux Sandbox Observability Card (clean status face; deployment tucked inside disclosure).
  const stage=state.Distro,base=node('section','pc-tier pc-debian'),about=node('div','pc-tier-text');
  const linux=node('div','pc-symbol'),debChips=node('div','pc-env-chips');
  const verified=node('span','pc-env-chip pc-verify-meta','核验中…'),badge=node('span','pc-stage','核验中');
  debChips.append(envChip('shield','断网沙箱'),verified);
  const titleRow=node('div','pc-tier-name');titleRow.append(node('strong','','Debian 13'),badge);
  linux.append(desktopIcon('environment').svg);
  about.append(titleRow,debChips);base.append(linux,about);
  const liveTag=node('div','pc-tier-actions');
  const debOps=node('div','pc-actions pc-deb-ops');
  const enable=button('启用 Debian',()=>run('install',{},()=>p.Container?paint():run('probe',{backend:'debian'})),'pc-env-soft');
  enable.id='pc-install';enable.disabled=true;
  if(stage!=='ready')debOps.append(enable);
  let internal;
  if(stage==='ready'){
   const held=Object.values(state.Projects).filter(q=>q.Backend==='debian'&&q.Container&&q.Status==='运行中');
   if(!p.Container&&p.Backend!=='debian'){
    internal=act('切到内置沙箱','probe',{backend:'debian'},'pc-env-soft');
    internal.disabled=true;debOps.append(internal);
   }
   if(held.length){
    const live=node('span','pc-guest',held.length+' 个项目运行中');
    live.title='空闲后自动释放沙箱连接';
    liveTag.append(live);
   }
  }
  const location=node('details','pc-installed'),summary=node('summary','','空间与部署');
  const facts=node('div','pc-details');
  location.append(summary,facts);
  if(liveTag.children.length)base.append(liveTag);
  base.append(location);
  const reload=button('重新检查',()=>inspect(true));
  reload.id='pc-review-package';
  debOps.append(reload);
  const help=node('div','pc-capacity-note');
  help.append(node('small','','未启用时不占系统资源，仅在需要断网沙箱时按需展开。'),debOps);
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
   facts.replaceChildren(metric('安装位置',data.directory),metric('系统条件',data.status),
    metric('所在卷可用',data.storage),metric('随包文件',data.packed),
    metric('首次展开预估',data.estimate),metric('虚拟盘占用',data.disk));
   location.setAttribute('aria-busy','false');reload.removeAttribute('aria-disabled');
  }
  void inspect();
  if(state.Distro){
   const uninstall=button('移除专用系统',()=>promptLine('移除独立沙箱','将删除该沙箱内的临时文件与镜像，产出文件 /output 与工具库会完整保留。',()=>run('uninstall',{confirm:state.ID})));
   uninstall.id='pc-uninstall';dirs.append(uninstall);
  }
  if(!p.Container&&state.Images[p.Backend]){
   const purge=button('释放镜像缓存',()=>promptLine('移除缓存','仅移除已核验的基础镜像，下次使用时会从随包文件自动恢复。',()=>run('purge',{confirm:state.Images[p.Backend]})));
   const repair=button('修复镜像',()=>run('reimport',{},async value=>{
    await paint();say(value||'已导入独立基础镜像','success');
   }));
   repair.id='pc-repair';
   purge.id='pc-purge';dirs.append(purge,repair);
  }
  const workspace=node('section','pc-project-system');
  workspace.append(hero,stats,liveLine,detail);
  body.append(windows,base,workspace);
  // The expiry guard checks the attached controls, including after a project switch.
  resumePreview?.();
 }

 let tabStrip;
 function closePopover(){
  if(!activePopover)return;
  activePopover.close();
  activePopover=null;
 }
 function openPopover(anchor,cls,populate){
  if(activePopover?.anchor===anchor){closePopover();return;}
  closePopover();
  const pop=node('div','pc-popover '+cls);
  pop.setAttribute('role','menu');
  anchor.setAttribute('aria-expanded','true');
  const close=()=>{
   pop.remove();
   anchor.setAttribute('aria-expanded','false');
   document.removeEventListener?.('pointerdown',onOutside,true);
   document.removeEventListener?.('keydown',onEsc,true);
  };
  const onOutside=e=>{
   if(pop.contains?.(e.target)||anchor.contains?.(e.target)||e.target?.closest?.('.glass-select-list'))return;
   closePopover();
  };
  const onEsc=e=>{
   if(e.key==='Escape'){e.stopPropagation();closePopover();anchor.focus?.();}
  };
  activePopover={anchor,pop,close};
  populate(pop,closePopover);
  frame.append(pop);
  // Position popover cleanly right below anchor inside frame bounds.
  if(typeof anchor.getBoundingClientRect==='function'&&typeof frame.getBoundingClientRect==='function'){
   const fr=frame.getBoundingClientRect(),ar=anchor.getBoundingClientRect();
   const popW=Math.min(280,Math.max(200,fr.width-20));
   let left=ar.left-fr.left;
   if(left+popW>fr.width-10)left=Math.max(10,ar.right-fr.left-popW);
   pop.style.left=Math.round(left)+'px';
   pop.style.top=Math.round(ar.bottom-fr.top+6)+'px';
   pop.style.minWidth=Math.min(220,popW)+'px';
  }
  document.addEventListener?.('pointerdown',onOutside,true);
  document.addEventListener?.('keydown',onEsc,true);
 }
 async function loadProfiles(p){
  const cached=profilesCache.get(p.Owner);
  if(cached&&Date.now()-cached.at<30000)return cached.items;
  try{
   const res=await read({action:'profiles',project:p.Name});
   const list=Array.isArray(res.value?.profiles)?res.value.profiles:QUICK_PRESETS;
   profilesCache.set(p.Owner,{at:Date.now(),items:list});
   return list;
  }catch{
   return QUICK_PRESETS;
  }
 }
 function launchProfile(profile,p,multi=true){
  if(!profile||pending())return;
  if(profile.target==='debian'){
   if(!p.Container){
    launch('environment',{project:current,owner:p.Owner});
    return;
   }
   if(target!=='debian'){
    return change({system:'debian',enter:true,owner:p.Owner});
   }
   return run('open',{target:'debian',multi,label:profile.badge||'Deb',confirm:p.Owner},r=>paint(r.session_id));
  }
  const fields={
   target:'windows',
   shell:profile.shell||'',
   distro:profile.distro||'',
   label:profile.badge||profile.name||'',
   multi,
   confirm:p.Owner,
  };
  if(target!=='windows'){
   target='windows';
  }
  return run('open',fields,r=>paint(r.session_id));
 }
 function openLauncherMenu(anchor,p,ownsBar){
  if(!ownsBar())return;
  openPopover(anchor,'pc-launcher-pop',(pop,close)=>{
   const loading=node('div','pc-pop-loading','正在探测本机环境…');
   pop.append(loading);
   void loadProfiles(p).then(list=>{
    if(activePopover?.pop!==pop)return;
    pop.replaceChildren();
    const groups=[
     ['本机 Shell',list.filter(x=>x.kind==='shell')],
     ['Linux / 隔离容器',list.filter(x=>x.kind==='wsl'||x.kind==='container')],
    ];
    for(const [title,items] of groups){
     if(!items.length)continue;
     const sec=node('div','pc-pop-group');
     sec.append(node('div','pc-pop-heading',title));
     for(const item of items){
      const rowBtn=button('',()=>{
       close();
       if(!ownsBar())return;
       void launchProfile(item,p,true);
      },'pc-pop-item');
      rowBtn.setAttribute('role','menuitem');
      if(item.ready===false)rowBtn.dataset.ready='false';
      const iconKind=shellIconKind(item.badge||item.shell,item.target);
      const badge=node('span','pc-pop-badge');
      badge.dataset.kind=item.kind;badge.dataset.icon=iconKind;
      badge.append(termSvg(iconKind),node('span','',item.badge||'SH'));
      const meta=node('span','pc-pop-meta');
      meta.append(node('b','',item.name),node('small','',item.ready===false?'未检测到或未启用':(item.detail||'')));
      rowBtn.append(badge,meta);
      sec.append(rowBtn);
     }
     pop.append(sec);
    }
   });
  });
 }
 function openMoreMenu(anchor,p,ownsBar){
  if(!ownsBar())return;
  openPopover(anchor,'pc-more-pop',(pop,close)=>{
   const item=(label,detail,click,pressed=null)=>{
    const btn=button('',()=>{close();if(ownsBar())click();},'pc-pop-item pc-pop-action');
    btn.setAttribute('role','menuitem');
    if(pressed!=null)btn.setAttribute('aria-checked',String(pressed));
    btn.append(node('span','',label));
    if(detail)btn.append(node('small','',detail));
    return btn;
   };
   const ops=node('div','pc-pop-group');
   ops.append(
    item('把输出发给 Eyra','智能诊断',()=>{
     const out=terminal?.getLastBlockOutput?.(120)||terminal?.getRecentOutput?.(80)||'';
     const res=sendSnippetToEyra(out,{project:current,cwd:currentCwd});
     say(res.message,res.sent||res.copied?'success':'error');
    }),
    item('复制最后输出','剪贴板',()=>{
     const out=terminal?.getLastBlockOutput?.(120)||terminal?.getRecentOutput?.(80)||'';
     if(!out){say('当前终端没有可复制的输出');return;}
     navigator.clipboard?.writeText?.(out).then(()=>say('已复制最后一条命令输出','success')).catch(()=>say('复制失败'));
    }),
    item('清空屏幕','Clear',()=>{terminal?.clear?.();terminal?.focus?.();}),
   );
   pop.append(ops);

   const toggles=node('div','pc-pop-group');
   const acOn=!!enhancer?.enabled;
   toggles.append(
    item('智能命令补全','Tab / Ctrl+Space',()=>{
     if(!enhancer)return;
     const next=enhancer.setEnabled(!acOn);
     const footAc=body.querySelector('.pc-foot-ac');
     if(footAc)footAc.setAttribute('aria-pressed',String(next));
     say(next?'已开启智能命令补全':'已关闭智能命令补全','success');
    },acOn),
    item('GPU 硬件加速 (WebGL)',terminal?.isWebgl?.()?'已开启':'默认关闭',()=>{
     const next=!terminal?.isWebgl?.();
     try{localStorage?.setItem?.(WEBGL_STORAGE_KEY,next?'1':'0');}catch{}
     void terminal?.setWebgl?.(next).then(ok=>{
      say(ok?'已切换至 WebGL GPU 渲染':'已切换回标准透明渲染','success');
     });
    },!!terminal?.isWebgl?.()),
   );
   pop.append(toggles);

   // Context controls (Project / Target / Session History) live cleanly inside ⋯
   // instead of cluttering the main terminal topbar.
   const ctxGroup=node('div','pc-pop-group pc-pop-context');
   ctxGroup.append(node('div','pc-pop-heading','工作区与历史'));
   const projRow=node('div','pc-pop-field');
   projRow.append(node('span','','项目'));
   const projSelect=choice('项目',Object.keys(state.Projects).map(n=>[n,n]),current,name=>{
    close();void switchProject(name);
   });
   projSelect.id='pc-terminal-project';
   const projAdd=button('＋',()=>{
    close();
    promptLine('新项目','每个项目单独保存输入、成果和工具权限。',name=>run('new',{project:name},()=>{current=name;return paint();}),true);
   },'pc-pop-mini');
   projAdd.title='新建项目';projAdd.setAttribute('aria-label','新建项目');
   projRow.append(projSelect,projAdd);
   ctxGroup.append(projRow);

   const targetRow=node('div','pc-pop-field');
   targetRow.append(node('span','','环境'));
   const targetSelect=choice('执行环境',[['windows','本机 Windows / WSL'],['debian','Debian 13 容器']],target,value=>{
    close();void change({system:value,autoStart:value==='windows'});
   });
   targetSelect.id='pc-target';
   targetRow.append(targetSelect);
   ctxGroup.append(targetRow);

   if(lastRows.length){
    const histRow=node('div','pc-pop-field');
    histRow.append(node('span','','历史'));
    const histItems=lastRows.map((r,i)=>{
     const badge=shortSessionBadge(r,target);
     const [,st]=sessionStatus(r);
     return [String(r.session_id),'#'+(lastRows.length-i)+' '+badge+' · '+st];
    });
    const histSelect=choice('终端历史',histItems,String(session?.session_id||''),val=>{
     close();
     const id=Number(val);
     if(id&&id!==session?.session_id)return paint(id);
    });
    histRow.append(histSelect);
    ctxGroup.append(histRow);
   }
   pop.append(ctxGroup);
  });
 }
 function syncRootAttrs(){
  root.dataset.target=target;
  root.dataset.project=current;
  root.dataset.sessionId=session?String(session.session_id):'';
  root.dataset.running=String(activeSession(session));
  root.dataset.exitCode=session?.exit_code!=null?String(session.exit_code):'';
 }
 function updatePerfBadge(){
  if(!perfBadge)return;
  if(!session){perfBadge.textContent='';return;}
  if(activeSession(session)){
   if(launchAt>0){
    const ms=Math.max(1,Math.round((typeof performance!=='undefined'?performance.now():Date.now())-launchAt));
    launchAt=0;
    perfBadge.textContent=ms>=1000?(ms/1000).toFixed(2)+'s':ms+'ms';
    perfBadge.dataset.state='live';
    return;
   }
   if(!perfBadge.textContent||perfBadge.dataset.state!=='live'){
    perfBadge.textContent='TrueColor';
    perfBadge.dataset.state='live';
   }
  }else{
   perfBadge.textContent='回车重开';
   perfBadge.dataset.state='idle';
  }
 }
 function termState(){
  if(session&&!activeSession(session))roster.finish(binding());
  const [tone,label]=sessionStatus(session);
  // Receipts arrive even when a prompt is idle. Avoid rewriting the live region
  // or setting the same disabled attributes on every PTY read.
  if(status.textContent!==label)status.textContent=label;
  if(status.dataset.state!==tone)status.dataset.state=tone;
  if(tabStrip)tabState(tabStrip.active,tone,label);
  const live=activeSession(session);
  syncRootAttrs();
  updatePerfBadge();
  const tabClose=tabStrip?.active?.querySelector?.('.pc-tab-close');
  if(tabClose)tabClose.hidden=!live;
  const start=body.querySelector('#pc-start');
  const unavailable=target==='debian'&&!project()?.Container;
  const blocked=!!(live||session?.blocked||unavailable);
  if(start&&start.disabled!==blocked)start.disabled=blocked;
 }
 function connect(){
  if(!running)return;
  if(!visible()){clearTimeout(deadline);closePopover();enhancer?.closeOverlays?.();}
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
  if(!terminal){
   terminal=createPtyController({
    terminalRead:terminalApi('read'),
    terminalResize:terminalApi('resize'),
    terminalInput:terminalApi('input'),
    openLink:uri=>api?.openLink?.(uri),
   },host,{
    onError:say,
    onReceipt:termState,
    onCwd:dir=>{
     currentCwd=dir||'';
     if(cwdBadge){
      cwdBadge.textContent=truncateDisplayPath(currentCwd,current==='默认项目'?'项目工作区':current);
      if(cwdBadge.parentNode)cwdBadge.parentNode.title=currentCwd?'点击复制路径：'+currentCwd:current;
     }
     updatePerfBadge();
    },
    onBlock:blk=>enhancer?.onBlock(blk),
    onKey:ev=>enhancer?enhancer.handleKey(ev):true,
    onEndedKey:ev=>{
     // Pressing Enter on an ended session immediately opens a fresh live shell so
     // the user is never stuck unable to type.
     if(ev.key==='Enter'&&!ev.shiftKey&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey&&!pending()){
      ev.preventDefault();ev.stopPropagation();
      const proj=project();
      if(proj&&(target==='windows'||proj.Container)){
       launchAt=typeof performance!=='undefined'?performance.now():Date.now();
       void run('open',{target,multi:true,confirm:proj.Owner},r=>paint(r.session_id));
      }
      return false;
     }
     return true;
    },
    onDataSent:data=>enhancer?.onDataSent(data),
    isWsl:()=>/\bwsl\b/i.test(session?.description||''),
   });
   try{
    if(localStorage?.getItem?.(WEBGL_STORAGE_KEY)==='1')void terminal.setWebgl?.(true);
   }catch{}
  }
  const bar=node('div','pc-pty-bar');
  body.append(bar);
  const result=await read({action:'terminals',project:p.Name,target});
  if(ticket!==epoch||!running)return;
  const {rows,row}=history.choose(p.Owner,target,result.value||[],selectedID);
  lastRows=rows;
  session=row;
  if(session)session.generation??=0;
  currentCwd='';
  scope={task_id:p.Owner,agent_id:target,generation:0};
  roster.refresh(p.Owner,p.Name,target,rows);
  const ownsBar=()=>ticket===epoch&&running&&!pending()&&!dismiss;
  const stopRow=targetRow=>{
   if(!ownsBar()||!activeSession(targetRow))return;
   return run('stop',{target,session_id:targetRow.session_id,session_generation:targetRow.generation||0,confirm:p.Owner},()=>paint(targetRow.session_id));
  };
  const newTab=button('',()=>{
   if(!ownsBar())return;
   if(target==='debian'&&!p.Container){launch('environment',{project:current,owner:p.Owner});return;}
   launchAt=typeof performance!=='undefined'?performance.now():Date.now();
   return run('open',{target,multi:true,confirm:p.Owner},r=>paint(r.session_id));
  },'pc-new-tab');
  newTab.id='pc-new-tab';newTab.title='新建终端标签';newTab.setAttribute('aria-label',newTab.title);
  newTab.append(termSvg('plus'));
  const launchMenu=button('',()=>openLauncherMenu(launchMenu,p,ownsBar),'pc-launch-caret');
  launchMenu.id='pc-launch-menu';launchMenu.title='选择终端环境（PowerShell / CMD / WSL / Debian）';
  launchMenu.setAttribute('aria-label',launchMenu.title);
  launchMenu.setAttribute('aria-haspopup','menu');launchMenu.setAttribute('aria-expanded','false');
  launchMenu.append(termSvg('chevron'));

  if(session){
   session.blocked=rows.some(r=>r!==session&&activeSession(r));
   tabStrip=terminalTabs(rows,session,host,{
    target,
    choose:id=>{
     if(!ownsBar())return;
     closePopover();
     if(id!==session.session_id)return paint(id);
     if(foreground())terminal.focus();
    },
    stopTab:stopRow,
    newTabBtn:newTab,
    launchMenuBtn:launchMenu,
   });
   bar.append(tabStrip.group);
  }else{
   bar.dataset.empty='true';
   const split=node('div','pc-new-split');
   split.append(newTab,launchMenu);
   bar.append(split);
  }

  const tools=node('div','pc-pty-tools');
  const searchBtn=button('',()=>{if(ownsBar())enhancer?.toggleSearch();},'pc-tool-icon');
  searchBtn.id='pc-search';searchBtn.title='搜索终端输出 (Ctrl+Shift+F)';searchBtn.setAttribute('aria-label',searchBtn.title);
  searchBtn.append(termSvg('search'));
  searchBtn.hidden=!session;
  const moreBtn=button('',()=>openMoreMenu(moreBtn,p,ownsBar),'pc-tool-icon');
  moreBtn.id='pc-more';moreBtn.title='更多选项（项目、环境、历史、补全、发给 Eyra）';
  moreBtn.setAttribute('aria-label',moreBtn.title);
  moreBtn.setAttribute('aria-haspopup','menu');moreBtn.setAttribute('aria-expanded','false');
  moreBtn.append(termSvg('more'));
  tools.append(searchBtn,moreBtn);
  bar.append(tools);

  const missing=target==='debian'&&!p.Container;
  if(!session){
   cwdBadge=null;perfBadge=null;
   const blank=node('div','pc-empty'),prompt=node('div','pc-prompt');
   prompt.setAttribute('aria-hidden','true');
   const emptyTools=node('div','pc-empty-actions');
   const start=button(target==='windows'?'立即开启终端':'进入 Debian 终端',()=>{
    if(!ownsBar()||start.disabled)return;
    launchAt=typeof performance!=='undefined'?performance.now():Date.now();
    return run('open',{target,confirm:p.Owner},r=>paint(r.session_id));
   },'pc-primary');
   start.id='pc-start';
   emptyTools.append(start);
   if(missing){
    start.hidden=true;
    emptyTools.append(button('前往环境创建容器',()=>ownsBar()&&launch('environment',{project:current,owner:p.Owner}),'pc-primary pc-go-environment'));
   }
   blank.append(prompt,node('h2','',target==='windows'?'Aieyra Terminal':'Debian 13 容器终端'),
    node('small','',missing?'当前项目尚未创建 Debian 容器，前往「环境」一键启用后即可使用。':target==='windows'?'原生 PowerShell 7 · TrueColor 真彩 · Tab 智能补全 · 支持 CMD / WSL / Debian':'隔离沙箱执行，临时文件位于 /work，持久成果保存至 /output。'),emptyTools);
   if(target==='windows'){
    const chips=node('div','pc-quick-chips');
    chips.setAttribute('role','group');chips.setAttribute('aria-label','快捷启动环境');
    for(const preset of QUICK_PRESETS){
     const chip=button('',()=>{
      if(!ownsBar())return;
      launchAt=typeof performance!=='undefined'?performance.now():Date.now();
      return launchProfile(preset,p,false);
     },'pc-quick-chip');
     const iconKind=shellIconKind(preset.badge,preset.target);
     chip.dataset.icon=iconKind;
     chip.append(termSvg(iconKind),node('span','',preset.badge));
     chip.title=preset.name+' — '+preset.detail;
     chips.append(chip);
    }
    blank.append(chips);
   }
   body.append(blank);termState();
  }else{
   stage=node('div','pc-terminal-stage');
   stage.addEventListener?.('mousedown',e=>{
    if(e.target===stage)terminal?.focus();
   });
   stage.append(host);
   enhancer=createTerminalEnhancer({
    stage,
    controller:terminal,
    requestComplete:async({query,workdir})=>{
     const r=await read({action:'complete',project:p.Name,query,workdir});
     return r.value?.items||[];
    },
    getContext:()=>({project:current,cwd:currentCwd}),
    onNotify:(msg,tone)=>say(msg,tone),
   });

   // Quiet 26px bottom micro-status bar: smart middle-truncated path + startup/perf metric + quick tools.
   const footer=node('footer','pc-term-footer');
   const cwdWrap=button('',()=>{
    const txt=currentCwd||current;
    navigator.clipboard?.writeText?.(txt).then(()=>say('已复制目录：'+txt,'success')).catch(()=>{});
   },'pc-foot-cwd');
   cwdBadge=node('span','',truncateDisplayPath(currentCwd,current==='默认项目'?'项目工作区':current));
   cwdWrap.append(termSvg('folder'),cwdBadge);
   cwdWrap.title='当前工作目录（点击复制）';
   const badgeText=shortSessionBadge(session,target);
   const badgeKind=shellIconKind(badgeText,target);
   const shellPill=node('span','pc-foot-shell');shellPill.dataset.icon=badgeKind;
   shellPill.append(termSvg(badgeKind),node('span','',badgeText));
   perfBadge=node('span','pc-foot-perf','');
   const footRight=node('div','pc-foot-right');
   const acText=node('span','','补全');
   const acPill=button('',()=>{
    if(!ownsBar()||!enhancer)return;
    const on=enhancer.setEnabled(!enhancer.enabled);
    acPill.setAttribute('aria-pressed',String(on));
   },'pc-foot-btn pc-foot-ac');
   acPill.append(termSvg('spark'),acText);
   acPill.setAttribute('aria-pressed',String(enhancer.enabled));
   acPill.title='智能命令补全（Tab / Ctrl+Space，Shift+Enter 换行）';
   const eyraBtn=button('',()=>{
    if(!ownsBar())return;
    const out=terminal?.getLastBlockOutput?.(120)||terminal?.getRecentOutput?.(80)||'';
    const res=sendSnippetToEyra(out,{project:current,cwd:currentCwd});
    say(res.message,res.sent||res.copied?'success':'error');
   },'pc-foot-btn pc-foot-eyra');
   eyraBtn.append(termSvg('spark'),node('span','','Eyra'));
   eyraBtn.title='把最近终端输出发给 Eyra 诊断';
   footRight.append(acPill,eyraBtn);
   footer.append(cwdWrap,shellPill,perfBadge,footRight);

   body.append(stage,footer);termState();connect();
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
  closePopover();enhancer?.close();enhancer=null;stage=null;cwdBadge=null;perfBadge=null;
  tabStrip?.close();terminal?.bind(null,null,false);scope=session=tabStrip=null;
  header();body.replaceChildren();body.dataset.page=page;root.dispatchEvent(new Event('app-status'));
  try{
   if(page==='environment')environment(project());
   if(page==='terminal')await terminalPage(project(),ticket,selectedID);
   if(page==='library')await library?.({body,state,project:project(),button,node,choice,metric,run,promptLine,say,read,paint});
  }catch(e){if(ticket===epoch)say(e.message);}
 }
 function change({project:name=current,system=target,sessionId=0,enter=false,autoStart=false,owner}={}){
  if(pending())return;
  dismiss?.();
  return run('list',{project:name},async()=>{
   if(!running)return;
   if(owner&&state.Projects[name]?.Owner!==owner)throw Error('项目已变化，请重新打开终端');
   current=name;target=system;
   const intended=epoch+1;
   await paint(sessionId);
   if(page!=='terminal'||epoch!==intended||pending()||!running||!scope)return;
   if(liveSession())return;
   if(enter){
    if(scope.task_id!==owner||scope.agent_id!==system||session?.blocked)return;
    if(system==='debian'&&(!project()?.Container||project().Status!=='运行中'))throw Error('请先在环境中启动该项目');
    launchAt=typeof performance!=='undefined'?performance.now():Date.now();
    return run('open',{target,confirm:owner},row=>paint(row.session_id));
   }
   // When opening Terminal directly on Windows with no running shell (either empty
   // or only exited historical logs), immediately spawn a live shell so the user
   // can type commands right away instead of staring at a dead log or Start button.
   if(autoStart&&!sessionId&&system==='windows'&&!session?.blocked){
    const own=project()?.Owner;
    if(own){
     launchAt=typeof performance!=='undefined'?performance.now():Date.now();
     return run('open',{target:'windows',confirm:own},row=>paint(row.session_id));
    }
   }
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
 window.addEventListener('beforeunload',()=>{observer.disconnect();disposeSelects?.();clearTimeout(deadline);clearTimeout(activityTimer);closePopover();enhancer?.close();tabStrip?.close();terminal?.close();},{once:true});
 return {
  root,
  open(options){
   const freshOpen=!running;
   const auto=page==='terminal'&&options?.autoStart!==false&&!options?.sessionId&&!options?.project&&(options?.system??target)==='windows'&&(freshOpen||!session);
   const opts={...options,autoStart:options?.autoStart??auto};
   if(running){
    if((options?.project&&options.project!==current)||(options?.system&&options.system!==target)||options?.sessionId||options?.enter){
     if(pending()||dismiss)throw Error('请先完成当前操作');
     return change(opts);
    }
    if(!state&&!pending())return change(opts);
    if(page==='terminal'&&!session&&auto&&!pending()&&!dismiss)return change(opts);
    void refreshProjects();return;
   }
   running=true;connect();return change(opts);
  },
  focus(){if(visible()&&session){terminal?.focus();return true;}},
  refreshProjects,
  sync(){connect();if(running&&visible()&&page==='environment')void refreshProjects();},project:()=>page==='library'?'':current,busy:()=>page==='terminal'&&roster.size>0,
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
   closePopover();enhancer?.close();enhancer=null;stage=null;cwdBadge=null;perfBadge=null;launchAt=0;lastRows=[];currentCwd='';profilesCache.clear();
   dismiss?.();terminal?.close();terminal=null;host.replaceChildren();
   tabStrip?.close();tabStrip=session=scope=state=preview=resumePreview=bundle=null;current='默认项目';target='windows';
   activity.hidden=true;activity.replaceChildren();delete activity.dataset.active;
   body.replaceChildren();head.replaceChildren();say('');
  }
 };
}
