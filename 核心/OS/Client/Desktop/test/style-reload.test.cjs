'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const vm = require('node:vm');
const {pathToFileURL} = require('node:url');
const {setTimeout:wait} = require('node:timers/promises');
const {watchStyles} = require('../host/style-reload.cjs');

function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-style-'));
  const root = path.join(base, '核心/OS'), officeProduct = path.join(root, 'Program/official/link');
  const web = path.join(officeProduct, 'product/office/web'), ui = path.join(root, 'Client/Desktop/ui');
  const batches = [], errors = [], pages = [], stops = [];
  t.after(() => {
    for (const stop of stops) stop();
    if (path.dirname(base) === path.resolve(os.tmpdir()) && path.basename(base).startsWith('aieyra-style-'))
      fs.rmSync(base, {recursive:true, force:true, maxRetries:3});
  });
  function write(file, source='body{}') {
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, source);
    return file;
  }
  const home = write(path.join(ui, 'index.html'), '<!doctype html>');
  write(path.join(web, 'index.html'), '<!doctype html>');
  function start(options={}) {
    const stop = watchStyles({root, officeProduct, programs:[], contents:() => pages,
      onError:error => errors.push(error), onBatch:event => batches.push(event), ...options});
    stops.push(stop);
    return stop;
  }
  async function batch(predicate = () => true, timeout = 3000) {
    const until = Date.now() + timeout;
    do {
      const found = batches.find(predicate);
      if (found) return found;
      await wait(15);
    } while (Date.now() < until);
    assert.fail(JSON.stringify({batches, errors:errors.map(String)}));
  }
  return {base, root, web, officeProduct, ui, home, batches, errors, pages, write, start, batch};
}

const url = file => pathToFileURL(file).href;
function view(href, links=[]) {
  const dom = {baseURI:href, querySelectorAll:() => [...elements]};
  const elements = new Set();
  const page = {href, elements, events:[], executions:0, isDestroyed:() => false, getURL:() => page.href,
    executeJavaScript(code) {
      page.executions++;
      return vm.runInNewContext(code, {URL, document:dom, location:{href:page.href}, setTimeout, clearTimeout,
        CustomEvent:class { constructor(type, {detail}) { this.type=type; this.detail=detail; } },
        window:{addEventListener(){}, removeEventListener(){},
          dispatchEvent(event) { page.events.push(event); page.receive?.(event.detail); }}});
    }};
  function link(href) {
    return {href, media:'screen', disabled:false, dataset:{}, id:'sheet', isConnected:true,
      removeAttribute() { this.id=''; },
      remove() { elements.delete(this); this.isConnected=false; },
      cloneNode() { return link(this.href); },
      after(next) {
        elements.add(next);
        if (page.load) page.load(this, next);
        else setImmediate(() => next.onload());
      }};
  }
  for (const value of links) elements.add(link(value));
  return page;
}

test('a Windows-style atomic save follows nested file imports without reading CSSOM or reloading pages', async t => {
  const f=fixture(t);
  const map=f.write(path.join(f.base, '中枢/AIDEBUG/map.css'), '@import url("./growth.css");');
  const child=f.write(path.join(f.base, '中枢/AIDEBUG/growth.css'), '@import "../UI/头像.css?current";');
  const shared=f.write(path.join(f.base, '中枢/UI/头像.css'), '@import "../AIDEBUG/map.css";');
  const code=f.write(path.join(f.root, 'Program/code/code.css'));
  const operations=f.write(path.join(f.root, 'Program/operations/operations.css'));
  const page=view(url(f.home), [url(map)+'?theme=1#keep',url(code),url(operations)]);
  f.pages.push(page);
  f.start();
  fs.renameSync(f.write(shared+'.temp'),shared);
  f.write(code); f.write(operations);
  const first=await f.batch(b=>b.files.includes(shared));
  assert.equal(first.kind,'styles');
  assert.equal(first.applied,3); assert.equal(first.failed,0);
  assert([...page.elements].every(e=>e.id==='sheet'&&e.media==='screen'&&!e.dataset.styleCandidate));
  assert([...page.elements].some(e=>e.href.includes('theme=1&_aieyra_style=')&&e.href.endsWith('#keep')));
  f.write(child,'body{}');
  await f.batch(b=>b.files.includes(child));
  f.write(shared);
  const last=await f.batch(b=>b.generation>first.generation&&b.files.includes(shared));
  assert.equal(last.applied,0);
  assert.deepEqual(f.errors,[]);
});

