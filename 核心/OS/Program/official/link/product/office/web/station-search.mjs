// Work from the same public labels as the canvas. No private task text,
// registration history or additional office request is needed for lookup.
const normal=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
export function matches(rows,text){
  const terms=normal(text).split(/\s+/).filter(Boolean);
  const priority={waiting:0,error:0,lost:1,working:2,idle:3};
  const scored=[];
  for(const row of rows){
    const names=[row.name,...row.members].map(normal);
    const fields=[...names,normal(row.detail),normal(row.project),normal(row.status)];
    if(!terms.every(t=>fields.some(field=>field.includes(t))))continue;
    const score=terms.length?names.includes(terms[0])?0:names.some(n=>n.startsWith(terms[0]))?1:2:0;
    scored.push({row,score,priority:priority[row.state]??4});
  }
  return scored.sort((a,b)=>a.score-b.score||a.priority-b.priority).map(item=>item.row);
}

export function setupStationSearch({items,locate,opening}){
  const panel=document.getElementById('station-search'),input=document.getElementById('station-query');
  const list=document.getElementById('station-results'),label=document.getElementById('station-count');
  let rows=[],index=-1,stamp='';
  const visible=()=>panel.matches(':popover-open');
  function select(i,scroll=true){
    list.children[index]?.setAttribute('aria-selected','false');
    index=i;
    const target=list.children[i];
    if(!target){input.removeAttribute('aria-activedescendant');return;}
    target.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',target.id);
    if(scroll)target.scrollIntoView({block:'nearest'});
  }
  function update(reset=false){
    if(!visible())return;
    const next=matches(items(),input.value);
    const sig=JSON.stringify(next);
    if(!reset&&stamp===sig)return;
    const id=reset?null:rows[index]?.id;
    const scroll=reset?0:list.scrollTop;
    stamp=sig;rows=next;index=-1;
    const nodes=rows.map(({name,detail,status,state},i)=>{
      const el=document.createElement('div');
      el.id='station-result-'+i;
      el.setAttribute('role','option');el.setAttribute('aria-selected','false');
      el.dataset.state=state;
      for(const [tag,text] of [['strong',name],['span',detail],['small',status]]){
        const part=document.createElement(tag);part.textContent=text;el.append(part);
      }
      return el;
    });
    list.replaceChildren(...nodes);
    list.scrollTop=scroll;
    label.hidden=rows.length>0;label.textContent=rows.length?'':'没有匹配的工位';
    select(rows.length?Math.max(0,rows.findIndex(row=>row.id===id)):-1);
  }
  function pick(i){
    const row=rows[i];
    if(!row)return;
    panel.hidePopover();
    locate(row.id);
  }
  panel.addEventListener('beforetoggle',e=>{
    const open=e.newState==='open';
    input.setAttribute('aria-expanded',String(open));
    if(open){
      opening();input.value='';stamp='';
    }else{
      input.removeAttribute('aria-activedescendant');
      rows=[];index=-1;list.replaceChildren();
    }
  });
  panel.addEventListener('toggle',()=>{
    if(visible()){update(true);input.focus({preventScroll:true});}
  });
  input.addEventListener('input',()=>update(true));
  input.addEventListener('keydown',e=>{
    if(e.isComposing||!rows.length)return;
    if(e.key==='Enter'){e.preventDefault();pick(index);}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      select((index+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length);
    }
  });
  list.addEventListener('mousedown',e=>e.preventDefault());
  list.addEventListener('click',e=>{
    const node=e.target.closest('[role=option]');
    if(node)pick(Array.prototype.indexOf.call(list.children,node));
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||e.shiftKey||document.querySelector('dialog[open]'))return;
    const shortcut=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f';
    if(!shortcut&&(e.key!=='/'||e.ctrlKey||e.metaKey))return;
    if(e.target.closest?.('input,textarea,select,[contenteditable]')&&!(shortcut&&e.target===input))return;
    e.preventDefault();
    if(!visible())panel.showPopover();
    else input.select();
  });
  return {refresh:()=>update(),close:()=>{if(visible())panel.hidePopover();}};
}
