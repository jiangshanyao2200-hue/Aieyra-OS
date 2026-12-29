const label={pass:'通过',observed:'关联检查通过',fail:'失败',unknown:'未验',blocked:'探查受阻',expired:'证据过期',declared:'已登记',broken:'断链',na:'不适用'};
const severity={blocking:'阻断',high:'高风险',medium:'中风险',low:'低风险'};
const groups={core:'Core',desktop:'桌面桥接',ui:'共用 UI',hub:'中枢',halo:'Halo',os:'首页',topbar:'顶栏',contacts:'联系人',settings:'设置',eyra:'Eyra 与历史',api:'API',updates:'软件更新'};
const markup=`
 <header class="hub-head">
  <h1 id="hub-title">中枢</h1>
  <input id="hub-search" type="search" placeholder="查节点、控件或源码" aria-label="查节点、控件或源码">
  <small id="hub-build"></small>
 </header>
 <div id="hub-overview" class="hub-overview" hidden>
  <dl id="hub-scores" class="hub-scores" aria-label="检查维度与覆盖"></dl>
  <div id="hub-risk" class="hub-risk" hidden></div>
  <div class="hub-work">
   <aside class="hub-index"><nav id="hub-index" aria-label="节点"></nav></aside>
   <article id="hub-detail" class="hub-detail" aria-label="节点详情"></article>
  </div>
 </div>
 <dialog id="hub-dialog" class="hub-dialog" aria-labelledby="hub-dialog-title">
  <header><div><h2 id="hub-dialog-title"></h2><span id="hub-file-action"></span></div><form method="dialog"><button type="submit">关闭</button></form></header>
  <div id="hub-file" class="hub-file" tabindex="0"></div>
 </dialog>`;

