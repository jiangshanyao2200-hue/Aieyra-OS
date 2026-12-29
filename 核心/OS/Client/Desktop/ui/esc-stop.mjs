// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ESC_STOP_HOLD; bindEscStop
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/esc-stop.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {followComposer} from './feedback.mjs';

// 第一次按 Esc 显示底部文字，保留当前操作的退出逻辑。
// 提示消失前再按一次才停止。第一次 Esc 照常做它原来的事（收起输入框、返回上一页），
// 不另吞键；长按自动重复、输入法组字、菜单 / 对话框 / 面板这些自己要 Esc 的层都不算数。
export const ESC_STOP_HOLD=2500;
export function bindEscStop({doc=document,stop,token=()=>'',blocked=()=>false,hold=ESC_STOP_HOLD}={}){
 const win=doc.defaultView,stopButton=stop||doc.getElementById('stop');
 if(!stopButton)return null;
 const hint=doc.createElement('div');
 hint.id='esc-stop-hint';hint.className='esc-stop-hint ui-transient';hint.setAttribute('role','status');hint.setAttribute('aria-live','polite');hint.hidden=true;
 hint.innerHTML='<span class="esc-stop-text"></span>';
 doc.body.append(hint);
 const position=followComposer(hint,doc);
 const text=hint.querySelector('.esc-stop-text');
 let armed=null,timer=0,leaveTimer=0;
 const running=()=>!stopButton.hidden&&!stopButton.disabled;
 function show(message,state,duration){
  win.clearTimeout(timer);win.clearTimeout(leaveTimer);
  text.textContent=message;hint.dataset.state=state;hint.hidden=false;
  hint.classList.remove('away');position.refresh();
  timer=win.setTimeout(leave,duration);
 }
 // 自然到时：淡出的这一小段仍算“消失之前”，第二下照样停止；完全看不见了才作废。
 function leave(){
  win.clearTimeout(timer);
  if(hint.hidden){armed=null;return;}
  hint.dataset.state='leaving';hint.classList.add('away');
  leaveTimer=win.setTimeout(()=>{armed=null;hint.hidden=true;hint.classList.remove('away');},doc.body.classList.contains('reduce-motion')?0:220);
 }
 // 任务结束、换页、失焦：立即作废，提示照常淡出。
 function clear(){const was=armed;armed=null;if(was&&hint.dataset.state==='armed')leave();}
 // 返回 true 表示这次 Esc 已用来停止（调用方应吞掉它）。
 function press(expectedKey){
  if(doc.hidden||!running()){clear();return false;}
  const now=win.performance.now(),key=String(token()||'');
  if(expectedKey!==undefined&&String(expectedKey)!==key)return false;
  if(armed&&armed.key===key){
   armed=null;show('正在停止…','stopping',900);stopButton.click();return true;
  }
  armed={key,at:now};show('再按一次 Esc 停止','armed',hold);return false;
 }
 function keydown(event){
  if(event.key!=='Escape')return;
  // 长按：自动重复的 Esc 既不提示也不停止；已在等第二下时吞掉，免得连续收起层层界面。
  if(event.repeat){if(armed){event.preventDefault();event.stopPropagation();}return;}
  if(event.defaultPrevented||event.isComposing||event.keyCode===229||!running()||blocked(event))return;
  if(press()){event.preventDefault();event.stopPropagation();}
 }
 win.addEventListener('keydown',keydown,true);
 // 任务结束 / 换了一回合、切页、窗口失焦，等待中的第二下都作废。
 const observer=new win.MutationObserver(()=>{if(!running())clear();});
 observer.observe(stopButton,{attributes:true,attributeFilter:['hidden','disabled']});
 const changed=()=>{if(armed&&win.performance.now()-armed.at>400)clear();};
 const visibility=()=>{if(doc.hidden)clear();};
 doc.addEventListener('workspace-view-change',changed);
 doc.addEventListener('visibilitychange',visibility);
 win.addEventListener('blur',clear);
 return {press,clear,element:hint,close(){position.dispose();win.removeEventListener('keydown',keydown,true);observer.disconnect();doc.removeEventListener('workspace-view-change',changed);doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('blur',clear);win.clearTimeout(timer);win.clearTimeout(leaveTimer);hint.remove();}};
}
