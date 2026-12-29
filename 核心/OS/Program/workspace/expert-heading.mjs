// AI-CHAIN: workspace.artist -> workspace.canvas | Project-scoped profile and optional style insertion. | partners | partners.navigation
import {artistAlias} from './artist-identity.mjs';
import {el} from './elements.mjs';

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
  let data,note;
  function update(profile,message){
    data=profile;note=message;
  }
  function show(anchor){
    const p=data;
    if(!anchor.isConnected||!p&&!note)return;
    const panel=el('section','ws-expert-profile');
    const intro=el('div','ws-expert-main');
    intro.append(el('strong','',artistAlias(p?.name)));if(note)intro.append(el('small','','待核对'));
    panel.append(intro);
    if(p?.description||note)panel.append(el('p','',p?.description||note));
    const menu=[panel];
    if(p?.style_template){
      panel.append(el('span','','风格模板'),el('div','ws-expert-sample',p.style_template));
      menu.push(['加入草稿',()=>{if(anchor.isConnected&&data===p)insert(p.style_template);},'ws-include-style']);
    }else if(!note){
      panel.append(el('p','','只在当前画布工作。绘图开关跟随项目。'));
    }
    menu.push(['返回绘图',()=>ctx.artist.open(true,false)]);
    ctx.popup(anchor,menu,'ws-expert-menu');
  }
  return {update,show,get label(){
    return note||(data?artistAlias(data.name)+' 的项目资料':'');
  }};
}
