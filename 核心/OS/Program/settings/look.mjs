// <AI-CHAIN v1>
// Map: ../../../文档/INDEX.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: TABS; layoutField; TEXT_KEYS; MOTION_LABELS; extraMotion; SAMPLE_USER; SAMPLE_EYRA; SAMPLE_ANIMATION; MOTION_EN; MOTION_OPTIONS_EN; textOf; setupLook
// Impact: python -B scripts/code-atlas.py show Program/settings/look.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 外观：正文、状态与思考动画、头像与名字、版面。
// 每个标签顶部是一块实景预览，用和真实界面同一套类名与样式画出来；拖动只改预览，保存后才落到界面上。
// 存储分两处：普通对话和侧栏排版分别在个人资料的 chatLayout 和 sidebarChatLayout 里（chat-layout.mjs）；字体、字重、间距、描边与阴影、首行缩进在外观配置里，
// Eyra 与你的正文用同一套，保存时同时写进 assistant 与 user 两个区域。
import {reportSystemError} from '../../Client/Desktop/ui/feedback.mjs';
import {el} from '../../Client/Desktop/ui/views.mjs';
import {colorField} from '../../Client/Desktop/ui/glass-color.mjs';
import {renderMarkdown} from '../../Client/Desktop/ui/markdown.mjs';
import {applyAppearance,regionStyle,THINKING_STYLE} from '../../Client/Desktop/ui/appearance.mjs';
import {CHAT_LAYOUT,SIDEBAR_CHAT_LAYOUT,normalizeChatLayout,normalizeSidebarChatLayout,applyChatLayout,applySidebarChatLayout,slider} from '../../Client/Desktop/ui/chat-layout.mjs';
import {chatAvatar,renderUserText} from '../../Client/Desktop/ui/chat-column.mjs';
import {createRoleRing,paintRoleRing,roleIdentity} from '../../../../中枢/UI/role-identity.mjs';
import {tabKeyboard,syncChildren} from '../../Client/Desktop/ui/interaction.mjs';
import {createThoughtView} from '../../Client/Desktop/ui/thought-view.mjs';
import {motionAllowed,observeMotion} from '../../Client/Desktop/ui/motion.mjs';
import {watchPresentation} from '../../Client/Desktop/ui/live-presentation.mjs';
import {arrangeLookFields} from './look-layout.mjs';

const TABS=[['text','正文'],['status','状态'],['people','头像与名字'],['layout','版面'],['sidebar','对话侧栏']];
export function cssUrlValue(raw){
 const value=String(raw||'').trim();
 if(!value||/[\r\n\0]/.test(value))return '';
 return 'url("'+value.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'")';
}
// 正文的字体与修饰保存在 appearance 的两个作者区域，字号与行距同时投影到 chatLayout。
const TEXT_KEYS=['font_latin','font_cjk','color','weight','letter_spacing','paragraph_spacing','stroke_width','shadow_blur'];
const MOTION_LABELS={status_animation:'状态',thinking_animation:'思考',spread_animation:'扩散',work_animation:'工作',name_animation:'名字特效',inner_animation:'内圈'};
const extraMotion=settings=>Object.fromEntries(['spread_animation','work_animation','name_animation','inner_animation'].map(key=>[key,settings[key]]));
const SAMPLE_USER='今天读到哪一页了？';
const SAMPLE_EYRA='第 12 页。我们从这里接着读。\n\nChapter 2 · 一封来信';
const SAMPLE_ANIMATION='正在核对界面，将关键步骤整理清楚，再依次验证实际结果。';
const MOTION_EN={status_animation:'Status',thinking_animation:'Thinking',spread_animation:'Outer ring',work_animation:'Working',name_animation:'Name effect',inner_animation:'Inner ring'};
const MOTION_OPTIONS_EN={
 status_animation:['Soft crossfade','Vertical track','Elastic snap','Shutter sweep','3D flip','Instant'],
 thinking_animation:['Mist emerge','Cipher decode','Ballistic align','Curtain unfold','Laser scan','Instant'],
 spread_animation:['Clear ripple','Double echo','Quiet tide','Step rings','Orbital ellipse','Still'],
 work_animation:['Pulse beat','Radar scan','Mech step','Dual axis','Crisp strike','Still'],
 name_animation:['Cyber glitch','Matrix scramble','Scanline','Prism split','Metal etch','None'],
 inner_animation:['Quiet pulse','Star orbit','Breath wave','Sparkle','Vernier','Still'],
};

