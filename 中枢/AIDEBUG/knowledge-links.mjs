// AI-CHAIN: hub.knowledge -> hub.map | Knowledge links use only indexed documents and never open a file URL. | center | center.map
import {recentPath,reviewedTopics,topicScore} from './knowledge-context.mjs';
// Resolve relative Markdown names against the document, independent of the desktop URL.
export function knowledgeReference(source,raw,documents){
 if(!source||typeof raw!=='string'||!documents)return null;
 const hash=raw.indexOf('#');
 let name,section;
 try{
  name=decodeURIComponent(hash<0?raw:raw.slice(0,hash));
  section=hash<0?'':decodeURIComponent(raw.slice(hash+1));
 }catch{return null;}
 if(!name||name.startsWith('/')||/[:\\?\x00-\x1f]/.test(name)||!name.endsWith('.md'))return null;
 const parts=source.split('/').slice(0,-1);
 for(const part of name.split('/')){
  if(part==='.')continue;
  if(!part)return null;
  if(part==='..'){if(!parts.length)return null;parts.pop();}
  else parts.push(part);
 }
 const path=parts.join('/');
 if(!documents.has(path))return null;
 return {path,section};
}

export function headingKey(text){
 return String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
}

// A title hit in a current handbook should not be buried under old design notes.
// Exact module lookups still return the entire seven-section document.
export function consensusMatches(docs,query){
 const q=query.trim().toLowerCase();
 const number=/^m0?([1-9]|1[0-2])$/.exec(q);
 const moduleKey=number?'m'+number[1].padStart(2,'0')+'-':q;
 const base=file=>file.split('/').pop().replace(/\.md$/i,'');
 const modules=moduleKey?docs.filter(d=>d.file.includes('/共识/模块/')&&base(d.file).toLowerCase().includes(moduleKey)):[];
 if(modules.length===1){
  const d=modules[0];
  return [{file:d.file,title:d.text.match(/^# (.+)$/m)?.[1]||base(d.file),excerpt:d.text}];
 }
 const hits=[];
 for(const d of docs){
  const recent=q&&d.file.endsWith('/'+recentPath)?new Map(reviewedTopics(d.text).map(t=>[t.title,t])):null;
  const current=d.file.endsWith('/INDEX.md')||d.file.includes('/共识/模块/');
  const sections=d.text.split(/(?=^##\s+)/m);
  for(const part of sections){
   const text=part.trim();
   if(!text)continue;
   const title=(text.match(/^#{1,3}\s+(.+)/m)?.[1]||base(d.file)).trim();
   const position=text.toLowerCase().indexOf(q);
   const heading=title.toLowerCase().includes(q);
   const topic=recent?.get(title),relevance=topic?topicScore(topic,q):0;
   if(q&&!heading&&position<0&&!relevance)continue;
   const start=position>=480?Math.max(0,position-100):0;
   const excerpt=(start?'…':'')+text.slice(start,start+Math.max(520,q.length+100));
   const rank=relevance?8+relevance:(current?4:0)+(heading?2:0)+(d.file.includes('/共识/')?1:0);
   hits.push({file:d.file,title,excerpt,rank});
  }
 }
 if(q)hits.sort((a,b)=>b.rank-a.rank);
 return hits.map(({file,title,excerpt})=>({file,title,excerpt}));
}

// A handoff reads the two maintained entries and, if requested, the current
// handbook introduction. Never fill a gap with a keyword hit from history.
const publicGuide='共识/06-公开开发与证据边界.md';
const userGuide='共识/06-用户工作画像与证据边界.md';
const judgment='共识/07-协同记录与执行依据.md';
function passage(text,heading,end){
 const lines=text.split(/\r?\n/);
 const starts=lines.flatMap((line,i)=>heading.test(line)?[i]:[]);
 if(starts.length!==1)return null;
 const i=starts[0],body=[];
 for(let j=i+1;j<lines.length;j++){
  if(end.test(lines[j])&&(body.length||lines[j].trim()))break;
  if(body.length||lines[j].trim())body.push(lines[j]);
 }
 const excerpt=body.join('\n').trim();
 if(!excerpt||excerpt.length>600)return null;
 return {line:i+1,title:lines[i].replace(/^#+ /,''),excerpt};
}

export function queryConsensus(files,read,query=''){
 const q=query.trim().toLowerCase();
 const request=/^接手(?:\s+(.+))?$/.exec(q);
 const result={query:q||null,documents:files.length};
 if(!request){
  const docs=files.map(file=>({file,text:read(file).replace(/^\uFEFF/,'')}));
  return {...result,matches:consensusMatches(docs,q)};
 }
 const subject=request[1]||'',matches=[],gaps=[],choices=[];
 const index=files.find(file=>file==='中枢/AIDEBUG/知识库/INDEX.md'||file==='知识库/INDEX.md');
 const names=new Set(files);
 if(!index)return {...result,handoff:{subject,state:'incomplete',gaps:['缺少知识库索引'],choices,hasJudgment:false},matches};
 const root=index.slice(0,-'INDEX.md'.length);
 const get=file=>names.has(file)?read(file).replace(/^\uFEFF/,''):'';
 function current(file,kind,text=get(file)){
  const entry=passage(text,/^## 接手 · /,/^#{1,2} /);
  if(entry)matches.push({file,kind,...entry});
  else gaps.push(file+' 需要一段独立、非空且不超过 600 字的接手说明');
 }
 current(root+(names.has(root+publicGuide)?publicGuide:userGuide),'user');
 if(!subject)current(root+judgment,'judgment');
 let state='available';
 if(subject){
  const id=/^m0?([1-9]|1[0-2])$/i.exec(subject);
  const links=[...get(index).matchAll(/\[(M\d\d) ([^\]\n]+)\]\((共识\/模块\/[^)\n]+\.md)\)/g)];
  const hits=links.filter(([,key,label])=>id?key==='M'+id[1].padStart(2,'0'):
    label.toLowerCase().split(/[^\p{L}\p{N}]+/u).some(word=>word===subject||
      (/^\p{Script=Han}{2,}$/u.test(subject)&&word.includes(subject))));
  if(hits.length!==1){
   state=hits.length?'ambiguous':'unknown';
   for(const [,key,label] of hits)choices.push(key+' '+label);
   gaps.push(hits.length?'主题对应多份手册，请指定模块编号':'索引没有这个主题，请核对名称或指定模块编号');
  }else{
   const [,key,label,href]=hits[0];
   const file=knowledgeReference(index,href,names)?.path;
   const text=get(file);
   const intro=passage(text,/^# /,/^\s*$|^#/);
   if(!file||!file.startsWith(root+'共识/模块/'+key+'-')||!intro||
      !/^status: active\r?$/m.test(text)||text.match(/^module_id: (M\d\d)\r?$/m)?.[1]!==key||
      /^[#\[]/.test(intro.excerpt)){
    gaps.push(key+' 手册缺失、已退役或与索引不符');
   }else{
    matches.push({file,kind:'module',...intro,title:key+' '+label});
    // A project-wide hypothesis never becomes another module's assignment.
    if(/^## 接手 · /m.test(text))current(file,'judgment',text);
   }
  }
 }
 if(gaps.length&&state==='available')state='incomplete';
 return {...result,handoff:{subject,state,gaps,choices,hasJudgment:matches.some(m=>m.kind==='judgment')},matches};
}
