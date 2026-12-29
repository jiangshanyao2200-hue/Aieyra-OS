// AI-CHAIN: workspace.canvas -> lib.canvas | The scroll range represents the full result, including one open strip.
import {button,el} from './elements.mjs';
import {glyph} from './workspace-icons.mjs';

export function matchingCharacters(data,filter,query){
  const text=query.trim().toLocaleLowerCase();
  const has=value=>value?.toLocaleLowerCase().includes(text);
  const groups=new Set(data.folders.filter(f=>text&&has(f.name)).map(f=>f.id));
  return data.items.filter(item=>(filter==='*'||filter===item.folderId)&&(
    !text||has(item.name)||groups.has(item.folderId)||has(item.prompt)||
    item.samples.some(s=>has(s.name)||has(s.prompt)||has(s.promptDraft))));
}

const stripHeight=80;
export function castRows(count,width,list,expanded=-1){
  const columns=list||count===1?1:Math.max(2,Math.floor((width+10)/140));
  const rows=Math.ceil(count/columns);
  const height=list?60:count===1?132:Math.round(Math.min(184,(width-10*(columns-1))/columns*1.06))+42;
  const open=expanded>=0&&expanded<count?Math.floor(expanded/columns):-1;
  const extra=open<0?0:stripHeight;
  const top=i=>i*height+(i>open?extra:0);
  function rowAt(y){
    if(open>=0&&y>=height*(open+1))y=Math.max(open*height,y-extra);
    return Math.max(0,Math.min(rows-1,Math.floor(y/height)));
  }
  return {columns,height,open,top,rowAt,total:top(rows),
    range(y,size){return [Math.max(0,rowAt(y)-1),Math.min(rows,rowAt(y+size)+2)];}};
}

