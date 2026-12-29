'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const people=import('../../../Program/contacts/growth-people.mjs');
const room=import('../../../Program/contacts/growth-room.mjs');
const settle=()=>new Promise(resolve=>setImmediate(resolve));

// Minimal portrait host. The directory uses the actual shared role/halo painter.
function portraitNode(){
 const classes=new Set(),styles=new Map(),attributes=new Map();
 return {
  isConnected:true,dataset:{haloCustom:'test'},
  classList:{add:key=>classes.add(key),contains:key=>classes.has(key)},
  style:{getPropertyValue:k=>styles.get(k)||'',setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)},
  setAttribute:(k,v)=>attributes.set(k,v),getAttribute:k=>attributes.get(k),
  querySelector(selector){return selector===':scope > .role-face'?this.face:null;},
  append(face){this.face=face;face.parentNode=this;},
  remove(){this.parentNode.face=null;this.parentNode=null;}
 };
}

async function directoryFixture(t,read,profile=()=>({}),onPerson){
 const {peopleDirectory}=await people;
 const doc=Object.assign(new EventTarget(),{
  hidden:false,body:{dataset:{}},createElement:portraitNode,
  defaultView:{
   crypto:{randomUUID:()=> 'test-request'},queueMicrotask,clearTimeout(){},setTimeout(){return 1;},
   MutationObserver:class {observe(){}disconnect(){}}
  }
 });
 const directory=peopleDirectory({doc,profile,call:read,onPerson,onUpdate(){}});
 t.after(()=>directory.dispose());
 await settle();
 return directory;
}

test('Aieyra OS members use public usernames even with a local Eyra or matching nickname',async()=>{
 const {communityName,roomName,memberName,memberLabel,visibleMember}=await people;
 const {resolveMessageAuthor}=await room;
 assert.equal(communityName,'Aieyra OS 共创');
 assert.equal(roomName,'Aieyra OS 共创群');
 const card={id:19,username:'200000019',nickname:'青禾',name:'成员 #19',online:true,accountCard:true};
 assert.equal(memberName(card),'200000019');
 assert.equal(resolveMessageAuthor(new Map(),{...card,seat:19}).name,'200000019');
 assert.equal(memberLabel(card,19,{detail:true}),'我 · 在线 · 青禾');
 assert.equal(memberLabel({...card,id:21},19),'在线');
 assert.equal(memberLabel({...card,working:true,workingUntil:Date.now()+30000,activeIssueTitle:'共创议程'},19,{detail:true}),'我 · 开发中 · 共创议程');
 assert.equal(memberLabel({...card,online:null,working:true},19),'我 · 状态未知');
 for(const name of ['成员1','成员 #19','Eyra','Aieyra OS','']){
  assert.equal(memberName({...card,name,accountCard:false}),'共创伙伴');
 }
 assert.equal(memberName({name:'Eyra',accountCard:true}),'Eyra');
 assert.equal(resolveMessageAuthor(new Map(),{seat:19}).name,'共创伙伴');

 // An unshared card may still advertise a station, never a private profile.
 const station='界面验收';
 assert.equal(memberName({...card,station}),card.username);
 assert.equal(memberName({name:'成员 #19',station}),station);
 const privateCard={...card,accountCard:false,bio:'私人签名',hasAvatar:true};
 assert.equal(memberName(privateCard,station),station);
 const mine=visibleMember({...privateCard,station},19);
 assert.equal(memberName(mine,'',19),card.username);
 assert.equal(mine.accountCard,false);
 assert.equal(mine.hasAvatar,true);
 assert.equal(memberName({id:19,accountCard:false,name:'清溪'},'',19),'清溪');
 assert.equal(visibleMember({...privateCard,station,self:true},'19').name,station);
 assert.equal(visibleMember({...privateCard,id:0,station},0).name,station);
 assert.equal(memberName({name:'未共享名片',station}),station);
 const hidden=visibleMember(mine,21);
 assert.equal(hidden.name,station);
 assert.equal(hidden.hasAvatar,false);
 for(const field of ['username','nickname','bio'])assert.equal(Object.hasOwn(hidden,field),false);
 assert.equal(memberName({...privateCard,station:'成员 #19'}),'共创伙伴');
});

test('the directory binds the account portrait and preserves only Eyra styling in profile sync',async t=>{
 const photo='data:image/png;base64,aGVsbG8=',requests=[];
 const appearance={ring:'orbit',size:43,effects:{name_animation:'trace',spread_animation:'echo'}};
 const row={id:1,updated:3,username:'200000019',online:true,hasAvatar:true,appearance};
 const directory=await directoryFixture(t,async p=>{
  requests.push(p);
  if(p.action==='directory')return {seat:1,seats:[row]};
  if(p.action==='avatar')return {avatar:photo};
  return {};
 },()=>({eyraName:'私人形象',eyraAvatar:'private.png',roles:{matrix:{ring:'wave'}}}));
 const member=directory.members[0];
 assert.equal(member.name,'200000019');
 assert.equal(directory.summary,'1 人 · 1 人在线');
 const face=directory.face(member),chat=directory.face(member,null,{chat:true});
 const entry={dataset:{}};
 directory.decorate(entry,member);
 await settle();
 assert.equal(face.face.src,photo);
 assert.equal(chat.face.src,photo);
 assert.equal(chat.dataset.ringEffect,'orbit');
 assert.equal(entry.dataset.nameAnimation,'trace');
 assert.equal(entry.dataset.growthSelf,'true');
 assert.equal(requests.filter(r=>r.action==='avatar').length,1);
 const sync=requests.find(r=>r.action==='profile');
 assert.equal(sync.styleOnly,true);
 assert.equal(sync.appearance.ring,'wave');
 assert.doesNotMatch(JSON.stringify(sync),/私人形象|private\.png|200000019/);
 directory.face({...member,hasAvatar:false},face);
 assert.equal(face.face.src,undefined);
 assert.equal(face.face.textContent,'2');
});

