// Each row describes a visual group. Its field names also identify the live
// controls, so reordering the page can preserve an editor or an open picker.
const typography=(fonts,ranges)=>[['look-fonts',fonts],['look-ranges',ranges]];
const layout={
 text:typography(['font_cjk','font_latin','color'],
  ['textSize','weight','letter_spacing','lineHeight','paragraph_spacing','first_line_indent','stroke_width','shadow_blur']),
 status:[...typography(['status_font_cjk','status_font_latin','status_color'],
  ['status_size','status_weight','status_letter_spacing','status_shadow_blur']),
  ['look-motions',['status_animation','thinking_animation','spread_animation','work_animation','name_animation','inner_animation']]],
 people:[['look-people',['eyraAvatar','userAvatar','eyraName','userName','eyraIdentityGap','userIdentityGap','eyraTextGap','userTextGap']]],
 sidebar:[['look-people',['textSize','lineHeight','eyraAvatar','userAvatar','eyraName','userName',
  'eyraIdentityGap','userIdentityGap','eyraTextGap','userTextGap','top','gap']]],
 layout:[['look-ranges',['maxWidth','position','top','gap']],['look-windows',['terminal_close']]],
};

export function arrangeLookFields(root,tab,create,{reuse=false}={}){
 const doc=root.ownerDocument,groups=layout[tab];
 const existing=new Map(reuse?[...root.querySelectorAll('[data-look-field]')].map(n=>[n.dataset.lookField,n]):[]);
 const previous=new Map(reuse?[...root.children].map(n=>[n.dataset.group,n]):[]);
 const prepared=groups.map(([name,keys])=>{
  const grid=previous.get(name)||doc.createElement('div');
  const controls=keys.map(key=>existing.get(key)||create(key));
  return {name,grid,controls};
 });
 // Place new groups first, then move controls between connected groups before
 // removing retired nodes. Chromium's moveBefore retains focus and selection.
 const place=(parent,nodes)=>{
  for(const [index,node] of nodes.entries()){
   const before=parent.children[index]||null;
   if(before===node)continue;
   if(node.parentNode&&parent.moveBefore)parent.moveBefore(node,before);else parent.insertBefore(node,before);
  }
 };
 root.dataset.tab=tab;
 for(const {name,grid} of prepared){grid.dataset.group=name;grid.className='look-grid '+name;}
 const grids=prepared.map(row=>row.grid);
 place(root,grids);
 for(const {grid,controls} of prepared)place(grid,controls);
 for(const {grid,controls} of prepared)for(const child of [...grid.children])if(!controls.includes(child))child.remove();
 for(const child of [...root.children])if(!grids.includes(child))child.remove();
}
