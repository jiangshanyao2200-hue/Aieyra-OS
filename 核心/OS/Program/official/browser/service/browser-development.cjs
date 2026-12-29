'use strict';
// The installed file is immutable. Only two pixel values from the checked
// working copy reach the active shell. No supplied CSS or paths are loaded.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file='ui/browser-sizing.css';
const MAX_SOURCE_BYTES=65536;
const read=()=>{
 const full=path.join(__dirname,'..',file);
 const pre=fs.lstatSync(full,{bigint:true});
 if(pre.isSymbolicLink()||!pre.isFile()||pre.size>BigInt(MAX_SOURCE_BYTES))throw Error('navi_source: invalid stylesheet file');
 const fd=fs.openSync(full,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.size>BigInt(MAX_SOURCE_BYTES)||(pre.ino&&fst.ino&&(fst.dev!==pre.dev||fst.ino!==pre.ino)))throw Error('navi_source: invalid stylesheet file');
  const buf=Buffer.allocUnsafe(Math.min(MAX_SOURCE_BYTES,Number(fst.size))+1);
  let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,total,buf.length-total,null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_SOURCE_BYTES)throw Error('navi_source: invalid stylesheet file');
  }
  return buf.subarray(0,total).toString('utf8').replace(/\r\n/g,'\n');
 }finally{fs.closeSync(fd);}
};
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const rules={address:[360,800],find:[280,560]};
function sizes(text){
 const m=/^:root \{\n  --browser-address-width: (\d{3})px;\n  --browser-find-width: (\d{3})px;\n\}\n?$/.exec(text);
 if(!m)throw Error('navi_source: unsupported stylesheet');
 const values={address:Number(m[1]),find:Number(m[2])};
 for(const [key,[min,max]] of Object.entries(rules))if(values[key]<min||values[key]>max)throw Error('navi_source: value outside range');
 return values;
}
function development(){
 const base=read(),baseline=digest(base),id=crypto.randomUUID();
 const original=sizes(base);
 // Mirror the address track and both find-bar states in browser-shell.css.
 // This is a bounded sizing check, not a screenshot or proof of actual rendering.
 const layout=(width,v)=>({address:Math.min(width-24,v.address),
  find:Math.min(width-66,v.find),findExpanded:Math.min(width-24,v.find)});
 function changes(){
  const current=sizes(source);
  return Object.keys(rules).filter(key=>original[key]!==current[key]).map(key=>({
   field:key,before_px:original[key],after_px:current[key],delta_px:current[key]-original[key]
  }));
 }
 let source=base,allowed=false,tested=null,preview=null,edits=0,released=false;
 function status(){
  return {file,baseline,id,allowed,digest:digest(source),tested,preview,rules};
 }
 function approve(request){
  if(request!==id||released)throw Error('navi_source: expired request');
  allowed=true;
 }
 function apply(op,value){
  if(released||read()!==base)throw Error('navi_source: baseline changed or released');
  if(op==='source_read')return {...status(),source};
  if(op==='source_diff')return {...status(),before:base,after:source,changes:changes()};
  if(!allowed)throw Error('navi_source: approve this task in the browser menu');
  if(op==='source_patch'){
   if(typeof value!=='string'||value.length>4096)throw Error('navi_source: expected JSON patch');
   let patch;
   try{patch=JSON.parse(value);}catch{throw Error('navi_source: expected JSON patch');}
   if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).sort().join(',')!=='digest,new,old'||patch.digest!==digest(source)||
      typeof patch.old!=='string'||!patch.old||typeof patch.new!=='string'||patch.new.length>256||
      source.split(patch.old).length!==2||edits>=16)throw Error('navi_source: stale, ambiguous or invalid patch');
   const next=source.replace(patch.old,()=>patch.new);
   sizes(next);
   if(next===source)throw Error('navi_source: unchanged');
   const before=source;source=next;edits++;tested=null;preview=null;
   return {...status(),before,after:source};
  }
  if(value!==digest(source))throw Error('navi_source: stale digest');
  if(op==='source_test'){
   const values=sizes(source);
   const cases=[320,460,768,1280].map(width=>({width,...layout(width,values),before:layout(width,original)}));
   if(cases.some(c=>c.address<90||c.find<90||c.address>c.width-24||c.find>c.width-66||
      c.findExpanded<c.find||c.findExpanded>c.width-24))throw Error('navi_source: invalid fit');
   tested=value;
   return {...status(),verification:'computed_bounds',changes:changes(),cases};
  }
  if(op==='source_preview'){
   if(tested!==value)throw Error('navi_source: test this version first');
   preview=sizes(source);return status();
  }
  if(op==='source_undo'){source=base;preview=tested=null;return {...status(),source};}
  throw Error('navi_source: unknown operation');
 }
 return {status,approve,apply,release(){released=true;allowed=false;preview=tested=null;source=base;}};
}
module.exports={development};
