// Screen-space identities for the neural map. Only these local path literals
// are painted. The registry's full names remain the title and accessible name.
const library=new Map([
 ['token.glass',['玻璃材质','M-5 -3Q-5 -5 -3 -5H3Q5 -5 5 -3V3Q5 5 3 5H-3Q-5 5 -5 3ZM-3 0L0 -3M-2 3L3 -2']],
 ['token.motion',['动效曲线','M-6 4C2 4 -2 -4 6 -4M-6 1V4H-3M3 -4H6V-1']],
 ['token.severity',['严重度色谱','M-5 5V3M-2 5V1M1 5V-2M4 5V-5']],
 ['ctrl.capsule-button',['操作按钮','M-4 -3.5H4Q5.5 -3.5 5.5 -2V2Q5.5 3.5 4 3.5H-4Q-5.5 3.5 -5.5 2V-2Q-5.5 -3.5 -4 -3.5ZM-2 0H2']],
 ['ctrl.round-icon',['圆形按钮','M0 -5A5 5 0 1 1 -.01 -5ZM-2 0H2M0 -2V2']],
 ['ctrl.tabs',['标签页签','M-6 4H6M-5 1V-3Q-5 -4 -4 -4H-1V1M1 -3H5V1']],
 ['ctrl.glass-select',['下拉选择','M-5 -4H5V4H-5ZM-2 -1L0 1 2 -1']],
 ['ctrl.switch',['滑动开关','M-2.5 -3.5H2.5A3.5 3.5 0 0 1 2.5 3.5H-2.5A3.5 3.5 0 0 1 -2.5 -3.5ZM2.5 -1.4A1.4 1.4 0 1 0 2.51 -1.4Z']],
 ['ctrl.range',['磁吸滑条','M-6 0H-1M3 0H6M1 -2A2 2 0 1 1 .99 -2ZM-5 3V4M5 3V4']],
 ['ctrl.color-picker',['取色器','M-5 3L1 -3 3 -1 -3 5H-5ZM0 -4L4 0M2 -3L4 -5 5 -4 3 -2']],
 ['ctrl.pagination',['分页条','M-4 -2L-6 0 -4 2M4 -2L6 0 4 2M-1.5 -2.5H1.5V2.5H-1.5Z']],
 ['box.agent-sidebar',['Agent 对话侧栏','M-5 -4H5V4H-5ZM1 -4V4M-3 -2H-1M-3 0H-1']],
 ['box.dialog',['玻璃弹窗','M-5 -4H5V4H-5ZM-5 -1H5M2 1H3']],
 ['box.menu',['锚定菜单','M-5 -5H3M-3 -2H5V5H-3ZM-1 .3H3M-1 2.7H2']],
 ['box.native-tip',['悬停卡片','M-5 -4H5V2H2L-1 5V2H-5ZM-2 -1H2']],
 ['box.confirm',['轻量确认','M-5 -4H5V4H-5ZM-2 0L-.5 1.5 2 -1.5']],
 ['id.role-ring',['角色光圈','M-3.5 3.5A5 5 0 1 1 3.5 3.5M-2.5 5Q0 1.5 2.5 5M0 -2A1.6 1.6 0 1 1 -.01 -2']],
 ['id.empty-chat',['空会话','M-5 2V-2Q-5 -4 -3 -4H3Q5 -4 5 -2V1Q5 3 3 3H-1L-4 5V3M-2 0H-1.8M0 0H.2M2 0H2.2']],
 ['id.thought-view',['思维涌现','M-2 2C-6 -1 -3 -5 0 -5C4 -5 5 0 2 2M-1.6 4H1.6M0 1V-1']],
 ['id.image-crop',['头像裁切','M-6 -3H3V6M-3 -6V3H6M0 0L5 -5']],
 ['fb.immune-notices',['系统通知','M-5 3Q-3.5 1 -3.5 -1A3.5 3.5 0 0 1 3.5 -1Q3.5 1 5 3ZM-1 5H1M0 -5V-6']],
 ['fb.toast',['顶部提示','M-5 -5H5M-3 3H3A2 2 0 0 0 3 -1H-3A2 2 0 0 0 -3 3Z']],
 ['fb.inline-feedback',['行内反馈','M-5 -4H5M-5 0H-1M-5 4H-1M1 1L2.5 2.5 5 -.5']],
 ['motion.hover-glide',['悬停滑行','M-5 -3H-1M-5 0H-2M-5 3H0M1 -4L6 -.5 3 0 2 3Z']],
 ['ctrl.soft-scroll',['滚动渐隐','M-4 -4H1M-4 -1H0M-4 2H-1M-4 5H-3M4 -5V1']],
 ['ctrl.dialog-input',['文本输入','M-5 -3H5V3H-5ZM-1 -1V1M1 1H3']],
 ['ctrl.control-icon',['图标释义','M0 -5A5 5 0 1 1 -.01 -5M0 -2.7V-2.5M-1 0H0V2.6H1']],
 ['box.choice-popover',['选择浮层','M-5 -4H5V3H2L0 5 -2 3H-5ZM-2 -.5L-.5 1 2 -1.5']],
 ['fb.save-result',['保存反馈','M-1 5H-5V-5H2L5 -2V0M-2 -5V-2H1V-5M0 3L2 5 5 1']],
 ['motion.edge-trim',['边缘更新','M-5 -4V4M5 -4V4M-3 0H3M-1 -2L-3 0 -1 2M1 -2L3 0 1 2']],
 ['fb.busy-control',['控件忙态','M0 -5A5 5 0 1 0 5 0M3.4 -3.4L3.5 -3.3M0 -2V0L1 1']],
 ['box.infinite-canvas',['无限画布','M-5 -2V-5H-2M2 -5H5V-2M-5 2V5H-2M2 5H5V2M-2 0H2M0 -2V2']],
 ['box.agent-conversation',['子 Agent 对话','M-5 -4H5V3H0L-3 5V3H-5ZM-3 -1H2M-3 1H0']],
 ['box.session-return',['会话返回','M-5 -1L-2 -4M-5 -1L-2 2M-5 -1H2A2.5 2.5 0 1 1 2 4H1']],
 ['box.spatial-domain',['展开让位','M-6 -3H-3V3H-6ZM0 -5H6V5H0ZM2 0H4M3 -1V1']],
 ['box.os-window',['系统内窗','M-5 -5H3V-2M-5 -5V3H-2M-2 -2H5V5H-2ZM-2 .5H5']],
 ['ctrl.composer',['输入栏','M-5 4H5M-4 -3V1M0 0L4 -4M1 -4H4V-1']],
 ['ctrl.paste-chip',['粘贴附件','M4 -2L-1.5 3.5A2.2 2.2 0 0 1 -4.5 .5L.4 -4.4A3 3 0 1 1 4.6 -.2L.2 4.2M-2 1L2 -3']],
 ['id.chat-column',['聊天消息列','M-5 -5H3V-1H-3L-5 0ZM5 1H-2V4H3L5 5Z']],
 ['box.topbar-glass',['玻璃顶栏','M-5 -4H5V4H-5ZM-5 -.6H5M-3 -2H-2']],
 ['box.ask-user',['提问面板','M-4 3V-4H4V3H2L0 5 -2 3ZM-1.5 -1.5C-1 -3 2 -2.5 1 -.8L0 0M0 1.5V1.6']],
 ['ctrl.pty-pill',['终端胶囊','M-5 -4H5V4H-5ZM-3 -1.5L-1 0 -3 1.5M1 1.5H3']],
 ['ui.chat-stream',['聊天流','M-5 -4H5M-5 -1H2M-5 2H0M-5 5H-2M3 1V5M1 3L3 5 5 3']]
]);