export function characterResults({files,preview,forget,draggable,editor,folderNames}){
  const stage=el('div','ws-cast-stage-list'),mounted=new Map();
  let items=[],list=false,expanded=-1,grid,width=0,first=0;
  files.tabIndex=0;files.setAttribute('aria-label','角色列表');
  function tile(item,i){
    const wrap=el('article','ws-cast-tile');
    wrap.dataset.index=i;
    const sample=item.samples.find(s=>s.id===item.coverId)||item.samples[0];
    const pic=preview(item,sample),face=button('',()=>editor(item),'ws-cast-face');
    face.setAttribute('aria-label',item.name+' · 拖出全部 '+item.samples.length+' 张');
    face.append(pic);draggable(face,pic,item);
    const label=button('',()=>editor(item),'ws-cast-name');
    const group=folderNames.get(item.folderId)||'未分组';
    if(list)draggable(label,pic,item);
    label.title=item.name+' · '+group+(list?' · 拖出使用':'')+' · 点击编辑';
    label.append(el('b','',item.name));
    if(list||items.length===1)label.append(el('small','',group));
    wrap.append(face,label);
    if(list)wrap.append(el('span','ws-cast-summary',item.prompt?.slice(0,100)));
    const count=item.samples.length+' 张';
    if(item.samples.length>1){
      const toggle=button(count,()=>showSamples(i),'ws-cast-count');
      toggle.insertAdjacentHTML('beforeend',glyph('展开样图'));
      toggle.setAttribute('aria-expanded',String(expanded===i));
      toggle.title=(expanded===i?'收起':'展开')+'样图 · '+item.name;
      toggle.setAttribute('aria-label',toggle.title+' · '+count);
      wrap.append(toggle);
    }else wrap.append(el('small','ws-cast-count',count));
    return wrap;
  }
  function samples(item){
    const strip=el('div','ws-cast-samples');
    strip.setAttribute('aria-label',item.name+'的样图');
    for(const [i,s] of item.samples.entries()){
      const thumb=preview(item,s),part=button('',()=>editor(item,{},s),'ws-cast-part');
      part.setAttribute('aria-label',item.name+' · 仅拖出第 '+(i+1)+' 张');
      part.append(thumb);draggable(part,thumb,item,s);strip.append(part);
    }
    return strip;
  }
  function discard(index){
    const row=mounted.get(index);
    if(!row)return;
    forget(row);row.remove();mounted.delete(index);
  }
  function clear(){for(const index of mounted.keys())discard(index);}
  function render(){
    if(!grid||!files.clientHeight)return;
    const y=files.scrollTop,h=files.clientHeight;
    const [start,end]=grid.range(y,h);
    first=grid.rowAt(y)*grid.columns;
    for(const index of mounted.keys())if(index<start||index>=end)discard(index);
    // Keep existing DOM nodes and focus when only the scroll window changes.
    let next=null;
    for(let r=end-1;r>=start;r--){
      let row=mounted.get(r);
      if(!row){
        row=el('div','ws-cast-line');
        row.style.top=grid.top(r)+'px';
        for(let i=r*grid.columns;i<Math.min(items.length,(r+1)*grid.columns);i++)row.append(tile(items[i],i));
        if(r===grid.open)row.append(samples(items[expanded]));
        stage.insertBefore(row,next);mounted.set(r,row);
      }
      next=row;
    }
  }
  function measure(index=first){
    if(!items.length||!files.clientWidth)return;
    width=files.clientWidth;
    grid=castRows(items.length,width,list,expanded);
    stage.style.setProperty('--cast-columns',grid.columns);
    stage.style.setProperty('--cast-strip',stripHeight+'px');
    stage.style.setProperty('--cast-row',grid.height+'px');
    stage.style.height=grid.total+'px';
    files.scrollTop=grid.top(Math.floor(index/grid.columns));
    render();
  }
  function reveal(i,selector){
    const r=Math.floor(i/grid.columns);
    const start=grid.top(r),end=grid.top(r+1);
    if(start<files.scrollTop)files.scrollTop=start;
    else if(end>files.scrollTop+files.clientHeight)files.scrollTop=end-files.clientHeight;
    render();
    mounted.get(r)?.querySelector('[data-index="'+i+'"] '+selector)?.focus({preventScroll:true});
  }
  function showSamples(i){
    const y=files.scrollTop;
    const old=grid.open,now=Math.floor(i/grid.columns);
    expanded=expanded===i?-1:i;
    discard(old);discard(now);
    grid=castRows(items.length,width,list,expanded);
    stage.style.height=grid.total+'px';
    for(const [r,node] of mounted)node.style.top=grid.top(r)+'px';
    files.scrollTop=y-(old>=0&&old<now?stripHeight:0);
    reveal(i,'.ws-cast-count');
  }
  function navigate(e){
    if(!grid||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('.ws-cast-samples'))return;
    const i=Number(e.target.closest('[data-index]')?.dataset.index??first);
    const {columns,height}=grid,page=columns*Math.max(1,Math.floor(files.clientHeight/height));
    const target={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-columns,ArrowDown:i+columns,
      PageUp:i-page,PageDown:i+page,Home:0,End:items.length-1}[e.key];
    if(typeof target!=='number')return;
    e.preventDefault();reveal(Math.min(items.length-1,Math.max(0,target)),'.ws-cast-face');
  }
  files.onkeydown=navigate;files.onscroll=render;
  const resize=new ResizeObserver(()=>{
    if(!items.length)return;
    if(files.clientWidth!==width){clear();measure();}
    else render();
  });
  resize.observe(files);
  function show(matches,mode,empty,keep=false,bookmark){
    const index=keep?first:bookmark?Math.max(0,matches.findIndex(i=>i.id===bookmark)):0;
    const selected=keep?items[expanded]:null;
    clear();grid=null;items=matches;list=mode;first=index;
    expanded=items.length===1&&items[0].samples.length>1?0:selected?items.indexOf(selected):-1;
    files.toggleAttribute('data-list',list);
    files.setAttribute('aria-label',list?'角色列表':'角色缩略图');
    files.toggleAttribute('data-solo',items.length===1);
    files.replaceChildren(items.length?stage:empty);
    measure(index);
  }
  return {show,bookmark:()=>items[first]?.id,focus(){if(grid)reveal(first,'.ws-cast-face');},close(){resize.disconnect();clear();}};
}
