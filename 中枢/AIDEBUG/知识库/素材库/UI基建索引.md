# UI 基建索引

[知识索引](../INDEX.md) · [全局适配](../共识/01-全局审美与UI铁律.md) · [模块矩阵](../共识/03-模块共识矩阵.md)

从工程根查询 `node 中枢/AIDEBUG/hub.mjs library <ID>`。[registry.json](registry.json)登记精确源码、实际导出或选择器，以及可追溯的消费者路径。已验证入口与窗口回执以 AIDEBUG 为准。「—」表示未登记状态缺口。非交互令牌无需按下或焦点状态。

## 按用途查找

在中枢「UI 基建素材库」查找元件、动效、导出名或文件名。每个节点只读，悬停看样式，选中后连续滚动查看。样件使用示例数据，实际操作须回到相应入口。

- [覆盖与原登记差异](元件/档案/coverage.md)区分原实现、原消费方和[此前没有登记的文件](元件/档案/gaps.md)。下方手工清单保留可预览的样件。源码归档会补充同一文件里的其他选择器、状态和交互位置。
- 在地图查「界面 顶栏」「动效 会话」「复核 光圈」等。按文件和行列定位，复查窄窗、键盘导航、减弱动效、循环停止与实际命中区域。
- [功能基建素材库](../功能素材库/功能基建索引.md)按任务列出角色、工具协约、授权、调度、状态与恢复链路。查单项可直接用模板 ID、角色名或入口符号。

## 维护索引

在工程根执行 `node 中枢/AIDEBUG/hub.mjs materials` 可统计当前来源。加 `动效 session-status` 等关键词可核对行列，`--gaps` 只看原登记未包含的文件。输出默认最多 80 条，加 `--all` 查看全部命中。用 `--check` 比较当前源文件和归档，确认修改后用 `--write` 更新。桌面只加载小目录，查看档案才会读取正文。静态命中需回到真实入口验证。

在中枢主板按 Ctrl+F、/ 或鼠标中键搜索元件名、ID 或导出名。点进共用元件区后，底部查找按钮只检索当前区。悬停元件或查找结果半秒可看样式。点击后拖动详情标题栏调整阅读位置，移开预览不影响当前选择。开发者可在工程根执行 `node 中枢/AIDEBUG/hub.mjs city box.infinite-canvas`。具名导入按文件去重，登记取自本库，可达入口沿静态引用回溯。样式选择器和动态注册仍需到实际页面核查。

## 设计令牌与材质

| ID / 元件 | 源码符号 | 状态 | 待补或需联合验证 | 使用场景 |
| --- | --- | --- | --- | --- |
| `token.glass` 清凉玻璃材质令牌 | `--glass-surface`、`--glass-filter`、`--glass-edge`、`--glass-shadow`、`--ui-topbar-surface` | default | — | 所有浮层、卡片与弹窗优先引用 --glass-* / --ui-topbar-* 令牌；自定义壁纸模式下中枢与 Link 必须透明透出同源壁纸，保证与顶栏配色一致。 |
| `token.severity` 免疫七色严重度色谱 | `IMMUNE_SEVERITY`、`classifyNotice`、`humanizeNotice` | info、notice、advisory、warning、error、critical、fatal | — | 任何面向用户的运行区健康与异常色标必须复用七色严重度表，禁止随意自造告警色。 |

## 基础交互控件

