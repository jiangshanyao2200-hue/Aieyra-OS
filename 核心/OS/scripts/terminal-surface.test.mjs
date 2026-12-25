// AI-CHAIN: os.desktop -> os.matrix | Exercise actual renderer and ownership checks with an offline Core and hidden PTY.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {setupComputer} from '../Program/os/computer.mjs';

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

async function fixture(t,{rows=[],system='windows',page='terminal',fail=false}={}){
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
   case 'open':rows.push({session_id:25,state:'starting',generation:4});return {ok:true,value:rows.at(-1)};
   case 'stop':Object.assign(rows.find(r=>r.session_id===msg.session_id),{state:'done',exit_code:0});return {ok:true};
   default:throw Error('Unexpected request '+msg.action);
  }
 }},null,null,{page,launch:(...args)=>launched.push(args)});
 t.after(()=>{
  app.close();
  assert(!calls.some(c=>['read','input','resize'].includes(c.action)));
 });
 const find=q=>app.root.querySelector(q),all=q=>app.root.querySelectorAll(q);
 await app.open({system});
 return {app,find,all,calls,launched};
}
const logs=()=>[
 {session_id:923,started_at:'2026-10-04T01:00:00Z',state:'done',exit_code:7},
 {session_id:224,started_at:'2026-10-04T01:00:30Z',state:'running',generation:9},
 {session_id:453,started_at:'2026-10-04T01:02:00Z',state:'done',exit_code:0}
];

test('empty PowerShell has one launch button, project and target in one bar, then a starting state',async t=>{
 const {find,all,calls}=await fixture(t);
 assert.equal(all('.pc-head').length,1);
 assert(find('.pc-pty-bar').contains(find('#pc-terminal-project')));
 assert(find('.pc-pty-bar').contains(find('#pc-target')));
 assert.equal(all('#pc-start').length,1);
 assert(find('.pc-empty').contains(find('#pc-start')));
 assert.match(find('small').textContent,/当前 Windows 用户权限/);
 assert.equal(find('#pc-stop').disabled,true);
 assert.equal(find('.pc-live').textContent,'未启动');
 assert.equal(calls.length,2);
 await find('#pc-start').onclick();
 assert.equal(calls.at(-2).action,'open');assert.equal(calls.at(-2).confirm,'unit-a');
 assert.equal(find('.pc-live').textContent,'启动中');
 assert.equal(find('#pc-start').disabled,true);
 assert.equal(find('#pc-stop').disabled,false);
 assert.equal(find('.pc-pty-history').hidden,true);
 assert.equal(all('.pc-terminal').length,1);
});

test('Debian without a container leads to the same project in Environment, never local PowerShell',async t=>{
 const {find,calls,launched}=await fixture(t,{system:'debian'});
 assert(find('#pc-start').hidden&&find('#pc-start').disabled);
 find('.pc-go-environment').onclick();
 assert.deepEqual(launched,[['environment',{project:'默认项目',owner:'unit-a'}]]);
 assert.deepEqual(calls.map(c=>c.action),['list','terminals']);
 assert.equal(calls.at(-1).target,'debian');
});

test('multiple sessions keep the actual live owner, generation, selection and exit code',async t=>{
 const {app,find,all,calls}=await fixture(t,{rows:logs()});
 const [first,active,last]=all('.pc-pty-tab'),history=find('.pc-pty-history').firstElementChild;
 assert.equal(history.getAttribute('aria-label'),'终端历史');
 assert.equal(history.value,'224');
 assert.equal(active.getAttribute('aria-selected'),'true');
 assert.equal(find('.pc-terminal').getAttribute('aria-labelledby'),active.id);
 assert.equal(active.dataset.state,'live');
 assert.equal(first.dataset.state,'done');
 assert.equal(last.dataset.state,'ended');
 assert.equal(app.runningCount(),1);
 await active.onclick();
 assert.equal(calls.length,2);
 await last.onclick();
 assert.equal(find('.pc-pty-history').firstElementChild.value,'923');
 assert.equal(find('.pc-live').textContent,'退出码 7');
 assert.equal(find('#pc-start').disabled,true);
 assert.equal(find('#pc-stop').disabled,true);
 assert.equal(app.liveSession(),null);
 assert.equal(app.background()[0].session_id,224);
 await first.onclick();
 assert.equal(find('.pc-pty-history').firstElementChild.value,'923','stale tab ignored');
 const pick=find('.pc-pty-history').firstElementChild;
 pick.value='224';await pick.onchange();
 assert.equal(find('.pc-live').textContent,'运行中');
 await find('#pc-stop').onclick();
 const stop=calls.find(c=>c.action==='stop');
 assert.equal(stop.session_id,224);assert.equal(stop.session_generation,9);assert.equal(stop.confirm,'unit-a');
 assert.equal(find('.pc-live').textContent,'退出码 0');
 assert.equal(find('#pc-start').disabled,false);
 assert(!calls.some(c=>c.action==='open'));
});

