// AI-CHAIN: code.canvas -> core.rpc | View only the granted index and committed operations. No file contents or user commands.
const actions={edit_file:'编辑文件',patch:'应用补丁',read_file:'读取文件',glob_files:'浏览目录',grep_search:'搜索内容',survey:'扫描项目',find:'查找入口',impact:'影响分析',note:'记录依据',verify:'版本核对',probe:'检索项目',ledger:'研究记录',expand:'复读文件',stale:'需要复查'};
const change={add:'新增',create:'创建',move:'移动',rename:'重命名',delete:'删除',update:'修改'};
const who=id=>id==='workspace'?'Mira':'Aria';
const base=p=>p?.split('/').at(-1)||'';
const dir=p=>p?.includes('/')?p.slice(0,p.lastIndexOf('/')):'根目录';
const isTest=p=>/(^|\/)(?:tests?|spec)\/|\.(?:test|spec)\.|_test\./i.test(p);
const icons={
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
};
function kind(n){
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
 return JSON.stringify([rows,edges]);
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
 const pending=data.pending||0,gaps=data.gaps||0;
 return [pending?'待索引 '+pending:'',gaps?'待复核 '+gaps:'',data.limited?'部分索引':''].filter(Boolean).join(' · ')||
  (data.files?'已索引':'暂无源码');
}
const weight=n=>(n.type==='test'?-5:0)+(n.imports&&n.users?8:0)+(n.links||0);
const compare=(a,b)=>weight(b)-weight(a)||a.path.localeCompare(b.path);
const palette=['#acccff','#a3e1d5','#cebcfb','#f3cb9f','#90d5eb','#f0b9d1','#c2ddb1','#b4bcf8','#c8d7e7'];
const written=s=>s.action==='patch'||s.action==='edit_file';
function slots(n){
 const at=[[0,0]];
 if(n===2)return [[-.62,0],[.62,0]];
 if(n===3)return [...at,[-1,0],[1,0]];
 if(n===4)return [...at,[-1,-.42],[1,-.42],[0,1]];
 if(n===5)return [...at,[-1,-.57],[-1,.57],[1,-.57],[1,.57]];
 if(n===6)return [...at,[-1,-.55],[-1,.55],[1,-.55],[1,.55],[0,1]];
 if(n===7)return [...at,[-1,-.55],[-1,.55],[0,1],[1,.55],[1,-.55],[0,-1]];
 return [...at,[-1,-1],[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1]];
}
// Keep the most connected node in the middle. Try short swaps of its
// neighbours to direct imports left-to-right and avoid lines through a node.
function arrange(items,edges,center){
 const order=[center,...items.filter(p=>p!==center)],places=slots(items.length);
 for(const [i,n] of order.entries())[n.x,n.y]=places[i];
 function cost(){
  let sum=0;
  for(const [a,b] of edges){
   const dx=b.x-a.x,dy=b.y-a.y;
   sum+=Math.hypot(dx,dy)+Math.max(0,-dx)*.46;
   if(Math.abs(dx)>1.8||Math.abs(dy)>1.8)sum+=1.4;
  }
  return sum;
 }
 const swap=(a,b)=>{[a.x,b.x]=[b.x,a.x];[a.y,b.y]=[b.y,a.y];};
 let best=cost();
 for(let pass=0;pass<3;pass++){
  const before=best;
  for(let i=1;i<order.length;i++)for(let j=i+1;j<order.length;j++){
   swap(order[i],order[j]);const next=cost();
   if(next+.01<best)best=next;else swap(order[i],order[j]);
  }
  if(best===before)break;
 }
}
function districts(cards,links,focus,portrait){
 const folders=new Map();
 for(const c of [...cards].sort((a,b)=>a.path.localeCompare(b.path))){
  const key=dir(c.path);
  if(!folders.has(key))folders.set(key,[]);
  folders.get(key).push(c);
 }
 const bins=[];
 for(const [name,all] of folders){
  // Prefer a connected neighbourhood over alphabetic cuts of a large directory.
  const left=new Set([...all].sort(compare)),size=Math.ceil(all.length/Math.ceil(all.length/8));
  const adjacent=new Map(all.map(c=>[c,new Set()]));
  for(const {from,to} of links)if(left.has(from)&&left.has(to)){
   adjacent.get(from).add(to);adjacent.get(to).add(from);
  }
  while(left.size){
   const files=[];
   while(files.length<size&&left.size){
    let choice,best=-1;
    for(const c of left){
     const score=files.filter(peer=>adjacent.get(c).has(peer)).length;
     if(score>best){best=score;choice=c;}
    }
    files.push(choice);left.delete(choice);
   }
   bins.push({name,files});
  }
 }
 while(bins.length>9){
  bins.sort((a,b)=>a.files.length-b.files.length);
  const a=bins.shift(),b=bins.shift();
  bins.push({files:[...a.files,...b.files],name:'跨目录',mixed:true});
 }
 const groups=bins.sort((a,b)=>b.files.length-a.files.length);
 for(const [i,g] of groups.entries()){
  g.color=palette[i];g.files.sort(compare);
  g.lead=g.files.includes(focus)?focus:g.files[0];
  const folder=dir(g.lead.path),names=folder.split('/');
  let short=names.pop();
  while(names.length&&[...folders.keys()].some(f=>f!==folder&&('/'+f).toLowerCase().endsWith('/'+short.toLowerCase())))short=names.pop()+'/'+short;
  g.name=short;
  g.split=!g.mixed&&folders.get(folder).length>g.files.length;
  if(g.mixed)g.name+=' 等';
  for(const f of g.files)f.group=g;
 }
 arrange(groups,links.filter(e=>e.from.group!==e.to.group).map(e=>[e.from.group,e.to.group]),focus.group);
 const columns=portrait?2:3;
 if(portrait)groups.sort((a,b)=>a.y-b.y||a.x-b.x);
 for(const [index,g] of groups.entries()){
  if(portrait){
   g.x=(index%columns-.5)*1210;g.y=Math.floor(index/columns)*765;
   if(index===groups.length-1&&index%columns===0)g.x=0;
  }else{g.x*=1320;g.y*=820;}
  // One target per file. In overview the same targets form a compact
  // directory index. In detail they separate to expose their dependency edges.
  const stride=Math.min(106,Math.floor(566/g.files.length));
  g.height=148+stride*g.files.length;g.stride=stride;
  g.files.forEach((f,i)=>{f.row=g.y-g.height/2+125+(i+.5)*stride;});
  const outer=g.files.filter(c=>c!==g.lead);
  g.lead.x=g.x;g.lead.y=g.y;
  for(const [i,c] of outer.entries()){
   const r=(i+.5)*Math.PI*2/outer.length-Math.PI/2;
   c.x=g.x+Math.round(412*Math.cos(r));c.y=g.y+Math.round(236*Math.sin(r));
  }
 }
 return groups;
}
export function mapLayout(nodes=[],edges=[],positions,preferred,portrait=false){
 const cards=nodes.slice(0,48).map(n=>({...n,type:kind(n)}));
 const links=edges.flatMap(([a,b])=>Number.isInteger(a)&&Number.isInteger(b)&&cards[a]&&cards[b]&&a!==b?[{from:cards[a],to:cards[b]}]:[]);
 const sorted=[...cards].sort(compare);
 const center=cards.find(n=>n.path===preferred)||sorted[0];
 const reused=positions?.size===cards.length&&cards.every(c=>positions.has(c.path));
 let groups=[];
 if(reused){
  for(const c of cards)[c.x,c.y]=positions.get(c.path);
  groups=(positions.groups||[]).map(old=>{
   const files=old.files.map(p=>cards.find(c=>c.path===p.path));
   const g={...old,files,lead:files.find(c=>c.path===old.lead.path)};
   for(const [i,f] of files.entries()){
    f.group=g;f.row=old.files[i].row;
   }
   return g;
  });
 }else if(cards.length>9)groups=districts(cards,links,center,portrait);
 else if(cards.length){
  arrange(sorted,links.map(e=>[e.from,e.to]),center);
  for(const c of cards){c.x*=250;c.y*=158;}
 }
 const points=new Map(cards.map(n=>[n.path,[n.x,n.y]]));
 points.groups=groups;
 const pool=groups.length?groups:cards,w=groups.length?548:105,h=groups.length?360:67;
 const extent=(k,fn)=>pool.length?fn(...pool.map(c=>c[k])):0;
 const bounds={left:extent('x',Math.min)-w,right:extent('x',Math.max)+w,
  top:extent('y',Math.min)-h,bottom:extent('y',Math.max)+h+(groups.length?36:24)};
 return {cards,links,groups,positions:points,bounds};
}
function bundleWire(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 // Route long spans through the gutters instead of disappearing behind
 // the middle folder. Opposite directions take opposite sides of the row.
 if(Math.abs(dx)>1500&&Math.abs(dy)<5){
  const side=Math.sign(dx),lane=a.y-side*390,start=a.x+side*494,end=b.x-side*494;
  const turn=side*110;
  return 'M'+start+' '+a.y+' Q'+[start+turn,a.y,start+turn,a.y-turn].join(' ')+
   ' V'+(lane+turn)+' Q'+[start+turn,lane,start+2*turn,lane].join(' ')+
   ' H'+(end-2*turn)+' Q'+[end-turn,lane,end-turn,lane+turn].join(' ')+
   ' V'+(b.y-turn)+' Q'+[end-turn,b.y,end,b.y].join(' ');
 }
 if(Math.abs(dy)>1000&&Math.abs(dx)<5){
  const side=Math.sign(dy),x=a.x+side*494,lane=a.x+side*610;
  return 'M'+x+' '+a.y+' Q'+[lane,a.y,lane,a.y+side*110].join(' ')+
   ' V'+(b.y-side*110)+' Q'+[lane,b.y,x,b.y].join(' ');
 }
 if(Math.abs(dx)>Math.abs(dy)){
  const sx=a.x+Math.sign(dx)*494,ex=b.x-Math.sign(dx)*494,mx=(sx+ex)/2;
  return 'M'+sx+' '+a.y+' C'+[mx,a.y,mx,b.y,ex,b.y].join(' ');
 }
 const sy=a.y+Math.sign(dy)*a.height/2,ey=b.y-Math.sign(dy)*b.height/2,my=(sy+ey)/2;
 return 'M'+a.x+' '+sy+' C'+[a.x,my,b.x,my,b.x,ey].join(' ');
}
function wire(a,b,bend,trim){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
 const x=dx/d,y=dy/d,t=Math.min(trim,d*.26);
 // A vertical chord would run through the filename below each symbol.
 if(!dx&&trim===36){
  const side=a.x>0?-1:1,r=side*35,k=side*127;
  return 'M'+(a.x+r)+' '+a.y+' C'+[a.x+k,a.y,b.x+k,b.y,b.x+r,b.y].join(' ');
 }
 const control=(z,h)=>[a.x+x*z-y*h,a.y+y*z+x*h].join(' ');
 return 'M'+control(t,0)+' Q'+control(d/2,bend)+' '+control(d-t,0);
}