| ID / 元件 | 源码符号 | 状态 | 待补或需联合验证 | 使用场景 |
| --- | --- | --- | --- | --- |
| `ctrl.capsule-button` 内容操作按钮 | `.ui-outline` | default、hover、active、focus-visible、disabled | — | 每组操作最多一个白色主按钮，次操作使用玻璃描边。轮廓沿用 --ui-radius-control，默认 5 像素，保留按压反馈。 |
| `ctrl.round-icon` 圆形图标按钮 | `.ui-icon-button` | default、hover、active、focus-visible、disabled | — | 所有关闭、搜索、翻页、缩放与顶栏小图标复用 32px 正圆按钮与居中 SVG 图标。 |
| `ctrl.tabs` 标签页签 | `tabKeyboard` | keyboard-focus、selected | — | 标签导航复用 tabKeyboard。选中底色与悬停共用控件圆角，脏标识由调用方维护。 |
| `ctrl.glass-select` 玻璃下拉选择（无框/全框变体） | `setupGlassSelects` | default、hover、focus-visible、expanded、disabled、selected、active、busy | — | 普通下拉保留无框样式。模型与服务商使用各自的全框样式。将请求状态写到原生 select 的 aria-busy。 |
| `ctrl.switch` 胶囊滑动开关 | `.template-toggle`、`.key-switch` | unchecked、checked、hover、active、focus-visible、disabled、reduced-motion | — | 布尔开关优先复用 .template-toggle / .key-switch 轨道与弹性拇指过渡。 |
| `ctrl.range` 精密磁吸滑条 | `bindTidyRange` | default、recommended、disabled | — | 连续参数复用磁吸逻辑。禁用原始滑条时，精确数字框同步停用。 |
| `ctrl.color-picker` 玻璃取色器 | `colorField`、`validHex` | default、open、invalid-hex、focus-visible、disabled | — | 统一使用 colorField。可传 disabled，后续通过返回按钮的 disabled 更新。 |
| [`ctrl.pagination` 滑动窗口分页条](元件/ctrl.pagination.md) | `bindPageNumbers`、`pageNumbers`、`PAGE_WINDOW` | empty、numbered、busy、current、focus-visible | `pages` 核历史、请求记录与主题；`center.library` 核连续页码。 | 统一至多 10 个真实号码、按钮和焦点；各入口保有原查询。主题只滚卡片，页码和重试固定在列表外。 |
| `ctrl.soft-scroll` 滚动边缘渐隐 | `.soft-scroll` | default、fade-top、fade-bottom | — | 对话和群聊滚动区复用；边缘更新由 setupScrollEdges 管理，不屏蔽原生滚动。 |
| `ctrl.dialog-input` 弹窗文本输入 | `.ui-dialog-input` | default、focus-visible、invalid | — | 输入无效时设置 aria-invalid 或触发浏览器原生校验，保留可编辑内容。 |
| `ctrl.control-icon` 图标与无障碍名称 | `setControlIcon` | default | — | 程序化创建翻页、关闭按钮时同步名称和图形，不添加重复说明。 |
| [`ctrl.composer` 统一纯白底线输入栏与空闲光标](元件/ctrl.composer.md) | `mountComposer`、`composerLayout`、`#composer`、`.gv-composer`、`#input-caret` | idle-caret、focused、has-text、multiline、busy-stop、reduced-motion | `eyra`、`center.map` | 全 OS 所有输入栏共用 2px 纯白底线、纯白慢闪光标与「在这里输入…」占位，继承 `--os-composer-font`。 |
| [`ctrl.paste-chip` 粘贴文本片段与附件纯白玻璃胶囊](元件/ctrl.paste-chip.md) | `PasteDraft`、`setupPasteBlocks`、`.paste-review`、`.paste-block`、`.paste-ink .paste-token`、`.composer-attachment` | collapsed、expanded-edit、hover-linked、leaving、attachment-file、attachment-image | `eyra`、`center.library` | 粘贴片段卡片、行内 `⟦粘贴 N · M 行⟧` 底片与附件胶囊共用纯白磨砂玻璃与左缘对齐，去蓝光渐变噪点。 |
| [`ctrl.pty-pill` 终端最小化底部胶囊](元件/ctrl.pty-pill.md) | `setupShellWorkspace`、`createPtyController`、`.pty-minimized-pill` | minimized、expanded、running、exited | — | 交互式终端退让为底部轻量胶囊，一键展开/收起，取代旧版右侧分屏工位栏。 |

## 浮层与容器

