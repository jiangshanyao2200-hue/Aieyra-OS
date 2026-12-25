# Aieyra OS

Aieyra OS 是一套面向 Windows 的 AI 桌面工作环境。Eyra 在首页承接对话，Code 和 Workspace 负责项目与创作，Link 连接协作工位，中枢呈现工程关系、运行状态和共创议题。

这份源码留给想继续研究、修复和扩展它的人。从一个能复现的问题开始，在自己的机器上构建、观察，再把改进分享出来。

## 公开快照

本次公开的是 0.3.4 开发源码，面向 Windows x64。包含桌面、Go 核心、内置程序、Link 办公室源码、主题、SDK 和可独立运行的测试。官方自动更新默认关闭。线上账号、模型服务、共创后台和签名发布服务需要各自的服务端与授权。

开发资料目录为 `%LOCALAPPDATA%\AieyraOS-PublicSource`。首次使用请从空目录克隆，不要将已有安装目录、账号配置、聊天数据库或凭据复制到仓库。模型连接在本机设置中配置。请在了解工具权限后再授权程序使用本机文件和终端。

## 第一次运行

需要 Windows x64、PowerShell 7、Node.js 24 x64（含 npm）、Go 1.26.8 或更新的兼容工具链，以及 Windows .NET Framework 4.x 的资源转换工具 `cvtres.exe`。本次验证使用 Node.js 24.16.0、Go 1.26.12。建议选择较短的可写目录。

从 GitHub 选择 **Code → Download ZIP** 并完整解压，或按下面的命令克隆仓库。首次构建双击 **Build-Aieyra.cmd** 即可。用命令行操作时，在 PowerShell 7 中执行以下步骤。

```powershell
git clone https://github.com/jiangshanyao2200-hue/Aieyra-OS.git
Set-Location Aieyra-OS
pwsh -NoProfile -File ./Build-Aieyra.ps1
```

完成后双击 **Start-Aieyra-OS.cmd** 打开桌面。独立启动 Link 用 **Start-Aieyra-Link.cmd**。两个 EXE 都需要保留在工程根目录并使用旁边的源码和依赖。请避免和其他使用相同 Link 本机端口的研发版本同时启动。

[面向用户的使用指南](面向用户的使用指南.md) 介绍模型配置、第一条对话、Workspace 图片连线、Code、联系人、Link 和资料备份。整理本地图片无需购买模型服务。对话需要使用自己的模型连接。

### 依赖与重建

- `Build-Aieyra.ps1` 调用 `Setup-Aieyra.ps1` 按锁文件安装 npm 依赖，获取并核对 Electron 44.4.5 与 Python 3.13.11 嵌入包，再编译两个启动器并校验版本配方。首次安装需要能访问 npm、GitHub Releases、python.org 和 Go 模块源。
- 排查依赖问题时运行 `pwsh -NoProfile -File ./Setup-Aieyra.ps1 -CheckOnly`。开发时已有依赖可直接运行 `pwsh -NoProfile -File ./中枢/Core/build.ps1`。安装器发现与已有文件冲突时，请保留原目录并换到新的解压目录尝试。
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

## 本地检查

```powershell
Push-Location '中枢/Core'
go test -mod=readonly ./...
Pop-Location
node --test "核心/OS/Client/Desktop/test/*update*.test.cjs" "核心/OS/Client/Desktop/test/*contact*.test.cjs" "核心/OS/Client/Desktop/test/link-*.test.cjs" "核心/OS/Client/Desktop/test/growth*.test.cjs" "核心/OS/scripts/workspace-connections.test.mjs" "中枢/AIDEBUG/growth.test.mjs"
```

公开版中枢保留组件文档和按源码设计标注生成的知识索引。12 份可分发的历史升级样本已包含在测试目录。另有 5 项升级测试依赖发行演练时外部提供的旧包，未提供时会跳过。线上服务、真实账号、签名发布和部分硬件功能需要独立环境验证。

## 许可

保留 [OS 原许可](核心/OS/LICENSE) 和 [Core 许可](核心/OS/Core/LICENSE)。[Link Control](核心/OS/Program/official/link/product/runtime/LICENSE-Control.txt) 依照单独条款提供源码查阅和自行构建，未授予单独的开源许可。第三方依赖按各自许可使用，参见 [依赖声明](核心/OS/Core/THIRD_PARTY.md) 与各组件的许可文件。品牌标志、角色和美术素材没有在本次发布中另行授权。
