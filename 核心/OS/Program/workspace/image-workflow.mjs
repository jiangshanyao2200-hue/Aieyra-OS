// AI-CHAIN: workspace.canvas -> workspace.artist | Exact versions, explicit image inputs and reversible layout operations. | studio | studio.orders, studio.assets
import {domainId,getCard,getVersion,makeFolder,removeFromGroup,placeCopy,reference,shelve} from './scene.mjs';
import {cardAddress,mentionedCodes} from './address.mjs';
export const modes={compose:'组合改图',sheet:'拼图核验',layout:'画布核验',batch:'逐张处理'};
export const refsOf=ref=>ref?[ref,...(ref.related||[])].map(({related,...r})=>r):[];
export const refKey=r=>JSON.stringify([r.projectId,r.placementId,r.artifactId,r.versionId,r.file]);
export function bundle(refs){
  const items=refs.flatMap(refsOf);
  if(items.length>8)throw Error('每轮最多引用 8 张图片');
  if(new Set(items.map(refKey)).size!==items.length)throw Error('这张图已在引用列表中');
  return items.length>1?{...items[0],related:items.slice(1)}:items[0]||null;
}
export function referenceImage(s,r){
  const p=getCard(s,r?.placementId);
  if(!p||p.domainId!==domainId||r.projectId!==s.projectId||p.artifactId!==r.artifactId)return;
  const img=getVersion(s,p,r.versionId);
  if(img&&img.file===r.file)return img;
}
export function checkRefs(s,refs){
  if(refs.some(r=>!referenceImage(s,r)))throw Error('引用版本已移出或改变，请重新选择原图');
  return bundle(refs);
}
export function feedbackText(img){
  return [img?.grade,img?.comment].filter(Boolean).join(' · ');
}
export function removePictures(ctx,ids){
  const s=ctx.scene,removed=new Set(ids);
  const unlink=refsOf(s.reference).some(r=>removed.has(r.placementId));
  ctx.transfer?.clearCut();
  ctx.change(()=>shelve(s,ids));
  // The shared composer saves its draft under the previous reference key.
  if(unlink){
    if(ctx.artist?.bind)ctx.artist.bind(null,false);
    else s.reference=null;
  }
}
export function arrange(ctx,targets,operation){
  const s=ctx.scene;
  if(ctx.busy||ctx.gallery?.moving||ctx.artist?.moving||!targets?.length||targets.length>48||
    !['group','grid','ungroup'].includes(operation))throw Error('暂时不能整理图片');
  const cards=targets.map(t=>{
    const p=getCard(s,t.placementId);
    if(!p||p.domainId!==domainId||p.artifactId!==t.artifactId||p.activeVersionId!==t.versionId||p.x!==t.x||p.y!==t.y||
      p.containerId!==t.containerId||p.domainId!==t.domainId)throw Error('原图、版本或位置已变化，未整理');
    return p;
  });
  if(new Set(cards).size!==cards.length||new Set(cards.map(p=>p.domainId||'')).size!==1)
    throw Error('请在当前画布选择不同的图片');
  const ids=cards.map(p=>p.placementId);
  ctx.change(()=>{
    if(operation==='group'){
      if(cards.length<2)throw Error('请至少选择两张图片建立容器');
      makeFolder(s,ids,'图片容器 '+(s.folders.length+1));
    }else if(operation==='grid'){
      // Use the same occupancy, reserved slots and exact version checks as a real cut.
      const rows=cards.map(p=>reference(s,p));
      const point={x:Math.min(...cards.map(p=>p.x)),y:Math.min(...cards.map(p=>p.y))};
      placeCopy(s,rows,point,true,cards[0].domainId||'');
    }else{
      for(const p of cards)removeFromGroup(s,p);
      const rows=cards.map(p=>reference(s,p));
      placeCopy(s,rows,{x:cards[0].x,y:cards[0].y},true,cards[0].domainId||'');
    }
    s.selected=ids;
  });
  return ({group:'已建立图片容器',grid:'已整理布局',ungroup:'已移出图片容器'})[operation]+'，共 '+ids.length+' 张。';
}
export function currentTargets(s,ids){
  return ids.map(id=>{const p=getCard(s,id);if(!p)throw Error('图片已移动');
    return {placementId:id,artifactId:p.artifactId,versionId:p.activeVersionId,x:p.x,y:p.y,containerId:p.containerId,domainId:p.domainId};});
}