test('only the owned loopback canvas receives Link styles including shared aliases, never private script events', async t => {
  const f=fixture(t), origin='http://127.0.0.1:34800/';
  const css=f.write(path.join(f.web,'link.css'));
  const common=f.write(path.join(f.base,'中枢/UI/infinite-canvas.css'));
  const module=f.write(path.join(f.ui,'program-menu.mjs'));
  const scripts=['link.mjs','legacy.js','index.html'].map(name=>f.write(path.join(f.web,name)));
  f.write(path.join(f.officeProduct,'os-assets.json'),JSON.stringify({
    '/canvas.css':'中枢/UI/infinite-canvas.css','/program-menu.mjs':'核心/OS/Client/Desktop/ui/program-menu.mjs',
    '//invalid.test/canvas.css':'中枢/UI/infinite-canvas.css'}));
  const office=view(origin+'#map',[origin+'link.css',origin+'canvas.css']);
  const outside=[view(origin),view('https://example.invalid/'),view(url(f.write(path.join(f.base,'external.html')))),
    view(url(f.write(path.join(f.ui,'vendor/demo.html'))))];
  f.pages.push(office,...outside);
  f.start({officeContents:()=>office});
  [css,common,module,...scripts].forEach(file=>f.write(file));
  const b=await f.batch();
  assert.equal(b.applied,2); assert.equal(office.events.length,0);
  assert(outside.every(x=>x.executions===0));
  assert.deepEqual(b.officeScripts.sort(),[...scripts,module].sort());
  f.pages.length=0;
  f.write(scripts[0]);
  const again=await f.batch(v=>v.generation>b.generation);
  assert.deepEqual(again.officeScripts,[scripts[0]]);
  assert.equal(again.applied,0);
});

test('a failed or obsolete replacement leaves its old sheet in place and an unrelated window still updates', async t => {
  const f=fixture(t), css=f.write(path.join(f.ui,'theme.css'));
  const pages=Array.from({length:3},()=>view(url(f.home),[url(css)]));
  f.pages.push(...pages);
  pages[0].load=(old,next)=>next.onerror();
  pages[1].load=(old,next)=>{old.href+='?switched';next.onload();};
  f.start(); f.write(css);
  const b=await f.batch();
  assert.equal(b.applied,1); assert.equal(b.failed,2);
  assert(pages.every(p=>p.elements.size===1));
  assert.equal([...pages[0].elements][0].href,url(css));
  assert.equal([...pages[1].elements][0].href,url(css)+'?switched');
});

test('presentation owners confirm the exact module, while unhandled files never claim success', async t => {
  const f=fixture(t), file=f.write(path.join(f.ui,'background.mjs')), unused=f.write(path.join(f.ui,'other.mjs'));
  const page=view(url(f.home));
  page.receive=detail=>{
    assert(Array.isArray(detail));
    assert(detail.includes(url(file)));
    detail.receipts.push(Promise.resolve({file:url(file),applied:true}));
  };
  f.pages.push(page);
  f.start(); f.write(file); f.write(unused);
  const b=await f.batch();
  assert.equal(page.events[0].type,'aieyra:presentation-updated');
  assert.equal(b.applied,1); assert.equal(b.failed,0);
  assert.deepEqual(b.scripts.find(x=>x.file===file),{file,applied:true});
  assert.deepEqual(b.scripts.find(x=>x.file===unused),{file:unused,applied:false});
  page.receive=d=>d.receipts.push(Promise.reject(Error('failed')),Promise.resolve({file:url(file),applied:false}));
  f.write(file);
  const second=await f.batch(v=>v.generation>b.generation);
  assert.equal(second.failed,2);
  assert.equal(second.applied,0);
});

