export function afterPopupLayout(node, ready){
 let timer=0,frame=0,done=false;
 const finish=()=>{
  if(done)return;
  done=true;
  clearTimeout(timer);cancelAnimationFrame(frame);
  node.getBoundingClientRect();
  ready();
 };
 void document.fonts.ready.then(()=>{
  if(done)return;
  // A resized hidden child window may not get animation frames until shown.
  // Layout must be ready even then; never require the window to show first.
  timer=setTimeout(finish,64);
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(finish);});
 });
 return ()=>{done=true;clearTimeout(timer);cancelAnimationFrame(frame);};
}
