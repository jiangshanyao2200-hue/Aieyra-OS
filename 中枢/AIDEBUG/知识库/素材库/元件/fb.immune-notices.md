# 运行区七色系统信息通知中心

- **分类**：运行免疫与反馈
- **登记 ID**：`fb.immune-notices`
- **源码**：[system-notices.mjs](../../../../../核心/OS/Client/Desktop/ui/system-notices.mjs)
- **接口**：`setupSystemNotices`、`redactNoticeText`

## 状态
- 实现状态：`severity-1-to-7`、`hover-detail`、`unread`、`read`、`leaving`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 顶栏铃铛和运行免疫共享已脱敏的严重度与记录。
- 看轻提示、详情及退场；正式通知需到真实铃铛验证。
- `popups` 检查真实通知预览；样件不是线上告警。

## 硬红线
- 所有系统级报错经由运行区免疫通道进入右上角七色铃铛，用一句话人话 + 悬停详情呈现。
- 短提示结束不删历史；样件不制造故障或通知。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
