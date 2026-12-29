// The palette and the inspection card share the same read-only city index.
// No project reads, source parsing or synthetic telemetry on the render loop.
import {recentId,selectTopic,renderDecision} from './knowledge-context.mjs';
const stateOf=node=>node.issues>0?'有异常':node.review?.label||({broken:'断链',fail:'失败',expired:'待复验',blocked:'受阻',pass:'通过',observed:'实测'})[node.state]||'';
const attention=row=>['有异常','断链','失败','受阻','改动待验','上次未通过'].includes(stateOf(row.data));
const liveBadge=st=>({alert:'实时异常',watch:'波动',rising:'上升',stale:'已过期'})[st]||'';
const livePriority=st=>({alert:0,watch:1,rising:2,stale:3})[st]??4;
export function shelfScope(row){
 if(row.type==='元件'||row.data?.kind==='lib-comp')return 'UI';
 if(!row.data?.material)return '';
 return row.data.zone==='dev.library'?'UI':row.data.zone==='dev.functions'?'功能':'';
}
function element(doc,tag,text,cls){
 const el=doc.createElement(tag);
 if(cls)el.className=cls;
 el.textContent=text;
 return el;
}

export function createCityGuide({stage,select,prepare,back,onClose,liveStatus=null}){
 const doc=stage.ownerDocument;
 const root=doc.createElement('div');
 root.className='city-guide';root.dataset.orbitControl='';
 root.innerHTML=`
  <section id="city-search" role="search" aria-label="中枢检索" hidden>
   <input type="search" placeholder="查找节点、元件、功能或源码" aria-label="查找节点、元件、功能或源码" autocomplete="off" spellcheck="false" aria-controls="city-results">
   <div class="city-filters" role="group" aria-label="查找范围"></div>
   <div id="city-results" aria-label="定位结果"></div>
   <small role="status"></small>
  </section>
  <div class="city-area" role="group" aria-label="区域导航" hidden>
   <button type="button" aria-label="返回原视角"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>返回</button>
   <button type="button" aria-controls="city-search" aria-expanded="false"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.7" cy="6.7" r="4.7"/><path d="m10.2 10.2 4 4"/></svg><span></span></button>
  </div>`;
 stage.append(root);
 const [panel,area]=root.children,[input,bar,list,footer]=panel.children;
 const [backButton,searchButton]=area.children,placeholder=input.placeholder;
 let district=null,local=false;
 function setArea(block){
  if(district===block)return;
  district=block;
  area.hidden=!block;
  if(!block)return;
  const title=block.label;
  searchButton.lastElementChild.textContent='查找'+title+' · '+block.count;
 }
 backButton.onclick=back;
 searchButton.onclick=()=>open(true);
 stage.setAttribute('aria-keyshortcuts','Control+f /');
 stage.setAttribute('aria-description','左键拖动平移，滚轮缩放。Ctrl+F、/ 或中键打开查找，0 回全景。');
 const districtSize=new Map();
 let index,mode='',rows=[],issues=[],liveMap=new Map();
 function refreshLiveIssues(){
  liveMap=new Map();
  if(!index)return;
  if(typeof liveStatus==='function'){
   const map=liveStatus(index.rows);
   if(map instanceof Map)liveMap=map;
  }
  issues=index.rows.filter(row=>['节点','城区'].includes(row.type)&&!row.data.kind&&(attention(row)||liveMap.has(row.id)))
   .sort((a,b)=>{
    const pa=livePriority(liveMap.get(a.id)),pb=livePriority(liveMap.get(b.id));
    if(pa!==pb)return pa-pb;
    return Number(a.data.state==='expired')-Number(b.data.state==='expired');
   });
  const attentionBtn=[...bar.children].find(b=>b.dataset.mode==='关注');
  if(attentionBtn)attentionBtn.textContent='关注 '+issues.length;
 }
 function close(focus=false){
  if(panel.hidden)return;
  panel.hidden=true;
  searchButton.setAttribute('aria-expanded','false');
  onClose?.();
  if(focus)(local&&!area.hidden?searchButton:stage).focus({preventScroll:true});
 }
 function activate(id){
  const line=index.rpcLine(id,input.value);
  const topic=id===recentId&&selectTopic(index.topics||[],input.value);
  close(true);select(id,line);
  if(topic)revealDecision(topic);
 }
 // Only a deliberate search can position the reader. Stop observing as soon
 // as the requested article loads, the reader changes or the user scrolls.
 function revealDecision(topic){
  const win=doc.defaultView,card=stage.querySelector('.hub-workbench');
  if(!card||!win?.MutationObserver)return;
  const observer=new win.MutationObserver(show);
  const timer=win.setTimeout(stop,3000);
  function stop(){
   observer.disconnect();win.clearTimeout(timer);card.removeEventListener('wheel',stop);
  }
  function show(){
   const body=card.querySelector('.hub-reading[data-loaded=true]');
   if(!body)return;
   const heading=[...body.querySelectorAll('h2')].find(h=>h.textContent.trim()===topic.title);
   stop();
   heading?.scrollIntoView({block:'start',behavior:'instant'});
  }
  card.addEventListener('wheel',stop,{passive:true});
  observer.observe(card,{subtree:true,childList:true,attributes:true,attributeFilter:['data-loaded']});
  show();
 }
 let extendResults;
 // A suggested landing list must not lock the first typed search to that
 // category. Only an explicit filter limits a query, until toggled off.
 const modeName=scope=>scope==='城区'?'区域':scope;
 function render(){
  const q=input.value.trim();
  const active=mode||(q?'':issues.length?'关注':'城区');
  for(const button of bar.children)button.setAttribute('aria-pressed',String(button.dataset.mode===active));
  const matches=q?index.find(q,Infinity):index.rows;
  if(local&&district){
   rows=matches.filter(row=>row.type==='源码'&&row.data.block===district.id);
  }else if(active==='UI'||active==='功能'){
   rows=matches.filter(row=>shelfScope(row)===active);
   if(!q)rows.sort((a,b)=>Number(a.data?.kind==='kb-doc')-Number(b.data?.kind==='kb-doc'));
  }else if(active==='关注'){
   const found=q&&new Set(matches);
   rows=found?issues.filter(row=>found.has(row)):issues;
  }else rows=active?matches.filter(row=>row.type===active):matches;
  list.scrollTop=0;
  const append=(offset=0)=>{
   const batch=doc.createDocumentFragment();
   const end=Math.min(offset+50,rows.length);
   for(const [idx,{id,title,type,hint,data}] of rows.slice(offset,end).entries()){
    const btn=element(doc,'button','','city-result');
    btn.type='button';btn.dataset.cityId=id;
    if(offset===0&&idx===0&&q)btn.dataset.primary='true';
    const line=type==='源码'&&q&&index.rpcLine(id,q);
    const liveInfo=liveBadge(liveMap.get(id));
    const info=line?'第 '+line+' 行':type==='源码'?data.lines+' 行':(liveInfo||stateOf(data));
    const area=type==='城区',count=area&&districtSize.get(data.zone);
    const detail=area?data.summary||data.moduleTitle:undefined;
    const decision=id===recentId&&q&&selectTopic(index.topics||[],q);
    const subtitle=decision?.title||detail||data.card&&data.summary||data.context||hint||id;
    const label=info||(count?count+' 个节点':type);
    btn.dataset.scope=shelfScope({type,data});
    btn.append(element(doc,'b',title),element(doc,'span',subtitle),element(doc,'small',label));
    btn.onclick=()=>activate(id);
    batch.append(btn);
   }
   if(offset)list.append(batch);
   else list.replaceChildren(batch);
  };
  const extend=()=>{
   if(list.children.length<rows.length)append(list.children.length);
  };
  extendResults=extend;
  list.onscroll=()=>{if(list.scrollTop+list.clientHeight>list.scrollHeight-160)extend();};
  list.onfocusin=()=>{if(doc.activeElement===list.lastElementChild)extend();};
  append();
  const name=local?district?.label:modeName(active);
  if(!rows.length)list.append(element(doc,'p',q?(name?name+'中没有匹配项':'没有匹配项'):active==='关注'?'暂无需要关注的项目':'暂无条目'));
  footer.hidden=!q||!rows.length;
  footer.textContent=footer.hidden?'':(name?name+' · ':'')+rows.length+' 项匹配';
 }
 function open(inArea=false){
  if(!index||stage.closest('[data-inspected]')||stage.querySelector('[data-tracing]'))return;
  if(!panel.hidden&&local===!!(inArea&&district)){
   input.focus({preventScroll:true});input.select?.();return;
  }
  prepare();panel.hidden=false;
  searchButton.setAttribute('aria-expanded','true');
  local=!!(inArea&&district);
  bar.hidden=local;
  input.placeholder=local?'在'+district.label+'内查找':placeholder;
  input.setAttribute('aria-label',input.placeholder);
  refreshLiveIssues();
  mode='';input.value='';render();input.focus({preventScroll:true});
 }
 function update(directory,data){
  index=directory;
  index.locate=id=>{
   if(index!==directory||!id.startsWith('code:')||index.byId.get(id)?.data?.path!==id.slice(5))return;
   close();select(id);
  };
  index.onKnowledge=()=>{if(index===directory&&!panel.hidden&&input.value)render();};
  districtSize.clear();
  for(const {type,data} of index.rows){
   if(type==='元件')districtSize.set('dev.library',(districtSize.get('dev.library')||0)+1);
   else if(data.zone&&(type!=='城区'||data.kind!=='zone'))
    districtSize.set(data.zone,(districtSize.get(data.zone)||0)+1);
  }
  refreshLiveIssues();
  bar.replaceChildren();
  for(const filter of ['城区','UI','功能','元件','源码','关注']){
   const shelf=filter==='UI'||filter==='功能';
   const count=filter==='关注'?issues.length:index.rows.filter(row=>shelf?shelfScope(row)===filter:row.type===filter).length;
   const b=element(doc,'button',modeName(filter)+' '+count);
   b.type='button';b.dataset.mode=filter;b.onclick=()=>{
    mode=mode===filter?'':filter;
    render();input.focus({preventScroll:true});
   };bar.append(b);
  }
  if(!panel.hidden)render();
 }
 input.oninput=render;
 function focusLast(){
  while(rows.length>list.children.length)extendResults();
  if(rows.length)list.lastElementChild?.focus();
 }
 stage.addEventListener('auxclick',e=>{
  if(e.button!==1||e.target.closest('.hub-workbench,[data-orbit-control]'))return;
  e.preventDefault();open();
 });
 root.addEventListener('keydown',e=>{
  if(e.isComposing||e.defaultPrevented||panel.hidden)return;
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();close(true);}
  if(e.key==='Enter'&&e.target===input&&rows.length){e.preventDefault();activate(rows[0].id);}
  if((e.key==='Home'||e.key==='End')&&list.contains(e.target)){
   e.preventDefault();
   if(e.key==='End')focusLast();
   else list.querySelector('.city-result')?.focus();
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();
   const next=e.key==='ArrowDown';
   if(!rows.length)return;
   if(!list.contains(e.target)){
    if(next)list.firstElementChild?.focus();
    else focusLast();
   }else (next?e.target.nextElementSibling||input:e.target.previousElementSibling||input).focus();
  }
 });
 // 资源页的页签与同步按钮也属于地图键盘范围，议程可见时不接管查找。
 const scope=stage.closest?.('.hub-canvas-shell')||stage;
 scope.addEventListener('keydown',e=>{
  if(stage.hidden||e.isComposing||e.defaultPrevented||e.target.closest('input,textarea,[contenteditable=true],.hub-workbench'))return;
  if(((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f')||e.key==='/'){
   e.preventDefault();e.stopPropagation();open();
  }
 });
 stage.addEventListener('pointerdown',e=>{if(!root.contains(e.target))close();},true);
 root.addEventListener('focusout',e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))close();});
 return {update,close,setArea,get expanded(){return !panel.hidden;}};
}

