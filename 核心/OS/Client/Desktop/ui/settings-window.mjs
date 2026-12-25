// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: api; theme; kind; geometry; notice; stop
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/settings-window.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupProgramAgentWindow} from './program-agent-window.mjs';
import {subscribeWindowTheme} from './window-theme.mjs';
import {configureTooltips} from './tooltip.mjs';
import {createModuleTitlebar} from './module-titlebar.mjs';
import {topbarMenuGeometry} from './interaction.mjs';
const api=window.aieyraExtension,$=id=>document.getElementById(id);
let profile={};
const theme=subscribeWindowTheme(api,document.body,{chat:true,onProfile:value=>{
 profile=value;
 document.dispatchEvent(new Event('workspace-theme-change'));
}});
// 顶栏下面是程序视图，提示框画在原生小窗里才不会被压住。
configureTooltips(document,{native:()=>window.aieyraTips?.call||null});
const titlebar=createModuleTitlebar();
const notice=text=>void api.systemMessage({text});
const bell=window.aieyraBell,button=$('module-bell');
if(bell&&button){
 const count=value=>{
  button.hidden=!value.total;
  button.classList.toggle('unread',value.unread>0);
  button.title=value.unread?'系统信息 · '+value.unread+' 条未读':'系统信息';
  button.setAttribute('aria-label',button.title);
 };
 let received=false,previews=Promise.resolve(),generation=0;
 bell.onCount(value=>{received=true;count(value);});
 void bell.call({action:'count'}).then(value=>{if(!received)count(value);});
 const open=id=>{generation++;return bell.call({action:'open',id,box:{...topbarMenuGeometry(button,{align:'end',width:420}),anchor:button.getBoundingClientRect().toJSON()}});};
 button.onclick=()=>void open();
 bell.onPreview(({id,text})=>{
  const ticket=generation;
  previews=previews.then(async()=>{
   if(ticket!==generation)return;
   button.hidden=false;
   const box=topbarMenuGeometry(button,{align:'end',width:340});
   const result=await bell.preview({action:'preview',id,text,x:box.left,y:box.top,attachment:{kind:'topbar',width:box.width,maxHeight:box.maxHeight}});
   if(result==='details')await open(id);
  }).catch(error=>console.error(error));
 });
}
const stop=api.onState(titlebar.update);
void Promise.all([api.describe(),theme.refresh()]).then(async ([value])=>{
 titlebar.update(value);
 if(value.kind==='browser'&&window.aieyraBrowserBar){
  document.addEventListener('keydown',async event=>{
   if(event.isComposing||!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='l')return;
   event.preventDefault();
   try{const bridge=window.aieyraBrowserBar,group=await bridge.navigation();if(group?.id)await bridge.command({group_id:group.id,gesture:'address'});}
   catch(error){notice(error.message);}
  });
 }
 await setupProgramAgentWindow(api,value,notice,()=>profile);
 titlebar.bindAction();
}).catch(error=>notice(error.message));
for(const [id,method] of [['module-dock','dock'],['minimize-window','minimizeWindow'],['maximize-window','toggleMaximize'],['close-window','closeWindow']]){
 $(id).onclick=async()=>{try{const result=await api[method]();if(result?.ok===false)throw Error(result.error);}catch(error){notice(error.message);}};
}
window.addEventListener('beforeunload',()=>{theme.close();stop();},{once:true});
