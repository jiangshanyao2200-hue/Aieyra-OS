/**
 * Canonical AIDEBUG visual topology zones and node-to-zone classification,
 * shared by the Node hub engine (`hub.mjs`) and the OS canvas (`map.mjs`).
 */
export const HUB_ZONES={
 'dev.aidebug':{id:'dev.aidebug',domain:'dev',domainLabel:'开发区',label:'AIDEBUG',accent:'#a88bff',desc:'调试引擎、隔离回放、覆盖分析与质量评分'},
 'dev.knowledge':{id:'dev.knowledge',domain:'dev',domainLabel:'开发区',label:'知识库',accent:'#6ec6ff',desc:'开发约定、用户原话和历次修改的依据'},
 'dev.library':{id:'dev.library',domain:'dev',domainLabel:'开发区',label:'UI 基建素材库',accent:'#5eead4',desc:'共用控件、布局、视觉资源与动效'},
 'dev.functions':{id:'dev.functions',domain:'dev',domainLabel:'开发区',label:'功能基建素材库',accent:'#f2a5cf',desc:'角色、工具协约、功能模板与调用链路'},
 'runtime.core':{id:'runtime.core',domain:'runtime',domainLabel:'运行区',label:'核心内核',accent:'#f4b97c',desc:'研发 EXE 装配、Go Core RPC、历史与用量持久化'},
 'runtime.shell':{id:'runtime.shell',domain:'runtime',domainLabel:'运行区',label:'桌面外壳',accent:'#7cb8ff',desc:'主窗口、顶栏导航、原生预览、菜单与切页调度'},
 'runtime.chat':{id:'runtime.chat',domain:'runtime',domainLabel:'运行区',label:'对话与联系人',accent:'#6be8be',desc:'Eyra 首页、聊天列、历史搜索、汉堡抽屉与资料编辑'},
 'runtime.settings':{id:'runtime.settings',domain:'runtime',domainLabel:'运行区',label:'设置与模型',accent:'#93e0a8',desc:'设置页、外观光圈、服务商、模型连接与请求记录'},
 'runtime.immune':{id:'runtime.immune',domain:'runtime',domainLabel:'运行区',label:'免疫感知',accent:'#ff9885',desc:'查看帧率、异常记录和系统通知'},
};

/** Resolve the visual AIDEBUG zone for a node ID. */
export function zoneOfNode(id=''){
 if(id.startsWith('fn-card:'))return 'dev.functions';
 if(id.startsWith('motion-sample:')||id.startsWith('lib:comp:'))return 'dev.library';
 if(id==='hub.functions'||id==='dev.functions'||id.startsWith('kb:功能素材库/')||id.startsWith('kb:素材库/元件/档案/logic-'))return 'dev.functions';
 if(id==='dev.library'||id.startsWith('kb:素材库/'))return 'dev.library';
 if(id==='hub.knowledge')return 'dev.knowledge';
 if(id==='hub.library'||id==='ui.halo'||id==='ui.crop'||id==='ui.chat-stream'||id.startsWith('halo.')||id.startsWith('lib.'))return 'dev.library';
 if(id.startsWith('hub.'))return 'dev.aidebug';
 if(id.startsWith('runtime.')||id==='topbar.notices')return 'runtime.immune';
 if(id.startsWith('core.'))return 'runtime.core';
 if(id.startsWith('desktop.')||id.startsWith('topbar.')||id==='ui.entry'||id==='ui.preview'||id==='ui.surface-menu')return 'runtime.shell';
 if(id.startsWith('os.')||id.startsWith('eyra.')||id.startsWith('contacts.'))return 'runtime.chat';
 if(id.startsWith('settings.')||id.startsWith('api.'))return 'runtime.settings';
 return 'runtime.shell';
}
