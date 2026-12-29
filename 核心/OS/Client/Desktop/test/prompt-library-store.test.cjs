'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createRoleProfile}=require('../src/role-profile.cjs');
const paths=require('../src/paths.cjs');

function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-library-'));
 const file=path.join(dir,'Config','config.json');
 fs.mkdirSync(path.dirname(file));
 const configure=prompt_dir=>fs.writeFileSync(file,JSON.stringify({prompt_dir}));
 configure(path.join(dir,'prompts'));
 const release=require('../../../Contracts/storage/profile.cjs').use(file);
 t.after(()=>{
  release();
  if(path.dirname(path.resolve(dir))===path.resolve(os.tmpdir())&&path.basename(dir).startsWith('prompt-library-'))fs.rmSync(dir,{recursive:true,force:true});
 });
 let account='';
 const open=()=>createRoleProfile(file,()=>account).call,call=open();
 const op=(op,extra={})=>call({action:'prompt_library',builtin:'contact',contact_id:'contact-1',section:'self',op,...extra});
 const read=(builtin='eyra')=>call({action:'read',builtin});
 const save=(role,edits)=>call({action:'save',builtin:role.builtin,library_scope:role.library_scope,
  ...(role.prompt_directory?{prompt_directory:role.prompt_directory}:{}),
  prompts:Object.entries(edits).map(([id,text])=>({id,text,version:role.prompts.find(p=>p.id===id).version}))});
 const storage=path.join(paths.privatePath(file,'settings_revisions'),'prompt-library');
 return {dir,file,configure,storage,call,open,op,read,save,login:id=>{account=id;}};
}
const role={builtin:'eyra',contact_id:undefined};
test('templates persist across reopen and are shared by section only, not inserted into prompts',t=>{
 const {op,open,read}=fixture(t);
 const before=read().prompts;
 const [original]=op('put',{name:'  会议  ',text:'角色\n正文'}).templates;
 assert.equal(original.name,'会议');
 assert.deepEqual(op('list',role).templates,[original]);
 assert.deepEqual(op('list',{section:'boundary'}).templates,[]);
 assert.deepEqual(open()({action:'prompt_library',op:'list',builtin:'cota',section:'self'}).templates,[original]);
 assert.deepEqual(read().prompts,before);
 assert.throws(()=>op('put',{name:'会议',text:'同名'}),/同名/);
 const previous={id:original.id,version:original.version};
 const [edited]=op('put',{...previous,name:'报告',text:'正文 2'}).templates;
 assert.equal(edited.id,original.id);
 assert.notEqual(edited.version,original.version);
 for(const action of ['delete','put'])assert.throws(()=>op(action,previous),/变化/);
 assert.deepEqual(op('delete',{id:edited.id,version:edited.version}).templates,[]);
 assert.deepEqual(op('list').history,[]);
});
test('contact histories stay with their contact and section, including literal blank versions',t=>{
 const {op}=fixture(t);
 const sections=['self','work','boundary','thinking'];
 for(const section of sections){
  op('record',{section,text:''});
  op('record',{section,text:section});
  op('record',{section,text:section});
 }
 for(const section of sections){
  assert.deepEqual(op('list',{section}).history.map(e=>e.text),[section,'']);
  assert.deepEqual(op('list',{section,contact_id:'contact-2'}).history,[]);
  assert.deepEqual(op('list',{section,builtin:'vaya',contact_id:undefined}).history,[]);
 }
 assert.throws(()=>op('record',{contact_id:'',text:'draft'}));
 assert.deepEqual(op('put',{contact_id:'',name:'新建',text:'给新联系人'}).history,[]);
 assert.equal(op('list').templates[0].text,'给新联系人');
});
test('account switches isolate records, guard stale writes, and preserve offline data',t=>{
 const {op,login,read,save,call,file}=fixture(t);
 const library_scope=call({action:'prompt_library',op:'scope'}).library_scope;
 const offline=read();
 assert.equal(offline.library_scope,library_scope);
 op('put',{name:'本机',text:'离线'});
 login('41');
 assert.throws(()=>op('put',{library_scope,name:'旧窗',text:'错误账号'}),/账号/);
 assert.throws(()=>save(offline,{self:'旧稿'}),/账号/);
 assert.equal(op('list').templates.length,0);
 const owner=op('record',{text:'原稿'}).library_scope;
 op('put',{name:'模板',text:'已登录'});
 login('42');
 for(const action of ['list','record','delete'])assert.throws(()=>op(action,{library_scope:owner,text:'旧帐号'}),/账号/);
 assert.deepEqual(op('list').templates,[]);
 assert.deepEqual(op('list').history,[]);
 login(41);
 assert.equal(op('list').history[0].text,'原稿');
 login('');
 assert.equal(op('list').templates[0].text,'离线');
 assert.throws(()=>createRoleProfile(file).call({action:'prompt_library',op:'scope'}));
});
test('Eyra writes once per changed section and keeps the legacy previous local across login and logout',t=>{
 const {op,read,save,login,file}=fixture(t);
 const old=createRoleProfile(file),p=old.call({action:'read',builtin:'eyra'}).prompts[0];
 old.call({action:'save',builtin:'eyra',prompts:[{id:p.id,text:'已有正文',version:p.version}]});
 assert.equal(read().prompts[0].previous,undefined);
 assert.equal(op('list',role).history[0].text,p.text);
 login(71);
 assert.deepEqual(op('list',role).history,[]);
 const before=read(),next=save(before,{self:'第一稿',work:before.prompts[1].text});
 assert.equal(next.prompts[0].previous,undefined);
 assert.deepEqual(op('list',role).history.map(e=>e.text),['已有正文']);
 assert.deepEqual(op('list',{...role,section:'work'}).history,[]);
 assert.throws(()=>save(before,{self:'版本冲突'}),/变化/);
 save(next,{self:'第二稿'});
 assert.deepEqual(op('list',role).history.map(e=>e.text),['第一稿','已有正文']);
 login('');
 assert.deepEqual(op('list',role).history.map(e=>e.text),[p.text]);
});
test('changing Eyra prompt directory invalidates old lookups and isolates histories',t=>{
 const {dir,configure,op,read,save}=fixture(t);
 const before=read();
 save(before,{self:'新正文'});
 configure(path.join(dir,'other'));
 assert.throws(()=>op('list',{...role,prompt_directory:before.prompt_directory}),/目录/);
 assert.deepEqual(op('list',role).history,[]);
 configure(before.prompt_directory);
 assert.equal(op('list',role).history[0].text,before.prompts[0].text);
});
test('built-in four-section saves preserve separate roles and per-section histories',t=>{
 const {dir,op,read,save}=fixture(t);
 const overrides=require('../src/resources.cjs').runtimeOverrideRoot();
 assert.equal(path.relative(dir,overrides),path.join('Data','Overrides'));
 for(const builtin of ['cota','vaya']){
  const before=read(builtin);
  assert.deepEqual(before.prompts.map(p=>p.id),['self','work','boundary','thinking']);
  save(before,{work:builtin+' 任务',thinking:builtin+' 思考'});
  for(const row of before.prompts){
   const {history}=op('list',{builtin,contact_id:undefined,section:row.id});
   assert.deepEqual(history.map(e=>e.text),['work','thinking'].includes(row.id)?[row.text]:[]);
  }
 }
});
test('a damaged archive blocks writes without overwriting prompt text or library data',t=>{
 const {op,save,read,storage,login}=fixture(t);
 login(99);
 const before=save(read(),{self:'第一版'});
 const file=fs.readdirSync(storage).map(f=>path.join(storage,f)).find(f=>JSON.parse(fs.readFileSync(f)).items.length);
 fs.writeFileSync(file,'broken');
 assert.throws(()=>save(before,{self:'不得保存'}),/原文件/);
 assert.equal(read().prompts[0].text,'第一版');
 assert.throws(()=>op('list',role),/原文件/);
 assert.equal(fs.readFileSync(file,'utf8'),'broken');
});
test('invalid sections, contact IDs, oversized data, and empty templates never enter the library',t=>{
 const {op,storage}=fixture(t);
 for(const args of [{section:'__proto__'},{builtin:'user'},{contact_id:'../wrong'},{...role,section:'thinking'},
   {account_id:'other'},{prompt_directory:'irrelevant'},{contact_id:1}])assert.throws(()=>op('list',args));
 for(const args of [{name:' '},{name:'a'.repeat(49)},{name:'\n非法\n名称'},{text:'\udeaf'},{text:'  '},{text:'a'.repeat((2<<20)+1)}]){
  assert.throws(()=>op('put',{name:'样例',text:'正文',...args}));
 }
 assert.throws(()=>op('record',{text:'字'.repeat(11000)}));
 assert.throws(()=>op('record',{...role,text:'假记录'}));
 assert.deepEqual(fs.readdirSync(storage),[]);
});
test('a later section failing rolls the earlier archive and both active texts back',t=>{
 const {op,read,save,storage,login}=fixture(t);
 login('owner');
 const first=save(read(),{work:'原工作稿'});
 const second=save(first,{work:'现工作稿'});
 const record=fs.readdirSync(storage).map(f=>path.join(storage,f))
  .find(f=>JSON.parse(fs.readFileSync(f)).items[0]?.text==='原工作稿');
 fs.writeFileSync(record,'unreadable');
 assert.throws(()=>save(second,{self:'新人格稿',work:'新工作稿'}),/原文件/);
 assert.deepEqual(read().prompts,second.prompts);
 assert.deepEqual(op('list',role).history,[]);
 assert.equal(fs.readFileSync(record,'utf8'),'unreadable');
});
test('rolling history keeps the newest 30 distinct consecutive edits',t=>{
 const {op}=fixture(t);
 for(let i=0;i<32;i++)op('record',{text:String(i)});
 const history=op('list').history;
 assert.equal(history.length,30);
 assert.equal(history[0].text,'31');
 assert.equal(history.at(-1).text,'2');
});