test('official packages require admission for both changed assets and receiving pages', async t => {
  const f=fixture(t), root=path.join(f.root,'Program/official/example');
  const entry=f.write(path.join(root,'ui/entry.html')), privateCSS=f.write(path.join(root,'ui/view.css'));
  const globalCSS=f.write(path.join(f.ui,'common.css'));
  const program={root,manifest:{files:{'ui/entry.html':{},'ui/view.css':{}}}};
  const packaged=view(url(entry),[url(privateCSS),url(globalCSS)]), home=view(url(f.home),[url(globalCSS)]);
  let allow=false, checked=0;
  f.pages.push(packaged,home);
  f.start({programs:[program],verifyProgram:async p=>{checked++;assert.equal(p,program);return allow;}});
  f.write(privateCSS);f.write(globalCSS);f.write(path.join(root,'ui/unknown.mjs'));
  const b=await f.batch();
  assert.equal(checked,1);assert.equal(packaged.executions,0);assert.equal(home.executions,1);
  assert(!b.files.includes(privateCSS));assert(!b.scripts.length);
  allow=true;f.write(privateCSS);
  const second=await f.batch(v=>v.generation>b.generation);
  assert.equal(checked,2);assert.equal(second.applied,1);
});

test('file aliases outside the presentation tree and retired views are never executed', async t => {
  const f=fixture(t), unsafe=f.write(path.join(f.base,'private.css')), file=path.join(f.ui,'alias.css');
  const good=f.write(path.join(f.ui,'ok.css'));
  const page=view(url(f.home),[url(file),url(good)]);
  page.isDestroyed=()=>true;
  const publicPage=view(url(f.home),[url(file),url(good)]);
  f.pages.push(page,publicPage);f.start();
  fs.linkSync(unsafe,file);
  f.write(good);
  const b=await f.batch();
  assert(!b.files.includes(file));assert.equal(page.executions,0);assert.equal(b.applied,1);
  assert([...publicPage.elements].some(link=>link.href===url(file)));
});

test('continuous writes make bounded progress, and stop cancels later deliveries', async t => {
  const f=fixture(t), file=f.write(path.join(f.ui,'app.css'));
  f.pages.push(view(url(f.home),[url(file)]));
  const stop=f.start();
  let writes=0;
  const timer=setInterval(()=>f.write(file,'body{--revision:'+(++writes)+'}'),35);
  try {
    const b=await f.batch(()=>true,1800);
    assert(writes>=2 && b.applied===1);
  } finally { clearInterval(timer); }
  stop();stop();
  const n=f.batches.length;
  f.write(file);await wait(180);
  assert.equal(f.batches.length,n);
});

test('navigation or frame replacement during package verification retires the original document', async t => {
  const f=fixture(t), root=path.join(f.root,'Program/official/example');
  const entry=f.write(path.join(root,'ui/entry.html')), changed=f.write(path.join(root,'ui/view.css'));
  const program={root, manifest:{files:{'ui/entry.html':{},'ui/view.css':{}}}};
  const navigated=view(url(entry),[url(changed)]), replaced=view(url(entry),[url(changed)]);
  f.pages.push(navigated,replaced);
  f.start({programs:[program],verifyProgram:async ()=>{
    navigated.href=url(f.home);
    replaced.mainFrame={};
    return true;
  }});
  f.write(changed);
  const b=await f.batch();
  assert.equal(b.applied,0);
  assert.equal(navigated.executions+replaced.executions,0);
});

test('a module that becomes a file alias before verification returns cannot request an import', async t => {
  const f=fixture(t), root=path.join(f.root,'Program/official/example');
  const script=f.write(path.join(root,'ui/view.mjs')), other=f.write(path.join(f.base,'private.mjs'));
  const program={root, manifest:{files:{'ui/view.mjs':{}}}}, page=view(url(f.home));
  let first=true;
  f.pages.push(page);
  f.start({programs:[program],verifyProgram:async ()=>{
    if (first) {
      first=false;
      fs.unlinkSync(script);
      fs.linkSync(other,script);
    }
    return true;
  }});
  f.write(script);
  const b=await f.batch();
  assert.equal(page.executions,0);
  assert.deepEqual(b.scripts,[]);
  assert.equal(b.failed,1);
});