| ID / 元件 | 源码符号 | 状态 | 待补或需联合验证 | 使用场景 |
| --- | --- | --- | --- | --- |
| `box.dialog` 模态玻璃弹窗 | `bindDialog` | open、close、escape、return-focus | — | 所有模态窗口统一用原生 <dialog class='ui-dialog'> + bindDialog，保障 Esc 回焦与 IME 安全。 |
| `box.menu` 顶层锚定菜单 | `positionMenu`、`positionTopbarMenu`、`bindMenuKeys` | keyboard-focus、open、escape | — | 下拉与右键菜单统一使用 Popover API 与 positionMenu/positionTopbarMenu，禁止手算溢出坐标。 |
| [`box.native-tip` 悬停预览与信息卡](元件/box.native-tip.md) | `setPreviewTooltip`、`setTooltipRows`、`setModelTooltip`、`setupTooltips` | 悬停、预览、避让、锚点失效 | `topbar.usage.hover`、`partners.home` | 同屏和原生浮层的按钮、模型指标和收件人帮助 |
| `box.confirm` 轻量确认弹窗 | `confirmDialog` | open、danger、cancel-focused、reduced-motion | — | 危险操作复用 confirmDialog。默认焦点在取消按钮上。 |
| `box.choice-popover` 选择浮层与焦点 | `setupChoicePopover` | open、close、keyboard-focus | — | 有选择行为的原生 popover 共用，关闭时恢复触发语义。 |
| [`box.infinite-canvas` 无限画布](元件/box.infinite-canvas.md) | `createCanvasCamera`、`bindCanvasPan`、`createCanvasToolbar`、`frameBounds`、`levelAt` | 锚定缩放、平移、捏合、构图、工具栏分行与边界禁用、中断、减少动效 | `center.map`、`center.wheel`、`link.zoom`、`link.focus`、`workspace.canvas` | 画布透明承接壁纸，连续缩放锚定 `motion.to`，工具栏保持屏幕尺寸。 |
| [`box.session-return` 会话返回与输入恢复](元件/box.session-return.md) | `createSessionReturn` | 暂存、暂停输入、归还、释放 | 原生页面需联合宿主验证 | 任意页面进入会话、切换程序与输入恢复 |
| [`box.spatial-domain` 原地展开与让位](元件/box.spatial-domain.md) | `createSpatialDomain`、`yieldOffset`、`keepInside` | 展开、反向、让位、归位、暂停 | `studio.entry`、`partners.controls`、`center.library` | 画布、Link 合席、中枢节点 |
| [`box.agent-conversation` 子 Agent 对话](元件/box.agent-conversation.md) | `createAgentConversation` | 空白、输入、历史、收起、容器自适应 | `studio.entry`、`center.library` | Agent 对话侧栏、交互样件 |
| [`box.agent-sidebar` Agent 对话侧栏](元件/box.agent-sidebar.md) | `createAgentSidebar`、`sidebarLayout`、`sidebarLimits`、`bindSidebarMenu` | 左侧并排、拖动宽度、加号展开工具行、模型菜单、横线输入、独立排版、窄窗、收起、草稿、减少动效 | `studio.entry`、`center.library` | Workspace、交互样件 |
| [`box.os-window` 系统内窗与焦点恢复](元件/box.os-window.md) | `OSWindowShell`、`floatingWindow`、`windowBounds`、`moveWindow`、`savedWindow` | 拖动、八向调整、取消、最小化、还原、关闭 | `workspace.tasks`、`studio.viewer`、`center.library` | 系统小程序、作品查看器 |
| [`box.topbar-glass` 顶栏与全页同源壁纸玻璃基底](元件/box.topbar-glass.md) | `#status-anchor.topbar`、`body.has-space-background`、`--ui-topbar-surface`、`--ui-topbar-filter` | default-dark、space-background、non-home-veil、reduced-transparency | `center.map`、`link.focus` | 同壁纸下顶栏玻璃与全屏视图共享同源底板与中性遮罩，消除中枢/Link 偏蓝断层。 |
| [`box.ask-user` 极简纯文提问面板](元件/box.ask-user.md) | `setupAskUser`、`#ask-user`、`.ask-layout`、`.ask-option` | single-select、multi-select、free-text、paged、submitted-receipt | — | 纯文极简提问，提交后以标准工具回执归入聊天流。 |

## 身份、光圈与动效

| ID / 元件 | 源码符号 | 状态 | 待补或需联合验证 | 使用场景 |
| --- | --- | --- | --- | --- |
| `id.role-ring` 统一角色头像光圈（6 效全集） | `createRoleRing`、`paintRoleRing`、`CONTACT_EFFECT_FIELDS`、`normalizeContactEffects`、`applyContactEffects` | idle、thinking、waiting、tool、reduced-motion、hidden-paused | — | 全 OS 任意角色光圈与 6 项动效覆盖必须经由 中枢/UI/role-identity.mjs 渲染。 |
| `id.empty-chat` 空会话底部身份呈现 | `createEmptyChatIdentity` | empty、hidden | — | 新建/空会话底部身份展示复用 createEmptyChatIdentity，保持与 Eyra 一致视觉。 |
| `id.thought-view` 思维涌现流组件 | `createThoughtView` | idle-shimmer、streaming、flow、fade、register、unfold、reveal | — | 实时思考展示与动效预览统一复用 createThoughtView，确保预览与真实对话一致。 |
| `id.image-crop` 头像与背景裁切器 | `cropAvatarFile`、`cropImage`、`cropBounds` | drag、zoom、keyboard、cancel、confirm | — | 所有头像与背景裁切直接调用 中枢/UI/image-crop.mjs，不重复实现画布裁切。 |
| [`id.chat-column` 共用聊天消息列](元件/id.chat-column.md) | `setupChatColumn`、`paintModelBoundary` | 双人并行、独立停止、上翻锚定、切换分隔线、工具回执 | `eyra`、`partners.home`、`reading.anchor`、`handover.stop` | 首页、联系人对话、程序 Agent、紧凑窗口 |
| [`ui.chat-stream` 物理聊天流与纯白零线工具涌现基建](元件/ui.chat-stream.md) | `createChatToolStream`、`playAvatarSparkle`、`classifyToolKind` | top-accumulate、ceiling-locked、tool-running、tool-done、multiline-clipped、avatar-sparkle | — | 全 OS（Eyra 首页与所有联系人/新建 Agent 会话）统一复用，确保单条居顶累积、最高顶边锁位、纯白微环零线条与正文字体完全一致。 |

