// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: source; harness; grant
// Impact: python -B scripts/code-atlas.py show Client/Desktop/test/browser-access-copy.test.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../../Program/official/browser/ui/browser-panels.js'),'utf8');
function harness(write=async()=>{}){
 const nodes=new Map(),commands=[],copies=[],timers=new Map();let sequence=0;
 const node=tag=>({tag,hidden:false,disabled:false,isConnected:true,dataset:{},addEventListener(){},contains(){return false;},focus(){},children:[],attrs:{},style:{setProperty(){}},classList:{_set:new Set(),add(c){this._set.add(c);},remove(c){this._set.delete(c);},contains(c){return this._set.has(c);},toggle(c,f){if(f===undefined){if(this._set.has(c))this._set.delete(c);else this._set.add(c);}else if(f)this._set.add(c);else this._set.delete(c);}},
  append(...children){for(const child of children){child.parentElement=this;this.children.push(child);}},
  prepend(child){child.parentElement=this;this.children.unshift(child);},
  replaceChildren(...children){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);},
  querySelector(selector){return this.children.find(child=>child.tag===selector||selector==='[aria-current=true]'&&child.attrs['aria-current']==='true')||null;},
  cloneNode(){return node(this.tag);},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}});
 const get=id=>{
  if(id==='browser-visit')return nodes.get('panel-content')?.children.flatMap(row=>row.children).find(child=>child.id===id)||null;
  if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);
 };
 for(const id of ['back','forward','reload'])get(id).append(node('svg'));
 get('browser-panel').hidden=true;
 const context={document:{documentElement:node(),getElementById:get,createElement:node,createElementNS:(_ns,tag)=>node(tag),body:node()},window:{addEventListener(){}},navigator:{clipboard:{async writeText(text){copies.push(text);await write(text);}}},setTimeout:fn=>{timers.set(++sequence,fn);return sequence;},clearTimeout:id=>timers.delete(id)};
 context.URL=URL;vm.createContext(context);vm.runInContext(source,context);
 const ui=context.createBrowserPanels({command:a=>commands.push(a),openFind(){},layout(){}});
 return {ui,get,context,copyButton(){if(!ui.active)get('browser-menu').onclick();return get('panel-content').children.find(row=>row.id==='browser-copy-access');},commands,copies,expire(){const pending=[...timers.values()];timers.clear();for(const fn of pending)fn();}};
}
const grant={enabled:true,token:'fixture-only',base_url:'http://127.0.0.1:12345',expires_at:'later',scope:{tabs:[{active:true,tab_id:'tab-1'}]},actions:['snapshot']};
test('the orbit menu keeps its tab controls on repeated status and activates or closes the requested tab',()=>{
 const h=harness(),tabs=[{tab_id:'a',title:'首页',active:true},{tab_id:'b',title:'书单',active:false}];
 const rows=()=>h.get('panel-content').children.find(el=>el.className==='browser-panel-tabs').children;
 h.ui.update({tabs});h.ui.open('menu');
 const original=rows();
 h.ui.update({tabs:structuredClone(tabs)});assert.equal(rows(),original);
 assert.deepEqual(rows().map(row=>row.children[0].attrs['aria-current']),['true','false']);
 rows()[1].children[0].onclick();assert.deepEqual({...h.commands[0]},{action:'activate',tab_id:'b'});
 h.ui.update({tabs:tabs.map(tab=>({...tab,active:tab.tab_id==='b'}))});h.ui.open('menu');
 assert.deepEqual(rows().map(row=>row.children[0].attrs['aria-current']),['false','true']);
 rows()[0].children[1].onclick();assert.deepEqual({...h.commands[1]},{action:'close',tab_id:'a'});
});
test('bookmark menu toggles the current page and follows navigation',()=>{
 const h=harness(),url='https://example.test/one',bookmarks=[];
 h.ui.update({url,bookmarks});h.ui.open('bookmarks');
 const toggle=()=>h.get('panel-content').children.find(row=>row.children.some(label=>/收藏此页/.test(label.textContent||'')));
 assert(toggle());toggle().onclick();assert.equal(h.commands[0].action,'bookmark_toggle');
 h.ui.update({url,bookmarks:[{url,id:'one'}]});assert(toggle().children.some(label=>label.textContent==='取消收藏此页'));
 h.ui.update({url:'about:blank',bookmarks});assert.equal(toggle(),undefined);
});
test('profile actions stay in the menu and bookmarks also open directly',()=>{
 const h=harness();
 h.ui.update({profile:'default',cookies:{available:true},passwords:{available:true,origins:['https://sample.test']}});
 h.get('browser-menu').onclick();
 const rows=h.get('panel-content').children;
 const labels=rows.flatMap(row=>row.children.map(child=>child.textContent));
 for(const label of ['浏览身份','登录密码','收藏夹','下载','清理浏览数据'])assert.ok(labels.includes(label));
 assert.ok(!labels.includes('浏览器设置'));
 rows.find(row=>row.children.some(label=>label.textContent==='登录密码')).onclick();
 assert.equal(h.get('browser-panel').dataset.kind,'passwords');
 h.get('panel-close').onclick();h.get('bookmarks-button').onclick();
 assert.equal(h.get('browser-panel').dataset.kind,'bookmarks');
});
test('one click copies one authenticated guide despite duplicate access notifications, without opening a panel',async()=>{
 const h=harness();h.copyButton().onclick();h.copyButton().onclick();
 assert.equal(h.commands.length,1);assert.equal(h.commands[0].action,'access_enable');
 await h.ui.receiveAccess({enabled:false,starting:true});assert.equal(h.copies.length,0);
 await h.ui.receiveAccess(grant);await h.ui.receiveAccess(grant);
 assert.equal(h.copies.length,1);assert.match(h.copies[0],/Authorization: Bearer fixture-only/);assert.match(h.copies[0],/请等待当前人工输入完成/);
 assert.equal(h.ui.active,'menu');assert.equal(h.get('browser-panel').hidden,false);assert.equal(h.copyButton().disabled,false);
});
test('browser menu retains access revocation without handback or placement rows',async()=>{
 const h=harness();
 await h.ui.receiveAccess(grant);
 for(const detached of [false,true]){
  h.ui.update({control:'human',canDetach:true,detached});
  h.get('browser-menu').onclick();
  const labels=h.get('panel-content').children.flatMap(row=>row.children.map(child=>child.textContent));
  assert(labels.includes('撤销外部接入'));
  assert(labels.includes('浏览身份'));
  for(const label of ['允许 Agent 操作','独立窗口','放回 OS'])assert(!labels.includes(label));
  assert.equal(h.commands.length,0);
  h.get('panel-close').onclick();
 }
});
test('failed or timed-out copies remain retryable; unsolicited replies cannot write the clipboard',async()=>{
 let fail=true;const h=harness(async()=>{if(fail)throw Error('clipboard unavailable');});
 await h.ui.receiveAccess(grant);assert.equal(h.copies.length,0);
 h.copyButton().onclick();await h.ui.receiveAccess({enabled:false,error:'unavailable'});assert.equal(h.copyButton().disabled,false);assert.equal(h.copies.length,0);
 h.copyButton().onclick();await h.ui.receiveAccess(grant);assert.equal(h.copyButton().disabled,false);
 fail=false;h.copyButton().onclick();await h.ui.receiveAccess(grant);assert.equal(h.copies.length,2);
 h.copyButton().onclick();h.expire();await h.ui.receiveAccess(grant);assert.equal(h.copies.length,2);assert.equal(h.copyButton().disabled,false);
});
test('network result labels follow the active profile, clear on errors and never parse external text',()=>{
 const h=harness(),profiles=[{id:'local',label:'测试',proxy:true},{id:'other',label:'Other'}];
 const status={profile:'local',state:'passed',message:'示例结果',ip:'2001:db8::2',published:'2026-12-13',source:'<example.invalid>'};
 const view=extra=>h.ui.update({language:'zh-CN',profiles,profile:'local',proxyTest:status,...extra});
 const result=()=>h.get('panel-content').children.find(row=>row.id==='browser-proxy-result');
 const entries=()=>result().children[1].children.map(n=>[n.tag,n.textContent]);
 view();h.ui.open('profiles');
 assert.equal(result().attrs.role,'status');
 assert.equal(result().children[0].textContent,status.message);
 assert.deepEqual(entries(),[['dt','出口 IP'],['dd',status.ip],['dt','名单日期'],['dd',status.published],['dt','来源'],['dd',status.source]]);
 view({profile:'other'});assert.equal(result(),undefined);
 view({language:'en-US',proxyTest:{...status,ip:null,published:''}});
 assert.deepEqual(entries(),[['dt','Source'],['dd',status.source]]);
 for(const state of ['pending','failed']){
  view({proxyTest:{...status,state,message:state}});
  assert.equal(result().children.length,1);
  assert.equal(result().children[0].textContent,state);
 }
 view({proxyTest:null});assert.equal(result(),undefined);
 assert.deepEqual(h.commands,[]);
});

