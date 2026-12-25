import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {discover,coverageStatus} from './coverage.mjs';

test('candidate identity survives source motion but counts new siblings and owners',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-inventory-'));
 const file=path.join(dir,'entry.mjs');
 t.after(()=>{fs.unlinkSync(file);fs.rmdirSync(dir);});
 const scan=text=>{fs.writeFileSync(file,text);return discover({reachable:['entry.mjs'],imports:[]},dir);};
 const call="doc.createElement('button');",one='function first(){'+call+'}';
 const base=scan(one),moved=scan('\n// moved\n'+one);
 assert.equal(base.candidates.length,1);
 assert.notEqual(moved.candidates[0].line,base.candidates[0].line);
 assert.equal(coverageStatus(moved,null,base.candidates).newCount,0);
 const addition=scan('function first(){'+call+call+'}');
 assert.equal(coverageStatus(addition,null,base.candidates).newCount,1);
 const other=scan(one+'\nfunction other(){'+call+'}');
 assert.equal(coverageStatus(other,null,base.candidates).newCount,1);
 assert.equal(coverageStatus(other,null,[{file:'entry.mjs',line:1,column:1,kind:'factory'}]).newCount,null);
 const menu=scan("menuAction(on?'drawer.unpin':'drawer.pin',label,icon,handler);");
 assert.deepEqual(menu.ids.filter(s=>s.startsWith('drawer.')&&s!=='drawer.list'),['drawer.pin','drawer.unpin']);
 const extra=scan("menuAction(on?'drawer.unpin':'drawer.pin',label,icon,handler);menuAction('contact.avatar-source',label,icon,handler)");
 const verified=coverageStatus(extra,{report:{steps:[{id:'contact.avatar-source',pass:true,action:'click'}]}},menu.candidates);
 assert.equal(verified.newCount,1);assert.equal(verified.unasserted,2);
});
