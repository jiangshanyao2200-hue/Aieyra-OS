// AI-NODE: os.terminal.specs | 内置 CLI 补全规范库（Inshellisense/Fig 风格） | workspace.computer | workspace.computer
// Pure ESM specification database + fuzzy matcher for common developer/system CLIs.
// Zero network or external runtime dependency.

const f=(name,detail,takesValue=false)=>({name,detail,takesValue});
const sub=(name,detail,flags=[])=>({name,detail,flags});

export const CLI_SPECS={
 git:{
  detail:'分布式版本控制系统',
  subs:[
   sub('status','查看工作区与暂存区状态',[f('-s','简洁格式'),f('-b','显示分支信息'),f('--ignored','显示忽略文件')]),
   sub('diff','查看变更差异',[f('--staged','查看暂存区差异'),f('--stat','仅显示统计'),f('--name-only','仅显示文件名')]),
   sub('add','添加文件到暂存区',[f('-A','暂存所有变动'),f('-p','交互逐块暂存'),f('-u','仅暂存已跟踪文件')]),
   sub('commit','提交暂存区变更',[f('-m','提交说明',true),f('--amend','修正上一次提交'),f('--no-verify','跳过提交钩子')]),
   sub('switch','切换或新建分支',[f('-c','创建并切换新分支',true),f('-d','分离头指针')]),
   sub('checkout','检出分支或恢复文件',[f('-b','创建并检出分支',true)]),
   sub('branch','管理本地与远程分支',[f('-a','列出全部分支'),f('-d','安全删除分支',true),f('-D','强制删除分支',true),f('-vv','查看上游追踪')]),
   sub('pull','拉取并合并远程分支',[f('--rebase','使用变基方式合并'),f('--ff-only','仅允许快进')]),
   sub('push','推送本地分支到远程',[f('-u','绑定上游分支'),f('--force-with-lease','安全强推'),f('--tags','推送标签')]),
   sub('fetch','拉取远程更新不合并',[f('--all','拉取全部远程'),f('--prune','清理已删除远程分支')]),
   sub('log','查看提交历史',[f('--oneline','单行摘要'),f('--graph','ASCII 分支图'),f('-n','限制条数',true),f('--stat','显示修改统计')]),
   sub('stash','暂存当前未提交改动',[f('push','压入新暂存'),f('pop','恢复并删除最近暂存'),f('list','列出暂存栈'),f('apply','恢复但保留暂存')]),
   sub('merge','合并目标分支',[f('--no-ff','保留合并提交'),f('--abort','中止合并')]),
   sub('rebase','变基重写提交历史',[f('-i','交互式变基'),f('--continue','继续变基'),f('--abort','中止变基')]),
   sub('reset','重置 HEAD 与索引',[f('--soft','保留工作区与暂存区'),f('--mixed','保留工作区'),f('--hard','清空所有未提交改动')]),
   sub('restore','恢复工作树文件',[f('--staged','移出暂存区')]),
   sub('worktree','管理多工作树',[f('list','列出工作树'),f('add','新增工作树'),f('remove','移除工作树')]),
   sub('clone','克隆远程仓库',[f('--depth','浅克隆深度',true)]),
   sub('clean','清理未跟踪文件',[f('-fd','删除未跟踪文件与目录'),f('-n','预演清理')]),
  ],
  flags:[f('--version','显示 Git 版本'),f('-C','在指定目录运行',true),f('--help','显示帮助')],
 },
 npm:{
  detail:'Node.js 包管理器',
  subs:[
   sub('run','执行 package.json 脚本'),
   sub('install','安装依赖',[f('-D','安装为开发依赖'),f('-g','全局安装'),f('--legacy-peer-deps','忽略 peer 冲突')]),
   sub('ci','严格按锁文件干净安装'),
   sub('test','运行测试脚本'),
   sub('update','更新依赖包'),
   sub('uninstall','卸载依赖包'),
   sub('audit','扫描安全漏洞',[f('fix','尝试自动修复')]),
   sub('outdated','检查过时依赖'),
  ],
  flags:[f('-v','显示版本'),f('--prefix','指定工作目录',true)],
 },
 pnpm:{
  detail:'高性能磁盘去重包管理器',
  subs:[
   sub('run','执行项目脚本'),sub('install','安装依赖'),sub('add','添加依赖',[f('-D','开发依赖'),f('-w','安装到根工作区')]),
   sub('remove','移除依赖'),sub('test','运行测试'),sub('build','构建项目'),sub('dev','启动开发服务'),sub('dlx','临时运行包命令'),
  ],
  flags:[f('--filter','筛选工作区包',true),f('-r','递归所有子包')],
 },
 node:{
  detail:'Node.js JavaScript 运行时',
  subs:[],
  flags:[f('--test','运行内置测试运行器'),f('--watch','监听文件变更重载'),f('-e','执行内联代码',true),f('--input-type=module','按 ESM 执行输入'),f('--check','仅做语法检查'),f('-v','显示版本')],
 },
 go:{
  detail:'Go 语言工具链',
  subs:[
   sub('test','运行单元测试',[f('-v','详细输出'),f('-count=1','禁用测试缓存'),f('-race','开启竞态检测'),f('-run','按正则筛选用例',true),f('-mod=readonly','只读模块模式')]),
   sub('build','编译二进制',[f('-o','输出路径',true),f('-trimpath','去除本机路径'),f('-ldflags','链接器参数',true),f('-mod=readonly','只读模块模式')]),
   sub('vet','静态代码诊断',[f('-mod=readonly','只读模块模式')]),
   sub('run','编译并直接运行'),
   sub('mod','管理 go.mod',[f('tidy','整理依赖'),f('download','下载模块'),f('verify','校验依赖')]),
   sub('env','查看 Go 环境变量'),
   sub('fmt','格式化 Go 代码'),
   sub('list','列出包或模块信息'),
  ],
  flags:[f('version','查看 Go 版本')],
 },
 docker:{
  detail:'容器运行与构建引擎',
  subs:[
   sub('ps','查看运行中容器',[f('-a','包含已停止容器'),f('-q','仅输出容器 ID')]),
   sub('images','查看本地镜像'),
   sub('logs','查看容器日志',[f('-f','持续跟踪'),f('--tail','最后 N 行',true)]),
   sub('exec','在运行中容器内执行命令',[f('-it','交互终端模式')]),
   sub('run','创建并运行容器',[f('-it','交互终端'),f('--rm','退出自动删除'),f('-d','后台运行'),f('-p','端口映射',true),f('-v','卷挂载',true)]),
   sub('compose','多容器编排',[f('up','启动服务'),f('down','停止并清理'),f('logs','查看日志'),f('ps','查看状态')]),
   sub('build','构建镜像',[f('-t','镜像标签',true),f('--no-cache','禁用缓存')]),
   sub('stop','停止容器'),sub('rm','删除容器',[f('-f','强制删除')]),sub('stats','实时资源监控'),
  ],
  flags:[f('--version','显示版本')],
 },
 wsl:{
  detail:'Windows Subsystem for Linux',
  subs:[],
  flags:[
   f('-l','列出已安装发行版'),f('-v','显示详细状态与 WSL 版本'),f('-q','仅输出发行版名称'),
   f('-d','进入指定发行版',true),f('--cd','启动并切换目录',true),
   f('--status','查看 WSL 系统状态'),f('--shutdown','关闭全部 WSL 实例'),
   f('--terminate','终止指定发行版',true),f('--update','更新 WSL 内核'),
  ],
 },
 python:{
  detail:'Python 解释器',
  subs:[],
  flags:[f('-m','以模块运行',true),f('-c','执行内联脚本',true),f('-B','不生成 .pyc'),f('--version','显示版本')],
 },
 pip:{
  detail:'Python 包管理工具',
  subs:[sub('install','安装包',[f('-r','从需求文件安装',true),f('-U','升级到最新'),f('-e','可编辑安装')]),sub('list','列出已安装包'),sub('freeze','导出依赖清单'),sub('uninstall','卸载包')],
  flags:[f('--version','显示版本')],
 },
 rg:{
  detail:'Ripgrep 极速文本搜索',
  subs:[],
  flags:[f('-i','忽略大小写'),f('-n','显示行号'),f('-l','仅输出匹配文件名'),f('-g','按 glob 过滤文件',true),f('--hidden','搜索隐藏文件'),f('-F','按字面字符串搜索')],
 },
 curl:{
  detail:'命令行 HTTP/网络传输工具',
  subs:[],
  flags:[f('-X','请求方法',true),f('-H','请求头',true),f('-d','请求体数据',true),f('-i','包含响应头'),f('-s','静默模式'),f('-L','跟随重定向'),f('-o','保存到文件',true)],
 },
 ssh:{
  detail:'安全远程终端连接',
  subs:[],
  flags:[f('-p','指定端口',true),f('-i','私钥文件',true),f('-L','本地端口转发',true),f('-N','不执行远程命令')],
 },
 winget:{
  detail:'Windows 官方包管理器',
  subs:[sub('search','搜索软件包'),sub('install','安装软件包'),sub('upgrade','升级软件包',[f('--all','升级全部')]),sub('list','列出已安装软件'),sub('uninstall','卸载软件')],
  flags:[f('--exact','精确匹配 ID')],
 },
 cargo:{
  detail:'Rust 构建与包管理工具',
  subs:[sub('run','编译并运行'),sub('build','构建',[f('--release','发布优化构建')]),sub('test','运行测试'),sub('check','快速类型检查'),sub('clippy','代码规范检查'),sub('fmt','格式化代码')],
  flags:[f('--version','显示版本')],
 },
 pwsh:{
  detail:'PowerShell 7 跨平台命令行',
  subs:[],
  flags:[f('-NoLogo','隐藏启动标语'),f('-NoProfile','跳过配置文件'),f('-Command','执行命令',true),f('-File','执行脚本文件',true)],
 },
 'aieyra-link':{
  detail:'Aieyra Link 本地协同办公室 CLI',
  subs:[
   sub('join','接入项目办公室工位'),sub('status','查看办公室在线成员与占区'),
   sub('claim','申请编辑文件范围'),sub('finish','提交完成并释放占区'),
   sub('inbox','查看或读取收件箱'),sub('ack','确认已读消息'),
   sub('send','向成员发送站内消息'),sub('work-report','回报当前工作状态'),sub('doctor','运行工位自检'),
  ],
  flags:[f('--project','项目名',true),f('--office-profile','办公室配置目录',true)],
 },
 cd:{detail:'切换当前工作目录',subs:[],flags:[]},
 ls:{detail:'列出目录内容',subs:[],flags:[f('-la','显示全部含隐藏与详情')]},
 dir:{detail:'列出当前目录文件',subs:[],flags:[]},
 clear:{detail:'清空终端屏幕',subs:[],flags:[]},
 cls:{detail:'清空终端屏幕',subs:[],flags:[]},
 exit:{detail:'退出当前终端会话',subs:[],flags:[]},
};

