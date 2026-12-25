import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parse} from '../依赖/acorn.mjs';
import probe from './desktop-probe.cjs';

// Reachability starts at the product entry and its native first-party pages. A source candidate is not a runtime control.
export function discover(graph,root){
 const controllable=new Set(['button','input','select','textarea','summary']);
 const rows=[],seen=new Set(),ids=new Set(probe.controls),files=new Set(graph.reachable);
 const queue=[...files];
 const byFile=new Map();for(const row of graph.imports){const a=byFile.get(row.from)||[];a.push(row);byFile.set(row.from,a);}
 for(const page of ['conversation','tooltip','folded-overlay']){const file='核心/OS/Client/Desktop/ui/'+page+'.html';if(fs.existsSync(path.join(root,file))&&!files.has(file)){files.add(file);queue.push(file);}}
 for(let i=0;i<queue.length;i++)for(const e of byFile.get(queue[i])||[])if(e.available&&!files.has(e.to)){queue.push(e.to);files.add(e.to);}
 for(const file of files){
  if(!/\.(?:html|mjs|js)$/.test(file)||file.includes('/vendor/'))continue;
  const source=fs.readFileSync(path.join(root,file),'utf8');
  const ordinals=new Map();
  let owner='',binding='';
  const emit=(kind,line,id='',column=0,syntax=binding)=>{
   const key=file+':'+line+':'+column+':'+kind+':'+id;if(seen.has(key))return;seen.add(key);
   // Line and column locate the code; moving a definition must not manufacture new controls.
   const base=[owner,kind,id||syntax].join('|'),ordinal=(ordinals.get(base)||0)+1;ordinals.set(base,ordinal);
   const anchor=createHash('sha256').update(base).digest('hex').slice(0,20)+':'+ordinal;
   rows.push({file,line,column,kind,id,anchor});if(id)ids.add(id);
  };
  const markup=(html,line,column=0)=>{for(const m of html.matchAll(/<(button|input|select|textarea|summary|a|[a-z][\w-]*\b(?=[^<>]*(?:role=['"](?:button|tab|menuitem|switch)|(?:data-tip|title|tabindex)=)))(?=[\s>])([^<>]*)>/gi)){
   const id=m[2].match(/\bdata-aidebug=["']([\w.-]+)["']/)?.[1]||m[2].match(/\bid=["']([a-zA-Z][\w-]*)["']/)?.[1]||'';
   const prefix=html.slice(0,m.index),breaks=prefix.split('\n');emit(m[1].toLowerCase(),line+breaks.length-1,id,(breaks.length===1?column:0)+breaks.at(-1).length,m[0].replace(/\s+/g,' '));
   if(id&&/\b(?:data-tip|title|data-preview-tooltip)=/.test(m[2]))emit('hover',line+breaks.length-1,id,(breaks.length===1?column:0)+breaks.at(-1).length);
  }};
  if(file.endsWith('.html')){markup(source.replace(/<!--[\s\S]*?-->/g,m=>m.replace(/[^\n]/g,' ')),1);continue;}
  const visit=(n,parent)=>{
   if(!n?.type)return;
   const previousOwner=owner,previousBinding=binding;
   const raw=node=>node?source.slice(node.start,node.end).replace(/\s+/g,' ').trim():'';
   if(n.type==='FunctionDeclaration'||n.type==='FunctionExpression'||n.type==='ArrowFunctionExpression'){
    const name=n.id?.name||parent?.id?.name||parent?.key?.name||raw(parent?.left);
    if(name)owner+='/'+name;
   }
   binding=n.type==='CallExpression'?raw(n.callee)+'('+n.arguments.map(a=>/FunctionExpression$/.test(a.type)?'fn':raw(a)).join(',')+')':raw(n.left);
   const {line,column}=n.loc.start;
   if(n.type==='CallExpression'){
    const fn=n.callee.property?.name||n.callee.name,vs=n.arguments.map(a=>a.type==='Literal'?a.value:null);
    if(fn==='menuAction'){
     const items=n.arguments[0]?.type==='ConditionalExpression'?[n.arguments[0].consequent,n.arguments[0].alternate]:[n.arguments[0]];
     for(const item of items)emit('menuitem',line,item?.type==='Literal'&&typeof item.value==='string'?item.value:'',column);
    }
    if(fn==='svgButton'&&typeof vs[1]==='string')emit('button',line,vs[1],column);
    else if(fn==='createElement'&&controllable.has(vs[0])||fn==='el'&&controllable.has(typeof vs[0]==='string'?vs[0]:vs[1]))emit('factory',line,'',column);
    else if(fn==='button'&&typeof vs[1]==='string'&&/^history\.selection\.[a-z]+$/.test(vs[1]))emit('button',line,vs[1],column);
    if(fn==='addEventListener'&&['click','dblclick','pointerover','pointerenter','contextmenu','keydown','drop','dragstart'].includes(vs[0]))emit(vs[0],line,'',column);
   }
   if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&n.right.type==='Literal'&&typeof n.right.value==='string'){
    const debugKey=n.left.property.name==='aidebug'&&n.left.object.property?.name==='dataset';
    if(debugKey||n.left.property.name==='id')emit('identity',line,n.right.value,column);
   }
   if(n.type==='AssignmentExpression'&&/^on(click|dblclick|contextmenu|pointerenter|mouseover)$/.test(n.left.property?.name))emit(n.left.property.name,line,'',column);
   if(n.type==='TemplateElement')markup(n.value.raw,line,column);
   if(n.type==='Literal'&&typeof n.value==='string'&&n.value.includes('<'))markup(n.value,line,column);
   for(const child of Object.values(n))if(Array.isArray(child))child.forEach(c=>visit(c,n));else if(child?.type)visit(child,n);
   owner=previousOwner;binding=previousBinding;
  };
  try{visit(parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true}));}catch(e){emit('parse-gap',e.loc?.line||1);}
 }
 return {ids:[...ids].sort(),candidates:rows};
}
// AI-SPEC: audit.asserted-input | 实际观察到控件不等于验证过其动作；点击不能代替悬停与拖动 | 知识库/共识/模块/M08-中枢双区与AIDEBUG治理.md
export function coverageStatus(catalog,run,prior){
 const steps=(run?.report?.steps||[]).filter(s=>s.pass),seen=new Set(run?.report?.observed||[]);
 const verified=new Map();for(const s of steps){if(!verified.has(s.id))verified.set(s.id,new Set());verified.get(s.id).add(s.action);}
 const comparable=Array.isArray(prior)&&prior.every(c=>c.anchor);
 const key=c=>[c.file,c.anchor].join('|'),old=new Set(comparable?prior.map(key):[]);
 const status=catalog.candidates.map(c=>{
  const actions=Array.from(verified.get(c.id)||[]);
  const need=c.id==='drawer.list'&&c.kind==='identity'?'context':c.kind.includes('hover')||['pointerenter','pointerover','onmouseover','onpointerenter'].includes(c.kind)?'hover':c.kind==='dblclick'||c.kind==='ondblclick'?'double-click':c.kind.includes('contextmenu')?'context':c.kind==='keydown'?'key':c.kind==='drop'||c.kind==='dragstart'?'drag':'click';
  const asserted=actions.includes(need);
  return {...c,actions,state:asserted?need+'-asserted':actions.length?'other-action-only':c.id&&(seen.has('#'+c.id)||seen.has('@'+c.id))?'observed-only':'needs-scenario',newSinceLastCheck:comparable&&!old.has(key(c))};
 });
 return {sources:status,newCount:comparable?status.filter(c=>c.newSinceLastCheck).length:null,observed:seen.size,checked:steps.filter(s=>s.action==='click').map(s=>s.id).filter((id,i,a)=>a.indexOf(id)===i),hovered:steps.filter(s=>s.action==='hover').map(s=>s.id),unasserted:status.filter(c=>!c.state.endsWith('-asserted')).length,receipt:run?.observedAt||null};
}
