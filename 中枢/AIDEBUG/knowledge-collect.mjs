// Local audit only. Read one maintained plan as data. No conversation,
// prompt store, tool execution, network access or product publication.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {reviewedTopics,recentPath as guide} from './knowledge-context.mjs';

const source='文档/基建计划.md';
const root=fileURLToPath(new URL('../../',import.meta.url));
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const normalized=s=>s.normalize('NFC').trim().replace(/[ \t　]+/gu,' ');

// Stable destinations in the reviewed handbook. A match is a suggestion
// for the reviewer, never proof of a decision or its implementation.
const topics=[
 ['M08 生长连线只表达真实工作',/生长.{0,40}(蔓延|光流|动画|连线|动效)|生长链路/],
 ['M08 参与用户、工位归属与文件范围',/工位归属|用户.{0,28}工位|文件范围|实际文件|生长.{0,48}(工位|用户|文件|参与)/],
 ['M10 Link 连线效果与工位排列',/link.{0,42}(连线|并排|排列|左右|布局|工位排序)|工位.{0,36}(排列|并排|并列|连线)|共创区.{0,16}缩放|重复项目领导/iu],
 ['M10 被动协作、文件冲突与报工',/被动协作|收件箱|文件冲突|上报|报工|汇报议程|认领|实时(交流|沟通|消息)|工位.{0,35}(检查|静止|暂离|清理|领导)|(?:静止|暂离|联测|领导)工位|工位情况|跨工位|检查.{0,12}工位/],
 ['M10 共创接入与源码待审',/待审|投稿|共创(账号|团队|邀请|接入)|加入.{0,12}共创|接入.{0,24}(?:link|共创)|link.{0,22}(?:接入|登录|账号|共创)|名片开关/iu],
 ['M08 M10 官网议程、贡献榜与累计投入',/官网|贡献(榜|值)|榜单|累计投入|议程同步|里程碑|网站首页/],
 ['M08 中枢只读观察与知识检索',/知识库|开发共识|中枢.{0,24}(?:观察|检索|详情|只读|区域地图)|收集.{0,12}提示词|提示词.{0,12}收集/],
 ['M08 界面与动效、功能素材分区',/素材库|基建库|双库|功能基建|界面基建|做成基建|基建任务|ui.{0,8}(?:基建|功能)|纳入基建/iu],
 ['M08 M10 画布缩放、拖动与性能',/缩放|放大缩小|拖动性能|画布性能|卡顿|长帧|占用资源|性能优化/],
 ['M01 M08 运行中接续与日常验收',/质量复核|接续|接替|接手|日常验收|实测|复验|返工|备份项目|真实验收|任务完成理解/],
 ['M02 M06 顶栏、选模与启动',/顶栏|启动|选模|模型选择|选择模型|模型入口|模型下拉|当前模型|头像.{0,10}全局/],
 ['M04 M05 联系人编辑、提示词历史与模板',/联系人|新建智能体|编辑资料|提示词.{0,22}(历史|模板|编辑|分区)|模板.{0,20}提示词/],
 ['M03 M04 群聊、共创成员与独立聊天层',/群聊|聊天层|聊天遮罩|聊天.{0,12}模糊|共创名片|共创成员.{0,10}群/],
 ['M05 个人背景与程序外观',/个人.{0,6}(?:背景|设置|外观)|壁纸|外观设置|程序外观|背景模糊|深色模式/],
 ['M09 Coding 观察画布与工具回执',/\b(?:coding|code|ide)\b|编程画布|工具回执|编辑器/iu],
 ['M09 Workspace 角色库与画布操作',/workspace|工作区|侧边栏|侧栏宽度|角色库|画布模板|画布操作/iu],
 ['M09 Iris 续画、引用与生成结果',/\biris\b|绘图|生图|续画|出图|生成图|生成任务|图片用量|图片引用|引用归属/iu],
 ['M11 浏览器多页观察与接管',/浏览器|\bnavi\b|多页观察/iu],
];
const modules=[
 ['M01',/matrix|内核|持久化|存储|数据迁移/iu],['M02',/桌面|导航|顶栏/],
 ['M03',/\beyra\b|历史搜索/iu],['M04',/群聊|联系人|通讯录/],['M05',/设置|外观|光圈|动效/],
 ['M06',/模型|api\b|服务商|用量|账本|token/iu],['M07',/免疫|系统通知|运行状态|故障告警/],
 ['M08',/中枢|aidebug|知识库|生长|共识|基建/iu],['M09',/workspace|iris|绘图|编程|coding/iu],
 ['M10',/link|共创|工位|协作|接入/iu],['M11',/浏览器|\bnavi\b/iu],['M12',/运营画布|\borin\b/iu]
];
function classify(text,section){
 const flags=[];
 const hits=(rules,s)=>rules.filter(([,re])=>re.test(s)).map(([name])=>name);
 const direct=hits(topics,text);
 const hints=direct.length?direct:hits(topics,section);
 if(!direct.length)flags.push(hints.length?'section-only':'no-topic');
 if(/^(?:继续|好的[，, ]*(?:继续|开始)|明白[，, ]|是的[，, ]|再来|可以吧|为什么会停)|^.{1,8}$/u.test(text))flags.push('context');
 if(/取代|修订|此前|前面提到|曾经|取消|改口|改成|之前|不再|换回去/.test(text))flags.push('check-revision');
 if(hints.length>1)flags.push('multiple-topics');
 const codes=new Set(hits(modules,text));
 for(const t of hints)for(const id of t.match(/\bM\d\d\b/g)||[])codes.add(id);
 if(!codes.size)for(const id of hits(modules,section))codes.add(id);
 return {modules:[...codes].sort(),topics:hints,flags};
}
function validDate(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const time=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===date;
}
function identify(raw,from,to){
 const m=/^(?:(\d{4})(?:-|\s*年\s*))?(\d{1,2})(?:-|\s*月\s*)(\d{1,2})(?:\s*日)?(?!\d)/u.exec(raw);
 if(!m)return;
 const inferred=!m[1];
 if(inferred&&from.slice(0,4)!==to.slice(0,4))return;
 const date=[m[1]||from.slice(0,4),m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-');
 if(!validDate(date)||date<from||date>to)return;
 const rest=raw.slice(m[0].length).trim();
 const section=rest.replace(/^(?:深夜|晚间|上午|下午|\d{1,2}:\d{2})?\s*[·｜|—:：-]\s*/u,'')||date;
 return {date,section,inferred};
}

const nonUser=/^(?:\[?(?:system|tool|assistant|developer|agent|codex|agy|link|系统|工具|工位|助手|代理)(?:消息|通知|提示|回执|返回|输出|回复|转发|代转|报告|联络)?\]?\s*[:：]|【(?:系统|工具|工位|通知|转发|助手|回执)[^】]*】|\[(?:系统|工具|工位|通知|转发|助手|回执)[^\]]*\]|(?:执行结果|验收结果|实测结论|实施记录|技术假设|工程判断|编译结果|阶段结论|背景说明|用户摘要|转述|代转|非原话)\s*[:：]|<\/?(?:system|tool|assistant|developer|environment_context|agent_notification)\b|(?:message type|task name|sender|payload)\s*:)/iu;
const fence=/^ {0,3}(`{3,}|~{3,})/;
const quote=/^ {0,3}>\s*(.*)$/;

// One non-empty quoted source line is one candidate. Independent messages
// can touch with no blank line. Keep all locations even for exact duplicates.
export function parseKnowledge(text,{from,to}={}){
 if(!validDate(from)||!validDate(to)||from>to)throw Error('请提供有效的起止日期 YYYY-MM-DD，结束日不得早于开始日');
 const byDate={},sections=[],items=[],excluded=[],seen=new Map(),ids=new Map(),prefixes=new Map();
 const stats={sections:0,quoteLines:0,candidates:0,unique:0,duplicates:0,ambiguous:0,excluded:0,byDate};
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
 let current,block,subsection='',lastQuoted=0,noticeLine=0;
 for(let i=0;i<lines.length;i++){
  const raw=lines[i],line=i+1;
  const mark=quote.exec(raw),part=mark?mark[1].trim():raw;
  const opener=fence.exec(part);
  if(block?.quoted&&!mark)block=null;
  const inside=!!block||!!opener;
  if(block){
   if(opener&&opener[1][0]===block.char&&opener[1].length>=block.length&&!part.slice(opener[0].length).trim())block=null;
  }else if(opener)block={char:opener[1][0],length:opener[1].length,quoted:!!mark};
  if(!inside){
   const heading=/^ {0,3}(#{1,6})\s+(.+?)\s*$/.exec(raw);
   if(heading){
    if(heading[1].length<=2){
     current=heading[1].length===2&&identify(heading[2],from,to);
     subsection='';
     if(current){
      current.sectionLine=line;
      sections.push({date:current.date,section:current.section,sectionLine:line});
      const bucket=byDate[current.date]??={sections:0,quoteLines:0,candidates:0,excluded:0,ambiguous:0};
      stats.sections++;bucket.sections++;
     }
    }else subsection=heading[2];
    continue;
   }
  }
  if(!current||!mark||!part)continue;
  const {date,section,sectionLine,inferred}=current,bucket=byDate[date];
  stats.quoteLines++;bucket.quoteLines++;
  const userLabel=/^(?:用户原话|用户原文|用户|user)\s*[:：]\s*/iu;
  const plain=normalized(part.replace(userLabel,''));
  // Continuation lines in a quoted tool or agent notification belong to
  // that envelope until an explicit user label or a blank separator.
  const notice=nonUser.test(part)||noticeLine===line-1&&!userLabel.test(part);
  const reason=inside?'code':part.startsWith('>')?'nested-quote':notice||!plain?'non-user':
   /^(?:验收结果|工具输出|通知记录|执行日志|实施与验收|非用户原话|工位反馈)/u.test(subsection)?'non-user-section':'';
  if(reason){
   if(reason==='non-user')noticeLine=line;
   excluded.push({date,line,endLine:line,reason});stats.excluded++;bucket.excluded++;continue;
  }
  const fingerprint=sha(plain);
  const base=sha(JSON.stringify([date,section,fingerprint])).slice(0,20);
  const ordinal=(ids.get(base)||0)+1;
  ids.set(base,ordinal);
  const id=base+(ordinal===1?'':'-'+ordinal);
  const {modules,topics,flags}=classify(plain,section);
  if(inferred)flags.push('inferred-year');
  if(lastQuoted===line-1||quote.exec(lines[i+1]||'')?.[1].trim())flags.push('adjacent');
  lastQuoted=line;
  const duplicateOf=seen.get(fingerprint);
  if(duplicateOf){flags.push('duplicate');stats.duplicates++;}
  else{
   seen.set(fingerprint,id);
   // Distinct follow-ups with long identical openings are not duplicates.
   if(plain.length>=64){
    const prefix=plain.slice(0,64);
    if(prefixes.has(prefix))flags.push('shared-prefix');
    else prefixes.set(prefix,id);
   }
  }
  const review=flags.length?'ambiguous':'candidate';
  if(flags.length){stats.ambiguous++;bucket.ambiguous++;}
  items.push({id,fingerprint,date,section,sectionLine,line,endLine:line,modules,topics,review,flags,...(duplicateOf?{duplicateOf}:{})});
  stats.candidates++;bucket.candidates++;
 }
 stats.unique=seen.size;
 return {schema:'aieyra.knowledge-audit/1',source,sourceHash:sha(text),from,to,guide,stats,sections,items,excluded};
}

export function collectKnowledge(range){
 const file=path.join(root,source);
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.nlink!==1||fs.realpathSync(file)!==path.join(fs.realpathSync(root),source))
  throw Error('仅可收录项目内的基建计划原件');
 return parseKnowledge(fs.readFileSync(file,'utf8'),range);
}

const labels={
 'section-only':'仅按节名关联','no-topic':'主题待定',context:'需看上下文',
 'check-revision':'需核对前后修订','multiple-topics':'涉及多项主题',
 'inferred-year':'年份由所选日期推断',adjacent:'相邻引用需辨别分段',duplicate:'重复引用','shared-prefix':'长段首相同，需核对补充内容',
 code:'代码块','nested-quote':'转引','non-user':'通知或非用户记录','non-user-section':'执行记录小节'
};
const cell=s=>s.replace(/[\\|*_~`[\]<>]/g,'\\$&');
// A curated source names a section. Do not promote every line in that
// section, or choose between two same-named sections by title alone.
export function traceSources(audit,handbook){
 const sources=new Map();
 for(const item of audit.sections){
  if(!sources.has(item.section))sources.set(item.section,new Set());
  sources.get(item.section).add(item.sectionLine);
 }
 return reviewedTopics(handbook).map(({title,source})=>({
  title,sections:[...source.matchAll(/《([^》]+)》/gu)].map(([,name])=>{
   const lines=[...(sources.get(name)||[])];
   return {name,lines,state:lines.length===1?'found':lines.length?'ambiguous':'absent'};
  })
 }));
}
export function auditMarkdown(audit){
 const {stats:s}=audit;
 const lines=['# 近期需求候选索引','',
  '日期范围 '+audit.from+' 至 '+audit.to+'。仅供本地核对，所有主题都是候选，未确认任何新决策。',
  '原话保留在 `'+audit.source+'`。按原始行号回查，计划发生变化后按节名和指纹重新定位。',
  '计划 SHA-256 `'+audit.sourceHash+'`。相关共识手册为 `'+audit.guide+'`。','',
  '共 '+s.sections+' 节，'+s.quoteLines+' 行非空引用。收录 '+s.candidates+' 行，去重后 '+s.unique+
  ' 条，待辨 '+s.ambiguous+' 行，排除 '+s.excluded+' 行。相邻非空引用逐行保留，重复项保留全部出处。',''];
 if(audit.references?.length){
  lines.push('## 现行决定与计划章节','','节名指向原计划的小节起始行。逐条引用是否适用仍按后续修订判断。','');
  for(const item of audit.references)lines.push('- **'+cell(item.title)+'**　'+item.sections.map(r=>
    cell(r.name)+'（'+(r.state==='found'?'第 '+r.lines[0]+' 行':r.state==='ambiguous'?'重名待核':'所选范围未找到')+'）').join('、'));
  lines.push('');
 }
 for(const date of Object.keys(s.byDate).sort().reverse()){
  lines.push('## '+date,'','| 原行 | 章节 | 模块 | 共识主题候选 | 复核 | 指纹前缀 |',
   '| --- | --- | --- | --- | --- | --- |');
  for(const r of audit.items)if(r.date===date){
   lines.push('| '+[r.line,cell(r.section),r.modules.join('、')||'待定',r.topics.join(' / ')||'待定',
    r.flags.map(f=>labels[f]).join('、')||'候选',r.fingerprint.slice(0,16)].join(' | ')+' |');
  }
  for(const r of audit.excluded)if(r.date===date)lines.push('| '+r.line+' | 排除 |  |  | '+labels[r.reason]+' |  |');
  lines.push('');
 }
 return lines.join('\n');
}

