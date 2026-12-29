'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const view=import('../../../Program/official/link/product/office/web/station-map.mjs');
const now=1798500000000;
const seat=(id,extra={})=>({id,actor_id:id,project:'os',role:'member',runtime:{},...extra});
const task=(id,owner,extra={})=>({id,title:id,project:'os',owner,status:'doing',updated:now,...extra});
const viewport={width:1192,height:680};
const projects=[{id:'os',name:'项目'}];
const data=(seats,tasks=[])=>({seats,governance:[],tasks});
const desks=n=>Array.from({length:n},(_,i)=>seat('s'+i));

test('path intersections keep every matching path and respect directory boundaries and board scopes',async()=>{
  const {sharedPaths}=await view;
  const first={write_paths:['SRC\\','图标/','Ä/子目录','one  two/a','Some.ts','Straße']};
  const second={write_paths:['srcX/index','src/main','SRC\\main','src/extra','图标/a','a\u0308','one two/a','some.ts/','STRASSE/foo']};
  assert.deepEqual(sharedPaths(first,second),['src/main','src/extra','图标/a','Ä/子目录','Some.ts','STRASSE/foo']);
  assert.deepEqual(sharedPaths({scope:'*'},{scope:'SRC\\sub/'}),['SRC/sub']);
  assert.deepEqual(sharedPaths({scope:'*'},{scope:'*'}),['*']);
  assert.deepEqual(sharedPaths({scope:'other',write_paths:['src']},{scope:'other'}),[]);
  assert.deepEqual(sharedPaths({scope:'src'},{write_paths:[],scope:'src/child'}),['src/child']);
  assert.deepEqual(sharedPaths({},{scope:'*'}),[]);
});

test('a projection can reuse normalized directory indexes without carrying paths across snapshots',async()=>{
  const {sharedPaths}=await view;
  const index=new Map();
  const files={write_paths:Array.from({length:64},(_,i)=>'src/areas/'+i+'/file')};
  const directory={scope:'SRC/areas'};
  assert.deepEqual(sharedPaths(files,directory,index),files.write_paths);
  assert.deepEqual(sharedPaths(directory,files,index),files.write_paths);
  assert.equal(index.size,2);
  assert.deepEqual(sharedPaths({scope:'src/areas/6'},files,index),['src/areas/6/file']);
  assert.equal(index.size,3);
  files.write_paths=['another-project/file'];
  assert.deepEqual(sharedPaths(directory,files),[]);
});

test('a co-creation link retains direction, multiple ranges, both dependencies and the shared assignment',async()=>{
  const {stationMap}=await view;
  const member={co_creation:true,membership_state:'active'};
  const input=data([seat('a',member),seat('b',member)],[
    task('one','a',{write_paths:['App','docs/a.txt'],depends_on:['two']}),
    task('two','b',{write_paths:['app/main','DOCS','app/util'],depends_on:['one']}),
    task('joint','a',{assignee:'b',scope:'unrelated'})
  ]);
  input.governance=[{active:true,actor_id:'b',role:'leader',projects:['os']}];
  input.contacts=[{source:'a',target:'b',at:now,reason:'交接'}];
  const {edges}=stationMap(input,true,now,true);
  assert.equal(edges.length,1);
  const [edge]=edges;
  assert.deepEqual([edge.a,edge.b,edge.kind],['b','a','co-creation']);
  assert.deepEqual(edge.paths,['app/main','app/util','docs/a.txt']);
  assert.deepEqual(edge.dependencies,[{task:'one',dependsOn:'two'},{task:'two',dependsOn:'one'}]);
  assert.deepEqual(edge.sharedTasks,['joint']);
  assert.equal(edge.reasons.filter(r=>r.includes('交集')).length,3);
  assert.equal(edge.reasons.filter(r=>r.includes('任务依赖')).length,2);
  assert.ok(edge.reasons.includes('交接'));
  assert.doesNotMatch(edge.reasons.join(' '),/锁|已认领/);
});

test('declared paths cannot turn a pending native assignment, unrelated project or the same ticket into a conflict',async()=>{
  const {stationMap}=await view;
  const tasks=[task('one','a',{scope:'src'}),task('two','b',{scope:'SRC/main'})];
  const stations=[seat('a'),seat('b')];
  const native=seat('a',{station_binding:{native_session_id:'mock'}});
  assert.equal(stationMap(data([native,seat('b')],tasks),true,now).edges.length,0);
  assert.equal(stationMap(data(stations,[tasks[0],{...tasks[1],project:'other'}]),true,now).edges.length,0);
  const [joint]=stationMap(data(stations,[{...tasks[0],assignee:'b'}]),true,now).edges;
  assert.deepEqual(joint.paths,[]);
  assert.deepEqual(joint.sharedTasks,['one']);
  const [planned]=stationMap(data(stations,[tasks[0],{...tasks[1],status:'planned'}]),true,now).edges;
  assert.deepEqual(planned.paths,['SRC/main']);
  assert.doesNotMatch(planned.reasons.join(' '),/锁|已认领/);
});