const sections={request:'需求',decision:'约定',criteria:'验收',investigation:'调查',delivery:'交付',review:'复核'};
const labels={entry:'入口',test:'测试',code:'源码',config:'配置',data:'数据'};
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
 const name=file?base(file.path):folder?(folder.split?base(folder.lead.path)+' · '+folder.name:folder.name):role?who(role):data.name||'项目地图';
 const accent=file?.group?.color||folder?.color||(role==='workspace'?'#9ce4cd':'#aacfff');
 const moments=[],blocks=[];
 const metric=(label,value,icon='task')=>moments.push({id:label,label,value:String(value),icon,tone:'quiet'});
 const block=(title,rows)=>{if(rows.length)blocks.push({title,rows});};
 const last=ops[0],digest=s=>[actions[s.action]||'项目操作',written(s)?'+'+(s.added||0)+' −'+(s.removed||0):
  s.action==='probe'?(s.count?'命中 '+s.count+' 个文件':'未命中'):''].filter(Boolean).join(' ');
 if(file){
  metric('引用关系',(file.imports||0)+' 依赖 · '+(file.users||0)+' 引用','service');
  if(last)metric(who(last.role),digest(last),'team');
  else metric('位置',shorten(dir(file.path)));
 }else if(folder){
  metric('图中成员',members.length+' 个文件','service');
  metric('核心文件',base(folder.lead.path));
 }else if(role){
  metric('职责',role==='workspace'?'统筹项目 · 独立复核':'执行修改 · 运行验证','team');
  metric('最近动作',last?digest(last):'暂无回执');
  metric('操作记录',new Set(ops.map(step=>step.receipt||receiptKey(step))).size+' 次');

 }else{
  metric('项目结构',(data.files||0)+' 文件 · '+(data.links||0)+' 依赖','service');
  metric('项目约定',(data.documents||0)+' 文档 · '+agreement.length+' 项记录');
  if(data.gaps||data.pending)metric('待核对',(data.gaps||0)+' 缺口 · '+(data.pending||0)+' 待索引');
 }
 if(file)block('位置',[[labels[file.type]||'文件',file.path]]);
 if(!file&&!folder){
  block('项目共识',agreement.map(r=>[sections[r.section]||'记录',r.text,r.needs_recheck?'有新要求，待复核':'']));
  block('项目文档',(data.docs||[]).map(path=>['文档',path]));
  if(!role){
   const counts=[['图中显示',cards.length+' / '+(data.files||0)+' 个文件'],['索引状态',indexState(data)]];
   for(const [k,label] of [['listed','已列条目'],['skipped','跳过'],['unread','不可读'],['stale','已失效']]){
    if(data[k]>0)counts.push([label,String(data[k])]);
   }
   block('覆盖范围',counts);
  }
 }
 block('观察依据',memos.map(n=>[who(n.author),n.text,file?'':n.path]));
 block('最近回执',ops.slice(0,8).map(s=>[who(s.role),digest(s)+(s.line?' · L'+s.line:''),
  [!file&&s.path,s.at&&new Date(s.at).toLocaleString('zh-CN',{hour12:false}),s.receipt&&'#'+s.receipt.slice(0,8)].filter(Boolean).join('  ')]));
 if(folder)block('目录成员',members.map(c=>[labels[c.type]||'文件',c.path]));
 if(file||folder){
  const related=out=>[...new Set(links.flatMap(({from,to})=>{
   const [a,b]=out?[from,to]:[to,from];
   return paths.has(a.path)&&!paths.has(b.path)?[b.path]:[];
  }))].map(path=>[out?'依赖':'引用',path]);
  block('图中依赖',related(true));block('图中引用者',related(false));
 }
 return {id:key,name,accent,moments,blocks,type:folder?'bank':'',incoming:file?.users||0,outgoing:file?.imports||0,file:file||undefined};
}