test('a stalled presentation handler cannot block later CSS saves', async t => {
  const f=fixture(t), js=f.write(path.join(f.ui,'background.mjs')), css=f.write(path.join(f.ui,'app.css'));
  const page=view(url(f.home),[url(css)]);
  page.receive=detail=>detail.receipts.push(new Promise(()=>{}));
  f.pages.push(page);
  f.start();
  f.write(js);
  for (let i=0; i<60 && !page.events.length; i++) await wait(15);
  assert.equal(page.events.length,1);
  f.write(css);
  const b=await f.batch(()=>true,4300);
  assert.equal(b.failed,1);
  assert.equal(b.applied,0);
  assert.equal((await f.batch(v=>v.generation>b.generation)).applied,1);
});

test('already mounted windows finish the current save even if a sibling is still completing its document', async t => {
  const f=fixture(t),css=f.write(path.join(f.ui,'app.css')),js=f.write(path.join(f.ui,'chat-layout.mjs'));
  let loading=true;
  const open=view(url(f.home),[url(css)]), late=view(url(f.home),[url(css)]);
  for (const page of [open,late]) page.receive=detail=>detail.receipts.push({file:url(js),applied:true});
  late.isLoadingMainFrame=()=>loading;
  f.pages.push(open,late);
  f.start();
  f.write(css);f.write(js);
  const release=Date.now()+2000;
  while(!open.executions&&Date.now()<release)await wait(15);
  assert.equal(open.executions,1);
  assert.equal(late.executions,0);
  loading=false;
  const b=await f.batch();
  assert.equal(late.executions,1);
  assert.equal(open.executions,1);
  assert.equal(b.applied,4);assert.equal(b.failed,0);
  assert.equal(late.events.length,1);
  assert([...late.elements][0].href.includes('_aieyra_style='));
});
test('a sibling navigating away during load never receives presentation code',async t=>{
  const f=fixture(t),js=f.write(path.join(f.ui,'chat-layout.mjs'));
  const open=view(url(f.home)),late=view(url(f.home));
  let loading=true;
  late.isLoadingMainFrame=()=>loading;
  open.receive=detail=>{late.href='https://example.invalid/';loading=false;detail.receipts.push({file:url(js),applied:true});};
  f.pages.push(open,late);
  f.start();f.write(js);
  const b=await f.batch();
  assert.equal(late.executions,0);assert.equal(open.executions,1);
  assert.equal(b.applied,1);
});

test('one stalled document reports a partial save without preventing a later retry',async t=>{
  const f=fixture(t),css=f.write(path.join(f.ui,'app.css'));
  const open=view(url(f.home),[url(css)]),late=view(url(f.home),[url(css)]);
  let loading=true;
  late.isLoadingMainFrame=()=>loading;
  f.pages.push(open,late);f.start();f.write(css);
  const partial=await f.batch();
  assert.equal(partial.applied,1);assert.equal(partial.failed,1);
  assert.equal(late.executions,0);
  loading=false;f.write(css);
  const complete=await f.batch(b=>b.generation>partial.generation);
  assert.equal(complete.applied,2);assert.equal(complete.failed,0);
  assert.equal(late.executions,1);
});
test('shutdown retires an in-flight stylesheet delivery to a loading sibling',async t=>{
  const f=fixture(t),css=f.write(path.join(f.ui,'app.css'));
  const open=view(url(f.home),[url(css)]),late=view(url(f.home),[url(css)]);
  let loading=true;
  late.isLoadingMainFrame=()=>loading;
  f.pages.push(open,late);
  const stop=f.start();f.write(css);
  const deadline=Date.now()+2000;
  while(!open.executions&&Date.now()<deadline)await wait(15);
  assert.equal(open.executions,1);assert.equal(late.executions,0);
  stop();loading=false;await wait(120);
  assert.equal(late.executions,0);
});
