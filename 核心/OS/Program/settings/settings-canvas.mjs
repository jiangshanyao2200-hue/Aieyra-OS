// Settings uses native scrolling. Opt out of the shell's Ctrl+wheel zoom
// here so an accidental pinch over a setting cannot resize the whole OS.
export function bindSettingsScroll(doc) {
 const viewport=doc.getElementById('view-content');
 const previous=viewport.dataset.localZoom;
 viewport.dataset.localZoom='';
 const preventPinch=event=>{
  if(event.ctrlKey||event.metaKey)event.preventDefault();
 };
 viewport.addEventListener('wheel',preventPinch,{passive:false});
 return ()=>{
  viewport.removeEventListener('wheel',preventPinch);
  if(previous===undefined)delete viewport.dataset.localZoom;
  else viewport.dataset.localZoom=previous;
 };
}