test('a late portrait and cached account details cannot survive logout and a replacement login',async t=>{
 let resolvePhoto;
 const delayed=new Promise(resolve=>{resolvePhoto=resolve;});
 let user='former',fetches=0;
 const directory=await directoryFixture(t,async p=>{
  if(!user)throw Object.assign(Error('logged out'),{roomState:'signedOut'});
  if(p.action==='directory')return {seat:1,seats:[{id:1,updated:42,name:user,hasAvatar:true}]};
  if(p.action==='avatar'){
   fetches++;
   return user==='former'?delayed:{avatar:'data:image/png;base64,Yg=='};
  }
  return {};
 });
 const node=directory.face(directory.members[0]);
 user='';
 await directory.refresh();
 assert.deepEqual(directory.members,[]);
 assert.equal(directory.summary,'请先登录');
 user='current';
 directory.reset();
 await settle();
 directory.face(directory.members[0],node);
 await settle();
 resolvePhoto({avatar:'data:image/png;base64,YQ=='});
 await settle();
 assert.equal(fetches,2);
 assert.equal(node.face.src,'data:image/png;base64,Yg==');
 assert.equal(directory.members[0].name,'current');
});

test('public people use only listed seats and reported status, including the current account',async t=>{
 const rows=[
  {id:1,username:'本人',online:false},
  {id:2,name:'匿名',accountCard:false,station:'已公开工位',nickname:'隐藏',bio:'没有共享',hasAvatar:true,
   avatar:'原始图片',localContact:'private',appearance:{ring:'wave',privateField:'private'}},
  {id:3,unknown:true,name:'目录占位'},
  {id:4,placeholder:true,name:'占位'},
  {id:5,username:'另一个人',working:true,workingUntil:Date.now()+60000}
 ];
 const directory=await directoryFixture(t,async p=>p.action==='directory'?{seat:1,seats:rows}:{ok:true});
 assert.deepEqual(directory.members.map(m=>m.id),[1,2,5]);
 assert.equal(directory.label(directory.members[0]),'我 · 离线');
 assert.equal(directory.label(directory.members[2]),'状态未知');
 assert.equal(directory.summary,'3 人 · 0 人在线');
 const hidden=directory.members[1];
 assert.equal(hidden.name,'已公开工位');
 assert.equal(hidden.hasAvatar,false);
 assert.doesNotMatch(JSON.stringify(hidden),/隐藏|没有共享|原始图片|匿名|private/);
 delete rows[0].online;
 await directory.refresh();
 assert.equal(directory.label(directory.members[0]),'我 · 状态未知');
});

test('opening a public profile stays local and follows the selected seat across consent and membership changes',async t=>{
 let rows=[{id:3,name:'同名',accountCard:true},{id:7,name:'同名',nickname:'可见昵称',bio:'可见简介',accountCard:true,online:true}];
 const calls=[],cards=[];
 const directory=await directoryFixture(t,async p=>{
  calls.push(p.action);
  return p.action==='directory'?{ok:true,seat:3,seats:rows}:{ok:true};
 },undefined,options=>{
  const card={...options,closed:false};cards.push(card);
  return {update(member){card.member=member;},close(){card.closed=true;card.onClose();}};
 });
 const opener={...portraitNode(),matches:selector=>selector==='[aria-haspopup="dialog"]'};
 const initial=[...calls];
 assert.equal(directory.openPerson('7',opener),false);
 assert.equal(directory.openPerson(99,opener),false);
 assert.equal(directory.openPerson(7,opener),true);
 assert.equal(cards.length,1);
 assert.equal(cards[0].member.id,7);
 assert.equal(cards[0].opener,opener);
 assert.equal(opener.getAttribute('aria-expanded'),'true');
 assert.equal(cards[0].directory.label(cards[0].member),'在线');
 assert.deepEqual(Object.keys(cards[0].directory).sort(),['decorate','face','identityFor','label','release']);
 assert.deepEqual(calls,initial,'selecting a public member never opens a room, requests a session or saves a contact');
 rows[1]={...rows[1],online:false,accountCard:false,station:'公开署名'};
 await directory.refresh();
 assert.equal(cards[0].member.name,'公开署名');
 assert.equal(cards[0].directory.label(cards[0].member),'离线');
 assert.doesNotMatch(JSON.stringify(cards[0].member),/同名|可见昵称|可见简介/);
 rows=rows.slice(0,1);
 await directory.refresh();
 assert.equal(cards[0].closed,true);
 assert.equal(opener.getAttribute('aria-expanded'),'false');
 assert.equal(directory.openPerson(7,opener),false);
 assert.equal(directory.openPerson(3,opener),true);
 cards[0].onClose();
 assert.equal(opener.getAttribute('aria-expanded'),'true','an old close cannot deselect a newer card');
 directory.reset(true);
 assert.equal(cards[1].closed,true);
 assert.equal(opener.getAttribute('aria-expanded'),'false');
 assert.equal(directory.openPerson(3),false);
 assert.ok(calls.every(action=>['presence','directory'].includes(action)));
});
