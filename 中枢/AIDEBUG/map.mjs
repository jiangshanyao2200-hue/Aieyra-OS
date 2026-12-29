import {attachInsights,buildCenterDirectReadout,buildNodeDirectReadout,hubMoments,programMoments,readLocalSenseSnapshot} from './insights.mjs';
import {materialNodes,appendCoverage,materialLinks,shelfReadout,mountShelfSamples} from './material-shelf.mjs';
import {renderFunctionCard} from './function-cards.mjs';
import {motionSamples,renderMotionSample} from './motion-samples.mjs';
import {createChip,readingBounds} from './neural-chip.mjs';
import {outcomeText,hubConnection} from './situation.mjs';
import {outcomeAge} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {renderMarkdown} from '../../核心/OS/Theme/runtime/markdown.mjs';
import {chatCompactPlacement,chatCompactTextMetrics} from '../../核心/OS/Client/Desktop/ui/layered-chat.mjs';
import {setControlIcon} from '../../核心/OS/Client/Desktop/ui/interaction.mjs';
import {bindBoardHover,bindInspectionDrag,createBoardReadout,createCircuitLayer,examineBoard,verificationDisplay,checkSources} from './board-observer.mjs';
import {dailyNodeLabel} from './daily-evidence.mjs';
import {bindCanvasPan, createCanvasCamera, createCanvasToolbar, frameBounds, project, wheelPixels}
 from '../UI/infinite-canvas.mjs';
import {createSpatialDomain,keepInside,attachPanelResize} from '../UI/spatial-domain.mjs';
import {createNeuralOrbit,imagePath,reframeViews,traceMembers} from './neural-scene.mjs';
import {cityIndex} from './city-index.mjs';
import {mountGrowth} from './growth.mjs';
import {createCityGuide,cityRelations} from './city-guide.mjs';
import {componentForm,componentSymbol} from './city-architecture.mjs';
import {board,boardForSize,fitTerritories,heartId,growthId,cornerRatio,signalTiming,layoutSpace,layoutCodeCity,fibrePath,createFibreRouter,layoutRouter,measureRoute,networkSignature,detailProgress} from './neural-space.mjs';
import {createNeuralRenderer} from './neural-renderer.mjs';
import {createOrderFeed,deliveryView,orderBadge} from './order-telemetry.mjs';
import {diagnoseBoard} from './cockpit-board.mjs';
import {branchSymbol} from './branch-symbols.mjs';
import {createRouteLabels,createNeuralNames,stateShape,placeRouteLabels,bankLabelMode} from './neural-labels.mjs';
import {HUB_ZONES,zoneOfNode} from './zones.mjs';

function compactLabel(text,limit){
 if(text.length<=limit)return text;
 const parts=[];
 for(const {segment} of graphemes.segment(text)){
  if(parts.length===limit)return parts.slice(0,limit-1).join('')+'…';
  parts.push(segment);
 }
 return text;
}
const words=new Intl.Segmenter('zh',{granularity:'word'});
const graphemes=new Intl.Segmenter('zh',{granularity:'grapheme'});
const zhNumberFormat=new Intl.NumberFormat('zh-CN');
const formatZh=n=>zhNumberFormat.format(n);
function buildWrapPathNodes(doc,path){
 const parts=path.split('/');
 const nodes=[parts.shift()];
 for(const part of parts)nodes.push('/',doc.createElement('wbr'),part);
 return nodes;
}
export function buildBankFileList(doc,sites){
 const list=doc.createElement('ol');
 const frag=doc.createDocumentFragment();
 for(const file of sites){
  const row=doc.createElement('li');
  row.dataset.bankFile=file.id;row.dataset.path=file.path;
  const pathEl=doc.createElement('span');pathEl.className='hub-bank-path';
  const nameEl=doc.createElement('strong');nameEl.textContent=file.name;
  pathEl.append(nameEl);
  const prefix=file.path.slice(0,file.path.lastIndexOf('/')+1);
  if(prefix){
   const small=doc.createElement('small');
   small.replaceChildren(...buildWrapPathNodes(doc,prefix));
   pathEl.append(small);
  }
  row.append(pathEl);
  if(Number.isFinite(file.lines)){
   row.dataset.lines=String(file.lines);
   const linesEl=doc.createElement('span');linesEl.className='hub-bank-lines';
   linesEl.textContent=formatZh(file.lines)+' 行';
   row.append(linesEl);
  }
  frag.append(row);
 }
 list.append(frag);
 return list;
}
const leadingPunctuation=/^[、，。！？：；）》〉】」』〕”’·…,.!?;:%)\]}]/u;
const trailingPunctuation=/[（《〈【「『〔“‘(\[{]$/u;
const labelUnitCache=new Map(),traceUnitCache=new Map();
function labelUnits(text){
 let u=labelUnitCache.get(text);
 if(u!==undefined)return u;
 u=0;
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i);
  if(code>=0xd800&&code<=0xdbff&&i+1<text.length)i++;
  u+=code<128?.63:1;
 }
 if(labelUnitCache.size<4096)labelUnitCache.set(text,u);
 return u;
}
function traceUnits(text){
 let u=traceUnitCache.get(text);
 if(u!==undefined)return u;
 u=0;
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i);
  if(code>=0xd800&&code<=0xdbff&&i+1<text.length)i++;
  u+=code>127?12:7.4;
 }
 if(traceUnitCache.size<2048)traceUnitCache.set(text,u);
 return u;
}

// Overview labels name a single recognizable object. Keep the complete
// description on the accessible button, in the inspector and in search.
const captions={
 'api.models':'模型连接','api.records':'请求记录','browser.entry':'Navi 浏览器','browser.surface':'浏览器标签',
 'contacts.drawer':'会话侧栏','contacts.editor':'编辑联系人','contacts.session':'联系人会话',
 'core.compact':'上下文压缩','core.history':'原始历史','core.protocol':'协议适配','core.sanitizer':'上下文清理',
 'core.usage':'用量归属','core.rpc':'请求路由','executor.entry':'执行者对话','eyra.history':'历史定位',
 'eyra.send':'发送消息','halo.instrument':'光圈状态','hub.audit':'质量审计','hub.coverage':'控件巡检',
 'hub.desktop-host':'中枢宿主','hub.engine':'诊断引擎','hub.library-preview':'样件预览','hub.live':'实窗探针',
 'hub.map':'运行态势','hub.replays':'隔离回放','hub.visualizers':'节点图表','lib.chat-reading':'对话锚点',
 'lib.domain':'展开与避让','lib.os-window':'内窗与焦点','link.entry':'Link 入口','link.canvas':'协作工位',
 'link.presence':'工位状态','link.sharing':'项目共享','link.channel':'工位收发','link.adapter':'窗口适配',
 'matrix.computer':'工作电脑','matrix.library':'私有工具库','os.desktop':'OS 桌面',
 'os.matrix':'环境与终端','os.tasks':'任务栏','runtime.immune':'运行监测','settings.look':'外观预览',
 'settings.model-editor':'模型资料','settings.profile':'个人资料','topbar.account':'账号头像',
 'topbar.account.card':'额度卡','topbar.notices':'系统信息','topbar.usage':'会话统计',
 'ui.chat-stream':'工具调用流','ui.crop':'图片裁切','ui.preview':'程序预览','ui.surface-menu':'原生菜单',
 'operations.entry':'运营入口','operations.canvas':'运营画布',
 'workspace.canvas':'项目画布','workspace.entry':'工作区入口',
};

function fitTitle(title,measure,maxWidth){
 const width=measure(title);
 if(width<=Math.max(120,maxWidth))return [title];
 // A long name can use a little more of the empty space the collision
 // solver finds for it. The box below uses the actual width and line count.
 const limit=width>maxWidth*2?Math.max(maxWidth,138):maxWidth;
 const cuts=[...words.segment(title)].map(s=>s.index)
  .filter(i=>!i||!/\d\/|\/\d|顶栏|漏检|同构|同一|一套/u.test(title.slice(i-1,i+1)));
 cuts.push(title.length);
 const best=[{cost:0,lines:[]}];
 for(let end=1;end<cuts.length;end++){
  for(let i=end-1;i>=0;i--){
   const line=title.slice(cuts[i],cuts[end]).trim();
   if(!line||leadingPunctuation.test(line)||trailingPunctuation.test(line))continue;
   const w=measure(line);
   if(w>limit&&i<end-1)break;
   if(!best[i])continue;
   // Balance the complete phrase, including the last line. A one-glyph
   // line or a dangling separator costs more than another word break.
   const orphan=w<22||/^[·/—-]/u.test(line);
   const cost=best[i].cost+limit*limit+(w-limit)**2+(orphan?limit*limit:0);
   if(!best[end]||cost<best[end].cost)best[end]={cost,lines:[...best[i].lines,line]};
  }
 }
 return best[cuts.length-1]?.lines||[title];
}

const recentOperation=(at,now)=>Number.isSafeInteger(at)&&at>0&&at<=now&&now-at<outcomeAge;
const currentDaily=(daily,now)=>daily?.state==='matched'&&recentOperation(daily.at,now);

// The monitor merges renderer samples. A trusted input identifies the
// foreground at operation time, without identifying which window or user.
export function monitorLabel(nodeId,row,daily,now=Date.now()){
 if(!row||!['ok','alert'].includes(row.status)||!recentOperation(row.at,now))return '';
 const text=outcomeText(row);
 if(!text)return '';
 if(row.node!==nodeId)return '关联页面监测 · '+text;
 const foreground=row.origin==='foreground-input'&&currentDaily(daily,now);
 return (foreground?'前台监测 · ':'运行监测 · ')+text;
}

// A page may have a separate navigation alias or a shared renderer. Only
// the exact node can report its foreground operations.
export function withDailyReadout(node,info,daily,now=Date.now()){
 if(info.scope!=='node'||!node?.id||node.kind==='kb-doc'||node.kind==='lib-comp'||node.kind==='zone')return info;
 const label=dailyNodeLabel(daily,node.id,now);
 return {...info,dailyLabel:currentDaily(daily,now)?'上次核对 · '+label:label};
}

