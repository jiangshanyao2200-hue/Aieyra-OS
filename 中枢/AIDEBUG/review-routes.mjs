// AI-CHAIN: hub.subsystems -> hub.coverage | Suggest a manual check for files loaded outside the static import graph. | center | center.map
// Review routes are hints only. They cannot assign nodes, clear pending paths,
// issue receipts or attest that a scene exercises an individual resource.
const promptRoutes={center:['center'],center_lab:['center'],operations:['operations'],settings:['sera'],link:['link'],workspace:['studio','workspace'],browser:['browser']};
const rule=(match,kind,scenes,guide)=>({match,kind,scenes,guide});
const routes=[
 rule(/^核心\/OS\/Program\/contacts\/(?:contacts|growth-room)\.css$/,'surface',['contacts'],'核对联系人入口、共创群快聊与独立会话的窄窗排版、草稿冲突和输入框可见性'),
 rule(/^核心\/OS\/Client\/Desktop\/assets\/programs\/(?:code|contacts|workspace)\.svg$/,'unresolved',[],'先核对程序菜单实际加载的 SVG。Windows 任务栏使用 ICO，不能用它证明页面已加载对应图标'),
 rule(/^中枢\/Agent\/(?:cli\.mjs|center-eval-cases\.json)$/,'protocol',['foundation'],'核对 Agent 命令与评测用例，复查本地协议投影'),
 rule(/^中枢\/AIDEBUG\/知识库\/素材库\/registry\.json$/,'registry',['center'],'核对元件登记、真实消费者和预览'),
 rule(/^中枢\/AIDEBUG\/local\/(?:atlas|subconscious|catalog|test_catalog|cli)\.py$/,'local',['foundation'],'使用空白临时资料，验证本地目录、训练记录与重开隔离'),
 rule(/^中枢\/AIDEBUG\/(?:live-workspace|review-routes|workspace-impact|node-quality|insights|situation|cultivation-(?:store|policy|worker|review))\.mjs$/,'diagnostic',['center'],'复查证据时效、续接资格、节点下钻与缺测提示'),
 rule(/^中枢\/AIDEBUG\/foundation\.cjs$/,'fixture',['foundation'],'核对隔离样本与各项独立断言'),
 rule(/^中枢\/AIDEBUG\/(?:neural-(?:load|energy))\.cjs$/,'fixture',['center'],'核对中枢操作后的空闲、内存和渲染开销'),
 rule(/^中枢\/AIDEBUG\/browser-hints\.cjs$/,'fixture',['browser'],'复查网页提示浮层、焦点与关闭清理'),
 rule(/^中枢\/AIDEBUG\/partners-artist\.cjs$/,'fixture',['partners'],'复查项目内绘图角色与授权范围'),
 rule(/^中枢\/AIDEBUG\/studio-recovery\.cjs$/,'fixture',['studio'],'复查作品任务中断后只恢复一次'),
 rule(/^(?:中枢\/Core|核心\/OS\/Core)\/(?:go\.(?:mod|sum)|tools\/build-resources\.ps1|editions\/research\.json)$/,'assembly',['foundation'],'只读核对模块锁、构建配方和候选身份'),
 rule(/^核心\/OS\/Config\/(?:运行参数|默认设置|提示词索引)\.json$/,'config',['foundation','eyra'],'核对配置解码、桌面与 Core 的开关及实际请求'),
 rule(/^核心\/OS\/Contracts\/storage\/areas\.json$/,'config',['foundation'],'检查储存区域声明与路径解析，使用隔离资料'),
 rule(/^核心\/OS\/Contracts\/(?:desktop-current\.json|source-history\.json|official-services\.mjs)$/,'contract',['foundation'],'比对现行接口、历史兼容记录和注册服务，确认没有恢复旧入口'),
 rule(/^核心\/OS\/Agent\/(?:program\/catalog\.json|official\/Eyra\/(?:definition\.json|manifest\.json|prompts\/tools\/报告\.txt))$/,'prompt',['eyra'],'核对角色加载、允许的工具以及正文和报告分流'),
 rule(/^核心\/OS\/Theme\/official\/default\/library\/(?:avatars\/[^/]+\.png|media\.json)$/,'media',['appearance','contacts'],'核对素材清单、图像解码及窄屏头像显示'),
 rule(/^核心\/OS\/Client\/Desktop\/(?:package\.json|tools\/check\.cjs|host\/(?:edition|module-catalog)\.json)$/,'assembly',['foundation'],'核对桌面入口、依赖与实装模块'),
 rule(/^核心\/OS\/Client\/Desktop\/assets\/(?:programs\/(?:identity\.json|[^/]+\.ico)|link\.ico)$/,'media',['topbar','eyra'],'核对图标清单、原生窗口与顶栏的程序身份'),
 rule(/^核心\/OS\/Client\/Desktop\/ui\/(?:folded-overlay\.(?:html|mjs)|program-agent-(?:window|overlay)\.mjs|canvas-mentions\.mjs)$/,'surface',['eyra','sera'],'检查程序 Agent 展开、折叠、工具跟随与输入引用'),
 rule(/^核心\/OS\/Client\/Desktop\/ui\/hub-window\.(?:html|mjs)$/,'surface',['center'],'核对中枢载入、独立窗口和放回'),
 rule(/^核心\/OS\/Client\/Desktop\/ui\/conversation\.css$/,'surface',['contacts','reading'],'复查单条选字、阅读锚点与窄屏输入'),
 rule(/^核心\/OS\/Client\/Desktop\/ui\/(?:surface-menu\.css|page-dialog\.html)$/,'surface',['popups'],'核对菜单定位、确认与焦点归还'),
 rule(/^核心\/OS\/Client\/Desktop\/ui\/extensions\.css$/,'surface',['foundation','topbar'],'检查扩展窗口开合、缩放与占位释放'),
 rule(/^核心\/OS\/Client\/Desktop\/renderer\/(?:activity-view|styled-dialog|styles)\.css$/,'compatibility',['pages'],'先核对当前入口是否加载旧渲染层，再复查相关页面'),
 rule(/^核心\/OS\/Client\/Desktop\/test\/browser-(?:plugins|toolbar)-electron\.cjs$/,'fixture',['browser'],'复核原生插件和工具栏的隔离夹具'),
 rule(/^核心\/OS\/Client\/Desktop\/test\/program-portrait-electron\.cjs$/,'fixture',['topbar'],'核对程序头像、顶栏与折叠状态的可见范围'),
 rule(/^核心\/OS\/Program\/official\/browser\/(?:manifest\.json|(?:ui|service)\/browser-[^/]+\.(?:c?js|css|html))$/,'surface',['browser'],'对照浏览器清单，验证保护页、载入和返回的真实窗口'),
 rule(/^核心\/OS\/Program\/official\/link\/(?:os-assets\.json|product\/(?:runtime\/coordination_core\/[^/]+\.py|office\/service\/local_hub\.py|desktop\/(?:link-preload\.cjs|(?:link-mark|icon)\.(?:ico|png))))$/,'office',['link'],'使用临时办公室复查项目归属、消息签收和状态投影'),
 rule(/^核心\/OS\/Program\/workspace\/(?:iris\.png|project-plan\.mjs)$/,'surface',['workspace','studio'],'核对绘图角色入口、项目文档和作品恢复'),
 rule(/^核心\/OS\/AIDEBUG\/(?:ui-probe\/session|desktop-wire)\.cjs$/,'fixture',['foundation','eyra'],'核对原生输入坐标、请求回执及超时清理'),
 rule(/^核心\/OS\/AIDEBUG\/(?:appearance-review|settings-clearance)\.cjs$/,'fixture',['appearance'],'复核设置区域留白和外观样本'),
 rule(/^核心\/OS\/AIDEBUG\/settings-controls\/(?:navi-[^/]+|browser-link)\.cjs$/,'fixture',['browser'],'核对浏览器原生操作与页面回执'),
 rule(/^核心\/OS\/AIDEBUG\/settings-controls\/sera\.cjs$/,'fixture',['sera'],'复核设置助手和授权边界'),
 rule(/^核心\/OS\/AIDEBUG\/settings-controls\/(?:[^/]+\.cjs|(?:test_replay_budget|ui_console)\.py)$/,'fixture',['popups','topbar'],'检查回放预算、按键、控制台和窗口复位'),
];
export function reviewRoute(file,kind){
 const result=(kind,scenes,guide)=>({kind,scenes:[...scenes],guide,attested:false});
 if(kind==='removed')return result('removed',[],'回查原消费方和替代入口，确认旧引用已移除');
 const prompt=/^核心\/OS\/Agent\/program\/prompts\/([a-z_]+)\.txt$/.exec(file)?.[1];
 if(prompt&&Object.hasOwn(promptRoutes,prompt))return result('prompt',promptRoutes[prompt],'核对该角色语境、可用工具和实际发出的脱敏请求');
 const hit=routes.find(r=>r.match.test(file));
 return hit?result(hit.kind,hit.scenes,hit.guide):result('unresolved',[],'查找动态注册、清单和真实入口，补最小可复跑检查');
}
