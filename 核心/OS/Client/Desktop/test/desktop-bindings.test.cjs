'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');

// node --check accepts an unbound name until a particular renderer path runs.
// Check first-party UI modules without evaluating them or starting Electron.
const globals=new Set([...Object.getOwnPropertyNames(globalThis),
 ...('arguments CSS DOMParser Element FileReader Image IntersectionObserver MutationObserver Node NodeFilter Option ResizeObserver '+
  'addEventListener cancelAnimationFrame cancelIdleCallback dispatchEvent document getComputedStyle getSelection innerHeight innerWidth '+
  'localStorage location matchMedia requestAnimationFrame requestIdleCallback sessionStorage window').split(' ')]);

function unresolved(parse,source){
 const tree=parse(source,{sourceType:'module',ecmaVersion:'latest',locations:true});
 const scope=(parent,fn=false)=>({parent,fn,names:new Set()});
 const reads=[];
 function declare(s,n){
  if(!n)return;
  switch(n.type){
   case 'Identifier':s.names.add(n.name);break;
   case 'AssignmentPattern':declare(s,n.left);break;
   case 'RestElement':declare(s,n.argument);break;
   case 'ArrayPattern':for(const v of n.elements)declare(s,v);break;
   case 'ObjectPattern':for(const p of n.properties)declare(s,p.type==='RestElement'?p:p.value);break;
  }
 }
 function visit(n,s,parent,key){
  if(!n?.type||n.type==='ExportNamedDeclaration'&&n.source)return;
  if(n.type==='Identifier'){
   if((key==='key'||key==='property')&&!parent.computed||['label','imported','exported'].includes(key)||parent.type==='MetaProperty')return;
   if(!globals.has(n.name))reads.push([s,n]);
   return;
  }
  if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')declare(s,n.id);
  if(['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(n.type)){
   s=scope(s,true);declare(s,n.id);for(const p of n.params)declare(s,p);
  }else if(['BlockStatement','ForStatement','ForOfStatement','ForInStatement','SwitchStatement','StaticBlock','ClassExpression','CatchClause'].includes(n.type)){
   s=scope(s);declare(s,n.id);declare(s,n.param);
  }
  if(n.type==='VariableDeclaration'){
   let target=s;if(n.kind==='var')while(!target.fn)target=target.parent;
   for(const d of n.declarations)declare(target,d.id);
  }
  if(n.type==='ImportDeclaration')for(const spec of n.specifiers)declare(s,spec.local);
  for(const [k,v] of Object.entries(n)){
   if(Array.isArray(v)){for(const child of v)visit(child,s,n,k);}
   else if(v?.type)visit(v,s,n,k);
  }
 }
 visit(tree,scope(null,true));
 // Resolve after collecting declarations so later definitions and hoisting work.
 const missing=[];
 for(let [s,n] of reads){
  while(s&&!s.names.has(n.name))s=s.parent;
  if(!s)missing.push(n.loc.start.line+' '+n.name);
 }
 return missing;
}

test('desktop UI has no unresolved identifiers in event handlers or rendering branches',async()=>{
 const {parse}=await import('../../../../../中枢/依赖/acorn.mjs');
 assert.deepEqual(unresolved(parse,'{const statusText=1} const f=({chat})=>chat?statusText:missingCall();'),['1 statusText','1 missingCall']);
 assert.deepEqual(unresolved(parse,"import {value as label} from './a.mjs'; show(label); function show(v){return {text:v}}"),[]);
 const failures=[];
 for(const folder of ['../ui','../../../Program/os','../../../Program/settings','../../../../../中枢/UI']){
  const dir=path.resolve(__dirname,folder);
  for(const name of fs.readdirSync(dir,{recursive:true})){
   if(!name.endsWith('.mjs')||/(^|[/\\])(vendor|node_modules|tests?)[/\\]|[.-]test\.mjs$/.test(name))continue;
   const file=path.join(dir,name);
   for(const missing of unresolved(parse,fs.readFileSync(file,'utf8')))failures.push(folder+'/'+name+':'+missing);
  }
 }
 assert.deepEqual(failures,[]);
});
