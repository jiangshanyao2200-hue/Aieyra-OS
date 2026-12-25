import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

export const digestPattern=/^[a-f0-9]{64}$/;
export const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export const samePath=(a,b)=>typeof a==='string'&&a!==''&&typeof b==='string'&&b!==''&&
 (process.platform==='win32'?path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase():path.resolve(a)===path.resolve(b));

export function validBuild(build){
 return typeof build?.build_id==='string'&&/^[a-f0-9]{32}$/.test(build.build_id)&&digestPattern.test(build.source_digest??'')&&
  (!Object.hasOwn(build,'runtime_digest')||digestPattern.test(build.runtime_digest??''))&&
  typeof build.built_at==='string'&&Number.isFinite(Date.parse(build.built_at));
}
export function sameBuild(a,b){
 return validBuild(a)&&validBuild(b)&&['build_id','source_digest','runtime_digest','built_at'].every(key=>(a[key]??null)===(b[key]??null));
}

// Hash a stable handle and check the path again after reading the sidecar.
// This catches a publisher swapping either member of the pair during inspection.
export function diskBuild(exe){
 const receiptPath=exe+'.build.json',source='disk-release-receipt';
 let binarySHA=null,receiptSHA=null,stat;
 const state=(state,code,detail,build=null)=>({state,code,detail,source,exe,receiptPath,binarySHA,receiptSHA,build});
 try{
  const fd=fs.openSync(exe,'r');
  try{
   const stamp=s=>[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':');
   stat=fs.fstatSync(fd,{bigint:true});
   if(!stat.isFile())return state('fail','invalid-executable','启动目标不是文件');
   binarySHA=hash(fd);
   let bytes,readError;
   try{bytes=fs.readFileSync(receiptPath);}
   catch(error){readError=error;}
   if(stamp(stat)!==stamp(fs.fstatSync(fd,{bigint:true}))||stamp(stat)!==stamp(fs.statSync(exe,{bigint:true})))
    return state('blocked','publish-in-progress','检查期间磁盘 EXE 已变更');
   if(readError?.code==='ENOENT')return state('unknown','receipt-missing','磁盘 EXE 缺少发布收据');
   if(readError)throw readError;
   receiptSHA=createHash('sha256').update(bytes).digest('hex');
   let receipt;
   try{receipt=JSON.parse(bytes);}
   catch{return state('fail','invalid-receipt','发布收据无法解析');}
   if(!validBuild(receipt?.build)||!digestPattern.test(receipt.binarySHA??'')||!digestPattern.test(receipt.runtime??''))
    return state('fail','invalid-receipt','发布收据缺少有效的构建身份或 SHA-256');
   if(receipt.binarySHA!==binarySHA)return state('fail','binary-mismatch','磁盘 EXE 与发布收据的 SHA-256 不同');
   if(receipt.build.runtime_digest&&receipt.build.runtime_digest!==receipt.runtime)
    return state('fail','receipt-resource-mismatch','收据中的发布资源指纹互相冲突');
   return state('pass','receipt-matches','发布收据与磁盘 EXE 的 SHA-256 一致',{
    ...receipt.build,runtime:receipt.runtime,resourceBasis:receipt.build.runtime_digest?'stamped-receipt':'legacy-receipt',
   });
  }finally{fs.closeSync(fd);}
 }catch(error){
  if(error.code==='ENOENT')return stat?state('blocked','publish-in-progress','检查期间磁盘 EXE 已变更'):state('fail','exe-missing','未找到磁盘 EXE');
  return state('blocked','disk-unreadable','磁盘构建不可读取（'+(error.code||error.name)+'）');
 }
}

export function resourceStatus(build,current,disk){
 const expected=digestPattern.test(build.runtime??'')?build.runtime:null;
 const state=!expected?'unknown':expected===current?'match':'mismatch';
 return {state,expected,current,basis:build.resourceBasis||null,
  detail:!expected?(disk?.detail||'没有可核对的磁盘构建资源指纹'):state==='mismatch'?'当前工作区资源与磁盘发布指纹不同':'当前工作区资源与磁盘发布指纹一致'};
}

