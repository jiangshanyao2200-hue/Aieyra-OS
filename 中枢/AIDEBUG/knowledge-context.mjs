// AI-CHAIN: hub.knowledge -> hub.growth | Decisions are references, never runtime traffic or verification receipts. | center | center.growth
export const recentPath='共识/09-近期需求与开发共识.md';
export const recentId='kb:'+recentPath;
const hub='code:中枢/AIDEBUG/',program='code:核心/OS/Program/';
const link=program+'official/link/product/office/web/';
// A heading is the join key, not its position. Never turn Markdown text,
// a guessed file name or an inferred prompt topic into a navigation target.
const routes=new Map([
 ['M08 生长连线只表达真实工作',['生长动画 生长链路 工位动效 生长连线', 'hub.growth',hub+'growth.mjs',hub+'growth-motion.mjs',hub+'growth.css']],
 ['M08 参与用户、工位归属与文件范围',['归属 匿名工位 文件范围 登记范围','hub.growth',hub+'growth-review.mjs',hub+'growth-layout.mjs']],
 ['M10 Link 连线效果与工位排列',['Link连线 互动线 避障 实时沟通','link.canvas',link+'station-map.mjs',link+'delivery-activity.mjs',link+'station-speech.mjs',link+'link.mjs']],
 ['M10 被动协作、文件冲突与报工',['Link报工 收件箱 工作范围','link.presence','link.feed',link+'collaboration-inbox.mjs']],
 ['M10 共创接入与源码待审',['工位接入 共创成员 源码送审','link.entry',link+'growth-office.mjs']],
 ['M08 M10 官网议程、贡献榜与累计投入',['官网同步 议程公开','link.sharing','hub.cultivation','code:中枢/Core/tools/os-growth-sync.mjs']],
 ['M08 中枢只读观察与知识检索',['开发共识 提示词收集 原话收录','hub.knowledge',hub+'knowledge-links.mjs',hub+'knowledge-collect.mjs',hub+'knowledge-context.mjs']],
 ['M08 界面与动效、功能素材分区',['动效样件 素材库','hub.library','hub.functions',hub+'motion-samples.mjs']],
 ['M08 M10 画布缩放、拖动与性能',['缩放性能 拖动性能','hub.map',hub+'map.mjs',hub+'neural-renderer.mjs']],
 ['M01 M08 运行中接续与日常验收',['实窗回放 热更新','hub.live','hub.replays']],
 ['M02 M06 顶栏、选模与启动',['模型选择 启动入口','topbar.order','api.models']],
 ['M04 M05 联系人编辑、提示词历史与模板',['新建智能体 联系人编辑 提示词历史','contacts.editor']],
 ['M03 M04 群聊、共创成员与独立聊天层',['群成员 群聊 聊天遮罩','contacts.groups',program+'contacts/growth-room.mjs']],
 ['M05 个人背景与程序外观',['个人设置 背景模糊','settings.look','desktop.theme']],
 ['M09 Coding 观察画布与工具回执',['代码地图 工具回执','code.canvas','code.activity',program+'code/project-map.mjs']],
 ['M09 Workspace 角色库与画布操作',['工作区画布 角色库','workspace.canvas']],
 ['M09 Iris 续画、引用与生成结果',['续画 参考图','workspace.artist','workspace.original']],
 ['M11 浏览器多页观察与接管',['多页观察 浏览器接管','browser.surface']]
]);
const plain=value=>value?.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[\x60*]/g,'').trim();
export function reviewedTopics(text){
 const items=[],seen=new Set(),duplicate=new Set();
 for(const part of String(text||'').replaceAll('\r','').split(/^## /m).slice(1)){
  const [title,...lines]=part.split('\n'),route=routes.get(title);
  if(!route)continue;
  if(seen.has(title))duplicate.add(title);
  seen.add(title);
  const body=lines.join('\n').trim();
  const summary=plain(body.split('\n\n')[0]);
  const source=plain(body.match(/^\*\*出处\*\*\s*(.+)$/m)?.[1]);
  const check=plain(body.match(/^\*\*复核\*\*\s*(.+)$/m)?.[1]);
  if(!summary||!source||!check||body.length>3000)continue;
  const [aliases,...targets]=route;
  items.push({title,summary,source,check,targets,aliases:aliases.split(' ')});
 }
 return items.filter(t=>!duplicate.has(t.title));
}
const normalized=text=>text.normalize('NFKC').toLowerCase().trim();
export function topicScore(topic,query){
 const q=normalized(query);
 if(!q)return 0;
 const words=[topic.title,...topic.aliases].map(normalized);
 if(words.includes(q))return 3;
 const title=words.join(' '),full=title+' '+normalized(topic.summary);
 const tokens=q.split(/\s+/);
 return tokens.every(t=>title.includes(t))?2:tokens.every(t=>full.includes(t))?1:0;
}
export function selectTopic(topics,query){
 let score=0,match=null;
 for(const topic of topics){
  const current=topicScore(topic,query);
  if(current>score){score=current;match=topic;}
 }
 return match;
}

// One shared index per actual directory. A new map, changed document or
// sign-in cannot reuse a preceding directory's targets.
const contexts=new WeakMap();
export function connectKnowledge(index,content){
 const row=index?.byId?.get(recentId);
 if(row?.data?.docPath!==recentPath||row.data.kind!=='kb-doc')return [];
 const byTarget=new Map(),topics=reviewedTopics(content);
 for(const topic of topics){
  topic.targets=topic.targets.filter(id=>{
   const target=index.byId.get(id);
   return !!target&&(!id.startsWith('code:')||target.data?.path===id.slice(5));
  });
  for(const id of topic.targets){
   if(!byTarget.has(id))byTarget.set(id,[]);
   byTarget.get(id).push(topic);
  }
 }
 contexts.set(row.data,byTarget);
 index.topics=topics;
 index.related=id=>byTarget.get(id)||[];
 index.onKnowledge?.();
 return topics;
}
export function boardTopics(nodes,id){
 return contexts.get(nodes.get(recentId))?.get(id)||[];
}

export function renderDecision(doc,host,topic){
 const box=doc.createElement('section');
 box.className='hg-decision';
 const add=(tag,content)=>{
  const child=doc.createElement(tag);child.textContent=content;box.append(child);
 };
 add('strong',topic.title.replace(/^(?:M\d+ )+/,''));
 add('p',topic.summary);
 add('small',topic.source);
 host.append(box);
 return box;
}
