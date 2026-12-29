// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: parse
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/jsonc.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 字符串内的 URL、转义和逗号必须原样保留；只处理 JSON 外层注释与尾逗号。
function parse(text) {
 const cleanParts=[];
 let quoted=false, escaped=false;
 text=String(text).replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++) {
  const c=text[i],next=text[i+1];
  if(quoted) {cleanParts.push(c);if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
  if(c==='"') {quoted=true;cleanParts.push(c);continue;}
  if(c==='/'&&next==='/') {while(i<text.length&&text[i]!=='\n')i++;cleanParts.push('\n');continue;}
  if(c==='/'&&next==='*') {const end=text.indexOf('*/',i+2);if(end<0)throw Error('未闭合的 JSON 注释');i=end+1;cleanParts.push(' ');continue;}
  cleanParts.push(c);
 }
 const clean=cleanParts.join('');
 const resultParts=[];quoted=false;escaped=false;
 for(let i=0;i<clean.length;i++) {
  const c=clean[i];
  if(quoted) {resultParts.push(c);if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
  if(c==='"') {quoted=true;resultParts.push(c);continue;}
  if(c===',') {
   let j=i+1;
   while(j<clean.length&&/\s/.test(clean[j]))j++;
   if(clean[j]==='}'||clean[j]===']')continue;
  }
  resultParts.push(c);
 }
 return JSON.parse(resultParts.join(''));
}
module.exports={parse};
