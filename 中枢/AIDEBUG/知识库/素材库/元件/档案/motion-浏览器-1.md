# 动效 · 浏览器

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## browser-actions.cjs

`核心/OS/Program/official/browser/service/browser-actions.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
169.3　逐帧调度 afterInput · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
169.29　逐帧调度 afterInput · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
192.3　逐帧调度 scrollFrame · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## browser-semantics.cjs

`核心/OS/Program/official/browser/service/browser-semantics.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
119.2　浏览器动画 revealReference · record.node.animate　{duration:1800} · [{outline:'3px solid #a9c0ec',outlineOffset:'4px'},{outline:'3px solid transparent',outlineOffs…　需检查引用处或主题　直接动画，核对打断与恢复
```

## browser-guard.css

`核心/OS/Program/official/browser/ui/browser-guard.css`

产品与共享层 · 原清单未列入

```text
14.54　样式过渡 .compass　transition · color 170ms ease　同段样式含降动效条件
19.2　样式过渡 .compass>svg　transition · transform 160ms cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
29.29　样式过渡 button .program-readout　transition · color 160ms ease　同段样式含降动效条件
32.43　样式动画 .reduce-motion *,.reduce-motion *::before　animation · none!important　此处停用或暂停
32.68　样式过渡 .reduce-motion *,.reduce-motion *::before　transition · none!important　此处停用或暂停
33.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
33.51　样式动画 *,*::before　animation · none!important　此处停用或暂停
33.76　样式过渡 *,*::before　transition · none!important　此处停用或暂停
```

## browser-guard.js

`核心/OS/Program/official/browser/ui/browser-guard.js`

产品与共享层 · 原清单未列入

```text
15.24　动效偏好 place · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
23.9　浏览器动画 place · compass.animate　{duration:open?260:285} · [{transform:from,easing:'cubic-bezier(.34,.12,.32,1)'},{transform:middle,offset:open?.4:.58,eas…　同文件含动效偏好线索　直接动画，核对打断与恢复
25.17　浏览器动画 place · readout.animate　{duration:open?130:175,delay:open||opacity!=='0'?0:90,fill:'backwards',easing:'ease-out'} · [{opacity},{opacity:open?0:1}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## browser-overview.css

`核心/OS/Program/official/browser/ui/browser-overview.css`

产品与共享层 · 原清单未列入

```text
31.1　关键帧 overview-pulse　box-shadow · 50%　同段样式含降动效条件　绘制变化，复核长帧
32.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
32.108　样式动画 body:not(.reduce-motion) .overview-head.running small::before　animation · overview-pulse 1.1s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
```

## browser-panels.js

`核心/OS/Program/official/browser/ui/browser-panels.js`

产品与共享层 · 原清单未列入

```text
54.63　动效偏好 open · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
56.4　浏览器动画 open · content.animate　{duration:175,easing:'cubic-bezier(.22,.8,.2,1)',id:'page'} · [{opacity:.35,transform:'translateX('+(mode==='back'?-12:12)+'px)'},{opacity:1,transform:'none'…　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## browser-presence.js

`核心/OS/Program/official/browser/ui/browser-presence.js`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
17.23　动效偏好 mountPointer · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
42.9　浏览器动画 show · pulse.animate　{duration:550,easing:'ease-out',fill:'forwards'} · [{transform:'scale(.42)',opacity:1},{transform:'scale(1)',opacity:.94,offset:.36}, {transform:'…　同文件含动效偏好线索　直接动画，核对打断与恢复
47.9　浏览器动画 show · host.animate　{duration:175,fill:'forwards'} · [{opacity:1},{opacity:0}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## browser-shell.css

`核心/OS/Program/official/browser/ui/browser-shell.css`

产品与共享层 · 原清单未列入

```text
16.2　时间与曲线令牌 --curve　--curve · cubic-bezier(.2,.78,.18,1)　同段样式含降动效条件
29.2　样式过渡 button　transition · background-color 150ms var(--curve),color 150ms,box-shadow 180ms var(--curve),opacity 150ms　同段样式含降动效条件　绘制变化，复核长帧
38.18　样式过渡 .icon-button svg　transition · transform 165ms var(--curve)　同段样式含降动效条件
81.102　样式过渡 #tabs .tab　transition · background-color 175ms var(--curve),box-shadow 175ms var(--curve)　同段样式含降动效条件　绘制变化，复核长帧
96.102　样式动画 .tab.loading .tab-icon　animation · spin .95s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
98.1　关键帧 spin　transform · to　同段样式含降动效条件
104.47　样式过渡 #browser-menu path　transition · transform 200ms var(--curve),opacity 140ms　同段样式含降动效条件
108.115　样式过渡 #loading-track　transition · opacity 120ms　同段样式含降动效条件
110.153　样式动画 body.loading #loading-track::after　animation · loading 1.35s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
111.1　关键帧 loading　transform · from → to　同段样式含降动效条件
122.2　样式过渡 .address-track,#find-bar　transition · box-shadow 180ms var(--curve)　同段样式含降动效条件　绘制变化，复核长帧
179.84　样式过渡 .bookmark-row　transition · background-color 150ms　同段样式含降动效条件
251.64　样式动画 body[data-ui-hidden=true] *,body[data-ui-hidden=true] *::after　animation-play-state · paused!important　此处停用或暂停
252.50　样式动画 body.reduce-motion *,body.reduce-motion *::after　animation · none!important　此处停用或暂停
252.75　样式过渡 body.reduce-motion *,body.reduce-motion *::after　transition · none!important　此处停用或暂停
253.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
253.50　样式动画 *,*::after　animation · none!important　此处停用或暂停
253.75　样式过渡 *,*::after　transition · none!important　此处停用或暂停
```

## browser-shell.js

`核心/OS/Program/official/browser/ui/browser-shell.js`

产品与共享层 · 原清单未列入

```text
11.53　动效偏好 reduced · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
57.21　浏览器动画 showBar · track.animate　{duration:Math.max(80,(open?225:185)*Math.abs(to-from)/navBar.offsetHeight),easing:ease} · [{height:from+'px'},{height:to+'px'}]　同文件含动效偏好线索　布局变化，复核重排与命中　直接动画，核对打断与恢复
106.10　浏览器动画 present · node.animate　{duration,easing:open?ease:'cubic-bezier(.4,0,.8,.5)',fill:'both'} · [start,end]　同文件含动效偏好线索　直接动画，核对打断与恢复
159.30　逐帧调度 requestAnimationFrame　flushResize · 帧调度，可能只做布局　同文件含动效偏好线索
161.57　中断与停绘 cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
406.8　逐帧调度 paint · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
406.34　逐帧调度 paint · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
467.2　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
467.28　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```
