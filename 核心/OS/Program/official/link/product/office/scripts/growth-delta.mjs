// 本机 Agent 的任务工作副本。只读已认领路径，绝不遍历或回退用户工程。
import {createHash,randomUUID} from 'node:crypto';
import {closeSync,constants as fsConstants,fstatSync,lstatSync,openSync,readSync,realpathSync} from 'node:fs';
import path from 'node:path';
const sha=s=>createHash('sha256').update(s).digest('hex');
const WIN_RESERVED=/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
const MAX_LOCAL_BYTES=256*1024;
function localText(root,file){
  if(typeof file!=='string'||!file||!file.split('/').every(p=>/^[\p{L}\p{N}_() -][\p{L}\p{N}_.() -]*$/u.test(p)&&!/[ .]$/.test(p)&&!WIN_RESERVED.test(p)))throw Error('任务路径无效');
  let full=realpathSync.native(root);
  for(const part of file.split('/')){
    full=path.join(full,part);
    if(lstatSync(full).isSymbolicLink())throw Error('拒绝链接路径');
  }
  const pre=lstatSync(full,{bigint:true});
  if(!pre.isFile()||pre.isSymbolicLink()||pre.nlink!==1n||pre.size>BigInt(MAX_LOCAL_BYTES))throw Error('文件过大或存在额外链接');
  const fd=openSync(full,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
  let data;
  try{
    const fst=fstatSync(fd,{bigint:true});
    if(!fst.isFile()||fst.nlink!==1n||fst.size>BigInt(MAX_LOCAL_BYTES)||(pre.ino&&fst.ino&&(fst.dev!==pre.dev||fst.ino!==pre.ino)))throw Error('文件过大或存在额外链接');
    const buf=Buffer.allocUnsafe(Math.min(MAX_LOCAL_BYTES,Number(fst.size))+1);
    let total=0;
    for(;;){
      const n=readSync(fd,buf,total,buf.length-total,null);
      if(n<=0)break;
      total+=n;
      if(total>MAX_LOCAL_BYTES)throw Error('只接受有限文本');
    }
    data=buf.subarray(0,total);
  }finally{closeSync(fd);}
  if(data.includes(0)||data.length>MAX_LOCAL_BYTES)throw Error('只接受有限文本');
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data);
}
// 按行利用唯一锚点切块，块内再按码点收窄到字节边界。保留 BOM、CRLF 和末尾空行。
export function delta(file,before,after){
  const lines=s=>s.match(/[^\n]*\n|[^\n]+$/g)||[];
  const a=lines(before),b=lines(after),index=new Map();
  b.forEach((line,i)=>index.set(line,index.has(line)?-1:i));
  const edits=[];
  let prev=0,next=0,offset=0;
  function block(i,j){
    const left=a.slice(prev,i).join(''),right=b.slice(next,j).join('');
    if(left!==right){
      const x=Array.from(left),y=Array.from(right);
      let prefix=0,suffix=0;
      while(prefix<x.length&&x[prefix]===y[prefix])prefix++;
      while(suffix<Math.min(x.length,y.length)-prefix&&x.at(-1-suffix)===y.at(-1-suffix))suffix++;
      const start=offset+Buffer.byteLength(x.slice(0,prefix).join(''));
      const end=offset+Buffer.byteLength(x.slice(0,x.length-suffix).join(''));
      edits.push({start,end,text:y.slice(prefix,y.length-suffix).join('')});
    }
    offset+=Buffer.byteLength(left)+Buffer.byteLength(a[i]||'');
    prev=i+1;next=j+1;
  }
  for(let i=0;i<a.length&&edits.length<511;i++){
    const j=index.get(a[i]);
    if(j>=next)block(i,j);
  }
  block(a.length,b.length);
  return {path:file,base:sha(before),result:sha(after),edits};
}
// The local checkpoint only remembers fingerprints of pre-existing edits.
// Never copy those edits into the candidate. Ambiguous overlaps must be split locally.
const editKey=edit=>sha(JSON.stringify([edit.start,edit.end,edit.text]));
function separateLocal(path,original,current,ignored){
  const change=delta(path,original,current);
  if(!ignored?.length)return change;
  const remaining=new Set(ignored);
  const edits=change.edits.filter(edit=>!remaining.delete(editKey(edit)));
  if(remaining.size||ignored.length!==new Set(ignored).size)throw Error('既有修改与任务改动重叠或已变化，请在本机分离 '+path);
  const bytes=Buffer.from(original),chunks=[];
  let pos=0;
  for(const edit of edits){
    chunks.push(bytes.subarray(pos,edit.start),Buffer.from(edit.text));
    pos=edit.end;
  }
  chunks.push(bytes.subarray(pos));
  return {...change,edits,result:sha(Buffer.concat(chunks))};
}
const candidateNumber=task=>Number.isSafeInteger(task.change)&&task.change>0?' #'+task.change+' ':'';
export async function checkpoint(root,call,taskId,{isolate=false}={}){
  const issue=(await call({action:'agenda'})).issues[0],task=issue?.tasks.find(t=>t.id===taskId);
  if(!task?.seat)throw Error('需要已认领的任务');
  const files={},prior={};
  for(const path of task.paths){
    const {file}=await call({action:'source',path});
    const local=localText(root,path);
    if(file.digest!==sha(file.content))throw Error('基线摘要不匹配');
    if(file.digest!==sha(local)){
      if(isolate!==true){
        const previous=candidateNumber(task);
        if(previous)throw Error('任务文件已有其他修改。续改候选'+previous+'请优先沿用原检查点。新建检查点时 isolate 会排除已有差异，可能漏掉旧稿。请先核对原稿，只隔离无关修改。'+path);
        throw Error('任务文件已有其他修改，请先隔离这部分差异 '+path);
      }
      prior[path]=delta(path,file.content,local).edits.map(editKey);
    }
    files[path]=file.digest;
  }
  return {issue:issue.id,task:task.id,seat:task.seat,acceptance:issue.acceptance,files,attempt:randomUUID(),
    ...(Object.keys(prior).length?{prior}:{})};
}
export async function prepare(root,call,checkpoint){
  const issue=(await call({action:'agenda'})).issues[0],task=issue?.tasks.find(t=>t.id===checkpoint.task);
  if(!task||task.seat!==checkpoint.seat||issue.id!==checkpoint.issue||issue.acceptance!==checkpoint.acceptance)throw Error('工位或议题已变化');
  if(['published','withdrawn'].includes(issue.phase))throw Error('该议题已结束');
  if(task.stage==='merged')throw Error('该任务已经合并');
  if(['submitted','verified'].includes(task.stage)){
    const status=task.stage==='verified'?'已验证，等待合并':'审核中';
    throw Error('候选'+candidateNumber(task)+status+'。本次未检查本机新改动。若提交回执丢失，请先用 agenda 核对当前任务的 change、digest 和 stage。重试时请保留原请求全文及字段顺序。');
  }
  const patch=[];
  for(const path of task.paths){
    const after=localText(root,path),base=checkpoint.files[path];
    if(!base)throw Error('需要当前任务的检查点');
    if(sha(after)===base&&!checkpoint.prior?.[path])continue;
    const {file}=await call({action:'source',path});
    if(file.digest!==base||sha(file.content)!==base)throw Error('基线已变化，请重新准备');
    if(/-----BEGIN [^\n]*PRIVATE KEY-----|\b(?:sk-|ghp_)[\w-]{16,}|(?:password|api[_-]?key|secret|access_token)\s*[:=]\s*["'][^"']{16,}/i.test(after))throw Error('疑似凭证，不生成候选');
    const change=separateLocal(path,file.content,after,checkpoint.prior?.[path]);
    if(change.edits.length)patch.push(change);
  }
  if(!patch.length)throw Error('任务范围内没有变更');
  if(Buffer.byteLength(JSON.stringify(patch))>230*1024)throw Error('差异超过提交预算，请按任务拆分');
  // A retry of this exact checkpoint and revision uses the same receipt.
  // A new checkpoint, revision or patch is a new intent. Keep legacy checkpoints usable.
  const request=checkpoint.attempt?sha(JSON.stringify([checkpoint.attempt,issue.id,task.id,task.seat,issue.revision,patch])):randomUUID();
  return {action:'submit',issue:issue.id,task:task.id,revision:issue.revision,request,patch};
}
