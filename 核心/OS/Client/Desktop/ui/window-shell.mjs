// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: api; paintTheme; stopTheme
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/window-shell.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {applyAppearanceFrame} from './appearance.mjs';
import {setupMotion} from './motion.mjs';
setupMotion();
const api=window.aieyraShell,$=id=>document.getElementById(id);
for(const name of ['minimize','maximize','close'])$(name).onclick=()=>void api.action({action:name});
function paintStatus(state){
 const stage=$('shell-stage'),spin=$('shell-spinner'),heading=$('shell-heading'),detail=$('shell-detail'),retry=$('shell-retry');
 if(!stage)return;
 const s=state?.status||'idle';
 if(s==='idle'||s==='ready'){stage.hidden=true;return;}
 stage.hidden=false;
 spin.hidden=s==='error';
 heading.textContent=s==='loading'?'正在连接…':s==='slow'?'连接耗时较长':'页面暂时无法打开';
 detail.textContent=state?.detail||(s==='loading'?'正在加载远程页面，请稍候。':'请检查网络连接或服务状态后重试。');
 retry.hidden=s==='loading';
}
$('shell-retry').onclick=()=>void api.action({action:'reload'});
void api.action({action:'describe'}).then(value=>{$('title').textContent=value.title||'';document.title=value.title||'Aieyra';$('maximize').hidden=!value.resizable;if(value.loadState)paintStatus(value.loadState);});

const paintTheme=value=>applyAppearanceFrame(document.body,value);
const stopTheme=api.onTheme(paintTheme),stopStatus=api.onStatus?.(paintStatus);void api.action({action:'theme'}).then(paintTheme);
window.addEventListener('pagehide',()=>{stopTheme();stopStatus?.();},{once:true});