export function tokenizeCommandLine(line){
 const text=String(line||'');
 const endsWithSpace=/[\s]$/.test(text);
 const tokens=[];
 let cur='',quote='';
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quote){
   if(ch===quote)quote='';
   else cur+=ch;
  }else if(ch==='"'||ch==="'"){
   quote=ch;
  }else if(/\s/.test(ch)){
   if(cur){tokens.push(cur);cur='';}
  }else{
   cur+=ch;
  }
 }
 if(cur)tokens.push(cur);
 const activeToken=endsWithSpace?'':(tokens.at(-1)||'');
 const cmd=(tokens[0]||'').toLowerCase().replace(/\.(exe|cmd|bat)$/,'');
 return {tokens,endsWithSpace,activeToken,cmd};
}

function fuzzyScore(candidate,query){
 if(!query)return 100;
 const c=candidate.toLowerCase(),q=query.toLowerCase();
 if(c===q)return 0; // exact match already typed — no need to clutter
 if(c.startsWith(q))return 300-(c.length-q.length);
 const idx=c.indexOf(q);
 if(idx>=0)return 180-idx*4-(c.length-q.length);
 let qi=0,gaps=0;
 for(let ci=0;ci<c.length&&qi<q.length;ci++){
  if(c[ci]===q[qi])qi++;
  else gaps++;
 }
 return qi===q.length?Math.max(10,100-gaps*3):-1;
}

