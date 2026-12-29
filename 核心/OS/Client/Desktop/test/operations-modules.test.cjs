'use strict';
// AI-CHAIN: operations.entry -> operations.canvas | Local fixtures, no platform, token store or SSH access.
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const {mappedRows,exchange,target}=require('../../../Program/operations/connector.cjs');
let parseSheet,metrics;
before(async()=>{
 ({parseSheet}=await import('../../../Program/operations/records.mjs'));
 ({metrics}=await import('../../../Program/operations/operations-data.mjs'));
});
test('imports quoted CSV, pasted tables and JSON without changing leading zeroes or embedded newlines',()=>{
 const d=parseSheet('\uFEFF店名,编号,备注\r\n"南,店",00027,"一行\n""二行"""\r\n');
 assert.deepEqual(d.rows,[['南,店','00027','一行\n"二行"']]);
 assert.deepEqual(parseSheet('门店\t订单\n甲\t\n').rows,[['甲','']]);
 assert.deepEqual(parseSheet('门店\t订单\n甲\t0\n乙\t12').rows,[['甲','0'],['乙','12']]);
 assert.deepEqual(parseSheet('[{"门店":"甲","库存":0},{"库存":null,"门店":"乙"}]').rows,[['甲','0'],['乙','']]);
 for(const s of ['a,a\n1,2','a,b\n1','a\n"a','id,token\n1,b','[{"id":9007199254740993}]','编号\n'+('a\n'.repeat(1001))])assert.throws(()=>parseSheet(s));
});
test('project-local metrics retain zero, count missing values, follow refresh and chart labels',()=>{
 const module=parseSheet('门店,订单\n南,0\n北,19\n西,\n东,5'),project={widgets:[{id:'shops',module}]};
 const w={kind:'metric',binding:{widget_id:'shops',field:'订单',label:'门店',reduce:'sum'}};
 const get=()=>metrics(w,project);
 assert.equal(get().value,24);assert.equal(get().skipped,1);assert.deepEqual(get().labels,['南','北','东']);
 w.binding.reduce='avg';assert.equal(get().value,8);
 w.binding.reduce='count';assert.equal(get().value,4);
 w.binding.reduce='last';module.rows[3][1]='0';assert.equal(get().value,0);
 assert.equal(metrics(w,{widgets:[]}).value,null);
});
test('feed maps only requested JSON fields and requires an exact HTTPS origin',()=>{
 const feed={keys:['product.name','qty'],path:'data.items'};
 assert.deepEqual(mappedRows({data:{items:[{product:{name:'a'},qty:0,secret:'x'}]}},feed),[['a','0']]);
 assert.throws(()=>mappedRows({data:{items:[{qty:0}]}},feed));
 assert.throws(()=>mappedRows({data:{items:[{qty:9007199254740993,product:{name:'x'}}]}},feed));
 assert.equal(target('https://example.invalid','/v1/store').href,'https://example.invalid/v1/store');
 for(const [host,path] of [['http://example.invalid','/x'],['https://example.invalid','//elsewhere'],['https://user@example.invalid','/'],['https://example.invalid','/../admin']])assert.throws(()=>target(host,path));
});
function harness(op,answer=1,timeout=false){
 const w={id:'block',pending:{id:'sync',row:0},title:'商品',module:{columns:['编号','数量'],rows:[['A','30']],actions:[{id:'sync',label:'同步',op}],feed:{name:'ERP',path:'data',keys:['sku','qty'],read:'/stocks',write:'/save'}}};
 const board={revision:2,projects:[{id:'p',name:'一店',widgets:[w]}]};
 const req={origin:'https://example.invalid',token:'only-once',revision:2,project_id:'p',widget_id:'block'};
 const sent=[],shown=[];
 const deps={
  canvas:async r=>{
   assert(!JSON.stringify(r).includes('only-once'));
   if(r.action!=='read'){
    if(r.revision!==board.revision)throw Error('stale');board.revision++;
    if(r.action==='resolve_action')delete w.pending;
    else if(r.action==='replace_rows')w.module.rows=r.rows;
    else assert.fail(r.action);
   }
   return {ok:true,board:structuredClone(board)};
  },
  confirm:async data=>{shown.push(data);return {response:answer};},
  send:async(url,method,token,body,receipt)=>{
   assert(!w.pending);assert.equal(token,'only-once');assert(receipt);
   sent.push({url:url.href,method,body});
   if(timeout)throw Error('only-once');
   return {status:200,text:'{"data":[{"sku":"B","qty":0,"unselected":"not returned"}]}'};
  }
 };
 return {call:()=>exchange(req,deps),sent,shown,w,board,req};
}
test('submission reconstructs dotted keys and rejects conflicting destinations before approval',async()=>{
 const h=harness('submit');
 h.w.module.feed.keys=['stock.sku','stock.qty'];
 assert((await h.call()).ok);
 assert.deepEqual(JSON.parse(h.sent[0].body),{stock:{sku:'A',qty:'30'}});
 for(const keys of [['a','a.b'],['a.b','a'],['a.__proto__','b']]){
  const bad=harness('submit');bad.w.module.feed.keys=keys;
  assert(!(await bad.call()).ok);assert.equal(bad.sent.length,0);assert.equal(bad.shown.length,0);assert(bad.w.pending);
 }
});
test('approval cancelled or stale prevents platform call',async()=>{
 for(const h of [harness('submit',0),harness('refresh',0)]){assert(!(await h.call()).ok);assert(!h.sent.length);assert(h.w.pending);}
 const h=harness('submit');h.board.revision++;assert(!(await h.call()).ok);assert(!h.sent.length);
});
test('read consumes a single intent and refreshes only mapped rows',async()=>{
 const h=harness('refresh');const ack=await h.call();assert(ack.ok);
 assert.deepEqual(h.w.module.rows,[['B','0']]);assert.equal(h.sent.length,1);assert.equal(h.sent[0].method,'GET');
 assert(!JSON.stringify([h.shown,ack]).includes('only-once'));
});
test('write shows exact JSON and uses one-shot confirmation even for concurrent requests',async()=>{
 const h=harness('submit');const results=await Promise.all([h.call(),h.call()]);
 assert.equal(results.filter(r=>r.ok).length,1);assert.equal(h.sent.length,1);assert.equal(h.sent[0].method,'POST');
 assert.deepEqual(JSON.parse(h.sent[0].body),{sku:'A',qty:'30'});assert(h.shown[0].detail.includes(h.sent[0].body));
 const t=harness('submit',1,true),ack=await t.call();assert(!ack.ok);assert(ack.receipt);assert(!JSON.stringify(ack).includes('only-once'));
 await t.call();assert.equal(t.sent.length,1);
});