test('planned relationships opt in without inventing reports, work activity or a second owner',async()=>{
  const {stationMap}=await view;
  const seats=['a','b','c'].map(id=>seat(id,{station_binding:{native_session_id:'mock-'+id}}));
  const input=data(seats,[
    task('one','a',{scope:'src',status:'planned',assignee:'c'}),
    task('two',null,{assignee:'b',scope:'SRC/main',depends_on:['one']}),
    task('three','b',{write_paths:['SRC/readme'],status:'blocked'}),
    task('four','c',{scope:'src',status:'delivered'}),
    task('five','c',{scope:'src',status:'accepted'})
  ]);
  const initial=stationMap(input,true,now,true,false,false,false);
  assert.deepEqual(initial.edges,[]);
  const expanded=stationMap(input,true,now,true,false,false,false,true);
  assert.deepEqual(expanded.routes,[],'planned overlaps and dependencies belong to the inbox and layout');
  assert.deepEqual(expanded.seats,initial.seats);
  assert.deepEqual(expanded.history,[]);
  assert.ok(expanded.seats.every(s=>!s.activeWork.length&&!s.task));
  assert.equal(expanded.edges.length,1);
  const [edge]=expanded.edges;
  assert.deepEqual([edge.a,edge.b,edge.kind,edge.at],['a','b','contact',0]);
  assert.deepEqual(edge.paths,['SRC/main','SRC/readme']);
  assert.deepEqual(edge.dependencies,[{task:'two',dependsOn:'one'}]);
  assert.deepEqual(edge.sharedTasks,[]);
  assert.doesNotMatch(edge.reasons.join(' '),/锁|已认领|工作中/);
});

test('only evidenced interactions create routes, independent of the latest layout hint and transport mode',async()=>{
  const {stationMap}=await view;
  const stations=[seat('a',{link_test:{communication:'on_demand'}}),seat('b'),seat('c')];
  const tasks=[task('same','a',{assignee:'b',scope:'src'}),task('dep','b',{scope:'src',depends_on:['same']})];
  const row={source:'a',target:'b',reason:'原生投递',at:now};
  const project=contacts=>stationMap({...data(stations,tasks),contacts},true,now);
  const hints=[{...row,reason:'工作范围交集 · src'},{...row,reason:'跨工位消息已读'},
    {...row,reason:'陌生来源'},{...row,kind:'work',interactionAt:now},{...row,kind:'delivery'},
    {...row,kind:'delivery',interactionAt:null},{...row,kind:'delivery',interactionAt:now+120000},
    {...row,is_check:true},{...row,priority:'silent'},{...row,source:'b'},{...row,target:'missing'}];
  const empty=project(hints);
  assert.equal(empty.edges.length,1);
  assert.deepEqual(empty.edges[0].sharedTasks,['same']);
  assert.deepEqual(empty.routes,[]);
  const old=now-600000;
  for(const kind of ['delivery','handoff','定向消息','群聊提及','群聊回复']){
    const direct={...row,kind,interactionAt:old/1000,at:old/1000};
    const reverse={...direct,source:'b',target:'a',interactionAt:old-2000};
    for(const contacts of [[direct,...hints,reverse],[reverse,...hints,direct]]){
      assert.deepEqual(project(contacts).routes,[{a:'a',b:'b',kind:'contact',interactionAt:old}]);
    }
  }
  for(const reason of ['群聊回复','群聊提及','定向消息','原生投递','工单交接 · 查验']){
    assert.deepEqual(project([{...row,reason}]).routes,[{a:'a',b:'b',kind:'work',interactionAt:now}]);
  }
  assert.deepEqual(project([{...row,source:'c',target:'b'},row]).routes.map(r=>[r.a,r.b]),[['a','b'],['b','c']]);
});

