// Archived project plans still export in the original section order.
const sections=[["request","需求原文"],["decision","确认决定"],["criteria","验收条件"],["investigation","调查笔记"],["delivery","执行记录"],["review","复核意见"]];
const author=row=>row?.authority==='user_quote'?'用户原话':row?.authority==='confirmed_decision'?'用户确认':row?.actor==='executor'?'执行成员 · 推断':'调查成员 · 推断';
export function planMarkdown(data){
  const lines=['# 项目计划','',`第 ${data.revision} 版`];
  for(const [id,name] of sections){
    const row=data.sections[id];
    if(row?.text)lines.push('','## '+name,'',author(row)+' · 第 '+row.revision+' 版'+(row.needs_recheck?' · 用户要求已更新，需复核':''),'',row.text);
  }
  return lines.join('\n')+'\n';
}