export function matchSpecCompletions(line,history=[]){
 const raw=String(line||'').trimStart();
 if(!raw)return [];
 const {tokens,endsWithSpace,activeToken,cmd}=tokenizeCommandLine(raw);
 const out=[],seen=new Set();
 const push=(label,insert,detail,kind,score)=>{
  const key=kind+':'+insert;
  if(seen.has(key)||score<=0)return;
  seen.add(key);
  out.push({label,insert,detail,kind,score});
 };

 // 1. Session history matching full line prefix (most natural for repeat commands)
 if(raw.length>=2&&history.length){
  const lowRaw=raw.toLowerCase();
  for(let i=history.length-1;i>=0;i--){
   const h=history[i];
   if(!h||h===raw)continue;
   if(h.toLowerCase().startsWith(lowRaw)){
    push(h,h,'最近执行','history',420+i);
    if(out.length>=3)break;
   }
  }
 }

 // 2. First token: top-level command completion
 if(tokens.length===1&&!endsWithSpace){
  for(const [name,spec] of Object.entries(CLI_SPECS)){
   const s=fuzzyScore(name,activeToken);
   if(s>0)push(name,name,spec.detail,'cmd',s+20);
  }
  out.sort((a,b)=>b.score-a.score);
  return out.slice(0,10);
 }

 // 3. Subcommand & flag completion for known commands
 const spec=CLI_SPECS[cmd];
 if(spec){
  const second=tokens[1]||'';
  const matchedSub=spec.subs?.find(s=>s.name===second);
  const wantFlag=activeToken.startsWith('-');
  if(!matchedSub&&(tokens.length===1&&endsWithSpace||tokens.length===2&&!endsWithSpace)){
   if(!wantFlag){
    for(const s of spec.subs||[]){
     const sc=fuzzyScore(s.name,activeToken);
     if(sc>0)push(s.name,s.name,s.detail,'sub',sc+40);
    }
   }
   for(const fl of spec.flags||[]){
    if(!wantFlag&&!endsWithSpace&&activeToken)continue;
    const sc=fuzzyScore(fl.name,activeToken);
    if(sc>0)push(fl.name,fl.name,fl.detail,'flag',sc+(wantFlag?30:0));
   }
  }else{
   const flagPool=[...(matchedSub?.flags||[]),...(spec.flags||[])];
   if(wantFlag||endsWithSpace){
    for(const fl of flagPool){
     if(tokens.includes(fl.name))continue;
     const sc=fuzzyScore(fl.name,activeToken);
     if(sc>0)push(fl.name,fl.name,fl.detail,'flag',sc+(wantFlag?35:0));
    }
   }
  }
 }

 out.sort((a,b)=>b.score-a.score);
 return out.slice(0,10);
}

// Compute safe terminal keystrokes to apply a chosen suggestion.
export function computeCompletionEdit(line,item){
 if(!item)return {backspaces:0,append:''};
 const raw=String(line||'').trimStart();
 if(item.kind==='history'){
  if(item.insert.startsWith(raw))return {backspaces:0,append:item.insert.slice(raw.length)};
  return {backspaces:raw.length,append:item.insert};
 }
 const {activeToken}=tokenizeCommandLine(raw);
 const suffix=item.kind==='dir'?'':item.kind==='flag'||item.kind==='cmd'||item.kind==='sub'?' ':'';
 if(!activeToken)return {backspaces:0,append:item.insert+suffix};
 if(item.insert.startsWith(activeToken)){
  return {backspaces:0,append:item.insert.slice(activeToken.length)+suffix};
 }
 return {backspaces:activeToken.length,append:item.insert+suffix};
}