test('relations pull collaborators close, ignoring later status changes, clock ticks and disappearing links',async()=>{
  const {layout}=await view;
  const seats=desks(9);
  const edges=[
    {a:'s5',b:'s8',paths:['a']},
    {a:'s5',b:'s1',dependencies:[{task:'u',dependsOn:'t'}]},
    {a:'s5',b:'s3',sharedTasks:['j']},
    {a:'s0',b:'s2',kind:'contact'}
  ];
  const run=(map,previous)=>layout(map,projects,viewport,[],previous,null,'collaboration');
  const first=run({seats,edges});
  const center=first.positions.get('s5');
  assert.equal(center.x,0);
  assert.ok([...first.positions.values()].some(p=>p.y<center.y));
  assert.ok([...first.positions.values()].some(p=>p.y>center.y));
  for(const id of ['s8','s1','s3']){
    const p=first.positions.get(id);
    assert.ok(Math.hypot(p.x-center.x,p.y-center.y)<=224);
  }
  const updated=seats.slice().reverse().map(s=>({...s,state:'lost'}));
  const next=run({seats:updated,edges:edges.slice().reverse().map(e=>({...e,kind:'work',at:now}))},first.ordering);
  assert.deepEqual(next.positions,first.positions);
  assert.deepEqual(run({seats:updated,edges:[]},next.ordering).positions,first.positions);
  const changed=run({seats:seats.map(s=>s.id==='s1'?seat('new'):s),edges:[]},next.ordering);
  assert.deepEqual(changed.positions.get('new'),first.positions.get('s1'));
  assert.deepEqual(layout({seats,edges},projects,viewport),layout({seats,edges},projects,viewport,[],undefined,null,'grid'));
});

test('both modes keep the team unchanged and manual swaps inside their original branch',async()=>{
  const {layout,stationScope,stationSlots,applyStationOrder}=await view;
  const team=['browser','link','core','executor','iris','center','settings','workspace','workstation']
    .map(program=>seat('program:'+program,{team:true,program,project:'eyra-team'}));
  const seats=[...team,...desks(6),seat('s6',{branch_id:'other'}),seat('expired',{retainedDesk:true})];
  const map={seats,edges:[{a:'s3',b:'s5',paths:['src']}]};
  const office={width:680,height:230};
  const grid=layout(map,projects,viewport,[],undefined,office);
  const {positions,publicBounds}=layout(map,projects,viewport,[],undefined,office,'collaboration');
  for(const member of team)assert.deepEqual(positions.get(member.id),grid.positions.get(member.id));
  const scope=stationScope(seats.find(s=>s.id==='s0'));
  const ids=stationSlots(seats,positions,scope);
  assert.equal(ids.length,6);
  assert.ok(ids.every(id=>positions.get(id).y<positions.get('expired').y));
  assert.ok([...positions.values()].every(p=>p.y+83<publicBounds.top));
  const before=new Map(positions);
  applyStationOrder(seats,positions,new Map([[scope,['s6','expired',...ids.slice().reverse()]]]));
  assert.deepEqual(stationSlots(seats,positions,scope),ids.slice().reverse());
  for(const id of [...team.map(s=>s.id),'expired','s6'])assert.deepEqual(positions.get(id),before.get(id));
});

test('dense and narrow projects never overlap, including retained seats and wrapped branches',async()=>{
  const {layout}=await view;
  for(const width of [312,540,1192,1930])for(const n of [1,2,3,5,6,8,10,20,49,128]){
    const seats=[...desks(n),seat('old',{retainedDesk:true}),seat('secondary',{project:'ui'}),seat('dev',{branch_id:'branch'})];
    const edges=seats.slice(1,n).map(s=>({a:'s0',b:s.id,paths:['shared']}));
    const {positions}=layout({seats,edges},projects,{width,height:620},[],undefined,null,'collaboration');
    assert.equal(positions.size,seats.length);
    for(const a of positions.values())for(const b of positions.values())if(a!==b){
      assert.ok(Math.abs(a.x-b.x)>=208||Math.abs(a.y-b.y)>=171);
    }
  }
});

test('the collaboration view preserves the public account, private root and measured directory',async()=>{
  const {layout,communityTree,deskRoute}=await view;
  for(const accountRoot of [true,false]){
    const children=desks(5).map(s=>({...s,treeRole:'child'}));
    const root=seat('root',{treeRole:'root'});
    const seats=accountRoot?children:[root,...children];
    const tree=communityTree(children.length,viewport,accountRoot);
    const office={width:tree.width,height:tree.height,accountRoot};
    const edges=[{a:accountRoot?'s4':'root',b:'s3',paths:['x']}];
    const {positions,publicBounds}=layout({seats,edges},projects,viewport,[],undefined,office,'collaboration');
    assert.equal(positions.size,seats.length);
    const anchor=accountRoot?publicBounds.accountPoint:positions.get('root');
    assert.equal(Math.abs(positions.get('s3').x),208);
    assert.equal(positions.get('s3').y,anchor.y);
    assert.deepEqual(anchor,tree.root);
    const bottom=accountRoot?publicBounds.bottom:publicBounds.top;
    for(const {id} of children){
      const p=positions.get(id);
      assert.ok(p.y+83<=bottom);
      assert.ok(p.x-96>=publicBounds.left&&p.x+96<=publicBounds.right);
      assert.doesNotMatch(deskRoute(anchor,p,'co-creation'),/NaN|undefined/);
    }
  }
});