export function portraitMap(world,count){
 return count>9&&world.clientWidth>0&&world.clientWidth<640&&world.clientHeight>world.clientWidth*1.2;
}
function shortFile(name,limit=21){
 const chars=Array.from(name);
 return chars.length<=limit?name:chars.slice(0,limit-10).join('')+'…'+chars.slice(-9).join('');
}
export function paintMap(world,data,prior={}){
 if(!data?.connected||!(data.files||data.pending||data.steps?.length||data.documents)){
  world.replaceChildren();return null;
 }
 const portrait=portraitMap(world,data.nodes?.length),shape=structure(data)+portrait;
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
 const latest=data.steps?.[0];
 const key=graphKey(data.nodes),same=key===prior.key&&prior.portrait===portrait;
 const layout=mapLayout(data.nodes,data.edges,same?prior.positions:null,data.focus||latest?.path,portrait);
 const {cards,links,groups}=layout,clustered=groups.length>0;
 const byPath=new Map(cards.map(c=>[c.path,c]));
 const primary=[...cards].sort(compare)[0];
 const stage=el(frame,'div','map-stage'),graph=el(stage,'div','map-network');
 const targets=new Map();
 function inspect(node,key,name){
  node.dataset.inspect=key;node.setAttribute('role','button');node.tabIndex=0;
  node.setAttribute('aria-label',name);node.setAttribute('aria-expanded','false');
  targets.set(key,node);
 }
 // Project, observer and worker live in the same coordinate system as files.
 // Neither a resize nor a new receipt creates a fixed header.
 const unit=portrait?4.9:clustered?3.7:1,b=layout.bounds,cy=b.top-(portrait?176:134)*unit,cx=(b.left+b.right)/2;
 if(portrait)graph.dataset.portrait='true';
 const xSpace=portrait?604:(clustered?310:272)*unit;
 b.top=cy-64*unit;
 const half=portrait?1208:(clustered?455:404)*unit;
 b.left=Math.min(b.left,cx-half);b.right=Math.max(b.right,cx+half);
 const info=at('div','map-project',{x:cx,y:cy});
 inspect(info,'project',data.name||'项目地图');
 const top=el(info,'div','map-name');icon(top,'map');
 const title=el(top,'h2','');
 const live=el(top,'span','map-live');el(live,'i','map-led');
 const status=el(live,'span','');
 const meta=el(info,'div','map-meta');
 const totals=['文件','依赖','文档'].map(label=>{
  const item=el(meta,'span',''),value=el(item,'b','');el(item,'small','',label);return value;
 });
 const scroll=el(graph,'div','map-side');
 scroll.setAttribute('aria-label','最近协作');
 const roles=[];
 for(const role of ['workspace','executor']){
  const sign=role==='workspace'?-1:1,x=cx+sign*xSpace,y=cy+(portrait?104:31)*unit;
  const row=el(scroll,'section','map-step');
  row.style.left=x+'px';row.style.top=y+'px';
  const label=who(role)+(sign<0?' · 观察与复核':' · 执行与验证');
  inspect(row,'role:'+role,label);row.dataset.author=role;
  const face=el(row,'div','map-agent');icon(face,sign<0?'target':'code');
  const line=el(row,'div','map-action'),what=el(line,'div','map-who');
  el(what,'b','',who(role));
  el(what,'small','',sign<0?'观察':'执行');
  const state=el(what,'span','map-phase');
  const name=el(line,'strong','');
  const detail=el(line,'div','map-op'),action=el(detail,'span',''),delta=el(detail,'span','map-diff');
  roles.push({x,y,sign,role,row,name,state,action,delta,label});
 }
 if(clustered)graph.dataset.clustered='true';
 const plane=svg(graph,'svg',{'aria-hidden':'true',width:1,height:1});
 const branch=(path,kind)=>svg(plane,'path',{d:path,class:'map-branch '+kind,'vector-effect':'non-scaling-stroke'});
 for(const actor of roles){
  const {x,y,sign,role}=actor;
  const sx=cx+sign*108*unit,ex=x-sign*112*unit;
  if(portrait)branch('M'+cx+' '+cy+' Q'+[cx,y,x,y].join(' '),role);
  else branch('M'+sx+' '+cy+' C'+[sx+sign*38*unit,cy,ex-sign*38*unit,y,ex,y].join(' '),role);
  actor.route=branch('','activity '+role);
  actor.route.dataset.author=role;
 }
 if(!cards.length)branch('M'+cx+' '+(cy+38*unit)+' V-45','root');
 const defs=svg(plane,'defs');
 for(const type of ['regular','near','lit']){
  const marker=svg(defs,'marker',{id:'code-arrow-'+type,viewBox:'0 0 8 8',refX:6,refY:4,markerWidth:6,markerHeight:6,orient:'auto'});
  svg(marker,'path',{d:'M1 1 7 4 1 7 3 4Z',class:'map-arrow-'+type});
 }
 const wires=[];
 function connect(from,to,mode,events){

  const spread=mode==='bundle'?4:1;
  const wide=Math.abs(from.x-to.x)>410*spread||Math.abs(from.y-to.y)>258*spread;
  const bend=(wide?152:Math.abs(from.y-to.y)<8?22:30)*spread;
  const d=mode==='bundle'?bundleWire(from,to):wire(from,to,bend,clustered?55:36),type='regular';
  const local=mode==='direct'&&clustered&&from.group===to.group;
  const layer=svg(plane,'g',{class:'map-'+mode+(local?' local':''),style:'--weight:'+Math.min(2.35,1+Math.log2(events.length)*.32)});
  const path=svg(layer,'path',{d,class:'map-edge '+type,'marker-end':'url(#code-arrow-'+type+')','vector-effect':'non-scaling-stroke'});
  const pulse=svg(layer,'path',{d,class:'map-pulse',pathLength:100,'vector-effect':'non-scaling-stroke'});
  wires.push({layer,path,pulse,ends:new Set(events.flatMap(e=>[e.from.path,e.to.path])),type});
 }
 const bundles=new Map();
 for(const e of links){
  connect(e.from,e.to,'direct',[e]);
  const a=e.from.group,b=e.to.group;
  if(!clustered||a===b)continue;
  const pair=groups.indexOf(a)+'/'+groups.indexOf(b);
  if(!bundles.has(pair))bundles.set(pair,[]);
  bundles.get(pair).push(e);
 }
 for(const list of bundles.values())connect(list[0].from.group,list[0].to.group,'bundle',list);
 function at(tag,cls,n){
  const eln=el(graph,tag,cls);eln.style.left=n.x+'px';eln.style.top=n.y+'px';
  return eln;
 }
 const regions=new Map();
 for(const g of groups){
  const region=at('section','map-region',g);
  regions.set(g,region);
  region.style.setProperty?.('--tint',g.color);
  region.style.setProperty?.('--group-height',g.height+'px');
  const label=el(region,'div','map-folder');
  icon(label,'folder');
  const section=base(g.lead.path).replace(/\.[^.]+$/,'');
  const rootPart=g.split&&g.name==='根目录';
  el(label,'strong','',rootPart?section:g.name);
  if(g.split&&!rootPart)el(label,'span','map-part',section);
  el(label,'small','',g.files.length);
   inspect(label,'folder:'+g.lead.path,g.name+' · '+g.files.length+' 个文件');
 }
 const elements=new Map(),rows=new Map();
 const names=new Map();
 for(const {path} of cards)names.set(base(path),(names.get(base(path))||0)+1);
 for(const n of cards){
  const node=at('div','map-file',n);
  node.dataset.file=n.path;node.dataset.kind=n.type;
  if(n.group){
   const g=n.group;
   node.style.setProperty?.('--tint',g.color);
   node.style.setProperty?.('--row-x',g.x+'px');
   if(g.lead===n)node.dataset.lead='true';
  }
  const badge=el(node,'div','map-kind');icon(badge,n.type);
  const label=el(node,'div','map-label');
  el(label,'strong','',base(n.path));
  if(names.get(base(n.path))>1)el(label,'small','map-dir',dir(n.path));
  const delta=el(label,'div','map-delta'),people=el(node,'div','map-people');
  inspect(node,'file:'+n.path,n.path+'，依赖 '+(n.imports||0)+'，被引用 '+(n.users||0));
  rows.set(n,{node,delta,people});elements.set(n.path,node);
 }
 let empty;
 if(!cards.length){
  const quiet=el(graph,'div','map-quiet');
  icon(quiet,'docs');empty=el(quiet,'span','');
 }
 let tracked;
 function trace(path){
  const target=elements.has(path)?path:'';
  if(target===tracked)return;
  tracked=target;
  const connected=new Set([target]);
  // Bundles group many dependencies. Trace only actual neighbours of this file.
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
  const level=clustered?(scale<.49?'overview':'detail'):scale<.68?'compact':'normal';
  if(graph.dataset.level!==level){
   graph.dataset.level=level;routes();
  }
  const density=level==='overview'&&scale<.218?'small':'full';
  if(graph.dataset.density!==density){graph.dataset.density=density;condense();}

  graph.style.setProperty?.('--row-font',Math.max(36,Math.min(76,13/scale)).toFixed(2)+'px');
  graph.style.setProperty?.('--node-scale',Math.min(portrait?4.86:clustered?4.47:1.08,Math.max(clustered?1:.8,1/scale)).toFixed(3));
  const z=clustered&&level==='overview'?Math.max(3.45,Math.min(6.3,1/scale)):Math.max(.86,Math.min(1.5,1/scale));
  graph.style.setProperty?.('--legend',z.toFixed(2));

 }
 // Updating a receipt must not replace the canvas, the selected file,
 // the keyboard target or a layout that the reader has already positioned.
 const model={...layout,key,shape,same,stage,graph,wires,elements,scroll,status,detail,trace,targets,update,portrait};
 function routes(){
  const overview=graph.dataset.level==='overview';
  for(const {x,y,role,route,file} of roles){
   const n=byPath.get(file);
   if(!n){route.setAttribute('d','');delete route.dataset.file;continue;}
   const end=overview?n.group:n;
   const ey=end.y-(overview?end.height/2:Math.max(36,n===model.focus?48:36));
   const ex=end.x+(overview?(role==='workspace'?-1:1)*112:0);
   const sy=y+38*unit;
   route.setAttribute('d','M'+x+' '+sy+' C'+[x,sy+90*unit,ex,ey-90*unit,ex,ey].join(' '));
   route.dataset.file=file;
  }
 }
 function text(node,value){if(node.textContent!==String(value))node.textContent=value;}
 function mark(node,name,on){
  if(on&&node.dataset[name]!=='true')node.dataset[name]='true';
  else if(!on&&node.dataset[name]!==undefined)delete node.dataset[name];
 }
 function changes(node,step,full){
  node.replaceChildren();
  if(!step||!written(step))return;
  if(full)el(node,'span','',change[step.change]||'已修改');
  if(step.added)el(node,'b','map-add','+'+step.added);
  if(step.removed)el(node,'b','map-remove','−'+step.removed);
 }
 function update(next){
  if(model.data)model.same=true;
  const steps=next.steps||[],notes=next.notes||[],actors=new Map();
  const focus=byPath.get(next.focus)||byPath.get(steps[0]?.path)||primary;
  model.data=next;model.latest=steps[0];model.focus=focus;
  text(title,next.name||'项目地图');text(status,indexState(next));
  info.setAttribute('aria-label',[title.textContent,status.textContent].join('，'));
  [next.files,next.links,next.documents].forEach((n,i)=>text(totals[i],n||0));
  mark(info,'review',next.gaps>0);mark(info,'pending',next.pending>0);
  if(empty)text(empty,next.pending?'正在梳理 '+next.pending+' 个文件':next.documents?next.documents+' 份项目文档':'尚无可索引的源码');
  for(const actor of roles){
   const {role,row,name,action,delta,label,state}=actor;
   const step=steps.find(s=>s.role===role),note=notes.find(n=>n.author===role);
   // A project-wide action must never borrow the path of an unrelated note.
   const file=step?step.path:note?.path;
   actor.file=file;row.dataset.receipt=receiptKey(step);
   const at=receiptTime(step?.at);state.dataset.at=at;
   const operation=step?actions[step.action]||'项目操作':note?'记录依据':'暂无回执';
   const path=file&&file!=='.'?base(file.replace(/\/$/,''))+(step?.directory?'/':''):step?(step.action==='probe'?'未命中':'项目结构'):role==='workspace'?'项目共识':'等待派工';
   text(name,shortFile(path,step?.line?15:20)+(step?.line?'  L'+step.line:''));text(action,operation);
   if(!row.hasAttribute?.('data-busy'))text(state,at);
   if(actor.edit!==row.dataset.receipt){
    actor.edit=row.dataset.receipt;changes(delta,step,false);
   }
   row.setAttribute('aria-label',[label,operation,file,step?.line&&'第 '+step.line+' 行',at].filter(Boolean).join('，'));
   if(!file){delete row.dataset.file;continue;}
   row.dataset.file=file;
   if(!actors.has(file))actors.set(file,[]);
   actors.get(file).push(role);
  }
  for(const [n,row] of rows){
   const {node,people,delta}=row;
   mark(node,'focus',n===focus);
   const names=actors.get(n.path)||[],id=names.join(' ');
   if((node.dataset.actors||'')!==id){
    people.replaceChildren();
    if(id)node.dataset.actors=id;else delete node.dataset.actors;
    for(const role of names)el(people,'span','',who(role)).dataset.author=role;
    mark(node,'engaged',!!id);
   }
   const edit=steps.find(s=>s.path===n.path&&written(s)),version=receiptKey(edit);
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
  condense();routes();
 }
 // Keep four real rows at lower zoom. The folder detail always lists every
 // member and zoom restores all targets. Prefer the current work and selection.
 function condense(){
  const small=graph.dataset.density==='small';
  for(const [g,region] of regions){
   const files=g.files,rank=f=>{
    const node=elements.get(f.path);
    return node.getAttribute?.('aria-expanded')==='true'||node===doc.activeElement?5:
     node.dataset.actors?4:f===model.focus?3:node.dataset.edit?2:0;
   };
   const fold=small&&files.length>4;
   if(!fold&&region.dataset.condensed===undefined&&region.dataset.expanded)continue;
   const keep=fold?new Set(files.slice().sort((a,b)=>rank(b)-rank(a)).slice(0,4)):null;
   mark(region,'expanded',!fold);
   let i=0;
   for(const file of files){
    const node=elements.get(file.path);
    mark(node,'condensed',fold&&!keep.has(file));
    const stride=fold?Math.floor((g.height-148)/4):g.stride;
    if(fold&&!keep.has(file))continue;
    node.style.setProperty?.('--row-height',(stride-4)+'px');
    const y=fold?g.y-g.height/2+125+(i+.5)*stride:file.row;
    node.style.setProperty?.('--row-y',y+'px');i++;
   }
   mark(region,'condensed',fold);
  }
 }
 update(data);detail(clustered ? .2 : 1);
 world.toggleAttribute?.('data-first',!prior.graph);
 world.replaceChildren(frame);
 return model;
}