const shortcutScript=String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$desktop=[Environment]::GetFolderPath('DesktopDirectory')
if (!$desktop) { throw 'No current desktop directory' }
$file=Join-Path $desktop 'Aieyra OS.lnk'
$row=[ordered]@{path=$file;exists=(Test-Path -LiteralPath $file -PathType Leaf)}
if ($row.exists) {
 $link=(New-Object -ComObject WScript.Shell).CreateShortcut($file)
 $row.target=$link.TargetPath
 $row.targetExists=!!($link.TargetPath -and (Test-Path -LiteralPath $link.TargetPath -PathType Leaf))
 $row.workingDirectory=$link.WorkingDirectory
 $row.hasArguments=![string]::IsNullOrWhiteSpace($link.Arguments)
}
$row | ConvertTo-Json -Compress
`;

export function shortcutStatus(link,expected){
 const row={...link,expected,source:'windows-desktop-shell-link'};
 if(!link.exists)return {...row,state:'unknown',code:'shortcut-missing',detail:'当前用户桌面没有 Aieyra OS.lnk'};
 if(!link.targetExists)return {...row,state:'fail',code:'shortcut-target-missing',detail:'桌面快捷方式的目标文件不存在'};
 if(!samePath(link.target,expected))return {...row,state:'fail',code:'shortcut-target-mismatch',detail:'桌面快捷方式指向另一份 EXE'};
 if(link.hasArguments)return {...row,state:'unknown',code:'shortcut-arguments',detail:'桌面快捷方式携带参数，启动行为待核对'};
 return {...row,state:'pass',code:'shortcut-resolved',detail:'桌面快捷方式解析到研发主 EXE'};
}

export async function desktopShortcut(expected){
 const unknown=(code,detail)=>({state:'blocked',code,detail,expected,source:'windows-desktop-shell-link'});
 if(process.platform!=='win32')return unknown('not-windows','当前宿主无法解析 Windows 桌面快捷方式');
 try{
  const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command',shortcutScript],
   {encoding:'utf8',windowsHide:true,timeout:8000});
  return shortcutStatus(JSON.parse(stdout),expected);
 }catch(error){return unknown('shortcut-unreadable','桌面快捷方式无法读取（'+(error.code||error.name)+'）');}
}

export function launchStatus(shortcut,disk,live,resources){
 const observed=live?.online&&live.build;
 const runtime=observed?.runtime_digest;
 const matchesWorkspace=runtime?runtime===resources.current:null;
 const matchesDisk=observed&&disk.build?
  ['build_id','source_digest','built_at'].some(key=>observed[key]!==disk.build[key])?false:
  !runtime&&disk.build.runtime_digest?null:sameBuild(observed,disk.build):null;
 const entry=live?.surfaces?.find(s=>s.visible&&s.entries?.workspace?.available)?.entries.workspace;
 const canvas=entry?.canvas;
 const canvasPass=canvas&&(canvas.active?canvas.visible&&canvas.hit:!canvas.visible);
 const workspace=entry?{...entry,state:entry.visible&&entry.adjacent&&entry.hit&&entry.label==='Workspace'&&canvasPass?'pass':'fail'}:
  {state:'unknown',detail:'现场没有可读取的顶栏 Workspace 证据'};
 return {shortcut,disk,resources,online:{state:matchesDisk===false||matchesWorkspace===false?'fail':live.state,observedAt:live.observedAt??null,matchesDisk,matchesWorkspace,
  source:live.source,pid:live.pid??null,corePid:live.identity?.corePid??null,build:observed||null,reason:live.reason??null,
  capabilities:live.identity?.capabilities??[],coreCapabilities:live.identity?.coreCapabilities??[],
  windows:live.surfaces?.map(({page,view,visible,crashed,loading,bounds})=>({page,view,visible,crashed,loading,bounds}))??[],findings:live.findings??[]},
  workspace:{...workspace,source:'running-window-dom',pid:live.pid??null,buildId:observed?.build_id??null}};
}
