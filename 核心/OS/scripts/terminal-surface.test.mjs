// AI-CHAIN: os.desktop -> os.matrix | Exercise actual renderer and ownership checks with an offline Core and hidden PTY.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {setupComputer} from '../Program/os/computer.mjs';
import {matchSpecCompletions,computeCompletionEdit} from '../Program/os/terminal-specs.mjs';
import {createTerminalEnhancer,sendSnippetToEyra} from '../Program/os/terminal-enhance.mjs';

// Keep the root hidden, so the production controller only binds an identity.
// No xterm instance, command execution, local project or account is involved.
class Element extends EventTarget{
 constructor(tag){super();this.tag=tag;this.ownerDocument=document;this.children=[];this.attrs={};this.dataset={};this.disabled=this.hidden=false;}
 setAttribute(key,value){this.attrs[key]=String(value);}
 removeAttribute(key){delete this.attrs[key];}
 getAttribute(key){return this.attrs[key];}
 get firstElementChild(){return this.children[0];}
 set innerHTML(value){if(this.tag==='svg'&&value)this.append(new Element('path'));}
 focus(){document.activeElement=this;}
 add(option){if(option.selected)this.value=option.value;}
 append(...children){for(const child of children)this.insertBefore(child);}
 prepend(child){this.insertBefore(child,this.firstElementChild);}
 insertBefore(child,before){
  child.remove();child.parentNode=this;
  this.children.splice(before?this.children.indexOf(before):this.children.length,0,child);
 }
 replaceChildren(...children){for(const child of this.children)child.parentNode=null;this.children=[];this.append(...children);}
 remove(){
  if(this.parentNode)this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);
  this.parentNode=null;
 }
 querySelectorAll(selector){
  const match=n=>selector[0]==='#'?n.id===selector.slice(1):selector[0]==='.'?
   n.className?.split(' ').includes(selector.slice(1)):n.tag===selector;
  return this.children.flatMap(child=>[...(match(child)?[child]:[]),...child.querySelectorAll(selector)]);
 }
 querySelector(selector){return this.querySelectorAll(selector)[0];}
 contains(child){return child===this||this.children.some(n=>n.contains(child));}
}

