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

export function canvasRequest(text){
  const words=String(text).normalize('NFKC');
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
  if(/(?:只(?:需|要)?|仅(?:需|要)?)(?:看|聊|分析|说明|描述|点评|比较|对比|评价|讨论|核验|检查|回答|给.{0,4}建议)|(?:不要|不用|禁止|不必|无需|先别|别|暂不|不许|不)(?:再|去|直接|实际|自行|自动|进行|执行|给我|帮我|做|任何|把[AC]-\d+|\s){0,4}(?:生图|出图|生成|画图|绘图|重绘|改图|修改图片|改动|操作|执行|移除|删除|下单|动手)|\b(?:read.only|only (?:describe|review|inspect)|(?:do not|don't|never) (?:generate|draw|edit|modify|remove|delete))\b/i.test(words))return true;
  if(canvasRequest(words)||/改成|换成|换掉|更换|替换|调整|重绘|编辑|修改|修图|美化|优化|去掉|抠图|绘制|生成|生图|画[一个张幅]|draw|generate|edit|retouch|replace/i.test(words))return false;
  return /看看|看[下一看这图]|分析|说说|描述|点评|评价|比较|对比|建议|怎么样|什么|哪[张个些]|好看吗|review|describe|compare/i.test(words);
}
export function irisWorkflowFor(text){
  const words=text.normalize('NFKC').trim();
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
export function canvasChoice(scene,text){
  const s=irisScene(scene),all=s.placements;
  const mode=scene.irisWorkflow||'compose',review=mode==='sheet'||mode==='layout';
  if(mode==='compose'&&canvasRequest(text))return null;
  if(scene.irisMode==='manual')return null;
  const byId=new Map(all.map(p=>[p.placementId,p]));
  const selection=s.selected.map(id=>byId.get(id)),mixed=selection.length!==(scene.selected||[]).length;
  const words=text.normalize('NFKC').trim(),mentioned=mentionedCodes(words);
  const codes=mentioned.filter(c=>c.startsWith('A-')),containers=mentioned.filter(c=>c.startsWith('C-'));
  if(scene.reference){
    if(!mentioned.length)return null;
    const pinned=refsOf(scene.reference).map(r=>byId.get(r.placementId));
    const names=pinned.map(p=>cardAddress(s,p));
    const members=pinned.map(p=>cardAddress(s,s.folders.find(f=>f.containerId===p?.containerId)));
    if(codes.some(c=>!names.includes(c))||codes.length&&codes[0]!==names[0]||
       containers.some(c=>!members.includes(c)))return {missing:true,reason:'输入的编号与已引用的图片不一致，请先更换或取消引用'};
    return null;
  }
  if(!all.length)return mentioned.length?{missing:true,reason:'当前画布没有这个编号'}:null;
  if(/(?:不(?:要|用|必|需)?|别|无需|禁止)(?:带|看|发|用|附|读取|参考|参考我|读取我|查看|关注|上传|分析)(?:任何|现有|当前|这些|画布上?的?)?(?:图|图片|作品|画布)|纯文字|仅文字|只聊文字|without (?:any )?(?:images?|pictures?)/i.test(words))return null;
  const edit=/替换|换成|改成|修改|换掉|改[一下图]|修[一图复]|去掉|移除背景|美化|调[暗亮色整]|重绘|换[色背景]|编辑|抠图|重排文字|改标题|换标题|润色|edit|retouch|replace/i.test(words);
  const question=/看|这[个张些幅组]|那[张幅组]|图片里|画布|容器|有哪些|作品|上面|分析|风格|构图|打分|点评|评价|比较|对比|描述|设计图|参考|选中|刚才|image|photo|canvas|picture/i.test(words);
  // A new illustration does not implicitly turn into an edit of a selected image.
  const fresh=/生成|出图|画一|画个|绘制|创作|新建|做一|设计一|新图|draw|generate|create/i.test(words);
  const pointing=/这[张幅组些]|那[张幅组些]|第[一二三]张|左边|右边|最[左右上下新]|参考|沿用|仿照|照着|基于|以.*图.*为|选中|当前|容器|原图|画布/.test(words);
  const groupCode=containers[0];
  if(mode==='compose'&&generalDiscussion(words))return null;
  if(mode==='compose'&&fresh&&!pointing&&!codes.length&&!groupCode&&!edit)return null;
  const visual=groupCode||review||mode==='batch'||question||edit||codes.length||pointing||/有(些?什么|几张)|检查|哪张|几幅|哪幅|上次|选的|挑一|评一评|哪个更|什么内容/.test(words);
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
