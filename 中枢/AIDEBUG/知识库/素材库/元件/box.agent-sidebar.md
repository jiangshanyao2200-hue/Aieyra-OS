# Agent 对话侧栏

[侧栏容器](../../../../UI/agent-sidebar.mjs) 与 [子 Agent 对话](box.agent-conversation.md) 共用 [对话样式](../../../../UI/agent-conversation.css)。适用于需要边看画布边对话的工作区。首个使用者是 [Workspace 的 Iris](../../../../../核心/OS/Program/workspace/studio.mjs)。

宿主提供有定位的父容器 host、消息 transcript、模型区 selectors、输入附件 composeExtras、输入动作 actions 和提交控件 submit。createAgentSidebar 复用 createAgentConversation，不渲染重复顶栏，提供 toolsButton 时，工具行默认收起并退出键盘导航。点击加号向下展开 toolsBefore、模型和右侧收起键。方向键向下可展开并聚焦首项。bindSidebarMenu 将弹层对齐到输入区左侧并跟随宽度与草稿高度，卸载菜单时释放监听。共用桌面 composer 横线、焦点反馈与聊天遮罩，右侧画布不加遮罩。

onLayout 返回 pane 与 work。左栏约占三分之一，窄窗优先保证文字可读。定位、工具和落图用右侧可见区。镜头投影包含左栏宽度，保存和导航历史扣除该偏移。排版用 applySidebarChatLayout 套用个人资料 sidebarChatLayout，字体、光圈、壁纸与动效跟随全局。

右侧分界线可拖动，方向键每步 8 像素，Shift 配合方向键每步 32 像素，Home 和 End 跳到两端，双击或 Enter 恢复自动宽度。侧栏默认约三分之一，手动调整最窄 268 像素，尽量保留 240 像素画布。传入 readWidth 和 saveWidth 即可通过宿主保存，临时缩窗不覆盖偏好。拖动按帧更新，结束才保存，Escape 取消本次拖动。

收起由宿主处理。卸载时调用 release 断开尺寸监听并归还工作区宽度。模型选择、草稿和请求生命周期属于各自的业务模块。

从 center.library 查看并排样件，从 studio.entry 验证输入、画布拖放、缩放与窄窗。
