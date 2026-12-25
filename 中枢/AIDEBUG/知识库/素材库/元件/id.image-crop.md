# 头像与背景裁切器

- **分类**：身份、光圈与动效
- **登记 ID**：`id.image-crop`
- **源码**：[image-crop.mjs](../../../../../中枢/UI/image-crop.mjs)
- **接口**：`cropAvatarFile`、`cropImage`、`cropBounds`

## 状态
- 实现状态：`drag`、`zoom`、`keyboard`、`cancel`、`confirm`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 头像和背景原件各自保有源文件，裁切只生成对应结果。
- 样件用内置矢量图，拖动或缩放再取消与确认对比。
- `appearance.crop` 检查真实裁切、焦点和恢复。

## 硬红线
- 所有头像与背景裁切直接调用 中枢/UI/image-crop.mjs，不重复实现画布裁切。
- 确认前不写用户资料，圆形裁切不能被预览矩形吞边。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
