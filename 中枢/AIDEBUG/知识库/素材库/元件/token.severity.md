# 免疫七色严重度色谱

- **分类**：设计令牌与材质
- **登记 ID**：`token.severity`
- **源码**：[runtime-immune.mjs](../../../../../核心/OS/Client/Desktop/ui/runtime-immune.mjs)
- **接口**：`IMMUNE_SEVERITY`、`classifyNotice`、`humanizeNotice`

## 状态
- 实现状态：`info`、`notice`、`advisory`、`warning`、`error`、`critical`、`fatal`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 通知中心消费等级及名称；颜色不是严重度的唯一载体。
- 点选七种状态，确认色条与人类可读标签对应。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 任何面向用户的运行区健康与异常色标必须复用七色严重度表，禁止随意自造告警色。
- 等级表达真实告警；样件不进通知记录。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
