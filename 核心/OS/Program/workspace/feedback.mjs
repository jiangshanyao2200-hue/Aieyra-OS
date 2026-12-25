// AI-CHAIN: workspace.canvas -> workspace.artist | Feedback belongs to the exact picture shown, including pasted copies.
import {button,el} from './elements.mjs';

function editFeedback(ctx,anchor,card,image){
  const grades=['C','B','A','S','SR','SSR'];
  let grade=image.grade;
  const panel=el('dialog','ws-feedback-editor ws-glass');
  panel.setAttribute('aria-label','作品评价');panel.dataset.canvasInput='';
  const levels=el('div','ws-grades'),input=el('textarea','ws-feedback-entry');
  levels.setAttribute('role','group');levels.setAttribute('aria-label','满意度');
  const hint=el('span','ws-feedback-hint'),footer=el('div','ws-feedback-actions');
  const save=button('保存',ctx.run(()=>{
    if(save.disabled)return;
    ctx.feedback(card,image.versionId,'review',{grade,comment:input.value});
    panel.close();
    ctx.gallery.item(card.placementId)?.focus({preventScroll:true});
  }),'ws-primary');
  input.rows=3;input.maxLength=500;input.value=image.comment||'';
  input.placeholder='写给 '+(ctx.artistName||'Iris')+' 的评价';
  input.setAttribute('aria-label',input.placeholder);
  function render(){
    for(const b of levels.children)b.setAttribute('aria-pressed',String(b.textContent===grade));
    save.disabled=grade===image.grade&&input.value.trim()===(image.comment||'');
    hint.textContent=input.value.length+' / 500';
  }
  for(const g of grades)levels.append(button(g,()=>{grade=grade===g?undefined:g;render();}));
  input.oninput=render;
  footer.append(hint,save);panel.append(levels,input,footer);render();
  panel.onkeydown=event=>{
    event.stopPropagation();
    if(event.isComposing)return;
    if(event.key==='Escape'){event.preventDefault();panel.close();return;}
    if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){
      event.preventDefault();event.stopPropagation();save.click();
    }else if(levels.contains(event.target)&&['ArrowLeft','ArrowRight'].includes(event.key)){
      event.preventDefault();
      const i=grades.indexOf(event.target.textContent);
      levels.children[(i+(event.key==='ArrowLeft'?5:1))%6].focus();
    }
  };
  panel.addEventListener('close',()=>panel.remove(),{once:true});
  panel.onpointerdown=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)panel.close();
  };
  const a=anchor.getBoundingClientRect(),view=ctx.viewport.getBoundingClientRect();
  ctx.overlay.append(panel);panel.showModal();
  const x=Math.max(view.left+8,Math.min(view.right-panel.offsetWidth-8,a.right-panel.offsetWidth));
  const down=a.bottom+panel.offsetHeight+14<view.bottom;
  const y=down?a.bottom+8:a.top-panel.offsetHeight-8;
  panel.style.left=x+'px';panel.style.top=Math.max(view.top+8,y)+'px';
  panel.style.transformOrigin=down?'right top':'right bottom';
  input.focus({preventScroll:true});
}

export function feedbackButtons(ctx,card,image){
  const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
  const rate=button('',()=>editFeedback(ctx,rate,card,image),'ws-rate');
  rate.innerHTML=icon('M12 20.5 4 13C-2 7 6-1 12 6c6-7 14 1 8 7Z');
  const display=image.grade;
  rate.title=['作品评价',display,image.comment?.slice(0,120)].filter(Boolean).join(' · ');
  rate.setAttribute('aria-label',rate.title);rate.setAttribute('aria-haspopup','dialog');
  if(image.grade||image.comment)rate.dataset.filled='';
  rate.onpointerdown=e=>e.stopPropagation();
  return [rate];
}
