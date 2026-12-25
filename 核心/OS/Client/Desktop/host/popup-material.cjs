'use strict';
const os=require('node:os');
const applied=new WeakMap();

// CSS blur stops at a native window boundary. Ask the compositor to include the owner underneath it.
function setPopupMaterial(window,blur){
 if(applied.get(window)===blur)return;
 if(process.platform==='win32'&&Number(os.release().split('.')[2])>=22621){
  window.setBackgroundMaterial?.(blur?'acrylic':'none');
 }else if(process.platform==='darwin'){
  window.setVibrancy?.(blur?'popover':null);
 }
 applied.set(window,blur);
}
module.exports={setPopupMaterial};
