// AI-CHAIN: workspace.canvas -> desktop.ipc | Keep character instructions and the original positive examples distinct.
import {el,button} from './elements.mjs';
import {glyph} from './workspace-icons.mjs';
import {clipboardWriter} from '../../Client/Desktop/ui/copy-gesture.mjs';

export function iconButton(name,fn,icon=name){
  const b=button('',fn,'ws-cast-icon');b.innerHTML=glyph(icon);
  b.title=name;b.setAttribute('aria-label',name);return b;
}
export function textField(label,value,limit,long=false){
  const input=el(long?'textarea':'input');
  input.maxLength=limit;input.value=value||'';input.placeholder=label;
  input.setAttribute('aria-label',label);return input;
}
function labeled(title,input){
  const label=el('label','ws-cast-field');label.append(el('span','',title),input);return label;
}

export function characterEditor({ctx,body,item,data,folderId,back,apply,preview,confirm,initialSample}){
  let cover=Math.max(0,item.samples.findIndex(s=>s.id===item.coverId));
  let index=initialSample?item.samples.indexOf(initialSample):cover;
  const edit=!!item.id,multi=item.samples.length>1;
  const name=textField('角色名称',item.name,80);
  const prompts=new Set(item.samples.map(s=>s.promptDraft||s.prompt).filter(Boolean));
  const prompt=textField('角色提示词',item.prompt,24000,true);
  prompt.placeholder=prompts.size>1?'填写多张图共用的角色特征，或采用左侧样图的提示词':'输入外貌、服饰和需要保留的特征';
  const select=el('select');select.setAttribute('aria-label','所属文件夹');
  for(const f of [{id:'',name:'未分组'},...data.folders]){
    const o=el('option','',f.name);o.value=f.id;select.append(o);
  }
  select.value=item.folderId??(folderId==='*'?'':folderId);
  const top=el('div','ws-cast-bar'),stage=el('div','ws-cast-stage'),sheet=el('div','ws-cast-sheet');
  const detail=el('div','ws-cast-detail'),hero=el('div','ws-cast-hero'),strip=el('div','ws-cast-strip');
  const original=el('div','ws-cast-original'),foot=el('div','ws-cast-foot');
  const error=el('small','ws-library-error');error.setAttribute('role','alert');
  top.append(iconButton('返回',back),el('strong','',edit?'编辑角色':'存入角色库'),el('span','ws-muted',item.samples.length+' 张参考图'));
  const tiles=item.samples.map((s,i)=>{
    const b=button('',()=>choose(i),'ws-cast-sample');
    b.setAttribute('aria-label','参考图 '+(i+1)+' · '+s.name);b.title=s.name;
    b.append(preview(item,s));strip.append(b);return b;
  });
  strip.hidden=!multi;
  function choose(i){
    index=i;
    const sample=item.samples[i],copy=sample.promptDraft||sample.prompt;
    const mark=button(index===cover?'封面':'设为封面',()=>{cover=index;choose(index);},'ws-cast-cover');
    mark.disabled=index===cover;mark.hidden=!multi;
    hero.replaceChildren(preview(item,sample,true),mark);
    tiles.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    const label=el('strong','',sample.name);label.title=sample.name;
    const tools=el('div','ws-cast-bar');
    tools.append(label,el('small','ws-muted',(i+1)+' / '+tiles.length));
    if(copy)tools.append(button('采用',()=>{prompt.value=copy;prompt.focus();},'ws-primary'));
    original.replaceChildren(tools);
    function source(label,value){
      const block=el('div','ws-cast-source');
      const copy=iconButton('复制'+label,ctx.run(async()=>{
        await clipboardWriter(ctx.api)(value);copy.title='已复制';copy.classList.add('picked');
      }),'复制');
      block.append(el('small','ws-muted',label),copy,el('p','',value));
      original.append(block);
    }
    if(sample.promptDraft&&sample.promptDraft!==sample.prompt)source('画布提示词',sample.promptDraft);
    if(sample.prompt)source('原始提示词',sample.prompt);
    if(!copy)original.append(el('small','ws-muted','这张图没有提示词，将使用角色提示词。'));
  }
  const save=button(edit?'保存更改':'存档',ctx.run(async()=>{
    error.textContent='';
    if(!name.value.trim()){error.textContent='请填写角色名称';name.focus();return;}
    if(!prompt.value.trim()){error.textContent='请补充角色提示词';prompt.focus();return;}
    save.disabled=true;
    try{
      await apply(edit?'edit':'archive',{name:name.value,prompt:prompt.value,folderId:select.value,
        id:item.id,signature:item.signature,coverIndex:cover,coverId:item.samples[cover].id});
    }catch(e){error.textContent=e.message;}finally{save.disabled=false;}
  }),'ws-primary ws-cast-save');
  if(edit)foot.append(button('删除角色',()=>confirm('删除「'+item.name+'」和库内的 '+item.samples.length+' 张样图？画布上的图片会保留。',()=>apply('delete',{id:item.id})),'ws-danger'));
  foot.append(button('取消',back),save);
  const hint=el('small','ws-muted',multi?'每张样图的原始提示词会独立保留。':'原始提示词会随样图保留。');
  stage.append(hero,strip,original);
  sheet.append(labeled('角色名称',name),labeled('文件夹',select),labeled('角色提示词',prompt),hint,error,foot);
  detail.append(stage,sheet);body.replaceChildren(top,detail);choose(index);
  if(!prompt.value.trim())prompt.focus({preventScroll:true});else name.focus({preventScroll:true});
}
