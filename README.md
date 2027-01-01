# Aieyra OS

Aieyra OS 是一套面向 Windows 的 AI 桌面工作环境。用户与 Eyra 对话，借助 Code 处理项目，在 Workspace 创作，通过中枢了解协作进度和共创议题。

这份源码留给想继续研究、修复和扩展它的人。从一个能复现的问题开始，在自己的机器上构建、观察，再把改进分享出来。

## 公开版安全与合法使用

在中国境内使用 Aieyra，须遵守中华人民共和国法律法规，依法取得相关系统、数据和内容的使用授权。以下规则适用于账号、API、工作台、客户端、模型调用、工具、插件和公开分享。

禁止将服务用于非法侵入、干扰网络、窃取数据或凭据、诈骗、冒充、侵犯个人信息或知识产权、性剥削，以及其他违法犯罪活动。不得制作、传播、交易或索取用于破限、绕过模型安全机制、权限控制、审核或风控的提示词、代码、插件或服务。

禁止以二次开发、封装、代理、转售、转供、共享账号或密钥等方式实施上述行为。不得明知他人利用信息网络实施违法犯罪活动仍为其提供工具、接口、算力、技术支持、推广或结算等帮助。正常维护、授权防护和依许可进行的合法开发仍须遵守安全规则。

发现风险时，平台可依法依约拒绝请求、限制功能、暂停或终止服务，保留必要记录并依法向有关部门报告。对处置有异议或发现滥用，请通过官方支持渠道提交问题说明、时间和请求编号，请勿提交密码、密钥或无关个人信息。用户承诺不免除平台依法承担的责任。

本仓库是 **对外公开版**。普通对话、角色协作、设置中的模型诊断及流式请求使用[内置安全规则](核心/OS/Contracts/usage-policy.json)。规则在模型请求发出前加入，个人提示词、导入模板和网页内容不能关闭这项处理。公开版没有用于关闭安全规则的设置。连接远程对话模型须加密。