test('tab keys move the roving focus within the tab strip only, without binding another shell',async t=>{
 const {find,all,calls}=await fixture(t,{rows:logs()});
 const [first,active,last]=all('.pc-pty-tab'),strip=find('.pc-pty-tabs');
 strip.clientWidth=80;strip.scrollLeft=0;
 all('.pc-pty-tab').forEach((tab,i)=>{tab.offsetLeft=i*55;tab.offsetWidth=55;});
 const key=(tab,key,ctrlKey=false)=>{
  let consumed=0;
  tab.onkeydown({key,ctrlKey,preventDefault(){consumed++;},stopPropagation(){consumed++;}});
  return consumed;
 };
 assert.equal(key(active,'ArrowRight'),2);assert.equal(document.activeElement,last);
 assert.equal(strip.scrollLeft,85);
 assert.equal(key(last,'Home'),2);assert.equal(document.activeElement,first);
 assert.equal(strip.scrollLeft,0);
 assert.equal(key(first,'ArrowLeft'),2);assert.equal(document.activeElement,last);
 assert.equal(key(last,'ArrowLeft',true),0);assert.equal(key(last,'Escape'),0);
 assert.equal(key(last,'Enter'),0);
 assert.equal(active.getAttribute('aria-selected'),'true');
 assert.equal(all('.pc-pty-tab').filter(tab=>tab.tabIndex===0).length,1);
 assert.equal(calls.length,2);
});

test('调整宽度后仍显示当前标签，滚轮交给画布，切换时清理旧观察器',async t=>{
 const {find,all}=await fixture(t,{rows:logs()});
 const strip=find('.pc-pty-tabs');
 strip.clientWidth=80;strip.scrollWidth=165;strip.scrollLeft=0;
 all('.pc-pty-tab').forEach((tab,i)=>{tab.offsetLeft=i*55;tab.offsetWidth=55;});
 strip.resize();
 assert.equal(strip.scrollLeft,30);
 const wheel=ctrl=>Object.assign(new Event('wheel',{cancelable:true}),{deltaY:1,deltaMode:1,ctrlKey:ctrl});
 assert(strip.dispatchEvent(wheel(true)));
 assert.equal(strip.scrollLeft,30);
 assert(strip.dispatchEvent(wheel(false)));
 assert.equal(strip.scrollLeft,30);
 await find('.pc-pty-tab').onclick();
 assert.equal(strip.resize,undefined);
});

test('switching projects leaves the previous process in the background, detached tools cannot affect it',async t=>{
 const {app,find,calls}=await fixture(t,{rows:logs()});
 const oldStop=find('#pc-stop'),oldTab=find('.pc-pty-tab');
 await app.open({project:'乙'});
 assert.equal(app.project(),'乙');
 assert.equal(find('#pc-terminal-project').value,'乙');
 assert(find('.pc-empty'));
 assert.equal(find('.pc-terminal'),undefined);
 assert.equal(app.background()[0].owner,'unit-a');
 await oldTab.onclick();await oldStop.onclick();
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

test('a list error leaves project and target usable without a misleading launch control',async t=>{
 const {find}=await fixture(t,{fail:true});
 assert.equal(find('.pc-message').textContent,'隔离列表读取失败');
 assert(find('#pc-terminal-project'));assert(find('#pc-target'));
 assert(!find('#pc-start'));assert(!find('.pc-terminal'));
});

test('Environment keeps native, Debian and project scopes with launch tied to the current owner',async t=>{
 const {all,find,launched}=await fixture(t,{page:'environment'});
 assert.equal(all('.pc-tier').length,2);
 assert(find('.pc-project-system').contains(find('#pc-environment-project')));
 assert.equal(all('.pc-head').length,1);
 assert(find('#pc-install').disabled);
 find('#pc-native-terminal').onclick();
 assert.deepEqual(launched,[['terminal',{system:'windows',project:'默认项目',owner:'unit-a',enter:true}]]);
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
 assert.match(css,/@container pc \(width<790px\)[\s\S]*"\. project system system \." "sessions sessions sessions status tools"/);
 assert.match(css,/margin-block-start:calc\(0px - var\(--pc-rail\)\);pointer-events:none/);
 assert.match(css,/\.pc-pty-bar :is\(button,select,\.pc-pty-tabs\),[^}]*pointer-events:auto/);
 assert.match(css,/max-width:round\(down,100%,var\(--pc-tab\)\)/);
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
