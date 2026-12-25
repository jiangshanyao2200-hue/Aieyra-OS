'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),zlib=require('node:zlib');
const {createPromptEditor}=require('../host/prompts.cjs');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'eyra-sections-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=name=>path.join(root,name);
 const store=createPromptEditor(root,file('defaults')).sections;
 const old=()=>'',read=()=>store.read(old),save=(...rows)=>store.save(rows,old);
 return {file,read,save};
}
test('Eyra sections keep previous texts, literal blanks, archive and independent CAS revisions',t=>{
 const {file,read,save}=fixture(t);
 const raw='## 人格\nA\n## 工作\nB\n## 安全\nC\n## 思考方式\nD';
 fs.writeFileSync(file('协约.txt'),raw);
 fs.writeFileSync(file('Work.txt'),'retired');
 const [a,b,c]=read();
 assert.equal(a.original,raw);
 assert.deepEqual([a,b,c].map(r=>r.text.trim()),['A','B','C']);
 save({...b,text:'new'});
 save({...a,text:'new A'},{...c,text:''});
 assert.deepEqual(read().map(r=>r.text),['new A','new','']);
 assert.throws(()=>save({...b,text:'stale'}),/变化/);
 const doc=JSON.parse(fs.readFileSync(file('Eyra.sections.json')));
 assert.equal(JSON.parse(zlib.gunzipSync(Buffer.from(doc.archive,'base64'))).original,raw);
 assert.equal(read()[0].previous,a.text);
 assert.equal(fs.readFileSync(file('协约.txt'),'utf8'),raw);
 const r=save({...read()[1],text:'more'});r.rollback();
 assert.equal(read()[1].text,'new');
 const conflict=save({...read()[2],text:'test'});
 save({...read()[2],text:'changed'});
 assert.throws(conflict.rollback);
 assert.equal(read()[2].text,'changed');
});
test('A malformed sections file cannot reactivate a retired agreement',t=>{
 const {file,read}=fixture(t);
 fs.writeFileSync(file('协约.txt'),'legacy');
 fs.writeFileSync(file('Eyra.sections.json'),'{"schema":1,"sections":{}}');
 assert.throws(()=>read());
});
