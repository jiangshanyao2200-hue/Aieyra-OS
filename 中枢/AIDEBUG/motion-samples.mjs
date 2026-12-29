import {animateUI, cancelMotion, MOTION, motionAllowed} from '../../核心/OS/Client/Desktop/ui/motion.mjs';

// 每个样件共用同一份可查参数和实际帧。演示的起播间隔只用于模拟事件到达，
// 不写入产品时长。常驻效果只取一个周期，所有节点的基础样式就是静态终态。
const desktop = '核心/OS/Client/Desktop/ui/';
const stream = '中枢/UI/chat-tool-stream.css';
const hub = '中枢/AIDEBUG/';
const workspace = '核心/OS/Program/workspace/';
const idle = {opacity:1, transform:'none'};
function track(source, symbol, duration, easing, detail, frames) {
  return {source, symbol, duration, easing, detail, frames};
}

const samples = [
  {
    key:'status', label:'顶栏 · 模型展开与用量刷新', draw:status,
    context:'模型名展开时图标转半圈。会话活跃时只有计量条呼吸，用量读数在原位更新。',
    reduced:'保留模型名、计量条和最新读数。', keys:['模型选择','会话用量','上下文','model-orbit','usage-meter'],
    tracks:[
      track(desktop+'ui-system.css','status-orbit',520,'cubic-bezier(.22,.78,.2,1)','绕图形中心旋转 180°',
        [{transform:'rotate(0deg)'},{transform:'rotate(180deg)'}]),
      track(desktop+'ui-system.css','status-meter',1500,MOTION.ease,'中点纵向缩至 72%，不透明度降至 62%',
        [{opacity:1,transform:'scaleY(1)'},{opacity:.62,transform:'scaleY(.72)'},{opacity:1,transform:'scaleY(1)'}]),
      track(desktop+'session-status.mjs','usage-readout',300,'cubic-bezier(.22,.82,.2,1)','上移 7 px，模糊从 1.5 px 消退',
        [{opacity:0,transform:'translateY(7px)',filter:'blur(1.5px)'},{opacity:1,transform:'translateY(0)',filter:'blur(0px)'}])
    ]
  },
  {
    key:'thought', label:'思考流 · 行内显字', draw:thought,
    context:'思考片段沿正文逐段清晰。文字始终留在行内，换行位置不随动效变化。',
    reduced:'一次显示完整段落。', keys:['思考过程','流式文字','thought-view','tv-new'],
    tracks:[track(stream,'aieyraThoughtCalmIn',260,'ease-out','不透明度从 16% 恢复，模糊从 1.5 px 消退',
      [{opacity:.16,filter:'blur(1.5px)'},{opacity:1,filter:'none'}])]
  },
  {
    key:'tools', label:'工具调用 · 搜索与修改', draw:tools,
    context:'工具行按调用顺序进入。搜索图标沿对角线探查，修改图标轻转，外环标记执行中。',
    reduced:'保留图标、工具名和目标文件。', keys:['Agent','调用链','工具流','搜索','补丁','t-glyph'],
    tracks:[
      track(stream,'aieyraToolIn',340,'cubic-bezier(.2,.94,.28,1)','整行上移 12 px 并淡入',
        [{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}]),
      track(stream,'aieyraWhiteFlow',1450,'linear','亮弧占周长 28%，顺时针一周',
        [{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}]),
      track(stream,'aieyraGlyphSearch',1600,'ease-in-out','在 35% 和 70% 处折返，峰值缩放 106%',
        [{transform:'translate(0,0) scale(.96)'},{offset:.35,transform:'translate(1.2px,-1.2px) scale(1.06)'},
         {offset:.7,transform:'translate(-1px,1px) scale(1.02)'},{transform:'translate(0,0) scale(.96)'}]),
      track(stream,'aieyraGlyphPatch',1200,'ease-in-out','中点逆时针转 7° 并放大至 108%',
        [{transform:'rotate(0deg) scale(.96)'},{transform:'rotate(-7deg) scale(1.08)'},{transform:'rotate(0deg) scale(.96)'}]),
      track(stream,'aieyraWhitePulse',1900,'cubic-bezier(.2,.72,.3,1)','在 22% 处最亮，向外扩散至 136%',
        [{opacity:0,transform:'scale(.96)'},{offset:.22,opacity:.55,transform:'scale(1.06)'},{opacity:0,transform:'scale(1.36)'}])
    ]
  },
  {
    key:'plan', label:'任务计划 · 标记变更', draw:plan,
    context:'计划更新时只强调变更的步骤。其余条目保持原位，便于找回阅读位置。',
    reduced:'保留当前步骤的暖色文字和进度标记。', keys:['Agent','步骤更新','计划列表','plan-step'],
    tracks:[track(stream,'aieyraPlanFlash',1100,'ease-out','向右归位 3 px，不透明度从 70% 恢复',
      [{opacity:.7,transform:'translateX(-3px)'},{opacity:1,transform:'translateX(0)'}])]
  },
  {
    key:'sidebar', label:'对话侧栏 · 从左侧展开', draw:sidebar,
    context:'在作品旁展开助手对话。侧栏按最终宽度排版后滑入，避免挤压正文和输入区。',
    reduced:'侧栏与作品直接并排显示。', keys:['Agent','agent-sidebar','对话输入框','侧边栏'],
    tracks:[track('中枢/UI/agent-conversation.css','agent-sidebar-in','enter',MOTION.ease,'从左侧 18 px 处淡入',
      [{opacity:0,translate:'-18px 0'},{opacity:1,translate:'0 0'}])]
  },
  {
    key:'shell', label:'工作区 · 窗口入场', draw:windowEntry,
    context:'打开工作区时整块窗口轻升至最终位置。标题栏与画面一起进入。',
    reduced:'直接展示完整窗口。', keys:['shell','工作台','程序打开','工作区切换'],
    tracks:[track(desktop+'shell-workspace.mjs','shell-stage-enter',220,'cubic-bezier(.2,.84,.24,1)','上移 10 px，从 98.5% 放大至原尺寸',
      [{opacity:0,transform:'translateY(10px) scale(.985)'},idle])]
  },
  {
    key:'gallery', label:'画廊 · 缩略图显影', draw:gallery,
    context:'图像就绪时在预留位置从模糊过渡到清晰。这里用三幅矢量小景模拟先后就绪。',
    reduced:'直接显示三幅清晰缩略图。', keys:['作品','图片加载','画册','img.animate'],
    tracks:[track(workspace+'gallery.mjs','img.animate',300,'ease-out','模糊从 5 px 消退，同时淡入',
      [{opacity:0,filter:'blur(5px)'},{opacity:1,filter:'none'}])]
  },
  {
    key:'projection', label:'工作回执 · 替换交接', draw:projection,
    context:'旧回执向上退出，新回执从下方补入。两者共用同一位置，文字尺寸保持稳定。',
    reduced:'只显示最新回执。', keys:['操作记录','工作面','结果替换','work-surface'],
    tracks:[
      track(desktop+'work-surface.mjs','projection-exit',180,MOTION.ease,'旧项上移 18 px 并淡出',
        [idle,{opacity:0,transform:'translateY(-18px)'}]),
      track(desktop+'work-surface.mjs','projection-layout','move',MOTION.ease,'新项自下方 16 px 处补入',
        [{opacity:0,transform:'translate(0px,16px)'},idle])
    ]
  },
  {
    key:'code', label:'代码地图 · 工具回执', draw:codeMap,
    context:'工作区收到新回执时，只沿回执指定的执行者与文件路径行进一次。',
    reduced:'静态显示工作区与目标文件。', keys:['code','文件依赖','map-receipt','map-kind'],
    tracks:[
      track('核心/OS/Program/code/project-map.mjs','flow.animate',640,'ease-out','有目标文件的回执通过后淡出',
        [{strokeDashoffset:'13',opacity:0},{opacity:.95,offset:.17},{opacity:.9,offset:.69},{strokeDashoffset:'-100',opacity:0}])
    ]
  },
  {
    key:'route', label:'中枢地图 · 路径追踪', draw:route,
    context:'追踪一次跨节点调用。底线先显出路径，高亮短线再沿路径前进，经过节点后逐渐消失。',
    reduced:'保留整条路径、方向和端点名称。', keys:['中枢','链路','地图连线','hub-arc-beam'],
    tracks:[
      track(hub+'map.css','hub-track',640,'ease-out','在 12% 至 57% 之间保持 42% 不透明度',
        [{opacity:0},{offset:.12,opacity:.42},{offset:.57,opacity:.42},{opacity:0}]),
      track(hub+'map.css','hub-flow',480,'linear','虚线 11 / 110，偏移从 11 变为 −100',
        [{opacity:0,strokeDashoffset:'11'},{offset:.15,opacity:.9},{offset:.78,opacity:.9},{opacity:0,strokeDashoffset:'-100'}])
    ]
  },
  {
    key:'growth', label:'生长地图 · 工位报工', draw:growth,
    context:'账号归属保持静止。有效报工期间，工位支线沿原描边缓慢移动。',
    reduced:'保持完整静态线路和工位状态。', keys:['账号','工作范围','成长','工位','hg-station-link','hg-person'],
    tracks:[
      track(hub+'growth.css','hg-report',2200,'linear','每周期沿工位支线移动一个线段间距',
        [{strokeDashoffset:'0'},{strokeDashoffset:'-17'}])
    ]
  }
];

