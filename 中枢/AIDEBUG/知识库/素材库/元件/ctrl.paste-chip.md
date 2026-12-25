# 粘贴文本片段与附件纯白玻璃胶囊

- **分类**：基础交互控件
- **登记 ID**：`ctrl.paste-chip`
- **源码**：[paste-blocks.mjs](../../../../../核心/OS/Client/Desktop/ui/paste-blocks.mjs) · [desktop-shell.css](../../../../../核心/OS/Client/Desktop/ui/desktop-shell.css)
- **接口**：`PasteDraft`、`setupPasteBlocks`、`.paste-review`、`.paste-block`、`.paste-ink .paste-token`、`.composer-attachment`

## 状态
- 实现状态：`collapsed`、`expanded-edit`、`hover-linked`、`leaving`、`attachment-file`、`attachment-image`

## 设计契约与硬红线
1. **顶栏同源纯白磨砂玻璃**：粘贴文本片段卡片（`.paste-block`）与附件胶囊（`.composer-attachment`）统一采用 `var(--ui-topbar-surface)` + `var(--ui-topbar-filter)` + `1px` 极细白光边，彻底移除厚重蓝光渐变图标与彩色药丸标签。
2. **严格对齐输入框左缘**：`.paste-review` 与 `#composer-attachments` 左右内边距清零，与下方输入基线及光标严格左齐，不出现悬空偏位。
3. **行内记号克制清晰**：输入框内的 `⟦粘贴 N · M 行⟧` 底片高亮（`.paste-ink .paste-token`）采用克制半透纯白微边（`rgba(255,255,255,.11)`，联动悬停提亮至 `.20`），不影响 IME、选区与原生 `Ctrl+Z` 撤销语义。
4. **展开编辑继承正文排版**：展开后的 `.paste-editor` 继承 `--os-assistant-font`，纯合成层入场动画避免重排抖动。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
