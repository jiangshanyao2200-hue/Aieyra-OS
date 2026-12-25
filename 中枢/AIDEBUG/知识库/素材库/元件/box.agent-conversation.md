# 子 Agent 对话

[共用对话](../../../../UI/agent-conversation.mjs) 和 [容器样式](../../../../UI/agent-conversation.css) 由 [Iris](../../../../../核心/OS/Program/workspace/studio.mjs) 使用。通过中枢地图搜索 box.agent-conversation，点击样件即可尝试编辑、查看消息和收起再展开。

宿主提供头像、标题、历史节点、模型入口、动作和空白问候。按实际可用宽高设置对话区域，保留同一份输入和选区。折叠只改变对话呈现，草稿、请求与图片归宿主管理。样件不会运行模型或发出请求。

用 center.library 复核收起后的焦点与草稿，用 studio.entry 和 workspace.canvas 复核真实工作区。
