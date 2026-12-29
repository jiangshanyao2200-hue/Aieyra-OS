// Stable public addresses. Pixel positions and legacy grid records are internal only.
export const cell=Object.freeze({width:640,height:480});
const address=/^(-?)([A-Z]{1,7})(-?[1-9]\d{0,7})(?:#([1-9]\d{0,7}))?$/i;
const bare=/(?:^|[\s，。；、(（])([ac]-\d{0,12})$/i;
const valid=n=>Number.isSafeInteger(n)&&n>0;
export const artNumber=n=>valid(n)?'A-'+String(n).padStart(3,'0'):'';
export const containerNumber=n=>valid(n)?'C-'+String(n).padStart(3,'0'):'';
export const artQuery=value=>/^@?a-(\d{0,12})$/i.exec(String(value).normalize('NFKC').trim())?.[1];
export const codeOf=value=>String(value||'').normalize('NFKC').trim().replace(/^@/,'').toUpperCase()
  .replace(/^([AC])-0*(\d+)$/,(_,prefix,n)=>prefix+'-'+n.padStart(3,'0'));
// Normalize full-width input and keep the first occurrence of each code.
export function mentionedCodes(text){
  const hits=String(text||'').normalize('NFKC').matchAll(/(?:^|[^a-z0-9])([ac]-\d{1,12})(?![a-z0-9])/ig);
  return [...new Set(Array.from(hits,m=>codeOf(m[1])))];
}
export function cardAddress(s,p){
  return p?.artifactId?artNumber(p.serial||s.artifacts?.[p.artifactId]?.serial):containerNumber(p?.serial);
}
export function referenceCode(s,ref){
  const p=s.placements.find(p=>p.placementId===ref?.placementId);
  return p?cardAddress(s,p):/^A-\d+$/.test(ref?.addressAtSend)?ref.addressAtSend:artNumber(s.artifacts?.[ref?.artifactId]?.serial);
}
export function reserveNumber(s,id,ref){
  const p=ref&&s.placements.find(p=>p.placementId===ref.placementId);
  if(p)return p.serial||s.artifacts[p.artifactId].serial;
  return (s.reservedNumbers??={})[id]??=++s.serial;
}
export function jobNumber(s,j){
  return artNumber(s.reservedNumbers?.[j.id])||referenceCode(s,j.reference||s.placed?.[j.id])||artNumber(s.artifacts?.[j.artifactId]?.serial);
}
// One ID per visible copy. Assign existing IDs first so older files containing
// multiple placements of one artwork migrate deterministically, including the bin.
export function ensureNumbers(s){
  let changed=false;
  const cards=[...s.placements,...(s.bin||[]).map(e=>e.card)];
  const folders=[...s.folders,...(s.bin||[]).map(e=>e.folder).filter(Boolean)];
  function assign(items,key,counter,prior){
    const used=new Set(),assigned=new Map();
    let last=s[counter]||0;
    for(const obj of items)for(const value of [obj.serial,prior?.(obj)])if(valid(value))last=Math.max(last,value);
    for(const row of items){
      let n=assigned.get(row[key]);
      if(!n){
        n=row.serial||prior?.(row);
        if(!valid(n)||used.has(n))n=++last;
        used.add(n);assigned.set(row[key],n);
      }
      if(row.serial!==n){row.serial=n;changed=true;}
    }
    if(s[counter]!==last){s[counter]=last;changed=true;}
  }
  assign(cards,'placementId','serial',p=>s.artifacts[p.artifactId]?.serial);
  assign(folders,'containerId','containerSerial');
  for(const j of s.jobs||[])if((!j.reference||j.independent)&&!s.placed?.[j.id]&&!s.reservedNumbers?.[j.id]&&
    ['queued','prepared','submitting','running','cancelling','unknown','persistence_failed','accounting_failed'].includes(j.state)){
    reserveNumber(s,j.id);changed=true;
  }
  return changed;
}
// Kept for reading pre-numbered receipts and the host's historic order checks.
function letters(index){
  let n=index>=0?index+1:-index,word='';
  while(n){n--;word=String.fromCharCode(65+n%26)+word;n=Math.floor(n/26);}
  return (index<0?'-':'')+word;
}
export function gridAt({x,y}){
  if(!Number.isFinite(x)||!Number.isFinite(y))return '';
  const column=Math.floor(x/cell.width),row=Math.floor(y/cell.height);
  return letters(column)+(row>=0?row+1:row);
}
export function gridPoint(value){
  const m=address.exec(String(value).trim().toUpperCase());
  if(!m)return null;
  const n=Array.from(m[2]).reduce((num,c)=>num*26+c.charCodeAt(0)-64,0);
  const column=m[1]?-n:n-1,row=Number(m[3]);
  return {x:(column+.5)*cell.width,y:(row<0?row+.5:row-.5)*cell.height};
}
export function parseLocation(value){
  const raw=String(value??'').trim().replace(/^[@＠]/,'').toLowerCase();
  const suffix=/[·.\s]+(v[1-9]\d*)$/.exec(raw);
  const body=suffix?raw.slice(0,suffix.index):raw;
  const dot=body.indexOf('·'),base=dot<0?body:body.slice(0,dot);
  if(/^[ac]-\d*$/i.test(base))return {number:codeOf(base),version:suffix?.[1]};
  const parts=address.exec(base);
  if(!parts)return {term:body,version:suffix?.[1],invalid:/^-?[a-z]{1,7}-?\d+#/.test(base)};
  return {coord:(parts[1]+parts[2]+parts[3]).toUpperCase(),index:parts[4]?Number(parts[4]):null,
    term:dot<0?'':body.slice(dot+1).trim(),version:suffix?.[1]};
}
export function matchesLocation(query,coord,index,name){
  if(query.number)return String(coord).startsWith(query.number);
  if(query.invalid||query.coord&&query.coord!==coord||query.index&&query.index!==index)return false;
  if(!query.term)return true;
  return String(name||'').toLowerCase().includes(query.term)||
    !query.coord&&coord?.toLowerCase().startsWith(query.term);
}
export function nextOrdinal(counts,coord){
  const n=(counts.get(coord)||0)+1;
  counts.set(coord,n);return n;
}
export function mentionToken(input){
  if(input.selectionStart!==input.selectionEnd)return null;
  const end=input.selectionStart,before=input.value.slice(0,end);
  const match=/(?:^|[^\p{Script=Latin}\p{N}._%+-])[@＠]([^\s@＠，。！？；、]{0,112})$/u.exec(before);
  if(match)return {query:match[1],start:end-match[1].length-1,end,explicit:true};
  const hit=bare.exec(before);
  return hit&&{query:hit[1],start:end-hit[1].length,end,explicit:false};
}
