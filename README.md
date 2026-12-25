# Aieyra OS

Aieyra OS 是一套面向 Windows 的 AI 桌面工作环境。Eyra 在首页承接对话，Code 和 Workspace 负责项目与创作，Link 连接协作工位，中枢呈现工程关系、运行状态和共创议题。

这份源码留给想继续研究、修复和扩展它的人。从一个能复现的问题开始，在自己的机器上构建、观察，再把改进分享出来。

## 公开快照

本次公开的是 0.3.4 开发源码，面向 Windows x64。包含桌面、Go 核心、内置程序、Link 办公室源码、主题、SDK 和可独立运行的测试。官方自动更新默认关闭。线上账号、模型服务、共创后台和签名发布服务需要各自的服务端与授权。

开发资料目录为 `%LOCALAPPDATA%\AieyraOS-PublicSource`。首次使用请从空目录克隆，不要将已有安装目录、账号配置、聊天数据库或凭据复制到仓库。模型连接在本机设置中配置。请在了解工具权限后再授权程序使用本机文件和终端。

## 在 Windows 上构建

在项目根目录打开 PowerShell 7。准备 Git、Node.js 24、npm、Go 1.26.8 或更高版本和 Windows 的 .NET Framework 4.x 资源转换工具 `cvtres.exe`。本次构建使用 Go 1.26.12 和 Node.js 24.16.0。

```powershell
git clone https://github.com/jiangshanyao2200-hue/Aieyra-OS.git
Set-Location Aieyra-OS
Push-Location '核心/OS/Client/Desktop'
npm ci --include=dev
node ./node_modules/electron/install.js
node ./tools/check.cjs runtime
Pop-Location
pwsh -NoProfile -File ./中枢/Core/build.ps1
node ./中枢/Core/tools/stage-edition.mjs all check
```

构建脚本在根目录生成 `Aieyra OS.exe` 和 `Aieyra Link.exe`。启动器需要同目录的源码树和运行依赖。桌面入口为 `Start-Aieyra-OS.cmd`，独立 Link 入口为 `Start-Aieyra-Link.cmd`。

### Link 与可选组件

- 使用 Link 办公室前，从 [Python 官方发行目录](https://www.python.org/ftp/python/3.13.11/) 获取 Windows x64 的 Python 3.13.11 嵌入式发行包。解压到 `核心/OS/Program/official/link/product/runtime/python/`，保留仓库中的 `python313._pth`。确保 `python.exe` 与它同级。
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

## 本地检查

```powershell
Push-Location '中枢/Core'
go test -mod=readonly ./...
Pop-Location
node --test "核心/OS/Client/Desktop/test/*update*.test.cjs" "核心/OS/Client/Desktop/test/*contact*.test.cjs" "核心/OS/Client/Desktop/test/link-*.test.cjs" "核心/OS/Client/Desktop/test/growth*.test.cjs" "核心/OS/scripts/workspace-connections.test.mjs" "中枢/AIDEBUG/growth.test.mjs"
```

中枢公开索引由源码内的设计标注生成。内部工作记录、旧版包快照、设备资料、生产配置、实窗回执和原始知识库没有随项目发布。依赖旧版包的兼容性测试会在缺少对应样本时跳过。完整开发环境的历史验收和在线服务测试需要额外资料。

## 许可

保留 [OS 原许可](核心/OS/LICENSE) 和 [Core 许可](核心/OS/Core/LICENSE)。[Link Control](核心/OS/Program/official/link/product/runtime/LICENSE-Control.txt) 依照单独条款提供源码查阅和自行构建，未授予单独的开源许可。第三方依赖按各自许可使用，参见 [依赖声明](核心/OS/Core/THIRD_PARTY.md) 与各组件的许可文件。品牌标志、角色和美术素材没有在本次发布中另行授权。