function main(args){
 const params={};
 for(let i=0;i<args.length;i+=2){
  const key=args[i].slice(2);
  if(!['--from','--to','--out'].includes(args[i])||!args[i+1]||Object.hasOwn(params,key))
   throw Error('用法 node knowledge-collect.mjs --from YYYY-MM-DD --to YYYY-MM-DD --out 本地目录');
  params[key]=args[i+1];
 }
 if(!params.out||!path.isAbsolute(params.out)||/^(?:\\\\|\/\/)/.test(params.out))throw Error('请用 --out 提供本地绝对目录');
 const audit=collectKnowledge(params);
 const handbook=fs.readFileSync(new URL('知识库/'+guide,import.meta.url),'utf8');
 audit.references=traceSources(audit,handbook);
 const out=path.resolve(params.out);
 fs.mkdirSync(out,{recursive:true});
 const files=[
  ['knowledge-audit.json',JSON.stringify(audit,null,2)+'\n'],
  ['knowledge-audit.md',auditMarkdown(audit)]
 ];
 for(const [name,content] of files){
  const file=path.join(out,name);
  const old=fs.lstatSync(file,{throwIfNoEntry:false});
  if(old&&(!old.isFile()||old.nlink!==1))throw Error('仅写入普通本地索引文件');
  fs.writeFileSync(file,content,'utf8');
 }
 console.log(JSON.stringify({out,source:audit.source,sourceHash:audit.sourceHash,stats:audit.stats}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{main(process.argv.slice(2));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
