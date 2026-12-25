// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: tooltipRows; tooltipRowsText; renderTooltipRows
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/tooltip-content.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Plain label/value content shared by page and native tooltip renderers.
export function tooltipRows(value){
 if(!Array.isArray(value))return null;
 const rows=value.slice(0,12).filter(row=>row&&typeof row.label==='string'&&typeof row.value==='string').map(row=>({label:row.label.slice(0,80),value:row.value.slice(0,240)}));
 return rows.length?rows:null;
}
export function tooltipRowsText(value){return (tooltipRows(value)||[]).map(row=>row.label+'　'+row.value).join('\n');}
// Program-owned composite labels use the same hierarchy in both tooltip
// surfaces. Keep long text, file names, URLs and free-form content intact.
export function renderTooltipText(host,value,layout=''){
 const text=String(value??'');
 if(layout==='title'){
  const doc=host.ownerDocument,group=doc.createElement('div');
  group.className='ui-tip-title';
  for(const [index,line] of text.split('\n',3).entries()){
   const item=doc.createElement(index?'small':'strong');
   item.dir='auto';item.textContent=line;group.append(item);
  }
  host.replaceChildren(group);
  return;
 }
 const parts=text.length<=240&&!/[\\/\r\n]/.test(text)?text.split(' · '):[text];
 if(parts.length<3||parts.some(s=>!s.trim())){
  host.textContent=text;
  return;
 }
 const doc=host.ownerDocument,group=doc.createElement('div');group.className='ui-tip-facts';
 for(const [index,value] of parts.entries()){
  const item=doc.createElement(index?'span':'strong');
  item.textContent=value;
  group.append(item);
 }
 host.replaceChildren(group);
}
export function renderTooltipRows(host,value){
 const doc=host.ownerDocument,list=doc.createElement('dl');list.className='ui-tip-rows';
 const rows=tooltipRows(value)||[];
 rows.forEach((row,index)=>{const label=doc.createElement('dt'),detail=doc.createElement('dd');label.textContent=row.label+'　';detail.textContent=row.value;list.append(label,detail);if(index<rows.length-1)list.append(doc.createTextNode('\n'));});
 host.replaceChildren(list);
}

// A titlebar dropdown continues its owning region downwards. Keep the top
// attached even in short/zoomed windows; its own content scrolls instead of
// flipping over the trigger. Native surfaces consume the same CSS coordinates.
export function topbarMenuGeometry(anchor,{region=anchor,align='start',width,minWidth=0,maxHeight=480}={}){
 const doc=anchor.ownerDocument,win=doc.defaultView,viewport=win.visualViewport;
 const view={left:viewport?.offsetLeft||0,top:viewport?.offsetTop||0,width:viewport?.width||win.innerWidth,height:viewport?.height||win.innerHeight};
 const source=typeof region==='function'?region():region,r=source?.getBoundingClientRect?source.getBoundingClientRect():source||anchor.getBoundingClientRect();
 const bar=(anchor.closest?.('#status-anchor,.module-bar')||doc.getElementById('status-anchor'))?.getBoundingClientRect()||anchor.getBoundingClientRect();
 const requested=width??r.width??(r.right-r.left),size=Math.min(view.width,Math.max(0,requested,minWidth));
 const left=Math.max(view.left,Math.min(view.left+view.width-size,align==='end'?r.right-size:r.left));
 const top=Math.max(view.top,Math.min(view.top+view.height,Math.floor(bar.bottom)));
 return {left,top,width:size,maxHeight:Math.max(0,Math.min(maxHeight,view.top+view.height-top-8))};
}

// Native tips learn their width after painting in their own window. Send the
// same attachment edge and viewport that a DOM dropdown uses before sizing.
export function topbarTipAnchor(anchor){
 if(!anchor.closest?.('#status-anchor,.module-bar')||anchor.closest('.ui-topbar-menu,#system-popover,#system-alert-preview'))return null;
 const end=!anchor.closest('#desktop-dock,.module-brand')&&anchor.id!=='model-display';
 const win=anchor.ownerDocument.defaultView,viewport=win.visualViewport;
 const region=anchor.id==='model-display'?anchor.closest('#session-indicators')||anchor:anchor;
 const box=topbarMenuGeometry(anchor,{region,align:end?'end':'start',width:0});
 return {x:box.left,y:box.top,end,left:viewport?.offsetLeft||0,width:viewport?.width||win.innerWidth};
}
export function placeTopbarTip(a,width){
 return {left:Math.max(a.left,Math.min(a.left+a.width-width,a.x-(a.end?width:0))),top:a.y};
}

// Keep a menu row selectable while its description is open. A narrow window
// has room below the list even when neither side can fit the description.
export function placeMenuTip(menu,row,size,area){
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 const gap=8;
 let left=menu.right+gap,top=row.top;
 if(left+size.width>area.right){
  if(menu.left-gap-size.width>=area.left)left=menu.left-gap-size.width;
  else{
   left=menu.left;
   top=menu.bottom+gap+size.height<=area.bottom?menu.bottom+gap:
    menu.top-gap-size.height>=area.top?menu.top-gap-size.height:
    row.bottom+gap+size.height<=area.bottom?row.bottom+gap:row.top-gap-size.height;
  }
 }
 return {left:clamp(left,area.left,area.right-size.width),top:clamp(top,area.top,area.bottom-size.height)};
}
