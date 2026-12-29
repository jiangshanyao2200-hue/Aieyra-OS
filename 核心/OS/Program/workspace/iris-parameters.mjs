// AI-CHAIN: workspace.artist -> workspace.canvas | Project-scoped dialogue controls use the shared model pool's capability definitions. | studio | studio.entry
import {compactHint,compactLabel,compactPosition,compactStep,compactValue,formatTokens,parseCompact,windowHint} from '../../Client/Desktop/ui/model-context.mjs';
import {button,el} from './elements.mjs';

const names={enabled:'开启',disabled:'关闭',none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'极高',max:'最高',ultra:'极致',auto:'自动',adaptive:'自适应',true:'开启',false:'关闭'};

// Keep the user's explicit zero. A missing override follows the selected pool
// entry, and changing the profile must never carry a previous model's patch.
export function irisOverrides(profileId,patch,tokens){
  const next={profileId};
  if(patch&&Object.keys(patch).length)next.thinkingPatch=patch;
  if(tokens!==undefined)next.compactAtTokens=tokens;
  return Object.keys(next).length>1?next:undefined;
}

function thinkingControls(body,profile,custom){
  const t=profile.thinking;
  if(!t){
    body.append(el('small','',profile.thinking_always?'思考始终开启':'此模型没有可调的思考参数'));
    return ()=>null;
  }
  const integer=t.type==='integer',group=el('div','ws-iris-effort');
  const inherited=!custom&&!t.inactive?String(t.value??''):'';
  const follow=inherited?'跟随模型 · '+(names[inherited]||inherited):'跟随模型';
  const title=integer?'思考预算':t.key==='reasoning_effort'?'思考强度':'思考';
  group.setAttribute('role','group');group.setAttribute('aria-label',title);
  body.append(el('strong','',title),group);
  let change=null;
  if(integer){
    const input=el('input');
    Object.assign(input,{type:'number',min:t.min??0,max:t.max??32000,step:1,value:custom?t.value??'':'',placeholder:follow});
    input.setAttribute('aria-label',title);
    input.oninput=()=>{change={key:t.key,value:input.value};};
    group.append(input);
    return ()=>{if(!input.checkValidity())throw Error('思考预算需要在 '+input.min+' 到 '+input.max+' 之间');return change;};
  }
  for(const choice of ['',...(t.values||[]).map(String)]){
    const label=!choice?follow:names[choice]||choice;
    const option=button(label,()=>{
      change={key:t.key,value:choice};
      for(const b of group.children)b.setAttribute('aria-pressed',String(b===option));
    },'sm-seg-btn');
    option.dataset.value=choice;
    option.setAttribute('aria-pressed',String(custom?!t.inactive&&String(t.value??'')===choice:choice===''));
    group.append(option);
  }
  return ()=>change;
}

function contextControls(body,profile,saved){
  const row=el('div','ws-iris-target'),input=el('input','ws-iris-context'),range=el('input','sm-range');
  const follows=saved===undefined&&profile.compact_follows_window;
  const initial=saved??(follows?profile.compact_window:profile.compact_at_tokens)??200000;
  input.type='text';input.spellcheck=false;input.setAttribute('aria-label','上下文压缩目标，输入 0 关闭');
  Object.assign(range,{type:'range',min:'0',max:'1000',step:'any'});
  range.setAttribute('aria-label','上下文压缩');
  let tokens=saved;
  const paint=(n,typing=false)=>{
    range.value=String(compactPosition(n));
    range.setAttribute('aria-valuetext',compactLabel(n,follows&&tokens===undefined));
    range.title=compactHint(n,follows&&tokens===undefined,tokens===undefined?profile.compact_effective_tokens:null);
    if(!typing)input.value=n?compactLabel(n):'0';
  };
  paint(initial);
  range.oninput=()=>paint(tokens=compactValue(Number(range.value)));
  range.onkeydown=e=>{
    const next=compactStep(tokens??initial,e.key);
    if(next===null)return;
    e.preventDefault();e.stopPropagation();paint(tokens=next);
  };
  input.onfocus=()=>input.select();
  input.oninput=()=>{
    tokens=parseCompact(input.value);
    if(tokens!==null)paint(tokens,true);
  };
  input.onblur=()=>{if(tokens!=null)paint(tokens);};
  row.append(el('strong','','上下文压缩目标'),input);
  const hint=el('small','','10K – 1M，0 关闭');
  if(profile.context_limit>0){
    hint.textContent+=' · 上限 '+formatTokens(profile.context_limit);
    hint.title=windowHint(profile.context_limit);
  }
  body.append(row,range,hint);
  return ()=>{if(tokens===null)throw Error('请输入 128K、1M 或 0 等有效值');return tokens;};
}

export function attachIrisParameters(ctx,box,{id,name,active,valid,apply}){
  const saved=active&&ctx.scene.irisParams?.profileId===id?ctx.scene.irisParams:{};
  const footer=el('div','ws-model-actions'),launch=button('对话参数',open,'ws-iris-params');
  launch.setAttribute('role','menuitem');launch.setAttribute('aria-haspopup','dialog');
  launch.append(el('span','',saved.profileId?'已自定义':'思考与上下文'));
  footer.append(launch);box.append(footer);
  const main=[...box.children];
  async function open(){
    if(!valid())return;
    const body=el('div','ws-iris-parameter-panel'),header=el('div','ws-iris-target');
    const back=button('返回',()=>{
      body.remove();for(const n of main)n.hidden=false;
      box.setAttribute('role','menu');launch.focus({preventScroll:true});
    });
    const current=()=>body.isConnected&&valid();
    const status=el('small','','正在读取模型参数…');
    status.setAttribute('role','status');
    header.append(back,el('strong','',name));body.append(header,status);
    box.setAttribute('role','dialog');
    for(const n of main)n.hidden=true;
    box.append(body);back.focus({preventScroll:true});
    try{
      const p=await ctx.request('iris_params',{profileId:id,patch:saved.thinkingPatch});
      if(!current())return;
      status.remove();
      const readThinking=thinkingControls(body,p,saved.thinkingPatch);
      const readContext=contextControls(body,p,saved.compactAtTokens);
      const actions=el('div','ws-model-actions');
      const reset=button('恢复跟随',()=>apply(active,undefined),'ws-iris-reset');
      reset.disabled=!saved.profileId;
      const confirm=button('应用',async()=>{
        if(!current()||confirm.disabled)return;
        confirm.disabled=reset.disabled=true;
        try{
          const thinking=readThinking(),tokens=readContext();
          const result=await ctx.request('iris_params',{profileId:id,version:p.version,thinking});
          if(!current())return;
          const params=irisOverrides(id,thinking?result.patch:saved.thinkingPatch,tokens);
          apply(params?id:active,params);
        }catch(error){
          if(!current())return;
          status.textContent=error.message;status.classList.add('ws-error');
          confirm.disabled=false;reset.disabled=!saved.profileId;
        }
      },'ws-primary ws-iris-apply');
      status.textContent=active?'仅对当前项目生效':'自定义参数会将当前项目绑定到此模型';
      body.append(status,actions);actions.append(reset,confirm);
      body.addEventListener('keydown',e=>{
        if(e.isComposing)return;
        if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();confirm.click();}
        if(e.key!=='Tab')return;
        const controls=body.querySelectorAll('button:enabled,input:enabled');
        const first=controls[0],last=controls[controls.length-1];
        if(e.shiftKey?e.target===first:e.target===last){e.preventDefault();(e.shiftKey?last:first).focus();}
      });
    }catch(error){if(current()){status.textContent=error.message;status.classList.add('ws-error');}}
  }
}