// AI-NODE: hub.map | 中枢运行态势 | #hub-view | center.map, center.wheel, center.readonly, center.domains, center.library, center.reading, center.city, center.module-evidence, hubreturn.reading, center.narrow
// AI-CHAIN: hub.map -> lib.domain | 二维拓扑、线路、平移和调用链 | center | center.neural
// AI-CHAIN: hub.map -> lib.canvas | 拓扑、指针锚点和世界展板共用相机 | center, hubreturn | center.map, hubreturn.reading
// AI-CHAIN: hub.map -> ui.chat-stream | 光圈星芒与统一交互反馈 | center, eyra | center.map
// AI-CHAIN: hub.map -> hub.knowledge | 中枢画布只读浏览活态知识库 | center | center.map, center.reading
// AI-CHAIN: hub.map -> hub.functions | 独立展示功能模板、角色和工具 | center | center.map
// AI-CHAIN: hub.map -> hub.library | 中枢画布展开与实时预览 UI 基建素材库 | center | center.map, center.library
// AI-CHAIN: hub.map -> hub.visualizers | 节点详情动态可视化引擎 | center | center.map
// AI-CHAIN: hub.map -> hub.desktop-host | 只读中枢桌面宿主桥接 | center | center.map, center.readonly
export function setupHubProgram(api,navigation,doc=document){
 const button=doc.getElementById('dock-hub'),page=doc.createElement('section'),win=doc.defaultView;
 page.id='hub-view';page.className='hub-desktop hub-map';page.hidden=true;
 page.innerHTML=`
  <div class="hub-canvas-shell">
   <h1 id="hub-title" class="hub-sr-only" tabindex="-1">中枢</h1>

    <div class="hub-stage canvas-surface" data-local-zoom tabindex="0" aria-label="Aieyra 中枢工程地图">
     <canvas class="hub-volume" aria-hidden="true" hidden></canvas>
     <div class="hub-world">
      <svg class="hub-network" data-lod="detail" role="group" aria-label="工程地图与依赖关系"></svg>
     </div>
     <p class="hub-empty-state" role="status" hidden></p>
     <div class="hub-zoom" data-orbit-control role="group" aria-label="画布缩放与复位"></div>
    <!-- AI-SPEC: hub.node-detail | 一次打开一张只读界面，图示、状态、关联与正文同屏连续阅读 | 知识库/00-项目蓝图共识与认知总纲.md -->
    <section class="hub-workbench" id="hub-node-card" tabindex="-1" hidden aria-labelledby="hub-node-name">
     <article class="hub-glass-box hub-node-detail">
      <header class="hub-block-head">
       <button type="button" class="hub-back-fab" id="hub-back-fab" aria-keyshortcuts="Escape" aria-label="返回地图" title="返回地图（Esc）">
      <svg viewBox="0 0 16 16" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8h-11M7.5 3l-5 5 5 5"/></svg>
       </button>
       <h2 class="hub-block-title hub-card-name" id="hub-node-name"></h2>
       <div class="hub-node-metrics">
        <span class="hub-stat hub-health" id="hub-health" role="img"><i></i><b></b></span>
        <span class="hub-stat" id="hub-score-ring" role="img">
         <svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11"/><circle cx="14" cy="14" r="11" pathLength="100" id="hub-score-arc" class="hub-ring-fg"/></svg>
         <b class="hub-card-score"></b>
        </span>
        <span class="hub-stat" id="hub-io" role="img">
         <svg viewBox="0 0 28 26" aria-hidden="true"><path d="M1 7h24m-4-4 4 4-4 4M27 19H3m4-4-4 4 4 4"/><path id="hub-io-in" d="M1 7h24" pathLength="100"/><path id="hub-io-out" d="M27 19H3" pathLength="100"/></svg>
         <b class="hub-card-io"></b>
        </span>
        <span class="hub-stat" id="hub-proof" role="img" hidden>
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v15H5zM8 2v4m4-4v4m4-4v4M8 13l3 3 5-6"/></svg><b></b>
        </span>
        <span class="hub-stat" id="hub-team" role="img" hidden>
         <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="3.3"/><path d="M3 20a7 7 0 0 1 14 0M16 5a3 3 0 0 1 0 6m2 3q4 1 4 6"/></svg><b></b>
        </span>
        <span class="hub-stat" id="hub-orders" role="img" hidden>
         <svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><b></b>
        </span>
        <span class="hub-stat" id="hub-catalog" role="img" hidden>
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/><path d="M10 7l3-3a5 5 0 0 1 7 7l-3 3M14 17l-3 3a5 5 0 0 1-7-7l3-3M8 16l8-8"/></svg><b></b>
        </span>
        <span class="hub-stat" id="hub-lines" role="img" hidden>
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H5V3Zm8 0v5h5M9 12h6m-6 4h4"/></svg><b></b>
        </span>
        <span class="hub-stat" id="hub-performance" role="img" hidden>
         <svg viewBox="0 0 46 24" aria-hidden="true"><path d="M9 20A15 15 0 1 1 37 20M23 16l7-7"/><polyline/></svg><b></b>
        </span>
       </div>
      </header>
      <div class="hub-node-content">
       <div id="hub-wire-status" role="status" hidden><strong>本地协议</strong><span></span><meter min="0" max="100" aria-label="本轮缓存比例"></meter></div>
       <div class="hub-doc-view" id="hub-doc-view" tabindex="0" role="region" aria-labelledby="hub-node-name"></div>
      </div>
     </article>
    </section>
   </div>
  </div>`;
 doc.getElementById('view-content').append(page);navigation.register(page.id);
 const find=s=>page.querySelector(s);
 const card=find('#hub-node-card');
 const wireBar=find('#hub-wire-status');
 let wireSignal=null;
 const recordPath='共识/07-协同记录与执行依据.md';

 const ZONE_META={
  ...HUB_ZONES,
  'runtime.immune':{...HUB_ZONES['runtime.immune'],label:captions['runtime.immune']},
 };
 const ZONE_DOCS={
  'dev.aidebug':'共识/模块/M08-中枢双区与AIDEBUG治理.md',
  'dev.knowledge':'00-开发区总纲.md',
  'dev.library':'素材库/UI基建索引.md',
  'dev.functions':'功能素材库/功能基建索引.md',
  'runtime.core':'共识/模块/M01-核心内核与存储持久化.md',
  'runtime.shell':'共识/模块/M02-桌面外壳与顶栏导航.md',
  'runtime.chat':'共识/模块/M04-联系人通讯录与群聊.md',
  'runtime.settings':'共识/模块/M05-设置外观与光圈动效.md',
  'runtime.immune':'共识/模块/M07-运行期免疫与系统通知中心.md',
 };
 const REGION_ROOTS={'dev.knowledge':'hub.knowledge','dev.library':'hub.library','dev.functions':'hub.functions','runtime.immune':'runtime.immune'};
 const CORE_RADIUS={'hub.functions':10,'hub.library':11,'hub.knowledge':7,'hub.map':6,'hub.engine':6,'core.rpc':5,'desktop.ipc':5,'os.home':5,'runtime.immune':4};
 const ZONE_GLYPHS={
  'dev.aidebug':'<circle cx="0" cy="0" r="3.4"/><path d="M0 -6.4V-4.6M0 4.6V6.4M-6.4 0H-4.6M4.6 0H6.4"/>',
  'dev.knowledge':'<path d="M-4.6 -4.6H1.2L4.6 -1.2V4.8H-4.6Z"/><path d="M-2.4 -0.4H2.2M-2.4 2.1H1.4"/>',
  'dev.functions':'<rect x="-6" y="-2" width="4" height="4" rx="1"/><rect x="2" y="-6" width="4" height="4" rx="1"/><rect x="2" y="2" width="4" height="4" rx="1"/><path d="M-2 0H0V-4H2M0 0V4H2"/>',
  'dev.library':'<rect x="-5.2" y="-5.2" width="4.2" height="4.2" rx="1"/><rect x="1" y="-5.2" width="4.2" height="4.2" rx="1"/><rect x="-5.2" y="1" width="4.2" height="4.2" rx="1"/><rect x="1" y="1" width="4.2" height="4.2" rx="1"/>',
  'runtime.core':'<polygon points="0,-6 5.2,-3 5.2,3 0,6 -5.2,3 -5.2,-3"/><circle cx="0" cy="0" r="1.8"/>',
  'runtime.shell':'<rect x="-5.5" y="-4.5" width="11" height="9" rx="1.8"/><path d="M-5.5 -1.4H5.5"/>',
  'runtime.chat':'<path d="M-5.2 -3.8H5.2V2.6H0.4L-2.8 5.2V2.6H-5.2Z"/>',
  'runtime.settings':'<circle cx="0" cy="0" r="2.2"/><path d="M0 -5.6V-3.9M0 3.9V5.6M-5.6 0H-3.9M3.9 0H5.6M-4 -4L-2.7 -2.7M2.7 2.7L4 4M-4 4L-2.7 2.7M2.7 -2.7L4 -4"/>',
  'runtime.immune':'<path d="M0 -5.8L4.8 -3.6V0.8C4.8 3.6 2.8 5.3 0 6.2C-2.8 5.3 -4.8 3.6 -4.8 0.8V-3.6Z"/>',
 };
 // Shared UI components reuse their registered line symbol. Distinct tools
 // keep a stable silhouette even when they belong to the same district.
 const sourceGlyph={
  core:'core.storage',desktop:'core.desktop',workspace:'workspace.canvas',link:'link.entry',
  browser:'browser.entry',home:'os.home',settings:'settings.main',programs:'desktop.extensions',
  api:'api.models',tool:'hub.local',theme:'desktop.theme',shared:'ui.entry',
  assembly:'core.launch',aidebug:'hub.audit'
 };
 const NODE_GLYPHS={
  'core.desktop':'M-5 -4H5V3H-5ZM0 3V5M-3 5H3M-2 -1H2',
  'core.image-service':'M-5 -4H5V4H-5ZM-5 3L-1 -1 1 1 3 -1 5 1M-2 -2h.1',
  'core.compact':'M-5 -5L-1 -1M-1 -4V-1H-4M5 5L1 1M1 4V1H4M-5 5L-1 1M5 -5L1 -1',
  'core.protocol':'M-2 -4H-4V4H-2M2 -4H4V4H2M-2 0H2M0 -2L2 0 0 2',
  'core.codec':'M-3 -3L-6 0 -3 3M3 -3L6 0 3 3M1 -5L-1 5',
  'core.sanitizer':'M-5 -4H5L1 0V4L-1 5V0ZM3 3H6M4.5 1.5V4.5',
  'hub.desktop-host':'M-5 -4H5V3H-5ZM-2 5H2M-2 -2L0 0 -2 1M1 1H3',
  'hub.visualizers':'M-6 0Q0 -8 6 0Q0 8 -6 0ZM1.5 0A1.5 1.5 0 1 1 -1.5 0A1.5 1.5 0 1 1 1.5 0',
  'hub.library-preview':'M-5 -4H5V4H-5ZM-1.5 -2L2 0 -1.5 2Z',
  'hub.live':'M-3 -3Q-6 0 -3 3M3 -3Q6 0 3 3M0 -1A1 1 0 1 1 -.01 -1ZM0 1V5',
  'hub.runtime-health':'M0 5L-5 0Q-7 -6 -2 -5L0 -3 2 -5Q7 -6 5 0ZM-4 0H-2L-1 -1 0 1 1 0H3',
  'hub.subsystems':'M-2 -5H2V-2H-2ZM0 -2V0M-4 2V0H4V2M-5 2H-2V5H-5ZM2 2H5V5H2Z',
  'hub.agent-bridge':'M-5 4V-3M5 4V-3M-5 2Q0 -6 5 2M-5 -3Q0 1 5 -3',
  'hub.config-sanitizer':'M-5 -4H5L1 0V4L-1 5V0ZM2 3L3 4 5 2',
  'hub.ecosystem':'M-5 0A5 3 0 1 0 5 0A5 3 0 1 0 -5 0M0 -5A3 5 0 1 0 0 5A3 5 0 1 0 0 -5',
  'hub.mcp-server':'M-3 -5V-2M3 -5V-2M-4 -2H4V0Q4 3 0 3T-4 0ZM0 3V5',
  'topbar.account.card':'M-5 -4H5V4H-5ZM-3 2Q-2 -1 -1 2M-2 -2V-1M1 -1H3M1 1H3',
  'desktop.records':'M-4 -4H3V5H-4ZM-2 -1H1M-2 2H1M0 -6H5V1',
  'browser.surface':'M-5 -4H5V4H-5ZM-5 -1H5M-3 -2.5H-2.8M-1 1H3',
  'eyra.pages':'M-5 -4H2V3H-5ZM-2 5H5V-2M-3 -1H0',
  'eyra.selection':'M-5 -2V-5H-2M2 -5H5V-2M-5 2V5H-2M-1 -1L5 1 2 2 1 5Z',
  'ui.entry':'M-5 -4H5V4H-5ZM-5 -1H5M-2 -1V4M0 1H3',
  'workspace.entry':'M-5 -3H5V4H-5ZM-2 -3V-5H2V-3M-5 0H5M0 0V1',
  'operations.entry':'M-5 4V-4M-5 4H5M-3 1L-1 -2 1 0 5 -4M2 -4H5V-1',
  'browser.entry':'M5 0A5 5 0 1 1 -5 0A5 5 0 1 1 5 0M-5 0H5M0 -5Q-4 0 0 5Q4 0 0 -5',
  'hub.entry':'M-5 3L0 -4 5 3ZM0 -4V1M-5 3L0 1 5 3',
  'operations.canvas':'M-5 -4H5V4H-5ZM-3 2V0M0 2V-2M3 2V-1',
  'workspace.canvas':'M-5 -4H5V4H-5ZM-3 -2H0V0H-3ZM0 -1H2V2',
  'executor.entry':'M-5 -4H5V4H-5ZM-3 -2L-1 0 -3 2M0 2H3',
  'ui.preview':'M-5 -1V-4H-2M2 -4H5V-1M-5 1V4H-2M2 4H5V1M-1 -2L2 0 -1 2Z',
  'settings.profile':'M2 -3A2 2 0 1 1 -2 -3A2 2 0 1 1 2 -3M-5 5Q-5 0 1 1M1 4L2 5 5 2',
  'api.providers':'M-5 -4H5V-1H-5ZM-5 1H5V4H-5ZM-3 -2.5H-2M-3 2.5H-2',
  'desktop.notifier':'M-5 2L-3 0V-2Q-3 -5 0 -5Q3 -5 3 -2V0L5 2ZM-1 4Q0 6 1 4',
  'topbar.usage':'M-5 3A5 5 0 1 1 5 3M0 1L3 -2M-2 4H2',
  'lib.chat-reading':'M-4 -4H4V4H-4ZM-2 -2H2M-2 0H2M-2 2H0',
  'matrix.computer':'M-5 -4H5V3H-5ZM-2 5H2M-2 -1L2 1H0V2Z',
  'matrix.library':'M-5 -4H-2V5H-5ZM0 -5V5M2 -4L5 5',
  'contacts.editor':'M-5 2L2 -5 5 -2 -2 5H-5ZM0 -3L3 0M1 5H5',
  'link.retirement':'M-5 -4H5V-1H-5ZM-4 -1V5H4V-1M-1 1H1',
  'link.lino':'M-5 -3H5V4H-5ZM0 -5V-3M-2 0V1M2 0V1M-1 2H1',
  'os.home':'M-6 0L0 -5 6 0M-4 -1V5H-1V2H1V5H4V-1',
  'os.matrix':'M-5 -5H-1V-1H-5ZM1 -5H5V-1H1ZM-5 1H-1V5H-5ZM1 1H5V5H1Z',
  'os.desktop':'M-5 -4H5V3H-5ZM-5 1H5M0 3V5M-2 5H2',
  'os.matrix-library':'M-5 -4H-1V0H-5ZM1 -4H5V0H1ZM-5 2H5M-5 4H3',
  'os.servers':'M-5 -5H5V-1H-5ZM-5 1H5V5H-5ZM-3 -3H-2M-3 3H-2',
  'os.tasks':'M-5 -3L-4 -2 -2 -4M0 -3H5M-5 2L-4 3 -2 1M0 2H5',
  'workspace.artist':'M-2 1L3 -5 5 -3 -1 3M-2 1Q-5 1 -5 5Q-1 5 -1 3Z',
  'workspace.receipt':'M-4 -5H4V5L2 4 0 5 -2 4 -4 5ZM-2 -1L0 1 2 -2',
  'workspace.original':'M-5 -4H5V4H-5ZM-5 2L-2 -1 0 1 2 0 5 3M2 -2H2.1',
  'halo.instrument':'M5 0A5 5 0 1 1 -5 0A5 5 0 1 1 5 0M-3 0H-1L0 -2 1 2 2 0H3',
  'desktop.theme':'M0 -5A5 5 0 1 0 0 5A5 5 0 1 0 0 -5ZM0 -5V5M2 -2V2',

  'core.launch':'M-4 5V-1L0 -6 4 -1V5M-4 2H4M0 0V2',
  'core.storage':'M-5 -3C-5 -6 5 -6 5 -3V3C5 6 -5 6 -5 3ZM-5 -3C-5 0 5 0 5 -3M-5 0C-5 3 5 3 5 0',
  'core.rpc':'M-5 -2H5M2 -5L5 -2 2 1M5 3H-5M-2 0L-5 3 -2 6',
  'core.usage':'M-5 5H5M-4 1V3M0 -4V3M4 -1V3',
  'core.config':'M-5 -3H5M-5 0H5M-5 3H5M-2 -4V-2M2 -1V1M0 2V4',
  'core.provider':'M-5 1L-1 -3Q0 -4 1 -3L5 1M-2 0L0 2 2 0M0 2V5',
  'core.history':'M-4 -5H4V5H-4V-5ZM-1 -2H2M-1 1H2',
  'hub.engine':'M-5 -5H5V5H-5ZM-5 0H-2L0 -3 2 3 3 0H5',
  'hub.map':'M-5 -4L-2 -5 2 -3 5 -4V4L2 5 -2 3 -5 4ZM-2 -5V3M2 -3V5',
  'hub.audit':'M-5 -5H5V5H-5ZM-2 0L0 2 3 -2',
  'hub.replays':'M-4 0A4 4 0 1 1 -2 4M-5 2L-4 -1 -1 0M-1 -2L2 0 -1 2Z',
  'hub.coverage':'M-5 -5H-2M-5 -5V-2M5 -5H2M5 -5V-2M-5 5H-2M-5 5V2M5 5H2M5 5V2M-2 0L0 2 3 -1',
  'hub.local':'M-5 -4H5V4H-5ZM-3 -1L-1 0 -3 1M0 2H3',
  'desktop.shell':'M-5 -4H5V4H-5ZM-5 -1H5M-2 1V4',
  'desktop.ipc':'M-5 -4H-1V0H-5ZM1 0H5V4H1ZM-1 -2H3V0M1 2H-3V0',
  'desktop.overlay':'M-5 -5H2V2H-5ZM-2 4V5H5V-2H4',
  'desktop.tip':'M-5 -4H5V2H0L-3 5V2H-5ZM-2 -1H2',
  'desktop.extensions':'M-5 -5H0V0H-5ZM1 -5H5V-1H1ZM-5 1H-1V5H-5ZM1 3H5M3 1V5',
  'topbar.account':'M2 -3A2 2 0 1 1 -2 -3A2 2 0 1 1 2 -3M-5 5C-5 0 5 0 5 5',
  'contacts.drawer':'M-5 -4H5V4H-5ZM-2 -4V4M0 -1H3M0 1H3',
  'contacts.session':'M-5 -4H5V2H1L-2 5V2H-5ZM-2 -1H2',
  'contacts.groups':'M1 -3A1.5 1.5 0 1 1 -2 -3A1.5 1.5 0 1 1 1 -3M-5 4C-5 0 4 0 4 4M3 -4Q6 -4 5 -1M4 1Q6 2 6 4',
  'eyra.history':'M-4 -2A5 5 0 1 1 -4 3M-5 -4V-1H-2M0 -3V0L2 1',
  'eyra.search':'M2 -1A3 3 0 1 1 -4 -1A3 3 0 1 1 2 -1M1 1L5 5',
  'eyra.send':'M-5 -4L5 0 -5 4 -3 0ZM-3 0H5',
  'link.entry':'M-1 3L-2 4A2.5 2.5 0 0 1 -5 1L-2 -2M1 -3L2 -4A2.5 2.5 0 0 1 5 -1L2 2M-2 2L2 -2',
  'link.canvas':'M-5 -3H-1V1H-5ZM1 -1H5V3H1ZM-1 -1L1 1',
  'link.presence':'M-5 0H-2L0 -4 2 4 3 0H5',
  'link.sharing':'M-5 -2L0 -5 5 -2 0 1ZM-5 1L0 4 5 1',
  'link.channel':'M-5 -2H5L2 -5M5 2H-5L-2 5',
  'link.adapter':'M-1 -4H-5V4H-1M1 -4H5V4H1M-2 0H2',
  'settings.main':'M-5 -3H5M-5 2H5M-1 -5V-1M2 0V4',
  'settings.look':'M-5 4L2 -3M-1 0L3 -4 5 -2 1 2ZM-5 4V5H-3',
  'settings.model-editor':'M-5 -5H5V5H-5ZM-3 2L-1 0 1 1 3 -2',
  'api.models':'M-5 -2L0 -5 5 -2 0 1ZM-5 1L0 4 5 1',
  'runtime.immune':'M0 -5L5 -3V1Q4 4 0 6Q-4 4 -5 1V-3ZM-2 0L0 2 3 -2',
  'api.records':'M-5 -5H5V5H-5ZM-2 -2H3M-2 0H3M-2 2H2',
 };
 const registeredForms={
  'ui.chat-stream':'ui.chat-stream','ui.crop':'id.image-crop','ui.halo':'id.role-ring',
  'lib.agent-sidebar':'box.agent-sidebar',
  'lib.canvas':'box.infinite-canvas','lib.os-window':'box.os-window','lib.pagination':'ctrl.pagination',
  'lib.domain':'box.spatial-domain','ui.surface-menu':'box.menu','eyra.chat-column':'id.chat-column',
  'lib.select':'ctrl.glass-select','topbar.notices':'fb.immune-notices','lib.thought':'id.thought-view',
  'lib.range':'ctrl.range','lib.model-tip':'box.native-tip',
 };
 function glyphForNode(node,zId){
  const key=registeredForms[node.id];
  if(key){
   const path=branchSymbol({kind:'lib-comp',component:{id:key}})?.[1];
   if(path)return '<path d="'+path+'"/>';
  }
  const symbol=branchSymbol(node);
  if(symbol?.[1])return `<path d="${symbol[1]}"/>`;
  if(NODE_GLYPHS[node.id])return `<path d="${NODE_GLYPHS[node.id]}"/>`;
  if(node.id===growthId)return '<path d="M0 6V1C0-4 2.5-5.5 6-6C6-2 4 0 0 0M0 3C-4 3-6 1-6-3C-2.5-3 0-1 0 3Z"/>';
  if(node.id===heartId)return '<path d="M-6 0H-3L-1.5 -3.7 .6 3.8 2.4 -1.5 3.2 0H6"/>';
  if(node.kind==='motion-sample')return '<path d="M-3 -5L5 0L-3 5Z"/>';
  if(node.kind==='function-card')return node.card.type==='role'?'<circle cy="-2" r="2.6"/><path d="M-5 5Q-5 1 0 1Q5 1 5 5"/>':
   node.card.type==='tool'?'<path d="M-2 -5L-5 0L-2 5M2 -5L5 0L2 5"/>':'<path d="M-5 -4H-1V0H-5ZM1 0H5V4H1ZM-1 -2H3V0"/>';
  if(node.form)return '<path d="'+componentSymbol(node)+'"/>';
  if(node.kind==='kb-doc')return '<path d="M-4.4 -5H1L4.4 -1.6V5H-4.4Z"/><path d="M-2.2 0H2.2M-2.2 2.4H1.2"/>';
  if(node.kind==='lib-comp')return '<rect x="-4.8" y="-4.8" width="9.6" height="9.6" rx="2"/><circle cx="0" cy="0" r="2"/>';
  return ZONE_GLYPHS[zId]||'<circle cx="0" cy="0" r="3"/>';
 }
 function zoneOf(node){
  if(node?.zone&&ZONE_META[node.zone])return node.zone;
  return zoneOfNode(node?.id||'');
 }

 let generation=0,timer=0,last=null,daily=null,revision='',pinnedNodeId='';
 let nodeEls=new Map(),edgeEls=[],edgeIndex=new Map(),nodeAdj=new Map(),nodePos=new Map(),nodesMap=new Map();
 let focusedNodes=new Set(),focusedEdges=new Set();
 let signalPulses=[],signalRipples=[],signalRaf=0,pendingSignals=[],lastLinkSeatSig='';
 let overlayBounds=null,lastUserCameraAt=0;
 let plane=board,graphWidth=board.viewW,graphHeight=board.viewH,unsubTelemetry=null;
 let metrics=null,lastZoomAttr='',lastPanAttr='',moveSettleTimer=0,worldTransform='',detailStep=-1;
 let cachedStageRect=null;
 let maxEdgeDegree=2;
 const stageEl=find('.hub-stage'),worldEl=find('.hub-world'),svg=find('svg.hub-network');
 const emptyState=find('.hub-empty-state');
 const motionPref=win.matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>motionPref.matches||doc.body.classList.contains('reduce-motion');
 const noActivity=()=>({running:null,tasks:null,orders:null,link:null,ledger:null,service:null,linkObservedAt:null,taskSampledAt:null,ledgerObservedAt:null});
 let hubActivity=noActivity(),lastSense=null,updateActivityVisualizer=null,updateTelemetryVisualizer=null,updateBrief=null;
 const chip=createChip({win,active:()=>!page.hidden&&!doc.hidden,reduced,observe:sense=>{lastSense=sense;updateBrief?.();},
  moments:sense=>hubMoments(hubActivity,sense)});
 function syncActivity(patch){
  hubActivity={...hubActivity,...patch};
  if(page.hidden||doc.hidden)return;
  insightsHandle?.updateActivity?.(hubActivity);
  updateBrief?.();
  updateActivityVisualizer?.(hubActivity);
  if(inspection){
   if(inspection.moments)inspection.moments=activityAt(inspection.id);
   if(inspection.directReadout&&inspection.type==='zone'){
    const reg=districts.get(inspection.id);
    if(reg)inspection.directReadout=directReadoutFor({...reg.root,region:true,zone:inspection.id},reg.list);
   }else if(inspection.directReadout&&nodesMap.has(inspection.id)){
    inspection.directReadout=directReadoutFor(nodesMap.get(inspection.id));
   }
   if(inspection.moments||inspection.directReadout)readout.show(inspection);
  }
  chip.activity();
 }
 const range={min:.26,max:72};
 const camera=createCanvasCamera({...range,clock:win,reduced,paint:applyCam});
 const zoomBar=find('.hub-zoom');
 const panelDrag=bindInspectionDrag(card,()=>metrics?.panelArea,paintPanel);
 let hover,inspection=null,selectedDistrict=null,overlayFocus='';
 const circuits=createCircuitLayer(svg,reduced);
 const toolbar=createCanvasToolbar(zoomBar,{...range,setControlIcon,
  fitLabel:'复位',fit(){resetCam();stageEl.focus({preventScroll:true});},
  zoom:factor=>zoomCanvas(-Math.log(factor)/.0016,{x:graphWidth/2,y:graphHeight/2}),
 });
 for(const [id,b] of Object.entries(toolbar.controls))b.id='hub-zoom-'+id;
 const origin={x:0,y:0,scale:1};
 let panelBox=null,panelRect=null,inspected=null,disposeVisualizer=null,inspectionOrigin=null,closingCard=null;

 let orderSummary={state:'',waiting:0,active:0};
 const labels=createRouteLabels({world:worldEl,open(id){
  // The route control disappears with its layer on activation. Keep
  // Escape inside the hub, even if that control just lost DOM focus.
  focusAndInspectNode(id);
  if(pinnedNodeId===id&&!card.hidden)focusInspection();
 }}),names=createNeuralNames();
 function paintLabels(){
  if(stageEl.dataset.orbiting||camera.moving||stageEl.dataset.dragging==='true'||stageEl.dataset.moving)return;
  const controls=metrics&&bankFocus&&!orbit.tracing?
   {x:metrics.width/2-140,y:metrics.height-64,w:280,h:64}:null;
  if(metrics&&!page.hidden&&!doc.hidden){
   const keyboard=doc.activeElement?.matches('.hub-neuron:focus-visible')?doc.activeElement.dataset.node:'';
   const cam=camera.state,unit=metrics.scale*cam.scale;
   const cores=[...growth.badges],keep=[];
   if(lens)for(const {block} of codeDistrictEls){
    const q=lens.point(block.center),k=unit*lens.zoom;
    const x=metrics.x+cam.x*metrics.scale+unit*q.x,y=metrics.y+cam.y*metrics.scale+unit*q.y;
    const box=r=>({x:x-r,y:y-r,w:2*r,h:2*r});
    cores.push(box(k*block.radius));
    if(keyboard)keep.push(box(k*block.extent));
   }
   names.update(nodePos,unit,stageEl.dataset.station,cam,focusId,metrics,controls,keyboard,keep,cores);
  }
  const occupied=paintDistrictLabels(controls);
  const trace=orbit.tracing?.ids;
  const route=trace?.length&&trace.every(id=>imagePath.includes(id))?trace:null;
  labels.update({metrics,cam:camera.state,route,points:nodePos,order:orderSummary,occupied,
   active:!pinnedNodeId&&!page.hidden&&!doc.hidden&&(!trace||!!route)});
 }
 let activityRouter,physical=new Map(),districts=new Map(),lens=null,focusId='',traced=null;
 let traceTags,tagKey='',directory=cityIndex(null),codeCityData=null,codeCityLayout=null,codeFocusId='',codeTraced=null,codeDistrictEls=[];
 const orbit=createNeuralOrbit({stage:stageEl,world:worldEl,svg,reset:resetCam,
  active:()=>!!metrics&&!!lens&&!page.hidden&&!doc.hidden&&!guide.expanded&&!stageEl.dataset.dragging&&!panelDrag.busy,
  flight(){
   const {x,y,scale}=camera.state;
   const mx=((metrics.width/2-metrics.x)/metrics.scale-x)/scale;
   const my=((metrics.height/2-metrics.y)/metrics.scale-y)/scale;
   const zoom=scale*lens.zoom;
   return {aim:lens.aim(mx,my),zoom,reduced:reduced()};
  },
  paint:projectNeurons,traceChanged(ids,codeIds=null){traced=ids;codeTraced=codeIds;paintPlane();},orienting(){stopCamAnim();stopSignalLoop();},
  finish(){stageEl.focus({preventScroll:true});},back:backFromTrace});
 const guide=createCityGuide({stage:stageEl,select:selectCity,back:leaveArea,prepare(){
  hover?.cancel();orbit.stop();stopCamAnim();
 },onClose(){hover?.cancel();},liveStatus:rows=>{
  const out=new Map();
  const senseState=readLocalSenseSnapshot(win);
  const shared={checkRows:last?.checkRows||null,buildId:last?.buildId||null,senseState,activity:hubActivity,telemetry:wireSignal||last?.telemetry||null,requestTelemetry:last?.requestTelemetry||null,hostTelemetry:last?.hostTelemetry||null,checkedAt:last?.checkedAt||null};
  for(const row of rows||[]){
   if(row.type!=='节点'||!row.data||row.data.kind)continue;
   const info=buildNodeDirectReadout({node:row.data,...shared});
   if(info.targetId!==row.id&&nodesMap.has(info.targetId)&&info.basis==='live')continue;
   if(['alert','watch','rising','stale'].includes(info.status))out.set(row.id,info.status);
  }
  return out;
 }});
 let growth;
 const volume=find('.hub-volume');
 const renderer=createNeuralRenderer(volume,enabled=>{
  volume.hidden=!enabled;
  stageEl.dataset.renderer=enabled?'canvas2d':'recovery';
  if(!enabled){stopSignalLoop();hover?.cancel();}
  else if(lens)for(const edge of edgeEls)edge.el.removeAttribute('d');
  if(physical.size&&lens)projectNeurons(true);
 });
 function paintPlane(cam=camera.state,now=win.performance.now()){
  stageEl.toggleAttribute('data-code-focus',!!(codeFocusId||codeTraced?.size));
  if(!metrics||page.hidden||stageEl.hidden||doc.hidden)return;
  const {width,height,x,y,scale}=metrics;
  growth?.drawMarks((id,place,margin=80)=>{
   if(!lens)return null;
   if(place||id===growthId){
    const pos=place||physical.get(growthId);
    if(!pos)return null;
    const q=lens.point(pos);
    const px=x+(cam.x+q.x*cam.scale)*scale,py=y+(cam.y+q.y*cam.scale)*scale;
    return px< -margin||px>width+margin||py< -margin||py>height+margin?null:{x:px,y:py,k:scale*cam.scale*lens.zoom,world:pos};
   }
   const lot=cityLot(id);
   if(!lot)return null;
   const point=lens.point(lot);
   const px=x+(cam.x+point.x*cam.scale)*scale,py=y+(cam.y+point.y*cam.scale)*scale;
   return px<0||px>width||py<0||py>height?null:{x:px,y:py,world:lot};
  },width,height,metrics.toolsBox,cam.scale>=range.max-.001,activityRouter,(left,top,w,h)=>{
   // File badges are optional. Keep the dock, source cores and the two
   // live readings clear, without measuring the DOM during a pan.
   if(left<metrics.dock.width&&top+h>metrics.dock.y)return true;
   const unit=scale*cam.scale*lens.zoom;
   const dx=x+scale*(cam.x+cam.scale*lens.tx),dy=y+scale*(cam.y+cam.scale*lens.ty);
   const intersects=(cx,cy,rx,ry)=>Math.abs(left+w/2-cx)<w/2+rx&&Math.abs(top+h/2-cy)<h/2+ry;
   for(const {block} of codeDistrictEls){
    const r=block.radius*unit+3;
    if(intersects(dx+block.center.x*unit,dy+block.center.y*unit,r,r))return true;
   }
   const heart=plane.sensing;
   return intersects(dx+heart.x*unit,dy+(heart.y+108)*unit,225*unit,320*unit);
  });
  if(!renderer.available)return;
  renderer.paint(lens,{width,height,x:x+cam.x*scale,y:y+cam.y*scale,
   scale:scale*cam.scale,relative:cam.scale,ratio:win.devicePixelRatio||1},{
   station:stageEl.dataset.station,trace:traced,codeTrace:codeTraced,focus:overlayFocus?'':focusId,overlayFocus,
   codeFocus:codeFocusId,status:orderBadge(orderSummary),
   moving:!!(camera.moving||stageEl.dataset.orbiting||stageEl.dataset.dragging||stageEl.dataset.moving),
   pulses:signalPulses,ripples:signalRipples,inspection:selectedDistrict,now,wireSignal,
  });
 }
 const domain=createSpatialDomain({nodes:()=>[card.querySelector('.hub-glass-box')],mount(){},release(){},reduced,
  revealRight:true,state:phase=>{card.dataset.phase=phase;}});
 const projectionCache=new Map();
 let settledLens;

 function projectNeurons(settled,repainting=false){
  if(!physical.size||!svg.firstElementChild)return;
  const station=stageEl.dataset.station;
  lens=orbit.lens(graphWidth,graphHeight);
  const nodesLayer=svg.querySelector('.hub-nodes');
  // A fixed plane can move the entire hit layer with one affine transform.
  // Write individual positions only when travel ends (or on SVG recovery).
  if(!settled&&settledLens&&nodesLayer&&renderer.available){
   const k=lens.zoom/settledLens.zoom;
   const transform='translate('+(lens.tx-k*settledLens.tx)+' '+(lens.ty-k*settledLens.ty)+') scale('+k+')';
   nodesLayer.setAttribute('transform',transform);
   circuits.layer.setAttribute('transform',transform);
   syncDetail(camera.state.scale*lens.zoom);paintPlane();return;
  }
  nodesLayer?.removeAttribute('transform');
  circuits.layer.removeAttribute('transform');
  settledLens=lens;
  const projected=lens.project(physical,projectionCache);
  for(const {core,block} of codeDistrictEls){
   const q=lens.point(block.center);
   core.setAttribute('transform','translate('+q.x+' '+q.y+') scale('+q.scale+')');
  }
  if(settled)circuits.project(lens);
  if(settled)for(const [zone,reg] of districts)reg.el.toggleAttribute('data-current',zone===station);
  syncDetail(camera.state.scale*lens.zoom);
  if(!repainting)paintPlane();
  for(const [id,q] of projected){
   const p=nodePos.get(id),g=nodeEls.get(id);
   if(!p||!g)continue;
   p.x=q.x;p.y=q.y;p.magnification=q.scale;
   const transform='translate('+q.x.toFixed(2)+' '+q.y.toFixed(2)+') scale('+q.scale.toFixed(5)+')';
   if(g.getAttribute('transform')!==transform)g.setAttribute('transform',transform);
   if(settled&&p.region)p.legend=lens.point(districts.get(p.zone).legend);
   if(settled)g.toggleAttribute('data-distant',!!station&&p.zone!==station);
  }
  // All targets lie on the same plane. Keep DOM order and keyboard focus stable.
  if(!renderer.available)for(const edge of edgeEls){
   const pts=edge.path.map(p=>lens.point(p));
   edge.el.setAttribute('d','M'+pts[0].x+' '+pts[0].y+'C'+pts.slice(1).map(p=>p.x+' '+p.y).join(' '));
  }
  if(!settled)return;
  if(inspected&&codeFocusId&&cityLot(codeFocusId))Object.assign(inspected.p,lotPoint(cityLot(codeFocusId)));
  tagKey=null;names.invalidate();
  if(orbit.tracing)orbit.mark(orbit.tracing.ids,orbit.tracing.label,orbit.tracing.from,orbit.tracing.codeIds);
  if(!repainting)paintLabels();
 }
 const bankLabels=[];
 // A keyboard title is a real label with a collision box, even when a
 // detail card returns focus to an otherwise anonymous overview point.
 stageEl.addEventListener('focusin',ev=>{
  if(ev.target.matches('.hub-neuron:focus-visible'))paintLabels();
 });
 stageEl.addEventListener('focusout',ev=>{
  if(ev.target.matches('.hub-neuron')&&!ev.relatedTarget?.matches?.('.hub-neuron'))paintLabels();
 });
 // Region captions and package names are screen-sized even at high magnification.
 // A caption owns the same click target as its terminal, never a hover card.
 function paintDistrictLabels(controls){
  if(!metrics||!lens||camera.moving||stageEl.dataset.dragging||stageEl.dataset.moving)return;
  const {width,height,scale}=metrics,cam=camera.state,zoom=scale*cam.scale;
  const tx=metrics.x+scale*cam.x,ty=metrics.y+scale*cam.y;
  const occupied=[metrics.toolsBox,{x:0,y:metrics.dock.y,w:metrics.dock.width,h:height-metrics.dock.y},...growth.badges];
  bankLabels.length=0;
  for(const p of nodePos.values()){
   const box=p.neuralTitle?.box;
   if(box)occupied.push({...box,x:box.x+tx,y:box.y+ty});
   if(p.heart){
    const voice=readingBounds(tx+p.x*zoom,ty+p.y*zoom,zoom*(p.magnification||1));
    if(voice)occupied.push(voice);
   }
  }
  paintTraceTags(zoom,tx,ty,width,height);
  const unit=zoom*lens.zoom,blocked=codeTraced?.size||pinnedNodeId||stageEl.dataset.station;
  const ox=tx+lens.tx*zoom,oy=ty+lens.ty*zoom;
  const modes=new Map();
  for(const {block,core,sites} of codeDistrictEls){
   const x=ox+block.center.x*unit,y=oy+block.center.y*unit,r=block.extent*unit;
   const spacing=(sites[0]?.radius||0)*unit;
   const focused=bankFocus===block;
   const detail=bankLabelMode(block.width*unit,width,cam.scale*lens.zoom,spacing,focused,height)==='files';
   const mode=blocked?'':detail?'files':r>=5&&cam.scale*lens.zoom>=.72||focused||doc.activeElement===core?'bank':'';
   modes.set(block,mode);
   if(x+r<0||x-r>width||y+r<0||y-r>height)continue;
   if(detail){
    for(const p of sites){
     const cx=ox+p.x*unit,cy=oy+p.y*unit;
     if(cx+spacing<0||cy+spacing<0||cx-spacing>width||cy-spacing>height)continue;
     occupied.push({x:cx-spacing,y:cy-spacing,w:2*spacing,h:2*spacing,files:true});
    }
   }
   const pad=detail?block.radius*unit:r;
   occupied.push({x:x-pad,y:y-pad,w:2*pad,h:2*pad,files:true});
  }
  for(const p of nodePos.values()){
   const x=tx+p.x*zoom,y=ty+p.y*zoom,k=zoom*(p.magnification||1),r=p.radius*k;
   if(x+r<0||y+r<0||x-r>width||y-r>height)continue;
   if(p.growth){
    const a=plane.growth.rx*k+Math.max(8,51*k),b=(plane.growth.ry+74)*k;
    occupied.push({x:x-a,y:y-b,w:2*a,h:2*b+15});
   }else occupied.push({x:x-r,y:y-r,w:2*r,h:2*r});
  }
  guide.setArea(bankFocus);
  if(controls)occupied.push(controls);
  for(const {el,block,sites} of codeDistrictEls){
   const spacing=(sites[0]?.radius||0)*unit;
   const mode=modes.get(block);
   if(el.style.display!==(mode?'':'none'))el.style.display=mode?'':'none';
   if(!mode)continue;
   const expanded=mode==='files';
   // Names must leave the surrounding file marks available to the pointer.
   const gap=expanded?5:2;
   let n=0;
   const show=(posX,posY,label,hit,font=12,dy=0)=>{
    const x0=tx+posX*zoom,y0=ty+posY*zoom+dy;
    if(x0<0||x0>width||y0<0||y0>height)return;
    const h=font+(expanded?8:5),w=labelUnits(label)*font+(expanded?16:7);
    const siteX=expanded?ox+hit.x*unit:x0;
    const x=Math.max(5,Math.min(width-w-5,x0-w/2)),y=y0-h/2;
    if(x<4||x+w>width-4||y<4||y+h>height-4||
       occupied.some(box=>{
        const pad=box.files?1.5:gap;
        return x<box.x+box.w+pad&&x+w+pad>box.x&&y<box.y+box.h+pad&&y+h+pad>box.y;
       }))return;
    let g=el.children[n++];
    if(!g){
     g=doc.createElementNS(svg.namespaceURI,'g');
     const bg=doc.createElementNS(svg.namespaceURI,'rect'),text=doc.createElementNS(svg.namespaceURI,'text');
     bg.setAttribute('rx','5');text.setAttribute('text-anchor','middle');
     const lead=doc.createElementNS(svg.namespaceURI,'line');
     lead.setAttribute('stroke','var(--bank-accent)');lead.setAttribute('opacity','.58');
     g.append(bg,text,lead);el.append(g);
    }
    const [rect,text,lead]=g.children;
    const ax=expanded?siteX:ox+block.center.x*unit,ay=expanded?y0-dy:oy+block.center.y*unit;
    const ex=ax-x-w*.5,ey=ay-y-h*.5,dist=Math.hypot(ex,ey)||1;
    const offset=expanded?spacing:block.extent*unit;
    const start=Math.min((w/2+1)/Math.abs(ex||.001),(h/2+1)/Math.abs(ey||.001));
    lead.setAttribute('x1',ex*start);lead.setAttribute('y1',ey*start);
    lead.setAttribute('x2',ex*(1-offset/dist));lead.setAttribute('y2',ey*(1-offset/dist));
    lead.style.display=expanded||dist*(1-start)-offset>5?'':'none';
    const transform='translate('+((x+w*.5-tx)/zoom)+' '+(posY+dy/zoom)+') scale('+(1/zoom)+')';
    if(g.getAttribute('transform')!==transform)g.setAttribute('transform',transform);
    const signature=label+'|'+font+'|'+mode;
    if(g.labelSignature===signature){const box={x,y,w,h,hit};occupied.push(box);bankLabels.push(box);return;}
    g.labelSignature=signature;g.toggleAttribute('data-file',expanded);
    rect.setAttribute('x',-w*.5);rect.setAttribute('y',-h*.5);
    rect.setAttribute('width',w);rect.setAttribute('height',h);
    text.setAttribute('y',font*.345);text.setAttribute('font-size',font);
    if(text.textContent!==label)text.textContent=label;
    const box={x,y,w,h,hit};occupied.push(box);bankLabels.push(box);
   };
   if(!expanded){
    const font=width<540?10:width<940?11:12,q=lens.point(block.center);
    const dx=tx+q.x*zoom,dy=ty+q.y*zoom;
    const off=block.extent*unit+(font+5)/2+3;
    const side=dx>width/2?-1:1;
    for(const d of [off,-off]){
     show(q.x,q.y,block.label,block,font,d);
     if(n)break;
    }
    if(!n)for(const sign of [side,-side]){
     const space=block.extent*unit+labelUnits(block.label)*font/2+8;
     show(q.x+sign*space/zoom,q.y,block.label,block,font);
     if(n)break;
    }
    if(!n)search:for(let d=4;d<95;d+=5)for(const sign of [1,-1])for(let i=-d;i<=d;i+=8){
     for(const [a,b] of [[i,sign*(off+d)],[sign*(off+d),i]]){
      show(q.x+a/zoom,q.y,block.label,block,font,b);
      if(n)break search;
     }
    }
   }else{
    const offset=spacing+17,lz=lens.zoom,ltx=lens.tx,lty=lens.ty;
    for(const b of sites){
     const qx=lz*b.x+ltx,qy=lz*b.y+lty;
     const x0=tx+qx*zoom,y0=ty+qy*zoom;
     if(x0<0||x0>width||y0<0||y0>height)continue;
     b.shortName??=compactLabel(b.name,24);
     const dy=b.y>block.center.y?offset:-offset,previous=n;
     show(qx,qy,b.shortName,b,12,dy);
     if(n===previous)show(qx,qy,b.shortName,b,12,-dy);
     if(n===previous){
      const dx=(b.x-block.center.x)*unit,dy=(b.y-block.center.y)*unit;
      const outside=block.extent*unit-Math.hypot(dx,dy);
      if(outside>Math.max(27,spacing*4)&&spacing<12)continue;
      const offset=labelUnits(b.shortName)*6+spacing+16;
      for(const gap of [0,14,28]){
       show(qx+Math.sign(dx)*(offset+gap)/zoom,qy,b.shortName,b,12,0);
       if(n>previous)break;
       show(qx,qy,b.shortName,b,12,Math.sign(dy)*(spacing+24+gap));
       if(n>previous)break;
      }
     }
    }
   }
   while(el.children.length>n)el.lastElementChild.remove();
  }
  return occupied;
 }
 function paintTraceTags(zoom,tx,ty,width,height){
  if(!traceTags)return;
  const ids=orbit.tracing?.codeIds;
  const key=ids?.length&&!pinnedNodeId?[ids[0],zoom,tx,ty,width,height].join('|'):'';
  if(key===tagKey)return;
  tagKey=key;traceTags.replaceChildren();
  if(!key)return;
  const groups=new Map(),main=cityLot(ids[0]);
  for(const id of ids){
   const b=cityLot(id);
   if(!b)continue;
   const self=id===main.id;
   const kind=self?'定位':main.component?(b.path===main.source?'实现':main.named.includes(b.path)?'导入':'登记'):
    main.imports.includes(b.path)?'引入':'引用方';
   const color=self?'#ffffff':kind==='登记'?'#ffc17b':['实现','引入'].includes(kind)?'#9acbff':'#75ebcf';
   const k=self?id:b.block+kind;
   if(!groups.has(k))groups.set(k,{kind,color,items:[]});
   const roof=lens.point(b);
   groups.get(k).items.push({x:tx+zoom*roof.x,y:ty+zoom*roof.y,b});
  }
  const items=[];
  for(const {kind,items:members,color} of groups.values()){
   const mid=axis=>members.reduce((n,item)=>n+item[axis],0)/members.length;
   const mx=mid('x'),my=mid('y');
   const {x,y,b}=members.sort((a,b)=>Math.hypot(a.x-mx,a.y-my)-Math.hypot(b.x-mx,b.y-my))[0];
   const title=kind==='定位'?b.name:b.blockLabel+' · '+kind+' '+members.length;
   const text=compactLabel(title,22);
   const size=traceUnits(text);
   items.push({x,y,r:6,above:true,color,text,width:Math.ceil(size+22)});
  }
  const keep=[{x:width*.5-190,y:0,w:380,h:53}];
  const create=(tag,attrs)=>{
   const el=doc.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
   traceTags.append(el);return el;
  };
  traceTags.setAttribute('transform','translate('+(-tx/zoom)+' '+(-ty/zoom)+') scale('+1/zoom+')');
  for(const {x,y,box,text,color} of placeRouteLabels(items,items,{width,height,keep})){
   const {x:left,y:top,w,h}=box;
   const a=Math.min(left+w,Math.max(left,x)),b=Math.min(top+h,Math.max(top,y));
   if(keep.some(k=>left<k.x+k.w&&left+w>k.x&&top<k.y+k.h&&top+h>k.y))continue;
   keep.push(box);
   create('line',{x1:x,y1:y,x2:a,y2:b,stroke:color,'stroke-width':1});
   create('circle',{cx:x,cy:y,r:2.5,fill:color});
   create('rect',{x:left,y:top,width:w,height:h,rx:8,fill:'#08182cee',stroke:color,'stroke-opacity':.45});
   create('text',{x:left+w/2,y:top+17,'text-anchor':'middle',fill:color,'font-size':12,'font-weight':550}).textContent=text;
  }
 }
 function backFromTrace(){
  const t=orbit.tracing;if(!t)return;
  clearPin();orbit.clear();
  restoreView(t.from);
 }
 function traceNode(id){
  const previous=orbit.tracing?.from||inspectionOrigin||rememberView();
  clearPin();stopSignalLoop();
  const ids=traceMembers(id,nodeEls,edgeEls);
  // A path may extend behind the eye or beyond the closest possible fit.
  // Keep the original pose for Escape, including the station pivot.
  if(ids.some(key=>{
   const point=nodePos.get(key);
   return point?.magnification>1.7;
  })){
   previous.orientation??=orbit.snapshot();
   orbit.restore(stageEl.dataset.station);
  }
  const pts=ids.map(key=>nodePos.get(key)).filter(Boolean);
  if(!pts.length)return;
  const bounds={left:Math.min(...pts.map(p=>p.x-66)),right:Math.max(...pts.map(p=>p.x+66)),
    top:Math.min(...pts.map(p=>p.y-55)),bottom:Math.max(...pts.map(p=>p.y+76))};
  const s=metrics.scale,area={left:(16-metrics.x)/s,top:(60-metrics.y)/s,width:(metrics.width-32)/s,height:(metrics.height-88)/s};
  const next=frameBounds(bounds,area,{min:.75,max:2.6});
  orbit.mark(ids,imagePath.includes(id)?'绘图调用链':nodesMap.get(id).label+'调用链',previous);
  camera.go(next,240);stageEl.focus({preventScroll:true});
 }
 // The inspector is a screen-space surface. No camera writes, geometry
 // copies or route invalidation occur when it opens, moves or resizes.
 const panelSizes=new Map();
 function panelLimits(){
  const {width,height}=metrics.panelArea;
  const padX=width<=280?8:24,padY=height<=220?8:24;
  const maxWidth=Math.max(1,width-padX),maxHeight=Math.max(1,height-padY);
  return {minWidth:Math.min(330,maxWidth),maxWidth,minHeight:Math.min(205,maxHeight),maxHeight};
 }
 const panelResize=attachPanelResize(card,{label:'调整节点详情大小',limits:panelLimits,
  apply(value,commit){
   if(!inspected||!panelRect)return;
   if(commit){if(value)panelSizes.set(pinnedNodeId,value);else panelSizes.delete(pinnedNodeId);}
   if(!value){panelDrag.reset();placePanel(inspected.p);return;}
   Object.assign(panelRect,value);paintPanel();
  }});
 function placePanel(p){
  if(!metrics)return;
  // The stage was measured before editing the card. Reading it here
  // would force layout of the full map and the freshly inserted preview.
  const {width,height}=metrics.panelArea,cam=camera.state;
  const {maxWidth,maxHeight}=panelLimits();
  const screen=project(p,cam),cx=metrics.x+screen.x*metrics.scale,cy=metrics.y+screen.y*metrics.scale;
  const clearance=pinnedNodeId===growthId?264:p.radius||20;
  const gap=Math.max(18,clearance*(p.magnification||1)*cam.scale*metrics.scale+13);
  const saved=panelSizes.get(pinnedNodeId);
  const room=Math.max(width-cx,cx)-gap-12;
  const side=room>=Math.max(330,Math.min(438,width*.64));
  const expanded=pinnedNodeId===growthId||inspected.node.isCode||inspected.node.bank||inspected.node.kind==='kb-doc'||!!inspected.node.component||inspected.node.material||isShelf(inspected.node);
  const sensing=pinnedNodeId===heartId;
  const emptyGrowth=pinnedNodeId===growthId&&growth.empty;
  if(pinnedNodeId===growthId)inspected.emptyGrowth=emptyGrowth;
  const span=emptyGrowth?434:pinnedNodeId===growthId?814:expanded?766:sensing?640:564;
  let w=Math.min(maxWidth,saved?.width??(side?Math.min(span,room):span));
  const idealHeight=emptyGrowth?205:pinnedNodeId===growthId?Math.min(650,Math.max(440,height*.73)):expanded?582:sensing?560:inspected.fitHeight||406;
  let h=Math.min(maxHeight,saved?.height??idealHeight);
  const direction=side?(cx<=width/2+.5?'right':'left'):(cy<height/2?'down':'up');
  let x=side?(direction==='right'?cx+gap:cx-gap-w):cx-w/2;
  let y=side?cy-h/2:(direction==='down'?cy+gap:cy-gap-h);
  // The compact Agent owns a native input rectangle. Use the default
  // corner only for first placement. No collision loop or tracking.
  const dock=metrics.dock;
  if(!saved&&x<dock.width+8&&y+h>dock.y-8){
   if(direction==='right'&&width-dock.width>=360){
    x=dock.width+8;w=Math.min(w,width-x-12);
   }else if(dock.y>=230){
    h=Math.min(h,dock.y-20);
    y=Math.min(y,dock.y-8-h);
   }
  }
  card.dataset.direction=direction;
  card.style.setProperty('--hub-arrive',({up:'0 6px',down:'0 -6px',right:'-7px 0',left:'7px 0'})[direction]);
  panelRect={x,y,width:w,height:h};paintPanel();
 }
 function paintPanel(){
  if(card.hidden||!panelRect||!metrics)return;
  const {width,height}=panelRect,point=keepInside(panelRect,panelRect,metrics.panelArea);
  const box=panelDrag.constrain({left:point.x,top:point.y},width,height);
  const ratio=win.devicePixelRatio||1;
  const snap=(n,d)=>Math.round((n+d)*ratio)/ratio-d;
  const x=snap(box.left,cachedStageRect?.left||0),y=snap(box.top,cachedStageRect?.top||0);
  if(panelBox?.w!==width)card.style.setProperty('--hub-panel-width',width+'px');
  if(panelBox?.h!==height)card.style.setProperty('--hub-panel-height',height+'px');
  if(panelBox?.x!==x)card.style.left=x+'px';
  if(panelBox?.y!==y)card.style.top=y+'px';
  panelBox={x,y,w:width,h:height};
 }

 const pulseCadence=new Map();
 const domainCache=new Map();
 const catalogs={kb:null,lib:null,functions:null,motion:motionSamples()};
 const isShelf=node=>node.region&&['dev.library','dev.functions'].includes(zoneOf(node));
 let currentDoc=null;
 const backFabBtn=find('#hub-back-fab');
 const scoreRing=find('#hub-score-ring'),scoreArcEl=find('#hub-score-arc');
 const healthEl=find('#hub-health'),ioEl=find('#hub-io'),performanceEl=find('#hub-performance');
 const headingEl=find('#hub-node-name');
 const ioInEl=find('#hub-io-in'),ioOutEl=find('#hub-io-out');
 const docViewEl=find('#hub-doc-view');
 // Resizing the card changes the viewport around the observed preview.
 // Commit after delivery, and discard queued work on every card switch.
 let briefFrame=0;
 function fitBrief(box){
  briefFrame=0;
  if(!inspected||card.hidden||page.hidden||doc.hidden||pinnedNodeId===heartId||pinnedNodeId===growthId)return;
  if(inspected.node.isCode||inspected.node.kind==='kb-doc'||inspected.node.component||isShelf(inspected.node))return;
  if(panelSizes.has(pinnedNodeId)||panelDrag.busy||docViewEl.scrollTop)return;
  if(box?.parentNode!==docViewEl||!box.isConnected||!box.offsetHeight||!docViewEl.clientHeight)return;
  const fit=Math.max(panelLimits().minHeight,Math.min(532,card.offsetHeight-docViewEl.clientHeight+box.offsetHeight+10));
  if(Math.abs(fit-(inspected.fitHeight||0))<=1)return;
  inspected.fitHeight=fit;placePanel(inspected.p);
 }
 const briefSize=new win.ResizeObserver(entries=>{
  const box=entries.at(-1)?.target;
  if(!briefFrame&&box?.parentNode===docViewEl)briefFrame=win.requestAnimationFrame(()=>fitBrief(box));
 });
 function detachBrief(){
  updateBrief=null;
  briefSize.disconnect();
  if(briefFrame)win.cancelAnimationFrame(briefFrame);
  briefFrame=0;
  if(pendingPreview){win.clearTimeout(pendingPreview);pendingPreview=0;}
 }

 // Metrics are readouts, never actions. The same facts are shown inline.
 const setFacts=(el,title,rows)=>{
  const label=[title,...rows.map(([k,v])=>k+' '+v)].join('，');
  el.setAttribute('aria-label',label);
  el.title=label;
 };
 const proofEl=find('#hub-proof'),linesEl=find('#hub-lines'),teamEl=find('#hub-team');
 const catalogEl=find('#hub-catalog');
 function catalogStats(node,registered,links){
  const component=node.kind==='lib-comp'?node.component:null;
  const guide=component||node.material||node.kind==='kb-doc'||node.bank;
  scoreRing.hidden=!!guide&&!registered;
  ioEl.hidden=!!guide&&!links;
  catalogEl.hidden=!component&&!node.bank;
  if(catalogEl.hidden)return;
  let title,count,rows;
  if(node.bank){
   title='源码区';count=node.bank.sites.length;
   rows=[['源码文件',count],['跨区连接',links]];
  }else if(component){
   title='复用情况';
   count=new Set(component.consumers||[]).size;
   rows=[['登记使用文件',count],['具名导入文件',cityLot(node.id)?.named.length??'未索引'],['可达入口',cityLot(node.id)?.entries.length??'未索引'],['登记状态',component.states?.length||0],['待补充',component.missing_states?.length||0]];
  }
  catalogEl.querySelector('b').textContent=String(count);
  catalogEl.dataset.type=node.bank?'files':'links';
  setFacts(catalogEl,title,rows);
 }
 function documentStats(text){
  linesEl.hidden=!text;
  if(!text)return;
  const parts=text.split('\n');
  if(parts.at(-1)==='')parts.pop();
  const count=parts.length;
  linesEl.querySelector('b').textContent=count.toLocaleString('zh-CN');
  setFacts(linesEl,'文档',[['行数',count],['内容','只读']]);
 }
 function teamStats(id,team=growth?.team){
  teamEl.toggleAttribute('data-growth',id===growthId);
  if(id===growthId){
   teamEl.hidden=!team;
   if(!team)return;
   teamEl.querySelector('b').textContent=team.working+'/'+team.total;
   setFacts(teamEl,'全部共创成员',[['工作中',team.working],['总人数',team.total]]);
   return;
  }
  const rows=last?.link?.seats;
  teamEl.hidden=!id.startsWith('link.')||!rows?.length;
  if(teamEl.hidden)return;
  const working=rows.filter(row=>row.state==='working').length;
  const groups=new Map();
  for(const {state} of rows)groups.set(state,(groups.get(state)||0)+1);
  const statuses={idle:'待命',working:'工作中',waiting:'等待确认',offline:'离线',lost:'失联',sync:'同步中',error:'异常',unconfigured:'待配置'};
  teamEl.querySelector('b').textContent=working+'/'+rows.length;
  setFacts(teamEl,'艾拉 AI 团队',[['默认工位',rows.length],...Array.from(groups,([k,n])=>[statuses[k]||'待确认',n]),
   ['采样耗时',last.link.sampleMs+' ms']]);
 }
 let updateVisualizer=null;
 function paintPerformance(snapshot){
  updateVisualizer?.(snapshot);
  const samples=(snapshot?.frameSamples||[]).filter(v=>Number.isFinite(v)&&v>=0).slice(-60);
  performanceEl.hidden=!samples.length;
  if(!samples.length)return;
  const fps=samples.at(-1),high=Math.max(...samples,1),low=Math.min(...samples,high-12);
  performanceEl.querySelector('b').textContent=String(fps);
  setFacts(performanceEl,'当前窗口',[['最近帧率',fps+' FPS'],['采样次数',samples.length],['健康度',Number.isFinite(snapshot.health)?snapshot.health+'%':'暂无数据']]);
  const graph=performanceEl.querySelector('polyline');
  graph.setAttribute('points',samples.map((v,i)=>
   (2+42*i/Math.max(1,samples.length-1)).toFixed(1)+','+(20-16*(v-low)/(high-low)).toFixed(1)).join(' '));
  performanceEl.toggleAttribute('data-single',samples.length===1);
 }
 let insightsHandle=null;
 function closeInsights(){insightsHandle?.close();insightsHandle=null;}
 function componentGuide(id){return '素材库/元件/'+id.replace(/[^a-z0-9._-]/gi,'_')+'.md';}
 function wrapPath(target,path){
  target.replaceChildren(...buildWrapPathNodes(doc,path));
 }
 function renderReading(target,source){
  // The reader never creates a route, external anchor, copy button or a folded block.
  const text=String(source||'').replace(/^\uFEFF?---[ \t]*\r?\nmodule_id:[\s\S]*?\r?\n---[ \t]*\r?\n/,'');
  renderMarkdown(target,text,()=>doc.createElement('span'));
  for(const a of target.querySelectorAll('a,button'))a.replaceWith(doc.createTextNode(a.textContent));
  for(const group of target.querySelectorAll('details'))group.replaceWith(...group.childNodes);
  for(const table of target.querySelectorAll('.markdown-table')){
   const labels=[...table.querySelectorAll('thead th')].map(th=>th.textContent);
   if(labels.length>1){
    table.classList.add('hub-readable-table');
    if(labels.length>=5)table.classList.add('hub-wide-table');
    for(const row of table.querySelectorAll('tbody tr')){
     [...row.children].forEach((cell,i)=>{
      cell.dataset.field=labels[i]||'';
      const value=doc.createElement('span');
      value.append(...cell.childNodes);cell.append(value);
      for(const code of value.querySelectorAll('code')){
       if(code.childElementCount||!code.textContent.includes('/'))continue;
       wrapPath(code,code.textContent);
      }
     });
    }
   }
  }
  // Bind only short measurements in prose. Preserve every character and
  // leave existing inline markup, links, code and source selections alone.
  const quantity=/(?<![\w./])\d{1,6}(?:[.,]\d{1,3})?(?:[ \t]?[/–][ \t]?\d{1,6}|[ \t]?(?:分钟|小时|毫秒|像素|秒|次|人|个|张|项|处|行|位|条|份|组|页|帧|轮|倍|[%％]|(?:ms|px|fps|[kmgt]i?b)\b))/giu;
  for(const line of target.querySelectorAll('p,li,h1,h2,h3,h4,th,td>span')){
   if(line.closest('pre,code,kbd,samp,a,[contenteditable]'))continue;
   for(const node of [...line.childNodes]){
    if(node.nodeType!==3||!/\d/.test(node.data))continue;
    const parts=[];let offset=0;
    for(const m of node.data.matchAll(quantity)){
     if(m[0].length>10)continue;
     const unit=doc.createElement('span');unit.className='hub-quantity';unit.textContent=m[0];
     parts.push(node.data.slice(offset,m.index),unit);offset=m.index+m[0].length;
    }
    if(offset)node.replaceWith(...parts,node.data.slice(offset));
   }
  }
 }
 function evidence(box,node,add){
  const facts=add(box,'div','','hub-inline-facts');
  const fill=()=>{
   const e=inspected.node.evidence,items=[];
   items.push(...checkSources(inspected.node).filter(([,count])=>count>0));
   if(e?.failed)items.push(['未通过',e.failed,'bad']);
   if(!teamEl.hidden)items.push(['工作中的工位',teamEl.querySelector('b').textContent]);
   facts.hidden=!items.length;
   const sig=JSON.stringify(items);
   if(facts.dataset.facts===sig)return;
   facts.dataset.facts=sig;facts.replaceChildren();
   for(const [label,value,tone] of items){
    const part=add(facts,'div');if(tone)part.dataset.tone=tone;
    add(part,'small',label);add(part,'strong',String(value));
   }
  };
  inspected.fill=fill;fill();
 }

 async function fetchDomainData(domainKey){
  if(domainCache.has(domainKey))return domainCache.get(domainKey);
  const res=await api.hub({action:'domain',domain:domainKey});
  if(!res?.ok)throw Error(res?.error||'加载领域失败');
  domainCache.set(domainKey,res.data);
  return res.data;
 }

 // Knowledge documents and library samples remain available from their category nodes.
 function composeUnifiedNetwork(snapshot){
  const nodes=(snapshot.network.nodes||[]).map(n=>({...n}));
  const placed=new Set(nodes.map(n=>n.id));
  function add(n){
   if(!placed.has(n.id)){placed.add(n.id);nodes.push({...n,state:'declared'});}
  }
  for(const node of materialNodes(catalogs))add(node);
  for(const sample of catalogs.motion)add(sample);
  const cats=new Map((catalogs.lib?.categories||[]).map(c=>[c.id,c.label]));
  for(const c of catalogs.lib?.components||[]){
   const catId=c.category||'controls';
   add({id:'lib:comp:'+c.id,label:c.name,zone:'dev.library',catId,categoryLabel:cats.get(catId),component:c,kind:'lib-comp',
    docPath:componentGuide(c.id),summary:(cats.get(catId)||'基建')+'登记 '+(c.consumers?.length||0)+' 份使用文件'});
  }
  // The source index can finish before the component guide. Both refer to
  // the same component identity and must reserve exactly one canvas slot.
  for(const file of codeCityData?.components||[]){
   if(placed.has(file.id))continue;
   const catId=file.category||'controls',component={...file,id:file.key,consumers:file.registered||[]};
   add({id:file.id,label:file.name,zone:'dev.library',catId,categoryLabel:cats.get(catId),component,kind:'lib-comp',
    docPath:componentGuide(file.key),summary:(cats.get(catId)||'基建')+'登记 '+component.consumers.length+' 份使用文件'});
  }
  return {...snapshot,network:{...snapshot.network,nodes}};
 }


 // Keep the initial reading path independent of the optional component viewer.
 const docCache=new Map(),bankFileListCache=new Map();
 let visualizerMod=null;
 const getVisualizerMod=()=>visualizerMod??=import('./visualizers.mjs');
 let pendingPreview=0,pendingMarkdown=0,lastSelectionAt=-Infinity,contentMotion=null;
 // AI-SPEC: knowledge.read-owner | 异步文档响应只允许更新仍处于阅读焦点的节点 | 知识库/03-无限画布基建与Link融合执行计划.md
 // Use the same indexed sites and de-duplicated external pairs as the hover
 // readout. The overview never reads file bodies or creates a second pane.
 function paintDirectReadout(direct,info,add){
  const sig=JSON.stringify([info.scope,info.systemId,info.centerLabel,info.status,info.summary,info.source,info.freshness,info.staleDetail,info.dailyLabel]);
  if(direct.dataset.sig===sig)return;
  direct.dataset.sig=sig;
  direct.dataset.scope=info.scope||'node';
  direct.dataset.system=info.systemId;
  direct.dataset.status=info.status;
  direct.dataset.tone=info.tone;
  direct.replaceChildren();
  const head=add(direct,'div','','hub-direct-head');
  const scopeTag=info.scope==='center'?'中心 · '+info.centerLabel:
   info.scope==='macro'?'总览 · '+info.centerLabel:
   info.scope==='bank'?'源码归属 · '+info.centerLabel:
   info.scope==='source'?'归属运行 · '+(info.centerLabel||info.systemName):info.systemName;
  add(head,'span',scopeTag,'hub-direct-sys');
  add(head,'strong',info.shape+' '+info.statusLabel,'hub-direct-badge');
  add(direct,'p',info.summary,'hub-direct-summary');
  if(info.staleDetail)add(direct,'small',info.staleDetail,'hub-direct-stale');
  add(direct,'small','来源：'+info.source+' · 时效：'+info.freshness,'hub-direct-meta');
  if(info.dailyLabel)add(direct,'small',info.dailyLabel,'hub-direct-meta');
 }
 function showBank(node,box,add,symbol){
  const {block,sites}=node.bank;
  const owner=districts.get(block.hubZone)?.root;
  const label=ZONE_META[block.hubZone]?.label||owner?.label;
  const total=key=>sites.every(s=>Number.isFinite(s[key]))?
   sites.reduce((n,s)=>n+s[key],0):null;
  const lines=total('lines'),symbols=total('symbols');
  box.classList.add('hub-bank-overview');
  box.dataset.ownerId=owner?.id||'';
  box.dataset.ownerZone=block.hubZone||'';
  const cover=add(box,'div','','hub-scene hub-page-cover');
  symbol(cover,{id:sourceGlyph[block.id]||node.id,zone:block.hubZone});
  add(cover,'strong',label?'所属中心 · '+label:'源码区');
  add(cover,'span',[formatZh(sites.length)+' 个文件',lines!==null&&formatZh(lines)+' 行',
   symbols!==null&&formatZh(symbols)+' 处声明'].filter(Boolean).join('  ·  '));
  setFacts(headingEl,block.label,[['源码文件',sites.length],['权限','只读']]);
  const direct=add(box,'section','','hub-direct-readout');
  direct.setAttribute('aria-label','源码区归属中心直读');
  updateBrief=()=>{paintDirectReadout(direct,directReadoutFor(node),add);};
  updateBrief();
  const links=inspected.bankLinks;
  if(links?.size){
   const peers=new Map();
   for(const [zone,reg] of districts)peers.set(reg.center,{node:reg.root,label:ZONE_META[zone].label});
   for(const {block:b} of codeDistrictEls)peers.set(b.center,{node:{id:sourceGlyph[b.id]||'bank:'+b.id,zone:b.hubZone},label:b.label});
   const related=add(box,'section','','hub-linked');
   add(related,'h3','直连区域');
   const list=add(related,'div','','hub-brief-links');
   for(const [point,link] of links){
    const peer=peers.get(point);
    if(!peer)continue;
    const item=add(list,'span','','hub-peer');
    symbol(item,peer.node);add(item,'span',peer.label);
    setFacts(item,peer.label,[['上游',link.incoming],['下游',link.outgoing]]);
   }
  }
  const files=add(box,'section','','hub-bank-files');
  add(files,'h3','源码文件');
  if(!sites.length){add(files,'p','当前索引中没有源码文件');return;}
  let cached=bankFileListCache.get(block.id);
  if(!cached||cached.sites!==sites){
   cached={sites,list:buildBankFileList(doc,sites)};
   bankFileListCache.set(block.id,cached);
  }
  files.append(cached.list);
 }
 function showBrief(node,rapid){
  const zone=zoneOf(node),guide=zone==='dev.knowledge',catalog=node.region&&(guide||zone==='dev.library'||zone==='dev.functions');
  const box=doc.createElement('section');
  box.className='hub-brief';
  const add=(parent,tag,text,cls)=>{
   const item=doc.createElement(tag);
   if(text)item.textContent=text;
   if(cls)item.className=cls;
   parent.append(item);return item;
  };
  const symbol=(parent,n)=>{
   const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
   icon.setAttribute('viewBox','-8 -8 16 16');icon.setAttribute('aria-hidden','true');
   icon.innerHTML=glyphForNode(n,zoneOf(n));parent.append(icon);
  };
  if(node.bank){
   showBank(node,box,add,symbol);
   docViewEl.append(box);briefSize.observe(box);return;
  }
  const reader=node.isCode||node.kind==='kb-doc';
  const scene=add(box,'div','','hub-scene');
  if(reader){
   scene.classList.add('hub-page-cover');symbol(scene,node);
   const f=node.codeBuilding;
   add(scene,'strong',f?f.blockLabel:node.material||'知识库');
   if(f)add(scene,'span',[Number.isFinite(f.lines)&&formatZh(f.lines)+' 行',Number.isFinite(f.symbols)&&f.symbols+' 处声明'].filter(Boolean).join('  ·  '));
  }
  const candidates=node.isMacro?node.zoneStats.map(z=>nodesMap.get(REGION_ROOTS[z.id]||z.id)):
   catalog?[...nodesMap.values()].filter(n=>zoneOf(n)===zone&&(n.kind==='kb-doc'||n.kind==='lib-comp')):
   node.region?[...nodesMap.values()].filter(n=>zoneOf(n)===zone&&n.entry?.file):
   [...new Set((nodeAdj.get(node.id)||[]).filter(e=>!e.membership)
    .map(e=>e.from===node.id?e.to:e.from))].map(id=>nodesMap.get(id));
  const score=n=>n.state==='fail'?3:n.issues?2:n.state==='blocked'?1:0;
  const children=candidates.filter(n=>n&&n.id!==node.id&&nodePos.has(n.id)).sort((a,b)=>score(b)-score(a));
  const fact=add(box,'div','','hub-brief-fact');
  const direct=add(box,'section','','hub-direct-readout');
  direct.setAttribute('aria-label','节点直读状态');
  // Keep the original evidence in place when the user is reading a node.
  // A sibling's receipt does not verify this program.
  const target=({'code.entry':'code.canvas','workspace.entry':'workspace.canvas',
   'browser.entry':'browser.surface','link.entry':'link.canvas','hub.entry':'hub.map',
   'operations.entry':'operations.canvas','runtime.shell':'ui.entry'})[node.id]||node.id;
  updateBrief=()=>{
   const records=lastSense?.outcomes?.filter(r=>r.node===target&&r.status!=='stale')||[];
   const issue=records.find(r=>r.status==='alert');
   // The image service already shows its own state, active and awaiting counts.
   const drawing=node.id.startsWith('workspace.')||node.id==='core.image-service';
   const signal=drawing?null:activityAt(node.id)?.find(item=>item.tone==='bad'||item.tone==='watch');
   const ok=records.find(r=>r.status==='ok');
   const text=monitorLabel(node.id,issue,daily)||signal?.value||monitorLabel(node.id,ok,daily);
   if(fact.textContent!==text)fact.textContent=text;
   fact.hidden=!text;
   fact.dataset.tone=issue?'bad':signal?.tone||'good';

   if(node.material||isShelf(node)){
    // Index chapters describe sources. They have no runtime check of their own.
    direct.remove();
   }else paintDirectReadout(direct,directReadoutFor(node),add);
  };
  updateBrief();
  if(node.region&&zone==='dev.library')appendCoverage(box,add,catalogs.lib,catalogs.motion);
  if(node.region&&zone==='dev.functions')appendCoverage(box,add,catalogs.functions);
  if(!reader&&!isShelf(node))evidence(box,node,add);
  if(!reader&&!catalog&&!node.component&&children.length){
   const related=add(box,'section','','hub-linked');
   add(related,'h3',node.region?'模块':'关联');
   const list=add(related,'div','','hub-brief-links');
   for(const n of children){
    const row=add(list,'span','','hub-peer');
    symbol(row,n);
    const name=captions[n.id]||branchSymbol(n)?.[0]||n.label;
    add(row,'span',name);row.title=n.label||name;
    row.dataset.state=n.state||'';
   }
  }
  docViewEl.append(box);briefSize.observe(box);
  if(reader)return;
  // The title, evidence and related entries are synchronous. Only build
  // the costly preview for the last selection in a rapid sequence.
  const selection=inspected;
  if(rapid)pendingPreview=win.setTimeout(()=>{
   pendingPreview=0;
   if(selection===inspected&&!page.hidden&&!doc.hidden)void selection.mount();
  },72);
  else void selection.mount();
 }
 async function loadNodeDoc(node){
  const rapid=win.performance.now()-lastSelectionAt<140;
  lastSelectionAt=win.performance.now();
  win.clearTimeout(pendingMarkdown);pendingMarkdown=0;
  detachBrief();
  const opened=currentDoc={};
  linesEl.hidden=true;
  headingEl.setAttribute('aria-label',captions[node.id]||node.label);headingEl.title=node.label;
  docViewEl.replaceChildren();
  if(docViewEl.scrollTop)docViewEl.scrollTop=0;
  growth?.inspect(node.isCode?node.id:'');
  if(node.bank){
   card.dataset.kind='bank';card.dataset.bankId=node.bank.block.id;
   showBrief(node,rapid);return;
  }
  delete card.dataset.bankId;
  if(node.kind==='function-card'){
   card.dataset.kind=node.kind;renderFunctionCard(doc,docViewEl,node);return;
  }
  if(node.kind==='motion-sample'){
   card.dataset.kind=node.kind;
   disposeVisualizer=renderMotionSample(doc,docViewEl,node);return;
  }
  card.dataset.kind=node.isCode?'source':node.component?'component':node.kind==='kb-doc'?'document':node.id===heartId?'sense':'node';
  if(node.id===growthId){
   card.dataset.kind='growth';growth.mount(docViewEl,headingEl);
   return;
  }
  if(node.id===heartId){
   const pane=doc.createElement('div');
   pane.id='hub-module-details';pane.className='hub-module-details';
   docViewEl.append(pane);
   insightsHandle=attachInsights({root:pane,api,data:{...last,telemetry:wireSignal||last?.telemetry||null,requestTelemetry:last?.requestTelemetry||null,hostTelemetry:last?.hostTelemetry||null,hubActivity},node});
   return;
  }
  showBrief(node,rapid);
  if(node.isCode&&node.codeBuilding){
   const b=node.codeBuilding;
   setFacts(headingEl,b.name,[['源码路径',b.path],['源码区',b.blockLabel],['代码行数',b.lines+' 行'],['声明数',b.symbols+' 个']]);
   const preview=doc.createElement('section'),title=doc.createElement('h3');
   preview.className='city-source';title.textContent='读取源码中…';
   preview.append(title);
   docViewEl.append(preview,cityRelations({doc,index:directory,id:node.id,line:node.line}));
   try{
    const res=await api.hub({action:'source_preview',path:b.path,line:node.line});
    if(currentDoc!==opened)return;
    if(!res?.ok||typeof res.data?.preview!=='string')throw Error('源码暂不可读');
    const {preview:raw,start=1,changed,truncated}=res.data;
    title.textContent=b.path+(truncated?'　节选':'')+(changed?'　文件已变更，引用关系待更新':'');
    const pre=doc.createElement('pre');
    for(const [i,text] of raw.split('\n').entries()){
     const row=doc.createElement('span');
     row.dataset.line=String(start+i);
     row.toggleAttribute('data-current',!changed&&node.line===start+i);
     row.textContent=text+'\n';pre.append(row);
    }
    preview.append(pre);
   }catch{if(currentDoc===opened)title.textContent='暂时无法读取源码';}
   return;
  }
  if(node.component)docViewEl.append(cityRelations({doc,index:directory,id:node.id}));
  // Ordinary nodes show the observation itself. Only a document or component
  // owns a body of text. Engineering manuals remain available through AIDEBUG.
  if(node.kind!=='kb-doc'&&!node.component)return;
  const body=doc.createElement('article');
  body.className='hub-reading markdown';if(node.material)body.dataset.material=node.material;
  body.textContent='正在读取…';docViewEl.append(body);
  const record=node.docPath===recordPath||node.id==='kb:'+recordPath;
  const read=async()=>{
   pendingMarkdown=0;
   if(currentDoc!==opened)return;
   try{
    const key=node.docPath||node.id;
    let data=!record&&docCache.get(key);
    if(!data){
     const res=await api.hub({action:'doc_read',nodeId:node.id,path:node.docPath||undefined,title:node.label});
     if(currentDoc!==opened)return;
     if(!res?.ok||typeof res.data?.content!=='string')throw Error('unavailable');
     data=res.data;
     if(!record){
      if(docCache.size>=24)docCache.delete(docCache.keys().next().value);
      docCache.set(key,data);
     }
    }
    setFacts(headingEl,node.label,[['文档',data.path],['权限','只读']]);
    documentStats(data.content);
    body.replaceChildren();
    renderReading(body,node.material?data.content.replace(/^# [^\r\n]+\r?\n/,''):data.content);
    body.dataset.loaded='true';
   }catch{if(currentDoc===opened)body.textContent='暂时无法读取正文';}
  };
  if(rapid)pendingMarkdown=win.setTimeout(read,48);
  else void read();
 }

 const unpin=()=>{
  hover?.cancel();panelDrag.reset();
  const source=inspected?.keyboard&&((pinnedNodeId===growthId&&growth.focusTarget())||inspectionSource(pinnedNodeId));
  clearPin(false);
  (source||stageEl).focus({preventScroll:true});
 };
 backFabBtn.onclick=unpin;

 // Only gestures and discrete telemetry can start a frame sequence. The
 // signal plane follows the same Bézier curve as the underlying link.
 function publishActivity(){
  const state=volume.dataset;
  if(state.activePulses!==String(signalPulses.length))state.activePulses=String(signalPulses.length);
  if(state.activeRipples!==String(signalRipples.length))state.activeRipples=String(signalRipples.length);
  if(state.rafRunning!==String(!!signalRaf))state.rafRunning=String(!!signalRaf);
 }
 function stopSignalLoop(){
  const active=!!signalRaf||signalPulses.length||signalRipples.length;
  if(signalRaf)win.cancelAnimationFrame(signalRaf);
  signalRaf=0;
  for(const event of [...signalPulses,...signalRipples])delete event.el.dataset.active;
  signalPulses=[];signalRipples=[];
  publishActivity();
  if(active)paintPlane();
 }
 function canSignal(){
  return renderer.available&&!pinnedNodeId&&!orbit.tracing&&!page.hidden&&!doc.hidden&&
   !stageEl.dataset.orbiting&&!reduced();
 }
 function startSignal(){
  function tick(now){
   if(!canSignal()){stopSignalLoop();return;}
   const keep=event=>{
    if(now-event.start<event.duration)return true;
    delete event.el.dataset.active;return false;
   };
   for(const list of [signalPulses,signalRipples]){
    let n=0;
    for(const event of list)if(keep(event))list[n++]=event;
    if(n!==list.length)list.length=n;
   }
   paintPlane(camera.state,now);
   signalRaf=signalPulses.length||signalRipples.length?win.requestAnimationFrame(tick):0;
   publishActivity();
  }
  if(!signalRaf)signalRaf=win.requestAnimationFrame(tick);
  publishActivity();
 }
 function sendPulse(target,kind,start,reverse=false,duration=1120){
  const el=typeof target==='string'?nodeEls.get(target):target.el;
  if(!el)return;
  const queue=typeof target==='string'?signalRipples:signalPulses;
  let event=queue.find(item=>item.el===el);
  if(!event){
   if(queue.length>=48)delete queue.shift().el.dataset.active;
   event={el,target};queue.push(event);
  }
  Object.assign(event,{start,duration,reverse,kind});
  el.dataset.active='true';
 }
 function fireRealSignal(from,to,kind='signal',stamp){
  if(kind==='heartbeat'||!from||!to)return;
  if(!renderer.available||!lens||!nodeEls.size){
   if(!page.hidden&&!doc.hidden&&!reduced()&&!pinnedNodeId&&!orbit.tracing){
    if(pendingSignals.length>=12)pendingSignals.shift();
    pendingSignals.push({from,to,kind,ts:stamp??win.performance.now()});
   }
   return;
  }
  if(!canSignal())return;
  // Telemetry reports endpoints, not a path through a common parent.
  // Only a matching directed dependency can animate that static fibre.
  const edge=edgeIndex.get(from+'->'+to);
  if(!nodeEls.has(from)&&!nodeEls.has(to))return;
  const now=win.performance.now(),key=from+'->'+to;
  // A second packet must not continuously rewind an in-flight arc.
  if(now<(pulseCadence.get(key)??0))return;
  const a=physical.get(from),z=physical.get(to);
  const worldLength=edge?(edge.lengths??=measureRoute(edge.path)).at(-1):
   a&&z?Math.hypot(a.x-z.x,a.y-z.y):0;
  const motion=signalTiming(worldLength*(metrics?.scale||1)*lens.zoom*camera.state.scale,now-(stamp??now));
  if(!motion)return;
  const {travel,arrival,tail,total,age}=motion,start=now-age;
  if(pulseCadence.size>=64)pulseCadence.delete(pulseCadence.keys().next().value);
  pulseCadence.set(key,start+total);
  circuits.emit(from,to,kind,false,edge,motion);
  if(edge&&age<travel)sendPulse(edge,kind,start,false,travel);
  if(a&&z&&a!==z){
   if(age<arrival)sendPulse(from,kind,start,false,arrival);
   sendPulse(to,kind,start+arrival,false,tail);
  }else if(age<travel)sendPulse(a?from:to,kind,start,false,travel);
  if(!signalPulses.length&&!signalRipples.length)return;
  startSignal();
 }

 function stopCamAnim(){
  camera.cancel();
  finishMotion();
 }
 // A cancelled wheel never commits its last animation frame. Use the
 // same resting paint for timer, search and pointer interruptions so the
 // last displayed captions, their hit boxes and camera metadata agree.
 function finishMotion(dragged=false){
  if((moveSettleTimer||dragged)&&!camera.moving&&!stageEl.dataset.dragging&&!page.hidden&&!doc.hidden)camera.repaint();
 }
 let wheelCommit=false;
 function markMoving(){
  if(!stageEl.dataset.moving){
   hover?.cancel();stageEl.dataset.moving='true';chip.hold(true);
  }
  bankLabels.length=0;
  if(!moveSettleTimer)moveSettleTimer=win.setTimeout(settleMotion,72);
 }
 function settleMotion(){
  const remaining=72-(win.performance.now()-lastWheelAt);
  if(camera.moving||stageEl.dataset.dragging==='true'||remaining>0){
   moveSettleTimer=win.setTimeout(settleMotion,Math.max(24,remaining));
   return;
  }
  finishMotion();
 }
 // Stroke alpha is inherited by the glyphs alone. Avoid an opacity
 // compositing group for every terminal and a full SVG restyle per frame.
 function syncDetail(scale){
  if(metrics)chip.scale(metrics.scale*scale);
  const step=camera.moving||stageEl.dataset.dragging||stageEl.dataset.orbiting||stageEl.dataset.moving
   ?(scale>=(detailStep>1?1.35:1.61)?4:0):Math.round(detailProgress(scale)*4);
  if(step===detailStep)return;
  detailStep=step;
  if(step)stageEl.dataset.detail=String(step);
  else delete stageEl.dataset.detail;
 }
 function applyCam(cam){
  if(!worldEl||!metrics)return;
  toolbar.update(cam.scale);
  const tx=metrics.x+cam.x*metrics.scale,ty=metrics.y+cam.y*metrics.scale,s=cam.scale*metrics.scale;
  const transform=`translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${s.toFixed(5)})`;
  if(transform!==worldTransform){worldTransform=transform;worldEl.style.transform=transform;}
  const inMotion=wheelCommit||camera.moving||stageEl.dataset.dragging==='true';
  if((!inMotion||focusId||inspection||circuits.layer.lastElementChild?.childElementCount)&&circuits.layer.style.getPropertyValue('--hub-wire-unit')!==1/s+'px'){
   circuits.layer.style.setProperty('--hub-wire-unit',1/s+'px');
   circuits.layer.style.setProperty('--hub-arrow-scale',String(1/s));
  }
  syncDetail(cam.scale*(lens?.zoom||1));
  if(!camera.moving){
   const zStr=cam.scale.toFixed(3),pStr=`${Math.round(cam.x)},${Math.round(cam.y)}`;
   if(zStr!==lastZoomAttr){lastZoomAttr=zStr;svg.dataset.zoom=zStr;}
   if(pStr!==lastPanAttr){lastPanAttr=pStr;svg.dataset.pan=pStr;}
  }
  if(inMotion){
   markMoving();
   paintPlane(cam);
   return;
  }
  if(moveSettleTimer){win.clearTimeout(moveSettleTimer);moveSettleTimer=0;}
  if(stageEl.dataset.moving){
   delete stageEl.dataset.moving;chip.hold(!!overlayFocus);
   syncDetail(cam.scale*(lens?.zoom||1));
  }
  paintPlane(cam);
  paintLabels();
 }
 let bankFocus=null,areaOrigin=null;
 function rememberView(){return {...camera.state,orientation:orbit.snapshot(),station:stageEl.dataset.station||'',bank:bankFocus?.id};}
 function restoreView(view){
  stopCamAnim();
  bankFocus=codeDistrictEls.find(r=>r.block.id===view.bank)?.block||null;
  if(view.station)stageEl.dataset.station=view.station;else delete stageEl.dataset.station;
  if(view.orientation)orbit.usePose(view.orientation);
  camera.go({x:view.x,y:view.y,scale:view.scale},210);stageEl.focus({preventScroll:true});
 }
 function resetCam(){
  hover?.cancel();guide.close();pan.reset();panelDrag.reset();delete stageEl.dataset.dragging;
  stopCamAnim();clearPin();orbit.clear();bankFocus=areaOrigin=null;
  orbit.restore();camera.go(origin,240);
 }
 function leaveArea(){
  if(!areaOrigin){resetCam();return;}
  const view=areaOrigin;areaOrigin=null;restoreView(view);
 }
 function enterArea(){
  const saved=inspectionOrigin||orbit.tracing?.from||rememberView();
  areaOrigin??=saved;
  stopCamAnim();stopSignalLoop();clearPin();orbit.clear();
  stageEl.focus({preventScroll:true});
 }
 function centerOn(p,scale){
  // On a small display the overview can sit beside or above the dock.
  // A requested detail still opens at the center of the usable stage.
  const x=(metrics.width/2-metrics.x)/metrics.scale;
  const y=(metrics.height/2-metrics.y)/metrics.scale;
  camera.go({x:x-p.x*scale,y:y-p.y*scale,scale},260);
 }
 function bankFor(id){
  if(id?.startsWith('bank:'))return codeDistrictEls.find(b=>b.block.id===id.slice(5));
 }
 function inspectionSource(id){return nodeEls.get(id)||bankFor(id)?.core;}
 function openBank(block,frame=false){
  if(!metrics||!lens||page.hidden||doc.hidden)return;
  if(frame){visitBank(block);return;}
  const id='bank:'+block.id,bank=bankFor(id);
  if(!bank)return;
  if(pinnedNodeId===id){unpin();return;}
  if(orbit.tracing)orbit.clear();
  focusAndInspectNode(id,{id,label:block.label,kind:'bank',bank,state:'declared',
   customZone:{domain:'dev',domainLabel:'源码',label:block.label,accent:block.color}},
   {...lotPoint(block.center),radius:block.radius});
  if(inspected){inspected.keyboard=true;focusInspection();}
 }
 function visitBank(block){
  if(!metrics)return;
  if(block===bankFocus&&camera.state.scale*lens.zoom>1.65){
   camera.zoom(2,project(lens.point(block.center),camera.state),180);
   return;
  }
  enterArea();bankFocus=block;orbit.restore();
  const {bounds:b,center}=block,q=lens.point(center);
  const w=b.maxU-b.minU,h=b.maxV-b.minV;
  const scale=camera.limit(Math.min((metrics.width-64)/(w+h*.16),(metrics.height-68)/(h+w*.15))/metrics.scale);
  centerOn(q,scale);
 }
 function visitStation(id){
  const reg=districts.get(id);
  if(!reg||!metrics)return;
  enterArea();bankFocus=null;orbit.restore(id);
  const p=nodePos.get(reg.root.id);
  const scale=camera.limit(Math.max(1,Math.min((metrics.width-70)/500,(metrics.height-90)/345)/metrics.scale));
  centerOn(p,scale);
 }
 function measureCanvas(){
  // clientWidth/clientHeight round fractional CSS pixels at 125% and
  // 150% display scale. Use the identical viewport as the drawing surface.
  cachedStageRect=stageEl.getBoundingClientRect();
  const {width,height}=cachedStageRect;
  if(!width||!height)return;
  // Reserve the actual toolbar row for both automatic placement and drag.
  // Its height changes with UI scale. Never read layout on pointermove.
  const tools=zoomBar.getBoundingClientRect();
  const compactShort=height<=220;
  const panelArea={width,height:compactShort?Math.max(1,height-8):(tools.height?Math.max(1,tools.top-cachedStageRect.top-8):height)};
  const dock=chatCompactPlacement({width,height,details:false,...chatCompactTextMetrics(win.getComputedStyle(doc.body))}).anchor;
  const toolsBox={x:tools.left-cachedStageRect.left-3,y:tools.top-cachedStageRect.top-3,w:tools.width+6,h:tools.height+6};
  const nextPlane=boardForSize(width,height);
  metrics={plane:nextPlane,...fitTerritories(nextPlane,width,height,dock,toolsBox),width,height,panelArea,dock,toolsBox};
 }
 const svgPoint=({x,y})=>{
  const rect=cachedStageRect||stageEl.getBoundingClientRect();
  return {x:(x-rect.left-(metrics?.x??0))/(metrics?.scale??1),
    y:(y-rect.top-(metrics?.y??0))/(metrics?.scale??1)};
 };
 function zoomCanvas(delta, point){
  // The pan owns its starting camera as soon as the button goes down,
  // including the few pixels before a press becomes a drag.
  if(!delta||panelDrag.busy||page.hidden||pan.active||stageEl.dataset.orbiting)return;
  hover?.cancel();
  markMoving();
  // Trackpad micro-steps settle quickly. Keep enough easing for a wheel
  // detent while preserving the shared anchored, reversible zoom curve.
  const duration=Math.min(146,78+Math.abs(delta)*.37);
  // Reduced motion commits synchronously. Keep that exact pointer position,
  // then resolve the expensive labels and full-resolution plane once per burst.
  wheelCommit=true;
  try{camera.zoom(Math.exp(-delta*.0016),point,duration);}
  finally{wheelCommit=false;}
 }
 let lastWheelAt=-Infinity,wheelTranslate='';
 stageEl.addEventListener('wheel',ev=>{
  if(page.hidden||!metrics)return;
  if(ev.target.closest('.hub-workbench,[data-orbit-control],.city-guide'))return;
  const delta=Math.max(-320,Math.min(320,wheelPixels(ev,metrics.height)));
  if(!delta)return;
  // The host can translate the stage without resizing it. Measure before
  // each burst and after translation, avoiding a forced SVG layout on
  // every tick while only the inner camera is moving.
  const now=win.performance.now(),translation=stageEl.style.translate;
  if(!stageEl.dataset.moving||now-lastWheelAt>90||translation!==wheelTranslate||!cachedStageRect)
   cachedStageRect=stageEl.getBoundingClientRect();
  lastWheelAt=lastUserCameraAt=now;wheelTranslate=translation;
  ev.preventDefault();
  // Once the user wheels over the map, its keyboard commands should work
  // even when the dock was the previous focus. Stay within this window.
  if(doc.hasFocus()&&!page.contains(doc.activeElement))stageEl.focus({preventScroll:true});
  zoomCanvas(delta,svgPoint({x:ev.clientX,y:ev.clientY}));
 },{passive:false});
 const interactive='.hub-neuron';
 const canvasControls='.hub-workbench,[data-orbit-control],button,input,.city-guide';
 const pan=bindCanvasPan(stageEl,camera,{point:svgPoint,
  blocked:ev=>page.hidden||panelDrag.busy||!!(ev.buttons&2)||!!ev.target.closest(canvasControls),
  onStart(ev){
   if(stageEl.dataset.orbiting)orbit.stop();
   cachedStageRect=stageEl.getBoundingClientRect();
   if(!ev.target.closest(interactive))stageEl.focus({preventScroll:true});
  },
  onMove(){stageEl.dataset.dragging='true';},
  onEnd(ev,moved){
   delete stageEl.dataset.dragging;
   finishMotion(moved);
  }
 });
 win.addEventListener('blur',()=>{pan.reset();delete stageEl.dataset.dragging;});
 // A district is a framing bound, never a pointer target. Only rendered
 // terminal glyphs, visible names and individual source pads own input.
 function areaAt(ev){
  if(!lens||!metrics)return;
  const core=ev.target?.closest?.('[data-bank-core]');
  if(core)return codeDistrictEls.find(b=>b.core===core)?.block;
  const file=pickBuilding(ev);
  if(file)return file;
  if(!pinnedNodeId&&!orbit.tracing){
   const rect=cachedStageRect||stageEl.getBoundingClientRect(),x=ev.clientX-rect.left,y=ev.clientY-rect.top;
   const label=bankLabels.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
   if(label)return label.hit;
  }
  return null;
 }
 function pickBuilding(ev){
  // The recovery SVG still owns its labels and terminals, but there are
  // no painted file pads until the canvas context returns.
  if(!renderer.available||!lens||!metrics)return null;
  const s=svgPoint({x:ev.clientX,y:ev.clientY}),cam=camera.state;
  return renderer.pick(lens.inverse((s.x-cam.x)/cam.scale,(s.y-cam.y)/cam.scale));
 }
 function cityLot(id){return codeCityLayout?.buildings.get(id)||codeCityLayout?.components.get(id);}
 function lotPoint(lot){
  const center=lens.point(lot);
  return {x:center.x,y:center.y,radius:lot.radius,magnification:center.scale};
 }
 const readout=createBoardReadout(stageEl);
 function directReadoutFor(node,membersOverride=null){
  const senseState=readLocalSenseSnapshot(win);
  const shared={checkRows:last?.checkRows||null,buildId:last?.buildId||null,senseState,activity:hubActivity,telemetry:wireSignal||last?.telemetry||null,requestTelemetry:last?.requestTelemetry||null,hostTelemetry:last?.hostTelemetry||null,checkedAt:last?.checkedAt||null};
  const isRealNode=item=>item&&typeof item==='object'&&item.id&&!item.material&&item.kind!=='zone'&&item.kind!=='kb-doc'&&item.kind!=='lib-comp'&&!item.isMacro&&!item.bank;
  if(node?.isMacro){
   const domainFilter=node.id==='domain.runtime'?'runtime':node.id==='domain.dev'?'dev':null;
   const members=[];
   for(const [zId,reg] of districts){
    if(domainFilter&&ZONE_META[zId]?.domain!==domainFilter)continue;
    for(const item of reg.list)if(isRealNode(item))members.push(item);
   }
   return buildCenterDirectReadout({center:{...node,label:node.label||'Aieyra OS'},members,...shared});
  }
  if(node?.bank){
   const zId=node.bank.block?.hubZone,meta=ZONE_META[zId],reg=districts.get(zId);
   const members=(reg?.list||[]).filter(isRealNode);
   const res=buildCenterDirectReadout({center:{id:'bank:'+node.bank.block.id,label:meta?.label||node.bank.block.label,region:true},members,...shared});
   return {...res,scope:'bank'};
  }
  if(node?.isCode){
   const facts=directory?.describe?.(node.id);
   const ownerNodes=(facts?.owners||[]).map(oid=>nodesMap.get(oid)).filter(isRealNode);
   if(ownerNodes.length===1){
    const own=ownerNodes[0];
    const res=buildNodeDirectReadout({node:own,...shared});
    return {...res,scope:'source',centerLabel:captions[own.id]||own.label||own.id,source:(captions[own.id]||own.label||own.id)+' · '+res.source};
   }
   if(ownerNodes.length>1){
    const res=buildCenterDirectReadout({center:{id:node.id,label:'归属 '+ownerNodes.length+' 节点',region:true},members:ownerNodes,...shared});
    return {...res,scope:'source'};
   }
   return {
    scope:'source',nodeId:node.id,centerLabel:node.codeBuilding?.blockLabel||'源码',
    systemId:'programs',systemName:node.codeBuilding?.blockLabel||'源码',
    status:'insufficient',statusLabel:'缺测',shape:'○',tone:'quiet',
    summary:'该源码文件未绑定运行节点，暂无对应运行采样',source:'静态源码索引',
    observedAt:null,freshness:'暂无有效采样',basis:'none',staleDetail:null
   };
  }
  if(node?.region){
   const zId=zoneOf(node),meta=ZONE_META[zId];
   const raw=membersOverride||districts.get(zId)?.list||[];
   const members=raw.filter(isRealNode);
   return buildCenterDirectReadout({center:{...node,label:meta?.label||node.label||zId},members,...shared});
  }
  return withDailyReadout(node,buildNodeDirectReadout({node,...shared}),daily);
 }
 function activityAt(id){
  const program=programMoments(id,hubActivity);
  if(program.length)return program;
  if(id===heartId)return hubMoments(hubActivity,lastSense);
  const types=id.startsWith('link.')?['service','team']:
   id.startsWith('workspace.')||id==='core.image-service'?['art']:
   id==='os.tasks'?['task']:id==='runtime.immune'?['feel','service']:null;
  return types?hubMoments(hubActivity,lastSense).filter(m=>types.includes(m.id)):null;
 }
 function sampleFor(id){return id==='topbar.notices'?null:registeredForms[id];}
 function boardFacts(target){
  const info=examineBoard(target,{regions:districts,points:physical,city:codeCityLayout,
   nodes:nodesMap,edges:edgeEls,meta:ZONE_META});
  if(info){
   info.glyph=nodeEls.get(info.district?.root?.id||info.id)?.querySelector('.hub-node-glyph');
   info.name=captions[target.id]||branchSymbol(nodesMap.get(target.id))?.[0]||info.name;
   // Long live subjects can outgrow the two rows within the growth orbit.
   // Expose the complete subject and status on the existing hover surface.
   if(target.id===growthId){
    const marker=nodeEls.get(growthId),full=marker?.getAttribute('aria-description');
    const caption=marker?.querySelector('.hg-caption')?.textContent;
    if(full&&caption&&!full.startsWith(caption))info.name+=' · '+full;
   }
   const key=sampleFor(target.id);
   if(key)info.component={key};
   else if(!info.component)info.moments=activityAt(target.id);
   const material=shelfReadout(target.id,catalogs,nodesMap.get(target.id));
   if(material){
    info.material=material;
   }else if(target.type==='zone'&&info.district?.root){
    info.directReadout=directReadoutFor({...info.district.root,region:true,zone:target.id},info.district.list);
   }else if(target.type==='bank'&&info.district){
    info.directReadout=directReadoutFor({id:'bank:'+info.district.id,bank:{block:info.district,sites:[]}});
   }else if(target.type==='file'&&info.file){
    info.directReadout=directReadoutFor({id:info.file.id,isCode:true,codeBuilding:info.file});
   }else if(target.type==='node'&&target.id!==heartId&&target.id!==growthId&&nodesMap.has(target.id)){
    info.directReadout=directReadoutFor(nodesMap.get(target.id));
   }
  }
  if(info&&target.id===heartId){
   info.accent=nodeEls.get(heartId)?.style.getPropertyValue('--node-accent')||info.accent;
   info.kind='中枢感知';
  }
  return info;
 }
 function hoverTarget(el,x,y){
  if(!lens||!metrics||page.hidden||camera.moving||panelDrag.busy||stageEl.dataset.dragging||stageEl.dataset.orbiting)return;
  const ui=el.closest('[data-city-id]')?.dataset.cityId;
  const hit=(type,id)=>({key:type+':'+id,type,id});
  if(ui&&codeCityLayout?.components.has(ui))return hit('component',ui);
  if(ui&&nodesMap.get(ui)?.material)return hit('node',ui);
  if(pinnedNodeId||orbit.tracing||guide.expanded||el.closest('.hub-workbench,[data-orbit-control],button'))return;
  const ev={x,y,clientX:x,clientY:y},node=el.closest('.hub-neuron');
  if(node){
   const {zone,node:id}=node.dataset;
   if(codeCityLayout?.components.has(id))return hit('component',id);
   return node.hasAttribute('data-region')?hit('zone',zone):hit('node',id);
  }
  const part=areaAt({...ev,target:el});
  if(part?.bounds)return hit('bank',part.id);
  if(part?.id)return hit('file',part.id);
 }
 hover=bindBoardHover(stageEl,{
  locate:hoverTarget,
  show(target){
   const info=boardFacts(target);
   if(!info)return;
   readout.show(info);
   if(!pinnedNodeId&&!guide.expanded&&!orbit.tracing){
    inspection=info;stageEl.dataset.glance=info.id;
    circuits.show(info,true);
   }
  },
  hide(){
   readout.clear();
   if(!inspection)return;
   inspection=null;delete stageEl.dataset.glance;
   circuits.show(null);
  },
 });
 function selectCity(id,line){
  const lot=cityLot(id),node=nodesMap.get(id);
  if(!lot&&!node)return;
  if(pinnedNodeId===id){unpin();return;}
  stopCamAnim();
  if(!pinnedNodeId){
   inspectionOrigin=rememberView();
   if(orbit.tracing)orbit.clear();
  }
  const p=lot?lotPoint(lot):nodePos.get(id);
  if(lot&&!lot.component){
    focusAndInspectNode(id,{
     id,label:lot.name,state:'declared',isCode:true,codeBuilding:lot,line,
     inDegree:lot.totalConsumers,outDegree:lot.totalImports,
     customZone:{domain:'dev',domainLabel:'源码',label:lot.blockLabel,accent:lot.color},
    },p);
  }else{
   focusAndInspectNode(id);
  }
  focusInspection();
 }
 function focusInspection(){if(inspected&&!card.hidden&&doc.activeElement!==card)card.focus({preventScroll:true});}
 // Detail navigation can replace the clicked element before this event
 // bubbles to the stage. Use the original path so it never hits a second lot.
 const otherTarget=ev=>ev.composedPath().some(el=>el===card||el.matches?.(interactive+','+canvasControls));
 stageEl.addEventListener('pointerdown',ev=>{lastUserCameraAt=win.performance.now();},true);
 stageEl.addEventListener('click',ev=>{
  if(ev.detail>1||ev.altKey||pan.moved||panelDrag.busy||stageEl.dataset.orbiting||otherTarget(ev))return;
  const hit=areaAt(ev);
  if(hit?.bounds){
   ev.stopPropagation();
   openBank(hit,ev.shiftKey);
   return;
  }
  if(!hit){if(pinnedNodeId)unpin();return;}
  ev.stopPropagation();
  if(!page.hidden&&!doc.hidden)selectCity(hit.id);
 });

 function synapse(accent,degree,state='declared',cross=false,membership=false){
  const density=Math.min(1,degree/(maxEdgeDegree*1.75+2));
  const color=state==='fail'||state==='broken'?'#ff7c6e':state==='expired'?'#e8c87a':accent;
  const alpha=Number((membership?.18:cross?.12+density*.18:.25+density*.31).toFixed(2));
  const width=Number((membership?1.45:.95+density*1.15).toFixed(2));
  const style=`--edge-color:${color};--edge-alpha:${alpha};--edge-width:${width}px`;
  return {color,style,alpha,width};
 }
 function applyFocusGraph(id){
  const node=nodesMap.get(id);
  const bank=bankFor(id);
  const facts=bank?boardFacts({type:'bank',id:bank.block.id}):
   node&&boardFacts(node.region?{type:'zone',id:zoneOf(node)}:{type:'node',id});
  // Ordinary node and area selections reuse the live connection overlay.
  // Keep the full renderer for tracing, code-site inspection and recovery.
  overlayFocus=facts&&renderer.available&&!codeFocusId&&!traced&&!codeTraced?id:'';
  selectedDistrict=!overlayFocus&&facts?.district?facts:null;
  stageEl.toggleAttribute('data-inspecting',!!overlayFocus);
  chip.hold(!!(overlayFocus||stageEl.dataset.moving));
  circuits.show(facts,!!overlayFocus);
  focusId=id;paintPlane();
  if(!id&&!pinnedNodeId)paintLabels();
  if(!id){
   delete worldEl.dataset.focusEdges;
   delete svg.dataset.focus;
   for(const g of focusedNodes){delete g.dataset.rel;delete g.dataset.pinned;}
   for(const el of focusedEdges){delete el.dataset.rel;}
   focusedNodes.clear();focusedEdges.clear();
   return;
  }
  svg.dataset.focus='true';
  worldEl.dataset.focusEdges='true';
  const nextNodes=new Set(),nextEdges=new Set();
  const adj=nodeAdj.get(id)||[];
  for(const item of adj){
   const outgoing=item.from===id,peer=outgoing?item.to:item.from;
   item.el.dataset.rel=item.membership?'member':outgoing?'out':'in';
   nextEdges.add(item.el);
   if(item.membership&&!node.region)continue;
   const pg=nodeEls.get(peer);
   if(pg){pg.dataset.rel='peer';delete pg.dataset.pinned;nextNodes.add(pg);}
  }
  const selfG=nodeEls.get(id);
  if(selfG){
   selfG.dataset.rel='self';
   if(id===pinnedNodeId)selfG.dataset.pinned='true';else delete selfG.dataset.pinned;
   nextNodes.add(selfG);
  }
  for(const prev of focusedEdges)if(!nextEdges.has(prev))delete prev.dataset.rel;
  for(const prev of focusedNodes)if(!nextNodes.has(prev)){delete prev.dataset.rel;delete prev.dataset.pinned;}
  focusedNodes=nextNodes;focusedEdges=nextEdges;
  return facts;
 }

 // AI-SPEC: hub.camera-persistence | 返回从当前帧收回进入前视野；滚轮和拖动可接管 | 知识库/00-项目蓝图共识与认知总纲.md
 function finishCardClose(){
  closingCard?.cancel();closingCard=null;card.hidden=true;panelRect=panelBox=null;
  contentMotion?.cancel();contentMotion=null;
  unmountVisualizer();
 }
 function clearPin(immediate=true){
  if(!pinnedNodeId){if(immediate&&closingCard)finishCardClose();return;}
  closeInsights();
  panelDrag.reset();hover?.cancel();
  stopCamAnim();
  panelResize.cancel();
  inspectionSource(pinnedNodeId)?.setAttribute('aria-expanded','false');
  if(pinnedNodeId===growthId)growth.leave();
  pinnedNodeId='';
  domain.set(false,true);orbit.message('');
  win.clearTimeout(pendingMarkdown);pendingMarkdown=0;
  detachBrief();
  currentDoc=null;
  inspected=null;inspectionOrigin=null;
  card.inert=true;
  // Closing waits for the actual CSS transition. It must not synchronously
  // flush layout, nor can an obsolete completion hide a reopened panel.
  if(immediate||reduced())finishCardClose();
  else{
   let timer,frame;
   const cancel=()=>{
    win.cancelAnimationFrame(frame);win.clearTimeout(timer);
    card.removeEventListener('transitionend',end);
   };
   const ticket=closingCard={cancel};
   function end(e){
    if(e&&(e.target!==card||e.propertyName!=='opacity'))return;
    if(closingCard===ticket)finishCardClose();
   }
   card.addEventListener('transitionend',end);
   // A busy first frame can arrive after the entire fade duration. Start
   // the missing-transition fallback only when the browser can paint it.
   frame=win.requestAnimationFrame(()=>{timer=win.setTimeout(end,155);});
  }
  delete page.dataset.inspected;
  codeFocusId='';
  applyFocusGraph('');
 }
 function unmountVisualizer(){
  win.clearTimeout(pendingPreview);pendingPreview=0;
  updateVisualizer=null;updateActivityVisualizer=null;updateTelemetryVisualizer=null;
  docViewEl.querySelector('.hub-scene:not(.hub-page-cover)')?.replaceChildren();
  disposeVisualizer?.();disposeVisualizer=null;
 }

 // AI-SPEC: hub.lock-hover-isolation | 快速经过静默，停留半秒只读预览，单击或键盘确认展开可拖动详情 | 知识库/00-项目蓝图共识与认知总纲.md
 // AI-SPEC: hub.inspect-framing | 节点固定于同一平面。悬浮详情仅取一次屏幕坐标，缩放不改变字号与面板位置。 | 知识库/03-无限画布基建与Link融合执行计划.md
 function paintWireStatus(id){
  const signal=wireSignal?.nodeIds.includes(id)?wireSignal:null;
  wireBar.hidden=!signal;
  if(!signal)return;
  wireBar.dataset.state=signal.state;
  const source=signal.sources?.[0];
  wireBar.querySelector('span').textContent=signal.summary+(source?' · '+source.file+':'+source.line:'');
  const meter=wireBar.querySelector('meter');
  meter.hidden=signal.cachePercent===null;
  meter.value=signal.cachePercent??0;
 }
 function updateWire(signal,repaint=false){
  const changed=wireSignal?.revision!==signal?.revision;
  if(!changed&&(!repaint||!signal))return;
  for(const id of wireSignal?.nodeIds||[])nodeEls.get(id)?.removeAttribute('data-protocol');
  wireSignal=signal||null;
  for(const id of signal?.nodeIds||[])nodeEls.get(id)?.setAttribute('data-protocol',signal.state);
  if(inspected)paintWireStatus(inspected.node.id);
  insightsHandle?.updateTelemetry?.(wireSignal);
  updateBrief?.();
  if(changed&&signal&&!pinnedNodeId&&!orbit.tracing&&Date.now()-signal.latest.at<15000){
   const kind=signal.state==='fail'?'error':'signal';
   fireRealSignal('core.provider','core.codec',kind);
   fireRealSignal('core.codec','hub.agent-bridge',kind);
   fireRealSignal('hub.agent-bridge','hub.desktop-host',kind);
  }
  paintPlane();
 }
 function paintInspectionStats(node,rel){
  paintWireStatus(node.id);
  const {id}=node;
  const check=verificationDisplay(node);
  // Count the exact same directional pairs as the hover view, including
  // indexed source bridges. Snapshot degrees may include repeated calls.
  const inN=rel?.incoming??node.inDegree??0,outN=rel?.outgoing??node.outDegree??0;

  card.dataset.state=check.state;
  const total=node.total>0?node.total:0,passed=node.passed??0;
  const measured=total>0&&(passed>0||check.state==='fail'||node.evidence?.failed>0);
  const scoreVal=measured?Math.min(100,Math.round(passed*100/total)):null;
  const issues=node.issues||0;
  healthEl.hidden=!['broken','fail','blocked'].includes(check.state);
  healthEl.querySelector('b').textContent=healthEl.hidden?'':check.label;
  setFacts(healthEl,'节点状态',[['状态',check.label],...(check.detail?[['说明',check.detail]]:[]),['检查提醒',issues],...(node.moduleTitle?[['模块',node.moduleTitle]]:[])]);
  setFacts(scoreRing,'登记检查通过率',measured?[['已通过',passed+' / '+total],['通过率',scoreVal+'%']]:
   [['样本',total||node.checkIds?.length?'等待本构建验证':'暂无适用检查']]);
  const evidence=node.evidence;
  const registered=total||node.checkIds?.length||0;
  proofEl.hidden=!evidence||!registered;
  if(!proofEl.hidden){
   proofEl.querySelector('b').textContent=String(registered);
   setFacts(proofEl,'登记检查证据',[...checkSources(node),['待验证或复验',total?evidence.pending:registered],['失败',evidence.failed]]);
  }
  catalogStats(node,registered,inN+outN);
  teamStats(id);orderStats(id);
  scoreRing.toggleAttribute('data-empty',!measured);
  scoreArcEl.style.strokeDashoffset=String(100-(scoreVal??0));
  card.querySelector('.hub-card-score').textContent=measured?scoreVal+'%':'—';
  setFacts(ioEl,node.region||node.bank?'跨区连接':'直接连接',[['上游',inN],['下游',outN]]);
  card.querySelector('.hub-card-io').textContent=inN+' / '+outN;
  const ioSum=Math.max(1,inN+outN);
  ioInEl.style.strokeDashoffset=String(100-100*inN/ioSum);
  ioOutEl.style.strokeDashoffset=String(100-100*outN/ioSum);
  inspected?.fill?.();
  return {inN,outN};
 }

 function focusAndInspectNode(id,customNode=null,customPos=null){
  const node=customNode||nodesMap.get(id),p=customPos||nodePos.get(id);
  if(!node||!p)return;
  if(pinnedNodeId===id){unpin();return;}
  if(!inspected||card.hidden)cachedStageRect=stageEl.getBoundingClientRect();
  if(closingCard)finishCardClose();
  hover?.cancel();panelDrag.reset();
  inspectionOrigin??=rememberView();
  const switching=!!inspected&&!card.hidden;
  if(pinnedNodeId!==id){
   panelResize.cancel();
   inspectionSource(pinnedNodeId)?.setAttribute('aria-expanded','false');
  }
  const source=inspectionSource(id);
  if(cityLot(id)&&!nodePos.has(id))Object.assign(p,lotPoint(cityLot(id)));
  if(source){source.setAttribute('aria-expanded','true');source.setAttribute('aria-controls',card.id);}
  if(pinnedNodeId===growthId&&id!==growthId)growth.leave();
  const selection=inspected={node,p};
  closeInsights();
  unmountVisualizer();
  pinnedNodeId=id;labels.hide();
  codeFocusId=cityLot(id)?id:'';
  const rel=applyFocusGraph((node.bank||nodesMap.has(id))?id:'');
  if(node.bank)selection.bankLinks=rel?.links;
  stopSignalLoop();
  const zm=node.customZone||ZONE_META[zoneOf(node)]||{domainLabel:'中枢',label:'节点',accent:'#8eb6f5'};
  card.dataset.domain=zm.domain||'runtime';
  card.style.setProperty('--hub-card-accent',source?.style.getPropertyValue('--node-accent')||cityLot(id)?.color||zm.accent);
  card.querySelector('.hub-card-name').textContent=captions[node.id]||node.label;
  const {inN,outN}=paintInspectionStats(node,rel);
  const immune=win[Symbol.for('aieyra.runtime.immune')]?.snapshot?.();
  paintPerformance(immune);

  // The same region owns the visualizer for the selected node.
  selection.mount=async()=>{
   const target=docViewEl.querySelector('.hub-scene:not(.hub-page-cover)');
   const compact=!!(node.component||sampleFor(id));
   if(!target||!target.isConnected)return;
   const ticket=selection.visualTicket={};
   const current=()=>inspected===selection&&!page.hidden&&!doc.hidden&&target.isConnected&&selection.visualTicket===ticket;
   try{
    const {renderNodeVisualizer}=await getVisualizerMod();
    if(!current())return;
    const sample=sampleFor(id);
    let context={component:node.component||(sample?{id:sample}:null),immune,inN,outN,compact};
    if(id==='link.sharing'||id==='link.channel'){
     const result=await api.hub({action:'module',nodeId:id}).catch(()=>null);
     if(!current())return;
     context.linkView=result?.ok?result.data?.linkView:null;
    }
    if(id==='runtime.immune'||id==='topbar.notices'){
     const ledgerRes=hubActivity.ledger?{ok:true,data:hubActivity.ledger}:await api.hub({action:'immune_ledger'}).catch(()=>null);
     context={
      ...context,
      immuneLedger:ledgerRes?.ok?ledgerRes.data:null,
     };
    }
    if(id==='hub.library'||id==='dev.library'||id==='lib:center'||node.catId){
     const lib=await fetchDomainData('dev.library');
     context={...context,categories:node.catId?lib.categories.filter(c=>c.id===node.catId):lib.categories,
      components:node.catId?lib.components.filter(c=>c.category===node.catId):lib.components};
    }else if(id==='hub.functions'||id==='dev.functions'){
     const fn=await fetchDomainData('dev.functions');
     context={...context,templates:fn.templates,categories:fn.categories};
    }else if(id==='hub.knowledge'||id==='dev.knowledge')context={...context,...await fetchDomainData('dev.knowledge')};
    if(!current())return;
    const {view,cleanup,update,updateActivity,updateRuntimeTelemetry}=renderNodeVisualizer(doc,selection.node,{
     ...context,
     hubActivity,
     requestTelemetry:last?.requestTelemetry||null,
     hostTelemetry:last?.hostTelemetry||null,
    });
    if(compact&&context.component){view.inert=true;view.dataset.compact='true';}
    target.replaceChildren(view);disposeVisualizer=cleanup;updateVisualizer=update;updateActivityVisualizer=updateActivity;updateTelemetryVisualizer=updateRuntimeTelemetry||null;
    if(id==='hub.library'){
     const {mountLibraryPreview}=await import('./library-preview.mjs');
     if(!current())return;
     const unmount=mountShelfSamples(doc,docViewEl,mountLibraryPreview);
     disposeVisualizer=()=>{unmount();cleanup?.()};
    }
    update?.(win[Symbol.for('aieyra.runtime.immune')]?.snapshot?.());
   }catch{
    if(current())target.textContent='暂时无法加载预览';
   }
  };

  card.inert=false;card.hidden=false;
  // A quick switch only crossfades the new content. Never clone a document
  // or scale its text, and never allow an old animation to hide a new card.
  contentMotion?.cancel();contentMotion=null;
  if(switching&&!reduced()&&win.performance.now()-lastSelectionAt>=100)
   contentMotion=docViewEl.animate([{opacity:.52},{opacity:1}],
    {id:'hub-content',duration:115,easing:'cubic-bezier(.2,.74,.22,1)'});
  page.dataset.inspected='true';
  stopCamAnim();
  if(!camera.moving)paintLabels();
  domain.set(true,switching);
  void loadNodeDoc(node);
  placePanel(p);
 }

 let sharedMeasureCtx=null;
 const sharedFontWidths=new Map();
 function measureWithFont(font){
  sharedMeasureCtx??=doc.createElement('canvas').getContext('2d');
  if(sharedMeasureCtx&&sharedMeasureCtx.font!==font)sharedMeasureCtx.font=font;
  let table=sharedFontWidths.get(font);
  if(!table){
   if(sharedFontWidths.size>=8)sharedFontWidths.clear();
   table=new Map();sharedFontWidths.set(font,table);
  }
  return v=>{
   let w=table.get(v);
   if(w===undefined){
    w=sharedMeasureCtx?.measureText(v).width??v.length*10.5;
    if(table.size<4096)table.set(v,w);
   }
   return w;
  };
 }

 function drawFingerprint(d){
  const nodes=d?.network?.nodes||[],edges=d?.network?.edges||[],zones=d?.network?.zones||[];
  const kb=catalogs.kb?.docs?.length||0,lib=catalogs.lib?.components?.length||0;
  const sig=networkSignature(nodes,edges,zones);
  return [d.buildId||'',d.historical?1:0,d.failed||0,d.passed||0,d.pending||0,
   d.workspace?.revision??'',d.workspace?.cityKey||'',d.snapshot?.state||'',d.snapshot?.detail||'',
   nodes.length,edges.length,zones.length,sig,kb,lib,catalogs.lib?.revision,catalogs.functions?.revision,catalogs.functions?.docs?.length,codeCityData?.shownBuildings||0].join('|');
 }
 function draw(d,sample){
  const nextPlane=metrics?.plane||board;
  const key=nextPlane.level+'|'+drawFingerprint(d);
  if(key===revision)return;
  plane=nextPlane;
  stageEl.dataset.layout=plane.vertical?'portrait':'landscape';
  const composed=composeUnifiedNetwork(d);
  const {nodes,edges,zones:snapZones=[]}=composed.network;

  const registeredCount=nodes.length;
  const snapZoneMap=new Map(snapZones.map(z=>[z.id,z]));
  const zoneInfo=(zId,list)=>{
   if(snapZoneMap.has(zId))return snapZoneMap.get(zId);
   const members=list.filter(n=>!n.material&&n.kind!=='zone'&&!n.kind?.startsWith('kb-')&&!n.kind?.startsWith('lib-'));
   const passed=members.reduce((sum,n)=>sum+(n.passed||0),0);
   const total=members.reduce((sum,n)=>sum+(n.total||0),0);
   const issues=members.reduce((sum,n)=>sum+(n.issues||0),0);
   const decided=members.filter(n=>n.total>0).map(n=>n.state);
   const health=decided.includes('fail')?'fail':decided.includes('blocked')?'blocked':decided.includes('expired')?'expired':decided.length&&decided.every(s=>s==='pass')?'pass':'unknown';
   const score=total?Math.round(100*passed/total):null;
   return {id:zId,nodeCount:members.length,passed,total,issues,score,health};
  };
  const byZone=new Map();
  for(const n of nodes){
   const zId=zoneOf(n);
   if(!byZone.has(zId))byZone.set(zId,[]);
   byZone.get(zId).push(n);
  }
  const zoneStats=new Map();
  const roots=new Map();
  for(const [zId,list] of byZone){
   const info=zoneInfo(zId,list),meta=ZONE_META[zId],rootId=REGION_ROOTS[zId]??zId;
   zoneStats.set(zId,info);
   let root=list.find(n=>n.id===rootId);
   if(!root){
    root={id:rootId,label:meta.label,state:info?.health??'unknown',review:info?.review,
     score:info?.score,issues:info?.issues,passed:info?.passed,total:info?.total,
     summary:`${meta.domainLabel}内有 ${list.length} 个节点`,docPath:ZONE_DOCS[zId],zone:zId,kind:'zone'};
    nodes.push(root);list.unshift(root);
   }
   // A previous observation can still carry the former combined library title.
   if(zId==='dev.library'||zId==='dev.functions')root.label=meta.label;
   root.region=true;
   roots.set(zId,root);
  }
  nodesMap=new Map(nodes.map(n=>[n.id,n]));
  directory=cityIndex(codeCityData,nodes);
  guide.update(directory,d);
  for(const node of nodes)node.form=componentForm(node,directory);
  const ns='http://www.w3.org/2000/svg';
  const make=(tag,attrs,text)=>{
   const n=doc.createElementNS(ns,tag);
   for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
   if(text!==undefined)n.textContent=text;
   return n;
  };

  const edgeWeightMap=new Map(),uniqueEdges=[];
  const neighbors=new Map(nodes.map(n=>[n.id,new Set()]));
  for(const e of edges){
   if(e.from===e.to||!nodesMap.has(e.from)||!nodesMap.has(e.to))continue;
   const ek=e.from+'->'+e.to;
   const prev=edgeWeightMap.get(ek);
   if(prev){prev.mult++;continue;}
   const copy={...e,mult:1};
   edgeWeightMap.set(ek,copy);
   uniqueEdges.push(copy);
   neighbors.get(e.from).add(e.to);
   neighbors.get(e.to).add(e.from);
  }
  const dependencyCount=uniqueEdges.length;
  // Freeze actual peer counts before adding the board's visual spokes.
  // A membership line is not a dependency and must not enlarge a leaf.
  const deg=new Map([...neighbors].map(([id,peers])=>[id,peers.size]));
  for(const [zId,list] of byZone){
   const root=roots.get(zId).id,connected=neighbors.get(root);
   for(const member of list){
    if(member.id===root||connected.has(member.id))continue;
    uniqueEdges.push({from:root,to:member.id,membership:true,mult:1});
   }
  }

  const space=layoutSpace(byZone,roots,deg,CORE_RADIUS,uniqueEdges,plane,physical);
  const {regions,viewW,viewH}=space;
  const routeFibre=layoutRouter(space.physical,physical,edgeIndex);
  physical=space.physical;projectionCache.clear();
  activityRouter=createFibreRouter([...physical.values()].filter(p=>p.region||p.heart||p.growth));
  const pos=new Map([...physical].map(([id,p])=>[id,{...p}]));
  sample?.('layoutMs');
  nodePos=pos;
  districts=regions;
  for(const [id,region] of regions){
   const facts=zoneStats.get(id);
   region.checks={...facts,issues:Math.max(facts.issues||0,region.list.reduce((sum,n)=>sum+(n.kind==='zone'?0:n.issues||0),0))};
  }
  const cx=viewW/2,cy=viewH/2;
  const maxDeg=Math.max(2,...deg.values());
  maxEdgeDegree=maxDeg;

  const fragment=doc.createDocumentFragment();
  const viewport=make('g',{class:'hub-viewport'});
  const regionLayer=make('g',{class:'hub-regions'});
  const codeDistrictLayer=make('g',{class:'hub-code-districts','aria-hidden':'true'});
  const edgeLayer=make('g',{class:'hub-edges'});
  const nodeLayer=make('g',{class:'hub-nodes'});
  traceTags=make('g',{class:'city-trace-tags','pointer-events':'none','aria-hidden':'true'});tagKey='';
  hover.cancel();circuits.bind(physical);
  viewport.append(regionLayer,edgeLayer,circuits.layer,codeDistrictLayer,nodeLayer,traceTags);
  fragment.append(viewport);
  codeCityLayout=layoutCodeCity(codeCityData,physical,plane);
  codeCityLayout.materialLinks=materialLinks(nodes,codeCityLayout.buildings);
  for(const b of codeCityLayout.buildings.values())b.form=componentForm(b,directory);
  codeDistrictEls=[];
  bankLabels.length=0;
  function addBank(block,sites){
   const el=make('g',{class:'hub-code-district-label','data-bank':block.id,style:'--bank-accent:'+(block.color||'#7fe8f2')});
   codeDistrictLayer.append(el);
   sites.sort((a,b)=>b.degree-a.degree||a.path.localeCompare(b.path,'en'));
   const core=make('g',{class:'hub-bank-core','data-bank-core':block.id,tabindex:0,role:'button',
    'aria-label':block.label+'，'+block.count+' 个源码文件','aria-controls':card.id,
    'aria-expanded':String(pinnedNodeId==='bank:'+block.id),'aria-keyshortcuts':'Enter Space Shift+Enter',
    'aria-description':'单击查看源码区，按住 Shift 单击或按 Shift+Enter 定位分区',style:'--bank-accent:'+block.color});
   const r=block.radius;
   const glyph=make('g',{transform:'scale('+(r/8)+')'});
   glyph.append(make('rect',{x:-8,y:-8,width:16,height:16,rx:2.6}),
    make('path',{d:NODE_GLYPHS[sourceGlyph[block.id]]||'M-2 -3L-5 0L-2 3M2 -3L5 0L2 3M1 -4L-1 4'}));
   core.append(glyph);nodeLayer.append(core);
   core.addEventListener('keydown',ev=>{
    if(ev.key!=='Enter'&&ev.key!==' ')return;
    ev.preventDefault();if(!ev.repeat)openBank(block,ev.shiftKey);
   });
   core.addEventListener('focus',()=>paintLabels());
   core.addEventListener('blur',()=>paintLabels());
   codeDistrictEls.push({el,block,sites,core});
  }
  const files=new Map(codeCityLayout.blocks.map(b=>[b.id,[]]));
  for(const file of codeCityLayout.buildings.values())files.get(file.block).push(file);
  for(const block of codeCityLayout.blocks)addBank(block,files.get(block.id));
  if(bankFocus)bankFocus=codeDistrictEls.find(b=>b.block.id===bankFocus.id)?.block||null;

  // AI-SPEC: hub.spatial-regions | 单一二维画布，区域、节点和依赖共用平面坐标；区域直达与总纲不依赖缩放层级 | 知识库/00-项目蓝图共识与认知总纲.md
  for(const [id,reg] of regions){
   const meta=ZONE_META[id];
   reg.el=make('g',{class:'hub-region','data-zone':id,'data-domain':meta.domain,'aria-hidden':'true',style:`--zone-accent:${meta.accent}`});
   regionLayer.append(reg.el);
  }

  const totalNodes=registeredCount,totalEdges=dependencyCount;
  const totalIssues=d.failed??0,totalPassed=d.passed??0,totalChecks=totalIssues+totalPassed+(d.pending??0);
  const osState=totalIssues>0?'fail':totalChecks>0&&totalPassed===totalChecks?'pass':'unknown';
  const osMasterNode={
   id:'os.root',label:'Aieyra OS',state:osState,
   score:totalChecks?Math.round(100*totalPassed/totalChecks):null,
   passed:totalPassed,total:totalChecks,issues:totalIssues,
   inDegree:totalNodes,outDegree:totalEdges,
   summary:`${totalNodes} 个节点，${totalEdges} 条连接`,
   editions:(d.network?.editions||[]).map(ed=>ed.id),
   docPath:'00-项目蓝图共识与认知总纲.md',
   customZone:{domain:'dev',domainLabel:'Aieyra OS',label:'全局总纲',accent:'#8ec8ff'},
   isMacro:true,zoneStats:snapZones,
  };
  const books=new Map([[osMasterNode.id,osMasterNode]]);
  for(const domain of ['runtime','dev']){
   const ids=[...regions.keys()].filter(id=>ZONE_META[id].domain===domain);
   if(!ids.length)continue;
   const stats=ids.map(id=>zoneStats.get(id));
   const sum=key=>stats.reduce((total,row)=>total+(row[key]||0),0);
   const count=ids.reduce((total,id)=>total+byZone.get(id).length-Number(roots.get(id).kind==='zone'),0);
   const meta=ZONE_META[ids[0]],title=meta.domainLabel,id='domain.'+domain;
   const passed=sum('passed'),total=sum('total'),issues=sum('issues');
   books.set(id,{id,label:title,isMacro:true,passed,total,issues,score:total?Math.round(passed*100/total):null,
    state:issues?'fail':total&&passed===total?'pass':'unknown',inDegree:count,outDegree:ids.length,
    summary:`${title}包含 ${ids.length} 个区域，共 ${count} 个节点`,docPath:`00-${title}总纲.md`,
    customZone:{...meta,label:title},zoneStats:stats});
  }
  
  stageEl.aieyraCity={
   diagnose:options=>diagnoseBoard(options,{
    stage:stageEl,card,nodes:nodesMap,positions:nodePos,camera,orbit,metrics,zoneOf,
    focus:focusAndInspectNode,trace:traceNode,reset:resetCam,
    view:()=>({selected:pinnedNodeId,loading:!docViewEl.childElementCount,signals:wireSignal}),
   }),
   visitStation:id=>id?visitStation(id):resetCam(),
   inspectBook:id=>{if(books.has(id))focusAndInspectNode(id,books.get(id),{x:cx,y:cy});},
   reset:resetCam,
   get books(){return [...books.keys()];},
   get codeCity(){return codeCityLayout?{components:codeCityLayout.components.size,blocks:codeCityLayout.blocks.length,buildings:codeCityLayout.buildings.size,edges:codeCityLayout.edges.length,bridges:codeCityLayout.bridges.length}:null;},
  };
  edgeEls=[];
  edgeIndex=new Map();
  nodeAdj=new Map();
  focusedNodes.clear();
  focusedEdges.clear();
  uniqueEdges.forEach(edge=>{
   const a=pos.get(edge.from),b=pos.get(edge.to);
   if(!a||!b)return;
   const fromNode=nodesMap.get(edge.from);
   const fromZone=ZONE_META[zoneOf(fromNode||{id:edge.from})]||{accent:'#7cb8ff'};
   const edgeState=!edge.membership&&d.historical?'expired':(edge.state||'declared');
   const combinedDeg=(deg.get(edge.from)||1)+(deg.get(edge.to)||1)+edge.mult*2;
   const cross=a.zone!==b.zone;
   const {style}=synapse(fromZone.accent,combinedDeg,edgeState,cross,edge.membership);

   const path=make('path',{
    class:'hub-synapse','data-state':edgeState,'data-from':edge.from,'data-to':edge.to,
    'data-cross':String(cross),
    style,
   });
   if(edge.membership)path.setAttribute('data-membership','');
   edgeLayer.append(path);
   const from=physical.get(edge.from),to=physical.get(edge.to);
   const routePath=edge.membership?fibrePath(from,to,true):routeFibre(from,to,edgeWeightMap.has(edge.to+'->'+edge.from));
   const record={el:path,from:edge.from,to:edge.to,path:routePath,cross,state:edgeState,membership:edge.membership};
   if(to.parent===edge.from){record.branch=true;path.setAttribute('data-branch','');}
   if(edge.membership&&to.parent)record.indirect=true;
   edgeEls.push(record);
   if(!nodeAdj.has(edge.from))nodeAdj.set(edge.from,[]);
   if(!nodeAdj.has(edge.to))nodeAdj.set(edge.to,[]);
   nodeAdj.get(edge.from).push(record);
   if(edge.from!==edge.to)nodeAdj.get(edge.to).push(record);
   if(!edge.membership)edgeIndex.set(edge.from+'->'+edge.to,record);
  });

  const css=win.getComputedStyle(page);
  const labelFont=`600 15px ${css.fontFamily||'system-ui, "Microsoft YaHei", sans-serif'}`;
  const measureText=measureWithFont(labelFont);
  // Keep the accessible button and label on every node. Fit the text in
  // the same update that first considers this caption for display.
  function prepareTitle(title){
   const lines=fitTitle(title.captionText,measureText,title.district?152:98);
   lines.forEach((line,i)=>title.el.append(make('tspan',{x:'0',dy:i?(title.district?22:18):0},line)));
   title.lines=lines.length;title.width=Math.max(...lines.map(measureText),1);
   title.prepare=null;
  }
  const active=svg.contains(doc.activeElement)?doc.activeElement?.dataset:null;
  const returnNode=active?.bankCore?'bank:'+active.bankCore:active?.node;
  nodeEls=new Map();
  nodes.forEach(n=>{
   const p=pos.get(n.id);
   if(!p)return;
   const st=n.state||'unknown';
   const zId=zoneOf(n);
   const zm=ZONE_META[zId]||{domain:'runtime',accent:'#8eb6f5'};
   const degree=deg.get(n.id)||0;
   const isHub=degree>=4||n.region;
   const heart=n.id===heartId;
   const ringR=p.radius;
   const coreColor=st==='fail'||st==='broken'?'#ff776a':st==='blocked'?'#ffb467':heart?'#64efdc':n.id===growthId?'#80e7b8':zm.accent;

   const g=make('g',{
    class:'hub-neuron','data-node':n.id,'data-state':st,'data-zone':zId,'data-domain':zm.domain,
    'data-form':p.form||'','data-module':n.module||'','data-editions':(n.editions||[]).join(','),
    'data-hub':isHub?'true':'false','data-kind':n.kind||'node',
    style:`--node-accent:${coreColor}`,
    transform:`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`,
   });
   if(n.region)g.setAttribute('data-region','');
   if(heart)g.setAttribute('data-heart','');
   if(n.id===growthId)growth.bindNode(g,make);
   if(p.family)g.dataset.family=p.family;
   if(p.parent)g.dataset.parent=p.parent;
   if(p.branch)g.setAttribute('data-branch','');
   // A transparent stroke extends the same shape for the pointer without
   // creating a second hit target for every keyboard entry.
   const ring=make('rect',{class:'hub-node-ring',x:-ringR,y:-ringR,width:2*ringR,height:2*ringR,
    rx:ringR*cornerRatio(p),'stroke-width':n.region||heart?2:Math.min(4,ringR*.55)});
   if(!n.region&&!heart)g.style.setProperty('--hub-detail-corner',ringR*cornerRatio(p,1)+'px');
   const cell=physical.get(n.id);
   cell.color=coreColor;
   cell.neighbors=p.neighbors=neighbors.get(n.id);
   const glyph=make('g',{class:'hub-node-glyph','pointer-events':'none'});
   const icon=n.region?ZONE_GLYPHS[zId]:glyphForNode(n,zId);
   const single=/^<path d="([^"]+)"\/>$/.exec(icon);
   if(single)glyph.append(make('path',{d:single[1]}));
   else glyph.innerHTML=icon;
   glyph.setAttribute('transform',heart?'scale(7.1)':n.id===growthId?'scale(6.2)':('scale('+(ringR*(n.region?.087:.104)).toFixed(4)+')'));
   const labelEl=make('text',{class:'hub-node-label',x:'0',y:'0','text-anchor':'middle'});
   p.neuralTitle={el:labelEl,region:!!n.region||heart,district:!!n.region,prepare:prepareTitle,
    captionText:captions[n.id]??branchSymbol(n)?.[0]??n.label,
    priority:(heart?14000:n.region?9000:0)+(['broken','fail'].includes(st)?4000:0)+(imagePath.includes(n.id)?4:0)+degree};

   g.setAttribute('role','button');
   g.setAttribute('tabindex','0');
   g.setAttribute('aria-label',captions[n.id]||n.label);
   g.setAttribute('aria-controls',card.id);
   g.setAttribute('aria-expanded',String(pinnedNodeId===n.id));
   g.append(ring);
   if(heart)chip.mount(g,make);
   if(heart)g.querySelector('.hub-chip').insertBefore(glyph,g.querySelector('.chip-trace'));else g.append(glyph);
   g.append(labelEl);
   const activate=keyboard=>{
    if(n.id===growthId&&(growth.member||growth.grouped)&&pinnedNodeId===growthId){
     growth.leave();docViewEl.scrollTop=0;growth.mount(docViewEl,headingEl);return;
    }
    if(pinnedNodeId===n.id){unpin();return;}
    focusAndInspectNode(n.id);
    if(keyboard&&inspected){inspected.keyboard=true;focusInspection();}
   };
   g.addEventListener('keydown',ev=>{
    if(ev.key!=='Enter'&&ev.key!==' ')return;
    ev.preventDefault();
    if(!ev.repeat)activate(true);
   });
   g.addEventListener('click',ev=>{
    ev.stopPropagation();
    if(ev.altKey||ev.detail>1||stageEl.dataset.orbiting||panelDrag.busy||pan.moved&&ev.detail>0)return;
    activate(false);
   });
   nodeLayer.append(g);
   const origin=physical.get(n.id);
   if(origin){
    g.dataset.world=[origin.x,origin.y,origin.radius||16].join(',');
   }
   nodeEls.set(n.id,g);
  });

  graphWidth=viewW;graphHeight=viewH;
  // The stage and dock are independent of the transformed world. Read their
  // geometry before installing the SVG to avoid a synchronous layout of it.
  measureCanvas();
  svg.setAttribute('role','group');
  svg.setAttribute('aria-label','Aieyra 中枢工程地图，W 和 S 推近拉远，A 和 D 左右移动，左键拖动平移，按 Ctrl+F、/ 或中键查找，滚轮缩放，按 0 回全景，单击模块查看详情');
  svg.setAttribute('width',String(viewW));
  svg.setAttribute('height',String(viewH));
  svg.setAttribute('viewBox',`0 0 ${viewW} ${viewH}`);
  svg.style.width=`${viewW}px`;
  svg.style.height=`${viewH}px`;
  sample?.('elementsMs');
  svg.replaceChildren(fragment);
  const interrupted=signalPulses.map(ev=>({from:ev.reverse?ev.target.to:ev.target.from,to:ev.reverse?ev.target.from:ev.target.to,kind:ev.kind||'signal',ts:ev.start}));
  stopSignalLoop();pulseCadence.clear();lens=null;renderer.load(physical,edgeEls,{regions,codeCity:codeCityLayout});
  // Publish the directory with its new source positions only once the
  // old lens is detached. A centered origin can stay fixed across resizes.
  growth?.indexed(directory,plane.growth);
  if(interrupted.length)pendingSignals.unshift(...interrupted.slice(0,6));
  projectNeurons(true,true);paintOrderStatus(false);
  replayRecent();
  if(returnNode)inspectionSource(returnNode)?.focus({preventScroll:true});
  camera.repaint();
  if(inspected){
   const next=nodePos.get(pinnedNodeId);
   if(next)inspected.p=next;
   const bank=bankFor(pinnedNodeId);
   if(bank){
    inspected.node.bank=bank;
    inspected.p={...lotPoint(bank.block.center),radius:bank.block.radius};
    paintInspectionStats(inspected.node,applyFocusGraph(pinnedNodeId));
   }else if(inspected.node.bank)clearPin();
   const current=nodesMap.get(pinnedNodeId)||books.get(pinnedNodeId);
   if(current){
    const rel=applyFocusGraph(nodesMap.has(pinnedNodeId)?pinnedNodeId:'');
    // Repaint evidence in place without reopening the document or preview.
    inspected.node=current;
    paintInspectionStats(current,rel);
   }
  }
  else if(pinnedNodeId||focusId||codeFocusId||closingCard||!card.hidden){clearPin();}
  revision=key;
  sample?.('mountMs');
 }

 // Preserve the nearest visible location when a resize changes the board.
 // The overview stays at its origin. An open card keeps its original body,
 // focus and scroll position through the layout change.
 function reflow(){
  if(!last||!metrics||metrics.plane===plane)return;
  const before={plane,physical,files:codeCityLayout?.buildings};
  const current=rememberView();
  const views=[current,areaOrigin,inspectionOrigin,orbit.tracing?.from];
  if(pan.active)pan.reset();
  stopCamAnim();
  draw(last);
  reframeViews(views,before,{plane,physical,files:codeCityLayout?.buildings});
  camera.set({x:current.x,y:current.y,scale:current.scale});
 }
 const reframe=()=>{
  if(page.hidden||doc.hidden)return;
  hover?.cancel();panelDrag.end();
  measureCanvas();reflow();
  if(inspected)placePanel(inspected.p);else paintOrderStatus(false);
  camera.repaint();
 };
 let reframeId=0;
 const resize=new win.ResizeObserver(()=>{
  if(reframeId||page.hidden||doc.hidden)return;
  reframeId=win.requestAnimationFrame(()=>{reframeId=0;reframe();});
 });
 let nextFullRead=0,readSerial=0;
 const connection=hubConnection(result=>win[Symbol.for('aieyra.runtime.immune')]?.baseline?.recordOutcome('hub.map','connection',result));
 // A revision probe can report task progress without a topology change.
 // Only animate new activity. A delayed refresh must never replay old work.
 let workSeq=0;
 function showWork(sample){
  const fresh=sample&&sample.seq>=workSeq&&Date.now()-sample.sampled<=5000;
  const running=fresh?!!sample.running:null,tasks=fresh?sample.tasks||null:null;
  const taskSampledAt=fresh&&Number.isSafeInteger(sample.sampled)?sample.sampled:null;
  const old=hubActivity.tasks;
  if(running!==hubActivity.running||tasks?.queued!==old?.queued||tasks?.running!==old?.running||tasks?.cancelling!==old?.cancelling||taskSampledAt!==hubActivity.taskSampledAt)
   syncActivity({running,tasks,taskSampledAt});
  if(!fresh)return;
  if(sample.seq===workSeq)return;
  workSeq=sample.seq;
  if(!sample.at||Date.now()-sample.at>3500)return;
  fireRealSignal('core.rpc','desktop.ipc','sync');
  fireRealSignal('desktop.ipc','os.home','sync');
 }
 async function probeWorkspace(ticket){
  if(ticket!==generation||doc.hidden||page.hidden)return;
  if(win.performance.now()>=nextFullRead)return refresh(ticket);
  const probe=await api.hub({action:'revision'}).catch(()=>null);
  if(ticket!==generation||doc.hidden||page.hidden)return;
  connection('revision',!!(probe?.ok&&probe.data));
  const previous=daily;
  daily=probe?.ok&&!last?.workspace?.isolated&&probe.data?.revision===last?.workspace?.revision?probe.data?.daily??null:null;
  if(daily?.state!==previous?.state||daily?.at!==previous?.at||daily?.operations?.length!==previous?.operations?.length){
   updateBrief?.();
   const info=inspection?.directReadout;
   if(info?.dailyLabel){
    const next=withDailyReadout(nodesMap.get(inspection.id),info,daily);
    if(next.dailyLabel!==info.dailyLabel){inspection.directReadout=next;readout.show(inspection);}
   }
  }
  showWork(probe?.data?.activity);
  // Refresh this readout even if no project files changed. Revision reads
  // already run while visible and carry no identities or conversation text.
  hubActivity.growthObservation=probe?.ok?probe.data?.growthObservation??null:null;
  if(inspected?.node?.id==='contacts.groups')updateActivityVisualizer?.(hubActivity);
  if(probe?.ok&&probe.data&&probe.data.revision!==last?.workspace?.revision){
   if(!pinnedNodeId&&!orbit.tracing&&!reduced()){
    pendingSignals.push({from:'hub.engine',to:'hub.map',kind:'sync',ts:win.performance.now()});
   }
   return refresh(ticket);
  }
  if(probe?.ok&&last?.workspace?.isolated)updateWire(probe.data?.telemetry);
  timer=win.setTimeout(()=>void probeWorkspace(ticket),1250);
 }
 async function refresh(ticket){
  win.clearTimeout(timer);
  const serial=++readSerial;
  const current=()=>ticket===generation&&serial===readSerial;
  const opening=!codeCityData;
  // Only the first paint blocks navigation. A background refresh keeps the
  // already interactive map available even if a data source is slow.
  if(opening){domainCache.clear();docCache.clear();}
  const firstPaint=!svg.querySelector('.hub-node-ring');
  if(firstPaint)page.setAttribute('aria-busy','true');
  try{
   const meter=win[Symbol.for('aieyra.diagnostic.frames')],start=meter?win.performance.now():0;
   const [r,kbRes,libRes,functionsRes,immuneRes,cityRes]=await Promise.all([
    api.hub({action:'status',opening}).catch(()=>null),
    fetchDomainData('dev.knowledge').catch(()=>null),
    fetchDomainData('dev.library').catch(()=>null),
    fetchDomainData('dev.functions').catch(()=>null),
    api.hub({action:'immune_ledger'}).catch(()=>null),
    opening?api.hub({action:'code_city',opening}).catch(()=>null):null,
   ]);
   if(!current())return;
   connection('status',!!(r?.ok&&r.data?.network));
   if(!r?.ok||!r.data?.network)throw Error();
   const d=r.data;
   const changed=d.workspace?.cityKey&&d.workspace.cityKey!==last?.workspace?.cityKey;
   const city=changed&&!opening?await api.hub({action:'code_city'}):cityRes;
   if(!current())return;
   if(changed&&!city?.data)throw Error('工作区地图更新中');
   if(last?.workspace?.revision!==d.workspace?.revision)docCache.clear();
   if(kbRes)catalogs.kb=kbRes;
   if(libRes)catalogs.lib=libRes;
   if(functionsRes)catalogs.functions=functionsRes;
   if(city?.ok&&city.data){codeCityData=city.data;bankFileListCache.clear();}
   // A retained notice is history. Keep it out of the run's check totals.
   daily=d.workspace?.isolated?null:d.daily??null;
   const officeState=({online:'pass',offline:'fail'})[d.link?.office];
   syncActivity({growthObservation:d.growthObservation||null,link:d.link||null,linkObservedAt:d.link?.observedAt||null,
    ledger:immuneRes?.ok?immuneRes.data:null,
    ledgerObservedAt:immuneRes?.ok?(immuneRes.data?.clusters?.[0]?.lastAt||null):null,
    service:officeState?{label:'办公室',state:officeState}:null});
   const received=meter?win.performance.now():0,previous=revision;
   const nextLinkSig=(d.link?.seats||[]).map(s=>`${s.id}:${s.state||''}`).join('|');
   const linkChanged=!!lastLinkSeatSig&&!!nextLinkSig&&nextLinkSig!==lastLinkSeatSig;
   if(nextLinkSig)lastLinkSeatSig=nextLinkSig;
   last=d;
   if(inspected)teamStats(inspected.node.id);
   const phases={};
   let lastPhase=received;
   draw(d,meter?name=>{
    const at=win.performance.now();
    phases[name]=Math.round((at-lastPhase)*10)/10;
    lastPhase=at;
   }:null);
   showWork(d.activity);
   updateWire(d.telemetry,revision!==previous);
   insightsHandle?.updateRuntimeTelemetry?.({requestTelemetry:d.requestTelemetry||null,hostTelemetry:d.hostTelemetry||null});
   updateTelemetryVisualizer?.({requestTelemetry:d.requestTelemetry||null,hostTelemetry:d.hostTelemetry||null});
   if(linkChanged&&!pinnedNodeId&&!orbit.tracing){
    fireRealSignal('link.presence','link.canvas','link');
    fireRealSignal('link.canvas','hub.map','link');
   }
   if(meter){meter.value.hubPaints??=[];meter.value.hubPaints.push({readMs:Math.round((received-start)*10)/10,drawMs:Math.round((win.performance.now()-received)*10)/10,rebuilt:revision!==previous,samples:r.data.link?.sampleMs,...phases});}
   emptyState.textContent=d.network.nodes.length?'':'尚无链路快照';
   emptyState.hidden=!!d.network.nodes.length;
  }catch(err){
   if(!current())return;
   daily=null;
   syncActivity({growthObservation:null,running:null,tasks:null,link:null,service:null,ledger:null,linkObservedAt:null,taskSampledAt:null,ledgerObservedAt:null});
   if(last?.network?.nodes?.length&&svg.firstElementChild)return;
   emptyState.textContent='暂时无法读取运行状态，稍后自动重试。';
   emptyState.hidden=false;
  }finally{if(current()&&!doc.hidden){
   if(firstPaint){
    page.removeAttribute('aria-busy');
    doc.dispatchEvent(new win.Event('hub-map-settled'));
   }
   nextFullRead=win.performance.now()+60000;
   timer=last?.workspace?win.setTimeout(()=>void probeWorkspace(ticket),1250):win.setTimeout(()=>void refresh(ticket),60000);
  }}
 }
 // Load the selected canvas ledger only on entry. Reconcile newer events
 // in memory. Neither a project switch nor a receipt can navigate this map.
 const orderMetric=find('#hub-orders');
 function orderStats(id){
  const {state,waiting,active}=orderSummary;
  orderMetric.hidden=!state||!['workspace.receipt','core.image-service','workspace.artist'].includes(id);
  if(orderMetric.hidden)return;
  const badge=orderBadge(orderSummary);
  orderMetric.dataset.status=badge;
  orderMetric.querySelector('path').setAttribute('d',stateShape(badge));
  orderMetric.querySelector('b').textContent=waiting||active?String(Math.min(99,waiting||active))+((waiting||active)>99?'+':''):'';
  const proof=deliveryView(orderSummary);
  setFacts(orderMetric,'当前项目的绘图回执',[['服务',state],...(proof?[['画布',proof.title]]:[]),['待核对',waiting],['执行中',active]]);
 }
 function paintOrderStatus(repaint=true){
  const {state,waiting,active}=orderSummary;
  const g=nodeEls.get('core.image-service');
  if(g){
   if(!state){delete g.dataset.order;g.removeAttribute('aria-description');}
   else{
    g.dataset.order=state;
    const result=deliveryView(orderSummary);
    g.setAttribute('aria-description',[state,result?.title,'待核对 '+waiting,'执行中 '+active].filter(Boolean).join('，'));
   }
  }
  orderStats(pinnedNodeId);
  circuits.jobs(active);
  if(repaint){paintLabels();paintPlane();}
 }
 const orderFeed=createOrderFeed(async()=>{
  if(!api.workspaceCanvas)return {projectId:null,jobs:[]};
  const r=await api.workspaceCanvas({action:'orderActivity'});
  if(!r?.ok)throw Error('无法读取项目回执');
  return r.value;
 },(summary,announce)=>{
  orderSummary=summary;
  syncActivity({orders:summary});
  if(!page.hidden&&!doc.hidden){
   paintOrderStatus();
   if(pinnedNodeId&&announce)orbit.message('关联状态已更新');
  }
 });
 const unbindOrders=api.onCanvasOrder?.(orderFeed.event);
 const saved=e=>{if(!page.hidden&&!doc.hidden)void orderFeed.verify(e.detail?.projectId);};
 doc.addEventListener('aieyra:canvas-saved',saved);
 win.addEventListener('pagehide',()=>{
  unbindOrders?.();doc.removeEventListener('aieyra:canvas-saved',saved);orderFeed.stop();
 },{once:true});
 // Opening the hub itself is observed before the new screen subscribes.
 // Reconcile only this entry's events once the actual endpoints exist.
 let entryTime=0;
 function replayRecent(){
  if(!lens||!nodeEls.size||!renderer.available)return;
  const now=win.performance.now();
  const queued=pendingSignals.splice(0);
  if(entryTime){
   const from=entryTime;entryTime=0;
   const bus=win[Symbol.for('aieyra.hub.telemetry')];
   for(const ev of (bus?.recent?.()||[]).slice().reverse()){
    if(ev.ts>=from&&now-ev.ts<5000)fireRealSignal(ev.from,ev.to,ev.kind,ev.ts);
   }
  }
  for(const ev of queued){
   if(now-ev.ts<5000)fireRealSignal(ev.from,ev.to,ev.kind,ev.ts);
  }
 }
 const attachTelemetry=()=>{
  syncActivity(noActivity());
  chip.start(!!(overlayFocus||stageEl.dataset.moving));
  entryTime=win.performance.now()-220;
  replayRecent();
  void orderFeed.start();
  unsubTelemetry?.();
  const bus=win[Symbol.for('aieyra.hub.telemetry')];
  unsubTelemetry=bus?bus.subscribe(ev=>{
   if(!pinnedNodeId&&!orbit.tracing)fireRealSignal(ev.from,ev.to,ev.kind,ev.ts);
   if(inspected&&ev.kind==='heartbeat'&&ev.from==='ui.entry'&&ev.to==='runtime.immune'){
    paintPerformance(win[Symbol.for('aieyra.runtime.immune')]?.snapshot?.());
   }
  }):null;
 };
 const stop=()=>{
  page.removeAttribute('aria-busy');
  growth?.stop();
  hover?.cancel();panelDrag.end();guide.close();generation++;stopCamAnim();stopSignalLoop();pendingSignals.length=0;pan.reset();orbit.stop();domain.finish();
  hubActivity=noActivity();lastSense=null;daily=null;renderer.suspend();
  chip.stop();orderFeed.stop();labels.hide();circuits.clear();pulseCadence.clear();
  if(closingCard)finishCardClose();
  if(moveSettleTimer){win.clearTimeout(moveSettleTimer);moveSettleTimer=0;}
  delete stageEl.dataset.dragging;delete stageEl.dataset.moving;win.clearTimeout(timer);resize.disconnect();win.cancelAnimationFrame(reframeId);reframeId=0;unsubTelemetry?.();unsubTelemetry=null;
  if(inspected)inspected.visualTicket=null;
  unmountVisualizer();
 };
 function startMap(){
  if(doc.hidden||!navigation.is(page.id))return;
  const previous=revision;
  measureCanvas();reflow();
  // stop() clears the circuit layer. A layout rebuild rebinds the selected
  // node itself, but an unchanged board otherwise keeps an empty overlay.
  if(inspected&&focusId&&previous===revision)applyFocusGraph(focusId);
  camera.repaint();resize.observe(page);attachTelemetry();void refresh(generation);void inspected?.mount();
  growth.start();
 }
 growth=mountGrowth({api,page,stage:stageEl,repaint(){
  paintPlane();
  if(lens&&!page.hidden){names.invalidate();paintLabels();}
 },
  onRoster(team){
   if(pinnedNodeId!==growthId)return;
   teamStats(growthId,team);
   if(inspected&&inspected.emptyGrowth!==undefined&&inspected.emptyGrowth!==growth.empty&&
      !panelSizes.has(growthId)&&!panelDrag.busy&&!card.dataset.resizing)placePanel(inspected.p);
  },
  expandGroup(point,step){
  if(!metrics||!lens)return;
  enterArea();bankFocus=null;orbit.restore();
  const q=lens.point(point);
  // Aim for legible names while bounding the number of portraits in a
  // high-DPI viewport. The group remains centered even at the zoom limit.
  const spacing=Math.min(134,Math.max(72,Math.sqrt(metrics.width*metrics.height/128)));
  const scale=camera.limit(Math.max(1,spacing/(step*metrics.scale*lens.zoom)));
  centerOn(q,scale);
 },openGrowth({toggle,keyboard}){
  if(toggle){unpin();return;}
  if(pinnedNodeId!==growthId)focusAndInspectNode(growthId);
  else if(inspected)inspected.keyboard=keyboard;
  if(keyboard&&inspected){inspected.keyboard=true;focusInspection();}
 }});
 const close=()=>{navigation.resume();button.focus({preventScroll:true});};
 // AI-CHAIN: ui.entry -> hub.entry | 桌面导航 | center | center.entry
 // AI-CHAIN: hub.entry -> hub.map | 只读状态页与会话返回 | center | center.entry, center.map
 const open=button.onclick=()=>{
  if(navigation.is(page.id)){close();return;}
  navigation.open(page.id,'中枢',{viewKey:'hub'});stageEl.focus({preventScroll:true});
 };
 page.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.target?.matches?.('textarea,input')&&e.key!=='Escape')return;
  if(e.key==='Escape'){
   e.preventDefault();e.stopPropagation();
   if(pinnedNodeId)unpin();
   else if(orbit.tracing)backFromTrace();
   else if(stageEl.dataset.station||bankFocus||areaOrigin)leaveArea();
   else close();
  }
  else if(e.key==='+'||e.key==='='||e.key==='-'){
   e.preventDefault();
   zoomCanvas(e.key==='-'?103:-103,{x:graphWidth/2,y:graphHeight/2});
  }
  else if(e.key==='0'){e.preventDefault();resetCam();}
 });
 const onOverlayBounds=e=>{
  const d=e?.detail;
  overlayBounds=d?.visible&&d.bounds?d.bounds:null;
 };
 function applyBoardHint(hint){
  if(!hint||typeof hint!=='object'||page.hidden||doc.hidden)return;
  if(pinnedNodeId===growthId&&hint.origin!=='user_click')return;
  const action=String(hint.action||'focus');
  const ids=(Array.isArray(hint.node_ids)?hint.node_ids:[hint.node_id]).map(v=>String(v||'').trim()).filter(Boolean);
  const existingIds=ids.filter(id=>nodesMap.has(id)||nodePos.has(id));
  const respectMs=hint.origin==='user_click'?0:Math.max(0,Number(hint.respect_user_camera_ms??3000));
  const userHoldingCamera=panelDrag.busy||!!stageEl.dataset.dragging||!!stageEl.dataset.orbiting||
   (respectMs>0&&lastUserCameraAt>0&&win.performance.now()-lastUserCameraAt<respectMs);
  const navigate=hint.auto_focus!==false&&!userHoldingCamera;
  if(action==='reset'){if(navigate)resetCam();return;}
  const pulseMs=Math.min(3000,Math.max(600,Number(hint.pulse_duration_ms||2000)));
  const severity=String(hint.severity||'info');
  const pulseKind=severity==='critical'?'error':['degraded','warning','advisory'].includes(severity)?'warn':'signal';
  if(action==='open_node'&&existingIds.length){
   if(navigate&&pinnedNodeId!==existingIds[0])focusAndInspectNode(existingIds[0]);
   return;
  }
  if(action==='trace'&&existingIds.length){
   if(navigate)traceNode(existingIds[0]);
   return;
  }
  if((action==='focus'||action==='pulse'||action==='highlight_alerts')&&existingIds.length){
   if((action==='focus'||action==='highlight_alerts')&&navigate&&metrics){
    const pts=existingIds.map(id=>nodePos.get(id)).filter(Boolean);
    if(pts.length){
     const s=metrics.scale||1;
     const rect=cachedStageRect||stageEl.getBoundingClientRect();
     let leftInset=16,rightInset=16;
     if(overlayBounds&&rect.width>0){
      const obLeft=Number(overlayBounds.x||0),obW=Number(overlayBounds.width||0);
      if(obW>0&&obW<rect.width*0.72){
       if(obLeft+obW/2>rect.left+rect.width/2)rightInset=Math.max(16,Math.round(rect.right-obLeft+16));
       else leftInset=Math.max(16,Math.round(obLeft+obW-rect.left+16));
      }
     }
     const bounds={
      left:Math.min(...pts.map(p=>p.x-72)),right:Math.max(...pts.map(p=>p.x+72)),
      top:Math.min(...pts.map(p=>p.y-60)),bottom:Math.max(...pts.map(p=>p.y+72)),
     };
     const usableW=Math.max(180,metrics.width-leftInset-rightInset);
     const area={left:(leftInset-metrics.x)/s,top:(64-metrics.y)/s,width:usableW/s,height:Math.max(140,metrics.height-96)/s};
     const next=frameBounds(bounds,area,{min:.65,max:2.4});
     camera.go(next,260);
    }
   }
   if(canSignal()){
    const now=win.performance.now();
    for(const id of existingIds.slice(0,12))sendPulse(id,pulseKind,now,false,pulseMs);
    const hintEdges=Array.isArray(hint.edges)?hint.edges:[];
    for(const e of hintEdges.slice(0,12)){
     const rec=edgeIndex.get(e.from+'->'+e.to);
     if(rec)sendPulse(rec,e.kind||pulseKind,now,false,pulseMs);
    }
    if(signalPulses.length||signalRipples.length)startSignal();
   }
  }
 }
 const onBoardHintEvent=e=>applyBoardHint(e?.detail);
 doc.addEventListener('hub-overlay-bounds',onOverlayBounds);
 doc.addEventListener('hub:board-hint',onBoardHintEvent);
 const unsubBoardHint=api?.onHubBoardHint?.(applyBoardHint);
 doc.addEventListener('workspace-view-change',()=>{
  stop();
  if(navigation.is(page.id)){
   button.setAttribute('aria-current','page');startMap();
  }else if(navigation.dockView===page.id)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 });
 doc.addEventListener('visibilitychange',()=>{stop();if(!doc.hidden&&navigation.is(page.id))startMap();});
 win.addEventListener('pagehide',()=>{stop();unsubBoardHint?.();doc.removeEventListener('hub-overlay-bounds',onOverlayBounds);doc.removeEventListener('hub:board-hint',onBoardHintEvent);renderer.dispose();},{once:true});
 return open;
}
