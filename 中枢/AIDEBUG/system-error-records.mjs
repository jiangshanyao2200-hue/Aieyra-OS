// AI-CHAIN: hub.runtime-health -> core.rpc | 只读本机告警首屏的类别和已读标记，正文留在原用户视图
const categories=new Set(['package','model','account','connection','storage','agent','other']);

// workspace.system_error_records returns {items,next}. A valid empty page
// takes precedence over legacy records. snapshot.system_errors is a total.
function rows(page){
 if(page?.ok===false)return null;
 if(Array.isArray(page?.items))return page.items;
 return Array.isArray(page?.records)?page.records:null;
}

export function systemErrorRecords(page){
 return (rows(page)??[]).filter(item=>typeof item?.read==='boolean')
  .map(({read,category})=>({read,category:categories.has(category)?category:'other'}));
}

export function systemErrorCounts(page){
 const items=rows(page);
 if(!items)return null;
 const unread=items.every(item=>typeof item?.read==='boolean')?items.filter(item=>!item.read).length:null;
 return {count:items.length,unread,hasMore:!!page.next};
}

// Do not cross a page boundary, acknowledge notices or expose the cursor,
// title, body or exception text to an Agent.
export async function readSystemErrorPage(call){
 let page;
 try{page=await call?.('workspace.system_error_records',{limit:20});}catch{}
 return {records:systemErrorRecords(page),counts:systemErrorCounts(page)};
}