async function fixture(t,{rows=[],system='windows',page='terminal',fail=false,autoStart=false}={}){
 const calls=[],launched=[];
 const p={Name:'默认项目',Owner:'unit-a',Backend:'local',Status:'可创建'};
 const computer={ID:'unit',Projects:{[p.Name]:p,乙:{...p,Owner:'unit-b',Name:'乙'}},Images:{}};
 class Observer{
  constructor(callback){this.callback=callback;}
  observe(target){this.target=target;target.resize=this.callback;}
  disconnect(){if(this.target)delete this.target.resize;}
 }
 const win=Object.assign(new EventTarget(),{ResizeObserver:Observer,clearInterval(){}});
 const globals={
  MutationObserver:Observer,window:win,requestAnimationFrame:fn=>fn(),
  localStorage:{getItem:()=> '1'},
  document:Object.assign(new EventTarget(),{defaultView:win,createElement:tag=>new Element(tag),
   createElementNS:(_,tag)=>new Element(tag),body:{dataset:{},hasAttribute:()=>false}}),
  Option:class{constructor(_,value,_def,selected){Object.assign(this,{value,selected});}}
 };
 const prior=Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 Object.assign(globalThis,globals);
 t.after(()=>{for(const [k,descriptor] of prior)if(descriptor)Object.defineProperty(globalThis,k,descriptor);else delete globalThis[k];});
 const app=setupComputer({async computer(msg){
  calls.push(msg);
  switch(msg.action){
   case 'list':return {ok:true,computer};
   case 'bundle':return {ok:true,verified:false};
   case 'terminals':return fail?{ok:false,error:'隔离列表读取失败'}:{ok:true,value:structuredClone(msg.project==='乙'?[]:rows)};
   case 'profiles':return {ok:true,value:{profiles:[
    {id:'pwsh',kind:'shell',target:'windows',shell:'pwsh',name:'PowerShell 7',badge:'PS7',detail:'现代 PowerShell',ready:true},
    {id:'cmd',kind:'shell',target:'windows',shell:'cmd',name:'命令提示符',badge:'CMD',detail:'CMD',ready:true},
    {id:'wsl:Ubuntu-24.04',kind:'wsl',target:'windows',shell:'wsl',distro:'Ubuntu-24.04',name:'WSL · Ubuntu-24.04',badge:'WSL',detail:'Linux',ready:true},
   ]}};
   case 'complete':return {ok:true,value:{items:[{label:'main',insert:'main',detail:'本地分支',kind:'branch'}]}};
   case 'open':rows.push({session_id:25+rows.length,state:'starting',generation:4,description:msg.label||'PS7'});return {ok:true,value:rows.at(-1)};
   case 'stop':Object.assign(rows.find(r=>r.session_id===msg.session_id),{state:'done',exit_code:0});return {ok:true};
   default:throw Error('Unexpected request '+msg.action);
  }
 }},null,null,{page,launch:(...args)=>launched.push(args)});
 t.after(()=>{
  app.close();
  assert(!calls.some(c=>['read','input','resize'].includes(c.action)));
 });
 const find=q=>app.root.querySelector(q),all=q=>app.root.querySelectorAll(q);
 await app.open(page==='terminal'?{system,autoStart}:{system});
 return {app,find,all,calls,launched};
}
const logs=()=>[
 {session_id:923,started_at:'2026-10-04T01:00:00Z',state:'done',exit_code:7,description:'PS7'},
 {session_id:224,started_at:'2026-10-04T01:00:30Z',state:'running',generation:9,description:'PS7'},
 {session_id:453,started_at:'2026-10-04T01:02:00Z',state:'done',exit_code:0,description:'CMD'}
];
const multiLive=()=>[
 {session_id:101,started_at:'2026-10-04T01:00:00Z',state:'running',generation:1,description:'PS7'},
 {session_id:102,started_at:'2026-10-04T01:00:30Z',state:'running',generation:2,description:'WSL'},
 {session_id:103,started_at:'2026-10-04T01:01:00Z',state:'running',generation:3,description:'CMD'}
];

test('fresh Windows terminal auto-starts a ready live shell with zero topbar clutter',async t=>{
 const {app,find,calls}=await fixture(t,{autoStart:true});
 assert.deepEqual(calls.map(c=>c.action),['list','terminals','open','terminals']);
 assert.equal(app.root.dataset.running,'true');
 assert.equal(find('.pc-pty-bar').contains(find('#pc-terminal-project')),false,'project dropdown kept out of topbar');
 assert.equal(find('.pc-pty-bar').contains(find('#pc-target')),false,'target dropdown kept out of topbar');
 assert.equal(find('#pc-stop'),undefined,'legacy stop media button removed from topbar');
 assert(find('#pc-new-tab'));assert(find('#pc-launch-menu'));assert(find('#pc-more'));
 assert(find('.pc-terminal'));assert(find('.pc-term-footer'));
 assert.equal(find('.pc-ended-bar'),undefined,'no exit-code / restart bar cluttering terminal');
 assert(find('.pc-foot-perf'));
});

test('empty launchpad (autoStart=false) has instant start button and quick preset chips',async t=>{
 const {find,all,calls}=await fixture(t,{autoStart:false});
 assert(find('.pc-empty').contains(find('#pc-start')));
 const chips=all('.pc-quick-chip');
 assert.equal(chips.length,4);
 assert.deepEqual(calls.map(c=>c.action),['list','terminals']);
 await find('#pc-start').onclick();
 assert.equal(calls.at(-2).action,'open');assert.equal(calls.at(-2).confirm,'unit-a');
 assert.equal(all('.pc-terminal').length,1);
 assert.equal(find('.pc-ended-bar'),undefined);
});

