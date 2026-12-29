---
module_id: M11
status: active
zone: runtime.shell
---
# M11 浏览器与 Navi

浏览器和 Navi 共用桌面入口。先判断问题发生在地址解析、标签状态还是程序控制权切换，再用本地页面重现。

## 1. 从哪里开始

在中枢搜索 `browser.surface`，对应的源码入口是 `核心/OS/Client/Desktop/ui/browser.mjs`。从 `setupBrowser` 追踪页面布局与标签交互。浏览器程序位于 `核心/OS/Program/official/browser`。

## 2. 调用路径

- 在程序目录的 `ui/browser-navigation.js` 查 `address`、`tabHint` 和 `shortcut`，分别处理网址与搜索词、标签提示和键盘动作。
- `service/browser-control.cjs` 的 `take` 与 `release` 记录控制权切换，`assert` 和 `dispatch` 检查操作所属的控制状态。宿主逻辑见 `service/browser-runtime.cjs`。

## 3. 行为约束

- 按稳定的标签编号切换页面。提示保留标题和实际主机，省去地址参数。输入法组合输入尚未结束时，避免页面快捷键截走按键。
- 人工接管后，旧操作即使在交还控制权后恢复也要停止。交还后重新取得页面快照，再允许后续点击。

## 4. 修改示例

在 `browser-navigation.test.cjs` 增加本机地址、含中文的搜索词和带查询参数的地址三组输入。分别核对解析结果和悬停提示。调整键盘逻辑时，再测试组合输入期间的 Ctrl+L。

## 5. 离线检查

在仓库根目录运行。导航测试直接检查地址与快捷键，控制测试模拟人工接管、交还和取消。无需访问外部网页。

```powershell
node --test 核心/OS/Client/Desktop/test/browser-navigation.test.cjs 核心/OS/Client/Desktop/test/browser-control.test.cjs
```

## 6. 联测

相关回放场景为 `browser`。在独立测试资料目录中打开两个本地页面，输入内容并滚动。切换标签、拆窗和回嵌后核对所选标签、表单与阅读位置。控制权变化用模拟用例检查，避免对真实页面重复执行操作。

### 源文件与职责

从 `核心/OS/Client/Desktop/ui/browser.mjs` 的 `browser.surface` 进入。浏览器入口由 Client/Desktop/ui/index.html 装配。工具结果通过 Client/Desktop/ui/program-agent-overlay.mjs 和共用执行流显示。

### 上下游调用关系

页面选择身份后访问宿主，收到执行事件后转换为安全动作摘要，历史回看复用同一转换。

### 数据与状态变化

请求按当前会话与代次归属。浏览器输入及原始页面内容不写入工具摘要。

### 容易复现的问题

同名角色不能串用其他会话窗口。测试中使用本机隔离内容，实测范围需明确。

## 7. 接手说明

提供最小本地页面、标签顺序、按键组合和接管时间点。省去浏览历史、登录状态和实际查询参数。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
