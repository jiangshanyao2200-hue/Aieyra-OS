# Link 独立窗口与办公室

工程根目录的 `Aieyra Link.exe` 或 `Start-Aieyra-Link.cmd` 可直接打开 Link。启动器源码在 [中枢 Core](../../../../../../../中枢/Core/cmd/aieyra-link/)。用本目录的 `build-launcher.cmd` 单独重建启动器。旧版 `Launcher.cs` 只作历史参考。编译 OS 沿用原构建流程。

- `link.cjs` 负责独立窗口和单实例。它与顶栏页面共用 `link-preload.cjs` 和原画布。仅 OS 宿主能调用依赖桌面或登录态的接口。
- `research-office.cjs` 核对研发资料、工程和端口。`office-control.cjs` 管理后台。`office-runner.cjs` 与 `service-host.cjs` 负责进程、健康检查和排空。关窗后继续运行。
- `os-team.cjs` 通过本机管道传送同一工程、同一资料的公开画布。失联、数据不全或响应过大时，独立窗口显示离线默认工位。详情和收件保留原有权限。
- 在工程根目录用 `node --test 核心/OS/AIDEBUG/ui-probe/link-standalone.test.cjs` 验证共享办公室、收发、回执和重启。Windows 使用自带 Electron 与 Python，测试创建临时项目和随机端口。内嵌画布沿用 `AIDEBUG.cmd replay link --isolated`。

[使用说明](../../README.md) · [运行件](../runtime/RUNTIME.md)
