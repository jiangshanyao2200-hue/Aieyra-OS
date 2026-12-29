# 动效 · 设置

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## look.mjs

`核心/OS/Program/settings/look.mjs`

产品与共享层 · 原登记消费 token.motion、ctrl.tabs、ctrl.color-picker、id.role-ring、id.thought-view、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
90.16　逐帧调度 scheduleStatusWidth · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
154.20　中断与停绘 windowReplica · win?.cancelAnimationFrame　replicaFrame　同文件含动效偏好线索
165.18　逐帧调度 windowReplica · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
205.18　动效偏好 paintExample · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
226.19　动效偏好 setupLook · observeMotion　系统或程序动效偏好　同文件含动效偏好线索
382.64　中断与停绘 visibility · win?.cancelAnimationFrame　replicaFrame　同文件含动效偏好线索
388.39　中断与停绘 close · win?.cancelAnimationFrame　statusFrame　同文件含动效偏好线索
388.112　中断与停绘 close · win?.cancelAnimationFrame　replicaFrame　同文件含动效偏好线索
```
