// Shared by the native session picker and in-canvas model menus.
export const normalizeModelQuery=text=>text.toLowerCase().replace(/[\s._-]+/g,'');

export function createModelFilter(doc,listID){
  const field=doc.createElement('label'),searchBox=doc.createElement('input');
  field.className='surface-model-filter';
  field.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg>';
  searchBox.type='search';
  searchBox.className='surface-model-search';
  searchBox.placeholder='搜索模型';
  searchBox.setAttribute('aria-label','搜索模型');
  if(listID)searchBox.setAttribute('aria-controls',listID);
  field.append(searchBox);
  return {field,searchBox};
}
