import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {project} from './project-sources.mjs';
import {auditContracts} from './contract-audit.mjs';

test('historical references resolve separately from current desktop bytes and scene paths',()=>{
 const report=auditContracts();
 assert.deepEqual(report.issues,[]);
 assert(report.criteria.some(r=>r.state==='historical'));
 assert(report.chains.some(r=>r.state==='external'));
 assert(report.assembly.some(r=>r.state==='legacy-package'));
 assert(report.desktop.every(r=>r.verified));
 const crop=report.desktop.find(r=>r.alias==='Desktop/ui/image-crop.mjs');
 assert.equal(crop.current,'中枢/UI/image-crop.mjs');
 assert.equal(crop.legacyMatch,false);
 for(const name of ['groups','profile-media']){
  const source=fs.readFileSync(project('核心/OS/Client/Desktop/ui/'+name+'.mjs'),'utf8');
  assert(source.includes(crop.current));
 }
});