// The reader keeps the original heading. Short captions avoid repeated
// prefixes such as the product name eating the entire visible line.
const guides=new Map([
 ['00-中枢双区与OS体验全面进化蓝图',['中枢双区','box.infinite-canvas']],
 ['00-开发区总纲',['开发区总纲','ctrl.pty-pill']],
 ['00-运行区总纲',['运行区总纲','token.severity']],
 ['00-项目蓝图共识与认知总纲',['项目总纲','id.thought-view']],
 ['01-给GPT的中枢拓扑与全量共识执行计划',['中枢拓扑','box.spatial-domain']],
 ['02-中枢下钻知识路标与缺陷治本执行计划',['下钻路标','box.session-return']],
 ['03-无限画布基建与Link融合执行计划',['画布与 Link','ctrl.paste-chip']],
 ['04-Eyra对话与工具模拟实验室规格',['模拟实验室','box.ask-user']],
 ['05-Aieyra-OS-Debug版本与AIDEBUG融合执行计划',['调试融合','ctrl.pty-pill']],
 ['06-Eyra默认状态对话与工具涌现设计规范',['对话与工具','ui.chat-stream']],
 ['07-Aieyra-OS-风格审美与动效协约',['审美与动效','token.motion']],
 ['08-功能开发路线图',['开发路线图','box.spatial-domain']],
 ['06-公开开发与证据边界',['公开开发','id.role-ring']],
 ['09-近期需求与开发共识',['近期开发共识','id.thought-view']],
 ['INDEX',['知识索引','box.menu']],
 ['00-跨版本共识冲突裁决表',['冲突裁决','box.confirm']],
 ['01-全局审美与UI铁律',['界面规范','token.glass']],
 ['02-架构边界与协作协约',['架构与协作','box.spatial-domain']],
 ['03-模块共识矩阵',['模块矩阵','box.infinite-canvas']],
 ['04-拓扑节点与区域映射清单',['节点与区域','ctrl.range']],
 ['05-项目结构与死代码清理台账',['结构清理','motion.edge-trim']],
 ['06-用户工作画像与证据边界',['用户工作画像','id.role-ring']],
 ['07-协同记录与执行依据',['协同记录','fb.save-result']],
 ['08-中枢观察与并发共创',['观察与共创','box.spatial-domain']],
 ['统一协议层与中转方言自适应协约',['模型协议','ctrl.switch']],
 ['M01-核心内核与存储持久化',['内核与存储','fb.save-result']],
 ['M02-桌面外壳与顶栏导航',['桌面与导航','box.os-window']],
 ['M03-首页Eyra与历史搜索',['Eyra 与历史','id.empty-chat']],
 ['M04-联系人通讯录与群聊',['联系人与群聊','id.role-ring']],
 ['M05-设置外观与光圈动效',['设置与外观','ctrl.color-picker']],
 ['M06-模型连接服务商与API账本',['模型与用量','ctrl.switch']],
 ['M07-运行期免疫与系统通知中心',['系统通知','fb.immune-notices']],
 ['M08-中枢双区与AIDEBUG治理',['中枢与调试','ctrl.pty-pill']],
 ['M09-Workspace与绘图订单',['工作区与绘图','box.infinite-canvas']],
 ['M10-Link工位与交接',['工位交接','id.role-ring']],
 ['M11-浏览器与Navi',['浏览器','box.native-tip']],
 ['M12-运营画布',['运营画布','box.infinite-canvas']]
]);
export function branchSymbol(node){
 if(node?.kind==='lib-comp')return library.get(node.component?.id);
 if(node?.kind==='kb-doc'){
  const stem=String(node.docPath||'').split('/').pop().replace(/\.md$/i,'');
  const book=guides.get(stem);
  if(book)return [book[0],library.get(book[1])?.[1]];
 }
}