test('Debian without a container leads to the same project in Environment, never local PowerShell',async t=>{
 const {find,calls,launched}=await fixture(t,{system:'debian',autoStart:true});
 assert(find('#pc-start').hidden&&find('#pc-start').disabled);
 find('.pc-go-environment').onclick();
 assert.deepEqual(launched,[['environment',{project:'默认项目',owner:'unit-a'}]]);
 assert.deepEqual(calls.map(c=>c.action),['list','terminals']);
 assert.equal(calls.at(-1).target,'debian');
});

test('active sessions stay clean in tab strip, history lives in ⋯ menu, and tab × stops the exact generation',async t=>{
 const {app,find,all,calls}=await fixture(t,{rows:logs()});
 // Only the active running tab appears in the top strip (not old closed logs).
 const tabs=all('.pc-pty-tab');
 assert.equal(tabs.length,1);
 assert.equal(tabs[0].getAttribute('aria-selected'),'true');
 assert.equal(find('.pc-terminal').getAttribute('aria-labelledby'),tabs[0].id);
 assert.equal(tabs[0].dataset.state,'live');
 assert.equal(app.runningCount(),1);
 assert.equal(find('.pc-ended-bar'),undefined);

 // Open ⋯ menu to inspect history and switch to an ended session (#923, exit 7).
 find('#pc-more').onclick();
 assert(all('select').some(s=>s.getAttribute('aria-label')==='终端历史'));
 const histSelect=all('select').find(s=>s.getAttribute('aria-label')==='终端历史');
 assert.equal(histSelect.value,'224');
 histSelect.value='923';await histSelect.onchange();
 assert.equal(app.root.dataset.sessionId,'923');
 assert.equal(app.root.dataset.exitCode,'7');
 assert.equal(find('.pc-ended-bar'),undefined);
 assert.equal(app.liveSession(),null);
 assert.equal(app.background()[0].session_id,224);

 // Switch back to live session 224 via ⋯ history and stop it cleanly via its tab × button.
 find('#pc-more').onclick();
 const hist2=all('select').find(s=>s.getAttribute('aria-label')==='终端历史');
 hist2.value='224';await hist2.onchange();
 assert.equal(app.root.dataset.running,'true');
 const tabClose=find('.pc-tab-close');
 assert(tabClose);
 await tabClose.onclick({stopPropagation(){}});
 const stop=calls.find(c=>c.action==='stop');
 assert.equal(stop.session_id,224);assert.equal(stop.session_generation,9);assert.equal(stop.confirm,'unit-a');
 assert.equal(app.root.dataset.exitCode,'0');
 assert.equal(app.root.dataset.running,'false');
});

test('tab keys move the roving focus across live tabs only, without switching sessions',async t=>{
 const {find,all,calls}=await fixture(t,{rows:multiLive()});
 const [first,middle,last]=all('.pc-pty-tab'),strip=find('.pc-pty-tabs');
 strip.clientWidth=80;strip.scrollLeft=0;
 all('.pc-pty-tab').forEach((tab,i)=>{tab.offsetLeft=i*55;tab.offsetWidth=55;});
 const key=(tab,key,ctrlKey=false)=>{
  let consumed=0;
  tab.onkeydown({key,ctrlKey,preventDefault(){consumed++;},stopPropagation(){consumed++;}});
  return consumed;
 };
 assert.equal(key(first,'ArrowRight'),2);assert.equal(document.activeElement,middle);
 assert.equal(key(middle,'ArrowRight'),2);assert.equal(document.activeElement,last);
 assert.equal(strip.scrollLeft,85);
 assert.equal(key(last,'Home'),2);assert.equal(document.activeElement,first);
 assert.equal(strip.scrollLeft,0);
 assert.equal(key(first,'ArrowLeft'),2);assert.equal(document.activeElement,last);
 assert.equal(key(last,'ArrowLeft',true),0);assert.equal(key(last,'Escape'),0);
 assert.equal(key(last,'Enter'),0);
 assert.equal(first.getAttribute('aria-selected'),'true');
 assert.equal(all('.pc-pty-tab').filter(tab=>tab.tabIndex===0).length,1);
 assert.equal(calls.length,2);
});