const ms = duration => typeof duration==='number' ? duration+' ms' : '--ui-'+duration+' · '+MOTION[duration]+' ms';
export function motionSamples() {
  return samples.map(({key,label,context,reduced,keys,tracks}) => {
    const sources = [...new Set(tracks.map(t=>t.source))];
    const symbols = tracks.map(t=>t.symbol);
    return {
      id:'motion-sample:'+key, label, zone:'dev.library', kind:'motion-sample', material:'动效样件',
      summary:context, context, reduced, source:sources[0], sources, symbol:symbols[0],
      timing:tracks.map(t=>t.symbol+' · '+ms(t.duration)).join(' / '),
      materialKeys:[...keys,...symbols,...sources],
      tracks:tracks.map(({source,symbol,duration,easing,detail})=>({source,symbol,duration,easing,detail}))
    };
  });
}

function part(parent, cls, text, tag='div') {
  const el = parent.ownerDocument.createElement(tag);
  el.className = 'hms-'+cls;
  if(text!==undefined) el.textContent = text;
  parent.append(el);
  return el;
}
function svg(parent, tag, attrs) {
  const doc = parent.ownerDocument;
  const el = doc.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
  parent.append(el);
  return el;
}
function icon(parent, d) {
  const el = svg(parent,'svg',{viewBox:'0 0 24 24',class:'hms-icon',fill:'none',stroke:'currentColor','stroke-width':1.65,
    'stroke-linejoin':'round','stroke-linecap':'round'});
  return svg(el,'path',{d});
}
const modelIcon = 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 0v9m8-4.5L12 12l-8-4.5M12 12v9';
const doneIcon = 'm4 12 5 5L20 6';
const fileIcon = 'M6 3h8l5 5v13H6ZM14 3v6h5M9 13h6M9 17h4';

