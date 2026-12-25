# 统一纯白底线输入栏与空闲光标

- **分类**：基础交互控件
- **登记 ID**：`ctrl.composer`
- **源码**：[composer-surface.mjs](../../../../../核心/OS/Client/Desktop/ui/composer-surface.mjs) · [desktop-shell.css](../../../../../核心/OS/Client/Desktop/ui/desktop-shell.css)
- **接口**：`mountComposer`、`composerLayout`、`#composer`、`.gv-composer`、`#input-caret`

## 状态
- 实现状态：`idle-caret`、`focused`、`has-text`、`multiline`、`busy-stop`、`reduced-motion`

## 设计契约与硬红线
1. **统一纯白底线**：全 OS 所有输入栏（Eyra 首页 `#composer`、联系人对话、群聊 `.gv-composer`、中枢潜意识小窗 `.hub-sub-composer`）一律使用 `2px` 圆角纯白底线（未聚焦 `rgba(255,255,255,.56)`，聚焦 `#ffffff` + 柔和白晕），禁止出现灰暗浑浊线或偏蓝底线。
2. **统一未聚焦闪烁光标与占位规范**：未聚焦且空文本时，占位文字起点显示纯白慢闪竖光标（`#input-caret` / `.sub-input-caret`），默认占位统一为「在这里输入…」。
3. **字体同源**：输入框字族与字号统一继承 `--os-composer-font` / `--os-composer-size`；紧凑副窗通过 `--sub-scale` 等比缩放，禁止自造超大占位字。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