function mountMap(root){
 const doc=root.ownerDocument,win=doc.defaultView;
 root.classList.add('hub-map','hub-monitor');root.innerHTML=markup;
 const $=id=>root.querySelector('#hub-'+id),h=(tag,value,cls)=>{
  const n=doc.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;
 };
 const facts=(...values)=>{
  const row=h('span',undefined,'hub-facts');
  for(const value of values)if(value)row.append(h('span',value));
  return row;
 };
 const button=(value,action,cls)=>{
  const b=h('button',value,cls);b.type='button';b.onclick=action;return b;
 };
 const state=value=>{const n=h('span',label[value]||value,'hub-state');n.dataset.state=value;return n;};
 const date=value=>value?new Date(value).toLocaleString():'—';
 const dialog=$('dialog'),file=$('file'),fileAction=$('file-action'),search=$('search');
 let data,nodes=[],found=[],selected=win.location.hash.slice(1),initial='';
 const owns=id=>data&&Object.hasOwn(data.nodes,id);
 const heading=()=>$('detail').querySelector('h2');
 const focusDetail=()=>{heading()?.focus({preventScroll:true});if(win.matchMedia('(max-width:700px)').matches)heading()?.scrollIntoView({block:'start'});};
 function showFile(title){
  $('dialog-title').textContent=title;fileAction.replaceChildren();file.replaceChildren();file.scrollTop=0;
  if(!dialog.open)dialog.showModal();
 }
 function link(name,url){
  const a=h('a',name,'hub-link');a.href=url;a.target='_blank';a.rel='noopener';return a;
 }
 function source(ref){
  return button(ref.file+':'+ref.line,()=>{
   const key=ref.file+':'+ref.line,excerpt=data.snippets[key];
   showFile(key);
   fileAction.append(link('打开源码文件',ref.url));
   if(!excerpt)return;
   const pre=h('pre',undefined,'hub-snippet'),code=h('code');
   excerpt.lines.forEach((line,i)=>{
    const n=excerpt.start+i,row=h('span',undefined,'hub-line'),number=h('small',n);
    number.setAttribute('aria-hidden','true');row.dataset.here=String(n===ref.line);row.append(number,line);code.append(row);
   });
   pre.append(code);file.replaceChildren(pre);
  },'hub-link');
 }
 const observation=(url,[first,last]=[])=>link(first===undefined?'回放收据':'操作回执 · '+(first===last?first:first+'–'+last),url,first===undefined?[]:[first,last]);
 const checkBasis=row=>row.basis==='static'?'静态检查':row.basis==='isolated-window'?'隔离回放':row.basis==='registered'?'仅登记':'来源待核';
 const nodeFor=row=>nodes.find(n=>n.checks.includes(row.id))??(row.id==='map.core-build'?data.nodes['core.launch']:null);
 function scores(){
  const buildId=typeof data.build?.build_id==='string'?data.build.build_id:'';
  $('build').textContent='构建 '+(buildId?buildId.slice(0,12):'未知');
  $('build').title=(buildId||'未知')+' · '+date(data.build?.built_at);
  $('scores').replaceChildren(...data.ratings.map(rate=>{
   const cell=h('div'),value=h('dd');value.append(h('strong',rate.score===null?'待评':rate.score+' 分'),h('small',rate.decided+'/'+rate.applicable));
   cell.append(h('dt',rate.label),value);return cell;
  }));
  const failed=data.risks.filter(r=>r.status==='fail'),unknown=data.risks.length-failed.length;
  const issues=[...data.problems,...data.evidenceErrors],risk=$('risk');
  risk.replaceChildren();
  risk.hidden=!(issues.length||failed.length||unknown||data.unresolved.length||data.notes.length);
  if(risk.hidden)return;
  const disclosure=h('details'),rows=h('ul');
  disclosure.open=failed.length>0;
  const head=h('summary');
  head.append(facts(...[failed.length&&'失败 '+failed.length,unknown&&'高风险待复验 '+unknown,issues.length&&'地图问题 '+issues.length,
   data.unresolved.length&&'静态待核对 '+data.unresolved.length,data.notes.length&&'解析未覆盖 '+data.notes.length]));disclosure.append(head);
  for(const r of data.risks){
   const li=h('li'),node=nodeFor(r);
   li.append(state(r.status),facts(checkBasis(r),severity[r.risk]),node?button(r.id,()=>choose(node.id),'hub-link'):h('code',r.id));
   if(r.detail&&r.status==='fail')li.append(' '+r.detail);rows.append(li);
  }
  for(const r of [...issues,...data.notes])rows.append(h('li',r.message+(r.line?'\n'+r.file+':'+r.line:'')));
  if(data.unresolved.length){
   const list=h('details'),items=h('ul'),li=h('li');
   list.append(h('summary','未解析的静态引用（可能属于未启用分支）'));
   for(const edge of data.unresolved)items.append(h('li',edge.from+':'+edge.line+' → '+edge.to));
   list.append(items);li.append(list);rows.append(li);
  }
  disclosure.append(rows);risk.append(disclosure);
 }
 function index(){
  const q=search.value.trim().toLowerCase(),by=new Map(),list=$('index');list.replaceChildren();found=[];
  for(const n of nodes){
   if(q&&![n.label,n.id,n.source.file,n.target,n.checks.join(' '),n.module||'',n.moduleTitle||'',...(n.editions||[])].some(s=>s.toLowerCase().includes(q)))continue;
   const prefix=n.module||n.id.split('.')[0],rows=by.get(prefix)||[];rows.push({node:n,groupTitle:n.moduleTitle||groups[prefix]||prefix});by.set(prefix,rows);found.push(n);
  }
  for(const [prefix,rows] of by){
   list.append(h('h3',rows[0]?.groupTitle||groups[prefix]||prefix));
   for(const {node:n} of rows){
    const b=button(n.label,()=>choose(n.id));b.setAttribute('aria-current',String(n.id===selected));list.append(b);
   }
  }
  if(!by.size)list.append(h('p','没有匹配节点','hub-quiet'));
 }
 function panel(title){
  const section=h('section');section.append(h('h3',title));$('detail').append(section);return section;
 }
 function read(){
  const detail=$('detail'),node=data.nodes[selected];
  if(!node){detail.replaceChildren(h('p','没有已登记节点','hub-quiet'));return;}
  const editionName=id=>{
   const row=(data?.editions||[]).find(e=>e.id===id);
   return row?(row.id==='research'?row.title||row.product:row.product||row.title||id):id;
  };
  const related=data.edges.filter(e=>[e.from,e.to].includes(node.id)),title=h('h2',node.label);
  title.tabIndex=-1;
  const modules=facts(node.id,node.target,node.moduleTitle||node.module,...(node.editions||[]).map(editionName),'离线快照，未附日用记录');
  detail.replaceChildren(title,modules,source(node.source));
  const ratings=data.nodeRatings[node.id]||[];
  if(ratings.length){
   const grid=h('div',undefined,'hub-node-ratings');
   for(const r of ratings)grid.append(facts(r.label,r.score===null?'待评':r.score+' 分',r.decided+'/'+r.applicable));
   detail.append(grid);
  }
  if(related.length){
   const graph=panel('上下游');
   for(const e of related){
    const row=h('div',undefined,'hub-edge'),middle=h('p');
    middle.append(h('strong',e.binding+' →'),h('br'),state(e.status),' ',source(e.source));
    const endpoint=id=>{const b=button(owns(id)?data.nodes[id].label:id,()=>choose(id),id===selected?'hub-here':undefined);b.disabled=!owns(id);return b;};
    row.append(endpoint(e.from),middle,endpoint(e.to));graph.append(row);
   }
  }
  const {direct=[],activeEntries=[]}=data.impact[node.id]||{},go=data.go?.packages?.find(p=>p.files.includes(node.source.file));
  if(direct.length||go){
   const scope=panel('静态影响'),list=h('ul');
   if(activeEntries.length)scope.append(h('p',direct.length+' 处直接引用，涉及 '+activeEntries.length+' 个桌面入口','hub-quiet'));
   if(go){
    const consumers=data.go.packages.filter(p=>p.imports.includes(go.id));
    scope.append(h('p','Go 包 '+go.id+' 有 '+consumers.length+' 个本地直接引用包','hub-quiet'));
    for(const p of consumers)list.append(h('li',p.id));
   }
   for(const item of direct){
    const li=h('li');li.append(source(item.source),h('small','　'+(item.reachable?'静态可达':'现行入口未追到')));list.append(li);
   }
   scope.append(list);
  }
  const relatedScenes=new Set(related.flatMap(edge=>edge.scenes));
  const matches=data.rows.filter(r=>node.checks.includes(r.id)||relatedScenes.has(r.scene)||(r.id==='map.core-build'&&node.id==='core.launch')||(r.id==='edition.integrity'&&node.id==='hub.engine'));
  if(matches.length){
   const evidence=panel('复验'),order={fail:0,blocked:1,expired:2,unknown:3,pass:4,na:5};
   for(const row of matches.sort((a,b)=>order[a.status]-order[b.status])){
    const item=h('div',undefined,'hub-row');item.dataset.check=row.id;
    item.append(state(row.status),facts(checkBasis(row),severity[row.risk]),h('code',row.id),h('br'),source(row.source));
    if(row.detail)item.append(h('p',row.detail,'hub-quiet'));
    if(row.observation){
     const run=data.runs.find(r=>r.id===row.run),meta=h('div',undefined,'hub-stamp');
     if(run)meta.append(h('small',date(run.finished)+'　'+run.build.build_id.slice(0,12)));
     meta.append(observation(row.observation,row.actions),link('场景命令',row.trace));
     for(const [i,c] of row.captures.entries())meta.append(link('截图 '+(i+1),c.url));
     item.append(meta);
    }
    evidence.append(item);
   }
   for(const run of data.runs.filter(r=>r.fault&&matches.some(r2=>r.scene===r2.scene))){
    const failed=run.checks.find(c=>c.id===run.firstBreak),item=h('div',undefined,'hub-row'),meta=h('div',undefined,'hub-stamp');
    meta.append(observation(run.observation,failed?.actions),link('场景命令',run.trace));
    item.append(h('strong','故障演示（不计分）'),meta,h('p',run.reasons.join('；')||[run.firstBreak,failed?.detail].filter(Boolean).join('\n')||'未命中预期断点','hub-quiet'));evidence.append(item);
   }
   for(const scene of new Set(matches.map(r=>r.scene).filter(Boolean))){
    const command='node "'+data.root.replaceAll('\\','/').replace(/\/$/,'')+'/中枢/AIDEBUG/hub.mjs" replay '+scene+' --isolated';
    const row=h('div',undefined,'hub-row hub-stamp'),text=h('code',command);
    const copyButton=button('复制命令',async()=>{
     try{await win.navigator.clipboard.writeText(command);}
     catch{const range=doc.createRange();range.selectNodeContents(text);const sel=win.getSelection();sel.removeAllRanges();sel.addRange(range);}
    });

    const commandPanel=h('details',undefined,'hub-command');commandPanel.append(h('summary','复跑命令'),text,copyButton);
    row.append(commandPanel);evidence.append(row);
   }
  }
  const problems=data.problems.filter(p=>p.file===node.source.file);
  if(problems.length){const issue=panel('地图待处理');for(const row of problems)issue.append(h('p',row.message));}
 }
 function choose(id){
  if(!owns(id))return;
  if(id!==selected)win.history.pushState(null,'','#'+id);
  selected=id;index();read();focusDetail();
 }
 function paint(value){
  data=value;nodes=Object.values(data.nodes);
  if(!owns(selected))selected=nodeFor(data.risks.find(r=>r.status==='fail')||{})?.id||(owns('topbar.account')?'topbar.account':nodes[0]?.id);
  initial||=selected;
  $('overview').hidden=false;search.disabled=false;scores();index();read();
  if(doc.activeElement===$('title'))search.focus({preventScroll:true});
 }
 search.disabled=true;
 search.oninput=index;
 search.onkeydown=event=>{if(event.key==='Enter'&&found.length)choose(found[0].id);};
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!event.isComposing){event.preventDefault();event.stopPropagation();dialog.close();}
 });
 $('title').textContent='AIDEBUG · 程序地图';
  win.addEventListener('popstate',()=>{const id=win.location.hash.slice(1);selected=owns(id)?id:initial;index();read();});
 return {paint};
}

const standalone=globalThis.document?.getElementById('aidebug-standalone');
if(standalone)mountMap(standalone).paint(JSON.parse(document.getElementById('aidebug-data').textContent));
