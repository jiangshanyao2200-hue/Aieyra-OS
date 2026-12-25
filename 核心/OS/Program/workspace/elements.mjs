// Small DOM helpers scoped to Workspace. Dynamic file and message text always uses textContent.
export function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
export function button(label,fn,cls=''){
  const node=el('button',cls,label);
  node.type='button';
  if(fn)node.addEventListener('click',fn);
  return node;
}
export function position(node,x,y){
  node.style.left=x+'px';node.style.top=y+'px';
}
export function fly(node,x,y){node.style.transform='translate('+x+'px,'+y+'px)';}
export const sizeOf=node=>({width:node.clientWidth,height:node.clientHeight});
export const ownsInput=event=>!!event.target?.closest?.('input,textarea,select,[contenteditable],[data-scroll-owner],[data-canvas-modal],[role="menu"],[data-canvas-input]');
