// AI-CHAIN: workspace.artist -> workspace.canvas | Project-scoped profile and optional style insertion. | partners | partners.navigation
import {artistAlias,artistName} from './artist-identity.mjs';
import {button,el} from './elements.mjs';

// Intentionally keep profile, appearance and draft separate from the model
// binding. No hidden prompt. This operation adds plain text after the caret.
export function insertStyle(source,template,end,limit){
  if(!template?.trim())return null;
  const at=Math.min(source.length,Math.max(0,end));
  const before=source.slice(0,at),after=source.slice(at);
  const lead=before&&!before.endsWith('\n')?'\n':'',tail=after&&!after.startsWith('\n')?'\n':'';
  const part=lead+template+tail;
  if(source.length+part.length>limit)return null;
  return {value:before+part+after,caret:at+part.length};
}

export function expertHeading(ctx,insert){
  const title=el('strong','',artistName),control=button('',show,'ws-expert');
  const alias=el('span'),arrow=el('span','','⌄');
  arrow.ariaHidden='true';control.append(alias,arrow);
  control.setAttribute('aria-haspopup','menu');control.hidden=true;
  let data,note;
  function update(profile,message){
    data=profile;note=message;
    const active=Boolean(data||note);
    control.hidden=!active;title.hidden=active;
    if(!active)return;
    alias.textContent=artistAlias(data?.name);
    control.title=note||artistAlias(data?.name)+' 的项目资料';
    control.setAttribute('aria-label',control.title);
  }
  function show(){
    const p=data;
    if(!control.isConnected||!p&&!note)return;
    const panel=el('section','ws-expert-profile');
    const intro=el('div','ws-expert-main');
    intro.append(el('strong','',artistAlias(p?.name)));if(note)intro.append(el('small','','待核对'));
    panel.append(intro);
    if(p?.description||note)panel.append(el('p','',p?.description||note));
    const menu=[panel];
    if(p?.style_template){
      panel.append(el('span','','风格模板'),el('div','ws-expert-sample',p.style_template));
      menu.push(['加入草稿',()=>{if(control.isConnected&&data===p)insert(p.style_template);},'ws-include-style']);
    }else if(!note){
      panel.append(el('p','','只在当前画布工作。绘图开关跟随项目。'));
    }
    menu.push(['返回绘图',()=>ctx.artist.open(true,false)]);
    ctx.popup(control,menu,'ws-expert-menu');
  }
  return {title,control,update};
}