function status(stage, queue) {
  const bar = part(stage,'bar');
  const model = part(bar,'pair');
  queue(icon(model,modelIcon),0);
  part(model,'model','示例模型');
  const usage = part(bar,'pair');
  queue(icon(usage,'M5 18V12M12 18V6M19 18V9'),1);
  queue(part(usage,'reading','上下文 24.3%'),2,510);
}
function thought(stage, queue) {
  const body = part(stage,'column');
  part(body,'hint','思考过程');
  const line = part(body,'thought');
  part(line,'lead','先保留画面中的湖面，','span');
  ['然后调低远山的对比度，','让晨光','落在水面上。'].forEach((chunk,i)=>{
    queue(part(line,'phrase',chunk,'span'),0,240*i);
  });
}
function tools(stage, queue) {
  const column = part(stage,'column');
  // chat-tool-stream.mjs 的 search / patch 图形合并为单路径，避免注入 HTML。
  const rows = [
    ['搜索','motion.mjs','M15.5 10.5a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM14.5 14.5l4 4'],
    ['修改','gallery.mjs','M7 4.5h7l4 4v11H7zM10.5 12.5h4M12.5 10.5v4']
  ];
  rows.forEach(([label,file,d],i)=>{
    const row = part(column,'tool'), ring = part(row,'ring');
    const outer = svg(ring,'svg',{viewBox:'0 0 36 36',class:'hms-arc',fill:'none',stroke:'white'});
    svg(outer,'circle',{cx:18,cy:18,r:15.5,'stroke-width':1.65,opacity:.56});
    const arc = svg(outer,'circle',{cx:18,cy:18,r:15.5,'stroke-width':2.35,'stroke-linecap':'round',
      pathLength:100,'stroke-dasharray':'28 72'});
    const pulse = part(ring,'pulse');
    const glyph = icon(ring,d);
    const caption = part(row,'caption');
    part(caption,'title',label);
    part(caption,'muted',file);
    queue(row,0,i*380);
    queue(arc,1,i*380);
    queue(glyph,2+i,i*380);
    queue(pulse,4,i*380);
  });
}
function plan(stage, queue) {
  const col = part(stage,'column');
  part(col,'hint','计划进度　1 / 3');
  ['整理缩略图','调整选中状态','核对窄窗布局'].forEach((text,i)=>{
    const row = part(col,['complete','changed','pending'][i]);
    if(i===0) icon(row,doneIcon);
    else part(row,'bullet',i===1?'◉':'○');
    part(row,'step',text);
    if(i===1) queue(row,0);
  });
}

