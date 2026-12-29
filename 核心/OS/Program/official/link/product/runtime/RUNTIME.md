# Link 运行件

从 Aieyra OS 工程根目录打开 `Aieyra Link.exe`。首启按 Link 的 `package.json` 读取 Electron 版本，从 `核心/OS/Client/Desktop/node_modules/electron/dist` 复制本机运行件，检查版本与关键文件后按版本发布到 `%LOCALAPPDATA%\AieyraOS-PublicSource\Runtime\Link`。当前版本为 44.4.5，缓存约 367 MiB。使用已配齐运行件的工程无需另装 Node 或 Python。

缓存命中后可在桌面依赖更新期间继续启动。保留原工程目录，Link 页面、办公室代码和内置解释器仍从这里加载。OS 日常编译不会重建独立启动器。重建方法见[桌面与服务](../desktop/LINK.md)。

- `python/` 是 Python 3.13.11 Windows x64 嵌入式发行，原许可证随目录保留。项目定制的 `python313._pth` 包含办公室及工位 CLI。
- 原生设备与局域网扩展需要另行取得配套运行件。公开仓库及桌面安装脚本均不提供 `native/aieyra-link.exe` 和 `native/aieyra-link-lan.exe`。根目录构建的 `Aieyra Link.exe` 是办公室启动器。可对照 [SHA-256 清单](artifacts.json) 核对扩展文件。清单中的旧版 `Aieyra Link AIDEBUG.exe` 属于历史发行物，现行入口无需该文件。
- `coordination_core/` 的迁入来源及初始哈希见 [EXTRACTION.json](EXTRACTION.json)。

办公室、工位及消息归 `%LOCALAPPDATA%\AieyraOS-PublicSource\CoreData\Programs\Link Office`。缓存更新不迁移办公室资料。
