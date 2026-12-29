# 功能 · 联系人

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## contacts-module.mjs

`核心/OS/Program/contacts/contacts-module.mjs`

产品与共享层 · 符号清单 · 直接引用 contacts-module.mjs

```text
31.1　导出 createDraftGuard　{body,flushDrafts,onError,groupDraft}
52.1　导出 mountContacts　api
78.47　消息链路 document.dispatchEvent　new Event('chat-profile-changed')
```

## contacts.mjs

`核心/OS/Program/contacts/contacts.mjs`

产品与共享层 · 原登记实现 box.confirm、box.confirm · 直接引用 library-preview.mjs、app.mjs、contacts.mjs、contacts-module.mjs

```text
44.1　导出 contactIdentity
45.1　导出 relativeTime　value, now=Date.now()
55.1　导出 avatarFromFile　file, {doc=document,size=160}={}
65.1　导出 createContactStore　api, {doc=document,onError=()=>{},initialContacts=[]}={}
87.32　消息链路 win.dispatchEvent　new win.CustomEvent('os-tool-policy-changed',{detail:{source:'contact'}})
192.1　导出 inboxLastSentence　text=''
199.1　导出 cleanupSummary　session
203.1　导出 contactBusy
210.1　导出 escapeCloses　dialog
246.1　导出 setupContacts　api, navigation, {doc=document,profile=()=>({}),onError=()=>{},onRoomState,onGroupGone,onColumnChange,confirm=null,home=null}={}
1491.1　导出 confirmDialog　{doc=document,title,body,action='确定',danger=true}
1509.1　导出 openGrowthProfile　{doc,member,opener=doc.activeElement,directory,onClose}
1562.1　导出 setupContactEditor　{doc,store,report,remove,api,profile=()=>({})}
```

## grant-hints.mjs

`核心/OS/Program/contacts/grant-hints.mjs`

产品与共享层 · 符号清单

```text
2.1　导出 explainGrants　ids, rows
18.1　导出 bindGrantHints　{api,doc,roleTools,grantList,labels,readState,selected}
```

## growth-people.mjs

`核心/OS/Program/contacts/growth-people.mjs`

产品与共享层 · 符号清单 · 直接引用 growth.mjs、contacts.mjs、growth-room.mjs

```text
5.1　导出 communityName
6.1　导出 roomName
14.1　导出 memberName　member, publicStation='', viewer
29.1　导出 visibleMember　row, viewer
60.1　导出 memberLabel　member, seat, {detail=false}={}
69.1　导出 advanceDirectoryPage　rows, seen, page, after=0
90.1　导出 publicEyra　profile
99.1　导出 peopleDirectory　{doc,profile,call,onUpdate,onPerson}
```

## growth-room.mjs

`核心/OS/Program/contacts/growth-room.mjs`

产品与共享层 · 符号清单 · 直接引用 contacts-module.mjs、contacts.mjs

```text
15.1　导出 resolveMessageAuthor　people, msg, viewer
24.1　导出 createGrowthRoom　api, doc, {navigation=null,profile=()=>({}),onBack=null,onPerson=null,onPeople=()=>{},onRoomState=()=>{}}={}
```

## inbox-reading.mjs

`核心/OS/Program/contacts/inbox-reading.mjs`

产品与共享层 · 符号清单 · 直接引用 contacts.mjs

```text
3.1　导出 bindInboxReading　list, preference, {ready, rows, onError}
```
