import fs from 'node:fs';
import path from 'node:path';
import {osRoot,project,sha} from './project-sources.mjs';

const read=name=>JSON.parse(fs.readFileSync(project(osRoot+'/Contracts/'+name+'.json'),'utf8'));
export function auditContracts(){
 const issues=[];
 const history=read('source-history').paths;
 const exists=file=>fs.existsSync(project(file));
 function locate(source){
  const original=path.posix.join(osRoot,source);
  if(exists(original))return {source,state:'current',current:original};
  const record=history[source];
  if(!record?.reason || (record.current&&!exists(record.current)) ||
     (!record?.current&&!['external','legacy-package'].includes(record?.state)))issues.push('缺少来源说明或现行路径 '+source);
  return {source,...record};
 }
 const criteria=read('engineering-quality').criteria.map(({id,source,scene})=>{
  if(scene?.startsWith('node/')&&!exists(osRoot+'/'+scene.slice(5)))issues.push('场景入口缺失 '+scene);
  return {id,...locate(source),scene};
 });
 const chains=read('code-chains').chains.flatMap(c=>c.files.map(file=>({chain:c.id,...locate(file)})));
 const layout=read('product-layout');
 const assembly=[...layout.source_trees,...layout.source_files].map(locate);
 const previous=read('desktop-compatibility').files,current=read('desktop-current').files;
 const desktop=Object.keys(previous).map(alias=>{
  const expected=current[alias];
  const data=expected?.path&&exists(expected.path)?fs.readFileSync(project(expected.path)):null;
  const digest=data&&sha(data);
  if(!data||digest!==expected.sha256||data.length!==expected.size)issues.push('当前桌面资源已变化 '+alias);
  return {alias,current:expected?.path,legacyMatch:!!data&&digest===previous[alias].sha256,verified:!!data&&digest===expected.sha256};
 });
 return {ok:!issues.length,issues,criteria,chains,assembly,desktop};
}
