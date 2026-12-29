// AI-CHAIN: code.canvas -> core.rpc | View only the granted index and committed operations. No file contents or user commands.
import {fibrePath,cornerRatio} from '../../../../中枢/AIDEBUG/neural-space.mjs';
import {safeAvatarSource} from '../../../../中枢/UI/role-identity.mjs';
import {programIconShapes} from '../../Client/Desktop/ui/program-icons.mjs';
import {mountHaloInstrument,paintHaloState} from '../../Halo/official/instrument.mjs';

const dict=o=>Object.assign(Object.create(null),o);
const actions=dict({edit_file:'编辑文件',patch:'应用补丁',apply_patch:'应用补丁',proposal:'提请审阅',read_file:'读取文件',glob_files:'浏览目录',grep_search:'搜索内容',exec_command:'运行验证',survey:'扫描项目',find:'查找入口',impact:'影响分析',note:'记录依据',focus:'聚焦文件',verify:'版本核对',probe:'检索项目',ledger:'研究记录',expand:'复读文件',stale:'需要复查'});
const change=dict({add:'新增',create:'创建',move:'移动',rename:'重命名',delete:'删除',update:'修改'});
const who=id=>id==='workspace'?'Mira':'Aria';
const base=p=>p?.split('/').at(-1)||'';
const dir=p=>p?.includes('/')?p.slice(0,p.lastIndexOf('/')):'根目录';
const isTest=p=>/(^|\/)(?:tests?|spec)\/|\.(?:test|spec)\.|_test\./i.test(p);
const icons=dict({
 code:'M8 5 2 12l6 7m8-14 6 7-6 7M14 3l-4 18',
 test:'M8 3h8m-6 0v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M7 14h10',
 data:'M4 6c0-5 16-5 16 0S4 11 4 6zm0 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0',
 entry:'M7 4l13 8-13 8z',
 config:'M3 7h6m4 0h8M3 17h11m4 0h3M9 4v6h4V4zM14 14v6h4v-6z',
 docs:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5',
 map:'M4 5h5v5H4zM15 14h5v5h-5zM9 7h8v7M6 10v7h9',
 note:'M4 4h16v11l-5 5H4zM15 20v-5h5M8 9h8m-8 4h4',
 time:'M3 12a9 9 0 1 0 3-6L3 9m0-5v5h5m4-2v5l3 2',
 target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0m8-10v5m0 10v5M2 12h5m10 0h5M11 12h2',
 patch:'M3 7h7m-3.5-3.5v7M14 17h7M4 20 20 4',
 folder:'M3 5h7l2 3h9v12H3z',
 search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 6 6',
 check:'M4 12l5 5L20 6'
});
function kind(n){
 if(/\.(?:mdx?|markdown|pdf|docx)$/i.test(n.path))return 'docs';
 if(isTest(n.path))return 'test';
 if(/^(cli|main|index|app)\./i.test(base(n.path)))return 'entry';
 if(/(^|\/)(data|fixtures)\//i.test(n.path))return 'data';
 return n.kind==='config'?'config':'code';
}
const svgNS='http://www.w3.org/2000/svg';
export function receiptKey(s){return s?[s.role,s.receipt,s.path,s.action,s.at].join('|'):'';}
export function graphKey(nodes=[]){return nodes.map(n=>n.path).sort().join('\n');}
// Rank only the visible index. The same receipts can move the highlight
// without rearranging the map the reader is looking at.
// Match edges by endpoint paths. Core can reorder rows when receipts change.
function structure(data){
 const nodes=(data.nodes||[]).slice(0,48);
 const rows=nodes.map(n=>JSON.stringify([n.path,n.kind,n.imports,n.users,n.links])).sort();
 const edges=(data.edges||[]).map(([a,b])=>JSON.stringify([nodes[a]?.path,nodes[b]?.path])).sort();
 return JSON.stringify([rows,edges,data.activity,!!data.liveOnly,!!data.standby]);
}
function receiptTime(at){
 if(!at)return '';
 const when=new Date(at),today=new Date();
 if(!Number.isFinite(when.getTime()))return '';
 const part=n=>String(n).padStart(2,'0');
 if(when.toDateString()===today.toDateString())return part(when.getHours())+':'+part(when.getMinutes());
 return when.getFullYear()===today.getFullYear()?part(when.getMonth()+1)+'/'+part(when.getDate()):when.getFullYear()+'/'+part(when.getMonth()+1);
}
export function indexState(data){
 if(data.standby)return '等待关联';
 if(data.liveOnly)return data.snapshot?.working?'协作中':'本轮记录';
 const pending=data.pending||0,gaps=data.gaps||0;
 return [pending?'待索引 '+pending:'',gaps?'待复核 '+gaps:'',data.limited?'部分索引':''].filter(Boolean).join(' · ')||
  (data.files?'已索引':'暂无源码');
}
const weight=n=>(n.type==='test'?-5:0)+(n.imports&&n.users?8:0)+(n.links||0);
const compare=(a,b)=>weight(b)-weight(a)||a.path.localeCompare(b.path);
const palette=['#acccff','#a3e1d5','#cebcfb','#f3cb9f','#90d5eb','#f0b9d1','#c2ddb1','#b4bcf8','#c8d7e7'];
const written=s=>s.action==='patch'||s.action==='apply_patch'||s.action==='edit_file';
// Group by the granted path alone. Neither edge weights nor the latest
// receipt may move a file. Split large directories into balanced, named sets.
function directories(cards){
 const sorted=[...cards].sort((a,b)=>a.path.localeCompare(b.path,'zh-CN',{numeric:true}));
 const folders=new Map();
 for(const file of sorted){
  const name=dir(file.path);
  if(!folders.has(name))folders.set(name,[]);
  folders.get(name).push(file);
 }
 const groups=[];
 function place(name,list){
  const count=Math.ceil(list.length/8);
  for(let part=0;part<count;part++){
   const files=list.slice(Math.floor(part*list.length/count),Math.floor((part+1)*list.length/count));
   groups.push({name,files,lead:files[0],part:part+1,split:count>1,color:palette[groups.length%palette.length]});
  }
 }
 // Many one-file folders would waste almost the entire viewport. Partition
 // the sorted paths at their shared root, preserving full paths in inspection.
 if(folders.size>10)place('根目录',sorted);
 else for(const [name,list] of folders)place(name,list);
 return groups;
}
export function mapLayout(nodes=[],edges=[],{portrait=false,activity=[]}={}){
 const cards=nodes.slice(0,48).map(n=>({...n,type:kind(n)}));
 const links=edges.flatMap(([a,b])=>Number.isInteger(a)&&Number.isInteger(b)&&cards[a]&&cards[b]&&a!==b?[{from:cards[a],to:cards[b]}]:[]);
 const groups=cards.length>9?directories(cards):[];
 const clustered=groups.length>0;
 const items=clustered?groups:[...cards].sort((a,b)=>a.path.localeCompare(b.path));
 const cols=portrait?2:Math.min(4,Math.max(3,Math.ceil(items.length/2)));
 const dx=clustered?1010:portrait?645:512,dy=clustered?554:230;
 const upper=portrait&&items.length>=4?Math.floor(items.length/4)*2:Math.floor(items.length/2);
 const above=Math.ceil(upper/cols),below=Math.ceil((items.length-upper)/cols);
 const width=Math.max(clustered?2020:portrait?1450:1480,Math.min(cols,items.length-upper)*dx);
 const gap=clustered?240:portrait?244:232;
 function band(list,sign){
  const rows=Math.ceil(list.length/cols);
  for(let i=0;i<rows;i++){
   const row=list.slice(Math.floor(i*list.length/rows),Math.floor((i+1)*list.length/rows));
   for(const [j,g] of row.entries()){
    g.x=(j-(row.length-1)/2)*dx;
    g.y=sign*(gap+(i+.5)*dy)+(clustered?62:28);
    if(!clustered)continue;
    const count=g.files.length;
    for(const [k,file] of g.files.entries()){
     const theta=(count===2?0:-.5)*Math.PI+k*Math.PI*2/count;
     file.group=g;
     file.x=g.x+Math.round(Math.cos(theta)*278);
     file.y=g.y+Math.round(Math.sin(theta)*178);
    }
   }
  }
 }
 band(items.slice(0,upper),-1);band(items.slice(upper),1);
 const bounds={left:-width/2,right:width/2,top:-above*dy-gap,bottom:below*dy+gap+(clustered?128:75)};
 // New files have no index edges. Keep their strip outside the stable
 // directory layout so an incoming edit cannot displace a source node.
 const perRow=portrait?2:Math.min(5,Math.floor(width/370));
 for(const [i,path] of activity.entries()){
  const n=Math.min(perRow,activity.length-Math.floor(i/perRow)*perRow);
  cards.push({path,activity:true,type:kind({path}),x:(i%perRow-(n-1)/2)*width/perRow,
    y:bounds.bottom+90+Math.floor(i/perRow)*230});
 }
 bounds.bottom+=Math.ceil(activity.length/perRow)*230;
 const positions=new Map(cards.map(n=>[n.path,[n.x,n.y]]));
 return {cards,links,groups,positions,bounds};
}
function fibre(a,b,straight=false,append=false){
 const [start,c,d,end]=fibrePath(a,b,straight);
 return (append?'':'M'+[start.x,start.y].join(' '))+' C'+[c.x,c.y,d.x,d.y,end.x,end.y].join(' ');
}
const sections=dict({request:'需求',decision:'约定',criteria:'验收',investigation:'调查',delivery:'交付',review:'复核'});
const labels=dict({entry:'入口',test:'测试',code:'源码',config:'配置',data:'数据',docs:'文档'});
const fullReceiptTime=at=>{if(!at)return '';const d=new Date(at);return Number.isFinite(d.getTime())?d.toLocaleString('zh-CN',{hour12:false}):'';};
const shorten=(s,n=32)=>[...String(s||'')].length>n?[...String(s)].slice(0,n-1).join('')+'…':String(s||'');
export function inspectMap(model,key){
 const {data,cards,groups,links}=model;
 const steps=data.steps||[],notes=data.notes||[],agreement=data.agreement||[];
 const role=key.startsWith('role:')?key.slice(5):'';
 const file=key.startsWith('file:')?cards.find(c=>c.path===key.slice(5)):null;
 const folder=key.startsWith('folder:')?groups.find(g=>g.lead.path===key.slice(7)):null;
 if(!file&&!folder&&key!=='project'&&!['workspace','executor'].includes(role))return null;
 const members=folder?.files||[file].filter(Boolean),paths=new Set(members.map(c=>c.path));
 const matches=(actor,path)=>role?actor===role:paths.size?paths.has(path):true;
 const ops=steps.filter(s=>matches(s.role,s.path));
 const memos=notes.filter(n=>matches(n.author,n.path));
 const person=data.snapshot?.actors.find(a=>a.role===role);
 const name=file?base(file.path):folder?(folder.split?folder.name+' · '+folder.part:folder.name):role?person?.name||who(role):data.name||'项目地图';
 const accent=file?.group?.color||folder?.color||(role==='workspace'?'#9ce4cd':'#aacfff');
 const moments=[],blocks=[];
 const metric=(label,value,icon='task')=>moments.push({id:label,label,value:String(value),icon,tone:'quiet'});
 const block=(title,rows)=>{if(rows.length)blocks.push({title,rows});};
 const last=ops[0],digest=s=>[actions[s.action]||'项目操作',written(s)?[change[s.change],
  Number.isSafeInteger(s.added)&&'+'+s.added,Number.isSafeInteger(s.removed)&&'−'+s.removed,s.hunks&&s.hunks+' 处'].filter(Boolean).join(' '):
  s.action==='probe'?(s.count?'命中 '+s.count+' 个文件':'未命中'):''].filter(Boolean).join(' ');
 if(file){
  if(file.activity)metric('来源','近期活动 · 未列入当前图谱');
  else metric('引用关系',(file.imports||0)+' 依赖 · '+(file.users||0)+' 引用','service');
  if(last)metric(who(last.role),digest(last),'team');
  else metric('位置',shorten(dir(file.path)));
 }else if(folder){
  metric('图中成员',members.length+' 个文件','service');
  metric('核心文件',base(folder.lead.path));
 }else if(role){
  metric('职责',role==='workspace'?'统筹项目 · 独立复核':'执行修改 · 运行验证','team');
  metric('最近动作',person?.active?person.current:last?digest(last):person?.detail||'暂无回执');
  const receipts=new Set(ops.map(step=>step.receipt||receiptKey(step))).size;
  metric('操作记录',[person?.total&&person.total+' 次调用',receipts+' 条项目回执'].filter(Boolean).join(' · '));

 }else if(data.liveOnly){
  metric('协作状态',data.snapshot.title);
  metric('工具调用',data.snapshot.callCount+' 次');
 }else{
  metric('项目结构',(data.files||0)+' 文件 · '+(data.links||0)+' 依赖','service');
  metric('项目约定',(data.documents||0)+' 文档 · '+agreement.length+' 项记录');
  if(data.gaps||data.pending)metric('待核对',(data.gaps||0)+' 缺口 · '+(data.pending||0)+' 待索引');
 }
 if(file)block('位置',[[labels[file.type]||'文件',file.path]]);
 if(!file&&!folder){
  block('项目共识',agreement.map(r=>[sections[r.section]||'记录',r.text,r.needs_recheck?'有新要求，待复核':'']));
  block('项目文档',(data.docs||[]).map(path=>['文档',path]));
  if(!data.liveOnly&&role!=='executor'){
   const counts=[['图中显示',cards.filter(n=>!n.activity).length+' / '+(data.files||0)+' 个文件'],['索引状态',indexState(data)]];
   if(data.activity?.length)counts.push(['索引图外活动',data.activity.length+' 个文件']);
   for(const [k,label] of [['listed','已列条目'],['skipped','跳过'],['unread','不可读'],['stale','已失效']]){
    if(data[k]>0)counts.push([label,String(data[k])]);
   }
   block('覆盖范围',counts);
  }
 }
 if(person?.changes)block('改动回执',[[person.name,person.changes]]);
 const calls=data.snapshot?.entries.filter(e=>e.kind==='call'&&matches(e.role,e.path))||[];
 block('本轮操作',calls.map(e=>[who(e.role),[e.action,e.status].join(' · '),
  [e.meta,e.path,fullReceiptTime(e.at)].filter(Boolean).join('  ')]));
 block('观察依据',memos.map(n=>[who(n.author),n.text,file?'':n.path]));
 block('最近回执',ops.map(s=>[who(s.role),digest(s)+(s.line?' · L'+s.line:''),
  [!file&&s.path,fullReceiptTime(s.at),s.receipt&&'#'+s.receipt.slice(0,8)].filter(Boolean).join('  ')]));
 if(folder)block('目录成员',members.map(c=>[labels[c.type]||'文件',c.path]));
 if(file||folder){
  const related=out=>[...new Set(links.flatMap(({from,to})=>{
   const [a,b]=out?[from,to]:[to,from];
   return paths.has(a.path)&&!paths.has(b.path)?[b.path]:[];
  }))].map(path=>[out?'依赖':'引用',path]);
  block('图中依赖',related(true));block('图中引用者',related(false));
 }
 return {id:key,name,accent,moments,blocks,type:folder?'bank':'',sites:folder?paths:undefined,
  incoming:file?.users||0,outgoing:file?.imports||0,file:file||undefined};
}

export function portraitMap(world){
 return world.clientWidth>0&&world.clientWidth<640&&world.clientHeight>world.clientWidth*1.2;
}
function shortFile(name,limit=21){
 const chars=Array.from(name);
 return chars.length<=limit?name:chars.slice(0,limit-10).join('')+'…'+chars.slice(-9).join('');
}
// Compose one world in fit-size pixels. Incoming work changes text and
// highlights only. Project membership or viewport size can change positions.
export function layoutWorkspace(layout,w,h){
 const {cards,groups,links,positions,bounds}=layout;
 const compact=w<765,short=h<550;
 const width=Math.max(282,w),height=Math.max(410,h);
 const lane=compact?(width-22)/2:Math.min(342,Math.max(188,Math.floor(width*.226)));
 const x=compact?(width+10)/4:width/2-lane/2-7;
 const middle=compact?width-8:width-2*lane-62;
 const origin=compact?27:Math.min(110,Math.max(65,Math.round(height*.137)));
 const items=groups.length?[...groups,...cards.filter(c=>c.activity)]:[...cards];
 const dense=groups.length>0||items.length>9;
 const columns=items.length<2?1:Math.min(compact?4:3,Math.max(2,Math.floor(middle/(compact?112:124))));
 // Prefer actual importers above dependencies. A cycle has no forced order.
 // Stable paths are also the tie-breaker for disconnected files.
 const rank=new Map(),inbound=new Map(),outbound=new Map();
 for(const {from,to} of links){
  inbound.set(to,(inbound.get(to)||0)+1);
  if(!outbound.has(from))outbound.set(from,[]);
  outbound.get(from).push(to);
 }
 const queue=cards.filter(c=>!inbound.get(c));
 for(const node of queue){
  for(const next of outbound.get(node)||[]){
   rank.set(next,Math.max(rank.get(next)||0,(rank.get(node)||0)+1));
   inbound.set(next,inbound.get(next)-1);
   if(!inbound.get(next))queue.push(next);
  }
 }
 if(!groups.length)items.sort((a,b)=>Number(!!a.activity)-Number(!!b.activity)||
  (rank.get(a)||0)-(rank.get(b)||0)||(outbound.get(b)?.length||0)-(outbound.get(a)?.length||0)||a.path.localeCompare(b.path));
 const rows=Math.max(1,Math.ceil(items.length/columns));
 const extent=compact?Math.min(212,Math.max(132,Math.floor(height*.275))):Math.max(125,height-origin-224);
 const pitch=Math.min(extent/rows,compact?71:146);
 const first=compact?41:Math.max(113,Math.round(height*.17));
 const summary=compact?first+pitch*rows+6:height-origin-94;
 const actorY=compact?summary+(short?87:114):0;
 const feedY=actorY+(compact?42:short?110:139);
 const perColumn=middle/columns;
 for(let i=0;i<rows;i++){
  const row=items.slice(i*columns,(i+1)*columns);
  for(const [j,item] of row.entries()){
   item.x=(j-(row.length-1)/2)*perColumn;
   item.y=first+(i+.38)*pitch;
   if(!item.files)continue;
   // Each folder retains the member objects referenced by actual graph links.
   for(const [k,file] of item.files.entries()){
    const angle=(k+.5)*2*Math.PI/item.files.length;
    file.group=item;
    file.x=item.x+Math.cos(angle)*perColumn*.355;
    file.y=item.y+Math.sin(angle)*pitch*.37;
   }
  }
 }
 for(const c of cards)positions.set(c.path,[c.x,c.y]);
 Object.assign(bounds,{left:-width/2,right:width/2,top:-origin,bottom:height-origin});
 return {width,height,lane,x,middle,origin,actorY,feedY,summary,columns,compact,short,dense,pitch,perColumn};
}
export function paintMap(world,data,prior={},holdLayout=false){
 if(!data?.liveOnly&&(!data?.connected||!(data.snapshot||data.files||data.pending||data.steps?.length||data.documents))){
  world.replaceChildren();return null;
 }
 const portrait=portraitMap(world);
 const sceneSize=data.snapshot&&!data.standby&&world.clientWidth&&world.clientHeight?
  [Math.round(world.clientWidth-2*Math.max(12,Math.min(40,world.clientWidth*.022))),world.clientHeight-32]:null;
 const size=holdLayout&&prior.scene&&sceneSize?[prior.scene.width,prior.scene.height]:sceneSize;
 const shape=structure(data)+portrait+'|'+size;
 if(prior.shape===shape&&prior.update){
  prior.update(data);
  return prior;
 }
 const doc=world.ownerDocument,frame=doc.createDocumentFragment();
 const el=(host,tag,cls,text)=>{
  const node=doc.createElement(tag);node.className=cls;
  if(text!=null)node.textContent=text;
  host.append(node);return node;
 };
 function icon(host,key){
  const i=el(host,'span','map-symbol');i.setAttribute('aria-hidden','true');
  i.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(icons[key]||icons.code)+'"/></svg>';
 }
 function svg(host,tag,attrs={}){
  const node=doc.createElementNS(svgNS,tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
  host.append(node);return node;
 }
 const layout=mapLayout(data.nodes,data.edges,{portrait,activity:data.activity});
 const scene=size?layoutWorkspace(layout,...size):null;
 const {cards,links,groups}=layout,clustered=groups.length>0;
 const key=graphKey(cards),same=key===prior.key&&prior.portrait===portrait&&scene?.width===prior.scene?.width&&scene?.height===prior.scene?.height&&!!data.standby===!!prior.data?.standby;
 const byPath=new Map(cards.map(c=>[c.path,c]));
 const primary=[...cards].sort(compare)[0];
 const stage=el(frame,'div','map-stage'),graph=el(stage,'div','map-network');
 const targets=new Map();
 function inspect(node,key,name){
  node.dataset.node=key;node.dataset.inspect=key;node.tabIndex=0;
  node.setAttribute('role','group');node.setAttribute('aria-expanded','false');
  node.setAttribute('aria-label',name);
  targets.set(key,node);
 }
 // Project, observer and worker live in the same coordinate system as files.
 // Neither a resize nor a new receipt creates a fixed header.
 const cx=0,cy=0,xSpace=scene?.x??(layout.bounds.right-layout.bounds.left)*(portrait ? .32 : .265);
 if(scene){
  graph.dataset.band='true';graph.dataset.scene=scene.compact?'stack':'wide';
  graph.toggleAttribute('data-short',scene.short);
  graph.toggleAttribute('data-dense',scene.dense);
  graph.toggleAttribute('data-packed',scene.pitch<(scene.compact?54:87));
  graph.style.setProperty('--label-span',Math.max(42,scene.perColumn-14)+'px');
  graph.style.setProperty('--stream-width',scene.lane+'px');
 }
 if(data.standby)graph.dataset.standby='true';
 if(portrait)graph.dataset.portrait='true';
 if(clustered)graph.dataset.clustered='true';
 graph.style.setProperty?.('--corner',(cornerRatio({region:true})*50)+'%');
 graph.style.setProperty?.('--heart',(cornerRatio({heart:true})*50)+'%');
 const info=at('div','map-project',{x:cx,y:cy});
 inspect(info,'project',data.name||'项目地图');
 const top=el(info,'div','map-name');
 if(data.standby){
  const mark=el(top,'span','map-link-mark');
  mark.setAttribute('aria-hidden','true');
  const glyph=svg(mark,'svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
   'stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round',focusable:'false'});
  glyph.innerHTML=programIconShapes.link;
 }else icon(top,'map');
 const title=el(top,'h2','flow-project');
 const live=el(top,'span','map-live');el(live,'i','map-led');
 const status=el(live,'span','');
 const meta=el(info,'div','map-meta');
 meta.hidden=!!data.liveOnly;
 const totals=['文件','依赖','文档'].map(label=>{
  const item=el(meta,'span',''),value=el(item,'b','');el(item,'small','',label);return value;
 });
 const scroll=el(graph,'div','map-side');
 scroll.setAttribute('aria-label','最近协作');
 const roles=[];
 for(const role of ['workspace','executor']){
  const sign=role==='workspace'?-1:1,x=cx+sign*xSpace,y=scene?.actorY??cy;
  const row=el(scroll,'section','map-step');
  row.style.left=x+'px';row.style.top=y+'px';
  const label=who(role)+(sign<0?' · 观察与复核':' · 执行与验证');
  inspect(row,'role:'+role,label);row.dataset.author=role;
  const ring=el(row,'div','map-halo');
  if(ring.insertAdjacentHTML){
   ring.dataset.haloLive='false';
   mountHaloInstrument(ring);
  }
  const face=el(row,'div','map-agent');icon(face,sign<0?'target':'code');
  const line=el(row,'div','map-action'),what=el(line,'div','map-who');
  const whoName=el(what,'b','',who(role));
  el(what,'small','map-duty',sign<0?'观察与复核':'执行与验证');
  const state=el(what,'span','map-phase');
  const name=el(line,'strong','map-stage-label');
  const detail=el(line,'div','map-op'),action=el(detail,'span',''),delta=el(detail,'span','map-diff');
  const progress=el(line,'div','map-progress');
  roles.push({x,y,role,row,ring,face,whoName,name,state,action,delta,label,progress,avatarSrc:''});
 }
 const plane=svg(graph,'svg',{'aria-hidden':'true',width:1,height:1});
 function branch(a,b,kind,color){
  return svg(plane,'path',{d:fibre(a,b,true),class:'map-branch '+kind,stroke:color,'vector-effect':'non-scaling-stroke'});
 }
 const hub={x:cx,y:cy};
 // Follow a new receipt once, in world coordinates. Never replay history
 // on initial load, idle polling, focus changes or camera movement.
 const flow=svg(plane,'path',{class:'map-receipt',pathLength:100,'vector-effect':'non-scaling-stroke'});
 let visibleReceipt='';
 function showReceipt(step){
  const id=receiptKey(step);
  if(visibleReceipt===id)return;
  visibleReceipt=id;
  const actor=step&&roles.find(r=>r.role===step.role);
  const file=step&&byPath.get(step.path);
  // Receipt paths join only the actor and the file named by this receipt.
  flow.setAttribute('d',actor&&file?activityRoute(actor,file):'');
  flow.setAttribute('stroke',actor?.role==='workspace'?'#92ebcd':'#99ceff');
  if(typeof flow.animate!=='function')return;
  for(const animation of flow.getAnimations())animation.cancel();
  if(!actor||!file)return;
  flow.animate([{strokeDashoffset:13,opacity:0},{opacity:.95,offset:.17},
    {opacity:.9,offset:.69},{strokeDashoffset:-100,opacity:0}],{duration:640,easing:'ease-out'});
 }

 function activityRoute(actor,file){
  const side=actor.x<0?-1:1;
  const start=actor.x-side*(scene?.short?30:46);
  const x=file.x+side*(scene?.dense?8:scene?.compact?12:19);
  // On a phone the summary sits between people and files. End the
  // arrival in the file's own row, clear of both the summary and labels.
  if(scene?.compact)return 'M'+(x+side*34)+' '+file.y+' H'+x;
  if(!scene)return 'M'+start+' '+actor.y+' C'+(start*.65)+' '+actor.y+' '+(x+side*50)+' '+file.y+' '+x+' '+file.y;
  // Route through the margin and then the gap above the destination.
  // A diagonal here can run through a different file and imply a handoff.
  const gutter=side*(scene.middle/2+8),radius=scene.dense?7:scene.short?12:21;
  const across=file.y-radius-16;
  return 'M'+start+' '+actor.y+' Q'+gutter+' '+actor.y+' '+gutter+' '+(actor.y+38)+
   ' V'+(across-18)+' Q'+gutter+' '+across+' '+(gutter-side*18)+' '+across+
   ' H'+(file.x+side*14)+' Q'+file.x+' '+across+' '+file.x+' '+(file.y-radius);
 }
 for(const actor of roles){
  const color=actor.role==='workspace'?'#8ae6c3':'#9ecbff';
  actor.branch=branch(hub,actor,actor.role,color);
  actor.transit=svg(plane,'path',{class:'map-transit '+actor.role,'vector-effect':'non-scaling-stroke',pathLength:100});
 }
 // A structural line denotes indexed membership. Imports below are separate
 // directed edges. Do not assign a dependency to a newly observed file.
 const children=new Set(links.map(l=>l.to));
 const heads=clustered?groups:cards.filter(c=>!c.activity&&!children.has(c));
 for(const item of heads){
  const start={x:0,y:scene?.compact?24:100};
  const end={x:item.x,y:item.y-(scene?.dense?12:scene?.compact?11:21)};
  const bend=(end.y-start.y)*.48+start.y;
  let d='M0 '+start.y+' C0 '+bend+' '+end.x+' '+bend+' '+end.x+' '+end.y;
  if(scene&&!scene.dense&&item.y>Math.min(...heads.map(n=>n.y))){
   const side=Math.sign(item.x)||1;
   const channel=side*(Math.floor(Math.abs(item.x)/scene.perColumn)+(scene.columns%2 ? .5 : 1))*scene.perColumn;
   const shoulder=Math.min(start.y+26,end.y-18);
   d='M0 '+start.y+' C0 '+shoulder+' '+channel+' '+start.y+' '+channel+' '+(shoulder+14)+
    ' V'+(end.y-16)+' Q'+channel+' '+end.y+' '+(channel-12*side)+' '+end.y+' L'+(end.x+side*14)+' '+(item.y-12);
  }
  svg(plane,'path',{d,
   class:'map-branch structure',stroke:item.color||'#aacfff','vector-effect':'non-scaling-stroke'});
 }
 const defs=svg(plane,'defs');
 for(const type of ['regular','near','lit']){
  const marker=svg(defs,'marker',{id:'code-arrow-'+type,viewBox:'0 0 8 8',refX:6,refY:4,markerWidth:6,markerHeight:6,orient:'auto'});
  svg(marker,'path',{d:'M1 1 7 4 1 7 3 4Z',class:'map-arrow-'+type});
 }
 // Keep arrows distinct from membership. Run cross-row imports through
 // the gap between columns, away from the file caption.
 const wires=[];
 for(const {from,to} of links){
  const side=from.x>to.x?-1:1;
  const radius=scene?.dense?6:scene?.compact?12:22;
  const line=from.y===to.y;
  const above=from.y<to.y;
  const edgeX=from.x+side*radius,edgeY=to.y+(above?-radius:radius);
  const elbow=from.x+side*(scene?.perColumn||0)*.43;
  const d=!scene?fibre(from,to):line?
   'M'+edgeX+' '+from.y+' Q'+((from.x+to.x)/2)+' '+(from.y-Math.min(48,Math.abs(from.x-to.x)*.19))+' '+(to.x-side*radius)+' '+to.y:
   'M'+edgeX+' '+from.y+' Q'+elbow+' '+from.y+' '+elbow+' '+(from.y+(above?17:-17))+
   ' C'+elbow+' '+(from.y*.3+edgeY*.7)+' '+to.x+' '+(edgeY+(above?-30:30))+' '+to.x+' '+edgeY;
  const layer=svg(plane,'g',{class:'map-direct'});
  const path=svg(layer,'path',{d,class:'map-edge regular','marker-end':'url(#code-arrow-regular)','vector-effect':'non-scaling-stroke'});
  wires.push({layer,path,ends:new Set([from.path,to.path]),type:'regular'});
 }
 function at(tag,cls,n){
  const eln=el(graph,tag,cls);eln.style.left=n.x+'px';eln.style.top=n.y+'px';
  return eln;
 }
 const regions=new Map();
 for(const g of groups){
  const region=at('section','map-region',g);
  regions.set(g,region);
  region.style.setProperty?.('--tint',g.color);
  for(const file of g.files)branch(g,file,'member',g.color);
  const label=el(region,'div','map-folder');
  icon(label,'folder');
  const folderName=g.name+(g.split?' · '+g.part:'');
  el(label,'strong','',folderName);
  el(label,'small','',g.files.length+' 个文件');
  inspect(label,'folder:'+g.lead.path,folderName+' · '+g.files.length+' 个文件');
 }
 const elements=new Map(),rows=new Map();
 const names=new Map();
 for(const {path} of cards)names.set(base(path),(names.get(base(path))||0)+1);
 for(const n of cards){
  const node=at('div','map-file',n);
  node.dataset.file=n.path;node.dataset.kind=n.type;
  if(!n.group&&n.y<0)node.dataset.upper='true';
  if(n.group){
   const g=n.group;
   node.style.setProperty?.('--tint',g.color);
   if(n.y<g.y)node.dataset.above='true';
  }
  const badge=el(node,'div','map-kind');icon(badge,n.type);
  const label=el(node,'div','map-label');
  el(label,'strong','',base(n.path));
  if(names.get(base(n.path))>1)el(label,'small','map-dir',dir(n.path));
  const delta=el(label,'div','map-delta'),people=el(node,'div','map-people');
  if(n.activity)node.dataset.activity='true';
  const observation=el(label,'small','map-evidence');
  inspect(node,'file:'+n.path,n.path+(n.activity?'，近期活动':'，依赖 '+(n.imports||0)+'，被引用 '+(n.users||0)));
  const verified=el(badge,'span','map-checks');
  verified.setAttribute('aria-hidden','true');
  rows.set(n,{node,delta,people,observation,verified,description:node.getAttribute?.('aria-label')||n.path});elements.set(n.path,node);
 }
 let empty;
 if(!cards.length&&!data.liveOnly){
  const quiet=el(graph,'div','map-quiet');
  icon(quiet,'docs');empty=el(quiet,'span','');
 }
 let tracked;
 function trace(path){
  const target=elements.has(path)?path:'';
  if(target===tracked)return;
  tracked=target;
  const connected=new Set([target]);
  for(const {from,to} of links){
   if(from.path===target)connected.add(to.path);
   if(to.path===target)connected.add(from.path);
  }
  graph.toggleAttribute('data-tracing',!!target);
  for(const w of wires){
   const hit=!!target&&w.ends.has(target);
   w.layer.classList.toggle('trace',hit);

  }
  for(const [p,n] of elements){
   n.toggleAttribute('data-tracked',target===p);
   n.toggleAttribute('data-neighbour',connected.has(p));
  }
 }
 function detail(scale){
  if(scene){
   graph.dataset.level=scene.dense&&scale<1.52?'overview':'detail';
   graph.dataset.density=scene.compact?'tight':'roomy';
   graph.style.setProperty('--actor-size',1);
   graph.style.setProperty('--file-size',1);
   graph.style.setProperty('--dot-size',1);
   graph.style.setProperty('--folder-size',1);
   return;
  }
  const level=clustered?(scale<.55?'overview':'detail'):scale<.56?'compact':'normal';
  if(graph.dataset.level!==level)graph.dataset.level=level;
  const zoom=1/Math.max(.045,scale);
  // Both glyphs and captions keep their screen size until the available
  // space runs out. A small overview retains every real file as a target.
  const size=(key,limit)=>graph.style.setProperty?.(key,Math.max(.72,Math.min(limit,zoom)).toFixed(3));
  const lane=xSpace*scale;
  const tight=!data.standby&&(lane<195||scale<(clustered ? .27 : .355));
  graph.toggleAttribute?.('data-small',tight&&(lane<136||scale<.265));
  graph.dataset.density=tight?'tight':'roomy';
  // Fit is often below 30% when a document or a new edit joins the board.
  // Preserve the face, name and state in screen pixels before other details.
  const width=data.standby?120:tight?110:176;
  size('--actor-size',xSpace/width);
  size('--file-size',1);
  size('--dot-size',3.35);
  size('--folder-size',clustered?4.1:2.85);
 }
 function setLive(live,snapshot){
  const targets=new Set();
  const busy=Boolean(live?.working);
  const phaseLabel={thinking:'思考构思中',reasoning:'思考构思中',body:'整理交付中',tool:'执行工具中',waiting:'准备开工',queued:'准备开工',running:'正在执行'}[String(live?.executorPhase||'').toLowerCase()]||'执行中';
  for(const actor of roles){
   const isExec=actor.role==='executor';
   const active=Boolean(busy&&(isExec?live.executor:live.observer));
   if(typeof actor.row.toggleAttribute==='function')actor.row.toggleAttribute('data-busy',active);
   const person=snapshot?.actors.find(a=>a.role===actor.role);
   const displayName=person?.name||who(actor.role);
   text(actor.whoName,displayName);
   const safeSrc=safeAvatarSource(person?.avatar||(isExec?live?.executorAvatar:live?.observerAvatar));
   if(safeSrc!==actor.avatarSrc){
    actor.avatarSrc=safeSrc;
    actor.face.replaceChildren();
    if(safeSrc){
     const img=doc.createElement('img');
     img.className='map-agent-avatar';img.src=safeSrc;img.alt='';
     img.onerror=()=>{if(actor.avatarSrc===safeSrc){actor.avatarSrc='';delete actor.face.dataset.hasAvatar;actor.face.replaceChildren();icon(actor.face,isExec?'code':'target');}};
     actor.face.append(img);
     actor.face.dataset.hasAvatar='true';
    }else{
     delete actor.face.dataset.hasAvatar;
     icon(actor.face,isExec?'code':'target');
    }
   }
   const nextPhase=active?(person?.phase||(isExec?phaseLabel:'观察复核中')):(actor.state.dataset.at||'');
   actor.row.toggleAttribute?.('data-waiting',!!person?.waiting);
   actor.row.toggleAttribute?.('data-ready',!!person?.ready);
   if(actor.ring.querySelector){
    const phase=isExec?live?.executorPhase:live?.observerPhase;
    actor.ring.dataset.haloLive=String(active&&!person?.waiting);
    const animation=!active?'idle':phase==='waiting_user'?'waiting_user':person?.waiting?'waiting':
     ['tool','body','error','waiting','queued'].includes(phase)?phase:'thinking';
    paintHaloState(actor.ring,animation,'generic',{reduced:doc.hidden||doc.body?.dataset?.visible==='false'||
     doc.body?.classList?.contains('reduce-motion')||doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches});
   }
   text(actor.state,nextPhase);
   text(actor.action,actor.operation);
   actor.branch.classList?.toggle('live-active',active&&!person?.waiting);

   // A call with no target must never light a previous turn's file.
   const path=active&&!person?.waiting&&(person?.target||(!person&&isExec&&live.executorFile));
   const file=typeof path==='string'&&byPath.get(path.replace(/^\.\//,''));
   if(file)targets.add(file.path);
   if(active){
    const task=person?.current||nextPhase;
    text(actor.name,task);
    actor.name.title=file?.path||task;
    if(file)actor.row.dataset.file=file.path;else delete actor.row.dataset.file;
    text(actor.action,file?shortFile(base(file.path)):person?.detail||'');
    if(actor.state.textContent===actor.name.textContent||actor.state.textContent===task)text(actor.state,'');
    if(actor.action.textContent===actor.name.textContent)text(actor.action,'');
    actor.row.setAttribute('aria-label',[displayName,isExec?'执行与验证':'观察与复核',task,file?.path].filter(Boolean).join('，'));
    actor.delta.hidden=true;
   }else actor.delta.hidden=false;
   const route=file?activityRoute(actor,file):'';
   if(actor.route!==route){
    actor.route=route;
    actor.transit.setAttribute('d',route);
   }
   actor.transit.classList?.toggle('live-active',!!route);
  }
  for(const [p,node] of elements)node.toggleAttribute?.('data-live-target',targets.has(p));
 }
 const feedTop=scene?.feedY??layout.bounds.bottom;
 const model={...layout,key,shape,same,scene,stage,graph,wires,elements,scroll,status,detail,trace,targets,update,portrait,showReceipt,setLive,feedTop};
 function text(node,value){if(node.textContent!==String(value))node.textContent=value;}
 function mark(node,name,on){
  if(on&&node.dataset[name]!=='true')node.dataset[name]='true';
  else if(!on&&node.dataset[name]!==undefined)delete node.dataset[name];
 }
 function changes(node,step,full){
  node.replaceChildren();
  if(!step)return;
  if(full)el(node,'span','',[written(step)?change[step.change]||'修改':actions[step.action],step.line&&'L'+step.line].filter(Boolean).join(' '));
  if(!written(step))return;
  if(step.added)el(node,'b','map-add','+'+step.added);
  if(step.removed)el(node,'b','map-remove','−'+step.removed);
 }
 function update(next){
  if(model.data)model.same=true;
  const steps=next.steps||[],notes=next.notes||[],actors=new Map();
  const focus=byPath.get(next.focus)||byPath.get(steps[0]?.path)||primary;
  model.data=next;model.latest=steps[0];model.focus=focus;
  text(title,next.name||'项目地图');title.title=title.textContent;text(status,next.standby?'':indexState(next));
  info.setAttribute('aria-label',next.standby?title.textContent:[title.textContent,status.textContent].join('，'));
  [next.files??cards.filter(c=>!c.activity).length,next.links??links.length,next.documents].forEach((n,i)=>{
   text(totals[i],n||0);
   if(totals[i].parentNode)totals[i].parentNode.hidden=i!==0&&!n;
  });
  // A proposal receipt records submission, not approval or a successful write.
  mark(info,'proposal',steps[0]?.action==='proposal');
  mark(info,'review',next.gaps>0);mark(info,'pending',next.pending>0);
  if(empty)text(empty,next.pending?'正在梳理 '+next.pending+' 个文件':next.documents?next.documents+' 份项目文档':'尚无可索引的源码');
  for(const actor of roles){
   const {role,row,name,action,delta,label,state}=actor;
   const step=steps.find(s=>s.role===role),note=notes.find(n=>n.author===role);
   // A project-wide action must never borrow the path of an unrelated note.
   const file=step?step.path:note?.path;
   row.dataset.receipt=receiptKey(step);
   mark(row,'proposal',step?.action==='proposal');
   const at=receiptTime(step?.at);state.dataset.at=at;
   const person=next.snapshot?.actors.find(a=>a.role===role);
   const call=!step&&!note&&person?.latestCall;
   const operation=step?actions[step.action]||'项目操作':note?'记录依据':call?call.status:'';
   const path=file&&file!=='.'?base(file.replace(/\/$/,''))+(step?.directory?'/':''):step?(step.action==='probe'?'未命中':'项目结构'):call?call.action:role==='workspace'?'等待任务':'等待派工';
   actor.operation=operation;
   const recorded=notes.filter(n=>n.author===role).length;
   const coverage=next.liveOnly?'':[next.files&&next.files+' 已索引',next.pending&&next.pending+' 待索引',
    recorded&&recorded+' 依据',next.agreement?.length&&next.agreement.length+' 共识'].filter(Boolean).join(' · ');
   const failedCount=person?.failures||0;
   text(actor.progress,role==='workspace'?coverage:[person?.changes,failedCount?failedCount+' 步未通过':''].filter(Boolean).join(' · '));
   text(name,shortFile(path,20)+(step?.line?'  L'+step.line:''));name.title=file||path;text(action,operation);
   if(!row.hasAttribute?.('data-busy'))text(state,at);
   if(actor.edit!==row.dataset.receipt){
    actor.edit=row.dataset.receipt;changes(delta,step,false);
   }
   row.setAttribute('aria-label',[label,operation,file||path,step?.line&&'第 '+step.line+' 行',at].filter(Boolean).join('，'));
   if(!file){delete row.dataset.file;continue;}
   row.dataset.file=file;
   if(!actors.has(file))actors.set(file,[]);
   actors.get(file).push(role);
  }
  for(const [n,row] of rows){
   const {node,people,delta,observation,verified}=row;
   const proof=next.snapshot?.proofs?.find(p=>p.path===n.path);
   const checks=proof?next.snapshot.actors.filter(person=>person.checked.includes(n.path)):[];
   const caption=proof?proof.names.join('、')+' 已核验版本'+(proof.version?' #'+proof.version:''):'';
   if(row.caption!==caption){
    row.caption=caption;verified.replaceChildren();
    for(const person of checks)el(verified,'i','').dataset.role=person.role;
    node.setAttribute('aria-label',[row.description,caption].filter(Boolean).join('，'));
   }
   mark(node,'focus',n===focus);
   const names=actors.get(n.path)||[],id=names.join(' ');
   if((node.dataset.actors||'')!==id){
    people.replaceChildren();
    if(id)node.dataset.actors=id;else delete node.dataset.actors;
    for(const role of names)el(people,'span','',who(role)).dataset.author=role;
    mark(node,'engaged',!!id);
   }
   const related=steps.filter(s=>s.path===n.path);
   const edit=related.find(s=>written(s));
   const memo=notes.filter(s=>s.path===n.path&&s.author==='workspace').length;
   const watched=memo||related.some(s=>s.role==='workspace'&&!written(s)&&s.action!=='proposal');
   const shared=!!watched&&related.some(s=>s.role==='executor'&&written(s));
   const review=related.find(s=>written(s)||['proposal','stale'].includes(s.action));
   mark(node,'shared',shared);mark(node,'evidence',!!memo);
   text(observation,[n.activity&&!memo&&'近期活动',shared&&!memo&&'观察 · 修改',memo&&memo+' 条复核依据',
     review&&review!==edit&&actions[review.action]].filter(Boolean).join('  '));
   const version=JSON.stringify([receiptKey(edit),edit?.added,edit?.removed,edit?.line,edit?.change]);
   if(row.edit!==version){
    row.edit=version;changes(delta,edit,true);mark(node,'edit',!!edit);
   }
  }
  for(const [g,node] of regions)mark(node,'focus',g===focus?.group);
  for(const w of wires){
   const type=w.ends.has(focus?.path)?'near':'regular';
   if(w.type===type)continue;
   w.type=type;w.path.setAttribute('class','map-edge '+type);
   w.path.setAttribute('marker-end','url(#code-arrow-'+type+')');
  }
 }

 update(data);detail(clustered ? .2 : 1);
 world.toggleAttribute?.('data-first',!prior.graph);
 world.replaceChildren(frame);
 return model;
}
