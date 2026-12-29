'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod=import('../../../Program/official/link/product/office/web/collaboration-inbox.mjs');
const stations=[
  {actor:'a',name:'甲',traffic:{unread:2,in_progress:1,original:'private'}},
  {actor:'b',name:'乙',traffic:{awaiting_action:1}},
  {actor:'c',name:'丙'}
];
const board={stations,
  claims:[{actor:'a',seq:7,paths:['web/map.mjs','web/style.css']}],
  task_claims:[{actor:'c',task:'docs',paths:['docs'],status:'blocked'}],
  events:[{actor:'a',action:'finish',ref:5,paths:['WEB/map.mjs'],brief:'private',at:1},
    {actor:'a',action:'finish',ref:6,paths:['other/path'],at:2}],
  followups:{incoming:[{body:'private'}]}};
const tasks=[{project:'os',id:'other',title:'布局',owner:'a',status:'doing'},
  {project:'os',id:'plan',title:'连线',status:'planned',assignee:'b',write_paths:['WEB'],depends_on:['other']},
  {project:'other',id:'private',status:'planned',assignee:'b',scope:'*'},
  {project:'os',id:'hidden',status:'planned',assignee:'not-member',scope:'*'}];

test('shared inbox shows public traffic, plan intersections and dependencies independently',async()=>{
  const {inboxProjection}=await mod;
  const view=inboxProjection('os',board,tasks);
  assert.equal(view.mail.length,2);
  assert.equal(view.mail[0].unread,2);
  assert.deepEqual(view.overlaps,[{label:'甲 · 乙',text:'甲 已认领',paths:['web/map.mjs','web/style.css']}]);
  assert.deepEqual(view.releases[0],{label:'甲',text:'已释放',paths:['other/path']});
  assert.equal(view.dependencies.length,1);
  assert.equal(view.reservations.length,2);
  assert.equal(view.releases.length,2);
  assert.doesNotMatch(JSON.stringify(view),/private|not-member/);
});

test('recipient filter retains related releases and current holders separately',async()=>{
  const {inboxProjection}=await mod;
  const view=inboxProjection('os',board,tasks,'b');
  assert.equal(view.releases.length,1);
  assert.equal(view.overlaps.length,1);
  assert.equal(view.mail.length,1);
  assert.equal(view.reservations.length,0);
  const next=inboxProjection('os',{...board,claims:[{actor:'a',paths:['web/style.css']}]},tasks,'b');
  assert.deepEqual(next.overlaps[0].paths,['web/style.css']);
  assert.equal(inboxProjection('os',board,tasks,'c').overlaps.length,0);
});

test('no preview does not invent a lock from a plan, directory boundaries matter',async()=>{
  const {inboxProjection}=await mod;
  const plans=tasks.concat([{project:'os',id:'p2',status:'planned',assignee:'c',scope:'web/layout'},
    {project:'os',id:'p3',status:'planned',assignee:'a',scope:'web2'}]);
  const view=inboxProjection('os',{stations},plans);
  assert.equal(view.overlaps.length,1);
  assert.match(view.overlaps[0].text,/计划相交/);
  assert.equal(view.reservations.length,0);
  assert.equal(inboxProjection('os',null,plans).overlaps.length,0);
});
