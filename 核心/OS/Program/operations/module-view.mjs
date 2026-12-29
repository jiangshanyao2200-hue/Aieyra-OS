// AI-CHAIN: operations.entry -> operations.canvas | Render validated layout as fresh HTML nodes, never inject data as markup.
import {numeric} from './records.mjs';
const tags=new Set('section article header footer main div span p small strong b em i h2 h3 h4 ul ol li table thead tbody tr td th button br hr'.split(' '));
const classes=new Set('row stack grid muted number good warn chip card line'.split(' '));
const pageSize=8;
const format=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:6});

export function createModuleView(ui){
 const {doc,el,btn,ctrl}=ui;
 const states=new Map();
 function custom(parent,m,list,page,invoke,preview,readOnly){
  if(!m.html||m.html.length>16384||/<!|<\?/i.test(m.html))throw Error('请检查区块 HTML');
  const xml=new doc.defaultView.DOMParser().parseFromString('<section>'+m.html+'</section>','application/xml');
  if(xml.getElementsByTagName('parsererror').length)throw Error('HTML 标签需要逐个闭合');
  const totals=new Map();
  function fill(text,item){
   return text.replace(/\{\{([^{}]*)\}\}/g,(_,key)=>{
    if(key==='count')return String(list.length);
    if(key==='row'&&item)return String(item.index+1);
    if(key==='page')return String(page+1);
    if(key.startsWith('sum:')){
     const col=m.columns.indexOf(key.slice(4));if(col<0)throw Error('请检查合计字段');
     if(!totals.has(col)){
      const values=list.map(r=>numeric(r.row[col])).filter(n=>n!==null);
      totals.set(col,values.length?format(values.reduce((a,b)=>a+b,0)):'—');
     }
     return totals.get(col);
    }
    const i=m.columns.indexOf(key);if(i<0||!item)throw Error('请检查数据列或循环位置');
    return item.row[i]||'—';
   });
  }
  let nodes=0;
  function append(parent,node,item,depth=0,repeat=true){
   if(++nodes>3200||depth>12)throw Error('区块层级过多');
   if(node.nodeType===3){parent.append(doc.createTextNode(fill(node.nodeValue,item)));return;}
   const tag=node.nodeName;
   if(!tags.has(tag))throw Error('不支持的标签 '+tag);
   if(repeat&&node.getAttribute('data-each')==='rows'){
    if(item)throw Error('不能嵌套数据循环');
    for(const r of list.slice(page*pageSize,(page+1)*pageSize))append(parent,node,r,depth,false);
    return;
   }
   const dest=el(tag);
   for(const attr of node.attributes){
    if(attr.name==='class'){
     for(const c of attr.value.split(' ')){
      if(!classes.has(c))throw Error('未识别样式 '+c);
      dest.classList.add('opv-'+c);
     }
    }else if(!(attr.name==='data-each'&&attr.value==='rows')&&!(attr.name==='data-action'&&tag==='button'))throw Error('仅支持 class、data-each、data-action');
   }
   if(tag==='button'){
    const act=m.actions?.find(a=>a.id===node.getAttribute('data-action'));
    if(!act||(!item&&act.op!=='refresh'))throw Error('请核对按钮的操作编号');
    if(readOnly)return;
    dest.type='button';dest.disabled=preview;dest.title=act.label;
    dest.addEventListener('click',()=>invoke(act,item?.index));
   }
   for(const child of node.childNodes)append(dest,child,item,depth+1);
   parent.append(dest);
  }
  append(parent,xml.documentElement,null);
 }
 function table(m,list,page,invoke,preview,readOnly){
  const wrapper=el('div','ops-table-wrap'),t=el('table','ops-table'),head=el('thead'),tr=el('tr'),body=el('tbody');
  const acts=readOnly?[]:(m.actions||[]).filter(a=>a.op!=='refresh');
  for(const col of m.columns)tr.append(el('th','',col));
  if(acts.length)tr.append(el('th','','操作'));
  head.append(tr);t.append(head,body);
  for(const {row,index} of list.slice(page*pageSize,(page+1)*pageSize)){
   const line=el('tr');
   for(const v of row){
    const cell=el('td',numeric(v)!=null?'ops-numeric':'',v||'—');cell.title=v;line.append(cell);
   }
   if(acts.length){
    const cell=el('td');
    for(const a of acts){
     const b=btn(a.label,()=>invoke(a,index),'ops-inline');b.disabled=preview;cell.append(b);
    }
    line.append(cell);
   }
   body.append(line);
  }
  wrapper.append(t);return wrapper;
 }
 return function moduleView(parent,p,w,ctx){
  const m=w.module,preview=!!ctx.preview,readOnly=!!ctx.readOnly;
  if(!Array.isArray(m?.columns)||!m.columns.length)throw Error('请设置数据列');
  const key=p.id+'/'+w.id;
  const state=(!preview&&states.get(key))||{page:0,query:'',table:false};
  if(!preview){
   states.delete(key);states.set(key,state);
   while(states.size>128)states.delete(states.keys().next().value);
  }
  const top=el('div','ops-module-tools'),content=el('div','ops-html'),foot=el('div','ops-module-foot');
  const search=el('input','ops-filter');search.type='search';search.placeholder='筛选记录';search.setAttribute('aria-label','筛选'+w.title);search.value=state.query;
  const rows=m.rows||[];
  const invoke=(a,index)=>{if(!preview&&!readOnly)void ctx.operate(p,w,a.id,index);};
  if(!preview&&rows.length>1)top.append(search);
  if(!preview&&m.html){
   const switcher=btn(state.table?'区块视图':'查看表格',()=>{state.table=!state.table;switcher.lastChild.textContent=state.table?'区块视图':'查看表格';paint();},'ops-inline');
   top.append(switcher);
  }
  for(const a of m.actions||[])if(a.op==='refresh'&&!preview&&!readOnly)top.append(btn(a.label,()=>invoke(a),'ops-inline','refresh'));
  if(w.pending&&!preview){
   const pending=btn('核对待办 · '+(m.actions?.find(a=>a.id===w.pending.id)?.label||'平台操作'),()=>ctx.approve(p,w),'ops-review','open');
   parent.append(pending);
  }
  parent.append(top,content,foot);
  function paint(){
   const needle=state.query.trim().toLowerCase();
   const list=rows.map((row,index)=>({row,index})).filter(({row})=>!needle||row.some(v=>v.toLowerCase().includes(needle)));
   const pages=Math.max(1,Math.ceil(list.length/pageSize));
   state.page=Math.min(pages-1,Math.max(0,state.page));
   content.replaceChildren();foot.replaceChildren();
   if(m.html&&!state.table)custom(content,m,list,state.page,invoke,preview,readOnly);
   else content.append(table(m,list,state.page,invoke,preview,readOnly));
   if(!list.length)content.append(el('p','ops-muted',needle?'没有匹配项':m.feed?'等待平台数据':'等待导入记录'));
   foot.append(el('small','',[(m.feed?.name||'本地数据'),list.length+' 条',...(pages>1?[state.page+1+' / '+pages]:[])].join(' · ')));
   if(!preview){
    if(pages>1){
     const prev=ctrl('上一页','back',()=>{state.page--;paint();}),next=ctrl('下一页','open',()=>{state.page++;paint();});
     prev.disabled=!state.page;next.disabled=state.page===pages-1;foot.append(prev,next);
    }
    if(!readOnly)foot.append(btn('更新数据',()=>ctx.importData(p,w),'ops-inline','edit'));
   }
  }
  search.addEventListener('input',()=>{state.query=search.value;state.page=0;paint();});
  try{paint();}catch(e){if(preview)throw e;state.table=true;paint();parent.prepend(el('small','is-warn','布局无法显示，已保留原始数据表。'));}
 };
}