test('operations panel inspect and board re-renders never stack resize grips or leak active grips',async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../../../Program/operations/operations.mjs'),'utf8');
 assert.match(src,/clearInspectGrip\(\)/,'inspect/render/close clean up the panel resize grip');
 assert.match(src,/clearBoardGrips\(\)/,'board re-renders and close destroy prior card/tile grips');
 // Verify attachPanelResize actually removes its grip button on destroy and never stacks when replaced.
 const {attachPanelResize}=await import('../../../../../中枢/UI/spatial-domain.mjs');
 const children=[];
 const doc={
  addEventListener(){},removeEventListener(){},
  createElement(tag){
   const el={tagName:tag.toUpperCase(),className:'',dataset:{},title:'',hidden:false,style:{},
    setAttribute(){},hasAttribute:()=>false,remove(){const i=children.indexOf(el);if(i>=0)children.splice(i,1);}};
   return el;
  }
 };
 const win={cancelAnimationFrame(){},requestAnimationFrame:()=>1,addEventListener(){},removeEventListener(){},AbortController};
 doc.defaultView=win;
 const panel={ownerDocument:doc,offsetWidth:320,offsetHeight:200,dataset:{},style:{},removeAttribute(){},append(...items){children.push(...items);}};
 let active=null;
 for(let i=0;i<5;i++){
  active?.destroy();
  active=attachPanelResize(panel,{apply(){},label:'调整渠道详情大小'});
 }
 assert.equal(children.length,1,'replacing panel inspect grip must keep at most one .canvas-resize button');
 active.destroy();
 assert.equal(children.length,0,'closing panel removes its resize grip button');
});

