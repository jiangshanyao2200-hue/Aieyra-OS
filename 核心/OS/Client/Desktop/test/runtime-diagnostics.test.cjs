'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

test('window ownership includes a child surface and rejects ambiguous owners',async t=>{
 const {surfaceOwner}=require('../host/live-diagnostics.cjs');
 const owner={isDestroyed:()=>false,webContents:{id:2},contentView:{children:[{webContents:{id:7}}]},
  getNativeWindowHandle:()=>Buffer.from([9,0,0,0]),isVisible:()=>true,isMinimized:()=>false};
 const windows=[owner],electron={BrowserWindow:{getAllWindows:()=>windows}};
 assert.deepEqual(surfaceOwner(electron,7),{handle:'9',visible:true});
 owner.isMinimized=()=>true;
 assert.equal(surfaceOwner(electron,7).visible,false);
 windows.push({...owner});
 assert.equal(surfaceOwner(electron,7),null);
});
