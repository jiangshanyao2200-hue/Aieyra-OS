import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {knowledgeReference,headingKey,consensusMatches,queryConsensus} from './knowledge-links.mjs';
import {buildSubsystemCatalog,planSmartVerification} from './subsystem-index.mjs';
import {defaultDocForNode,moduleDocuments,moduleDocument} from './module-ledger.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const dir=path.join(here,'知识库');
const read=file=>fs.readFileSync(path.join(dir,file),'utf8').replace(/^\uFEFF/,'');
const guides=fs.readdirSync(path.join(dir,'共识/模块')).filter(f=>/^M\d{2}-.*\.md$/.test(f)).map(f=>'共识/模块/'+f);
const matrix='共识/03-模块共识矩阵.md';

test('reader resolves only indexed relative Markdown, including headings and component guides',()=>{
 const files=new Set(['INDEX.md',matrix,...guides,'素材库/元件/ctrl.pagination.md']);
 assert.deepEqual(knowledgeReference(guides[0],'../../INDEX.md#%E7%9B%AE%E5%BD%95',files),{path:'INDEX.md',section:'目录'});
 assert.equal(knowledgeReference('INDEX.md',encodeURI(matrix),files).path,matrix);
 assert.equal(knowledgeReference(matrix,'./模块/'+guides[0].split('/').pop(),files).path,guides[0]);
 assert.equal(knowledgeReference('素材库/UI基建索引.md','元件/ctrl.pagination.md',files).path,'素材库/元件/ctrl.pagination.md');
 assert.equal(headingKey('2026-12-16｜技术说明'),headingKey('2026 12 16 技术说明'));
 for(const raw of ['file:///INDEX.md','javascript:alert(0)','https://example.invalid/INDEX.md','//INDEX.md','..%2f..%2fINDEX.md','%2fINDEX.md','../x.md','../INDEX.md?x','..\\INDEX.md','%XX','../INDEX.md#%XX','#未登记','../INDEX.md%00'])assert.equal(knowledgeReference(matrix,raw,files),null,raw);
});
test('number queries resolve the entire current guide without matching M10 to M12',()=>{
 const docs=guides.map(name=>({file:'知识库/'+name,text:read(name)}));
 assert.equal(guides.length,12);
 for(const [n,d] of docs.entries()){
  const id='M'+String(n+1).padStart(2,'0');
  assert.ok(d.text.includes('module_id: '+id));
  assert.deepEqual([...d.text.matchAll(/^## (\d+)\. /gm)].map(m=>+m[1]),[1,2,3,4,5,6,7]);
  for(const q of [id,'m'+(n+1)])assert.deepEqual(consensusMatches(docs,q).map(x=>x.excerpt),[d.text]);
 }
});
test('a long paragraph exposes the actual match, and current notes rank above old proposals',()=>{
 const docs=[{file:'知识库/旧计划.md',text:'# 设置\n旧版'},{file:'知识库/共识/模块/M05-主题.md',text:'# 主题\n'+'文'.repeat(800)+'设置受控'}];
 const hits=consensusMatches(docs,'设置');
 assert.equal(hits.length,2);
 assert.match(hits[0].excerpt,/设置受控/);
 assert.equal(consensusMatches(docs,'不存在').length,0);
});
test('matrix, handbook metadata, source entries and scene names agree',()=>{
 const rows=read(matrix).split('\n').filter(line=>/^\| M\d\d /.test(line));
 assert.equal(rows.length,12);
 const scenes=new Set();
 for(const [n,line] of rows.entries()){
  const [,id,zone,guide,source,node,runs]=line.split('|').map(cell=>cell.trim().replaceAll(String.fromCharCode(96),''));
  const file=guides[n],guideText=read(file);
  assert.ok(guide.includes('('+file.slice('共识/'.length)+')')&&read('INDEX.md').includes('('+file+')'),id);
  assert.ok(guideText.includes('zone: '+zone)&&guideText.includes('module_id: '+id));
  assert.ok(fs.existsSync(path.resolve(here,'../..',source)),source);
  assert.equal(defaultDocForNode(node),file,node);
  for(const run of runs.split(/,\s*/))scenes.add(run);
 }
 assert.deepEqual([...scenes].sort(),'appearance browser capacity center contacts eyra handover link models operations pages partners popups reading sera studio topbar workspace'.split(' '));
});
test('each active handbook, directory and index points to readable guides and exact sections',()=>{
 const paths=fs.readdirSync(dir,{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>f.endsWith('.md'));
 const files=new Set(paths);
 for(const name of ['INDEX.md',matrix,...guides,'共识/07-协同记录与执行依据.md']){
  for(const [,href] of read(name).matchAll(/\]\(([^)\s]+\.md(?:#[^)\s]*)?)\)/g)){
   if(/^(?:[a-z]+:|<)/i.test(href))continue;
   // Source references outside the reader are checked separately against the full checkout.
   if(path.posix.join(path.posix.dirname(name),decodeURIComponent(href)).startsWith('../'))continue;
   const target=knowledgeReference(name,href,files);
   assert.ok(target,name+' -> '+href);
   if(target.section)assert.ok(read(target.path).split('\n').some(line=>line.startsWith('#')&&headingKey(line)===headingKey(target.section)),href);
  }
 }
});
test('matrix, browser, workspace and operations have their own current sections',()=>{
 for(const [node,module,subject] of [['matrix.computer','M01','Matrix'],['matrix.library','M01','Matrix'],['browser.surface','M11','Navi'],['operations.canvas','M12','Orin'],['workspace.canvas','M09','Iris'],['link.canvas','M10','Link']]){
  const docs=moduleDocuments(node);
  assert.ok(docs[0].file.includes('/'+module+'-'));
  assert.equal(docs.length,4);
  const plan=docs.find(r=>r.kind==='plan');
  assert.equal(plan.state,'available',node);
  assert.ok(moduleDocument(node,plan.index).title.includes(subject),node);
 }
});

test('knowledge catalog and incremental checks cover both the renderer and its consumers',()=>{
 const catalog=buildSubsystemCatalog();
 const entry='中枢/AIDEBUG/knowledge-links.mjs';
 assert.ok(catalog.subsystems.some(s=>s.id==='tests-and-kb'&&s.files.includes(entry)));
 for(const file of [entry,'中枢/AIDEBUG/知识库/INDEX.md','中枢/AIDEBUG/module-ledger.mjs','中枢/Core/editions/modules.json','核心/OS/Theme/runtime/markdown.mjs']){
  const plan=planSmartVerification([file],{graph:{nodes:{},edges:[],checks:{}}});
  assert.ok(plan.nodeTests.includes('中枢/AIDEBUG/knowledge-links.test.mjs'),file);
  assert.ok(plan.replayScenes.includes('center'),file);
  if(file.endsWith('markdown.mjs'))assert.ok(plan.replayScenes.includes('reading'));
 }
});

test('handoff reads live decisions without guessing from a matching archive or another topic',()=>{
 const index='知识库/INDEX.md',profile='知识库/共识/06-用户工作画像与证据边界.md';
 const log='知识库/共识/07-协同记录与执行依据.md',book='知识库/共识/模块/M09-作品.md';
 const docs=new Map([
  [index,'[M09 Iris 与画布](共识/模块/M09-作品.md)'],
  [profile,'# 画像\n## 接手 · 取舍\n仍需确认\n## 旧提案\n已废弃'],
  [log,'## 接手 · 判断\n只核对长历史'],
  [book,'---\nmodule_id: M09\nstatus: active\n---\n# 作品\n\n保护原图\n\n正文\n## 接手 · 恢复\n核对引用\n## 旧记录\n不再适用'],
  ['知识库/旧版.md','## 接手 · Iris\n旧入口']
 ]);
 const query=(q='接手 Iris')=>queryConsensus([...docs.keys()],f=>{
  assert.notEqual(f,'知识库/旧版.md');return docs.get(f);
 },q);
 assert.deepEqual(query().matches.map(h=>h.excerpt),['仍需确认','保护原图','核对引用']);
 assert.deepEqual(query('接手 m9').matches,query().matches);
 assert.deepEqual(query('接手').matches.map(h=>h.excerpt),['仍需确认','只核对长历史']);
 docs.set(profile,'## 接手 · 取舍\r\n用户已改口\r\n## 原决定\r\n仍需确认');
 assert.equal(query().matches[0].excerpt,'用户已改口');
 assert.equal(query('接手 没有登记').handoff.state,'unknown');
 docs.set(index,docs.get(index)+'\n[M10 另一张画布](共识/模块/M10-另一张.md)');
 assert.equal(query('接手 画布').handoff.state,'ambiguous');
 assert.equal(query('接手 画布').handoff.choices.length,2);
 assert.deepEqual(query('接手 画布').matches.map(h=>h.kind),['user']);
 docs.set(book,docs.get(book).replace('active','retired'));
 assert.equal(query().handoff.state,'incomplete');
 assert.equal(query().matches.length,1);
 docs.delete(book);
 assert.equal(query().handoff.state,'incomplete');
 docs.set(profile,'## 接手 · 冲突一\nA\n## 接手 · 冲突二\nB');
 assert.equal(query().matches.length,0);
 docs.delete(index);
 assert.equal(query().handoff.state,'incomplete');
});
test('all current modules resolve by number without consuming history or assigning unrelated work',()=>{
 const names=fs.readdirSync(dir,{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>f.endsWith('.md'));
 const query=q=>queryConsensus(names.map(name=>'知识库/'+name),file=>read(file.slice('知识库/'.length)),q);
 for(const f of guides){
  const key=path.basename(f).slice(0,3),result=query('接手 '+key);
  assert.equal(result.handoff.state,'available',key+JSON.stringify(result.handoff.gaps));
  assert.equal(result.matches.find(r=>r.kind==='module')?.file,'知识库/'+f);
  for(const hit of result.matches)assert.ok(hit.line>0&&hit.excerpt.length<=600);
 }
 for(const [alias,id] of [['Iris','M09'],['Link','M10'],['首页','M03'],['中枢','M08']]){
  const result=query('接手 '+alias);
  assert.deepEqual(result.matches,query('接手 '+id).matches);
  assert.ok(result.matches.every(row=>row.kind==='user'||row.file.includes('/'+id+'-')));
 }
});
test('read-only MCP and the command line share current sources, gap state, and keyword ranking',async()=>{
 const {createCenterMcpServer}=await import('../Agent/mcp-server.mjs');
 const {execFileSync}=await import('node:child_process');
 const server=createCenterMcpServer({profileDir:path.join(here,'test-unused-profile')});
 const command=q=>JSON.parse(execFileSync(process.execPath,[path.join(here,'hub.mjs'),'consensus',q,'--json'],
   {encoding:'utf8',windowsHide:true,maxBuffer:2*1024*1024}));
 const call=async (query,action='consensus')=>{
  const response=await server.handleMessage({jsonrpc:'2.0',id:1,method:'tools/call',
   params:{name:'center_knowledge',arguments:{action,query}}});
  assert.equal(response.result?.isError,false,JSON.stringify(response.error));
  return response.result.structuredContent;
 };
 for(const q of ['接手','接手 Iris','接手 Link','接手 未登记主题','Iris']){
  const cli=command(q),mcp=await call(q);
  assert.deepEqual(mcp.handoff,cli.handoff);
  assert.equal(mcp.matched,cli.matches.length);
  assert.deepEqual(mcp.matches,cli.matches.slice(0,8));
 }
 const doc=await call('M09','module_doc');
 assert.ok(doc.path.endsWith(guides[8])&&doc.revision.length===64);
});
