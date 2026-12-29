import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {EventEmitter} from 'node:events';
import {bindGrowthOffice,memberAgenda} from '../Program/official/link/product/office/web/growth-office.mjs';
import {createCanvasUpdate} from '../Program/official/link/product/office/web/canvas-update.mjs';

const preload=readFileSync(new URL('../Program/official/link/product/desktop/link-preload.cjs',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const evidence='已独立复验，保留本地依据';
const digest='a'.repeat(64);
const labels={review:'确认复验通过',merge:'合并已复核的版本',return:'退回修改'};

// Small DOM adapter. Only tags, attributes and operations used by the inspected path.
class Element {
  constructor(tag,doc) {
    this.classList={add:v=>this.className=(this.className+" "+v).trim()};
    Object.assign(this,{tag,doc,children:[],text:'',value:'',attrs:{},dataset:{},style:{removeProperty(){},setProperty(){}},
      hidden:false,inert:false,disabled:false,className:'',offsetWidth:500,offsetHeight:100});
  }
  get value(){return this.buffer??'';}
  set value(v){if(this.buffer!==v){this.buffer=v;this.setSelectionRange(String(v).length,String(v).length,'none');}}
  setSelectionRange(start,end,direction){this.selectionStart=start;this.selectionEnd=end;this.selectionDirection=direction;}
  matches(selector){return selector.split(',').some(s=>s===this.tag||(s==='[contenteditable=true]'&&this.attrs.contenteditable==='true'));}
  get textContent(){return this.text+this.children.map(c=>c.textContent).join('');}
  set textContent(s){this.replaceChildren(); this.text=String(s);}
  set innerHTML(raw) {
    this.replaceChildren();
    const stack=[this];
    for(const [s] of raw.matchAll(/<[^>]+>|[^<]+/g)) {
      const root=stack.at(-1);
      if(s.startsWith('</')){stack.pop();continue;}
      if(!s.startsWith('<')){root.text+=s.trim();continue;}
      const node=new Element(s.match(/^<([\w-]+)/)[1],this.doc);
      for (const [,name,value] of s.matchAll(/\s([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(name,value??'');
      root.append(node);
      if (!s.endsWith('/>'))stack.push(node);
    }
    assert.equal(stack.length,1);
  }
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v;if(k==='hidden')this.hidden=true;}
  removeAttribute(k){delete this.attrs[k];}
  remove(){
    if(!this.parent)return;
    if(this.contains(this.doc.activeElement))this.doc.activeElement=this.doc.body;
    this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;
  }
  insertBefore(n,before) {
    if(n.tag==='#fragment'){for(const c of [...n.children])this.insertBefore(c,before);return;}
    n.remove();n.parent=this;
    this.children.splice(before?this.children.indexOf(before):this.children.length,0,n);
  }
  append(...nodes){for(const n of nodes)this.insertBefore(n,null);}
  prepend(n){this.insertBefore(n,this.children[0]);}
  replaceChildren(...nodes){this.text='';for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
  contains(n){for(let c=n;c;c=c.parent)if(c===this)return true;return false;}
  get isConnected(){return this.doc.body.contains(this);}
  get firstElementChild(){return this.children[0];}
  get lastElementChild(){return this.children.at(-1);}
  get childElementCount(){return this.children.length;}
  all(){return this.children.flatMap(n=>[n,...n.all()]);}
  querySelector(q){
    const [s,...rest]=q.split(' ');
    const n=this.all().find(c=>s[0]==='.'?c.className.split(' ').includes(s.slice(1)):
       s[0]==='['?Object.hasOwn(c.attrs,s.slice(1,-1)):c.tag===s);
    return rest.length?n?.querySelector(rest.join(' '))??null:n??null;
  }
  focus(){
    if(!this.isConnected||this.disabled)return;
    for(let n=this;n;n=n.parent)if(n.hidden||n.inert)return;
    this.doc.activeElement=this;
  }
  addEventListener(){}
}
function dom() {
  let id=0, seq=0;
  const timers=new Map();
  const win={innerWidth:1100,addEventListener(){},crypto:{randomUUID:()=> 'local-'+(++seq)},
    setTimeout(fn,ms){fn.delay=ms;timers.set(++id,fn);return id;},clearTimeout(n){timers.delete(n);}};
  const doc={getSelection:()=>null,createElementNS:(_,tag)=>new Element(tag,doc),hidden:false,defaultView:win,addEventListener(k,f){if(k==='visibilitychange')this.visibility=f},removeEventListener(){},
    createElement:tag=>new Element(tag,doc),createDocumentFragment:()=>new Element('#fragment',doc),
    getElementById:id=>doc.body.all().find(e=>e.id===id)};
  doc.body=doc.createElement('body');
  const scope=doc.createElement('section');scope.id='growth-office';doc.body.append(scope);
  const workbench=doc.createElement('button');workbench.id='open-growth';workbench.hidden=true;doc.body.append(workbench);
  return {doc,scope,timers};
}

test('a member agenda uses explicit associations, keeps station names and excludes other owners',()=>{
 const data={tracks:[
  {seat:'os-a',member:11,station:'设计工位',name:'同名',title:'目录排版',working:true,activity:'editing',until:200},
  {seat:'os-b',member:11,station:'复验工位',title:'目录回放',working:true,until:100},
  {seat:'os-c',name:'同名',title:'没有授权'},
  {seat:'os-d',member:11,title:'已过期',expires:99},
  {seat:11,title:'人工计划'},
  {seat:11,member:22,title:'不属于本人'}
 ],issues:[
  {proposer:11,title:'自己发起',tasks:[{title:'他人认领',seat:22}]},
  {proposer:22,title:'共同开发',tasks:[{title:'本人任务',seat:11},{title:'他人任务',seat:22}]},
  {proposer:22,title:'无关议题',tasks:[]}
 ]};
 const view=memberAgenda(data,11,100);
 assert.deepEqual(view.stations.map(s=>[s.station,s.title,s.live]),[
  ['设计工位','目录排版',true],['复验工位','目录回放',false],['共创工位','人工计划',false]]);
 assert.deepEqual(view.issues.map(i=>[i.title,i.tasks.map(t=>t.title)]),[['自己发起',[]],['共同开发',['本人任务']]]);
 assert.deepEqual(memberAgenda(data,undefined,100),{stations:[],issues:[]});
});

async function openDirectory({empty=false,local,offline=false,cloudWait,viewerCard,roster}={}){
 const {doc,scope,timers}=dom(),calls=[],portraits=[];
 const state={connected:false,joined:false,seq:1,local,offline,cloudWait};
 const self={id:71,name:'青河',hasAvatar:true,updated:3,accountCard:false,online:true,...viewerCard};
 const peer={id:21,name:'小榆',accountCard:true,joined:true,online:true,updated:4};
 const pane=doc.createElement('aside');doc.body.append(pane);
 let pending,identityChanged;
 const api={onIdentityChanged(fn){identityChanged=fn;},async growth(p){
  calls.push(p);
  if(p.action==='localDevelopment')return state.local||{ok:false};
  if(state.cloudWait)await state.cloudWait;
  if(state.signedOut)return {ok:false,state:'signedOut'};
  if(state.offline)return {ok:false,state:'offline',error:'临时断开'};
  if(p.action==='directory')return {ok:true,seat:71,seats:empty?[]:roster||[peer],edges:[]};
  if(p.action==='avatar')return {ok:true,avatar:'data:image/png;base64,AQ=='};
  if(p.action==='grants')return {ok:true,grants:[]};
  if(p.action==='join'||p.action==='profile'){
   if(state.enrollmentWait)return state.enrollmentWait;
   if(state.enrollmentError)return {ok:false,error:'接入待确认'};
   if(p.action==='join')state.joined=p.joined;
   self.accountCard=p.accountCard;
   return {ok:true};
  }
  assert.equal(p.action,'agenda');
  if(state.unchanged&&p.seq!=null)return {ok:true,seat:71,admin:state.admin,unchanged:true,joined:state.joined,leaderConnected:state.connected,visible:state.visible,accountCard:self.accountCard};
  if(p.member){
   if(state.hold)return new Promise(resolve=>{pending=resolve;});
   return {ok:true,seat:71,more:!p.offset,
    issues:[{title:p.offset?'早期议题':'当前议题',proposer:p.member,tasks:[
     {title:'文件索引',seat:p.member,stage:'claimed',paths:['src/index.mjs']},
     {title:'不应出现',seat:300,stage:'open'}]}],
    tracks:[{member:p.member,seat:'os-engine',ref:'SCOPE-1',station:'后端组',title:'议程同步',paths:['board.mjs']}]
   };
  }
  return {ok:true,seat:71,seq:state.seq,joined:state.joined,leaderConnected:state.connected,visible:state.visible,admin:state.admin,
   self:{...self,joined:state.joined},tracks:state.tracks,issues:[{id:98,title:'切换任务',participants:[],tasks:[{id:3,title:'测试',stage:'open',paths:[]}]}]};
 }};
 const office=bindGrowthOffice(api,doc,{closeStation(){},refreshStation(){},createRoleRing:()=>doc.createElement('i'),
   paintRoleRing(_,identity){portraits.push(identity);}});
 await flush();
 const panel=doc.getElementById('growth-details');
 const desk=id=>scope.all().find(n=>n.dataset.seat===id);
 const poll=async()=>{for(const [id,fn] of [...timers])if(timers.delete(id))await fn();await flush();};
 const button=label=>panel.all().find(n=>n.tag==='button'&&n.textContent===label);
 const passiveTitle=()=>{
  const title=scope.querySelector('.gl-heading');
  assert.equal(title.textContent,'Aieyra OS 共创');
  assert(!title.hidden&&!title.onclick);
  assert(!scope.querySelector('.gl-title button'));
 };
 passiveTitle();
 return {passiveTitle,workbench:doc.getElementById('open-growth'),scope,panel,pane,calls,portraits,state,desk,poll,button,office,
  delays:()=>[...timers.values()].map(fn=>fn.delay),settle:r=>pending(r),notify:identityChanged};
}

const report={ref:'SCOPE-1',worker:'engine',label:'后端组',brief:'正在校对目录',title:'目录维护',
 paths:['board.mjs'],activity:'testing',working:true,sharing:'public'};
const localView=(row=report)=>({ok:true,leaderConnected:true,worker:row.worker,localDevelopment:[row]});

test('local agenda opens and updates before a slow cloud connection, and survives offline startup',async()=>{
 let resume;
 const cloudWait=new Promise(resolve=>{resume=resolve;});
 const ui=await openDirectory({offline:true,cloudWait,local:localView()});
 const open=ui.workbench;
 assert.equal(open.hidden,false);open.onclick();
 const section=ui.panel.querySelector('.gl-local');
 assert(!section.hidden&&!ui.panel.hidden);
 assert.match(section.textContent,/项目领导已接入.*连接云端.*后端组.*运行验证.*正在校对目录.*board.mjs/);
 ui.state.local=localView({...report,pending:true,brief:'已核对首批文件'});
 await ui.poll();
 assert.match(section.textContent,/待续报.*已核对首批文件/);
 assert.equal(section.querySelector('article').dataset.live,'false');
 resume();await flush();
 assert.match(section.textContent,/云端暂不可用.*正在重试.*已核对首批文件/);
 assert.equal(open.hidden,false);
 assert(ui.panel.querySelector('.gl-tasks').hidden);
 assert(ui.calls.every(p=>['localDevelopment','agenda'].includes(p.action)));
});

test('unassigned local work stays independent of matching names, leadership and cloud writes',async()=>{
 const ui=await openDirectory({local:localView()});
 ui.state.connected=true;await ui.poll();
 assert.equal(ui.scope.dataset.connected,'true');
 assert.match(ui.scope.querySelector('.gl-title .gl-sync').textContent,/云端已连接.*本机议程 1 项/);
 assert(!ui.button('同意展示名片并加入共创')&&!ui.button('认领任务'));
 assert.equal(ui.desk(71).querySelector('.seat-brief').textContent,'');
 ui.desk(71).publicDetail.mount(ui.pane);await flush();
 assert.doesNotMatch(ui.pane.textContent,/正在校对目录/);
 assert.match(ui.pane.textContent,/议程同步/);
 assert.match(ui.panel.querySelector('.gl-local').textContent,/正在校对目录/);
 assert(ui.calls.filter(p=>p.action==='localDevelopment').every(p=>Object.keys(p).length===1));
});

test('a worker with multiple scopes shows one brief and all its task titles and files',async()=>{
 const local=localView();
 local.localDevelopment.push({...report,ref:'SCOPE-2',title:'界面检查',paths:['ui.mjs']});
 const ui=await openDirectory({local});
 const section=ui.panel.querySelector('.gl-local');
 assert.equal(section.all().filter(n=>n.tag==='article').length,1);
 assert.match(section.textContent,/正在校对目录.*目录维护.*界面检查.*board.mjs.*ui.mjs/);
 ui.state.connected=true;ui.state.local={...local,member:71};await ui.poll();
 assert.deepEqual(ui.calls.filter(p=>p.action==='join').map(({seat,joined,accountCard})=>[seat,joined,accountCard]),[[71,true,true]]);
 assert(!ui.button('同意展示名片并加入共创'));
 assert.equal(ui.desk(71).querySelector('.seat-brief').textContent,'');
});

test('a verified member sees one local brief while waiting for cloud tasks and through reconnect',async()=>{
 const local=localView({...report,member:71});
 const ui=await openDirectory({local});
 ui.state.tracks=[{seat:'os-engine',ref:report.ref,title:'云端重复项',paths:[]}];
 ui.state.hold=true;
 ui.desk(71).publicDetail.mount(ui.pane);await flush();
 const agenda=ui.pane.querySelector('.gl-agenda');
 assert.match(agenda.textContent,/正在校对目录/);
 assert.equal(ui.desk(71).querySelector('.seat-brief').textContent,report.brief);
 ui.state.offline=true;await ui.poll();
 assert.match(agenda.textContent,/正在校对目录/);
 ui.passiveTitle();
 assert.equal(ui.scope.querySelector('.gl-sync').dataset.sync,'retrying');
 await ui.poll();await ui.poll();
 assert.match(agenda.textContent,/正在校对目录.*云端连接中断/);
 ui.settle({ok:true,seat:71,issues:[{title:'过期请求',proposer:71}]});await flush();
 assert.doesNotMatch(agenda.textContent,/过期请求/);
 ui.state.hold=ui.state.offline=false;await ui.poll();
 assert.match(agenda.textContent,/正在校对目录.*当前议题/);
 assert.doesNotMatch(agenda.textContent,/议程同步|连接中断/);
 assert.doesNotMatch(ui.panel.textContent,/云端重复项/);
 assert.equal(agenda.all().filter(el=>el.tag==='strong'&&el.textContent===report.brief).length,1);
});

test('late local reads and mismatched account rows never populate the new session',async()=>{
 let finish;
 const ui=await openDirectory({local:new Promise(resolve=>{finish=resolve;})});
 ui.state.local=localView({...report,member:17});
 await ui.notify(true);await flush();
 finish(localView({...report,member:71,brief:'上次登录的任务'}));await flush();
 assert.doesNotMatch(ui.panel.textContent,/上次登录的任务|正在校对目录/);
 assert.equal(ui.desk(71).querySelector('.seat-brief').textContent,'');
});

test('identity change clears bound work immediately even if the cloud is slow to confirm logout',async()=>{
 const ui=await openDirectory({local:{...localView({...report,member:71}),member:71}});
 assert.match(ui.panel.textContent,/正在校对目录/);
 let finish;
 ui.state.signedOut=true;
 ui.state.cloudWait=new Promise(resolve=>{finish=resolve;});
 const pending=ui.notify(false);await flush();
 assert.doesNotMatch(ui.panel.textContent,/正在校对目录|青河/);
 assert.doesNotMatch(ui.scope.textContent,/正在校对目录|青河/);
 finish();await pending;await flush();
 assert.doesNotMatch(ui.panel.textContent,/正在校对目录|青河/);
 ui.state.local=localView({...report,brief:'独立的本机任务'});await ui.poll();
 assert.match(ui.panel.textContent,/独立的本机任务/);
 assert.equal(ui.panel.querySelector('.gl-tasks').hidden,true);
});

test('a verified owner joins automatically without posting profile data or changing website visibility',async()=>{
 const ui=await openDirectory();
 assert.equal(ui.desk(71).querySelector('.name span').textContent,'青河');
 assert.equal(ui.panel.querySelector('.gl-avatar img').src,'data:image/png;base64,AQ==');
 assert.equal(ui.portraits[0].name,'青河');
 assert.equal(ui.calls.filter(p=>p.action==='avatar').length,1);
 assert.equal(ui.scope.dataset.connected,'false');
 assert.equal(ui.desk(71).dataset.self,'true');assert.equal(ui.desk(71).querySelector('.name small').textContent,'我');
 assert.equal(ui.desk(21).dataset.self,undefined);assert.equal(ui.desk(21).querySelector('.name small').textContent,'');
 assert.doesNotMatch(ui.panel.textContent,/名片仅自己可见|官网名片|退出共创开发|隐藏账号名片/);
 assert(!ui.panel.querySelector('[data-close]')&&!ui.panel.querySelector('[data-refresh]'));
 assert(!ui.button('同意展示名片并加入共创')&&!ui.button('认领任务'));
 ui.state.connected=true;ui.state.seq++;await ui.poll();
 assert(!ui.calls.some(p=>p.action==='join'));
 ui.state.local={...localView(),member:71};
 await ui.notify(true);await flush();
 assert(!ui.calls.some(p=>p.action==='join'),'legacy desktops without owner verification stay read-only');
 const owner=await openDirectory({local:{...localView(),member:71}});
 owner.state.connected=true;await owner.poll();await owner.poll();
 assert.deepEqual(owner.calls.filter(p=>p.action==='join'),[{action:'join',seat:71,joined:true,accountCard:true,request:'local-1'}]);
 assert(!owner.calls.some(p=>['profile','visibility','copyGrant','discuss'].includes(p.action)));
 assert(owner.button('认领任务'));
 owner.state.connected=false;owner.state.seq++;await owner.poll();
 assert(!owner.button('认领任务'));
});

test('a joined owner receives only community card visibility and approval remains reachable for an admin',async()=>{
 const ui=await openDirectory({local:{...localView(),member:71}});
 ui.state.joined=ui.state.connected=ui.state.admin=true;
 await ui.poll();await ui.poll();
 assert.deepEqual(ui.calls.filter(p=>['profile','join','visibility'].includes(p.action)),
  [{action:'profile',seat:71,accountCard:true,request:'local-1'}]);
 assert(ui.button('待审批源码 0'));
 assert(ui.button('认领任务'));
 assert.doesNotMatch(ui.panel.textContent,/已向共创成员展示账号名片|公开官网名片|隐藏账号名片|退出共创开发/);
});

test('unavailable or mismatched bindings do not publish, repeated missed receipts do not repeat a write',async()=>{
 const ui=await openDirectory({local:{...localView(),member:19}});
 ui.state.connected=true;await ui.poll();
 assert(!ui.calls.some(p=>p.action==='join'));
 ui.state.local={...localView(),member:71};ui.state.enrollmentError=true;
 await ui.poll();await ui.poll();
 assert.equal(ui.calls.filter(p=>p.action==='join').length,1);
 assert(!ui.button('认领任务'));
 assert(!ui.calls.some(p=>p.action==='visibility'));
 assert.match(ui.panel.querySelector('footer').textContent,/接入待确认/);
 ui.state.joined=true;ui.state.enrollmentError=false;
 await ui.poll();
 assert.doesNotMatch(ui.panel.querySelector('footer').textContent,/接入待确认/);
});

test('account flags can change on an unchanged issue revision, and website-visible cards remain untouched',async()=>{
 const ui=await openDirectory({local:{...localView(),member:71}});
 ui.state.unchanged=ui.state.connected=ui.state.visible=true;
 await ui.poll();
 assert(!ui.calls.some(p=>['join','profile','visibility'].includes(p.action)));
 ui.state.visible=false;
 await ui.poll();await ui.poll();
 assert.deepEqual(ui.calls.filter(p=>['join','profile','visibility'].includes(p.action)),
  [{action:'join',seat:71,joined:true,accountCard:true,request:'local-1'}]);
 assert(ui.button('认领任务'));
});

test('a late automatic enrollment reply after sign-out cannot issue another read or enable the old seat',async()=>{
 const ui=await openDirectory({local:{...localView(),member:71}});
 let finish;
 ui.state.connected=true;
 ui.state.enrollmentWait=new Promise(resolve=>{finish=resolve;});
 const pending=ui.poll();await flush();
 assert.equal(ui.calls.filter(p=>p.action==='join').length,1);
 ui.state.signedOut=true;
 await ui.notify(false);await flush();
 const count=ui.calls.length;
 finish({ok:true});await pending;
 assert.equal(ui.calls.length,count);
 assert.equal(ui.scope.dataset.state,'signedOut');
 assert(!ui.button('认领任务'));
});

test('a closed workbench polls more slowly and backs off while disconnected',async()=>{
 const ui=await openDirectory();
 assert.deepEqual(ui.delays(),[20000]);
 ui.state.offline=true;
 for(const expected of [10000,20000,40000,60000,60000]){
  await ui.poll();assert.deepEqual(ui.delays(),[expected]);
 }
 ui.state.offline=false;await ui.poll();
 assert.deepEqual(ui.delays(),[20000]);
});

test('unconnected login retains its own card without redundant joining instructions',async()=>{
 const ui=await openDirectory({empty:true});
 assert(!ui.calls.some(p=>p.action==='grants'));
 assert.match(ui.panel.querySelector('.gl-my-seat').textContent,/青河.*已登录/);
 assert.doesNotMatch(ui.panel.textContent,/未接入项目领导工位/);
 ui.desk(71).publicDetail.mount(ui.pane);await flush();
 assert.equal(ui.pane.querySelector('.gl-pop-head b').textContent,'青河');
 assert.equal(ui.pane.querySelector('.gl-avatar img').src,'data:image/png;base64,AQ==');
 assert.doesNotMatch(ui.pane.textContent,/确认共创意愿/);
 assert.equal(ui.pane.querySelector('.gl-pop-bio').hidden,true);
 ui.state.connected=true;ui.state.seq++;await ui.poll();
 assert.equal(ui.pane.querySelector('.gl-pop-bio').hidden,true);
});

test('a disconnected desk clears stale work and reloads when the connection recovers',async()=>{
 const ui=await openDirectory();
 ui.desk(21).publicDetail.mount(ui.pane);await flush();
 const agenda=ui.pane.querySelector('.gl-agenda');
 assert.match(agenda.textContent,/当前议题/);
 ui.state.offline=true;
 for(let n=0;n<2;n++){
  await ui.poll();
  assert.equal(ui.scope.querySelector('.gl-sync').dataset.sync,'retrying');
  assert.match(agenda.textContent,/当前议题/);assert.equal(ui.desk(21).dataset.online,'true');
 }
 await ui.poll();
 assert.equal(ui.scope.querySelector('.gl-sync').dataset.sync,'offline');
 assert.equal(ui.desk(21).dataset.online,'unknown');
 assert.match(agenda.textContent,/连接中断/);
 assert.doesNotMatch(agenda.textContent,/当前议题|议程同步/);
 ui.state.offline=false;await ui.poll();
 assert.match(agenda.textContent,/当前议题/);
});

test('public usernames, own private name and hidden cards remain distinct on desks, details and overview',async()=>{
 const ui=await openDirectory({
  viewerCard:{username:'清溪本人名',station:'开发席'},
  roster:[
   {id:21,name:'青禾',username:'青禾公开名',accountCard:true,joined:true,online:true},
   {id:91,name:'隐藏姓名',username:'私有登录名',nickname:'私有昵称',bio:'私有简介',accountCard:false,
    station:'整理工位',hasAvatar:true,online:false}
  ]
 });
 const shown={21:'青禾公开名',71:'清溪本人名',91:'整理工位'};
 assert.deepEqual(Object.fromEntries(ui.office.overviewRows().map(r=>[r.id.slice(7),r.name])),shown);
 for(const [k,expected] of Object.entries(shown)){
  const desk=ui.desk(Number(k));
  assert.equal(desk.querySelector('.name span').textContent,expected);
  desk.publicDetail.mount(ui.pane);await flush();
  assert.equal(ui.pane.querySelector('.gl-pop-head b').textContent,expected);
  assert.doesNotMatch(ui.pane.textContent,/隐藏姓名|私有登录名|私有昵称|私有简介/);
  desk.publicDetail.release();
 }
 assert(!ui.calls.some(p=>p.action==='avatar'&&p.seat===91));
});

test('overview includes both desks, highlights only self and forgets the previous identity on logout',async()=>{
 const ui=await openDirectory();
 const rows=ui.office.overviewRows();
 assert.deepEqual(rows.map(r=>r.id).sort(),['public:21','public:71']);
 for(const row of rows){
  assert.deepEqual(Object.keys(row).sort(),['id','name','point','shortTitle','state']);
  assert(Number.isFinite(row.point.x)&&Number.isFinite(row.point.y));
 }
 assert.match(ui.desk(71).style.transform,/scale\(1\.14\)$/);
 assert.match(ui.desk(21).style.transform,/scale\(1\)$/);
 ui.state.signedOut=true;await ui.notify(false);await flush();
 assert.deepEqual(ui.office.overviewRows(),[]);
 assert(!ui.desk(71)&&!ui.desk(21));
});

test('opening a peer desk reads only its matched work and never adds a sender or join action',async()=>{
 const ui=await openDirectory();
 ui.desk(21).publicDetail.mount(ui.pane);await flush();
 const agenda=ui.pane.querySelector('.gl-agenda');
 assert.match(agenda.textContent,/后端组.*议程同步.*当前议题.*文件索引.*src\/index.mjs/);
 assert(!agenda.textContent.includes('不应出现'));
 const readOnly=()=>assert(!ui.pane.all().some(n=>['input','textarea','form'].includes(n.tag)||
  n.tag==='button'&&/发送|邀请|加入|接入|退出|认领/.test(n.textContent)));
 readOnly();
 agenda.all().find(n=>n.tag==='button'&&n.textContent==='下一页').onclick();
 await flush();assert.match(agenda.textContent,/早期议题/);
 assert.deepEqual(ui.calls.filter(p=>p.member).map(p=>[p.member,p.offset]),[[21,0],[21,12]]);
 readOnly();
 assert(!ui.calls.some(p=>['peer_send','join','profile','discuss','claim'].includes(p.action)));
});

test('late agenda replies cannot populate another member’s open desk',async()=>{
 const ui=await openDirectory();ui.state.hold=true;
 ui.desk(21).publicDetail.mount(ui.pane);await flush();
 ui.desk(21).publicDetail.release();ui.state.hold=false;
 ui.desk(71).publicDetail.mount(ui.pane);await flush();
 ui.settle({ok:true,seat:71,issues:[{title:'迟到的议题',proposer:21,tasks:[]}]});
 await flush();
 assert.equal(ui.pane.querySelector('.gl-pop-head b').textContent,'青河');
 assert.match(ui.pane.textContent,/当前议题/);
 assert.doesNotMatch(ui.pane.textContent,/迟到的议题/);
});

async function mount(action){
 const {doc,scope,timers}=dom();
 const ipcRenderer=new EventEmitter(),writes=[],calls=[],held=[];
 const state={seat:11,admin:true,canMerge:true,joined:true,revision:3,digest,phase:'open'};
 const task={id:12,title:'复验',paths:['sample.mjs'],seat:22,change:33,review:action==='merge'?evidence:'',stage:action==='merge'?'verified':'submitted'};
 const hold=kind=>{
  let release;
  const promise=new Promise(resolve=>{release=resolve});
  held.push({kind,promise});return release;
 };
 const respond=p=>{
  const {seat,revision,phase,joined,admin,canMerge,digest}=state;
  if(!seat)return {ok:false,state:'signedOut'};
  switch(p.action){
   case 'agenda':return {ok:true,seat,seq:revision,joined,admin,canMerge,issues:[{
    id:70,title:'合成议题',phase,revision,participants:[],summary:'隔离验证',acceptance:'可复验',tasks:[{...task,digest}]
   }]};
   case 'inspect':return {ok:true,seat,admin,canMerge,candidate:{id:33,issue:70,task:12,seat:22,state:task.stage,digest,
    nova:{state:'approved',reason:'核验通过',checks:Object.fromEntries(['safety','conflict','functionality','decision'].map(key=>[key,{pass:true,basis:key+' 检查依据'}]))},patch:[{path:'sample.mjs',original:'a\n',content:'b\n'}]}};
   case 'grants':return {ok:true,grants:[]};
   case 'directory':return {ok:true,seat,seats:[],edges:[]};
   case 'review':case 'merge':writes.push(structuredClone(p));return {ok:true,issue:70};
   default:throw Error('unexpected request '+p.action);
  }
 };
 ipcRenderer.invoke=async(channel,p)=>{
  assert.equal(channel,'link:growth');
  calls.push(p.action);
  const result=respond(p);
  if(held[0]?.kind===p.action)return await held.shift().promise??result;
  return result;
 };
 // Exercise the production preload with in-memory IPC only.
 let api;
 const contextBridge={exposeInMainWorld(name,value){assert.equal(name,'linkDesktop');api=value}};
 runInNewContext(preload,{document:doc,process:{argv:['--aieyra-extension-kind=link','--aieyra-link-cloud']},
  require(name){assert.equal(name,'electron');return {contextBridge,ipcRenderer}}});
 bindGrowthOffice(api,doc,{closeStation(){},refreshStation(){}});
 await flush();
 const panel=doc.getElementById('growth-details'),editor=panel.querySelector('.gl-editor');
 const button=()=>editor.all().find(n=>n.tag==='button'&&n.textContent===labels[action]);
 const click=()=>{
  const b=button();assert(b?.isConnected&&!b.disabled);
  for(let n=b;n;n=n.parent)assert(!n.hidden&&!n.inert);
  return b.onclick();
 };
 const reveal=()=>doc.getElementById('open-growth').onclick();
 const openReview=async()=>{
  reveal();await panel.all().find(n=>n.tag==='button'&&n.textContent==='查看改动').onclick();
  return editor.querySelector('textarea');
 };
 const note=await openReview();assert(note);
 for(const title of ['安全','冲突','功能','决策'])assert(editor.all().some(n=>n.textContent?.startsWith(title+' · ')&&n.textContent.endsWith('检查依据')));
 note.value=evidence;note.focus();note.setSelectionRange(2,7,'backward');
 const preserved=()=>{
  assert(editor.querySelector('textarea')===note,'the original review field must stay mounted');
  assert.equal(note.value,evidence);
  assert.deepEqual([note.selectionStart,note.selectionEnd,note.selectionDirection],[2,7,'backward']);
 };
 const show=(kind,value)=>{
  if(kind==='details')return value===panel.hidden?reveal():undefined;
  if(kind==='window')return ipcRenderer.emit('extension:visibility',{}, {visible:value});
  assert.equal(kind,'document');doc.hidden=!value;doc.visibility();
 };
 const notify=async()=>{
  ipcRenderer.emit('link:identity-changed',{},!!state.seat);
  await flush();
 };
 const poll=async()=>{
  assert.equal(timers.size,1);const [[key,fn]]=timers;timers.delete(key);await fn();
 };
 return {state,task,doc,writes,calls,hold,note,preserved,show,notify,poll,click,button,openReview,status:()=>panel.querySelector('footer').textContent};
}

for(const action of ['review','merge','return']){
 for(const channel of ['details','window','document']){
  for(const pending of ['inspect','agenda'])test(action+' / '+channel+' hides during '+pending,async()=>{
   const ui=await mount(action),release=ui.hold(pending);
   const result=ui.click();await flush();assert.equal(ui.calls.at(-1),pending);
   ui.show(channel,false);
   if(pending==='inspect')ui.show(channel,true);
   release();await result;await flush();
   if(pending==='agenda')ui.show(channel,true);
   await flush();
   assert.equal(ui.writes.length,0);ui.preserved();
   assert.match(ui.status(),/核对已中断/);
   await ui.click();
   assert.equal(ui.writes.length,1);
   const base={issue:70,revision:3,task:12,change:33,digest,seat:11,request:'local-1'};
   assert.deepEqual(ui.writes[0],action==='merge'?{...base,action}:{...base,action:'review',pass:action==='review',evidence});
  });
 }
}
for(const action of ['review','merge']){
 test(action+' / hiding after dispatch still accepts the existing receipt, double click cannot repeat it',async()=>{
  const ui=await mount(action),release=ui.hold(action);
  const first=ui.click();await flush();await ui.click();
  assert.equal(ui.writes.length,1);
  ui.show('window',false);release();await first;ui.show('window',true);await flush();
  assert.equal(ui.writes.length,1);assert.equal(ui.note.isConnected,false);
  assert.match(ui.status(),/已收到(复核|合并)回执/);
 });
 test(action+' / edits after dispatch survive a late success',async()=>{
  const ui=await mount(action),release=ui.hold(action);
  const first=ui.click();await flush();
  ui.note.value+='，追加';ui.show('document',false);release();await first;
  ui.show('document',true);await flush();
  assert.equal(ui.note.value,evidence+'，追加');assert(ui.note.isConnected);
  assert.match(ui.status(),/之后编辑的内容没有提交/);
  assert.equal(ui.writes.length,1);assert(ui.button().disabled);
 });
 test(action+' / interrupted preflight preserves an earlier request for explicit retry',async()=>{
  const ui=await mount(action),fail=ui.hold(action);
  const first=ui.click();await flush();fail({ok:false,error:'模拟断线'});await first;
  const hold=ui.hold('agenda'),retry=ui.click();await flush();
  ui.show('window',false);ui.show('window',true);hold();await retry;
  assert.equal(ui.writes.length,1);ui.preserved();
  await ui.click();assert.equal(ui.writes.length,2);assert.deepEqual(ui.writes[1],ui.writes[0]);
 });
 test(action+' / a sign-in notification before dispatch requires fresh consent',async()=>{
  const ui=await mount(action),release=ui.hold('agenda');
  const pending=ui.click();await flush();assert.equal(ui.calls.at(-1),'agenda');
  await ui.notify();release();await pending;ui.preserved();
  assert.deepEqual(ui.writes,[]);
  await ui.click();assert.equal(ui.writes.length,1);
 });
 test(action+' / a late receipt across a verified renewal only reuses its ID on explicit retry',async()=>{
  const ui=await mount(action),release=ui.hold(action);
  const pending=ui.click();await flush();assert.equal(ui.writes.length,1);
  await ui.notify();release();await pending;ui.preserved();
  assert.equal(ui.writes.length,1);
  await ui.click();assert.equal(ui.writes.length,2);assert.deepEqual(ui.writes[1],ui.writes[0]);
 });
 test(action+' / silent withdrawal disables consent and retains evidence',async()=>{
  const ui=await mount(action);ui.state.phase='withdrawn';ui.state.revision++;
  await ui.poll();assert.match(ui.status(),/议题已撤回/);
  assert(ui.button().disabled);assert.equal(ui.writes.length,0);ui.preserved();
 });
 for(const stage of ['agenda','inspect','directory','grants'])test(action+' / repeat identity during '+stage+' rechecks the same seat and selection',async()=>{
  const ui=await mount(action),old=ui.hold(stage);
  const renewal=ui.calls.length;
  await ui.notify();assert(ui.calls.slice(renewal).includes(stage));
  const start=ui.calls.length;
  await ui.notify();ui.preserved();
  assert.deepEqual(ui.calls.slice(start),['agenda','inspect','directory','grants']);
  assert.equal(ui.doc.activeElement,ui.note);
  old({ok:false,error:'迟到的旧回执'});await flush();ui.preserved();
  assert.equal(ui.writes.length,0);await ui.click();assert.equal(ui.writes.length,1);
 });
 for(const [change,value] of [['seat',0],['seat',31],['canMerge',false],['admin',false],['revision',4],['digest','b'.repeat(64)],['phase','withdrawn']]){
  test(action+' / second identity notification invalidates '+change+'='+String(value).slice(0,10),async()=>{
   const ui=await mount(action),old=ui.hold('inspect');
   await ui.notify();ui.state[change]=value;
   await ui.notify();old();await flush();
   assert(!ui.note.isConnected);assert(!ui.button());assert.equal(ui.writes.length,0);
  });
 }
}
for(const [field,value] of [['seat',32],['admin',false],['canMerge',false],['joined',false]]){
 test('a replacement identity check cannot accept inconsistent inspection metadata / '+field,async()=>{
  const ui=await mount('merge'),first=ui.hold('inspect');
  await ui.notify();
  const second=ui.hold('inspect');await ui.notify();
  second({ok:true,[field]:value,candidate:{digest,nova:{state:'approved'}}});
  await flush();first();await flush();
  assert(!ui.note.isConnected);assert(!ui.button());assert.deepEqual(ui.writes,[]);
 });
}
test('a late write after an account change cannot clear the new review',async()=>{
 const ui=await mount('review'),finish=ui.hold('review'),first=ui.click();
 await flush();assert.equal(ui.writes.length,1);
 ui.state.seat=31;await ui.notify();
 const next=await ui.openReview();next.value='新工位复核依据';
 finish();await first;await flush();
 assert(!ui.note.isConnected);assert(next.isConnected);assert.equal(next.value,'新工位复核依据');
 assert.equal(ui.writes.length,1);
 assert.doesNotMatch(ui.status(),/已收到复核回执/);
});

// A committed message can lose its first reply. The server deduplicates by
// submitting seat and request id, and rejects a changed payload under that id.
async function messageFixture(kind){
 const {doc,scope,timers}=dom(),writes=[],receipts=new Map();
 const state={seat:11,issue:101,revision:1,offline:false,signedOutWrite:false,firstWriteOk:false};
 let identity,heldWrite=null,heldAgenda=null;
 const gate=slot=>new Promise(resolve=>{slot.resolve=resolve;});
 const api={
  onIdentityChanged(fn){identity=fn;},
  async growth(p){
   if(p.action==='agenda'&&heldAgenda){const h=heldAgenda;heldAgenda=null;await h.promise;}
   const {seat,issue,revision}=state;
   if(state.offline&&['agenda','directory'].includes(p.action))return {ok:false,state:'offline',error:'网络短暂中断'};
   if(!seat)return {ok:false,state:'signedOut'};
   switch(p.action){
    case 'agenda':return {ok:true,seat,seq:issue,admin:true,canMerge:true,joined:true,issues:[
     {id:issue,title:'议题',phase:'open',revision,participants:[],tasks:[]}]};
    case 'directory':return {ok:true,seat,seats:[{id:22,name:'协作者',joined:true,updated:1}],edges:[]};
    case 'grants':return {ok:true,grants:[]};
    case 'room':return {ok:true,messages:[]};
    case 'discuss':{
     if(state.signedOutWrite)return {ok:false,state:'signedOut',error:'账号已退出'};
     const key=seat+'/'+p.request;
     writes.push(structuredClone(p));
     if(receipts.has(key))assert.deepEqual(receipts.get(key),p);
     else receipts.set(key,structuredClone(p));
     if(heldWrite){const h=heldWrite;heldWrite=null;return await h.promise;}
     return writes.length===1&&!state.firstWriteOk?{ok:false,error:'回执丢失'}:{ok:true};
    }
    default:throw Error(p.action);
   }
  }
 };
 const pane=doc.createElement('aside');doc.body.append(pane);
 const release=()=>scope.querySelector('.gl-desk')?.publicDetail.release();
 bindGrowthOffice(api,doc,{closeStation:release,refreshStation(){},createRoleRing:()=>doc.createElement('i'),paintRoleRing(){}});
 await flush();
 const panel=doc.getElementById('growth-details'),editor=panel.querySelector('.gl-editor');
 const open=()=>doc.getElementById('open-growth').onclick();
 const close=()=>{if(!panel.hidden)open();};
 const button=label=>panel.all().find(n=>n.tag==='button'&&n.textContent===label);
 const poll=async()=>{assert.equal(timers.size,1);const [[id,fn]]=timers;timers.delete(id);await fn();await flush();};
 const holdWrite=()=>{const h={};h.promise=gate(h);heldWrite=h;return res=>h.resolve(res);};
 const holdAgenda=()=>{const h={};h.promise=gate(h);heldAgenda=h;return ()=>h.resolve();};
 open();
 if(kind==='room')await panel.querySelector('[data-room]').onclick();
 else await button('工位讨论').onclick();
 const input=editor.querySelector('textarea'),sendBtn=button('发送'),submit=()=>sendBtn.onclick();
 input.value='仅发送一次';input.focus();input.setSelectionRange(1,4,'backward');
 return {doc,scope,pane,state,editor,input,sendBtn,panel,submit,open,close,poll,writes,receipts,holdWrite,holdAgenda,renew:()=>identity(!!state.seat)};
}

for(const kind of ['room','discussion'])test(kind+' / changing the selected issue never retargets a pending message',async()=>{
 const ui=await messageFixture(kind);
 await ui.submit();ui.state.issue=102;await ui.poll();await ui.renew();
 assert.equal(ui.writes.length,1);await ui.submit();
 if(kind==='room'){
  assert.equal(ui.writes.length,2);assert.deepEqual(ui.writes[1],ui.writes[0]);assert.equal(ui.writes[0].issue,undefined);
 }else{
  assert.equal(ui.input.isConnected,false);assert.equal(ui.writes.length,1);assert.equal(ui.writes[0].issue,101);
 }
 assert.equal(ui.receipts.size,1);
});
test('hidden discussion blocks a canvas replacement until its receipt is confirmed',async()=>{
 const ui=await messageFixture('discussion'),{doc,editor,panel}=ui;
 await ui.submit();ui.close();
 const renewing=ui.renew();ui.close();await renewing;await flush();
 doc.activeElement=null;doc.documentElement=doc.body;
 doc.querySelector=q=>q.includes('#growth-details .gl-editor:not(:empty)')&&editor.childElementCount?editor:null;
 const win={...doc.defaultView,getSelection:()=>null,removeEventListener(){}};
 let replacements=0;
 const update=createCanvasUpdate({doc,win,blocked:()=>false,wake(){},replace(){replacements++;},settle:0});
 assert(panel.hidden);
 update.observe('next');update.observe('next');assert.equal(replacements,0);
 ui.open();await ui.submit();ui.close();await flush();
 assert.equal(ui.receipts.size,1);
 update.observe('next');assert.equal(replacements,1);
 update.close();
});
for(const kind of ['discussion','room']){
 test(kind+' / hidden pending message survives repeated same-seat notices',async()=>{
  const ui=await messageFixture(kind);await ui.submit();ui.close();
  if(kind==='room')ui.state.issue=102;
  await Promise.all([ui.renew(),ui.renew()]);
  assert(ui.panel.hidden&&ui.editor.childElementCount>0);
  assert(ui.input.isConnected);assert.equal(ui.input.value,'仅发送一次');
  assert.deepEqual([ui.input.selectionStart,ui.input.selectionEnd,ui.input.selectionDirection],[1,4,'backward']);
  ui.open();assert.equal(ui.writes.length,1);await ui.submit();
  assert.deepEqual(ui.writes[1],ui.writes[0]);assert.equal(ui.receipts.size,1);
 });
 for(const next of [0,31])test(kind+' / hidden draft is removed on seat '+next,async()=>{
  const ui=await messageFixture(kind);await ui.submit();ui.close();
  ui.state.seat=next;await ui.renew();await flush();
  assert(!ui.input.isConnected);assert.equal(ui.writes.length,1);
 });
}
for(const key of ['issue','revision'])test('an issue discussion must not move to another '+key,async()=>{
 const ui=await messageFixture('discussion');await ui.submit();ui.close();
 ui.state[key]++;await ui.renew();await flush();
 assert(!ui.input.isConnected);assert.equal(ui.writes.length,1);
});

// SQLite commits the new stage and revision before the renderer sees its reply.
async function commitAndEdit(action){
 const ui=await mount(action),release=ui.hold(action==='merge'?'merge':'review');
 const sent=ui.click();await flush();assert.equal(ui.writes.length,1);
 ui.state.revision++;
 ui.state.phase=action==='merge'?'merged':action==='review'?'review':'development';
 ui.task.stage=action==='merge'?'merged':action==='review'?'verified':'returned';
 ui.task[action==='merge'?'mergedBy':'reviewer']=ui.state.seat;
 ui.note.value+='，仅在原单之后续写';ui.note.focus();ui.note.setSelectionRange(3,9,'backward');
 return {ui,finish:async()=>{release();await sent;await flush();}};
}
for(const action of ['review','return','merge']){
 for(const order of ['before','after'])test(action+' / keep edits on the same seat renewed '+order+' the receipt',async()=>{
  const {ui,finish}=await commitAndEdit(action);
  if(order==='after')await finish();
  await ui.notify();
  if(order==='before')await finish();
  for(let i=0;i<2;i++){
   assert(ui.note.isConnected&&ui.button().disabled);
   assert.equal(ui.note.value,evidence+'，仅在原单之后续写');
   assert.equal(ui.doc.activeElement,ui.note);
   assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[3,9,'backward']);
   assert.match(ui.status(),/没有提交/);
   assert.equal(ui.writes.length,1);
   if(!i){ui.show('window',false);ui.show('window',true);await ui.notify();}
  }
  if(action!=='merge')assert.equal(ui.writes[0].evidence,evidence);
 });
 for(const field of ['seat','admin','canMerge','joined','actor','digest','phase','change']){
  test(action+' / post-commit renewal must reject changed '+field,async()=>{
   const {ui,finish}=await commitAndEdit(action),late=ui.hold('inspect');
   await ui.notify();
   if(field==='actor')ui.task[action==='merge'?'mergedBy':'reviewer']=31;
   else if(field==='change')ui.task.change++;
   else ui.state[field]=({seat:31,digest:'b'.repeat(64),phase:'withdrawn'})[field]??false;
   await ui.notify();late();await finish();
   assert(!ui.note.isConnected&&!ui.button());assert.equal(ui.writes.length,1);
  });
 }
}

// A pointer click moves focus from the note to the submit button. Chromium
// keeps the textarea range but cannot copy it while the document body has focus.
async function clickedMerge(){
 const ui=await mount('merge'),release=ui.hold('merge');
 const local=evidence+'，未提交的不同意见';
 ui.note.value=local;ui.note.setSelectionRange(2,7,'backward');
 ui.button().focus();assert.equal(ui.doc.activeElement,ui.button());
 const result=ui.click();await flush();
 assert.equal(ui.writes.length,1);assert(!('evidence' in ui.writes[0]));
 ui.task.stage='merged';ui.task.mergedBy=ui.state.seat;
 ui.state.revision++;ui.state.phase='merged';
 return {ui,local,finish:async()=>{release();await result;await flush();}};
}

// A merge references the existing review. Its payload has no new evidence.
for(const renewal of ['none','before','after']){
 test('merge / preserve a pre-click edit through renewal '+renewal,async()=>{
  const {ui,local,finish}=await clickedMerge();
  if(renewal==='before')await ui.notify();
  await finish();
  if(renewal==='after')await ui.notify();
  assert.equal(ui.writes.length,1);assert(ui.note.isConnected);
  assert(ui.button().disabled);assert.match(ui.status(),/没有提交/);
  assert.equal(ui.note.value,local);
  assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[2,7,'backward']);
  assert(ui.doc.activeElement===ui.note,'the note must be focused for direct copy');
 });
}

test('merge / last renewal restores the note before either late reply arrives',async()=>{
 const {ui,finish}=await clickedMerge(),late=ui.hold('inspect');
 await ui.notify();await ui.notify();
 assert(ui.doc.activeElement===ui.note&&ui.button().disabled);
 assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[2,7,'backward']);
 const next=ui.doc.getElementById('growth-details').querySelector('[data-room]');
 next.focus();late();await finish();
 assert(ui.doc.activeElement===next);assert.equal(ui.writes.length,1);
});
for(const move of ['other','body','room','details','window','document','seat','logout','digest']){
 test('merge / interrupted focus restoration respects '+move,async()=>{
  const {ui,local,finish}=await clickedMerge(),late=ui.hold('inspect');
  await ui.notify();
  const panel=ui.doc.getElementById('growth-details');
  assert(panel.querySelector('footer').contains(ui.doc.activeElement));
  const invalid=['seat','logout','digest'].includes(move);
  let chosen;
  if(move==='other'){
   chosen=ui.doc.createElement('button');ui.doc.body.append(chosen);chosen.focus();
  }else if(move==='room'){chosen=panel.querySelector('[data-room]');chosen.focus();}
  else if(move==='body')ui.doc.activeElement=chosen=ui.doc.body;
  else if(invalid){
   if(move==='digest')ui.state.digest='b'.repeat(64);
   else ui.state.seat=move==='seat'?31:0;
   await ui.notify();
  }else ui.show(move,false);
  late();await flush();await finish();
  assert(ui.doc.activeElement!==ui.note);
  if(chosen)assert(ui.doc.activeElement===chosen);
  if(invalid)assert(!ui.note.isConnected);
  else{
   assert(ui.note.isConnected&&ui.button().disabled);assert.equal(ui.note.value,local);
   assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[2,7,'backward']);
  }
  assert.equal(ui.writes.length,1);
 });
}
for(const at of ['before','during']){
 for(const mutation of ['same','seat','logout','digest','revision','canMerge']){
  test('collapsed review / close '+at+' renewal, '+mutation,async()=>{
   const ui=await mount('review');
   if(at==='before')ui.show('details',false);
   const release=ui.hold('agenda');await ui.notify();
   if(at==='during')ui.show('details',false);
   if(mutation!=='same'){
    const [key,value]=({seat:['seat',47],logout:['seat',0],digest:['digest','d'.repeat(64)],revision:['revision',8],canMerge:['canMerge',false]})[mutation];
    ui.state[key]=value;
   }
   await ui.notify();release();await flush();await flush();
   if(mutation==='same'){
    ui.show('details',true);ui.preserved();
    assert(ui.calls.includes('inspect'));assert(!ui.button().disabled);
   }else assert(!ui.note.isConnected);
   assert.equal(ui.writes.length,0);
  });
 }
}



test('verified task / return sends edited evidence instead of the approved note',async()=>{
 const ui=await mount('merge');
 ui.note.value='需补充端到端复测';
 const editor=ui.doc.getElementById('growth-details').querySelector('.gl-editor');
 const reject=editor.all().find(n=>n.tag==='button'&&n.textContent===labels.return);
 await reject.onclick();await flush();
 assert.equal(ui.writes.length,1);
 const [p]=ui.writes;
 assert.equal(p.action,'review');assert.equal(p.pass,false);
 assert.equal(p.evidence,'需补充端到端复测');assert(!ui.note.isConnected);
});
test('collapsed review / one sign-in rechecks agenda and candidate before reopening',async()=>{
 const ui=await mount('review');
 ui.show('details',false);
 const start=ui.calls.length,release=ui.hold('inspect');
 await ui.notify();
 assert.deepEqual(ui.calls.slice(start),['agenda','inspect']);
 assert(ui.doc.getElementById('growth-details').hidden);
 release();await flush();await flush();
 assert(ui.doc.getElementById('growth-details').hidden);
 ui.show('details',true);ui.preserved();assert.equal(ui.writes.length,0);
});

for(const kind of ['room','discussion']){
 test(kind+' / dropped receipt survives transient offline poll then same-seat reconnect and retries with original request ID',async()=>{
  const ui=await messageFixture(kind);
  await ui.submit();
  assert.equal(ui.writes.length,1);
  assert.equal(ui.receipts.size,1);
  // Transient offline blip during background poll flips synced=false before reconnect arrives.
  ui.state.offline=true;
  await ui.poll();
  ui.state.offline=false;
  await ui.renew();
  assert(ui.input.isConnected,'same-seat reconnect after offline poll must preserve draft input');
  assert.equal(ui.input.value,'仅发送一次');
  assert.deepEqual([ui.input.selectionStart,ui.input.selectionEnd,ui.input.selectionDirection],[1,4,'backward']);
  await ui.submit();
  assert.equal(ui.writes.length,2);
  assert.deepEqual(ui.writes[1],ui.writes[0],'retry must reuse original request ID');
  assert.equal(ui.receipts.size,1,'ledger must retain exactly 1 committed message');
 });

 test(kind+' / dropped receipt after transient offline poll still isolates account switch to another seat',async()=>{
  const ui=await messageFixture(kind);
  await ui.submit();
  ui.state.offline=true;
  await ui.poll();
  ui.state.offline=false;
  ui.state.seat=31;
  await ui.renew();
  assert(!ui.input.isConnected,'switching to seat 31 after offline poll must clear seat 11 draft');
  await ui.submit();
  assert.equal(ui.writes.filter(w=>w.seat===31).length,0,'old draft must never transmit under seat 31');
  assert.equal(ui.receipts.size,1);
 });
}

test('room / changes to unrelated issues and overlapping renewals preserve the group draft',async()=>{
 const ui=await messageFixture('room');
 await ui.submit();
 // Room-wide messages have no issue target.
 ui.state.revision=2;
 await Promise.all([ui.renew(),ui.renew()]);
 assert(ui.input.isConnected,'group draft must survive unrelated issue revision bump and overlapping same-seat renewals');
 assert.equal(ui.input.value,'仅发送一次');
 assert.deepEqual([ui.input.selectionStart,ui.input.selectionEnd,ui.input.selectionDirection],[1,4,'backward']);
 await ui.submit();
 assert.equal(ui.writes.length,2);
 assert.deepEqual(ui.writes[1],ui.writes[0]);
 assert.equal(ui.receipts.size,1);
});

test('discussion / a revision change invalidates the issue-bound draft',async()=>{
 const ui=await messageFixture('discussion');
 await ui.submit();
 ui.state.revision=2;
 await ui.renew();
 assert(!ui.input.isConnected,'issue-bound discussion must clear when bound issue revision changes');
 assert.equal(ui.receipts.size,1);
});

for(const kind of ['discussion','room']){
 test(kind+' / explicit retry receiving signedOut clears stale draft immediately instead of keeping previous account text',async()=>{
  const ui=await messageFixture(kind);
  await ui.submit();
  ui.state.signedOutWrite=true;
  await ui.submit();
  assert(!ui.input.isConnected,'signedOut write rejection must clear stale account draft immediately');
  assert.equal(ui.receipts.size,1);
 });
}

for(const kind of ['room','discussion']){
 for(const mode of ['lost','success']){
  test(kind+' / same-seat renewal before the reply ('+mode+') preserves the editor and request identity',async()=>{
   const ui=await messageFixture(kind);
   const settleWrite=ui.holdWrite();
   const firstSend=ui.submit();
   await flush();
   assert.equal(ui.writes.length,1);
   assert.equal(ui.panel.attrs['aria-busy'],'true');
   await ui.submit();assert.equal(ui.writes.length,1,'busy editor must block duplicate submits');
   await ui.renew();await flush();
   assert.equal(ui.input.isConnected,true);
   assert.equal(ui.writes.length,1,'renewal cannot replay a write');
   settleWrite(mode==='lost'?{ok:false,error:'回执丢失'}:{ok:true});
   await firstSend;
   await flush();
   // A lost receipt allows manual retry with the text, selection and original request ID.
   assert.equal(ui.input.isConnected,true);
   assert.equal(ui.editor.hidden,false);
   assert.equal(ui.panel.attrs['aria-busy'],undefined);
   assert.equal(ui.input.value,'仅发送一次');
   assert.deepEqual([ui.input.selectionStart,ui.input.selectionEnd,ui.input.selectionDirection],[1,4,'backward']);
   await ui.submit();
   await flush();
   assert.equal(ui.writes.length,2,'explicit retry must send after unlock');
   assert.deepEqual(ui.writes[1],ui.writes[0],'retry must reuse original request ID');
   assert.equal(ui.receipts.size,1,'ledger must stay at 1 committed entry');
  });
 }

 test(kind+' / discussion settling during active validation stays locked until validation completes (anti-double-send)',async()=>{
  const ui=await messageFixture(kind);
  const settleWrite=ui.holdWrite();
  const firstSend=ui.submit();
  await flush();
  const finishAgenda=ui.holdAgenda();
  const renewing=ui.renew();
  await flush();
  // A discussion settles WHILE same-seat validation is still awaiting agenda.
  settleWrite({ok:false,error:'回执丢失'});
  await firstSend;
  await flush();
   assert.equal(ui.editor.hidden,true);
   assert.equal(ui.panel.attrs['aria-busy'],'true');
  await ui.submit();
  assert.equal(ui.writes.length,1,'must not double-send during active validation');
  // Validation finishes for same seat -> controls unlock for explicit retry.
  finishAgenda();
  await renewing;
  await flush();
   assert.equal(ui.editor.hidden,false);
   assert.equal(ui.panel.attrs['aria-busy'],undefined);
  await ui.submit();
  await flush();
  assert.equal(ui.writes.length,2);
  assert.deepEqual(ui.writes[1],ui.writes[0]);
  assert.equal(ui.receipts.size,1);
 });

 for(const switchMode of ['change-account','sign-out']){
  test(kind+' / pending discussion settling after '+switchMode+' cannot revive the old editor or leak across seats',async()=>{
   const ui=await messageFixture(kind);
   const settleWrite=ui.holdWrite();
   const firstSend=ui.submit();
   await flush();
   ui.state.seat=switchMode==='change-account'?31:0;
   await ui.renew();
   await flush();
   assert.equal(ui.input.isConnected,false,'account switch / sign-out must detach previous editor');
   settleWrite({ok:false,error:'回执丢失'});
   await firstSend;
   await flush();
   assert.equal(ui.sendBtn.isConnected,false);
   await ui.submit();
   assert.equal(ui.writes.filter(w=>w.seat===31).length,0);
   assert.equal(ui.writes.length,1);
   if(switchMode==='change-account'){
     ui.open();
     await ui.panel.querySelector('[data-room]').onclick();
     const freshInput=ui.editor.querySelector('textarea');
     assert.ok(freshInput&&freshInput!==ui.input);assert.equal(freshInput.value,'');
   }
  });
 }
}


