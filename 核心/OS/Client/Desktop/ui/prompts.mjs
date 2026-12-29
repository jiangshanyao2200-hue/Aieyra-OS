// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: LAYER_HINTS; layerState; setupPromptSettings
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/prompts.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {openPromptLibrary} from './prompt-library.mjs';
import {reportSystemError} from './feedback.mjs';
import { trimScrollFragments } from './scroll-edges.mjs';
import { tabKeyboard } from './interaction.mjs';
export function setupPromptSettings(api, check, {doc=document}={}) {
  const $ = id => doc.getElementById(id);
  const normalize=text=>String(text||'').replace(/\r\n?/g,'\n');
  let closed=false, activeMode='fixed', closeLibrary;

  function createPromptPane({id, fieldId, statusId, saveId, conflictId, latestId, rebaseId, title, reason}) {
    const field = $(fieldId), status = $(statusId), save = $(saveId);
    let base=null, busy=false, conflict=false, inspected=null,directory='';
    const history=$('history-'+saveId.slice(5)), templates=$('templates-'+saveId.slice(5));
    let scope;
    function openLibrary(kind){
      if(busy||!base||conflict||closed)return;
      const row=base;
      closeLibrary?.();
      closeLibrary=openPromptLibrary({doc,api,kind,title,
        target:{builtin:'eyra',section:id,prompt_directory:directory,library_scope:scope},
        saved:base.text,initial:field.value,defaultText:base.default_text,
        isCurrent:()=>!closed&&row===base&&!busy&&!conflict,
        apply(text){
          field.value=normalize(text);
          field.scrollTop=0;
          field.focus({preventScroll:true});
          if(status)status.textContent=dirty()?'已载入草稿，保存后生效':'与已保存的内容相同';
          controls();
        }
      });
    }
    const showLegacy=()=>{
      const el=$('prompt-legacy');if(id!=='self'||!el)return;
      el.hidden=base?.original===undefined;
      el.querySelector('pre').textContent=base?.original??'';
    };
    const dirty=()=>!!(base && field && field.value!==normalize(base.text));
    const controls=()=>{
      if(save)save.disabled=busy||conflict||!base||!dirty()&&!base.migration;
      for(const button of [history,templates])if(button)button.disabled=busy||conflict||!base;
    };
    async function read() {
      const result=check(await api.builtinRole({action:'read',builtin:'eyra'}));
      const row=result.prompts.find(p=>p.id===id);
      if(!row)throw Error('无法读取 '+id);
      return {row,dir:result.prompt_directory,owner:result.library_scope};
    }
    async function load() {
      if(busy||!field)return;
      busy=true;field.disabled=true;controls();
      try {
        const {row,dir,owner}=await read();if(closed)return;
        scope=owner;
        base=row;directory=dir;conflict=false;if($(conflictId))$(conflictId).hidden=true;
        field.value=normalize(row.text);
        showLegacy();
        if(status)status.textContent=base.original!==undefined?'分区预览':'';
        globalThis.requestAnimationFrame?.(()=>trimScrollFragments(field));
      }catch(e){reportSystemError(e,status);}
      finally{busy=false;field.disabled=!base;controls();}
    }
    async function inspect() {
      inspected=null;
      try {
        const latest=await read();
        if(scope&&scope!==latest.owner)throw Error('账号已切换，请重新打开提示词');
        if(latest.dir!==directory)throw Error('请先返回原提示词目录');
        inspected=latest.row;if($(latestId))$(latestId).textContent=inspected.text;
        if($(rebaseId))$(rebaseId).textContent='以此版本继续编辑草稿';
      }catch(e){
        if($(latestId))$(latestId).textContent=e.message;if($(rebaseId))$(rebaseId).textContent='重新读取版本';
      }
    }
    async function commit() {
      if(busy||!base||conflict||!field)return;
      const submitted=field.value, previous=field.value;
      busy=true;controls();
      try{
        const change={id,text:submitted,version:base.version,reason};
        const result=check(await api.builtinRole({action:'save',builtin:'eyra',prompt_directory:directory,...(scope?{library_scope:scope}:{}),prompts:[change]}));
        if(closed)return;
        base=result.prompts.find(p=>p.id===id);showLegacy();
        if(field.value===previous)field.value=normalize(base.text);
        if(status)status.textContent=result.library_warning||(dirty()?'已保存，仍有尚未保存的修改':'已保存');
      }catch(e){
        if(/变化|冲突|conflict/i.test(e.message)){
          conflict=true;if($(conflictId))$(conflictId).hidden=false;
          await inspect();
        }
        reportSystemError(e.message+'；当前草稿已保留。',status);
      }finally{busy=false;controls();}
    }
    if($(rebaseId))$(rebaseId).onclick=async()=>{
      if(busy||!conflict)return;
      if(!inspected){busy=true;try{await inspect();}finally{busy=false;}return;}
      base=inspected;inspected=null;conflict=false;if($(conflictId))$(conflictId).hidden=true;
      if(status)status.textContent='草稿已保留，保存时核对所选版本';controls();
    };
    if(history)history.onclick=()=>openLibrary('history');
    if(templates)templates.onclick=()=>openLibrary('templates');
    if(field)field.oninput=()=>{if(status)status.textContent=dirty()?'尚未保存':'';controls();};
    if(save)save.onclick=()=>commit();
    controls();
    return {
      loadIfClean(){if(!dirty()&&!conflict)void load();},
    };
  }

  const modes=[['fixed','','self','人格'],['task','task-','work','工作'],['safety','safety-','boundary','安全']];
  const panes=new Map(modes.map(([key,p,id,title])=>[key,createPromptPane({
    id,fieldId:p+'prompt-editor',statusId:p+'prompt-status',saveId:'save-'+p+'prompt',
    conflictId:p+'prompt-conflict',latestId:p+'prompt-latest',rebaseId:p+'prompt-rebase',
    title,reason:'设置中编辑'+title
  })]));
  function loadWhenShown(){
    if(!$('prompt-settings').hidden)panes.get(activeMode).loadIfClean();
  }
  const observer=typeof MutationObserver==='function'?new MutationObserver(loadWhenShown):null;
  observer?.observe($('prompt-settings'),{attributes:true,attributeFilter:['hidden']});
  for(const [key] of modes)$(key+'-tab').onclick=()=>{
    activeMode=key;
    for(const [name] of modes){
      const tab=$(name+'-tab'),active=key===name;
      $(name+'-prompts').hidden=!active;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    }
    loadWhenShown();
  };
  tabKeyboard($('prompt-modes'));
  loadWhenShown();
  return {close(){closed=true;closeLibrary?.();observer?.disconnect?.();}};
}
