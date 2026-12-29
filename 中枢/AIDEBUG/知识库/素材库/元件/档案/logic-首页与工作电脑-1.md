# 功能 · 首页与工作电脑

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## app.mjs

`核心/OS/Program/os/app.mjs`

产品与共享层 · 原登记消费 ctrl.glass-select、motion.edge-trim · 直接引用 app.mjs

```text
75.1　导出 mountWorkspace　api, initialRead, {hasModule,codeMod,workspaceMod,contactsMod,appsMod,conversationMod,browserMod}
285.173　消息链路 $('message').dispatchEvent　new Event('input',{bubbles:true})
292.154　消息链路 m.dispatchEvent　new Event('input',{bubbles:true})
618.7　消息链路 hubTelemetry?.emit　'core.rpc'
619.7　消息链路 hubTelemetry?.emit　'desktop.ipc'
620.17　消息链路 hubTelemetry?.emit　'os.home'
899.9　消息链路 hubTelemetry?.emit　'eyra.send'
900.9　消息链路 hubTelemetry?.emit　'desktop.ipc'
1082.157　消息链路 document.dispatchEvent　new CustomEvent('chat-profile-changed',{detail:p})
```

## computer.mjs

`核心/OS/Program/os/computer.mjs`

产品与共享层 · 原登记消费 ctrl.pty-pill · 直接引用 app.mjs

```text
9.1　导出 activeSession
183.1　导出 setupComputer　api, navigation, browserPage, {page,launch,library,onChange}
217.34　消息链路 root.dispatchEvent　new Event('app-status')
224.34　消息链路 body.querySelector('.lib-directory')?.dispatchEvent　new CustomEvent('os-tool-epoch',{detail:epoch})
1060.58　消息链路 root.dispatchEvent　new Event('app-status')
```

## install-summary.mjs

`核心/OS/Program/os/install-summary.mjs`

产品与共享层 · 符号清单 · 直接引用 computer.mjs

```text
13.1　导出 installSummary　stage, info
```

## launcher.mjs

`核心/OS/Program/os/launcher.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas · 直接引用 app.mjs、computer.mjs、system-tasks.mjs

```text
15.1　导出 desktopIcon　id
22.1　导出 desktopDrop　view, cam, size, peers=[]
48.1　导出 bindDesktopZoom　root, {camera,point,controls=[],blocked=()=>false,signal}
193.1　导出 setupLauncher　api, actions, report
218.3　消息链路 bar.dispatchEvent　new Event('launcher-ready')
```

## library.mjs

`核心/OS/Program/os/library.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
23.1　导出 createLibrary
```

## app-servers.mjs

`核心/OS/Program/os/servers/app-servers.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
9.1　导出 setupServerDesk　api, navigation
366.15　消息链路 $('auth').dispatchEvent　new Event('change')
378.68　消息链路 $('auth').dispatchEvent　new Event('change')
```

## desktop.cjs

`核心/OS/Program/os/servers/desktop.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
67.17　公共接口 createServersProgram
```

## service.cjs

`核心/OS/Program/os/servers/service.cjs`

产品与共享层 · 符号清单 · 直接引用 ssh-profiles.cjs、desktop.cjs

```text
396.17　公共接口 createServers
396.31　公共接口 parseSSHConfig
396.46　公共接口 sanitizeProbeSample
396.66　公共接口 PROBE
```

## system-tasks.mjs

`核心/OS/Program/os/system-tasks.mjs`

产品与共享层 · 原登记消费 box.os-window · 直接引用 app.mjs

```text
49.1　导出 setupSystemTasks　navigation, apps, report
```

## terminal-enhance.mjs

`核心/OS/Program/os/terminal-enhance.mjs`

产品与共享层 · 符号清单 · 直接引用 computer.mjs

```text
22.1　导出 sendSnippetToEyra　text, {project='',exitCode=null,cwd=''}={}
35.3　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
44.1　导出 createTerminalEnhancer　{ stage, controller, requestComplete, getContext=()=>{}, onNotify=()=>{}, }
```

## terminal-roster.mjs

`核心/OS/Program/os/terminal-roster.mjs`

产品与共享层 · 符号清单 · 直接引用 computer.mjs

```text
2.1　导出 activeSession
9.1　导出 terminalRoster　changed
43.1　导出 terminalHistory
```

## terminal-specs.mjs

`核心/OS/Program/os/terminal-specs.mjs`

产品与共享层 · 符号清单 · 直接引用 terminal-enhance.mjs

```text
8.1　导出 CLI_SPECS
157.1　导出 tokenizeCommandLine　line
196.1　导出 matchSpecCompletions　line, history=[]
266.1　导出 computeCompletionEdit　line, item
```

## tool-directory.mjs

`核心/OS/Program/os/tool-directory.mjs`

产品与共享层 · 符号清单 · 直接引用 library.mjs

```text
38.1　导出 toolMatches　row, input
44.1　导出 departmentMatches　programs, input
57.1　导出 showDirectory　{right,node,button,read,valid}
```

## tool-steps.mjs

`核心/OS/Program/os/tool-steps.mjs`

产品与共享层 · 符号清单 · 直接引用 tool-directory.mjs

```text
5.1　导出 toolSteps　row
23.1　导出 buildToolSteps　doc, node, row
```
