// AI-CHAIN: eyra.send -> ui.entry | The owner checks every stop token. | partners | partners.controls
export function setupPartnerControls(doc,action){
 const button=(text,click)=>{const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=click;return b;};
 let pair,lastKey,owner;
 const menu=doc.createElement('div');menu.className='pair-menu';menu.setAttribute('role','group');menu.popover='manual';doc.body.append(menu);
 const shown=()=>menu.matches(':popover-open');
 function close(focus=false){
  if(!shown())return;
  menu.hidePopover();owner?.setAttribute('aria-expanded','false');
  if(focus&&owner?.isConnected)owner.focus({preventScroll:true});
  owner=null;
 }
 // Keep an open stop menu attached to the generations the user saw.
 doc.addEventListener('pointerdown',e=>{if(shown()&&!menu.contains(e.target)&&!owner?.contains(e.target))close();},true);
 doc.addEventListener('keydown',e=>{
  if(!shown())return;
  if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();close(true);return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();e.stopPropagation();
   const rows=[...menu.children],i=rows.indexOf(doc.activeElement);
   rows[i<0?(e.key==='ArrowDown'?0:rows.length-1):(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length]?.focus();
  }
 },true);
 doc.addEventListener('focusin',e=>{if(shown()&&!menu.contains(e.target)&&!owner?.contains(e.target)&&e.target.id!=='message')close();});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)close();});
 function open(anchor,entries){
  if(shown()&&owner===anchor){close(true);return;}
  close();
  owner=anchor;anchor.setAttribute('aria-expanded','true');
  menu.replaceChildren(...entries.map(([text,cb])=>button(text,()=>{close();cb();})));
  menu.showPopover();
  const r=anchor.getBoundingClientRect(),v=doc.documentElement;
  Object.assign(menu.style,{left:Math.max(6,Math.min(v.clientWidth-menu.offsetWidth-6,r.left))+'px',
    top:Math.max(6,r.top-menu.offsetHeight-8)+'px'});
 }
 const stop=people=>action('pair_stop',JSON.stringify(people.map(({id,generation})=>({id,generation}))));
 function stopMenu(anchor){
   const rows=[pair?.primary,pair?.secondary].filter(a=>a?.active);
   if(!rows.length)return false;
   if(rows.length===1)stop(rows);
   else open(anchor,[...rows.map(a=>['停止 '+a.name,()=>stop([a])]),['停止本轮',()=>stop(rows)]]);
   return true;
 }
 function paint(value){
  const previous=pair;
  pair=value.program&&value.expanded&&!value.decision?value.partners:null;
  const header=doc.getElementById('emergence');
  const paired=header?.dataset.paired==='true';
  const key=JSON.stringify([pair,paired]);
  if(lastKey===key)return;
  if(header&&doc.body.dataset.form!=='folded'){
   header.querySelector('[data-stop-run]')?.remove();
   if(!paired&&pair?.primary?.active){
    const a=pair.primary,local=button('停止 '+a.name,()=>{});
    local.className='chat-stop-member';local.dataset.stopRun=a.id;local.dataset.generation=String(a.generation);
    header.append(local);
   }
  }
  if(!pair||previous?.primary?.id!==pair.primary?.id||previous?.secondary?.id!==pair.secondary?.id||
   previous?.primary?.generation!==pair.primary.generation||previous?.secondary?.generation!==pair.secondary.generation)close();
  lastKey=key;
  const stopAction=doc.getElementById('stop');
  if(stopAction){
   const members=[pair?.primary,pair?.secondary].filter(item=>item?.active);
   const label=members.length>1?'选择要停止的任务':members[0]?.name?'停止 '+members[0].name:'停止当前任务';
   stopAction.removeAttribute('title');
   if(stopAction.getAttribute('aria-label')!==label)stopAction.setAttribute('aria-label',label);
   const hint=members.length?label:'停止当前任务（输入内容时可继续发送补充）';
   if(stopAction.dataset.tip!==hint)stopAction.dataset.tip=hint;
  }
 }
 doc.addEventListener('click',e=>{
  const b=e.target.closest?.('button[data-stop-run]');
  if(!b||!pair)return;
  e.preventDefault();e.stopPropagation();
  const member=[pair.primary,pair.secondary].find(m=>m?.active&&m.id===b.dataset.stopRun&&String(m.generation)===b.dataset.generation);
  if(member)stop([member]);
 },true);
 return {paint,stopMenu,both:()=>!!(pair?.primary?.active&&pair?.secondary?.active)};
}
