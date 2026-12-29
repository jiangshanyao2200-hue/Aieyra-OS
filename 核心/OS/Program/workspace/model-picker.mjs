// AI-CHAIN: workspace.artist -> lib.agent-sidebar | Both model types share focus, search and a left-aligned flyout.
import {createModelFilter,normalizeModelQuery} from '../../Client/Desktop/ui/model-filter.mjs';
import {sessionModelChoices,modelMenuLabel} from '../../Client/Desktop/ui/model-ui.mjs';
import {bindMenuPointerFocus} from '../../Client/Desktop/ui/interaction.mjs';
import {hideModelTooltip,setModelTooltip} from '../../Client/Desktop/ui/tooltip.mjs';
import {bindSidebarMenu} from '../../../../中枢/UI/agent-sidebar.mjs';
import {attachIrisParameters} from './iris-parameters.mjs';
import {button,el} from './elements.mjs';

// The caller still owns the binding, permissions and stale-request guards.
export function modelChoice(label,detail,selected,action,agent=false){
  const row=button('',action,'ws-model-option'+(agent?' ws-agent-option':''));
  row.setAttribute('role','menuitemradio');
  row.setAttribute('aria-checked',String(selected));
  const name=el('span','ws-model-name surface-model-name',label);
  if(detail)name.append(el('small','',detail));
  row.append(name);
  return row;
}

export function openIrisModelPicker(ctx,sidebar,trigger,{title,chats,inherited,canApply,onApply}){
  const scene=ctx.scene,active=scene.irisModel||'',bound=active||inherited;
  const valid=()=>ctx.scene===scene&&(scene.irisModel||'')===active&&canApply();
  const selectedChat=chats.find(m=>m.id===bound);
  const name=selectedChat?modelMenuLabel(selectedChat.name||selectedChat.model||bound):'';
  const apply=(id,params)=>{
    if(!valid())return;
    ctx.dismiss(true);
    onApply(id,params);
  };
  const rows=sessionModelChoices(chats,{active,inheritLabel:'使用角色默认模型'}).map(({model,selected,card,label})=>{
    const row=modelChoice(label,model.id?'':name,selected,()=>{
      apply(model.id,model.id===active&&scene.irisParams?.profileId===model.id?scene.irisParams:undefined);
    },true);
    row.dataset.search=model.model||model.name||'';
    row.dataset.profileId=model.id;
    if(card)setModelTooltip(row,card);
    return row;
  });
  const box=openModelPicker(ctx,sidebar,trigger,{title,rows,agent:true});
  if(box&&selectedChat)attachIrisParameters(ctx,box,{id:bound,name,active,valid,apply});
  return box;
}

export function openModelPicker(ctx,sidebar,trigger,{title,rows,actions=[],agent=false}){
  const head=el('div','surface-model-head'),caption=el('div','surface-model-title');
  const list=el('div','surface-model-list'),empty=el('p','surface-model-empty','暂无可选模型');
  const options=rows.filter(row=>row.matches('.ws-model-option'));
  const count=el('span','',String(options.length));
  caption.append(el('strong','ws-request',title),count);
  head.append(caption);
  empty.setAttribute('role','status');empty.hidden=options.length>0;
  list.append(...rows,empty);
  let search;
  if(options.length>5){
    const {field,searchBox}=createModelFilter(ctx.doc);
    search=searchBox;head.append(field);
    const indexed=options.map(row=>[row,normalizeModelQuery([row.textContent,row.dataset.search].join(' '))]);
    const filterRows=()=>{
      const query=normalizeModelQuery(search.value);
      for(const [row,text] of indexed)row.hidden=!text.includes(query);
      let total=0,n=0;
      for(let i=rows.length-1;i>=0;i--){
        const row=rows[i];
        if(row.matches('.ws-model-group')){
          row.hidden=!n;row.lastElementChild.textContent=n;n=0;
        }else if(!row.hidden&&row.matches('.ws-model-option')){total++;n++;}
      }
      count.textContent=query?total+' / '+options.length:String(total);
      empty.hidden=total>0;empty.textContent='没有匹配的模型';
      list.scrollTop=0;
    };
    search.oninput=filterRows;
    search.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229)return;
      if(e.key==='Escape'&&search.value){e.preventDefault();search.value='';filterRows();return;}
      if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const enabled=options.filter(row=>!row.disabled&&!row.hidden);
      const item=e.key==='ArrowUp'?enabled.at(-1):enabled[0];
      item?.focus();if(e.key==='Enter')item?.click();
    };
  }
  const content=[head,list];
  if(actions.length){
    const footer=el('div','ws-model-actions');
    for(const [text,act] of actions){
      const action=button(text,ctx.run(()=>{ctx.dismiss(true);return act();}));
      action.setAttribute('role','menuitem');footer.append(action);
    }
    content.push(footer);
  }
  return ctx.popup(trigger,content,'ws-model-list'+(agent?' ws-agent-list':''),box=>{
    box.followSidebar=true;
    box.setAttribute('aria-label',title);
    const unbind=bindSidebarMenu(box,sidebar,ctx.viewport);
    // Releasing pointer capture above a model synthesizes pointerover.
    // Cancel that pending tooltip, leaving deliberate hover and focus intact.
    let frame=0;
    const released=()=>{
      ctx.win.cancelAnimationFrame(frame);
      frame=ctx.win.requestAnimationFrame(()=>{
        if(box.matches(':hover'))hideModelTooltip(ctx.doc,true);
      });
    };
    sidebar.grip.addEventListener('lostpointercapture',released);
    // Hovering a row must not steal focus while editing an inline target,
    // a thinking budget or a search query.
    let off=bindMenuPointerFocus(box);
    const suspend=e=>{if(e.target.tagName==='INPUT')off();};
    const resume=e=>{if(e.target.tagName==='INPUT')off=bindMenuPointerFocus(box);};
    box.addEventListener('focusin',suspend);
    box.addEventListener('focusout',resume);
    if(search){
      box.addEventListener('keydown',e=>{
        if(e.target===search||e.isComposing||head.hidden)return;
        if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f')){
          e.preventDefault();search.focus();search.select();
        }
      });
    }
    return ()=>{
      ctx.win.cancelAnimationFrame(frame);
      sidebar.grip.removeEventListener('lostpointercapture',released);
      box.removeEventListener('focusin',suspend);
      box.removeEventListener('focusout',resume);
      off();unbind();
    };
  });
}
