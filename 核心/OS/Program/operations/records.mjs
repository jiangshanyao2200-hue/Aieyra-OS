// AI-CHAIN: operations.entry -> operations.canvas | Imports stay on device, one project at a time.
const forbidden=/(密码|密钥|令牌|证件号|身份证|手机号|私钥|password|secret|api[-_ ]?key|token|cookie|authorization|private[-_ ]?key|bearer\s+|-----BEGIN)/i;
export function parseSheet(raw,format=''){
 if(raw.length>1024*1024)throw Error('单次文件上限 1 MiB，请先按业务汇总。');
 const s=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'');
 let columns,rows;
 if(format==='json'||s.trimStart().startsWith('[')){
  let data;try{data=JSON.parse(s);}catch{throw Error('JSON 文件无法解析');}
  if(!Array.isArray(data)||!data.length||data.length>1000||data.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('需要由 1 至 1000 个对象组成的 JSON 数组。');
  columns=[...new Set(data.flatMap(r=>Object.keys(r)))];
  if(columns.length>32)throw Error('请先选择最多 32 列');
  rows=data.map(r=>columns.map(k=>{
   const v=Object.hasOwn(r,k)?r[k]:null;
   if(v!==null&&typeof v==='object'||typeof v==='number'&&(!Number.isFinite(v)||Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error('请展开嵌套字段，长编号请保存为字符串。');
   return v==null?'':String(v);
  }));
 }else{
  const sep=format==='tsv'||s.split('\n',1)[0].includes('\t')?'\t':',';
  const all=[];let row=[],cell='',quoted=false,end=false;
  for(let i=0;i<=s.length;i++){
   const c=i<s.length?s[i]:'\n';
   if(quoted){
    if(c==='"'&&s[i+1]==='"'){cell+='"';i++;}
    else if(c==='"'){quoted=false;end=true;}
    else cell+=c;
   }else if(c===sep||c==='\n'){
    row.push(cell);cell='';end=false;
    if(row.length>32||all.length>1000)throw Error('每个区块最多 32 列、1000 行。');
    if(c==='\n'){if(row.length>1||row[0].trim())all.push(row);row=[];}
   }else if(c==='"'&&!end&&!cell)quoted=true;
   else if(end||c==='"')throw Error('请检查 CSV 中的引号。');
   else cell+=c;
  }
  if(quoted)throw Error('CSV 中有未闭合的引号。');
  columns=all.shift()?.map(k=>k.trim());rows=all;
 }
 if(!columns?.length||columns.some(k=>!/^[\p{L}\p{N}_()（）% .-]{1,48}$/u.test(k)||!k.trim()||k.trim()!==k||['__proto__','constructor','prototype'].includes(k))||new Set(columns).size!==columns.length)throw Error('首行需要 1 至 32 个不同的列名，请移除多余空格。');
 if(columns.some(k=>forbidden.test(k)))throw Error('请先移除联系方式、证件和凭据列，只导入必要的业务字段。');
 for(const [index,r] of rows.entries()){
  if(r.length!==columns.length||r.some(v=>Array.from(v).length>512||forbidden.test(v)))throw Error('第 '+(index+1)+' 行列数不符、内容太长或存在敏感标记。');
 }
 if(new TextEncoder().encode(JSON.stringify(rows)).length>524288)throw Error('数据超过 512 KiB，请汇总后导入。');
 return {columns,rows};
}
export function numeric(v){
 const s=String(v??'').trim();
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s))return null;
 const n=Number(s);return Number.isFinite(n)&&Math.abs(n)<=1e16?n:null;
}
export function linkedValues(w,project){
 const b=w.binding,m=project.widgets.find(row=>row.id===b.widget_id)?.module;
 const empty={value:null,unit:w.unit||'',labels:[],series:[]};if(!m)return empty;
 const col=m.columns.indexOf(b.field),label=m.columns.indexOf(b.label),rows=m.rows||[];
 const values=rows.map(r=>numeric(r[col])),nums=values.filter(n=>n!==null);
 const sum=nums.reduce((a,b)=>a+b,0);
 const value=b.reduce==='count'?rows.length:b.reduce==='last'?values.at(-1)??null:
  !nums.length?null:b.reduce==='avg'?sum/nums.length:sum;
 const pairs=rows.map((r,i)=>[values[i],label>=0?r[label]:String(i+1)]).filter(([v])=>v!==null).slice(-120);
 return {...empty,value,series:pairs.map(r=>r[0]),labels:pairs.map(r=>r[1]),skipped:rows.length-nums.length};
}
