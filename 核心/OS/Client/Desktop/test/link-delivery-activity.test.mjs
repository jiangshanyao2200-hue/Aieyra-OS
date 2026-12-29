import test from 'node:test';
import assert from 'node:assert/strict';
import {stationMap,layout,applyStationOrder,deskGroups,deskRoute,stationScope} from '../../../Program/official/link/product/office/web/station-map.mjs';

const now=Date.now(), actor=i=>'agent-'+i;
function seat(i,overrides={}){
  const native='window-'+i;
  return {id:'s'+i,actor_id:actor(i),name:'同名工位',project:'os',project_id:'os',membership_state:'active',
    co_creation:true,connected:true,station_binding:{native_session_id:native,version:1},
    runtime:{seat_id:'s'+i,native_session_id:native,adapter:'aieyra-agent/1',session_state:'connected',
      bound:true,state:'idle',observed_at:now,lease_until:now+120000},...overrides};
}
function stale(i,clear){
  const s=seat(i);
  return {...s,connected:false,work_report_current:false,canvas_clear:clear,
    presence:{source:'station_channel',state:'idle',at:now-650000},
    runtime:{...s.runtime,bound:false,session_state:'expired',state:'unknown',last_activity_at:now-650000}};
}
const projects=[{id:'os',name:'Aieyra OS'}];
function view(seats,options={},show=false){
  const data={seats,tasks:[],governance:[],projects,...options};
  return stationMap(data,true,now,true,show,false);
}
const fixed={governance:[{active:true,actor_id:actor(2),role:'leader',projects:['*']}],
  permanent_stations:[{id:'core',actor:actor(2),name:'总负责人'},{id:'maintainer',actor:actor(2),name:'维护'}]};
const render=(map,width=980)=>layout(map,projects,{width,height:740},[],new Map(),{width:430,height:266});
test('three active windows, two stale records, no name based merging and no history deletion',()=>{
  const rows=[seat(1),seat(2),seat(3),stale(4,true),stale(5,true)];
  const original=structuredClone(rows),m=view(rows,fixed);
  assert.equal(m.awayCount,2);
  assert.deepEqual(m.seats.map(s=>s.actor_id),[actor(1),actor(2),actor(3)]);
  assert.equal(m.seats.filter(s=>s.treeRole==='root').length,1);
  assert.equal(m.seats.find(s=>s.treeRole==='root').actor_id,actor(2));
  assert.equal(m.edges.filter(e=>e.kind==='co-creation').length,2);
  assert.equal(view(rows,fixed,true).seats.length,3);
  assert.deepEqual(rows,original);
});
test('current matching binding wins over a duplicate, never merge an unrelated window or transfer consent',()=>{
  const old=stale(4,false),one=seat(1,{co_creation:false});
  old.station_binding.native_session_id=old.runtime.native_session_id=one.station_binding.native_session_id;
  const m=view([old,one,seat(2)]);
  assert.deepEqual(m.seats.map(s=>s.actor_id),[actor(1),actor(2)]);
  assert.equal(m.seats[0].treeRole,undefined);
  assert.equal(m.seats[1].treeRole,'root');
  const different=stale(5,false);
  const pending=view([different,one]);
  assert.deepEqual(pending.seats.map(s=>s.actor_id),[actor(1)]);
});
test('a valid local report survives lease expiry without implying live work or requiring a public receive mode',()=>{
  const s=stale(1,true),at=now-120000,until=now+60000;
  s.presence={source:'station_channel',state:'deferred',at,expected_until:until};
  Object.assign(s.runtime,{runtime_reported_at:at,last_reported_state:'running',work_report:{at,expected_until:until,summary:'排版检查'}});
  const read=(seat,time=now)=>stationMap({seats:[seat],tasks:[],governance:[],projects},true,time,true,false,false,true).seats;
  for(const row of [s,{...s,channel:{receive_mode:'manual'}}]){
    const [entry]=read(row);
    assert.equal(entry.state,'deferred');
    assert.equal(entry.treeRole,'child');
    assert.equal(entry.liveDetail.busy,false);
    assert.equal(entry.liveDetail.awaitingReport,true);
    assert.equal(entry.connected,false);
    assert.equal(read(row,until).length,0);
  }
  for(const patch of [{session_state:'disconnected'},{session_state:'revoked'},{binding_version:3},
    {runtime_reported_at:at+1},{task_activity:{at:at+5000}},{last_reported_state:'idle'}]){
    assert.equal(read({...s,runtime:{...s.runtime,...patch}}).length,0);
  }
});
test('one common group, fixed root, child connections, no duplicate region at either zoom level',()=>{
  const m=view(Array.from({length:11},(_,i)=>seat(i+1)),fixed);
  for(const width of [330,752,1400]){
    const {positions,regions,publicBounds:b}=render(m,width);
    assert.equal(positions.size,m.seats.length);
    assert.equal(b.treeTop,0);
    assert.equal(regions.filter(r=>r.community).length,1);
    const root=positions.get('fixed:core');
    assert.equal(root.x,0);
    assert.ok(root.y-82>=b.treeTop+76);
    for(const edge of m.edges.filter(e=>e.kind==='co-creation')){
      const child=positions.get(edge.b);
      assert.ok((child.y===root.y?Math.abs(child.x)>=208:child.y>=root.y+175)&&child.y+83<=b.top);
      assert.doesNotMatch(deskRoute(root,child,edge.kind),/NaN|undefined/);
    }
    assert.equal(new Set([...positions.values()].map(p=>p.x+','+p.y)).size,11);
    for(const all of [true,false]){
      const groups=deskGroups(regions,m.seats,all,[{id:'public:42',name:'同名工位',state:'idle'}]);
      assert.equal(groups.length,1);assert.equal(groups[0].count,12);
    }
  }
});
test('manual order only permutes collaborators, no cross into nonparticipants, lease recovery restores inclusion',()=>{
  const m=view([seat(1),seat(2),seat(3),seat(4,{co_creation:false})],fixed);
  const {positions}=render(m),before=new Map(positions);
  const other=m.seats.find(s=>s.id==='s4'),root=m.seats.find(s=>s.treeRole==='root');
  assert.equal(stationScope(root),null);
  assert.notEqual(stationScope(other),stationScope(m.seats[0]));
  const order=new Map([[stationScope(other),['s3','s4','s1','fixed:core']]]);
  applyStationOrder(m.seats,positions,order);
  assert.deepEqual(positions.get('s4'),before.get('s4'));
  assert.deepEqual(positions.get('fixed:core'),before.get('fixed:core'));
  assert.deepEqual(positions.get('s1'),before.get('s3'));
  assert.equal(view([stale(3,true)]).seats.length,0);
  assert.equal(view([seat(3)]).seats.length,1);
});
test('missing consent, another project and mismatched session never become co-creation nodes',()=>{
  const m=view([seat(1,{co_creation:undefined}),seat(2,{project:'demo'}),seat(3,{binding_invalid:true})]);
  assert.equal(m.seats.some(s=>s.treeRole),false);
  assert.equal(render(m).publicBounds.treeTop,undefined);
});

