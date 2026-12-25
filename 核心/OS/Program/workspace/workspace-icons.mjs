// Shared line icons for workspace actions. User text only goes through textContent.
const paths={
  '角色档案库':'M15.5 19.5v-1a6 6 0 0 0-12 0v1M13.2 7.5a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0M16 4.5a3.4 3.4 0 0 1 0 6.5m1 2.5c2.6.8 3.5 3 3.5 5',
  '存档':'M3 4h18v4H3zM5 8v12h14V8m-10 4h6',
  '作品信息':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M11 11h1v5m-1 0h2M12 7.5v.25',
  '复制':'M8 8h12v13H8zM4 16V3h11',
  '粘贴':'M8 5H5v16h14V5h-3M9 3h6v4H9zm0 9h6m-6 4h4',
  '复制编号':'M2 12h5m10 0h5M12 2v5m0 10v5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  '编辑提示词':'m4 16-1 5 5-1L20 8a3 3 0 0 0-4-4Z M14 6l4 4',
  '连接图片':'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  '创建提示词模板':'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  '移动到图片容器':'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11H3z',
  '另存为':'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  '移除':'M5 12h14',
  '移除整组':'M3 7h18M9 7V4h6v3M5 7l1 13h12l1-13M9 13h6',
  '重命名':'M13 5H5v14h14v-8m-8 3 1-4 7-7 3 3-7 7Z',
  '按编号查找':'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  '画布回收站':'M4 7h16m-11 0V4h6v3m-9 0 1 13h10l1-13m-8 4v5m4-5v5',
  '提示词模板':'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  '新建提示词模板':'M5 3h14v18H5zM8 12h8m-4-4v8',
  '删除':'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
  '全部角色':'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  '新建文件夹':'M4 12h16M12 4v16',
  '搜索':'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  '返回':'M19 12H5m6-6-6 6 6 6',
  '聚焦图片容器':'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  '解散图片容器':'M9 4H4v16h5m6 0h5V4h-5M9 12h6',
  '@ 引用图片':'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 12 5-5 4 4 2-2 5 5M15 8v.5',
  '@ 引用容器内图片':'M4 16H2V4h13v2M7 9h14v12H7zm0 9 5-4 3 3 2-2 4 4',
  '@':'M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M15.5 8.5v5c0 5 6 3.5 6-1.5a9.5 9.5 0 1 0-4 7.5'
};
export function glyph(name){
  const d=paths[name]||paths[name[0]]||paths['移动到图片容器'];
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
}
