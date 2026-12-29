import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectMotion,collectSelectors} from './motion-inventory.mjs';

const scan=(path,text)=>collectMotion([{path,text}]);
test('selector callbacks include nested blocks, with original source positions',()=>{
 const css='/* trivia */ @media(screen){.x:is([title="{;"], .y){content:"}"}}';
 const rules=[];collectSelectors(css,(at,selector)=>rules.push([at,selector]));
 assert.deepEqual(rules,[[css.indexOf('@media'),'@media(screen)'],[css.indexOf('.x'),'.x:is([title="{;"], .y)']]);
});
test('CSS scopes preserve offsets, nested starting styles, overrides and keyframe stops',()=>{
 const css=[
  '/* .ghost { transition:all 3s } */',
  ':root{--ui-fast:160ms;--ui-ease:cubic-bezier(.2,.8,.2,1);--tone:red}',
  '@keyframes pulse{from{opacity:0}50%,75%{filter:blur(1px)}to{opacity:1}}',
  '.tile:is([title=";}"],:focus){content:"animation:fake;";',
  ' transition:opacity var(--ui-fast), width .2s;',
  ' animation:pulse 2s infinite; @starting-style { opacity:0 } }',
  '@media(prefers-reduced-motion:reduce){.tile{animation:none!important;transition-duration:0ms}}',
  '@media(prefers-reduced-motion:no-preference){.menu{scroll-behavior:smooth}}'
 ].join('\r\n');
 const rows=scan('ui.css',css),of=kind=>rows.filter(item=>item.kind===kind);
 assert.deepEqual(of('timing').map(x=>x.name),['--ui-fast','--ui-ease']);
 assert.equal(of('keyframes')[0].name,'pulse');
 assert.match(of('keyframes')[0].detail,/opacity, filter · from → 50%,75% → to/);
 assert.equal(of('keyframes')[0].line,3);
 assert.equal(of('transition').length,2);
 assert.equal(of('transition')[0].line,5);
 assert.equal(of('transition')[0].column,2);
 assert.match(of('transition')[0].flags[0],/重排/);
 assert.match(of('animation')[0].flags[0],/循环/);
 assert.match(of('animation')[1].reduced,/停用/);
 assert.match(of('scroll')[0].reduced,/排除/);
 assert.equal(of('initial')[0].name,of('transition')[0].name);
 assert.equal(of('policy').length,2);
 assert.deepEqual(rows,JSON.parse(JSON.stringify(rows)));
});
test('direct and shared animations, frame scheduling, cancellation, style assignment and native surfaces',()=>{
 const rows=scan('client.mjs',[
  "import {animateUI as fade} from './motion.mjs';",
  '/* disabled.animate([]) */ const note="requestAnimationFrame(draw)";',
  "function draw(){requestAnimationFrame(draw)}",
  "fade(item,[{opacity:0},{opacity:1}],{duration:180,key:'avatar'});",
  "item.animate?.([{width:'0px'}],{duration:90});",
  "cancelAnimationFrame(frame); view.scrollTo({behavior:reduced?'auto':'smooth'});",
  "Object.assign(node.style,{animationDelay:'20ms'}); node.style.transition='none';",
  "canvas.getContext('2d'); window.setOpacity(.7);",
  "setInterval(()=>host.setBounds(next()),16);"
 ].join('\n'));
 assert.deepEqual(rows.map(x=>x.kind),['frame','shared','waapi','cancel','scroll','animation','transition','canvas','native','frame','native']);
 assert.match(rows[0].flags[0],/循环/);
 assert.match(rows[1].detail,/avatar/);
 assert.match(rows[1].reduced,/共用/);
 assert.match(rows[2].flags.join(),/直接动画/);
 assert.match(rows[6].reduced,/停用/);
 assert.equal(rows[8].line,8);
 assert.deepEqual(scan('layout.js','requestAnimationFrame(measure);')[0].flags,[]);
});
test('HTML and SVG keep source positions without evaluating content or collecting JSON blocks',()=>{
 const rows=scan('shell.html',[
  '<!-- <canvas></canvas> -->',
  '<style>.box { animation-duration:1s }</style>',
  '<div id="x" style="transition:all .1s"></div>',
  '<script type="application/json">{"demo":"requestAnimationFrame(draw)"}</script>',
  '<script>throw Error("must not execute"); item.animate([],180);</script>',
  '<svg><animateTransform repeatCount="indefinite" dur="4s"/></svg>'
 ].join('\n'));
 assert.deepEqual(rows.map(x=>[x.kind,x.line]),[['animation',2],['transition',3],['waapi',5],['svg',6]]);
 assert.equal(rows[1].name,'div#x');
 assert.match(rows[1].flags[0],/全属性/);
 assert.match(rows[3].detail,/4s/);
 assert.equal(scan('bad.js','function ( { requestAnimationFrame(')[0].kind,'unparsed');
});
test('sample real sources without importing runtime modules',()=>{
 const files=['Client/Desktop/ui/motion.mjs','Client/Desktop/host/desk-park.cjs','Theme/official/default/ui-foundation.css']
  .map(part=>'核心/OS/'+part).map(path=>({path,text:readFileSync(new URL('../../'+path,import.meta.url),'utf8')}));
 const rows=collectMotion(files);
 assert(rows.some(r=>r.kind==='shared'&&r.name.includes('animateUI')));
 assert(rows.some(r=>r.kind==='native'&&r.name.includes('setOpacity')));
 assert(rows.some(r=>r.kind==='timing'&&r.name==='--ui-fast'));
 assert(rows.some(r=>r.kind==='policy'&&r.path.endsWith('.css')));
 assert(!rows.some(r=>r.kind==='unparsed'));
 assert(rows.every(r=>Number.isInteger(r.line)&&r.line>0&&r.label&&Array.isArray(r.flags)));
});