## 运行免疫与反馈

| ID / 元件 | 源码符号 | 状态 | 待补或需联合验证 | 使用场景 |
| --- | --- | --- | --- | --- |
| `fb.immune-notices` 运行区七色系统信息通知中心 | `setupSystemNotices`、`redactNoticeText` | severity-1-to-7、hover-detail、unread、read、leaving | 报错预览的位置、退场及关闭钮待看原窗，见 [M07](../共识/模块/M07-运行期免疫与系统通知中心.md)。 | 新错误先给一句短提示；退场后仍能从铃铛读到记录与详情。 |
| `fb.toast` 顶部轻提示胶囊 | `setupReports` | enter、hover-hold、selection-hold、away | — | 普通操作反馈使用 reports 的通用队列。核对系统报错时走上一行的通知预览，不用通用 toast 代测。 |
| `fb.inline-feedback` 表单行内友好反馈条 | `feedbackSummary`、`feedbackContent`、`setFeedback`、`reportSystemError` | summary、details-expanded | — | 局部状态/错误摘要统一走 feedbackSummary 转为自然人话。 |
| `fb.save-result` 保存结果反馈 | `.settings-save[data-saved=true]`、`.settings-save[data-saved=false]` | success、failure、reduced-motion | — | 用 saveWithFeedback 等待保存返回，再显示结果。失败时保留可重试状态。 |
| `fb.busy-control` 控件忙态 | `[aria-busy=true]` | busy、error | — | 请求开始设 aria-busy，结束后清除。失败原因用独立反馈位说明，按钮显示结果。 |

## 动效与过渡

| ID / 元件 | 源码符号 | 状态 | 待补或需联合验证 | 使用场景 |
| --- | --- | --- | --- | --- |
| `token.motion` 统一动效曲线与 WAAPI 引擎 | `animateUI`、`cancelMotion`、`motionAllowed`、`moveWorkspace` | enter、leave、fast、reduced-motion、hidden-paused | — | JS 驱动动画统一通过 animateUI 发出，自动遵守减少动效与窗口可见性暂停。 |
| `motion.hover-glide` 菜单悬停滑行 | `hoverGlide` | hover、leave、focus-visible、reduced-motion | — | 相邻控件共用滑动高亮。关闭动效时直接定位，不改变焦点和选中语义。 |
| `motion.edge-trim` 滚动边缘更新与移除 | `setupScrollEdges`、`retireNode`、`retainNode` | enter、leave | — | 复用边缘监听及退场所有权；离开或移除须释放观察者。 |

## 重复样式与待收敛清单

| 位置（从研发根起） | 现象与处理顺序 |
| --- | --- |
| `核心/OS/Client/Desktop/ui/workspace.css`、同目录 `polish.css` | 两处 .soft-scroll 同时影响边缘/滚动；先分清渐隐与滚动条装饰，核对长页首尾，不直接合并选择器。 |
| `核心/OS/Theme/official/default/ui-foundation.css`、`核心/OS/Client/Desktop/ui/settings.css` | 全框选择器同时消费主题基础规则和设置变体；保留普通下拉与模型主选择的差别。核对窄窗、焦点和禁用再收敛。 |
| `核心/OS/Program/contacts/contacts.mjs`、`核心/OS/Client/Desktop/ui/interaction.mjs` | confirmDialog 是联系人内的确认实现，bindDialog 是生命周期能力，不是两个可直接相互替换的确认框。比较初始焦点、Escape、取消与危险动作。 |
