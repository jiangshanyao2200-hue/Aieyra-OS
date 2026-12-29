// AI-CHAIN: code.canvas -> code.activity | Exercise the same projection and graph as the desktop. | partners | partners.navigation
import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasData,flowSnapshot} from '../../../Program/code/activity-flow.mjs';
import {mapLayout,paintMap,inspectMap} from '../../../Program/code/project-map.mjs';

const target='src/ledger.mjs';
const note={role:'workspace',action:'note',path:target,receipt:'w1',at:220};
const change={role:'executor',action:'patch',path:target,change:'update',line:7,hunks:2,added:12,removed:4,receipt:'e1',at:210};
const project={connected:true,name:'账单',files:70,pending:3,nodes:Array.from({length:48},(_,i)=>({path:'src/'+i+'.ts'})),
 edges:[[0,1],[1,2]],steps:[note,change],agreement:[{section:'request',text:'核对日期'}],
 notes:[{author:'workspace',path:target,text:'索引覆盖到第七行'}]};
const live={working:true,executor:true,observer:true,turnKey:'a',turnStartedAt:100,steps:[
 {role:'workspace',id:'scan',tool:'project_map',action:'survey',state:'running',startedAt:110},
 {role:'executor',id:'test',tool:'exec_command',state:'completed',startedAt:120,finishedAt:220,exitCode:9},
 {role:'executor',id:'write',tool:'edit_file',state:'running',startedAt:230,target:'src/new.ts'}]};
