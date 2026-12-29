# 功能 · 群组与联系人

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## groups.mjs

`核心/OS/Client/Desktop/ui/groups.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、box.menu、id.role-ring、id.image-crop、motion.hover-glide、ctrl.soft-scroll、box.choice-popover、ctrl.composer · 直接引用 contacts-module.mjs、contacts.mjs

```text
30.1　导出 clock　at
33.1　导出 groupFace　doc, group, avatar, size=40, photo=''
39.1　导出 paintGroupFace　face, group, avatar, photo=''
54.1　导出 setupGroups　api, navigation, {doc=document,store,profile=()=>({}),onError=()=>{},onGroupGone,confirm,onBack}
516.1　导出 groupDialog　{doc=document,store,group,save,report=()=>{},confirm,remove=null}
```

## member-avatars.mjs

`核心/OS/Client/Desktop/ui/member-avatars.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、conversation.mjs、program-agent-surface.mjs

```text
12.1　导出 memberAvatars　read, onChange=()=>{}
```

## team.mjs

`核心/OS/Client/Desktop/ui/team.mjs`

产品与共享层 · 符号清单 · 直接引用 usage-view.mjs

```text
16.1　导出 TEAM
25.1　导出 teamState　roles, byId=()=>null
40.1　导出 teamForm　snapshot, {planned=false,worked=false}={}
51.1　导出 usageRows　snapshot
66.1　导出 capsuleText　r
70.1　导出 capsuleItems　rows
```