// 内绘小景代替用户图片。每幅图使用独立坐标，无外链、文档级 ID 或滤镜引用。
function landscape(parent, i) {
  const art = svg(parent,'svg',{viewBox:'0 0 180 100',preserveAspectRatio:'xMidYMid slice',class:'hms-art hms-scene-'+i});
  const sun = [114,72,94][i];
  svg(art,'circle',{cx:sun,cy:31+i*4,r:13,fill:'var(--hms-sun)'});
  svg(art,'path',{d:[
    'M0 61 19 48 45 51 65 31 97 55 120 47 145 58 180 24V100H0Z',
    'M0 41Q24 32 63 54T132 43T180 37V100H0Z',
    'M0 36 40 58 73 43 93 50 124 26 163 57 180 49V100H0Z'
  ][i],fill:'var(--hms-far)'});
  svg(art,'path',{d:'M0 58Q40 43 75 58T152 55L180 49V100H0Z',fill:'var(--hms-near)'});
  svg(art,'path',{d:'M0 67H180V100H0Z',fill:'var(--hms-water)'});
  svg(art,'path',{d:'M'+(sun-21)+' 72h42m-39 5h24m-14 5h26m-22 5h11',stroke:'var(--hms-sun)','stroke-width':1.35,opacity:.72});
  svg(art,'path',{d:'M0 46 25 67 61 76 102 98 137 90 180 71V100H0Z',fill:'var(--hms-near)'});
  return art;
}
function sidebar(stage, queue) {
  const pane = part(stage,'split');
  const chat = part(pane,'chat');
  part(chat,'hint','助手');
  part(chat,'message','已将远山调成冷色。');
  part(chat,'muted','继续对话…');
  landscape(pane,0);
  queue(chat,0);
}
function windowEntry(stage, queue) {
  const panel = part(stage,'window');
  const head = part(panel,'head');
  part(head,'title','工作区');
  part(head,'muted','晨雾');
  landscape(panel,2);
  queue(panel,0);
}
function gallery(stage, queue) {
  const pane = part(stage,'strip');
  ['湖光','夕照','山雾'].forEach((label,i)=>{
    const cell = part(pane,'thumb');
    queue(landscape(cell,i),0,i*240);
    part(cell,'muted',label);
  });
}
function projection(stage, queue) {
  const pane = part(stage,'column');
  part(pane,'hint','工作回执');
  const stack = part(pane,'stack');
  ['正在读取','已完成'].forEach((label,i)=>{
    const row = part(stack,i===0?'old':'receipt');
    icon(row,i===0?fileIcon:doneIcon);
    const copy = part(row,'caption');
    part(copy,'title',label);
    part(copy,'muted','gallery.mjs');
    queue(row,i,440);
  });
}

function network(stage, labels) {
  const pane = part(stage,'network');
  const graph = svg(pane,'svg',{viewBox:'0 0 264 88',class:'hms-network-plot',fill:'none','stroke-linecap':'round'});
  const legend = part(pane,'legend');
  for(const label of labels) part(legend,'label',label);
  return graph;
}
function edge(plot, d, attrs) {
  return svg(plot,'path',{d,stroke:'currentColor',pathLength:100,'stroke-width':1.5,...attrs});
}
function station(plot, x, y, path, color) {
  const g = svg(plot,'g',{transform:'translate('+x+' '+y+')',color});
  svg(g,'circle',{r:17,fill:'#142638',stroke:'currentColor','stroke-width':1.5});
  svg(g,'path',{d:path,transform:'translate(-12 -12)',stroke:'currentColor','stroke-linejoin':'round','stroke-width':1.6});
  return g;
}
const blue = '#a9c9fc', mint = '#86e7c7';
function codeMap(stage, queue) {
  const plot = network(stage,['工作区','目标文件']);
  const d = 'M56 44C121 -13 143 101 208 44';
  edge(plot,d,{stroke:blue,opacity:.54});
  queue(edge(plot,d,{stroke:mint,opacity:0,'stroke-dasharray':'10 100','stroke-width':2}),0);
  station(plot,39,44,'M2 6h8l2 2h10v12H2Z',blue);
  station(plot,225,44,fileIcon,mint);
}
function route(stage, queue) {
  const plot = network(stage,['模型','会话','工具']);
  ['M49 50Q82 21 115 30','M149 30Q182 21 215 50'].forEach((d,i)=>{
    edge(plot,d,{stroke:blue,opacity:.45});
    queue(edge(plot,d,{stroke:mint,opacity:0,'stroke-width':3}),0,i*410);
    queue(edge(plot,d,{stroke:'#edfff9',opacity:0,'stroke-width':2.6,'stroke-dasharray':'11 110'}),1,i*410);
  });
  svg(plot,'path',{d:'M102 24l6 5-7 3M201 37l6 7-9 1',stroke:mint,'stroke-width':1.6});
  station(plot,32,50,modelIcon,blue);
  station(plot,132,30,'M4 5h16v12H9l-5 4ZM8 10h8m-8 3h5',mint);
  station(plot,232,50,'m9 6-6 6 6 6m6-12 6 6-6 6',blue);
}
function growth(stage, queue) {
  const plot = network(stage,['生长','成员','工位']);
  for(const [i,d] of ['M54 44Q83 21 114 42','M150 42Q177 63 208 44'].entries()){
    const wire=svg(plot,'path',{d,stroke:i?blue:mint,'stroke-width':1.35,'stroke-dasharray':i?'12 5':'none'});
    if(i)queue(wire,0,0);
  }
  station(plot,36,44,'M12 21V11M12 15C5 15 3 11 3 5Q12 5 12 15ZM12 12Q12 3 21 3Q21 12 12 12Z',mint);
  station(plot,132,42,'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 20a7 6 0 1 1 14 0',mint);
  svg(plot,'rect',{x:208,y:27,width:34,height:34,rx:10,stroke:blue,fill:'#182e49','stroke-width':1.5});
  svg(plot,'path',{d:'M216 36h18v11h-18ZM225 47v5m-5 0h10',stroke:blue,'stroke-width':1.6});
}