test('passwords panel tolerates malformed origin strings without crashing paint',()=>{
 const h=harness();
 h.ui.update({profile:'default',passwords:{available:true,origins:['not-a-valid-url','https://valid.test:8443']}});
 assert.doesNotThrow(()=>h.ui.open('passwords'));
 const hosts=h.get('panel-content').children.map(row=>row.children[0].textContent);
 assert.deepEqual(hosts,['not-a-valid-url','valid.test:8443']);
});

test('mergedTitlebar close with focusIcon calls focusIcon instead of stranding focus on document.body',()=>{
 const h=harness();
 let iconFocused=0;
 h.context.window.aieyraBrowserTitlebar={focusIcon(){iconFocused++;}};
 h.context.document.body.classList.add('navigation-folded');
 h.context.document.activeElement=h.context.document.body;
 h.ui.update({mergedTitlebar:true});
 h.ui.open('menu');
 h.ui.close({focusIcon:true,restore:true});
 assert.equal(iconFocused,1,'closing panel in mergedTitlebar when returnFocus is document.body must invoke focusIcon()');
});

test('closing a panel restores only a reachable merged navigation trigger',()=>{
 const h=harness(),menu=h.get('browser-menu');
 let icons=0,buttons=0,folded=false;
 h.context.window.aieyraBrowserTitlebar={focusIcon(){icons++;}};
 menu.focus=()=>buttons++;
 menu.closest=selector=>folded&&selector.includes('[inert]')?{}:null;
 h.ui.update({mergedTitlebar:true});
 h.ui.open('menu');h.ui.close({focusIcon:true});
 assert.deepEqual([buttons,icons],[1,0]);
 h.ui.open('menu');folded=true;h.ui.close({focusIcon:true});
 assert.deepEqual([buttons,icons],[1,1]);
 h.ui.open('menu');h.ui.close({focusIcon:true,restore:false});
 assert.deepEqual([buttons,icons],[1,1]);
});

test('a damaged origins list cannot interrupt the panel or create invalid deletion targets',()=>{
 const h=harness();
 h.ui.update({passwords:{available:true,origins:{bad:true}}});
 assert.doesNotThrow(()=>h.ui.open('passwords'));
 h.ui.update({passwords:{available:true,origins:[null,42,{},' ','https://site.test:8443']}});
 assert.deepEqual(h.get('panel-content').children.map(r=>r.children[0].textContent),['site.test:8443']);
});
