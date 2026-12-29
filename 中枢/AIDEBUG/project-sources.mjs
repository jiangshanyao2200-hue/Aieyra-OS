import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {hash} from './launch-status.mjs';

export const root=fileURLToPath(new URL('../../',import.meta.url));
export const rel=file=>path.relative(root,file).replaceAll(path.sep,'/');
export const project=file=>path.resolve(root,file);
export const osRoot='核心/OS';
export const desktop=osRoot+'/Client/Desktop';
export const debug=osRoot+'/AIDEBUG';
export const simulator='中枢/AIDEBUG/simulator';
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const simulatorPath=project(simulator);
const localSource=/\.(?:[cm]?js|html|css|go|mod|sum|py|json|ps1)$/i;
const runtimeAsset=/\.(?:woff2?|ttf|otf|png|jpe?g|webp|gif|svg|ico|icns|wav|ogg|mp[34]|webm|txt)$/i;
const ignored=new Set(['node_modules','.git','__pycache__','runtime-bundle','testdata']);
export const sources=[
 '中枢/Core','中枢/UI','中枢/AIDEBUG','中枢/Agent',desktop,debug,
 ...['Core','Program','Halo','Theme','Contracts','Agent','API','Config','Tool','InternalLink'].map(name=>osRoot+'/'+name),
];
export function* list(dir,matching=localSource,excluded=simulatorPath){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const file=path.join(dir,entry.name);
  if(entry.isSymbolicLink()){
   if(file===excluded||ignored.has(entry.name))continue;
   throw Error('源码目录禁止符号链接：'+rel(file));
  }
  if(entry.isDirectory()&&file!==excluded&&!ignored.has(entry.name))yield* list(file,matching,excluded);
  else if(entry.isFile()&&matching.test(entry.name))yield file;
 }
}
export const projectFiles=(base=root)=>[...new Set(sources.flatMap(dir=>[...list(path.resolve(base,dir),localSource,path.resolve(base,simulator))]))];

export function sourceIdentity(inventory,base=root){
 // Read a frozen checkout with this process's algorithm, without executing it.
 const project=file=>path.resolve(base,file);
 const rel=file=>path.relative(base,file).replaceAll(path.sep,'/');
 const assets=projectFiles(base).filter(file=>!['中枢/AIDEBUG/map.html','中枢/AIDEBUG/replays.cjs'].includes(rel(file))&&!rel(file).startsWith(debug+'/')&&
  !/(?:_test\.go|[.-]test\.[cm]?js)$/i.test(file));
 assets.push(project('中枢/依赖/three.core.min.mjs'));
 // Program-owned portraits and icons are runtime inputs in their own right.
 // Include the Link product here exactly once, alongside other programs.
 for(const scope of [desktop+'/assets',...['Theme/official','Halo/official','Agent','Tool','Program'].map(name=>osRoot+'/'+name)])
  assets.push(...list(project(scope),runtimeAsset));
 // Windows Computer loads this source through Add-Type at runtime. Include
 // it with the host scripts so a partial native update invalidates old runs.
 assets.push(...list(project(desktop+'/src'),/\.cs$/i));
 const linkRoot=project(osRoot+'/Program/official/link');
 if(fs.existsSync(linkRoot)){
  assets.push(...list(path.join(linkRoot,'product/runtime'),/\.(?:exe|dll|pyd|zip|_pth|cmd)$/i),
   path.join(linkRoot,'aieyra-link.cmd'));
 }
 const fingerprint=files=>sha(files.map(file=>{
  const key=rel(file),digest=hash(file);
  // Generated graphs still contribute to the strict release fingerprint.
  if(inventory&&key!=='中枢/AIDEBUG/network.json'&&key!=='中枢/AIDEBUG/code-city.json')inventory[key]=digest;
  return key+' '+digest;
 }).sort().join('\n'));
 return {runtime:fingerprint(assets),scenario:fingerprint([...list(project(debug)),project('中枢/AIDEBUG/replays.cjs')])};
}

export const sameSources=(a,b)=>!!a&&!!b&&a.runtime===b.runtime&&a.scenario===b.scenario;


