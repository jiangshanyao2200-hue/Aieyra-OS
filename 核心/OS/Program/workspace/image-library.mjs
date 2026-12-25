// AI-CHAIN: workspace.canvas -> workspace.artist | Reusable prompts hold exact project versions. Applying a template only prepares a draft. | studio | studio.assets
import {button,el} from './elements.mjs';
import {getCard,getGroup,getVersion,reference,restoreCard,restoreCards,binFolders,uid} from './scene.mjs';
import {referenceCode,cardAddress} from './address.mjs';
import {clipboardWriter} from '../../Client/Desktop/ui/copy-gesture.mjs';
import {irisScene,refsOf,refKey,checkRefs,referenceImage} from './image-workflow.mjs';

function modal(ctx,title){
  const pane=el('dialog','ws-prompt-panel ws-glass ws-library');
  pane.dataset.canvasModal='';pane.setAttribute('aria-label',title);
  const row=el('header');
  row.append(el('strong','',title),button('关闭',()=>pane.close()));
  pane.append(row);
  pane.addEventListener('close',()=>pane.remove(),{once:true});
  pane.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'&&!e.isComposing){e.preventDefault();pane.close();}
  });
  pane.addEventListener('click',e=>{
    if(e.target!==pane)return;
    const b=pane.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)pane.close();
  });
  ctx.overlay.append(pane);
  return pane;
}
function show(pane){pane.showModal();pane.querySelector('input,textarea')?.focus();}
function action(pane,fn){
  return ()=>{
    try{fn();}
    catch(err){
      let error=pane.querySelector('[role=alert]');
      if(!error){error=el('small','ws-library-error');error.setAttribute('role','alert');pane.append(error);}
      error.textContent=err.message;
    }
  };
}
function thumb(ctx,ref){
  const img=el('img','ws-reference-image');
  img.alt='';img.draggable=false;
  ctx.request('preview',{file:ref.file}).then(({url})=>{if(img.isConnected)img.src=url;}).catch(()=>img.hidden=true);
  return img;
}
function field(tag,label,value,limit){
  const input=el(tag);input.value=value;input.placeholder=label;input.maxLength=limit;input.setAttribute('aria-label',label);
  return input;
}
export function confirmFileRemoval(ctx,card,current){
  const s=ctx.scene,v=card.activeVersionId,code=cardAddress(s,card);
  const pane=modal(ctx,'删除 '+code+' 和关联文件？');
  pane.append(el('p','',s.artifacts[card.artifactId].name+' · '+v+'。仍有其他引用的文件会保留。'));
  const actions=el('div','ws-ops');
  actions.append(button('取消',()=>pane.close()),button('确认删除',action(pane,()=>{
    if(!current()||ctx.busy||ctx.suspended)throw Error('图片已变化，请重新检查');
    pane.close();ctx.run(()=>ctx.trash(card,v))();
  }),'ws-danger'));
  pane.append(actions);show(pane);
}
export function editPrompt(ctx,card){
  const s=ctx.scene,v=getVersion(s,card);
  const pane=modal(ctx,'编辑提示词'),entry=field('textarea','当前版本的创作提示词',v.promptDraft||v.prompt||v.characterPrompt||'',24000);
  const foot=el('footer');
  const current=()=>{
    if(s!==ctx.scene||getVersion(s,card)!==v||getCard(s,card.placementId)!==card)throw Error('图片已变化，请重新选择');
  };
  if(v.prompt)foot.append(button('恢复原词',()=>entry.value=v.prompt));
  foot.append(button('存为模板',action(pane,()=>{
    current();pane.close();editTemplate(ctx,null,card,entry.value);
  })),button('保存',action(pane,()=>{
    current();ctx.feedback(card,v.versionId,'promptDraft',entry.value.trim()===v.prompt?'':entry.value);pane.close();
  }),'ws-primary'));
  pane.append(el('small','','保留原订单中的绘图描述。保存不会重新绘制。'),entry,foot);
  show(pane);
}
export function editTemplate(ctx,old=null,card=null,value){
  const s=ctx.scene,v=card&&getVersion(s,card);
  const pane=modal(ctx,old?'编辑模板':'新建提示词模板');
  const name=field('input','模板名称',old?.name||(card?s.artifacts[card.artifactId].name:''),80);
  const prompt=field('textarea','描述主体、构图、文字和要保留的细节',value??old?.prompt??(v?.promptDraft||v?.prompt||v?.characterPrompt||''),24000);
  const refs=old?[...old.refs]:card?[reference(s,card)]:refsOf(s.reference);
  const inputs=el('div','ws-template-pictures'),select=el('select');
  select.setAttribute('aria-label','添加参考图');
  const options=irisScene(s).placements.map(p=>reference(s,p));
  select.append(el('option','','＋ 添加参考图'));
  for(const r of options)select.append(el('option','',[referenceCode(s,r),r.name,r.versionId].join(' · ')));
  function paint(){
    select.selectedIndex=0;select.disabled=refs.length===8;
    inputs.replaceChildren(...refs.map((r,i)=>{
      const ok=referenceImage(s,r);
      const b=button((i+1)+' · '+(ok?r.name+' '+r.versionId:'原图已移出')+'  ×',()=>{refs.splice(i,1);paint();});
      b.title='移除此引用';if(ok)b.prepend(thumb(ctx,r));return b;
    }));
  }
  select.onchange=()=>{
    const r=options[select.selectedIndex-1];
    if(r&&!refs.some(old=>refKey(old)===refKey(r))&&refs.length<8)refs.push(r);
    paint();
  };
  paint();
  const save=()=>{
    if(ctx.scene!==s||ctx.busy||old&&!s.templates?.includes(old))throw Error('画布或模板已改变');
    if(!name.value.trim()||!prompt.value.trim())throw Error('请填写名称和提示词');
    if(!old&&s.templates?.length>=100)throw Error('本项目已有 100 份模板，请先整理');
    checkRefs(s,refs);
    const row={id:old?.id||uid('template'),name:name.value.trim(),prompt:prompt.value.trim(),refs:structuredClone(refs)};
    s.templates=[row,...(s.templates||[]).filter(t=>t!==old)];
    ctx.mark();ctx.run(ctx.flush)();pane.close();ctx.tell('模板已保存到当前项目');
  };
  const foot=el('footer');
  if(old)foot.append(button('删除模板',e=>{
    if(!e.currentTarget.dataset.confirm){e.currentTarget.dataset.confirm='1';e.currentTarget.textContent='确认删除模板';return;}
    if(ctx.scene===s){s.templates=s.templates.filter(t=>t!==old);ctx.mark();ctx.run(ctx.flush)();}
    pane.close();
  },'ws-danger'));
  foot.append(button('保存模板',action(pane,save),'ws-primary'));
  pane.append(name,prompt,select,inputs,el('small','','按顺序引用，最多 8 张。套用后仍可修改，发送时才会调用模型。'),foot);
  show(pane);
}
export function templates(ctx){
  const s=ctx.scene,pane=modal(ctx,'提示词模板'),list=el('div','ws-library-list');
  for(const t of s.templates||[]){
    const row=el('div'),name=el('span','',t.name);
    name.append(el('small','',t.refs.length+' 张参考图 · '+t.prompt.slice(0,56)));
    row.append(name,button('编辑',()=>{pane.close();editTemplate(ctx,t);}),
      button('套用',action(pane,()=>{
        if(ctx.scene!==s||!s.templates.includes(t))throw Error('模板已改变');
        ctx.artist.useTemplate(t);pane.close();
      }),'ws-primary'));
    list.append(row);
  }
  if(!list.childElementCount)list.append(el('small','','保存常用描述与参考图，下一次直接套用。'));
  pane.append(list,button('＋ 新建提示词模板',()=>{pane.close();editTemplate(ctx);}));
  show(pane);
}
export function pictureInfo(ctx,card){
  const s=ctx.scene,v=getVersion(s,card),art=s.artifacts[card.artifactId];
  const pane=modal(ctx,'作品信息'),top=el('div','ws-info-top'),facts=el('div','ws-info-facts');
  pane.classList.add('ws-picture-info');
  const bytes=v.bytes>0?(v.bytes>=1048576?(v.bytes/1048576).toFixed(2)+' MB':Math.ceil(v.bytes/1024)+' KB'):'';
  const title=el('strong','ws-filename',art.name);title.title=art.name;
  const job=s.jobs?.find(j=>j.id===v.requestId),model=job?.model?.model_id||job?.model?.name;
  const source=({generate:'Iris 生成',edit:'Iris 编辑',character:'角色库',import:'本地导入'})[v.source]||'画布';
  facts.append(title,el('span','ws-dimensions',[v.width+' × '+v.height+' px',v.file.split('.').at(-1).toUpperCase(),bytes].filter(Boolean).join(' · ')),
    el('span','ws-card-address',[cardAddress(s,card),v.versionId].join(' · ')),
    el('span','',[source,model].filter(Boolean).join(' · ')));
  top.append(thumb(ctx,v),facts);pane.append(top);
  function prompt(label,value){
    const row=el('div','ws-cast-bar'),entry=el('p','ws-info-prompt',value||'这张图片没有记录提示词。');
    row.append(el('strong','',label));
    if(value){
      const copy=button('复制提示词',async()=>{
        try{await clipboardWriter(ctx.api)(value);copy.textContent='已复制';}
        catch{copy.textContent='复制失败，请选中文字复制';}
      },'ws-primary');
      row.append(copy);entry.tabIndex=0;
    }
    pane.append(row,entry);
  }
  if(v.characterPrompt&&v.characterPrompt!==(v.promptDraft||v.prompt))prompt('角色提示词',v.characterPrompt);
  if(v.promptDraft||v.prompt||!v.characterPrompt)prompt('提示词',v.promptDraft||v.prompt);
  if(v.promptDraft&&v.prompt&&v.promptDraft!==v.prompt)prompt('原始提示词',v.prompt);
  show(pane);
}
export function openBin(ctx,anchor=ctx.root.querySelector('.ws-recycle')){
  if(anchor.getAttribute('aria-expanded')==='true'){ctx.dismiss(true);return;}
  const s=ctx.scene,list=el('div','ws-library-list');
  const rows=s.bin||[],groups=binFolders(rows),byId=new Map(rows.map(row=>[row.card.placementId,row]));
  // A container may span several delete operations and pages. Show its
  // heading once, in recency order, and thumbnails in their source order.
  const entries=[],seen=new Set();
  for(const row of rows){
    if(!row.folder){entries.push(row);continue;}
    const key=row.folder.containerId;
    if(seen.has(key))continue;
    seen.add(key);
    const ids=groups.get(key).ids;
    ids.sort((a,b)=>byId.get(a).folder.index-byId.get(b).folder.index);
    for(const id of ids)entries.push(byId.get(id));
  }
  let start=0;
  const more=button('显示更多',load);
  function ready(){
    if(s!==ctx.scene||ctx.busy||s.bin!==rows)throw Error('回收站已变化，请重新打开');
  }
  function heading(saved){
    const key=saved.containerId,f=getGroup(s,key)||saved,code=cardAddress(s,f);
    const group=el('div','ws-bin-group'),label=el('span','',f.name);
    group.dataset.number=code;
    label.title=f.name;
    label.append(el('small','',code+' · '+saved.ids.length+' 张待恢复'));
    const restore=button('全部恢复',ctx.run(()=>{
      ready();
      ctx.change(()=>restoreCards(s,saved.ids));
      pane.close();ctx.gallery.frameContainer(getGroup(s,key));
      ctx.undoHint('已恢复 '+code+' 中的 '+saved.ids.length+' 张图片');
    }),'ws-bin-restore');
    restore.setAttribute('aria-label','恢复 '+code+' 中的 '+saved.ids.length+' 张图片');
    group.append(label,restore);list.append(group);
  }
  function load(){
    for(const {card,folder} of entries.slice(start,start+24)){
      const saved=folder&&groups.get(folder.containerId);
      if(saved?.ids[0]===card.placementId)heading(saved);
      const row=el('div','ws-bin-card'),art=s.artifacts[card.artifactId],img=getVersion(s,card);
      const code=cardAddress(s,card),label=el('span','',art.name);
      label.title=art.name;
      label.append(el('small','',[code,card.activeVersionId,folder&&cardAddress(s,folder)].filter(Boolean).join(' · ')));
      const restore=button('恢复',ctx.run(()=>{
        ready();
        const p=ctx.change(()=>restoreCard(s,card.placementId));
        pane.close();ctx.locate(reference(s,p),{withSource:true});
        ctx.undoHint('已恢复 '+code);
      }),'ws-primary');
      restore.setAttribute('aria-label','恢复图片 '+code);
      row.append(thumb(ctx,img),label,restore);
      list.append(row);
    }
    start+=24;more.hidden=start>=entries.length;
  }
  if(!entries.length)list.append(el('small','','移出画布的图片会保留在这里。'));
  const head=el('header','ws-cast-bar');
  head.append(el('strong','','画布回收站'),el('small','ws-muted',entries.length+' 张'));
  const content=el('div','ws-bin-content');content.append(head,list,more);
  load();
  const pane=ctx.popup(anchor,[content],'ws-recycle-pop');
  pane.setAttribute('role','dialog');pane.setAttribute('aria-label','画布回收站');
  pane.trigger=anchor;
  // A restore hands keyboard control back to the canvas. Escape and clicking
  // the trigger again still return to the button through the normal dismiss.
  pane.close=()=>{ctx.dismiss();ctx.viewport.focus({preventScroll:true});};
  anchor.setAttribute('aria-expanded','true');
  pane.onDismiss=()=>anchor.setAttribute('aria-expanded','false');
  // Keep a paginated list anchored when it grows.
  pane.style.top='auto';pane.style.bottom=ctx.viewport.getBoundingClientRect().bottom-anchor.getBoundingClientRect().top+10+'px';
}
