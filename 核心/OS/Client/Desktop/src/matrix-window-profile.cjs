// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: prepare; confirm
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/matrix-window-profile.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path');
const paths=require('./paths.cjs');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');

function prepare(app,bridge){
 if(!bridge||typeof bridge!=='object')throw Error('Invalid Matrix window bridge');
 if(!Number.isInteger(bridge.port)||bridge.port<1||bridge.port>65535||!/^[a-f0-9]{64}$/.test(bridge.token||''))throw Error('Invalid Matrix window bridge');
 if(typeof bridge.config!=='string'||!path.isAbsolute(bridge.config))throw Error('Invalid window owner');
 checkPath(bridge.config);
 const task=bridge.task_id,session=bridge.session_id;
 const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
 if(!(task===''&&session==='')&&!(valid(task)&&valid(session)))throw Error('Invalid task identity');
 const dir=task?path.join(paths.privatePath(bridge.config,'runtime'),'os',session,'task-windows',task)
  :paths.privatePath(bridge.config,'matrix_profile');
 checkPath(dir);
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 checkPath(dir);
 app.setPath('userData',dir);
}
function confirm(bridge,config){
 if(!bridge||typeof bridge!=='object'||!config||typeof config!=='object')throw Error('Task window owner changed');
 if(['config','session_id','task_id'].some(k=>!Object.hasOwn(config,k)||typeof config[k]!=='string'||config[k]!==bridge[k]))throw Error('Task window owner changed');
}
module.exports={prepare,confirm};