function describe(root, sample) {
  const facts = part(root,'facts',undefined,'dl');
  function field(label, value) {
    part(facts,'term',label,'dt');
    return part(facts,'value',value,'dd');
  }
  field('应用',sample.context);
  const params = field('参数');
  const sources = [...new Set(sample.tracks.map(t=>t.source))];
  for(const {source,symbol,duration,easing,detail} of sample.tracks) {
    const param = part(params,'track');
    part(param,'symbol',symbol,'code');
    part(param,'timing',ms(duration)+' · '+easing);
    part(param,'detail',detail);
    if(sources.length>1) part(param,'source',source,'code');
  }
  field('减少动效',sample.reduced);
  if(sources.length===1) part(field('来源'),'source',sources[0],'code');
}

// CSS 动画按相邻关键帧使用缓动。WAAPI 默认对整条时间轴应用缓动，
// 对多段路径改用逐段 easing，保持中点和转折处的原始时间。
function play(target, track, delay) {
  const {duration,easing,frames,symbol} = track;
  const segmented = frames.length>2 && easing!=='linear';
  return animateUI(target,segmented ? frames.map(frame=>({...frame,easing})) : frames,{
    key:symbol, delay, iterations:1, fill:'backwards', easing:segmented?'linear':easing,
    ...(typeof duration==='number' ? {duration} : {kind:duration})
  });
}

export function renderMotionSample(doc, parent, node) {
  const sample = samples.find(s=>'motion-sample:'+s.key===node?.id);
  if(!sample) return;
  const root = doc.createElement('section');
  root.className = 'hub-motion-sample';
  root.setAttribute('aria-label',sample.label);
  parent.append(root);
  const stage = part(root,'stage');
  stage.inert = true;
  stage.setAttribute('aria-hidden','true');
  const queue = [];
  sample.draw(stage,(target,index,delay=0)=>queue.push({target,track:sample.tracks[index],delay}));
  describe(root,sample);

  let observer, started=false, stopped=false;
  function stop() {
    if(stopped) return;
    stopped=true;
    observer?.disconnect();
    if(started) for(const {target,track} of queue) cancelMotion(target,track.symbol);
  }
  function start() {
    if(started || stopped) return;
    if(stage.isConnected===false || !motionAllowed(stage)) return stop();
    started=true;
    const pending = queue.map(({target,track,delay})=>play(target,track,delay)?.finished);
    void Promise.allSettled(pending).then(stop);
  }
  // 详情可能先在脱离文档的容器里创建。进入视口才播放，离开立即停在终态。
  // 系统降动效、页面隐藏、宿主隐藏的实时中断由 animateUI 统一处理。
  const Observer = doc.defaultView?.IntersectionObserver;
  if(Observer) {
    observer = new Observer(entries=>{
      for(const entry of entries) {
        if(entry.isIntersecting && entry.intersectionRatio>0) start();
        else if(started) stop();
      }
    },{threshold:[0,.01]});
    observer.observe(stage);
  } else start();
  return stop;
}
