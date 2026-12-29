# 动效 · 核心与启动

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## program-icons.cjs

`中枢/Core/tools/program-icons.cjs`

工程工具 · 原清单未列入

```text
69.17　画布入口 render · document.createElement　创建画布　需检查引用处或主题
71.4　画布入口 render · canvas.getContext　'2d'　需检查引用处或主题
76.14　画布入口 render · document.createElement　创建画布　需检查引用处或主题
78.12　画布入口 render · sheet.getContext　'2d'　需检查引用处或主题
```