function makeEditorMockUI(){
 const mk=tag=>{
  const attrs=new Map();
  return {
   tagName:tag.toUpperCase(),className:'',hidden:false,disabled:false,textContent:'',value:'',name:'',
   style:{},dataset:{},children:[],isConnected:true,
   get lastChild(){return this.children[this.children.length-1];},
   setAttribute(k,v){attrs.set(k,String(v));},
   getAttribute(k){return attrs.get(k);},
   append(...nodes){for(const n of nodes){if(n){n.parentElement=this;this.children.push(n);}}},
   replaceChildren(...nodes){this.children=[];this.append(...nodes);},
   focus(){},remove(){},addEventListener(){},querySelectorAll(){return [];},closest(){return null;}
  };
 };
 const doc={activeElement:null,createElement:mk};
 const el=(tag,cls='',text='')=>{const n=mk(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const btn=(label,onClick,cls='')=>{const b=el('button',cls,label);b.onclick=onClick;return b;};
 const ctrl=(label,_icon,onClick)=>btn(label,onClick);
 const icon=()=>el('span');
 const find=(node,pred)=>{
  if(!node)return null;
  if(pred(node))return node;
  for(const c of node.children||[]){const hit=find(c,pred);if(hit)return hit;}
  return null;
 };
 return {doc,el,btn,ctrl,icon,find};
}

test('editor.hide clears panel resize dimensions and spatialCard marker after channel inspection',async()=>{
 const {createEditor}=await import('../../../Program/operations/editor.mjs');
 const ui=makeEditorMockUI(),panel=ui.el('aside','ops-inspector'),viewport=ui.el('div','ops-viewport');
 let closed=0;
 const ed=createEditor(ui,{
  panel,viewport,api:{},save:async()=>({projects:[]}),board:()=>({revision:1,projects:[]}),
  view:()=>ui.el('div'),context:()=>({snapshot:{at:Date.now(),maxBonus:0,quoted:Date.now()}}),
  focus(){},close(){closed++;},copy:async()=>{},say(){},reload:async()=>true,directory:()=>'',currentRevision:async()=>true
 });
 panel.dataset.spatialCard='';
 panel.style.width='520px';
 panel.style.height='380px';
 ed.inspect({name:'ch1',kind:'text',cost:1,rate:1,base:1,credits:0,cache:0,input:0,output:0,failures:0,missing:[],drift:[]});
 ed.hide();
 assert.equal(panel.hidden,true);
 assert.equal(panel.style.width,'');
 assert.equal(panel.style.height,'');
 assert.equal(Object.hasOwn(panel.dataset,'spatialCard'),false);
 assert.equal(closed,1);
 // Subsequent panel (e.g. project settings) inherits clean sizing.
 ed.projects();
 assert.equal(panel.hidden,false);
 assert.equal(panel.style.width,'');
 assert.equal(panel.style.height,'');
 assert.equal(Object.hasOwn(panel.dataset,'spatialCard'),false);
});

test('module-editor.approve guards out-of-bounds pending rows and missing feed while keeping reject working',async()=>{
 const {createEditor}=await import('../../../Program/operations/editor.mjs');
 const ui=makeEditorMockUI(),panel=ui.el('aside','ops-inspector'),viewport=ui.el('div','ops-viewport');
 const saved=[];
 const ed=createEditor(ui,{
  panel,viewport,api:{},
  save:async(req,rev)=>{saved.push({req,rev});return {projects:[]};},
  board:()=>({revision:4,projects:[]}),view:()=>ui.el('div'),context:()=>({}),
  focus(){},close(){},copy:async()=>{},say(){},reload:async()=>true,directory:()=>'',currentRevision:async()=>true
 });
 const p={id:'p1',name:'一店',widgets:[]};
 const oobWidget={
  id:'w1',title:'库存',kind:'module',pending:{id:'send',row:5},
  module:{columns:['商品','库存'],rows:[['A','1']],actions:[{id:'send',label:'提交此行',op:'submit'}],feed:{name:'ERP',keys:['sku','qty'],read:'/r',write:'/w'}}
 };
 assert.doesNotThrow(()=>ed.approve(p,oobWidget));
 assert.equal(ui.find(panel,n=>n.tagName==='BUTTON'&&n.textContent==='继续核对'),null,'missing row must not offer submit confirmation');
 const rejectBtn=ui.find(panel,n=>n.tagName==='BUTTON'&&n.textContent==='拒绝请求');
 assert.ok(rejectBtn,'reject button stays rendered when row is out of bounds');
 await rejectBtn.onclick();
 assert.equal(saved.length,1);
 assert.deepEqual(saved[0],{req:{action:'resolve_action',project_id:'p1',widget_id:'w1',action_id:'send'},rev:4});

 // Also verify missing feed does not crash and keeps reject button.
 const noFeedWidget={
  id:'w2',title:'无映射',kind:'module',pending:{id:'pull',row:0},
  module:{columns:['商品'],rows:[],actions:[{id:'pull',label:'读取平台',op:'refresh'}]}
 };
 assert.doesNotThrow(()=>ed.approve(p,noFeedWidget));
 assert.ok(ui.find(panel,n=>n.tagName==='BUTTON'&&n.textContent==='拒绝请求'));
});

test('module-editor.approve opens receipt only if panel stayed uninterrupted, never after hide or panel switch',async()=>{
 const {createEditor}=await import('../../../Program/operations/editor.mjs');
 const p={id:'p1',name:'一店',widgets:[]};
 const makeWidget=()=>({
  id:'w1',title:'库存',kind:'module',pending:{id:'send',row:0},
  module:{columns:['商品','库存'],rows:[['A','1']],actions:[{id:'send',label:'提交此行',op:'submit'}],feed:{name:'ERP',keys:['sku','qty'],read:'/r',write:'/w'}}
 });

 // Case 1: User closes panel while exchange is in-flight -> must stay hidden and report via say()
 {
  const ui=makeEditorMockUI(),panel=ui.el('aside','ops-inspector'),viewport=ui.el('div','ops-viewport');
  let resolveReq;const said=[];
  const ed=createEditor(ui,{
   panel,viewport,api:{operationsSnapshot:()=>new Promise(r=>{resolveReq=r;})},
   save:async()=>({projects:[]}),board:()=>({revision:2,projects:[]}),view:()=>ui.el('div'),context:()=>({}),
   focus(){},close(){},copy:async()=>{},say:m=>said.push(m),reload:async()=>true,directory:()=>'',currentRevision:async()=>true
  });
  ed.approve(p,makeWidget());
  const pending=ui.find(panel,n=>n.tagName==='BUTTON'&&n.textContent==='继续核对').onclick();
  ed.hide();
  resolveReq({ok:true,receipt:'RCPT-99',message:'已提交'});
  await pending;
  assert.equal(panel.hidden,true,'closed panel must not reopen for late receipt');
  assert.equal(said.length,1);
  assert.match(said[0],/RCPT-99/);
 }

 // Case 2: User opens another panel during await reload() -> must not clobber the new panel
 {
  const ui=makeEditorMockUI(),panel=ui.el('aside','ops-inspector'),viewport=ui.el('div','ops-viewport');
  let resolveReload;const said=[];
  const ed=createEditor(ui,{
   panel,viewport,api:{operationsSnapshot:async()=>({ok:true,receipt:'RCPT-100',message:'已提交'})},
   save:async()=>({projects:[]}),board:()=>({revision:2,projects:[]}),view:()=>ui.el('div'),context:()=>({}),
   focus(){},close(){},copy:async()=>{},say:m=>said.push(m),
   reload:()=>new Promise(r=>{resolveReload=r;}),directory:()=>'',currentRevision:async()=>true
  });
  ed.approve(p,makeWidget());
  const pending=ui.find(panel,n=>n.tagName==='BUTTON'&&n.textContent==='继续核对').onclick();
  await new Promise(r=>setImmediate(r));
  ed.projects();
  resolveReload(true);
  await pending;
  assert.equal(panel.hidden,false);
  assert.equal(panel.getAttribute('aria-label'),'运营项目','new panel must not be overwritten by late receipt');
  assert.match(said[0]||'',/RCPT-100/);
 }

 // Case 3 (counterexample / happy path): User keeps panel uninterrupted -> receipt dialog opens normally
 {
  const ui=makeEditorMockUI(),panel=ui.el('aside','ops-inspector'),viewport=ui.el('div','ops-viewport');
  const said=[];
  const ed=createEditor(ui,{
   panel,viewport,api:{operationsSnapshot:async()=>({ok:true,receipt:'RCPT-101',message:'已提交'})},
   save:async()=>({projects:[]}),board:()=>({revision:2,projects:[]}),view:()=>ui.el('div'),context:()=>({}),
   focus(){},close(){},copy:async()=>{},say:m=>said.push(m),reload:async()=>true,directory:()=>'',currentRevision:async()=>true
  });
  ed.approve(p,makeWidget());
  await ui.find(panel,n=>n.tagName==='BUTTON'&&n.textContent==='继续核对').onclick();
  assert.equal(panel.hidden,false,'uninterrupted submit should still show receipt panel');
  assert.equal(panel.getAttribute('aria-label'),'提交回执');
  assert.equal(said.length,0);
 }
});

test('operations connector blocks loopback, metadata, private, CGNAT, and mapped-IPv6 SSRF hosts and DNS lookups',async()=>{
 const {isDisallowedIP,safeLookup}=require('../../../Program/operations/connector.cjs');
 for(const host of [
  'https://127.0.0.1',
  'https://127.0.0.1:17936',
  'https://169.254.169.254',
  'https://10.0.0.1',
  'https://172.16.0.1',
  'https://192.168.1.2',
  'https://100.64.0.1',
  'https://[::1]',
  'https://[::ffff:127.0.0.1]',
  'https://[::ffff:169.254.169.254]',
  'https://[64:ff9b::127.0.0.1]',
  'https://[64:ff9b::169.254.169.254]',
  'https://[64:ff9b:1::10.0.0.1]',
  'https://[::ffff:0:127.0.0.1]',
  'https://[::127.0.0.1]',
  'https://[2002:7f00:1::]',
  'https://[2001::1]',
  'https://[fec0::1]',
  'https://[100::1]',
  'https://[2001:db8::1]',
  'https://localhost',
  'https://admin.internal',
 ]){
  assert.throws(()=>target(host,'/v1/stocks'),/公网 HTTPS/,`must block SSRF host ${host}`);
 }
 assert.equal(isDisallowedIP('8.8.8.8'),false);
 assert.equal(isDisallowedIP('2606:4700:4700::1111'),false);
 for(const badIp of [
  '::ffff:7f00:1','fc00::1','fe80::1','0::1','0000::1','0:0:0:0:0:ffff:127.0.0.1',
  '0:0:0:0:0:ffff:7f00:1','64:ff9b::127.0.0.1','64:ff9b:1::10.0.0.1',
  '::ffff:0:127.0.0.1','::127.0.0.1','2002:7f00:1::','2001::1','fec0::1','100::1','2001:db8::1',
 ]){
  assert.equal(isDisallowedIP(badIp),true,`must block IPv6 SSRF address ${badIp}`);
 }
 await new Promise(resolve=>{
  safeLookup('localhost',{},err=>{
   assert.ok(err);
   assert.match(err.message,/公网 HTTPS/);
   resolve();
  });
 });
 const {createProgramRuntime}=require('../../../Program/runtime/desktop.cjs');
 const rt=createProgramRuntime({BrowserWindow:class{constructor(){throw Error('should reject before creating window');}}});
 await assert.rejects(()=>rt.open({
  id:'example.csp',digest:'d'.repeat(64),name:'CSP',entry:'index.html',
  files:{'index.html':Buffer.from('<title>x</title>')},
  network:['https://a.com;script-src-elem'],
 }),/网络来源/);
});

test('operations readPortfolio validates snapshots, loops full file read, and rejects missing or oversized files',async()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const {readPortfolio}=require('../../../Program/operations/reader.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-ops-reader-'));
 try{
  const missing=await readPortfolio(dir);
  assert.equal(missing.ok,false);
  assert.match(missing.error,/尚未导入/);

  const now=Math.floor(Date.now()/1000)-10;
  const good={
   name:'New API',service:'ops.example',at:now,quoted:now,partial:false,maxBonus:10,
   groups:[{
    name:'default',kind:'token',matched:2,count:2,missing:[],drift:[],
    requests:3,buckets:[1,0,1,0,1,0,0,0],failures:0,lastFailure:0,e404:0,e502:0,
    rate:1,base:1,cost:0.5,credits:10,input:100,output:50,cache:25
   }]
  };
  fs.writeFileSync(path.join(dir,'new-api.json'),JSON.stringify(good),'utf8');
  const ok=await readPortfolio(dir);
  assert.equal(ok.ok,true);
  assert.equal(ok.data.groups[0].name,'default');

  fs.writeFileSync(path.join(dir,'new-api.json'),'x'.repeat(130*1024),'utf8');
  const huge=await readPortfolio(dir);
  assert.equal(huge.ok,false);
 }finally{
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
