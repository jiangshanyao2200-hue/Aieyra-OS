// Coding surfaces share a closed set of display labels. Tool arguments,
// previews and supplied summaries can all contain private content.
const codeTools=new Map(Object.entries({
 read_file:'阅读文件',edit_file:'修改文件',apply_patch:'应用补丁',grep_search:'检索源码',glob_files:'查看目录',
 project_map:'核对项目地图',exec_command:'运行命令',terminal:'终端操作',write_stdin:'跟进命令',
 link:'工位协作',core_link:'工位协作',agents:'协作调度',delegate_task:'任务委派',team:'团队协作',
 canvas:'核对画布',view_image:'查看图像',browser:'浏览器操作',settings:'核对设置',
}));
const mapActions=new Map(Object.entries({
 survey:'扫描项目',probe:'定位文件',find:'查找文件',impact:'核对影响范围',expand:'复读正文',
 verify:'验证改动',ledger:'核对记录',note:'记录观察',proposal:'提出修改建议',board:'查看项目地图',
}));
const partnerActions=new Map(Object.entries({
 dispatch:'委派执行',create:'创建协作任务',program_send:'委派执行',link_send:'发送协作任务',
 wait:'等待回执',result:'核对结果',task_result:'核对执行结果',program_result:'核对执行结果',
 link_result:'接收协作结果',task_cancel:'取消委派',
}));
export function codeOperation(op){
 const tool=codeTools.has(op?.tool)?op.tool:'other';
 const actions=tool==='project_map'?mapActions:['link','core_link','agents','delegate_task','team'].includes(tool)?partnerActions:null;
 const action=actions?.has(op.action)?op.action:'';
 const brief=actions?.get(action)||codeTools.get(tool)||'工具操作';
 return {tool,action,brief};
}