function textOf(settings){const a=settings.regions.assistant,out={stroke_color:a.stroke_color,shadow_color:a.shadow_color};for(const k of TEXT_KEYS)out[k]=a[k];return out;}
export function matchesAppearanceBase(latest,read,baseline){
 if(latest?.ok===false||!latest?.settings?.regions?.assistant)return false;
 if(latest.settings.regions.identity?.color!==read?.settings?.regions?.identity?.color)return false;
 const curAssistant=latest.settings.regions.assistant,baseAssistant=read?.settings?.regions?.assistant;
 if(curAssistant.size!==baseAssistant?.size||curAssistant.line_height!==baseAssistant?.line_height)return false;
 if(JSON.stringify(latest.settings.regions.user??null)!==JSON.stringify(read?.settings?.regions?.user??null))return false;
 return JSON.stringify([extraMotion(latest.settings),textOf(latest.settings),latest.settings.first_line_indent,latest.settings.regions.status,latest.settings.thinking_animation,latest.settings.status_animation])===JSON.stringify([baseline.motion,baseline.text,baseline.indent,baseline.status,baseline.thinkingAnimation,baseline.statusAnimation]);
}

// AI-NODE: settings.look | 外观和光圈预览 | #appearance-settings | appearance.halo, appearance.reduced, appearance.system-font
// AI-CHAIN: settings.look -> ui.halo | createRoleRing + paintRoleRing | appearance | appearance.halo
// AI-SPEC: appearance.draft-isolated | 未提交的圆角、字体和尺寸只在样本预览，提交后才广播 | 知识库/共识/模块/M05-设置外观与光圈动效.md
export function setupLook(api,{profile,saveLayout,onApply=()=>{}}){
 const $=id=>document.getElementById(id),section=$('appearance-settings');
 const english=()=>/^en(?:-|$)/i.test(document.documentElement?.lang||'')||/^en(?:-|$)/i.test((section.ownerDocument||document).defaultView?.navigator?.language||'');
 const local=(zh,en)=>english()?en:zh;
 const tabButtons=new Map();tabKeyboard($('look-tabs'));
 const win=(section.ownerDocument||document).defaultView;
 const settingsBody=$('settings-body'),settingsTabs=$('onboarding').querySelector('.settings-tabs');
 const fitPreview=()=>{
  const available=settingsBody.clientHeight-(settingsBody.clientWidth<480?448:328);
  section.style.setProperty('--look-layout-preview-height',Math.max(112,Math.min(232,available))+'px');
 };
 // 左下离线提示止于侧栏与正文之间。按实际边界测量，避免缩放后按钮伸进设置正文。
 const statusWidth=()=>{
  if(document.body.dataset.view!=='onboarding')return;
  if(!section.hidden&&$('look-stage').dataset.tab==='layout')fitPreview();
  // The native settings page has its own Agent. Only the legacy inline
  // settings surface places a folded status caption beside this sidebar.
  if(document.body.classList.contains('settings-extension'))return;
  const body=settingsBody.getBoundingClientRect(),tabs=settingsTabs.getBoundingClientRect();
  if(body.left>tabs.left+10)document.body.style.setProperty('--settings-status-edge',(body.left-18)+'px');
  else document.body.style.removeProperty('--settings-status-edge');
 };
 let statusFrame=0,replicaFrame=0,closed=false;
 const scheduleStatusWidth=()=>{
  if(closed||statusFrame)return;
  if(typeof win?.requestAnimationFrame==='function'){
   statusFrame=win.requestAnimationFrame(()=>{statusFrame=0;if(!closed)statusWidth();});
  }else statusWidth();
 };
 const sizeObserver=new ResizeObserver(scheduleStatusWidth);sizeObserver.observe(settingsBody);
 let read=null,saved=null,draft=null,tab='text',busy=false,dirty=false,refreshRevision=0,frameObserver=null,thoughtPreview=null,exampleTimer=0,visible=false;
 const report=text=>$('look-status').textContent=text;
 const layoutDraft=()=>tab==='sidebar'?draft.sidebar:draft.layout;
 const value=key=>key in draft.motion?draft.motion[key]:key==='thinking_animation'?draft.thinkingAnimation:key==='status_animation'?draft.statusAnimation:key.startsWith('status_')?draft.status[key.slice(7)]:key in layoutDraft()?layoutDraft()[key]:key==='first_line_indent'?draft.indent:draft.text[key];

 // 预览容器上的变量：尺寸来自 chatLayout，正文参数按真实规则算成 --os-assistant-*（预览里两人都用它）。
 function paintVars(node){
  const layout=layoutDraft();
  if(tab==='sidebar')applySidebarChatLayout(node.style,layout,node.clientWidth);
  else applyChatLayout(node.style,layout);
  const style=regionStyle({...read.settings.regions.assistant,...draft.text,size:layout.textSize,line_height:layout.lineHeight},read.fields);
  for(const [k,v] of Object.entries(style)){node.style.setProperty('--os-assistant-'+k,v);node.style.setProperty('--os-user-'+k,v);}
  node.style.setProperty('--os-first-indent',draft.indent+'em');
  for(const [k,v]of Object.entries(regionStyle(THINKING_STYLE,read.fields)))node.style.setProperty('--os-thinking-'+k,v);
  for(const [k,v]of Object.entries(regionStyle({...draft.status,line_height:1.5},read.fields)))node.style.setProperty('--os-status-'+k,v);
  const sysStyle=regionStyle({...read.settings.regions.interface,font_latin:'inter',font_cjk:'yahei',size:13},read.fields);
  for(const [k,v] of Object.entries(sysStyle))node.style.setProperty('--os-interface-'+k,v);
  node.style.setProperty('--scale','1');
  node.style.setProperty('--os-scale','1');
  node.dataset.uiScale='standard';
  node.dataset.uiCorners='standard';
  node.dataset.thoughtAnimation=draft.thinkingAnimation;
  node.dataset.statusAnimation=draft.statusAnimation;
  for(const [key,choice] of Object.entries(draft.motion))node.dataset[key.replace('_animation','Animation')]=choice;
  node.style.setProperty('--os-identity-color',draft.text.color);
  const p=profile();
  node.style.setProperty('--user-ring-color',p.userRingColor||'#e6e9f0');
  const safeBg=cssUrlValue(p.background);
  if(safeBg)node.style.setProperty('--look-bg',safeBg);else node.style.removeProperty('--look-bg');
  node.style.setProperty('--look-blur',(p.backgroundBlur??0)+'px');
  node.style.setProperty('--look-veil',String(p.backgroundOpacity??0));
  node.style.setProperty('--look-chat-blur',(p.chatBlur??12)+'px');
  node.style.setProperty('--look-chat-veil',String(p.chatOpacity??.18));
 }
 function entry(kind,text){
  const p=profile(),user=kind==='user',name=user?p.name||'你':p.eyraName||'Eyra';
  const node=el('article',undefined,'chat-entry '+kind),main=el('div',undefined,'chat-main'),body=el('div',undefined,'chat-text '+(user?'user-text':'eyra-text'));
  if(user)renderUserText(body,text);else renderMarkdown(body,text);
  main.append(el('header',name,'chat-name'),body);node.append(user?chatAvatar(p.avatar,name,kind):createRoleRing(roleIdentity(p,'matrix')),main);
  return node;
 }
 // 正文、头像与名字：真实尺寸的一段对话。
 function conversation(){
  const box=el('div',undefined,'look-screen'),col=el('div',undefined,'look-column');
  if(tab==='sidebar'){
   box.classList.add('chat-viewport');
   col.classList.add('chat-layer-material');
  }
  col.append(entry('user',SAMPLE_USER),entry('eyra',SAMPLE_EYRA));box.append(col);return box;
 }
 // 版面：和当前窗口等比例的小窗口，里面按真实像素排好再整体缩小，顶部留白、左右边距、最大宽度都看得见。
 function windowReplica(){
  const W=Math.max(480,innerWidth),H=Math.max(320,innerHeight);
  const frame=el('div',undefined,'look-window'),inner=el('div',undefined,'look-window-inner look-screen'),col=el('div',undefined,'look-window-column');
  frame.style.aspectRatio=W+' / '+H;inner.style.width=W+'px';inner.style.height=H+'px';
  const ring=el('div',undefined,'look-next');ring.append(createRoleRing(roleIdentity(profile(),'matrix')));
  col.append(entry('user',SAMPLE_USER),entry('eyra',SAMPLE_EYRA),entry('user','好，就这样。'),ring);
  const guides=el('div',undefined,'look-guides');for(const g of ['top','left','right','max'])guides.append(el('i',undefined,'look-guide '+g));
  inner.append(guides,col);frame.append(inner);
  frameObserver?.disconnect();
  if(replicaFrame){win?.cancelAnimationFrame?.(replicaFrame);replicaFrame=0;}
  const paintReplica=()=>{
   if(closed)return;
   const scale=frame.clientWidth/W;
   if(!scale)return;
   inner.style.transform='scale('+scale+')';
   col.style.setProperty('--look-visible-height',frame.clientHeight/scale+'px');
  };
  frameObserver=new ResizeObserver(()=>{
   if(closed||replicaFrame)return;
   if(typeof win?.requestAnimationFrame==='function'){
    replicaFrame=win.requestAnimationFrame(()=>{replicaFrame=0;paintReplica();});
   }else paintReplica();
  });
  frameObserver.observe(frame);
  return frame;
 }
 function paintStage(){
  const stage=$('look-stage');
  frameObserver?.disconnect();
  stage.dataset.tab=tab;
  if(tab==='layout')fitPreview();
  if(tab==='status'){
   const box=el('div',undefined,'look-screen look-state'),main=el('div',undefined,'look-state-main'),identity=el('div',undefined,'presence-identity');
   const state=el('span',local('正在思考','Thinking'),'presence-work-status');state.id='look-status-example';
   identity.append(el('span',profile().eyraName||'Eyra','chat-name'),state);
   const content=el('div',undefined,'thinking-content');content.id='look-thinking-example';content.setAttribute('aria-label',local('思考动画预览','Thinking animation preview'));
   const work=el('div',undefined,'look-work-example');
   main.append(identity,content,work);box.append(createRoleRing(roleIdentity(profile(),'matrix'),{state:'thinking',live:true}),main);stage.replaceChildren(box);
  }else stage.replaceChildren(tab==='layout'?windowReplica():conversation());
  paintVars(stage);
 }
 function stopExample(){clearInterval(exampleTimer);exampleTimer=0;thoughtPreview?.detach();thoughtPreview=null;}
 function paintExample(focus){
  stopExample();const node=$('look-thinking-example');
  if(!visible||document.hidden||tab!=='status'||!node)return;
  thoughtPreview=createThoughtView();thoughtPreview.attach(node);
  const stage=$('look-stage'),box=stage.querySelector('.look-state'),ring=stage.querySelector('.role-ring'),work=stage.querySelector('.look-work-example'),identity=roleIdentity(profile(),'matrix');
  const phases=[
   ['thinking','generic',local('正在思考','Thinking')],
   ['waiting','generic',local('正在等待响应','Waiting for a response')],
   ['tool','reader',local('正在读取文件','Reading a file'),local('读取文件','Read file')],
   ['tool','terminal',local('正在运行终端','Running the terminal'),local('运行终端','Run terminal')],
   ['tool','search',local('正在搜索','Searching'),local('查找内容','Find matches')],
   ['tool','editor',local('正在写入','Writing'),local('编辑文件','Edit file')],
   ['tool','browser',local('正在浏览','Browsing'),local('查看页面','View page')],
   ['tool','map',local('正在查看项目','Mapping'),local('查看目录','View tree')],
   ['tool','typing',local('正在输入','Typing'),local('输入文本','Enter text')],
   ['idle','generic',local('就绪','Ready')],
  ];
  const sample=local(SAMPLE_ANIMATION,'Review the interface, identify the important steps, and verify each result.');
  const reduced=!motionAllowed(document);
  const phaseTicks=16;
  let tick=focus==='work_animation'?2*phaseTicks+(phaseTicks/2):focus==='inner_animation'?(phases.length-1)*phaseTicks:0;
  if(focus==='status_animation')tick=phaseTicks-2;
  const render=()=>{
   const step=tick++%(phaseTicks*phases.length),[state,toolEffect,label,activity]=phases[Math.floor(step/phaseTicks)];
   const part=step%phaseTicks;
   if(part===0||!work.dataset.rendered){
    work.dataset.rendered='true';
    box.dataset.phase=state;box.dataset.work=String(state!=='idle');
    $('look-status-example').textContent=label;
    paintRoleRing(ring,identity,state,document,{toolEffect,live:true});
    node.hidden=state!=='thinking';
    work.hidden=!activity;work.textContent=activity||'';
   }
   if(state==='thinking')thoughtPreview.update(reduced?sample:sample.slice(0,Math.ceil(sample.length*Math.min(1,(part+2)/12))));
  };
  delete work.dataset.rendered;
  render();if(!reduced)exampleTimer=setInterval(render,90);
 }
 const previewVisibility=()=>paintExample();document.addEventListener('visibilitychange',previewVisibility);
 const stopMotion=observeMotion(document,previewVisibility);
 const stopPreview=()=>{stopMotion();stopExample();};
 win?.addEventListener?.('pagehide',stopPreview,{once:true});
 function control(key){
  if(key==='terminal_close'){
   const label=el('label',undefined,'select-field'),input=el('input');
   label.dataset.lookField=key;input.type='checkbox';input.id='confirm-terminal-close';
   input.checked=localStorage.getItem('os.terminal.confirm')==='1';
   input.onchange=()=>localStorage.setItem('os.terminal.confirm',input.checked?'1':'0');
   label.append(el('span',local('关闭运行中的终端前询问','Ask before closing a running terminal')),input);
   return label;
  }
  if(key in MOTION_LABELS){
   const label=el('label',undefined,'select-field'),select=el('select'),options=key==='status_animation'?read.statusAnimations:key==='thinking_animation'?read.thinkingAnimations:(read.motionChoices?.[key]||[]).map(([id,label])=>({id,label}));
   const name=local(key==='name_animation'?'名字特效':MOTION_LABELS[key]+'动效',key==='name_animation'?'Name effect':MOTION_EN[key]+' animation');
   label.dataset.lookField=key;
   select.setAttribute('aria-label',name);select.dataset.motionSetting=key;
   for(const [index,{id,label:text}] of options.entries()){const option=el('option',local(text,MOTION_OPTIONS_EN[key][index]||id));option.value=id;select.append(option);}
   select.value=value(key);
   select.onchange=()=>{if(key==='status_animation')draft.statusAnimation=select.value;else if(key==='thinking_animation')draft.thinkingAnimation=select.value;else draft.motion[key]=select.value;changed();paintExample(key);};
   label.append(el('span',name),select);return label;
  }
  const status=key.startsWith('status_'),field=status?key.slice(7):key,region=status?draft.status:draft.text;
  // Bind the slider to its own draft, including a final input on tab change.
  const sidebar=tab==='sidebar';
  const layout=(sidebar?SIDEBAR_CHAT_LAYOUT:CHAT_LAYOUT).find(f=>f.key===key);
  const spec=layout || (key==='first_line_indent'?{label:'首行缩进',min:0,max:10,step:.01,unit:'em',default:.5}:read.fields[field]);
  if(!spec)return el('div');
  if(spec.type==='color' || spec.options){
   const label=el('label',undefined,'select-field'),name=(status?'状态':'正文')+spec.label;
   label.dataset.lookField=key;
   const update=value=>{region[field]=value;changed();};
   let input;
   if(spec.type==='color'){
    input=colorField(document,{value:region[field],label:name,onChange:update,dropdown:true});
   }else{
    input=el('select');
    for(const choice of spec.options){const option=el('option',choice.label);option.value=choice.id;input.append(option);}
    input.setAttribute('aria-label',name);
    input.value=region[field];
    input.onchange=()=>update(input.value);
   }
   label.append(el('span',spec.label),input);return label;
  }
  const settings={...spec,label:field==='weight'?'字重':spec.label.replace(/（px(?:，0 关闭)?）$/,''),unit:spec.unit??(field==='weight'?'':'px')};
  const entry=slider(document,settings,value(key),v=>{
   if(layout)(sidebar?draft.sidebar:draft.layout)[key]=v;
   else if(key==='first_line_indent')draft.indent=v;
   else region[field]=v;
   changed();
  });
  entry.label.dataset.lookField=key;
  return entry.label;
 }
 let arrange=arrangeLookFields;
 const unwatchLayout=watchPresentation(new URL('./look-layout.mjs',import.meta.url),({arrangeLookFields:next})=>{
  if(typeof next!=='function')throw Error('缺少外观布局');
  if(draft)next($('look-fields'),tab,control,{reuse:true});
  arrange=next;
 });
 function paintFields(){arrange($('look-fields'),tab,control);paintExample();}
 function paintTabs(){
  syncChildren($('look-tabs'),TABS.map(([id,label])=>{
   let b=tabButtons.get(id);
   if(!b){b=el('button',label,'look-tab');b.type='button';b.id='look-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','look-fields');b.onclick=()=>select(id);tabButtons.set(id,b);}
   b.setAttribute('aria-selected',String(id===tab));b.tabIndex=id===tab?0:-1;return b;
  }));
  $('look-fields').setAttribute('role','tabpanel');$('look-fields').setAttribute('aria-labelledby','look-tab-'+tab);
 }
 function select(id){if(!TABS.some(([key])=>key===id)||tab===id)return;tab=id;paintTabs();paintStage();paintFields();}
 function changed(){
  draft.layout=normalizeChatLayout(draft.layout);
  draft.sidebar=normalizeSidebarChatLayout(draft.sidebar);
  dirty=JSON.stringify(draft)!==JSON.stringify(saved);
  report('');
  paintVars($('look-stage'));
 }
 function load(){
  if(!read)return;
  const current={motion:extraMotion(read.settings),layout:normalizeChatLayout(profile().chatLayout),sidebar:normalizeSidebarChatLayout(profile().sidebarChatLayout),text:textOf(read.settings),indent:read.settings.first_line_indent,status:structuredClone(read.settings.regions.status),statusAnimation:read.settings.status_animation,thinkingAnimation:read.settings.thinking_animation};
  saved=structuredClone(current);draft=structuredClone(current);dirty=false;
  if(visible&&!section.hidden){paintTabs();paintStage();paintFields();}
  report('');
 }
 function accept(result){
  if(!result||result.ok===false){reportSystemError(result?.error||'外观暂时无法读取。',$('look-status'));return false;}
  read=result;applyAppearance(document.body,result.settings,result.fields);$('look-theme-remove').hidden=!result.settings.theme_css&&!result.settings.layout_theme;onApply();return true;
 }
 async function refresh(){
  if(busy||!api.appearance)return;
  const revision=++refreshRevision;
  // A newer refresh or write supersedes both the result and any error.
  try{const result=await api.appearance({action:'os_appearance_read'});if(revision!==refreshRevision)return;if(accept(result)&&!dirty)load();}catch(e){if(revision===refreshRevision)reportSystemError(e,$('look-status'));}
 }
 // Refresh saved versions on open while preserving both independent drafts.
 let lastRefreshAt=0;
 const opened=new MutationObserver(()=>{
  statusWidth();
  if(section.hidden||document.body.dataset.view!=='onboarding')return;
  if(Date.now()-lastRefreshAt<600)return;
  lastRefreshAt=Date.now();
  refresh();
 });
 opened.observe(section,{attributes:true,attributeFilter:['hidden']});
 opened.observe(document.body,{attributes:true,attributeFilter:['data-view']});
 $('look-theme-remove').onclick=async()=>{
  if(busy||!read)return;busy=true;refreshRevision++;report('正在移除主题…');
  try{if(accept(await api.appearance({action:'os_appearance_update',expected_version:read.version,patch:{theme_css:'',layout_theme:null}})))report('主题已移除，界面已更新。');}
  catch(e){reportSystemError(e,$('look-status'));}finally{busy=false;}
 };
 $('look-reset').onclick=()=>{
  if(!read)return;
  if(tab==='sidebar')draft.sidebar=normalizeSidebarChatLayout();
  else draft={motion:extraMotion(read.defaults),layout:normalizeChatLayout(),sidebar:draft.sidebar,text:textOf(read.defaults),indent:read.defaults.first_line_indent,status:structuredClone(read.defaults.regions.status),statusAnimation:read.defaults.status_animation,thinkingAnimation:read.defaults.thinking_animation};
  paintStage();paintFields();changed();
 };
 $('look-save').onclick=async()=>{
  if(busy||!read||!draft)return;busy=true;refreshRevision++;$('look-save').disabled=true;report('正在保存…');
  const submitted=structuredClone(draft),baseline=structuredClone(saved);
  // Each store acknowledges only the values included in this click. Preserve
  // newer edits, including a reset or revert made while either write waits.
  const committed=values=>{saved={...saved,...structuredClone(values)};dirty=JSON.stringify(draft)!==JSON.stringify(saved);};
  try{
   const differs=key=>JSON.stringify(submitted[key])!==JSON.stringify(baseline[key]);
   const sidebarChanged=differs('sidebar');
   const normalChanged=Object.keys(submitted).some(key=>key!=='sidebar'&&differs(key));
   if(normalChanged){
    const patch={...submitted.motion,first_line_indent:submitted.indent,thinking_animation:submitted.thinkingAnimation,status_animation:submitted.statusAnimation,regions:{identity:{color:submitted.text.color},assistant:{...submitted.text,size:submitted.layout.textSize,line_height:submitted.layout.lineHeight},user:{...submitted.text,size:submitted.layout.textSize,line_height:submitted.layout.lineHeight},status:{...submitted.status}}};
    let result=await api.appearance({action:'os_appearance_update',expected_version:read.version,patch});
    // A theme may commit between showing this page and clicking Save. Retry
    // once only when every editable appearance field still matches our base;
    // an actual concurrent edit remains a conflict, with the draft preserved.
    if(result?.code==='version_conflict'){
     const latest=await api.appearance({action:'os_appearance_read'});
     if(matchesAppearanceBase(latest,read,baseline))result=await api.appearance({action:'os_appearance_update',expected_version:latest.version,patch});
    }
    if(!accept(result))return;
    committed({motion:extraMotion(result.settings),text:textOf(result.settings),indent:result.settings.first_line_indent,status:result.settings.regions.status,statusAnimation:result.settings.status_animation,thinkingAnimation:result.settings.thinking_animation});
   }
   if(normalChanged||sidebarChanged){
    const sidebarPatch=sidebarChanged?Object.fromEntries(Object.entries(submitted.sidebar).filter(([key,n])=>n!==baseline.sidebar[key])):null;
    const result=await saveLayout(normalChanged?submitted.layout:null,sidebarPatch);
    if(normalChanged)committed({layout:normalizeChatLayout(result?.chatLayout||submitted.layout)});
    if(sidebarChanged)committed({sidebar:submitted.sidebar});
   }
   report(dirty?'已保存，仍有未保存的修改。':'已保存，界面已更新。');
  }catch(e){reportSystemError(e.message+'；当前编辑内容已保留。',$('look-status'));}finally{busy=false;$('look-save').disabled=false;}
 };
 return {
  async initialize(initial){if(initial)accept(initial);else await refresh();if(read)load();},
  // 测试和巡检用：当前预览里的值。
  select,
  visibility(value){
   visible=value===true;
   // Returning from another tab must see theme changes even within the
   // same 600 ms observer window. Coalesce only while the tab stays open.
   if(!visible){lastRefreshAt=0;stopExample();if(replicaFrame){win?.cancelAnimationFrame?.(replicaFrame);replicaFrame=0;}frameObserver?.disconnect();}
   else{
    if(read){paintTabs();paintStage();if(!$('look-fields').childElementCount)paintFields();else paintExample();}
    if(Date.now()-lastRefreshAt>=600){lastRefreshAt=Date.now();return refresh();}
   }
  },
  close(){closed=true;if(statusFrame){win?.cancelAnimationFrame?.(statusFrame);statusFrame=0;}if(replicaFrame){win?.cancelAnimationFrame?.(replicaFrame);replicaFrame=0;}unwatchLayout();opened.disconnect();sizeObserver.disconnect();frameObserver?.disconnect();stopPreview();win?.removeEventListener?.('pagehide',stopPreview);document.removeEventListener('visibilitychange',previewVisibility);},
  get draft(){return structuredClone(draft);},
  value,
 };
}
