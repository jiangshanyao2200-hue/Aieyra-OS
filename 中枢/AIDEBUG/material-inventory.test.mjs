import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {project,sha} from './project-sources.mjs';
import {inspectMaterial} from './material-inventory.mjs';
import {materialNodes} from './material-shelf.mjs';
import {cityIndex} from './city-index.mjs';
import {createDesktopHub} from './desktop-status.mjs';

const knowledge='中枢/AIDEBUG/知识库/';
const read=p=>readFileSync(project(knowledge+p),'utf8').replace(/\r\n/g,'\n');
test('selectors, keyboard state, timing, entry visibility and gesture sources stay traceable',()=>{
 const css=inspectMaterial('toolbar.css',[
  '@media (width < 400px){',
  ' .a:hover{transition:opacity .2s}',
  ' #model-display{display:none}',
  ' .a:focus-visible{outline:0}',
  '}',
 ].join('\n'));
 assert.ok(css.some(r=>r.type==='ui'&&r.name==='.a:hover'&&r.line===2));
 assert.ok(css.some(r=>r.type==='motion'&&r.kind==='transition'&&r.line===2));
 assert.ok(css.some(r=>r.type==='review'&&r.kind.includes('隐藏')&&r.line===3));
 assert.ok(css.some(r=>r.type==='review'&&r.kind.includes('焦点')&&r.line===4));
 const js=inspectMaterial('sample.mjs',[
  'export function show(view){',
  " const b=add(view,'button','添加模型');",
  ' b.hidden=false;',
  " b.addEventListener('click',open);",
  ' requestAnimationFrame(paint);',
  '}',
  'throw Error("never evaluate");'
 ].join('\n'));
 assert.ok(js.some(r=>r.type==='logic'&&r.name==='show'&&r.line===1));
 assert.ok(js.some(r=>r.kind==='界面构造'&&r.line===2));
 assert.ok(js.some(r=>r.type==='ui'&&r.name==='b.hidden'&&r.line===3));
 assert.ok(js.some(r=>r.type==='motion'&&r.line===5));
});

test('ignore placeholder tags and hidden markup examples, allow host-wrapped asynchronous scripts',()=>{
 const rows=inspectMaterial('doc.mjs',"const example='<nodeid> <local-path> <turnid>';await open();return []");
 assert.deepEqual(rows.filter(r=>r.kind==='标记'||r.kind.includes('语法')),[]);
 const html=inspectMaterial('view.html','<!-- <button/> --><button id="new"><svg></svg></button>');
 assert.equal(html.filter(r=>r.kind==='标记'&&r.name.startsWith('button')).length,1);
 assert.ok(html.some(r=>r.kind.includes('按钮名称')));
 assert.equal(inspectMaterial('errors.go','// <AI-CHAIN v1>\nconst rx = "<h1[^>]*>"').filter(r=>r.type==='ui').length,0);
});

test('archive and catalog resolve through the desktop reader and searchable map without exposing the full source manifest',async t=>{
 const profile=mkdtempSync(path.join(tmpdir(),'os-shelf-'));
 t.after(()=>rmdirSync(profile));
 const hub=createDesktopHub({},{profile});
 const get=async params=>{
  const r=await hub(params);
  assert.equal(r.ok,true,r.error||params.path);return r.data;
 };
 const kb=await get({action:'domain',domain:'dev.knowledge'});
 const lib=await get({action:'domain',domain:'dev.library'});
 const m=JSON.parse(read('素材库/全量索引.json'));
 const c=JSON.parse(read('功能素材库/catalog.json'));
 const functions=await get({action:'domain',domain:'dev.functions'});
 const stats=lib.stats;
 assert.equal(m.stats.files,m.files.length);
 assert.equal(lib.title,'UI 基建素材库');
 assert.equal(functions.title,'功能基建素材库');
 assert.equal(functions.domain,(await get({action:'domain',domain:'hub.functions'})).domain);
 assert.ok(!('components' in functions)&&!('templates' in lib));
 assert.ok(lib.chapters.every(d=>d.kind!=='logic'));
 assert.ok(functions.chapters.length&&functions.chapters.every(d=>d.kind==='logic'));
 assert.equal(lib.chapters.length+functions.chapters.length,m.chapters.length);
 assert.ok(kb.docs.every(d=>!d.rel.includes('素材库/')));
 assert.ok(lib.docs.every(d=>d.rel.startsWith('素材库/')));
 assert.ok(functions.docs.every(d=>d.rel.startsWith('功能素材库/')));
 assert.equal(stats.visual,stats.implemented+stats.consumerOnly+stats.unlisted);
 assert.equal(stats.uiComponents,lib.components.length);
 assert.equal(functions.stats.functions,c.components.length);
 assert.equal(functions.stats.roles,c.roles.length);
 assert.equal(functions.stats.tools,c.tools.length);
 assert.equal(functions.templates.length,c.components.length);
 assert.ok(!('files' in lib)&&!('excluded' in lib));
 assert.ok(!kb.docs.some(d=>d.rel.includes('/元件/档案/')));
 assert.ok(m.files.every(f=>/^(中枢|程序|核心)\//.test(f.path)&&!f.path.includes('/node_modules/')));
 const nodes=[...materialNodes({kb,lib,functions})],directory=cityIndex(null,nodes);
 assert.equal(new Set(nodes.map(n=>n.id)).size,nodes.length);
 for(const [term,guide] of [['功能基建素材库','功能基建索引'],['fn.tool-package','工具协约与授权'],['Sera','角色与工具目录'],['exec_command','角色与工具目录'],['动效 顶栏','motion-顶栏与浮层']]){
  const zone=term==='动效 顶栏'?'dev.library':'dev.functions';
  assert.ok(directory.find(term).some(row=>row.data.zone===zone&&row.data.docPath.includes(guide)),term);
 }
 const all=new Set(nodes.map(n=>n.docPath));
 for(const p of new Set([...functions.templates,...functions.roles,...functions.tools].map(item=>item.guide))){
  assert.ok(all.has(p),p);
  assert.ok((await get({action:'doc_read',path:p})).content.length>100,p);
 }
 for(const d of [...lib.chapters,...functions.chapters]){
  assert.equal(directory.byId.get('kb:'+d.rel).data.zone,d.kind==='logic'?'dev.functions':'dev.library');
  assert.ok(all.has(d.rel),d.rel);
  const content=(await get({action:'doc_read',path:d.rel})).content.replace(/\r\n/g,'\n');
  assert.ok(Buffer.byteLength(content)<160000,d.rel);
  assert.equal(sha(content),d.digest,d.rel);
 }
});

test('original knowledge remains available with a missing or invalid shelf',()=>{
 const kb={docs:[{rel:'README.md',title:'说明'}]};
 assert.equal([...materialNodes({kb})][0].zone,'dev.knowledge');
 const lib={chapters:[{rel:'../sample.md',kind:'ui'},{rel:'素材库/元件/档案/extra.md',kind:'unexpected'}]};
 assert.equal([...materialNodes({kb,lib})].length,1);
});
