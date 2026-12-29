import test from 'node:test';
import assert from 'node:assert/strict';
import {activityRows,fileLabels} from './growth-review.mjs';
import {readFileSync} from 'node:fs';
test('同一登记的本机投影优先，已过期工位不冒充开发中',()=>{
 const record={seat:'os-a',ref:'SCOPE-2',title:'更新',working:true,until:123,paths:['a','b'],patch:'private'};
 const local={worker:'a',label:'开发',title:'更新',ref:'SCOPE-2',paths:['a','c','c'],working:true,validUntil:250};
 const rows=activityRows([record,{...record,seat:'os-b'}],[local],150);
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0].paths,['a','c']);
 assert.deepEqual(rows[0].publicPaths,['a']);
 assert.equal(rows[1].working,false);
 assert.ok(!JSON.stringify(rows).includes('private'));
 assert.equal(activityRows([record],[],123)[0].working,false);
 for(const patch of [{validUntil:undefined},{pending:true},{activity:'blocked'}]){
  assert.equal(activityRows([],[{...local,...patch}],150)[0].working,false);
 }
});
test('重名文件可区别，首屏保留短文件名',()=>{
 assert.deepEqual(fileLabels(['src/a.js','test/a.js','src/b.js']).map(x=>x.label),['src/a.js','test/a.js','b.js']);
});
test('生长不再承担跳转、投稿和审批',()=>{
 const src=readFileSync(new URL('./growth.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(src,/growth_open|reviewDesk|hg-navigation|Link 工位与提案|版本与文件更新|action:'(?:inspect|merge|batch|review)'/);
});

import {developmentMembers,linkIdentity,tracksForMember} from './growth-review.mjs';

test('本人姓名、头像和活动由账号归属决定，用户查看所属工位的议程，工位仅查看自己的任务',()=>{
 const directory=[{id:2,name:'account-42',accountCard:true,hasAvatar:true,updated:17,online:false},{id:5,name:'account-42'}];
 const shared={name:'account-42',member:2,seat:'os-aaaaaaaaaaaa',station:'项目领导',ref:'PLAN-1',title:'议程',working:true,until:600,paths:['a']};
 const other={...shared,seat:'os-bbbbbbbbbbbb',station:'后端',ref:'PLAN-2',title:'核对',working:false};
 const rows=activityRows([shared,other],[],501);
 const people=developmentMembers(directory,rows,501),account=people.find(p=>p.id===2),station=people.find(p=>p.id===shared.seat);
 assert.equal(people.length,4);
 assert.equal(station.avatarSeat,2);assert.equal(station.name,'项目领导');assert.equal(station.member,2);
 assert.equal(account.name,'account-42');assert.equal(account.workingUntil,600);assert.equal(account.online,true);
 assert.equal(people.find(p=>p.id===5).working,undefined);
 assert.equal(directory[0].online,false);
 assert.deepEqual(tracksForMember(rows,2).map(t=>t.ref),['PLAN-1','PLAN-2']);
 assert.deepEqual(tracksForMember(rows,shared.seat).map(t=>t.ref),['PLAN-1']);
 assert.equal(tracksForMember(rows,5).length,0);
 assert.equal(developmentMembers(directory,rows,600).some(p=>p.working),false);
});

test('本机工位只接受服务确认的数字成员归属，匿名、同名和冲突的工位不冒认',()=>{
 const directory=[{id:7,name:'同名'}];
 const row={worker:'ab34cd56ef78',label:'同名',ref:'TASK-2',title:'核实',by_account:true,working:true,validUntil:900};
 const make=member=>developmentMembers(directory,activityRows([],[{...row,member}],500),500);
 for(const member of [undefined,'7',0,22]){
  const people=make(member);
  assert.equal(people[0].working,undefined);assert.equal(people[1].member,undefined);
 }
 const known=make(7);
 assert.equal(known[0].localActivity,true);assert.equal(known[1].member,7);
 const mixed=activityRows([],[{...row,member:7},{...row,member:8,ref:'TASK-7'}],500);
 assert.equal(developmentMembers(directory,mixed,500)[1].member,undefined);
});
test('工位按身份归属，同名同编号不串稿，合并本机同源项，失效不冒充动作',()=>{
 const a={name:'工程师',seat:'os-aaaaaaaaaaaa',activity:'testing',automatic:true,title:'验证',until:600,working:true,ref:'SCOPE-8',paths:['a.js']};
 const b={...a,seat:'os-bbbbbbbbbbbb',activity:'editing',title:'修改',paths:['b.js']};
 const rows=activityRows([a,b],[{worker:'aaaaaaaaaaaa',title:'验证',label:'工程师',ref:'SCOPE-8',activity:'testing',working:true,paths:['a.js'],validUntil:600}],500);
 const people=developmentMembers([{name:'工程师',id:8}],rows,510);
 assert.equal(people.length,3);assert.equal(people[0].activeOp,undefined);
 assert.equal(people.find(m=>m.id===a.seat).activeOp,'testing');
 assert.deepEqual(people.find(m=>m.id===b.seat).activeFiles,['b.js']);
 assert.equal(developmentMembers([],rows,601).some(m=>m.working),false);
 assert.equal(linkIdentity('os-bbbbbbbbbbbb'),true);
 assert.equal(linkIdentity('8'),false);
});

test('已过期的成员议程不在离线缓存保留别名及文件',()=>{
 const privateRow={seat:'os-123456789abc',worker:'123456789abc',paths:['test.js'],working:true,until:1000,automatic:true};
 assert.deepEqual(activityRows([{...privateRow,expires:700}],[{...privateRow,validUntil:600}],700),[]);
});

test('旧手工领导记录到期后退出实时图，保留同名自动工位和正常登记',()=>{
 const old={ref:'SCOPE-7',seat:'os-lead',title:'历史',name:'项目领导',until:100,working:true};
 const live={...old,seat:'os-abcdef123456',ref:'SCOPE-9',automatic:true,until:120};
 const manual={...old,seat:42,ref:'TASK-9'};
 assert.equal(activityRows([old,live],[],99).length,2);
 assert.deepEqual(activityRows([old,live,manual],[],100).map(v=>v.seat).sort(),[42,live.seat].sort());
});
