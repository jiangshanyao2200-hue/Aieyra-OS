// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/runtime/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: cache; component; wrapper; element; safeLink; inline; cells; bullet; separator; blocks; disposeTree; activate; reconcile; renderMarkdown; chatMessages
// Impact: python -B scripts/code-atlas.py show Theme/runtime/markdown.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {bindThemeRenderer,withThemeBatch} from './layout.mjs';
// 只创建文字与受控元素；HTML、图片地址和脚本永远不会成为活动内容。
const cache=new WeakMap(),components=new WeakMap();
function component(root,schema,slots){root.setAttribute('data-content-schema',schema);components.set(root,{schema,slots,active:false,dispose:null});return root;}
function wrapper(doc){const root=element(doc,'div');root.style.display='contents';return root;}
const element=(doc,name,text)=>{const node=doc.createElement(name);if(text!==undefined)node.textContent=text;return node;};
export function safeLink(value){try{const u=new URL(value);return ['https:','http:','mailto:'].includes(u.protocol)?u.href:null;}catch{return null;}}

// Lightweight, zero-dependency syntax highlighter for fenced code blocks (DOM-safe textNodes only)
const CODE_KW=new Set([
 'abstract','as','async','await','bool','break','case','catch','chan','class','const','continue','def','default',
 'defer','delete','do','elif','else','enum','export','extends','fallthrough','false','finally','fn','for','from',
 'func','function','go','goto','if','impl','import','in','instanceof','interface','is','let','loop','map','match',
 'mod','mut','new','nil','None','not','null','or','package','pass','private','protected','pub','public','raise',
 'range','readonly','return','select','self','static','struct','super','switch','this','throw','trait','true',
 'True','False','try','type','typeof','undefined','use','var','void','while','with','yield','SELECT','FROM','WHERE',
 'JOIN','LEFT','RIGHT','INNER','GROUP','ORDER','BY','INSERT','INTO','VALUES','UPDATE','SET','DELETE','CREATE','TABLE',
]);
const TOKEN_TAIL='(`(?:\\\\[\\s\\S]|[^`\\\\])*`|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')|\\b(0x[0-9a-fA-F]+|\\d+(?:\\.\\d+)?)\\b|\\b([A-Za-z_$][A-Za-z0-9_$]*)\\b(?=\\s*\\()|\\b([A-Za-z_$][A-Za-z0-9_$]*)\\b|([=<>!+\\-*/%&|^~?:]+)';
// Language-aware comment rules prevent `#hex`/`#private` and CSS `--var`/`i--`
// from swallowing the rest of the line in non-hash / non-SQL languages, and
// prevent Python `//` floor-division from turning into a C-style comment.
const TOKEN_RE_BASE=new RegExp('(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/|(?<=^|\\n)[ \\t]*#(?:include|define|ifdef|ifndef|elif|else|endif|undef|pragma)\\b[^\\n]*)|'+TOKEN_TAIL,'g');
const TOKEN_RE_HASH=new RegExp('(#[^\\n]*)|'+TOKEN_TAIL,'g');
const TOKEN_RE_SQL=new RegExp('(--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|'+TOKEN_TAIL,'g');

function highlightCode(codeNode,raw,lang){
 const src=String(raw||'');
 // Cap syntax tokenization on huge blobs (>24KB) so streaming stays ultra-fast
 if(!src||src.length>24000||/^(?:text|plain|纯文本)$/i.test(lang)){codeNode.textContent=src;return;}
 const isHashLang=/^(?:py|python|sh|bash|zsh|shell|pwsh|powershell|yaml|yml|toml|rb|ruby|r|perl|dockerfile|makefile|ini)$/i.test(lang);
 const isDashSql=/^(?:sql|sqlite|postgres|mysql|lua)$/i.test(lang);
 const re=isHashLang?TOKEN_RE_HASH:isDashSql?TOKEN_RE_SQL:TOKEN_RE_BASE;
 const doc=codeNode.ownerDocument||document;
 const frag=doc.createDocumentFragment?doc.createDocumentFragment():codeNode;
 re.lastIndex=0;
 let match,last=0;
 while((match=re.exec(src))){
  const [full,comment,str,num,fnCall,ident,op]=match;
  if(match.index>last)frag.append(doc.createTextNode(src.slice(last,match.index)));
  let cls='';
  if(comment)cls='tok-cmt';
  else if(str)cls='tok-str';
  else if(num)cls='tok-num';
  else if(fnCall)cls=CODE_KW.has(fnCall)?'tok-kw':'tok-fn';
  else if(ident){
   if(CODE_KW.has(ident))cls='tok-kw';
   else if(/^[A-Z][A-Za-z0-9_]*$/.test(ident)&&ident.length>1)cls='tok-type';
  }else if(op)cls='tok-op';
  if(cls){
   const s=doc.createElement('span');
   s.className=cls;
   s.textContent=full;
   frag.append(s);
  }else{
   frag.append(doc.createTextNode(full));
  }
  last=re.lastIndex;
 }
 if(last<src.length)frag.append(doc.createTextNode(src.slice(last)));
 if(frag!==codeNode)codeNode.append(frag);
}

function inline(doc,root,text,depth=0,reference=null){
 if(depth>8){root.append(doc.createTextNode(text));return;}
 const pattern=/(`+)([\s\S]*?)\1|!\[([^\]]*)\]\(([^\s)]+)\)|\[([^\]]+)\]\(([^\s)]+)\)|(==)(?=\S)([^\n]*?\S)==|(\*\*|(?<![\p{L}\p{N}_])__|~~)(?=\S)([\s\S]*?\S)\9|(\*|(?<![\p{L}\p{N}_])_)(?=\S)([^\n]*?\S)\11|\\([\\`*_[\]{}()#+.!>|~=-])/gu;
 let match,start=0;
 while((match=pattern.exec(text))){
  // 标识符里的下划线是原文；不能把工具标记、路径或变量名渲染掉。
  if((match[9]==='__'||match[11]==='_')&&/[\p{L}\p{N}_]/u.test(text[pattern.lastIndex]||''))continue;
  root.append(doc.createTextNode(text.slice(start,match.index)));let node;
  if(match[1])node=element(doc,'code',match[2].replace(/\n/g,' '));
  else if(match[3]!==undefined)node=element(doc,'span',match[3]||'图片');
  else if(match[5]){const href=safeLink(match[6]);node=href?element(doc,'a'):(reference?.(match[6])||element(doc,'span'));inline(doc,node,match[5],depth+1);if(href){node.href=href;node.target='_blank';node.rel='noopener noreferrer';}}
  else if(match[7]){node=element(doc,'mark');node.className='md-mark';inline(doc,node,match[8],depth+1,reference);}
  else if(match[9]){node=element(doc,match[9]==='~~'?'del':'strong');inline(doc,node,match[10],depth+1,reference);}
  else if(match[11]){node=element(doc,'em');inline(doc,node,match[12],depth+1,reference);}
  else node=doc.createTextNode(match[13]);
  root.append(node);start=pattern.lastIndex;
 }
 root.append(doc.createTextNode(text.slice(start)));
}
const cells=line=>line.trim().replace(/^\|/,'').replace(/\|$/,'').split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,'|'));
const aligns=line=>cells(line).map(c=>/^:-+:$/.test(c)?'center':/^-+:$/.test(c)?'right':'left');
const bullet=line=>line.match(/^(\s*)([-+*]|\d+[.)])\s+(.*)$/);
const separator=line=>/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
function blocks(doc,root,lines,depth=0,boundary=null,reference=null){
 if(depth>8){root.append(element(doc,'p',lines.join('\n')));return;}
 for(let i=0;i<lines.length;){
  const line=lines[i];
  if(!line.trim()){
   i++;
   // Only a consumed, terminated blank line at the top level can seal a
   // prefix. Blank lines inside fences/quotes never reach this checkpoint.
   if(boundary&&i<lines.length){boundary.lines=i;boundary.count=root.childNodes.length;}
   continue;
  }
  const fence=line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
  if(fence){
   const content=[],char=fence[1][0],size=fence[1].length;i++;
   const close=new RegExp('^\\s{0,3}'+char+'{'+size+',}\\s*$');
   while(i<lines.length&&!close.test(lines[i]))content.push(lines[i++]);
   if(i<lines.length)i++;
   const lang=fence[2].trim().slice(0,48);
   const pre=element(doc,'pre'),code=element(doc,'code');
   if(lang)code.dataset.lang=lang.toLowerCase();
   highlightCode(code,content.join('\n'),lang||'plain');
   pre.append(code);
   const wrap=element(doc,'div');wrap.className='md-code-block';
   const caption=element(doc,'span',lang||'代码');caption.className='markdown-code-caption';
   wrap.append(caption,pre);
   root.append(component(wrap,'aieyra.content.code/1',{caption,content:pre}));
   continue;
  }
  const heading=line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
  if(heading){const h=element(doc,'h'+heading[1].length);inline(doc,h,heading[2].replace(/\s+#+\s*$/,''),0,reference);root.append(h);i++;continue;}
  if(/^\s{0,3}(?:\*\s*){3,}$|^\s{0,3}(?:-\s*){3,}$|^\s{0,3}(?:_\s*){3,}$/.test(line)){root.append(element(doc,'hr'));i++;continue;}
  if(/^\s*>/.test(line)){
   const quote=[];while(i<lines.length&&/^\s*>/.test(lines[i]))quote.push(lines[i++].replace(/^\s*> ?/,''));
   const node=element(doc,'blockquote');
   const callout=quote[0]?.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i);
   if(callout){
    const kind=callout[1].toLowerCase();
    const labelMap={note:'说明',tip:'提示',important:'重点',warning:'注意',caution:'警示'};
    node.dataset.callout=kind;
    const tag=element(doc,'span',labelMap[kind]||callout[1]);tag.className='md-callout-tag';
    node.append(tag);
    quote.shift();
   }
   blocks(doc,node,quote,depth+1,null,reference);
   const wrap=wrapper(doc);wrap.append(node);root.append(component(wrap,'aieyra.content.quote/1',{content:node}));continue;
  }
  if(i+1<lines.length&&line.includes('|')&&separator(lines[i+1])){
   const wrap=element(doc,'div'),table=element(doc,'table'),head=element(doc,'thead'),tr=element(doc,'tr'),body=element(doc,'tbody');wrap.className='markdown-table';
   const colAligns=aligns(lines[i+1]);
   cells(line).forEach((value,idx)=>{const th=element(doc,'th');th.scope='col';if(colAligns[idx]&&colAligns[idx]!=='left')th.style.textAlign=colAligns[idx];inline(doc,th,value,0,reference);tr.append(th);});
   head.append(tr);table.append(head,body);i+=2;
   while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')){
    const row=element(doc,'tr');
    cells(lines[i++]).forEach((value,idx)=>{const td=element(doc,'td');if(colAligns[idx]&&colAligns[idx]!=='left')td.style.textAlign=colAligns[idx];inline(doc,td,value,0,reference);row.append(td);});
    body.append(row);
   }
   wrap.append(table);root.append(component(wrap,'aieyra.content.table/1',{content:table}));continue;
  }
  const first=bullet(line);
  if(first){const ordered=/\d/.test(first[2]),base=first[1].length,list=element(doc,ordered?'ol':'ul');if(ordered&&parseInt(first[2])!==1)list.start=parseInt(first[2]);
   while(i<lines.length){const item=bullet(lines[i]);if(!item||item[1].length!==base||/\d/.test(item[2])!==ordered)break;
    const content=[item[3]],li=element(doc,'li');i++;while(i<lines.length&&lines[i].trim()&&/^\s+/.test(lines[i])&&(!bullet(lines[i])||bullet(lines[i])[1].length>base))content.push(lines[i++].slice(Math.min(lines[i-1].match(/^\s*/)[0].length,base+2)));
    const task=content[0].match(/^\[([ xX])\]\s+(.*)$/);if(task){const box=element(doc,'span',task[1]===' '?'☐':'☑');box.className='task-mark';box.setAttribute('aria-label',task[1]===' '?'未完成':'已完成');li.append(box);content[0]=task[2];li.className='task-item';}
    blocks(doc,li,content,depth+1,null,reference);list.append(li);
   }root.append(list);continue;
  }
  const paragraph=[line];i++;
  while(i<lines.length&&lines[i].trim()&&!/^\s{0,3}(?:#{1,6}\s|>|`{3,}|~{3,})/.test(lines[i])&&!bullet(lines[i])&&!(i+1<lines.length&&separator(lines[i+1])))paragraph.push(lines[i++]);
  const p=element(doc,'p');if(depth===0&&/[\p{Script=Han}]/u.test(paragraph.join('')))p.classList.add('cjk-paragraph');inline(doc,p,paragraph.join('\n'),0,reference);root.append(p);
 }
}
function disposeTree(node){
 const c=components.get(node);if(c?.dispose){c.dispose();c.dispose=null;}
 for(const child of [...node.childNodes])disposeTree(child);
}
function activate(node){
 const c=components.get(node);
 if(c){
  if(!c.dispose)c.dispose=bindThemeRenderer(node,c.schema,c.slots,active=>{c.active=active;});
  for(const slot of Object.values(c.slots))activate(slot);
 }else for(const child of node.childNodes)activate(child);
}
function reconcile(current,next){
 const a=components.get(current),b=components.get(next);
 if(current.nodeType!==next.nodeType||current.nodeName!==next.nodeName||a?.schema!==b?.schema){disposeTree(current);current.replaceWith(next);return;}
 if(a){for(const key of Object.keys(a.slots))reconcile(a.slots[key],b.slots[key]);return;}
 if(current.nodeType===3){if(current.data!==next.data){if(next.data.startsWith(current.data)&&current.appendData)current.appendData(next.data.slice(current.data.length));else current.data=next.data;}return;}
 for(const attr of [...current.attributes])if(attr.name!=='data-theme-node'&&!next.hasAttribute(attr.name))current.removeAttribute(attr.name);
 for(const attr of next.attributes)if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
 const children=[...next.childNodes];for(let i=0;i<children.length;i++){if(current.childNodes[i])reconcile(current.childNodes[i],children[i]);else current.append(children[i]);}while(current.childNodes.length>children.length){disposeTree(current.lastChild);current.lastChild.remove();}
}
// Internal references belong to the optional reader. Chat keeps its original
// plain-text fallback and never receives the reader's navigation actions.
export function renderMarkdown(root,text,reference=null){
 if(typeof reference!=='function')reference=null;
 text=String(text||'').replace(/\r\n?/g,'\n');
 const previous=cache.get(root);
 const retained=previous&&previous.reference===reference&&previous.first===root.firstChild&&previous.last===root.lastChild&&
  previous.length===root.childNodes.length&&(!previous.count||root.childNodes[previous.count-1]===previous.end);
 if(retained&&previous.text===text)return;
 if(!retained)root.classList.add('markdown');
 // Reparse the open suffix. Replacements, truncation and recycled containers
 // use the complete parser. Earlier selected text and theme slots stay live.
 const prefix=retained&&text.startsWith(previous.text)?previous:null;
 const offset=prefix?.offset||0,count=prefix?.count||0;
 const doc=root?.ownerDocument||document;
 const next=element(doc,'div'),lines=text.slice(offset).split('\n'),boundary={lines:0,count:0};
 blocks(doc,next,lines,0,boundary,reference);
 const update=()=>{
  const children=[...next.childNodes];
  for(let i=0;i<children.length;i++){
   const current=root.childNodes[count+i];
   if(current)reconcile(current,children[i]);else root.append(children[i]);
  }
  while(root.childNodes.length>count+children.length){disposeTree(root.lastChild);root.lastChild.remove();}
  for(let i=count;i<root.childNodes.length;i++)activate(root.childNodes[i]);
 };
 if(root.ownerDocument)withThemeBatch(root.ownerDocument,update);else update();
 let sealed=offset;
 for(let i=0;i<boundary.lines;i++)sealed+=lines[i].length+1;
 const total=count+boundary.count;
 cache.set(root,{text,reference,offset:sealed,count:total,end:root.childNodes[total-1],length:root.childNodes.length,first:root.firstChild,last:root.lastChild});
}
export function chatMessages(messages){return (messages||[]).filter(m=>(m.from==='user'||m.from==='matrix'&&m.to==='user')&&m.state!=='commentary');}
