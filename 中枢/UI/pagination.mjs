// <AI-CHAIN v1>
// Owner: 中枢/UI
// Impact: node 中枢/AIDEBUG/hub.mjs impact lib.pagination
// </AI-CHAIN>

// Ten consecutive numbered pages let the reader jump directly (1–10 first,
// then a sliding window); an undiscovered catalogue tail is never invented.
export const PAGE_WINDOW=10;
// AI-NODE: lib.pagination | 共用页码窗口 | bindPageNumbers | pages.history, pages.requests, pages.themes, center.library
export function pageNumbers(current,count){
 const total=Math.trunc(Number(count));
 if(!Number.isFinite(total)||total<1)return [];
 const cur=Number.isFinite(Number(current))?Math.max(1,Math.min(total,Math.trunc(Number(current)))):1;
 const length=Math.min(PAGE_WINDOW,total),start=Math.min(Math.max(1,cur-Math.floor((PAGE_WINDOW-1)/2)),total-length+1);
 return Array.from({length},(_,index)=>start+index);
}

// AI-SPEC: pagination.real-pages | 保留仍存在的页码节点与焦点，查询未确认尾页前不伪造号码 | 知识库/素材库/元件/ctrl.pagination.md
export function bindPageNumbers(root,onSelect){
 const doc=root.ownerDocument,nodes=new Map();
 let busy=false;
 return {paint({page,count,center=page,busy:loading=false}){
  busy=loading;
  const numbers=pageNumbers(center,count),keep=new Set(numbers);
  let lostFocus=null;
  for(const [value,button] of nodes){
   if(keep.has(value))continue;
   if(doc.activeElement===button)lostFocus=value;
   button.remove();nodes.delete(value);
  }
  let cursor=root.firstElementChild;
  for(const value of numbers){
   let button=nodes.get(value);
   if(!button){
    button=doc.createElement('button');button.type='button';button.className='ui-outline ui-page-number';
    button.textContent=String(value);button.setAttribute('aria-label','第 '+value+' 页');
    button.onclick=()=>{if(!busy)onSelect(value);};
    nodes.set(value,button);
   }
   if(button===cursor)cursor=cursor.nextElementSibling;
   else root.insertBefore(button,cursor);
   if(value===page){
    if(button.getAttribute('aria-current')!=='page')button.setAttribute('aria-current','page');
   }else if(button.hasAttribute('aria-current'))button.removeAttribute('aria-current');
   // A transient read must reject activation without blurring the selected number.
   if(busy){
    if(!button.hasAttribute('aria-disabled'))button.setAttribute('aria-disabled','true');
   }else if(button.hasAttribute('aria-disabled'))button.removeAttribute('aria-disabled');
  }
  const active=doc.activeElement;
  if(lostFocus!==null&&numbers.length&&(!active||active===doc.body||active===doc.documentElement||active.contains?.(root))){
   nodes.get(Math.max(numbers[0],Math.min(lostFocus,numbers.at(-1))))?.focus({preventScroll:true});
  }
  return numbers;
 }};
}