// Choose the shortest unique suffix within a relationship, once per card.
// Keep the underlying path and line intact for navigation and accessibility.
export function shortPaths(values){
 const unique=[...new Set(values)],parts=unique.map(path=>path.split(/[\\/]/));
 const names=new Map();
 let unresolved=parts.map((_,i)=>i);
 for(let depth=1;unresolved.length;depth++){
  const groups=new Map();
  for(const i of unresolved){
   const tail=parts[i].slice(-depth).join('/');
   if(!groups.has(tail))groups.set(tail,[]);
   groups.get(tail).push(i);
  }
  unresolved=[];
  for(const [name,ids]of groups)for(const i of ids){
   if(ids.length===1||parts[i].length<=depth)names.set(unique[i],name);
   else unresolved.push(i);
  }
 }
 return names;
}

export function cityRelations({doc,index,id,line}){
 const row=index.byId.get(id),facts=index.describe(id);
 const root=element(doc,'div','','city-relations');
 if(!row||!facts)return root;
 const {data,type}=row;
 // References are labels in the current reading order. Only the map
 // selects a new node. All recorded items wrap with the available width.
 function reference(target,name,parent=root,full=name){
  const missing=!index.byId.has(target)&&target!==id?'（未入图）':'';
  const tag=element(doc,'bdi',name+missing,'city-symbol');
  tag.title=full+missing;
  parent.append(tag);
 }
 function group(title,items,make,always=false){
  if(!always&&!items?.length)return;
  const list=element(doc,'div','','city-relation-row');
  const label=element(doc,'span',title,'city-rel-name');
  list.dataset.relation=title;
  list.setAttribute('role','group');list.setAttribute('aria-label',title+' '+items.length);
  const links=element(doc,'div','','city-targets');
  list.append(label,links);root.append(list);
  if(!items.length){
   links.append(element(doc,'span','静态索引未匹配','city-none'));
   return;
  }
  for(const item of items)make(item,links);
 }
 function files(title,items,ref,always=false){
  const file=p=>typeof p==='string'?{path:p}:ref(p);
  const names=shortPaths((items||[]).map(p=>file(p).path));
  group(title,items||[],(p,el)=>{
   const {path,lines=[]}=file(p),at=lines[0];
   reference('code:'+path,names.get(path)+(at?' · '+at:''),el,path+(at?'  L'+lines.join(', '):''));
  },always);
 }
 const peerLink=(key,el)=>reference(key,index.byId.get(key)?.title||key,el);
 const componentLinks=(title,keys)=>group(title,keys,(key,el)=>peerLink('lib:comp:'+key,el));
 if(facts.path&&(type==='元件'||type==='源码'))root.append(element(doc,'bdi',facts.path,'city-file-path'));
 for(const topic of index.related?.(id)||[])renderDecision(doc,root,topic);
 if(type==='元件'){
  group('导出',data.exports,(name,el)=>el.append(element(doc,'span',name,'city-symbol')));
  files('引用',facts.refs,r=>({path:r.from,lines:r.lines}),true);
  files('登记',facts.registered,null,true);
  files('入口',facts.entries,null,true);
  files('未入图',facts.missing);
 }else if(type==='源码'){
  group('关联',facts.owners,peerLink);
  group('检查',facts.checks,(check,el)=>el.append(element(doc,'span',check,'city-symbol')));
  // Cited strings are neither call counts nor an assertion that a route ran.
  const relevant=r=>!!line&&[r.dispatch,r.catalog,...r.mentions].some(ref=>ref?.file===facts.path&&ref.line===line);
  const ordered=line?[...facts.rpc].sort((a,b)=>Number(relevant(b))-Number(relevant(a))):facts.rpc;
  for(const [title,kind] of [['分发','dispatch'],['登记','catalog']]){
   const routes=ordered.filter(r=>r[kind]&&r[kind].file!==facts.path);
   group(title,routes,(route,el)=>{
    const {file,line}=route[kind];
    reference('code:'+file,route.name+' · '+line,el,file+' L'+line);
   });
  }
  const mentions=ordered.filter(r=>[r.dispatch?.file,r.catalog?.file].includes(facts.path))
   .flatMap(r=>r.mentions.map(ref=>({name:r.name,...ref})));
  group('字面引用',mentions,(ref,el)=>{
   reference('code:'+ref.file,ref.name+' · '+ref.file.split('/').at(-1),el,ref.file+' L'+ref.line);
  });
  componentLinks('实现',facts.provides);
  componentLinks('使用',facts.uses);
  if(data.ext==='go'){
   const pkg=facts.package;
   if(!pkg)root.append(element(doc,'p','当前启动包构建清单未覆盖此文件'));
   else{
    group('包', [pkg.id],(key,el)=>el.append(element(doc,'span',key,'city-symbol')));
    files('同包',pkg.files.filter(path=>path!==facts.path));
    for(const key of pkg.imports){
     const pkgFiles=index.packages.get(key)?.files||[];
     if(pkgFiles.length)files('引入 '+key.split('/').at(-1),pkgFiles);
     else group('引入包',[key],(name,el)=>el.append(element(doc,'span',name,'city-symbol')));
    }
   }
  }else{
   files('引用',index.incoming.get(id),edge=>({path:edge.from.slice(5),lines:edge.refs.map(r=>r.line)}));
   files('引入',index.outgoing.get(id),edge=>({path:edge.to.slice(5)}));
   files('入口',facts.entries);
  }
 }else if(facts.path){
  files('源码',[facts.path]);
  componentLinks('实现',facts.provides);
  componentLinks('使用',facts.uses);
 }
 return root;
}