test('调整宽度后仍显示当前标签，滚轮交给画布，切换时清理旧观察器',async t=>{
 const {find,all}=await fixture(t,{rows:multiLive()});
 const strip=find('.pc-pty-tabs');
 strip.clientWidth=80;strip.scrollWidth=165;strip.scrollLeft=60;
 all('.pc-pty-tab').forEach((tab,i)=>{tab.offsetLeft=i*55;tab.offsetWidth=55;});
 strip.resize();
 assert.equal(strip.scrollLeft,0);
 const wheel=ctrl=>Object.assign(new Event('wheel',{cancelable:true}),{deltaY:1,deltaMode:1,ctrlKey:ctrl});
 assert(strip.dispatchEvent(wheel(true)));
 assert.equal(strip.scrollLeft,0);
 assert(strip.dispatchEvent(wheel(false)));
 assert.equal(strip.scrollLeft,0);
 await all('.pc-pty-tab')[1].onclick();
 assert.equal(strip.resize,undefined);
});

test('switching projects leaves the previous process in the background, detached tools cannot affect it',async t=>{
 const {app,find,calls}=await fixture(t,{rows:logs()});
 const oldClose=find('.pc-tab-close'),oldTab=find('.pc-pty-tab');
 await app.open({project:'乙',autoStart:false});
 assert.equal(app.project(),'乙');
 assert.equal(app.root.dataset.project,'乙');
 assert(find('.pc-empty'));
 assert.equal(find('.pc-terminal'),undefined);
 assert.equal(app.background()[0].owner,'unit-a');
 await oldTab.onclick();await oldClose.onclick({stopPropagation(){}});
 assert.deepEqual(calls.map(c=>c.action),['list','terminals','list','terminals']);
});

test('declining close leaves the running session and stopping uses the confirmed identity',async t=>{
 const {app,calls}=await fixture(t,{rows:logs()});
 assert.equal(await app.prepareClose(()=>false),false);
 assert.equal(app.liveSession().session_id,224);
 assert.equal(await app.prepareClose(()=> 'confirm'),true);
 assert.equal(calls.at(-1).action,'stop');assert.equal(calls.at(-1).confirm,'unit-a');
 assert.equal(calls.at(-1).session_generation,9);
});

test('a list error leaves topbar shell controls intact without a misleading launch control',async t=>{
 const {find}=await fixture(t,{fail:true});
 assert.equal(find('.pc-message').textContent,'隔离列表读取失败');
 assert(find('.pc-pty-bar'));
 assert(!find('#pc-start'));assert(!find('.pc-terminal'));
});

test('Environment keeps native, Debian and project scopes cleanly simplified for everyday users',async t=>{
 const {all,find,launched}=await fixture(t,{page:'environment'});
 assert.equal(all('.pc-tier').length,2);
 assert(find('.pc-project-system').contains(find('#pc-environment-project')));
 assert.equal(all('.pc-head').length,1);
 assert(find('#pc-install').disabled);
 // Pure observability by default: manual creation/install controls stay tucked in collapsed details,
 // and empty container gauges stay hidden until a container exists.
 assert.equal(find('.pc-stats').hidden,true);
 assert(find('.pc-installed').contains(find('#pc-install')));
 assert(find('.pc-detail').contains(find('#pc-prepare')));
 assert(!find('.pc-installed').open&&!find('.pc-detail').open);
 find('#pc-native-terminal').onclick();
 assert.deepEqual(launched,[['terminal',{system:'windows',project:'默认项目',owner:'unit-a',enter:true}]]);
});

