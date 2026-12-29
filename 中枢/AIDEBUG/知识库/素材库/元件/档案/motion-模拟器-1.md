# 动效 · 模拟器

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## eyra-tool-stream.css

`中枢/AIDEBUG/simulator/eyra-tool-stream.css`

产品与共享层 · 原清单未列入

```text
137.3　样式动画 body[data-view="home"] #screen #conversation .thought-view .tv-new　animation · eyraThoughtCalmIn 260ms ease-out both !important　同段样式含降动效条件
139.1　关键帧 eyraThoughtCalmIn　opacity, filter · 0% → 100%　同段样式含降动效条件　绘制变化，复核长帧
160.3　样式动画 body[data-view="home"] #screen #conversation .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body[data-view="home"] #screen #conversa…　animation · eyraStreamCaret 820ms ease-in-out infinite !important　同段样式含降动效条件　循环，复核隐藏后停绘
167.1　关键帧 eyraStreamCaret　opacity · 0%, 100% → 50%　同段样式含降动效条件
177.3　样式过渡 #eyra-work-status[data-settled-label="true"]　transition · opacity 240ms cubic-bezier(0.22, 0.84, 0.28, 1), transform 240ms cubic-bezier(0.22, 0.84, 0.28, 1)　同段样式含降动效条件
180.3　样式动画 #eyra-work-status.eyra-status-enter　animation · eyraStatusUnfold 300ms cubic-bezier(0.2, 0.9, 0.28, 1) both　同段样式含降动效条件
182.1　关键帧 eyraStatusUnfold　opacity, transform · 0% → 100%　同段样式含降动效条件
212.3　样式动画 #conversation-content .chat-entry.eyra .eyra-retired-status　animation · eyraOldStatusFold 300ms cubic-bezier(0.32, 0.08, 0.22, 1) forwards　同段样式含降动效条件
220.1　关键帧 eyraOldStatusFold　opacity, transform, max-width, overflow · 0% → 100%　同段样式含降动效条件　布局变化，复核重排与命中
226.3　样式动画 #conversation-content .chat-entry.eyra.eyra-retiring-turn .role-ring　animation · eyraOldRingShrink 480ms cubic-bezier(0.22, 0.92, 0.32, 1) both　同段样式含降动效条件
230.3　样式动画 #conversation-content .chat-entry.eyra.eyra-retiring-turn .role-ring::before, #conversation-content .chat-entry.eyra.eyra-retiring-turn .role-ri…　animation · eyraOldHaloCollapse 440ms cubic-bezier(0.3, 0.06, 0.24, 1) forwards !important　同段样式含降动效条件
232.1　关键帧 eyraOldRingShrink　transform, filter · 0% → 28% → 100%　同段样式含降动效条件　绘制变化，复核长帧
237.1　关键帧 eyraOldHaloCollapse　opacity, transform · 0% → 100%　同段样式含降动效条件
244.3　样式动画 #emergence.eyra-sprouting #eyra-trigger #presence　animation · eyraNewHaloSprout 520ms cubic-bezier(0.2, 1.16, 0.32, 1) both　同段样式含降动效条件
257.3　样式动画 #emergence.eyra-sprouting #eyra-trigger::before　animation · eyraSproutWave1 640ms cubic-bezier(0.16, 0.88, 0.28, 1) forwards　同段样式含降动效条件
262.3　样式动画 #emergence.eyra-sprouting #eyra-trigger::after　animation · eyraSproutWave2 720ms 85ms cubic-bezier(0.16, 0.88, 0.28, 1) forwards　同段样式含降动效条件
265.3　样式动画 #emergence.eyra-sprouting #eyra-name　animation · eyraNameAppear 340ms 95ms cubic-bezier(0.2, 0.9, 0.28, 1) both　同段样式含降动效条件
268.3　样式动画 #emergence.eyra-sprouting #eyra-work-status　animation · eyraStatusUnfold 340ms 180ms cubic-bezier(0.2, 0.9, 0.28, 1) both　同段样式含降动效条件
271.1　关键帧 eyraNewHaloSprout　opacity, transform, filter · 0% → 54% → 78% → 100%　同段样式含降动效条件　绘制变化，复核长帧
277.1　关键帧 eyraSproutWave1　opacity, transform · 0% → 100%　同段样式含降动效条件
281.1　关键帧 eyraSproutWave2　opacity, transform · 0% → 100%　同段样式含降动效条件
285.1　关键帧 eyraNameAppear　opacity, transform · 0% → 100%　同段样式含降动效条件
304.3　样式动画 #eyra-trigger .eyra-sig-ring　animation · eyraSigRing 700ms cubic-bezier(0.18, 0.84, 0.28, 1) forwards　同段样式含降动效条件
308.3　样式动画 #eyra-trigger .eyra-sig-ring.r2　animation-delay · 85ms　同段样式含降动效条件
309.3　样式动画 #eyra-trigger .eyra-sig-ring.r2　animation-duration · 780ms　同段样式含降动效条件
321.3　样式动画 #eyra-trigger .eyra-sig-spark　animation · eyraSigSpark 620ms cubic-bezier(0.18, 0.84, 0.26, 1) forwards　同段样式含降动效条件
324.3　样式动画 #eyra-trigger.eyra-sig-pop #presence　animation · eyraSigPop 480ms cubic-bezier(0.22, 1.32, 0.42, 1)　同段样式含降动效条件
326.1　关键帧 eyraSigPop　transform, filter · 0% → 36% → 100%　同段样式含降动效条件　绘制变化，复核长帧
331.1　关键帧 eyraSigRing　opacity, transform · 0% → 100%　同段样式含降动效条件
335.1　关键帧 eyraSigSpark　opacity, transform · 0% → 100%　同段样式含降动效条件
412.3　样式动画 #voice.eyra-voice-swap　animation · eyraVoiceSwap 320ms cubic-bezier(0.22, 0.84, 0.28, 1) both　同段样式含降动效条件
414.1　关键帧 eyraVoiceSwap　opacity, transform, filter · 0% → 100%　同段样式含降动效条件　绘制变化，复核长帧
461.3　样式动画 .eyra-t-row　animation · eyraToolPhysicsIn 360ms cubic-bezier(0.2, 0.94, 0.28, 1) both　同段样式含降动效条件
463.1　关键帧 eyraToolPhysicsIn　opacity, transform · 0% → 100%　同段样式含降动效条件
482.3　样式过渡 .eyra-t-icon　transition · opacity 300ms ease, filter 300ms ease　同段样式含降动效条件　绘制变化，复核长帧
497.3　样式过渡 .eyra-t-icon .t-edge　transition · stroke 300ms ease, filter 300ms ease　同段样式含降动效条件　绘制变化，复核长帧
507.3　样式过渡 .eyra-t-icon .t-flow　transition · opacity 300ms ease　同段样式含降动效条件
527.3　样式过渡 .eyra-t-icon svg.t-glyph　transition · opacity 300ms ease, filter 300ms ease　同段样式含降动效条件　绘制变化，复核长帧
536.3　样式动画 .eyra-t-row[data-state="running"] .eyra-t-icon .t-flow　animation · eyraWhiteFlow 1.45s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
539.3　样式动画 .eyra-t-row[data-state="running"] .eyra-t-icon::after　animation · eyraWhitePulse 1.9s cubic-bezier(0.2, 0.72, 0.3, 1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
542.3　样式动画 .eyra-t-row[data-state="running"] .eyra-t-icon svg.t-glyph　animation · eyraGlyphAlive 1.55s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
551.3　样式动画 .eyra-t-row[data-state="done"] .eyra-t-icon .t-flow　animation · none　此处停用或暂停
555.3　样式动画 .eyra-t-row[data-state="done"] .eyra-t-icon::after　animation · none　此处停用或暂停
560.3　样式动画 .eyra-t-row[data-state="done"] .eyra-t-icon svg.t-glyph　animation · none　此处停用或暂停
563.1　关键帧 eyraWhiteFlow　transform · to　同段样式含降动效条件
564.1　关键帧 eyraWhitePulse　opacity, transform · 0% → 22% → 100%　同段样式含降动效条件
569.1　关键帧 eyraGlyphAlive　opacity, transform · 0%, 100% → 50%　同段样式含降动效条件
600.3　样式过渡 .eyra-t-brief-text　transition · color 240ms ease　同段样式含降动效条件
642.3　样式动画 .eyra-t-fact　animation · eyraFactIn 220ms cubic-bezier(0.2, 0.9, 0.28, 1) both　同段样式含降动效条件
644.1　关键帧 eyraFactIn　opacity, transform · from → to　同段样式含降动效条件
695.3　样式过渡 .eyra-t-stream　transition · max-height 260ms cubic-bezier(0.22, 0.84, 0.28, 1)　同段样式含降动效条件　布局变化，复核重排与命中
724.3　样式过渡 .eyra-t-clip-hint　transition · color 160ms ease　同段样式含降动效条件
757.3　样式动画 .eyra-t-web-hit　animation · eyraFactIn 240ms cubic-bezier(0.2, 0.9, 0.28, 1) both　同段样式含降动效条件
807.3　样式动画 .eyra-t-thumb-scan　animation · eyraScan 1.7s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
810.1　关键帧 eyraScan　top, opacity · 0% → 50% → 100%　同段样式含降动效条件　布局变化，复核重排与命中
868.3　样式过渡 .eyra-ask-pill　transition · background 150ms ease, transform 150ms ease, box-shadow 150ms ease　同段样式含降动效条件　绘制变化，复核长帧
887.3　样式动画 body.reduce-motion .eyra-t-row, body.reduce-motion .eyra-t-icon *, body.reduce-motion .eyra-t-icon::after, body.reduce-motion #emergence *, body…　animation-play-state · paused !important　此处停用或暂停
888.3　样式过渡 body.reduce-motion .eyra-t-row, body.reduce-motion .eyra-t-icon *, body.reduce-motion .eyra-t-icon::after, body.reduce-motion #emergence *, body…　transition · none !important　此处停用或暂停
913.3　样式过渡 #aidebug-sim-fab　transition · transform 180ms ease, background 180ms ease　同段样式含降动效条件
954.3　样式过渡 .sim-btn　transition · background 150ms ease, box-shadow 150ms ease　同段样式含降动效条件　绘制变化，复核长帧
```

