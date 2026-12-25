# 顶栏与全页同源壁纸玻璃基底

- **分类**：浮层与容器
- **登记 ID**：`box.topbar-glass`
- **源码**：[desktop-shell.css](../../../../../核心/OS/Client/Desktop/ui/desktop-shell.css) · [ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css) · [window-theme.css](../../../../../核心/OS/Theme/official/default/window-theme.css)
- **接口**：`#status-anchor.topbar`、`body.has-space-background`、`--ui-topbar-surface`、`--ui-topbar-filter`

## 状态
- 实现状态：`default-dark`、`space-background`、`non-home-veil`、`reduced-transparency`

## 设计契约与硬红线
1. **同一张壁纸，同一套色彩**：自定义壁纸生效时，底层 `body.has-space-background::before` 承载唯一壁纸，非首页 `::after` 承载统一中性暗幕；顶栏 `#status-anchor.topbar` 使用 `var(--ui-topbar-surface)` 磨砂玻璃，而下方所有全屏视图（`#os-home`、`#onboarding`、`#panel-content`、`#hub-view`、Link `#canvas`）均保持 `background: transparent`。
2. **禁止色块割裂**：严禁中枢、Link 或其它子页面在壁纸之上再盖死深蓝/青灰不透明底板或三色渐变，避免与顶栏产生明显色差断层。
3. **独立子窗一致**：独立中枢窗等子窗口通过 `window-theme.css` + `subscribeWindowTheme(api, body, {chat: true})` 保持与主窗完全一致的壁纸、模糊度与文字外观令牌。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