test('receipts and task activity do not restore an expired station',()=>{
 const s=stale(5,false);
 s.runtime.last_activity_at=now-2000000;
 assert.equal(view([s]).retainedCount,1);
 assert.equal(view([s],{},true).seats.length,0);
 assert.equal(view([s],{tasks:[{id:'a',project:'os',assignee:s.actor_id,status:'doing'}]}).seats.length,0);
 s.runtime.task_activity={at:now-1000};
 assert.equal(view([s]).seats.length,0);
});
test('empty permanent positions without a runtime remain safe',()=>{
 const m=stationMap({tasks:[],seats:[],projects,governance:[],permanent_stations:[{id:'core',name:'总负责人'}]},true,now,true);
 assert.equal(m.seats[0].permanent,'core');
 assert.equal(m.seats[0].treeRole,undefined);
});

// Exercise the same DOM and timer owner as the canvas, with no office or clock dependency.
class Element {
 constructor(){this.dataset={};this.style={};this.text='';this.children=[];this.classList={contains:()=>false};}
 append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
 replaceChildren(...nodes){this.text='';for(const n of this.children)n.parentNode=null;this.children=[];this.append(...nodes);}
 replaceWith(node){this.parentNode.replaceChildren(node);}
 remove(){this.parentNode?.replaceChildren();}
 set textContent(t){this.replaceChildren();this.text=t;}
 get textContent(){return this.text+this.children.map(n=>n.textContent).join('');}
 getAnimations(){return [];}
 toggleAttribute(k,v){this[k]=v;}
 setAttribute(k,v){this[k]=v;}
 removeAttribute(k){delete this[k];}
 hasAttribute(k){return !!this[k];}
}
async function canvas(t){
 const nodes=new Map(),make=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
 const prior={document:globalThis.document,matchMedia:globalThis.matchMedia};
 globalThis.document={body:new Element(),createElement:()=>new Element(),getElementById:make,hidden:false};
 globalThis.matchMedia=()=>({matches:true});
 const api=await import('../../../Program/official/link/product/office/web/delivery-activity.mjs?case='+encodeURIComponent(t.name));
 t.after(()=>{api.clearDeliveries();Object.assign(globalThis,prior);});
 api.positionDeliveries([seat(1,{name:'领导'}),seat(2,{name:'协作'})],()=>null,()=>({x:0,y:0}));
 const message={delivery_id:'m',sent_at:Date.now()/1000-6,source:actor(1),target:actor(2),brief:'公开摘要'};
 return {api,message,caption:make('activity'),read:(...deliveries)=>api.refreshDeliveries(async path=>{
  assert.equal(path,'/api/canvas-deliveries');return {deliveries};
 })};
}
test('one live path follows the real receipt, resists roster refreshes and releases on rebind or pause',async t=>{
 const {api,message,caption,read}=await canvas(t);
 const stages=[];
 let active=0;
 const receive=(a,b,at,phase)=>{
  stages.push([a,b,at,phase]);active++;
  return ()=>active--;
 };
 const position=leader=>api.positionDeliveries([seat(1,leader),seat(2),seat(3)],receive);
 position();
 await read(message);
 const node=caption.children[0];
 assert.deepEqual(stages,[['s1','s2',message.sent_at*1000,'sent_at']]);
 position();
 assert.equal(stages.length,1);
 assert.equal(caption.children[0],node);
 position({binding_invalid:true});
 assert.equal(active,0);
 position({started:Date.now()});
 assert.equal(active,0);
 position();
 assert.equal(active,1);
 await read({...message,acknowledged_at:Date.now()/1000});
 assert.equal(stages.at(-1)[3],'acknowledged_at');
 assert.equal(active,1);
 api.pauseDeliveries();
 assert.equal(active,0);
});
test('self and unknown senders only mark the recipient, and probes never produce feedback',async t=>{
 const {api,message,read}=await canvas(t);
 const events=[];
 api.positionDeliveries([seat(1),seat(2)],(a,b)=>{events.push([a,b]);});
 for(const field of ['check','is_check','status_check'])await read({...message,[field]:true});
 await read({...message,priority:'silent'});
 assert.deepEqual(events,[]);
 for(const source of [actor(2),'owner'])await read({...message,source});
 assert.deepEqual(events,[[null,'s2'],[null,'s2']]);
});
test('Lino shows only an attributed tool result at its target without drawing a second path',async t=>{
 const {createLinoSteps}=await import('../../../Program/official/link/product/office/web/lino-steps.mjs');
 const body=new Element(),target=new Element(),local=new Element(),tags=[];
 const css=globalThis.CSS;
 globalThis.CSS={escape:value=>value};
 const steps=createLinoSteps({body,hidden:false,querySelector:q=>q.includes('data-seat="s2"')?target:local,
  createElementNS:(_,tag)=>{tags.push(tag);return new Element();}});
 t.after(()=>{steps.stop();globalThis.CSS=css;});
 const send=event=>steps.update({office_id:'test',lino_steps:[event]});
 const row={action:'roster',phase:'done',id:'123456789012',seat:'s2',at:Date.now(),detail:'private'};
 send({...row,at:NaN});send({...row,at:row.at-9000});
 assert.equal(tags.length,0);
 send(row);send(row);
 assert.deepEqual(tags,['svg','text']);
 assert.equal(target.textContent,'Lino · 工位 ✓');
 assert.equal(body.textContent+local.textContent,'');
 steps.stop();
 assert.equal(target.textContent,'');
});
test('show latest receipt on first load, no duplicate on unchanged polls, return after pause',async t=>{
 const {api,message:m,caption,read}=await canvas(t);
 const row={...m,accepted_at:m.sent_at+1,acknowledged_at:m.sent_at+2};
 await read(row);
 assert.match(caption.textContent,/领导→协作已签收公开摘要/);
 const node=caption.children[0];
 await read(row);
 assert.equal(caption.children[0],node);
 api.pauseDeliveries();
 assert.equal(caption.textContent,'');
 await read(row);
 assert.match(caption.textContent,/已签收/);
});
test('host acceptance, pickup and signed receipt are distinct; no brief never falls back to private fields',async t=>{
 const {message:m,caption,read}=await canvas(t);
 const row={...m,brief:null,text:'私信',request:'任务正文',raw:'原文'};
 for(const [field,label] of [['sent_at','已发出 · 待取件'],['accepted_at','已接纳 · 待取件'],['presented_at','已取件 · 待签收'],['acknowledged_at','已签收']]){
  row[field]=Date.now()/1000;
  await read(row);
  assert.ok(caption.textContent.endsWith(label),caption.textContent);
  assert.doesNotMatch(caption.textContent,/私信|原文|正文|agent-/);
 }
 await read({...row,brief:'<b>文本</b>   摘要'});
 assert.ok(caption.textContent.endsWith('<b>文本</b> 摘要'));
 await read({...row,body:'私有'}, {...m,priority:'silent'}, {...m,is_check:true}, {...m,sent_at:m.sent_at-601}, {...m,target:'gone'});
 assert.equal(caption.textContent,'');
});
test('old office response never writes over a new office; access loss clears instead of replaying',async t=>{
 const {api,message,caption,read}=await canvas(t);
 let done;
 const old=api.refreshDeliveries(()=>new Promise(ok=>{done=ok;}));
 api.clearDeliveries();
 api.positionDeliveries([seat(2)],()=>null,()=>({x:0,y:0}));
 await read({...message,brief:'已切换'});
 done({deliveries:[message]});await old;
 assert.ok(caption.textContent.endsWith('已切换'));
 await api.refreshDeliveries(async()=>{throw Object.assign(Error(),{status:403});});
 assert.equal(caption.textContent,'');
});
test('arrivals have priority, empty office and missing targets clear the delivery lane',async t=>{
 const {api,message,caption,read}=await canvas(t);
 caption.textContent='到岗';
 await read(message);
 assert.equal(caption.textContent,'到岗');
 caption.textContent='';
 api.restoreDeliveryCaption();
 assert.ok(caption.textContent.endsWith('公开摘要'));
 api.positionDeliveries([],()=>null,()=>null);
 assert.equal(caption.textContent,'');
});