// The same resolver is used by the editor and the desktop on the saved scene.
// A map position or a visually overlapping card never grants Iris access.
export function irisScene(s){
  const folders=s.folders.filter(f=>f.domainId===domainId);
  const groups=new Set(folders.map(f=>f.containerId));
  const placements=s.placements.filter(p=>p.domainId===domainId&&(!p.containerId||groups.has(p.containerId)));
  const ids=new Set(placements.map(p=>p.placementId));
  return {...s,folders,placements,selected:(s.selected||[]).filter(id=>ids.has(id))};
}
// Only a positive, explicit picture count or an explicit ongoing instruction
// can extend a drawing turn. Reference counts, quoted prompts and advice do not.
export function drawingRun(text){
  const words=String(text).normalize('NFKC').replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"/g,'').trim();
  if(!words||/不要|别再|别画|先别|别(?:一直|生成|生图|持续|做|出图)|不要再|暂停|停止|取消|不用|无需|不许|禁止|暂不|不需要|不想|怎么|如何|可否|能不能|能否|是否|可以吗|吗[。]?$|比如|例如|举例|示例|假如|如果|演示|考虑|打算|准备|拒绝|费用|成本|价格|多少钱|解释|可不可以|讨论|原理|耗时|说明|时长|[?？]|提示词|脚本|方案|教程|分析|讨论|故障|功能|模型|接口|支持|(?:不能|没有|无法).{0,8}(?:画|生成)|\b(?:why|how|could|can you|don't|do not|without)\b/i.test(words))return;
  const m=words.match(/(?:生成|出图|生图|绘制|画出|画|创作|制作|来|做|出|给我)(?:一组|一批|共|总共|不同的|全新的|图片|图|海报|插画)?\s*([一二两三四五六七八九十\d]+)\s*[张幅](?!参考|原图|素材|合[成并])|\b(?:generate|draw|create)\s+(\d+)\s+(?:images?|pictures?|illustrations?|posters?)\b/i);
  if(m){
    const value=(m[1]||m[2]).replace('两','二'),digits='零一二三四五六七八九';
    const n=/^\d+$/.test(value)?Number(value):value.includes('十')?
      (value.startsWith('十')?10:10*digits.indexOf(value[0]))+(value.endsWith('十')?0:digits.indexOf(value.at(-1))):digits.indexOf(value);
    if(Number.isSafeInteger(n)&&n>1)return {total:n};
    return;
  }
  const continuous=/(?:一直|持续|不停|不断|循环|不间断)(?:地|给我|帮我|接着|的|继续|再|自动|\s){0,4}(?:画图|出图|生图|画下去|画一|画这|绘制|生成.{0,12}(?:图片|插画|图像|图画|海报|作品|图|壁纸|头像))|(?:生图|画图|出图|生成图片).{0,8}(?:直到我|等我|我说)喊?停|\b(?:keep generating images|draw continuously)\b/i;
  if(continuous.test(words))return {total:0};
}

// Questions about connection geometry use the saved scene. They neither
// select a picture for a paid edit nor authorize changing a connection.
export function wireInspectionRequested(text){
  const words=String(text||'').normalize('NFKC').trim();
  if(!/(?:连线|连接线|线路|布线|走线|线缆|端口|这条线|那条线|线.{0,4}绕|wire(?:s| routing)?\b|connector[s]?\b)/i.test(words))return false;
  return /为什么|为何|怎么|如何|哪些|哪里|多长|几条|多少|哪一|看[看一下]|查看|分析|诊断|解释|检查|预演|预览|比较|对比|测量|建议|绕[路远行]|[?？]|(?:why|how|explain|inspect|preview|compare|diagnose|measure)\b/i.test(words);
}
// The library is independent of selected artwork. Only an explicit library
// request can offer these shared assets to Iris. A question is read-only.
// A user can name a modelling sheet without spelling a C-number or saying
// "library". Match the visible canvas first, then the local character index.
const characterWords=text=>String(text||'').normalize('NFKC').toLowerCase().replace(/\beyra\b/g,'艾拉').trim();
export function matchesCharacter(text,label){
  const words=characterWords(text),name=characterWords(label);
  const short=name.replace(/(?:角色建模|角色设定|人物建模|建模|设定图|三视图)$/,'').trim();
  return !!name&&words.includes(name)||short.length>=2&&words.includes(short);
}
export function modelReferenceIntent(text){
  const words=characterWords(text).replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"/g,'');
  return /角色建模|人物建模|角色设定图|三视图|建模图|的建模|多视图|(?:按照|参照|参考|根据|沿用|依照|基于|照着|用|以)\s*[\p{L}\p{N}·_-]{2,24}\s*建模/u.test(words)&&
    /按照|参照|参考|根据|沿用|依照|基于|照着|用.{0,24}建模|以.{0,24}建模/.test(words)&&
    /画一|画[个张幅]|画出|绘制|生成|重绘|做一|出图|创作一/.test(words)&&
    !/(?:不要|不用|无需|禁止|别|不需要|先不|不许).{0,20}(?:建模|设定图|参考|角色库|绘制|画一|出图|生图)|只(?:写|讨论|分析|看)|提示词|如何|能否|是否|[?？]/.test(words);
}
export function characterRequest(text){
  const words=String(text).normalize('NFKC').replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"/g,'');
  const request=words.replace(/(?:不要|不用|不需要|禁止)(?:任何)?(?:水印|文字|字幕|标志|拼贴|拼图|边框|标题|logo)/gi,'');
  if(!/角色(?:档案)?库|\bcharacter library\b/i.test(words)||
     /禁止|不(?:要|必|用|许|准|需|想|能)|先别|别(?:用|从|动|读|取|选|看|放)|without|don't|do not/i.test(request))return '';
  if(/存档|归档|存入|加入角色库|删除|移除|改名|重命名|更新|新建|操作方法|教程|解释|讨论|举例|比如|如果|假如/.test(words))return '';
  const list=/有哪些|有什么|有没有|几个|多少|看看|查看|列出|搜索|查找|查一查|都有什么|list|search/i.test(words);
  const pick=/取[出用个一]|选[择取中出个一]|挑|找[个出一]|拿|拖|拉[出到个一]|调[取用]|放[到在入上进画]|复制|添加|导入|提取|用作|作为参考|[从用]角色(?:档案)?库.*(?:参考|画一)|\b(?:pick|choose|select|place|import|take|use)\b/i.test(words);
  if(/怎么|为什么|能否|是否|可以吗|吗[。]?$|[?？]|只(?:看|聊|分析)|仅(?:看|聊|分析)|\b(?:how|why|can you)\b/i.test(words))return list||pick?'list':'';
  // A named drawing and a request to put samples on the canvas are distinct.
  // The desktop rechecks the actual order, permissions and exact sample files.
  if(/画一|画[张个幅]|画出|帮我画|绘制|重绘|生成|出图|生图|创作一|\b(?:draw|paint|generate)\b/i.test(words))return 'draw';
  return pick?'pick':list?'list':'';
}
export function canvasRequest(text){
  const words=String(text).normalize('NFKC');
  if(wireInspectionRequested(words))return false;
  // Modifying a label or a prompt is a canvas edit. Conversely, “selected”
  // often identifies the source of a review or pixel edit, not a select action.
  if(/(?:编辑|修改|更新|写入|保存|复制|设置).{0,18}(?:提示词|满意度|评级|评论|评价|名称)|(?:名称|提示词).{0,6}(?:改成|换成)|重命名|改名|切换版本|回收站|(?:移到|放进|放入|放到|移入|归入|加入).{0,10}(?:容器|C-\d+)|放大容器|缩小容器/i.test(words))return true;
  if(/生图|生成.{0,12}(?:图|画)|画一|绘制|重绘|修图|美化|换成|替换|改成|调色|改标题|换标题|修改.{0,8}(?:图|画面)|编辑图片|去掉背景|移除背景|抠图|重排文字|重排标题|draw|generate|retouch|replace/i.test(words))return false;
  if(/查看|看看|分析|比较|对比|点评|评价|描述|什么|哪[一张个些]|review|compare|describe/i.test(words))return false;
  return /调整.{0,10}(?:大小|尺寸|容器|间距)|重排|移到|移动|移入|移出|整理|收纳|分组|归组|创建容器|放进|放入|解散|拆分容器|容器排版|选中(?!的)|选取|连线|连接|断开|缩放|放大|缩小|定位|聚焦|复制|归档|存档|删除|移除(?!背景)|恢复|(?:resize|group|move|select|delete|rename|focus|restore)\b/i.test(words);
}
// A critique, even with a pinned full-resolution reference, authorizes no
// canvas mutation or paid edit. Do not mistake a constraint on a requested
// edit ("不要改构图，把天空改成蓝色") for an instruction to stop.
export function inspectionOnly(text){
  const words=String(text).normalize('NFKC').trim();
  if(wireInspectionRequested(words))return true;
  if(/(?:只(?:需|要)?|仅(?:需|要)?)(?:看|聊|分析|说明|描述|点评|比较|对比|评价|讨论|核验|检查|回答|给.{0,4}建议)|(?:不要|不用|禁止|不必|无需|先别|别|暂不|不许|不)(?:再|去|直接|实际|自行|自动|进行|执行|给我|帮我|做|任何|把[AC]-\d+|\s){0,4}(?:生图|出图|生成|画图|绘图|重绘|改图|修改图片|改动|操作|执行|移除|删除|下单|动手)|\b(?:read.only|only (?:describe|review|inspect)|(?:do not|don't|never) (?:generate|draw|edit|modify|remove|delete))\b/i.test(words))return true;
  if(canvasRequest(words)||/改成|换成|换掉|更换|替换|调整|重绘|编辑|修改|修图|美化|优化|去掉|抠图|绘制|生成|生图|画[一个张幅]|draw|generate|edit|retouch|replace/i.test(words))return false;
  return /看看|看[下一看这图]|分析|说说|描述|点评|评价|比较|对比|建议|怎么样|什么|哪[张个些]|好看吗|review|describe|compare/i.test(words);
}
export function irisWorkflowFor(text){
  if(characterRequest(text))return 'compose';
  const words=text.normalize('NFKC').trim();
  if(wireInspectionRequested(words))return 'compose';
  const denied=/不(?:要|用|必|需|许|做)|禁止|先别|别改|只(?:看|讨论|分析|评|检查|核验|对比)|without|do not|don't/i.test(words);
  const edit=/替换|换成|改成|修改|更换|修图|去掉|移除背景|美化|调[暗亮色整]|重绘|换[色背景]|编辑|抠图|润色|处理|优化|换标题|更新标题|重排文字|改标题|edit|retouch|replace/i.test(words);
  if(!denied&&canvasRequest(words))return 'compose';
  if(!denied&&edit&&/逐[张个幅一]|每[张幅个]|分别|批量|一张张|按顺序|各自|each (?:image|photo)|batch/i.test(words))return 'batch';
  if(!denied&&(edit||/生成|生图|创作|画一|绘制|排版成|合成|移动|整理|归组|排列成|draw|generate|create/i.test(words)))return 'compose';
  if(/布局|画布.*(?:位置|分布|排版)|空间关系|layout/i.test(words))return 'layout';
  if(/对比|比较|拼图核验|一起看|逐张看|选出|挑一|哪张|contact sheet|compare/i.test(words))return 'sheet';
  return 'compose';
}
// Discussing a technique does not grant pixel access to an unrelated selection.
export function generalDiscussion(text){
  const words=text.normalize('NFKC').trim();
  if(mentionedCodes(words).length||/画布|容器|左边|右边|上张|下张|这[张幅组些]|那[张幅组些]|选中|图[中里上]|原图|当前|这幅|这几张|我的图|[第前后].{0,3}张|对比这|刚才|参考图|看图|这次的|these images|this (?:picture|image)/i.test(words.replace(/构图中/g,'构图')))return false;
  return /只(?:想|是)?(?:讨论|聊|讲|解释)|什么是|科普|讲解|教我|解释一下|如何理解|怎么理解|原理是|什么意思|(?:构图|绘画|摄影|配色)(?:技巧|原理|理论)|\b(?:what is|explain|teach me)\b/i.test(words);
}
// A capability question is answered from the current connections. "看看" is
// conversational here, not permission to send a selected image or the board.
export function capabilityInquiry(text){
  const words=String(text||'').normalize('NFKC').trim();
  if(mentionedCodes(words).length||/这[张幅组些]|那[张幅组些]|选中|参考图|原图|图中|图里|图片里|建模图|角色库|这几张|这幅|对比|比较|哪张|this (?:picture|image)|these (?:pictures|images)/i.test(words))return false;
  // "画布上有多少张" is a count. A question about the actual pictures
  // needs the usual scoped visual route, including any explicit exclusions.
  if(/画布上/.test(words)&&!/(?:几|多少)[张幅]|数量|总数/.test(words))return false;
  const ask=/可以|能否|能不能|可否|是否|支持|有没有|哪些|什么|权限|只读|恢复了|可用|能做|能用|能看|能画|能生|能出|能执行|吗|[?？]|\b(?:can you|are you able|do you support)\b/i.test(words);
  const task=/(?:执行|进行|完成|继续|处理|启动|接收|接)(?:上[一个轮次]*|刚才|之前|新|的|绘图|生图|画图|创作|这个|这项|当前|我的|\s){0,6}任务|执行能力|执行权限|(?:工作台|画布|项目).{0,8}(?:权限|只读)|只读|(?:绘图|出图|生图|画图|看图|读图|改图|生成图片|生成图像|生成壁纸|识别图片|工具|功能|能力)|\b(?:view_image|generate images|draw|run tasks|use tools)\b/i.test(words);
  return ask&&task&&!/(?:那就|直接|请你|现在就|帮我|给我|我要|麻烦你|接着)(?!看)|(?:生成|画|出|做)(?:一|两|[1-9])?[幅张]|(?:继续|再来|重做)一[轮版次]|[，,。?!]\s*(?:请)?(?:继续|再|画|生成|执行|开始|动手)|\b(?:draw me|generate an? |please draw)\b/i.test(words);
}
// A continuation is scoped to the last single delivery on this board.
// Looking at a picture, discussing a prior failure and repeating a paid task
// are distinct actions. Never substitute the whole board for a missing order.
export function continuationRequest(text){
  const words=String(text||'').normalize('NFKC').replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"|‘[^’]*’/g,'').trim();
  if(!/(?:继续|接着|再来|再做|重做|再画|再出|重画|重新来|重新做|重新画|重新生成|再生成|再试|再跑|再创作)\s*(?:一|1|下?一)?(?:轮|版|次|张|幅|遍)(?:任务)?|(?:继续|重做|重画)(?:执行)?(?:上次|上一轮|刚才|刚刚|上一个)(?:的)?(?:绘图|画图|出图|生图|创作|任务|作品)|\b(?:another (?:version|round)|draw it again|one more variation)\b/i.test(words))return false;
  if(/只(?:要|是|想|需)?(?:说|看|想|聊|讨论|分析|问|解释|建议|写)|讨论|举例|比如|示例|假如|如果|能否|是否|可否|怎样|怎么|如何|为什么|怎么办|吗|[?？]|提示词|文案|教程|方案|翻译|取消|先停|暂停|停止|先别|暂缓|别再|(?:不要|不许|禁止|不用|不需要|无需|先不|不想|不能|不必|别|不再|暂不).{0,12}(?:继续|接着|再|重|出图|生图|画|生成|执行|任务|下单|操作|上传|参考|建模|图片)|\b(?:do not|don't|never|why|how|can|if|explain|review)\b/i.test(words))return false;
  return !inspectionOnly(words)&&!canvasRequest(words)&&!characterRequest(words)&&!mentionedCodes(words).length;
}
export function drawingContext(scene,text,turnId){
  if((scene.irisWorkflow||'compose')==='compose'&&capabilityInquiry(text))return {choice:null};
  if(scene.irisMode==='manual'||(scene.irisWorkflow||'compose')!=='compose'||!continuationRequest(text))
    return {choice:canvasChoice(scene,text)};
  const history=scene.irisTurns||[],limit=turnId?history.findIndex(t=>t.id===turnId):history.length;
  const recent=history.slice(Math.max(0,limit-12),limit).reverse();
  // A failed question has no order to resume. Preserve the boundary for any
  // real order, interrupted action, unresolved batch or ambiguous failure.
  const previous=recent.find(t=>t.orderId||t.batch||['interrupted','stopped','drawing','thinking'].includes(t.state)||
    t.state==='failed'&&!capabilityInquiry(t.prompt));
  const placed=scene.placed?.[previous?.orderId];
  const version=scene.artifacts?.[placed?.artifactId]?.versions.find(v=>v.versionId===placed.versionId);
  const unresolved={unresolved:true};
  if(!previous||previous.batch||previous.state!=='ordered'||!placed||!version||version.requestId!==previous.orderId||
      !referenceImage(scene,{...placed,projectId:scene.projectId,file:version.file}))return unresolved;
  // Consecutive iterations inherit the original request. The entry on the
  // timeline always keeps exactly what the user typed for this turn.
  const origin=previous.baseTurn?history.find(t=>t.id===previous.baseTurn):previous;
  if(!origin?.prompt||origin.batch||origin.state!=='ordered'||continuationRequest(origin.prompt))return unresolved;
  const named=modelReferenceIntent(origin.prompt);
  const follow={orderId:previous.orderId,baseTurn:origin.id,request:origin.prompt,previous,placed,version};
  if(scene.reference){
    const matched=named?canvasChoice(scene,origin.prompt):null;
    return {follow,choice:matched};
  }
  if(previous.reference){
    const inputs=refsOf(previous.reference);
    if(inputs.some(r=>!referenceImage(scene,r)))return unresolved;
    return {follow,choice:{reference:bundle(inputs),reason:'上轮素材',total:inputs.length,reviewOnly:false}};
  }
  // Legacy orders sometimes mentioned a character in prose but supplied
  // zero files. Resolve the named sheet without borrowing today's selection.
  const choice=named?canvasChoice({...scene,selected:[]},origin.prompt):null;
  return {follow,choice};
}
export function canvasChoice(scene,text){
  if(characterRequest(text))return null;
  const s=irisScene(scene),all=s.placements;
  const mode=scene.irisWorkflow||'compose',review=mode==='sheet'||mode==='layout';
  if(mode==='compose'&&(capabilityInquiry(text)||wireInspectionRequested(text)))return null;
  if(mode==='compose'&&canvasRequest(text))return null;
  if(scene.irisMode==='manual')return null;
  const byId=new Map(all.map(p=>[p.placementId,p]));
  const selection=s.selected.map(id=>byId.get(id)),mixed=selection.length!==(scene.selected||[]).length;
  const words=text.normalize('NFKC').trim(),mentioned=mentionedCodes(words);
  const codes=mentioned.filter(c=>c.startsWith('A-')),containers=mentioned.filter(c=>c.startsWith('C-'));
  const modelling=mode==='compose'&&modelReferenceIntent(words);
  const named=modelling?s.folders.filter(f=>matchesCharacter(words,f.name)):[];
  if(scene.reference){
    const pinned=refsOf(scene.reference).map(r=>byId.get(r.placementId));
    // A named sheet can validate a pinned subset, never replace it or add
    // the character's other views to the user's explicit references.
    if(named.length&&!named.some(f=>pinned.every(p=>p?.containerId===f.containerId&&f.ids.includes(p.placementId))))
      return {missing:true,reason:'指定的角色建模与已引用的图片不一致，请先更换或取消引用'};
    if(!mentioned.length)return null;
    const names=pinned.map(p=>cardAddress(s,p));
    const members=pinned.map(p=>cardAddress(s,s.folders.find(f=>f.containerId===p?.containerId)));
    if(codes.some(c=>!names.includes(c))||codes.length&&codes[0]!==names[0]||
       containers.some(c=>!members.includes(c)))return {missing:true,reason:'输入的编号与已引用的图片不一致，请先更换或取消引用'};
    return null;
  }
  if(!mentioned.length&&modelling){
    if(named.length>1)return {missing:true,reason:'有多个匹配的建模容器，请指定编号'};
    if(!named.length)return null;
    const folder=named[0],picked=folder.ids.filter(id=>s.selected.includes(id));
    const targets=(picked.length?picked:folder.ids).map(id=>byId.get(id));
    if(!targets.length||targets.some(p=>p?.containerId!==folder.containerId)||targets.length>8)return {missing:true,reason:'请指定 1 到 8 张当前可用的建模图'};
    return {reference:bundle(targets.map(p=>reference(s,p))),reason:'角色建模',total:targets.length,reviewOnly:false};
  }
  if(!all.length)return mentioned.length?{missing:true,reason:'当前画布没有这个编号'}:null;
  if(/(?:不(?:要|用|必|需)?|别|无需|禁止)(?:带|看|发|用|附|读取|参考|参考我|读取我|查看|关注|上传|分析)(?:任何|现有|当前|这些|画布上?的?)?(?:图|图片|作品|画布)|纯文字|仅文字|只聊文字|without (?:any )?(?:images?|pictures?)/i.test(words))return null;
  const edit=/替换|换成|改成|修改|换掉|改[一下图]|修[一图复]|去掉|移除背景|美化|调[暗亮色整]|重绘|换[色背景]|编辑|抠图|重排文字|改标题|换标题|润色|edit|retouch|replace/i.test(words);
  const question=/^(?:请|帮我|你)?看(?:看|下|一下)(?:吧|呢|呗)?[。!？?]*$/.test(words)||/看(?:图|这|那|它|选中|画布|[AC]-)|这[张些幅组]|那[张幅组]|图片里|画布|容器|作品|上面|打分|点评|评价|比较|对比|设计图|参考|选中|image|photo|canvas|picture/i.test(words)||
    /(?:分析|描述|看看|看下|构图|风格).{0,10}(?:图|画|这张|上张|刚才|上次)|(?:选中|这张|图中|图里|刚才|上次).{0,10}(?:构图|风格|画面|图片)/.test(words);
  // A new illustration does not implicitly turn into an edit of a selected image.
  const fresh=/生成|出图|画一|画个|绘制|创作|新建|做一|设计一|新图|draw|generate|create/i.test(words);
  const pointing=/这[张幅组些]|那[张幅组些]|第[一二三]张|左边|右边|最[左右上下新]|参考|沿用|仿照|照着|基于|以.*图.*为|选中|当前|容器|原图|画布/.test(words);
  const groupCode=containers[0];
  if(mode==='compose'&&generalDiscussion(words))return null;
  if(mode==='compose'&&fresh&&!pointing&&!codes.length&&!groupCode&&!edit)return null;
  const visual=groupCode||review||mode==='batch'||question||edit||codes.length||pointing||/有(些?什么|几张)|检查|哪张|几幅|哪幅|选的|挑一|评一评|哪个更|什么内容/.test(words);
  if(!visual)return null;
  const sorted=[...all].sort((a,b)=>a.y-b.y||a.x-b.x);
  const matches=groupCode?containers.map(c=>s.folders.find(f=>cardAddress(s,f)===c)):s.folders.filter(f=>f.name?.trim().length>1&&words.includes(f.name)).sort((a,b)=>b.name.length-a.name.length);
  const group=matches[0];
  if(groupCode&&matches.some(f=>!f))return {missing:true,reason:'找不到图片容器编号'};
  if(codes.length>8)return {missing:true,reason:'每轮最多引用 8 张图片'};
  let targets=[],reason='',precise=false;
  if(codes.length){
    for(const code of codes){
      const found=all.filter(p=>cardAddress(s,p)===code);
      if(found.length!==1)return {missing:true,reason:'编号不存在或有多个版本'};
      if(!targets.includes(found[0]))targets.push(found[0]);
    }
    precise=true;reason='图片编号';
  }else if(group){
    if(!groupCode&&matches[1]?.name===group.name)return {missing:true,reason:'存在同名图片容器'};
    targets=(groupCode?matches:[group]).flatMap(f=>f.ids).map(id=>byId.get(id)).filter(Boolean);reason='图片容器';precise=targets.length===1||targets.length<=8&&fresh&&/参考|沿用|基于/.test(words);
  }else if(/全部|所有|整个|整张画布|画布[里中上]|全景|全图|几张|看.*画布/.test(words)){
    targets=sorted;reason='画布概览';
  }else if(/左边|最左|右边|最右|最上|最下|最后一张|第一张|第二张|第三张|最新一张/.test(words)){
    const p=/最左|左边/.test(words)?[...all].sort((a,b)=>a.x-b.x)[0]:
      /最右|右边/.test(words)?[...all].sort((a,b)=>b.x-a.x)[0]:
      /最新/.test(words)?all.at(-1):/最后|最下/.test(words)?sorted.at(-1):
      /第二张/.test(words)?sorted[1]:/第三张/.test(words)?sorted[2]:sorted[0];
    if(!p)return {missing:true,reason:'找不到所指图片'};
    targets=[p];reason='画面位置';precise=true;
  }else if(mixed&&(edit||mode==='batch'||/选中|这[张幅组些]|当前|参考/.test(words))){
    return {missing:true,reason:'请选择 当前画布上的图片'};
  }else if(selection.length){
    targets=selection;reason='当前选择';precise=targets.length===1;
  }else if(mode==='batch')return null;
  else{
    targets=sorted;reason=all.length===1?'画布唯一图片':'画布概览';precise=all.length===1;
  }
  if(!targets.length||mode==='batch'&&(targets.length<2||targets.length>8))return null;
  const refs=targets.slice(0,8).map(p=>reference(s,p));
  return {reference:bundle(refs),reason,total:targets.length,reviewOnly:review||!precise||!edit&&!fresh&&!/参考|沿用|仿照|照着|基于|按照.*图|以.*图.*为/.test(words)};
}
