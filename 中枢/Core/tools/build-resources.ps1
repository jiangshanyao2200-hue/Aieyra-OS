# <AI-CHAIN v1>
# Map: CODEMAP.md
# Owner: Core/AGENTS.md | ring 0
# Chains: module-local; query impact before editing
# Regions: module initialization / declarations
# Impact: python -B scripts/code-atlas.py show Core/tools/build-resources.ps1
# Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
# </AI-CHAIN>

param([string]$Version='0.1.6', [string]$OutputDir='', [string]$ProductName='', [string]$ExecutableName='', [switch]$LinkOnly)
$ErrorActionPreference='Stop'
$core=Split-Path -Parent $PSScriptRoot
$project=Split-Path -Parent (Split-Path -Parent $core)
$out=if($OutputDir){[IO.Path]::GetFullPath($OutputDir)}else{Join-Path ([IO.Path]::GetTempPath()) ("aieyra-res-"+[Guid]::NewGuid().ToString('N'))}
$rc=Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\rc.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $rc) {
 $compiler=Get-Command rc.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
 if ($compiler) { $rc=Get-Item -LiteralPath $compiler.Source }
}
$cvt=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\cvtres.exe'
if (-not (Test-Path $cvt)) { throw '图标构建需要 .NET cvtres.exe。' }
New-Item -ItemType Directory -Force $out | Out-Null
$versionParts=($Version -split '\.')
if ($versionParts.Count -ne 3 -or $Version -notmatch '^\d+\.\d+\.\d+$') { throw '版本号应为 x.y.z。' }
foreach ($vp in $versionParts) {
 if ([int64]$vp -lt 0 -or [int64]$vp -gt 65535) { throw "版本号分段超出 0..65535：$Version" }
}
$quad=($versionParts -join ',')+',0'
foreach ($kind in @('os','config','cli','link') | Where-Object { (!$LinkOnly -or $_ -eq 'link') -and (Test-Path -LiteralPath (Join-Path $core "cmd\aieyra-$_\main.go")) }) {
 $package=Join-Path $core "cmd\aieyra-$kind"
 $defaultName=if ($kind -eq 'os') { 'Aieyra OS' } elseif ($kind -eq 'link') { 'Aieyra Link' } elseif ($kind -eq 'cli') { 'Aieyra CLI' } else { 'Aieyra Config' }
 $name=if ($kind -eq 'os' -and $ProductName) { $ProductName } else { $defaultName }
 $origName=if ($kind -eq 'os' -and $ExecutableName) { $ExecutableName } else { "$name.exe" }
 if ($name -match '[\x00-\x1f"\\]' -or $origName -match '[\x00-\x1f"\\]') { throw '产品名或可执行文件名包含非法字符。' }
 $icon=if ($kind -eq 'cli') { 'os' } else { $kind }
 $source=@"
#pragma code_page(65001)
1 ICON "$kind.ico"
1 VERSIONINFO
 FILEVERSION $quad
 PRODUCTVERSION $quad
 FILEOS 0x40004
 FILETYPE 0x1
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "040904b0"
  BEGIN
   VALUE "FileDescription", "$name\0"
   VALUE "FileVersion", "$Version\0"
   VALUE "ProductName", "$name\0"
   VALUE "ProductVersion", "$Version\0"
   VALUE "OriginalFilename", "$origName\0"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
  VALUE "Translation", 0x409, 1200
 END
END
"@
 $sourcePath=Join-Path $out "$kind.rc"
 [IO.File]::WriteAllText($sourcePath,$source,[Text.UTF8Encoding]::new($false))
 $res=Join-Path $out "$kind.res"
 Push-Location -LiteralPath $out
 try {
  if ($rc) {
   # Keep the RC input and relative icon name together, including on Unicode worktrees.
   [IO.File]::Copy((Join-Path $project "核心/OS/Client/Desktop/assets/$icon.ico"),(Join-Path $out "$kind.ico"),$true)
   & $rc.FullName /nologo /fo $res $sourcePath
  } else {
   node (Join-Path $PSScriptRoot 'windows-resources.mjs') (Join-Path $project "核心/OS/Client/Desktop/assets/$icon.ico") $res $name $origName $Version
  }
  if ($LASTEXITCODE -ne 0) { throw "编译 $kind 图标失败。" }
  & $cvt /nologo /machine:x64 "/out:$out\$kind.syso" $res
  if ($LASTEXITCODE -ne 0) { throw "转换 $kind 图标资源失败。" }
  # cvtres 的 @comp.id 是编译器元数据，Go 的 COFF 读取器只接受 @feat.00
  # 这一绝对符号。把 @comp.id 标为标准 DEBUG 符号，不改任何资源或重定位。
  $object=Join-Path $out "$kind.syso"
  $bytes=[IO.File]::ReadAllBytes($object)
  $symbolOffset=[BitConverter]::ToUInt32($bytes,8)
  $symbolCount=[BitConverter]::ToUInt32($bytes,12)
  for ($i=0; $i -lt $symbolCount;) {
   $at=$symbolOffset+18*$i
   $symbolName=[Text.Encoding]::ASCII.GetString($bytes,$at,8)
   if ($symbolName -eq '@comp.id' -and [BitConverter]::ToInt16($bytes,$at+12) -eq -1) {
    $bytes[$at+12]=254; $bytes[$at+13]=255
   }
   $i+=1+$bytes[$at+17]
  }
  [IO.File]::WriteAllBytes((Join-Path $package 'resource_windows_amd64.syso'),$bytes)
 } finally { Pop-Location }
}