## eyra-tool-stream.mjs

`中枢/AIDEBUG/simulator/eyra-tool-stream.mjs`

工程工具 · 原清单未列入

```text
166.22　逐帧调度 step · requestAnimationFrame　step · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
168.20　逐帧调度 startHaloGuard · requestAnimationFrame　step · 帧调度，可能只做布局　需检查引用处或主题
337.25　逐帧调度 step · requestAnimationFrame　step · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
339.23　逐帧调度 smoothScrollToEnd · requestAnimationFrame　step · 帧调度，可能只做布局　需检查引用处或主题
357.11　浏览器动画 setCeilingLocked · emergence.animate　{duration: 320, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'} · [{transform:  translateY(${emDy}px) }, {transform: 'translateY(0)'}]　需检查引用处或主题　直接动画，核对打断与恢复
363.11　浏览器动画 setCeilingLocked · streamViewport.animate　{duration: 320, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'} · [{transform:  translateY(${stDy}px) }, {transform: 'translateY(0)'}]　需检查引用处或主题　直接动画，核对打断与恢复
369.7　逐帧调度 setCeilingLocked · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
393.31　逐帧调度 appendWithNaturalPhysics · requestAnimationFrame　checkPhysicalCeilingLock · 帧调度，可能只做布局　需检查引用处或主题
484.11　逐帧调度 finish · requestAnimationFrame　checkPhysicalCeilingLock · 帧调度，可能只做布局　需检查引用处或主题
799.7　浏览器动画 runFluidTurnHandoff · latestUser.animate　{duration: 320, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'} · [{opacity: 0, transform: 'translateY(12px)'}, {opacity: 1, transform: 'translateY(0)'}]　需检查引用处或主题　直接动画，核对打断与恢复
1077.5　样式过渡 streamViewport　transition · opacity 360ms cubic-bezier(0.22, 0.84, 0.28, 1), transform 360ms cubic-bezier(0.22, 0.84, 0.28, 1)　需检查引用处或主题
1087.5　逐帧调度 fadeOutToolsAndSettle · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
1293.7　中断与停绘 dispose · cancelAnimationFrame　haloGuardRaf　需检查引用处或主题
1294.7　中断与停绘 dispose · cancelAnimationFrame　smoothScrollRaf　需检查引用处或主题
```
