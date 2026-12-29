# 界面 · 核心与启动

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## program-icons.cjs

`中枢/Core/tools/program-icons.cjs`

工程工具 · 原清单未列入

```text
13.8　标记 path
14.10　标记 path
15.11　标记 path
15.87　标记 circle
16.12　标记 path
16.60　标记 circle
16.94　标记 circle
17.8　标记 path
18.10　标记 path
19.13　标记 rect
19.65　标记 path
20.11　标记 path
21.12　标记 circle
21.46　标记 path
22.14　标记 path
29.28　标记 circle
29.96　标记 path
30.24　标记 path
31.29　标记 rect
31.81　标记 path
32.24　标记 path
33.28　标记 path
33.60　标记 circle
33.128　标记 circle
34.27　标记 path
40.10　标记 circle
41.10　标记 g
69.17　创建或交互 document.createElement　'canvas'
71.4　创建或交互 canvas.getContext('2d').drawImage　img
76.14　创建或交互 document.createElement　'canvas'
87.5　创建或交互 ctx.drawImage　image
90.4　创建或交互 ctx.fillText　id
104.11　创建或交互 BrowserWindow　{show:false,webPreferences:{offscreen:true,sandbox:true,nodeIntegration:false,contextIsolation:true}}
```

## stage-edition.mjs

`中枢/Core/tools/stage-edition.mjs`

工程工具 · 原清单未列入 · 直接引用 hub.mjs、project-atlas.mjs、module-check.mjs

```text
149.60　标记 b
150.33　标记 b
```

## orchestration_worker.cjs

`核心/OS/Core/orchestration_worker.cjs`

产品与共享层 · 原清单未列入

```text
81.7　样式 const image = value =>
86.7　样式 const store = (key, value) =>
92.7　样式 const exit = () =>
100.7　样式 const accept = raw =>
106.7　样式 const invoke = async fn =>
108.9　样式 try
112.9　样式 catch (e)
114.11　样式 try
115.11　样式 catch
```