function surface(){
 const element=()=>({style:{},dataset:{},children:[],append(...els){this.children.push(...els);},
  replaceChildren(...els){this.children=els;},setAttribute(){},toggleAttribute(){}});
 return {...element(),ownerDocument:{createDocumentFragment:element,createElement:element,createElementNS:element}};
}
const text=n=>[n.textContent,...n.children.map(text)].filter(Boolean).join(' ');
test('idle seats remain available without borrowing files, work or another program’s canvas number',()=>{
 for(const name of ['画布 1','画布2','画布 ３']){
  for(const state of [null,{working:false,steps:[]},{...live,working:false}]){
   const idle=canvasData({...project,connected:false,name},state);
   assert.equal(idle.standby,true);assert.equal(idle.connected,false);
   for(const key of ['nodes','activity','steps','notes','docs','edges'])assert.deepEqual(idle[key],[]);
   assert.doesNotMatch(idle.name,/画布/);assert.equal(idle.snapshot.working,false);
  }
  const only=canvasData({...project,connected:false,name},live);
  assert.equal(only.liveOnly,true);assert.equal(only.name,'本轮协作');
  assert.deepEqual(only.nodes,[]);assert.deepEqual(only.steps,[]);assert.deepEqual(only.notes,[]);
  assert.equal(only.snapshot.changes,'');assert.deepEqual(only.activity,['src/new.ts']);
  assert.equal(canvasData({...project,name},null).name,'项目地图');
 }
});
test('live nodes leave 48 indexed positions unchanged and gain edges only once indexed',()=>{
 const projected=canvasData(project,live);
 for(const portrait of [true,false]){
  const original=mapLayout(project.nodes,project.edges,{portrait});
  const combined=mapLayout(projected.nodes,projected.edges,{portrait,activity:projected.activity});
  assert.equal(combined.cards.length,50);assert.equal(combined.links.length,2);
  for(const [path,xy] of original.positions)assert.deepEqual(combined.positions.get(path),xy);
  for(const path of [target,'src/new.ts']){
   const [,y]=combined.positions.get(path);
   assert.ok(y>original.bounds.bottom&&y<combined.bounds.bottom);
   assert.ok(!combined.links.some(e=>e.from.path===path||e.to.path===path));
  }
 }
 const indexed=canvasData({...project,nodes:[{path:target},...project.nodes]},live);
 assert.deepEqual(indexed.activity,['src/new.ts']);assert.equal(indexed.nodes[0].path,target);
});
test('Mira evidence and verified file receipts are inspectable together without inferring a successful review',()=>{
 const data=canvasData(project,live),model=paintMap(surface(),data);
 model.setLive(live,data.snapshot);
 const file=model.elements.get(target);
 assert.equal(file.dataset.evidence,'true');assert.equal(file.dataset.shared,'true');
 assert.equal(file.dataset.edit,'true');assert.match(text(file),/修改 L7.*\+12.*−4.*1 条复核依据/);
 assert.doesNotMatch(text(file),/验证通过|复核通过/);
 for(const [key,node] of model.targets){
  assert.equal(node.dataset.inspect,key);assert.equal(node.tabIndex,0);assert.ok(inspectMap(model,key));
 }
 assert.match(text(model.targets.get('role:workspace')),/扫描项目.*70 已索引.*3 待索引.*1 依据.*1 共识/);
 assert.match(text(model.targets.get('role:executor')),/\+12.*−4.*2 处.*1 步未通过/);
 assert.doesNotMatch(text(model.targets.get('role:executor')),/退出码/);
 const detail=key=>JSON.stringify(inspectMap(model,key).blocks);
 assert.match(detail('role:workspace'),/核对日期.*扫描项目.*索引覆盖/);
 assert.match(detail('role:executor'),/未通过.*100 ms/);
 assert.doesNotMatch(detail('role:executor'),/退出码/);
 assert.doesNotMatch(detail('role:workspace'),/退出码/);
 assert.match(detail('file:'+target),/索引覆盖.*修改.*\+12/);
 assert.equal(data.snapshot.agreement[0].text,'核对日期');
 assert.equal(data.snapshot.notes[0].action,'索引覆盖到第七行');
});
test('one receipt counts once per file and ignores proposed edits, stale reads and unmeasured counts',()=>{
 const proposal={...change,action:'proposal',receipt:'e2',added:500};
 const stale={...change,action:'stale',receipt:'e3',removed:900};
 const different={...change,path:'other.ts',added:3,removed:1,hunks:1};
 const s=flowSnapshot({...project,steps:[proposal,change,{...change,line:8},different,stale]},live);
 assert.match(s.changes,/2 个文件.*\+15.*−5.*3 处/);
 assert.equal(s.actors[0].changes,'');assert.equal(s.actors[1].changes,s.changes);
 assert.equal(flowSnapshot({...project,steps:[proposal,stale]},live).changes,'');
 const model=paintMap(surface(),canvasData({...project,steps:[proposal,note]},live));
 const file=model.elements.get(target);
 assert.equal(file.dataset.edit,undefined);assert.equal(file.dataset.shared,undefined);
 assert.match(text(file),/提请审阅/);assert.doesNotMatch(text(file),/\+500/);
 assert.equal(flowSnapshot({...project,steps:[{...change,added:undefined}]},null).changes.includes('+'),false);
 const oneSided=flowSnapshot({...project,steps:[{...change,added:undefined},{...different,removed:undefined}]},null);
 assert.match(oneSided.changes,/\+3.*−4/);
 assert.ok(oneSided.entries.some(e=>e.meta.includes('−4')));
});
test('live targets cannot borrow commands, absolute paths, traversal, unsafe labels or unrelated edges',()=>{
 const invalid=['C:/SECRET.ts','//host/SECRET.ts','/SECRET.ts','../SECRET.ts','src/../SECRET.ts',
  'src\\SECRET.ts','src/\u202eSECRET.ts','src/\u0000SECRET.ts','././SECRET.ts','src//SECRET.ts','<SECRET>.ts'];
 const steps=invalid.map((target,i)=>({role:'executor',id:i+1,state:'running',tool:'edit_file',target}));
 steps.push({role:'executor',tool:'exec_command',target:'SECRET.ts',brief:'SECRET',state:'running'});
 const data=canvasData({...project,name:'X:/SECRET',nodes:[{path:'safe.js'},{path:'../SECRET.js'},{path:'other.js'}],
  edges:[[0,1],[1,2],[0,2]],steps:invalid.map(path=>({...change,path})),notes:[],docs:invalid},
  {...live,executorFile:'C:/SECRET.ts',steps});
 assert.deepEqual(data.activity,[]);assert.deepEqual(data.edges,[[0,1]]);
 assert.doesNotMatch(JSON.stringify(data),/SECRET/);
});
test('a finished call cannot be selected again by an older in-progress revision',()=>{
 const write=live.steps[2];
 const data=canvasData(null,{...live,steps:[{...write,state:'completed',receiptVersion:10},{...write,receiptVersion:9}]});
 assert.equal(data.snapshot.actors[1].target,'');
 assert.equal(data.snapshot.changes,'');assert.equal(data.snapshot.entries[0].state,'completed');
});
test('a completed delegation without a file receipt is still visible to Mira on the project map',()=>{
 const done={working:false,steps:[{role:'workspace',tool:'link',action:'dispatch',state:'completed',id:'delegate',at:300}]};
 const data=canvasData({...project,steps:[change],notes:[]},done);
 const model=paintMap(surface(),data);model.setLive(done,data.snapshot);
 const row=text(model.targets.get('role:workspace'));
 assert.match(row,/委派执行.*已完成/);assert.doesNotMatch(row,/暂无回执/);
 assert.match(JSON.stringify(inspectMap(model,'role:workspace').moments),/1 次调用 · 0 条项目回执/);
});