test('Library Toolbox hides project header and reports global scope without project subtitle',async t=>{
 const {app,find}=await fixture(t,{page:'library'});
 assert.equal(find('.pc-head').hidden,true);
 assert.equal(find('#pc-library-project'),undefined);
 assert.equal(app.project(),'');
});

test('flat surface uses a transparent PTY palette with readable foreground and reduced motion support',()=>{
 const css=readFileSync(new URL('../Program/os/computer.css',import.meta.url),'utf8');
 const windowCss=readFileSync(new URL('../../../中枢/UI/os-window-shell.css',import.meta.url),'utf8');
 const launcher=readFileSync(new URL('../Program/os/launcher.css',import.meta.url),'utf8');
 const shell=readFileSync(new URL('../Client/Desktop/ui/shell-workspace.mjs',import.meta.url),'utf8');
 const [_,bg,fg]=shell.match(/background:'#([0-9a-f]{6})00',foreground:'#([0-9a-f]{6})'/);
 const luminance=hex=>hex.match(/../g).map(pair=>parseInt(pair,16)/255)
  .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
 assert((luminance(fg)+.05)/(luminance(bg)+.05)>12);
 assert.match(shell,/minimumContrastRatio:4\.5/);
 assert.match(shell,/cursorBlink:motionAllowed\(doc\)/);
 assert.match(css,/\.pc-main\[data-page=terminal\]\{[^}]*border:0[^}]*backdrop-filter:none/);
 assert.match(css,/\.pc-pty-tabs\{[^}]*overflow-x:auto/);
 assert.match(css,/margin-block-start:calc\(0px - var\(--pc-rail\)\);pointer-events:none/);
 assert.match(css,/\.pc-pty-bar :is\(button,select,\.pc-pty-tabs,\.pc-new-split\),[^}]*pointer-events:auto/);
 assert.match(windowCss,/--os-glass-weight:clamp\(.*--space-veil/);
 assert.match(windowCss,/--os-window-glass:.*var\(--os-glass-weight\)/);
 assert.match(launcher,/\.os-card-surface\{[^}]*background:var\(--os-window-glass\)/);
 assert.doesNotMatch(css,/\[data-window=terminal\][^{]*>\.os-card-surface\{[^}]*background:/);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\s*body:not\(\.reduce-motion\) \.pc-prompt/);
});