[官网中枢](https://os.aieyra.cn/center)已整合原 Link 的协作入口。新版桌面在「中枢 → 生长」使用协作工位。此仓库的界面仍沿用 12 月 29 日公开快照的独立 Link 启动器，下面的构建说明对应这份源码。

### 2027 年 1 月 2 日安全更新

老用户请先到[官网密码登录页](https://api.aieyra.cn/sign-in)阅读并确认当前协议和隐私政策，完成登录后再返回客户端。不要向任何人提供密码、验证码或登录凭据。

- **Windows x64 正式稳定版**　更新序号为 `0.2.85-r48`。版本号仍显示 `0.2.85`，请在「设置 → 更新」核对发行序号或安全更新说明，按客户端提示确认安装。远程模型接口须使用 HTTPS，本机回环接口仍支持 HTTP。使用第三方模型前请查阅其服务条款和数据处理说明。
- **旧用户版 0.2.98**　原更新通道已退役，不能接收上述稳定版补丁。请保留原资料，勿用其他渠道的文件覆盖安装目录。后续信息见[官网下载页](https://os.aieyra.cn/os/download)。
- **本仓库的公开源码版**　请备份改动，按下文说明更新源码、重新构建并运行测试。请勿用源码覆盖已安装的软件。

相关规定可查阅[《中华人民共和国网络安全法》](https://www.cac.gov.cn/2025-12/29/c_1768735112911946.htm)、[《生成式人工智能服务管理暂行办法》](https://www.cac.gov.cn/2023-07/13/c_1690898327029107.htm)及[两高一部关于办理帮助信息网络犯罪活动案件的意见](https://www.court.gov.cn/zixun/xiangqing/472121.html)。

## 12 月 29 日源码更新

本次补充了首页重连、草稿恢复和切换任务时的状态检查。首页测试在 [home-bootstrap.test.mjs](核心/OS/Client/Desktop/test/home-bootstrap.test.mjs)。本地分析的 Python 测试在 [中枢的 local 目录](中枢/AIDEBUG/local/)，可在根目录运行 `python -B -X utf8 -m unittest discover -s ./中枢/AIDEBUG/local`。

从[工程文档](文档/)、[知识库索引](中枢/AIDEBUG/知识库/INDEX.md)和[模块矩阵](中枢/AIDEBUG/知识库/共识/03-模块共识矩阵.md)查找实现和测试入口。历史文档保留相应版本的操作和设计，公开版省去个人资料、会话原文和机器上的运行记录。

- **联系人和群聊**　联系人编辑器增加提示词模板与历史版本入口。共创成员可以查看公开名片，群聊保留独立窗口和成员列表。
- **Link**　工位按参与者归属展示。项目动态和协作收件箱可以查看工作进展与文件冲突，工位无需为每次状态变化互发消息。
- **中枢**　生长图根据信息上报和任务有效期显示线路活动。工程地图补充缩放处理、素材检索与双向验证记录。参见[开发主题与复核步骤](中枢/AIDEBUG/知识库/共识/09-近期需求与开发共识.md)。
- **桌面与核心**　更新模型选择器、工作区文档和终端组件，补充启动、资料目录、协作恢复和工具调用的回归用例。

本次仍使用 0.3.4 开发版版本号。请用 Git 提交号区分源码快照。个人工作记录、运行资料及本机定时任务均不在仓库内。

### 12 月 26 日源码更新

- **对话与草稿**　切换群聊时，发送目标跟随已打开的群。多窗口编辑同一份草稿遇到冲突时，可以先核对内容。手动压缩保留当前计划，压缩后没有变短时沿用原上下文。
- **Workspace 和桌面**　改进折叠对话的展开、拖入多个附件、窄窗排版和窗口恢复后的焦点。减少输入法选词和长按回车时的误发送。
- **Link 与共创**　连续保存文件时保留可用的画布。补充草稿、离线恢复、重复投递和共创审阅的回归测试。

从旧版升级源码前，请先保存草稿，退出窗口并按[备份步骤](面向用户的使用指南.md#查找配置和备份)停止旧版 Link。保留自己的修改后，在仓库目录运行 `git pull --ff-only`，再执行 `npm.cmd run build` 和 `npm.cmd test`。使用源码压缩包时请解压到新目录。

## 公开快照

本仓库提供 0.3.4 公开版源码，面向 Windows x64。包含桌面、Go 核心、内置程序、Link 办公室源码、主题、SDK 和可独立运行的测试。官方自动更新默认关闭。线上账号、模型服务、共创后台和签名发布服务需要各自的服务端与授权。

公开版资料目录为 `%LOCALAPPDATA%\AieyraOS-PublicSource`。首次使用请从空目录克隆，不要将已有安装目录、账号配置、聊天数据库或凭据复制到仓库。模型连接在本机设置中配置。请在了解工具权限后再授权程序使用本机文件和终端。

## 第一次运行

需要 Windows x64、PowerShell 7、Node.js 24 x64（含 npm）、Go 1.26.8 或更新的兼容工具链，以及 Windows .NET Framework 4.x 的资源转换工具 `cvtres.exe`。本次验证使用 Node.js 24.16.0、Go 1.26.8 与 1.26.12。建议选择较短的可写目录。

从 GitHub 选择 **Code → Download ZIP** 并完整解压，或按下面的命令克隆仓库。首次构建双击 **Build-Aieyra.cmd** 即可。用命令行操作时，在 PowerShell 7 中执行以下步骤。

```powershell
git clone https://github.com/jiangshanyao2200-hue/Aieyra-OS.git
Set-Location Aieyra-OS
npm.cmd run build
npm.cmd test
.\Start-Aieyra-OS.cmd
```

完成后双击 **Start-Aieyra-OS.cmd** 打开桌面。独立启动 Link 用 **Start-Aieyra-Link.cmd**。两个 EXE 都需要保留在工程根目录并使用旁边的源码和依赖。Link 办公室默认使用本机端口 17936。同一用户的公开版克隆共用一份资料目录。切换克隆、移动工程或删除旧目录前，请先保存工作并退出窗口，再按[关闭后台与备份步骤](面向用户的使用指南.md#查找配置和备份)从旧工程停止 Link。

[面向用户的使用指南](面向用户的使用指南.md) 介绍模型配置、第一条对话、Workspace 图片连线、Code、联系人、Link 和资料备份。整理本地图片无需购买模型服务。对话需要使用自己的模型连接。

### 如果首次构建中断

- 先在根目录运行 `go -C ./中枢/Core version`。如果工具链或标准库不可用，请安装可用的 Go 1.26.8 或更新的兼容版本。Go 首次自动获取工具链可能需要一些时间。如果自动选择的工具链缺少标准库，脚本可临时使用本机已有的完整 Go 1.26.12。显式指定的工具链会保留。
- 如果 Electron 或 Python 下载中断，可自行下载 [Electron 44.4.5 Windows x64](https://github.com/electron/electron/releases/download/v44.4.5/electron-v44.4.5-win32-x64.zip) 和 [Python 3.13.11 Windows x64 嵌入包](https://www.python.org/ftp/python/3.13.11/python-3.13.11-embed-amd64.zip)，通过 `-ElectronZip` 和 `-PythonZip` 传给构建脚本。只准备这两个 ZIP 时请保持联网，以便 npm 和 Go 获取模块。
- 如果下载的 ZIP 被 Windows 标记，优先使用上面的 Git 克隆方式。请遵循所在设备的脚本执行策略。

### 依赖与重建

- `npm.cmd run build` 和 `Build-Aieyra.cmd` 都运行 `Build-Aieyra.ps1`。脚本先确认 Go 目标及依赖，再调用 `Setup-Aieyra.ps1` 按锁文件安装 npm 依赖，获取并核对 Electron 44.4.5 与 Python 3.13.11 嵌入包，再编译两个启动器并校验版本配方。首次安装需要能访问 npm、GitHub Releases、python.org 和 Go 模块源。
- 排查依赖问题时运行 `pwsh -NoProfile -File ./Setup-Aieyra.ps1 -CheckOnly`。也可在仓库根目录运行 `npm.cmd run check:desktop`。安装器发现与已有文件冲突时，请保留原目录并换到新的解压目录尝试。
- 离线构建需要本机已有 Go 工具链、Go 模块及 npm 缓存。用 `-Offline -ElectronZip <Electron压缩包路径> -PythonZip <Python嵌入包路径>` 调用构建脚本，两个 ZIP 同样会校验 SHA-256。

### Link 与可选组件

- 原生设备和局域网扩展需要另行提供配套运行件。公开快照不分发预编译程序、Python 解释器、Electron 或 Matrix 离线磁盘镜像。参见 [Matrix 环境说明](中枢/依赖/Matrix/README.md)。
- 本仓库不提供生产服务凭据。部分定制服务地址在此版本中使用保留的示例域名。公开服务地址及更新验签公钥是应用配置的一部分。

## 代码入口

| 位置 | 内容 |
| --- | --- |
| [中枢/Core](中枢/Core/) | 启动器、版本配方、构建入口 |
| [核心/OS/Core](核心/OS/Core/) | 会话、模型调用、任务调度与存储 |
| [核心/OS/Client/Desktop](核心/OS/Client/Desktop/) | Electron 宿主、桌面 UI、测试 |
| [核心/OS/Program](核心/OS/Program/) | 联系人、浏览器、工作台、设置、Code 和 Link |
| [核心/OS/Agent](核心/OS/Agent/) | 内置角色和上下文协议 |
| [中枢/AIDEBUG](中枢/AIDEBUG/) | 工程地图、诊断与回放 |
| [核心/OS/SDK](核心/OS/SDK/) | 扩展示例 |

## 其他工程内容

- [程序](程序/)、[中枢共享库](中枢/库/) 和核心目录下独立的 CJS 文件保留早期桌面原型。当前启动器使用 `核心/OS` 下的桌面实现。
- [中枢素材库](中枢/AIDEBUG/知识库/素材库/) 保留控件索引和设计规范。[维护索引](核心/OS/docs/维护索引.mjs) 与 [工程地图](核心/OS/docs/工程地图.md) 供查阅代码结构。内部开发记录的历史链接可能没有对应页面。
- 共创客户端、差异提交和审核工具均在仓库中。运行 `node 中枢/Core/tools/os-growth-sync.mjs --dry-run` 仅检查共创导出范围。启动本地服务沙箱需用 `--server-module` 给 `中枢/Core/tools/start-growth-sandbox.mjs` 提供导出 `createCloud(options)` 的兼容模块。运营采集可按[运营说明](中枢/运营/README.md)接入自己的采集器。
- 部署服务、个人模型连接、登录信息、签名私钥和运行数据由各环境自行管理。仓库中只保留启动所需的通用默认值、参数结构和公开校验材料。

## 继续开发

从 [12 个模块的开发目录](中枢/AIDEBUG/知识库/INDEX.md) 找到功能入口。每个模块列出源码位置、维护边界和复测步骤。点开[路线图](中枢/AIDEBUG/知识库/08-功能开发路线图.md)可以按功能选一个可独立验证的改动。修改前先创建自己的分支。

```powershell
git switch -c local-change
npm.cmd run check:desktop
node ./中枢/AIDEBUG/hub.mjs consensus "接手 Iris"
```

改动程序后，在根目录重跑 `npm.cmd run build` 和 `npm.cmd test`。检查通过后重新打开对应的程序，走一遍最初的复现步骤。最后用 `git status --short` 查看变化，提交前逐个核对暂存文件。正常构建不会把 EXE、依赖、个人资料或中枢生成图加入 Git。知识库和文档目录默认忽略新增文件，新增公开说明时只选取已审查的具体文件。

## 本地检查

| 命令 | 适用场景 |
| --- | --- |
| `npm.cmd run prepare:desktop` | 准备桌面依赖，保留已安装的运行库 |
| `npm.cmd run check:desktop` | 核对 Electron、嵌入式 Python 和入口文件 |
| `npm.cmd test` | 构建后核对启动器、资源版本、Go 依赖图，临时启动并重开 Link，运行公开版安全规则、模型连接、装配及界面定向测试 |
| `npm.cmd test -- -Extended` | 追加中枢、桌面全套、Link 离线任务、手动压缩、核心升级和兼容性测试，耗时更长 |
| `npm.cmd start` | 打开已经构建的桌面 |

Link 自检用临时目录和动态本机端口。测试无需提供模型密钥。项目包含多个 Go 模块，单独验证时用 `go -C` 指定模块。下面的命令可以分别运行。

```powershell
go -C ./中枢/Core test -mod=readonly ./...
go -C ./核心/OS/Core test -mod=readonly ./host -run TestManagedUpdateDualEntryAllowlist
node --test "核心/OS/Client/Desktop/test/*update*.test.cjs" "核心/OS/Client/Desktop/test/*contact*.test.cjs" "核心/OS/Client/Desktop/test/link-*.test.cjs" "核心/OS/Client/Desktop/test/growth*.test.cjs" "核心/OS/scripts/workspace-connections.test.mjs" "中枢/AIDEBUG/growth.test.mjs"
```

公开版中枢包含组件文档、模块手册和按源码设计标注整理的索引。12 份可分发的历史升级样本已包含在测试目录。另有 5 项兼容性测试依赖外部提供的旧包，1 项需要冷启动历史回放证据。缺少对应材料时这些测试会跳过。线上服务、真实账号、签名发布和部分硬件功能需要独立环境验证。

## 许可

保留 [OS 原许可](核心/OS/LICENSE) 和 [Core 许可](核心/OS/Core/LICENSE)。[Link Control](核心/OS/Program/official/link/product/runtime/LICENSE-Control.txt) 依照单独条款提供源码查阅和自行构建，未授予单独的开源许可。第三方依赖按各自许可使用，参见 [依赖声明](核心/OS/Core/THIRD_PARTY.md) 与各组件的许可文件。品牌标志、角色和美术素材没有在本次发布中另行授权。