test('the project folder fits the shared icon viewport and environment separators use a color',async t=>{
 const {find}=await fixture(t,{page:'environment'});
 const css=readFileSync(new URL('../Program/os/computer.css',import.meta.url),'utf8');
 const icon=find('.pc-project-system').querySelector('svg');
 const size=Number(icon.getAttribute('viewBox').split(' ').at(-1));
 const [,scale]=css.match(/\.pc-project-system \.pc-symbol svg>path\{[^}]*transform:scale\(([.\d]+)\)/);
 assert.equal(size,24);
 assert.match(icon.firstElementChild.getAttribute('d'),/M4 13h24/);
 assert.equal(Number(scale)*32,size);
 assert.match(css,/\.pc-tier\+\.pc-project-system\{\s*border-top:1px solid color-mix\(in srgb,var\(--pc-tier-color\)/);
});

test('terminal CLI spec completions stay clean (git/docker/wsl flags, no third-party AI CLI presets)',()=>{
 const gitSubs=matchSpecCompletions('git sw');
 assert(gitSubs.some(x=>x.insert==='switch'&&x.kind==='sub'));
 const dockerFlags=matchSpecCompletions('docker ps -');
 assert(dockerFlags.some(x=>x.insert==='-a'&&x.kind==='flag'));
 const wslFlags=matchSpecCompletions('wsl --s');
 assert(wslFlags.some(x=>x.insert==='--status'&&x.kind==='flag'));
 assert.equal(matchSpecCompletions('codex r').length,0);
 assert.equal(matchSpecCompletions('claude --m').length,0);
 assert.equal(matchSpecCompletions('gemini --s').length,0);
 const hist=matchSpecCompletions('git st',['git status -sb']);
 assert.equal(hist[0].kind,'history');
 assert.deepEqual(computeCompletionEdit('git ch',{label:'checkout',insert:'checkout',kind:'sub'}),{backspaces:0,append:'eckout '});
 assert.deepEqual(computeCompletionEdit('cd sr',{label:'src-core',insert:'src-core/',kind:'dir'}),{backspaces:0,append:'c-core/'});
});

test('quick launch chips, ▾ launcher popover, ⋯ menu and enhancer overlay stay clean and responsive',async t=>{
 const {find,all,calls}=await fixture(t,{autoStart:false});
 const chips=all('.pc-quick-chip');
 assert.equal(chips.length,4);
 assert(!chips.some(c=>/codex|claude|gemini/i.test(c.textContent)));
 const cmdChip=chips.find(c=>c.querySelector('span')?.textContent==='CMD');
 assert(cmdChip);
 await cmdChip.onclick();
 const openCall=calls.find(c=>c.action==='open');
 assert.equal(openCall.shell,'cmd');assert.equal(openCall.label,'CMD');assert.equal(openCall.multi,false);

 // ⋯ menu houses Autocomplete, Eyra, Project, Environment, and History cleanly.
 const moreBtn=find('#pc-more');
 assert(moreBtn);
 moreBtn.onclick();
 assert(all('.pc-pop-action').some(b=>b.querySelector('span')?.textContent.includes('智能命令补全')));
 assert(all('.pc-pop-action').some(b=>b.querySelector('span')?.textContent.includes('Eyra')));
 assert(find('#pc-terminal-project'));assert(find('#pc-target'));
 moreBtn.onclick();

 // ▾ launcher menu lazily fetches profiles and opens WSL in a new tab (multi:true).
 const caret=find('#pc-launch-menu');
 assert(caret);
 caret.onclick();
 await new Promise(r=>setTimeout(r,15));
 assert(calls.some(c=>c.action==='profiles'));
 const wslItem=all('.pc-pop-item').find(b=>b.querySelector('.pc-pop-badge')?.querySelector('span')?.textContent==='WSL');
 assert(wslItem);
 await wslItem.onclick();
 const multiOpen=calls.filter(c=>c.action==='open').at(-1);
 assert.equal(multiOpen.shell,'wsl');assert.equal(multiOpen.distro,'Ubuntu-24.04');assert.equal(multiOpen.multi,true);

 // Exercise enhancer search toggle, OSC 133 non-zero exit HUD and sendSnippetToEyra fallback.
 const stage=new Element('div');
 let searched='';
 const mockCtrl={
  isInteractive:()=>true,
  getActiveLine:()=>({line:'git sw',raw:'PS workspace> git sw'}),
  getCursorRect:()=>null,
  getLastBlockOutput:()=>'Error: boom',
  sendInput(){},
  search:q=>{searched=q;return true;},
  clearSearch(){searched='';},
  focus(){},
 };
 const enh=createTerminalEnhancer({stage,controller:mockCtrl,getContext:()=>({project:'默认项目'})});
 enh.onBlock({type:'D',exitCode:2,durationMs:1400});
 assert.equal(stage.querySelector('.pc-block-hud').hidden,false);
 assert.match(stage.querySelector('.pc-block-label').textContent,/退出码 2/);
 enh.toggleSearch();
 assert.equal(stage.querySelector('.pc-search-bar').hidden,false);
 const searchInput=stage.querySelector('.pc-search-input');
 searchInput.value='boom';searchInput.oninput();
 assert.equal(searched,'boom');
 const eyraRes=sendSnippetToEyra('Error: boom',{project:'默认项目',exitCode:2});
 assert.equal(eyraRes.copied,true);
 enh.close();
});
