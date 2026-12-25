#requires -Version 7.0
<#
.SYNOPSIS
为 Windows x64 源码树安装桌面依赖、Electron 和 Link 的嵌入式 Python。
.DESCRIPTION
在仓库根目录运行 pwsh -NoProfile -File ./Setup-Aieyra.ps1。
-CheckOnly 只检查现有依赖。-Offline 禁止下载，首次安装还需要已填充的 npm 缓存。
离线包可分别通过 -PythonZip 和 -ElectronZip 指定，校验与联网安装相同。
脚本不生成启动器、启动桌面或修改系统 Python。
#>
[CmdletBinding(DefaultParameterSetName = 'Install')]
param(
    [Parameter(ParameterSetName = 'Install')][string]$PythonZip,
    [Parameter(ParameterSetName = 'Install')][string]$ElectronZip,
    [Parameter(ParameterSetName = 'Install')][switch]$Offline,
    [Parameter(ParameterSetName = 'Check', Mandatory)][switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (!$IsWindows -or [Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64') {
    throw '需要 Windows x64。'
}
if (!(Get-Command node.exe -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw '请先安装 Node.js 24 x64 和 npm。'
}
& node.exe -e "if(process.arch!=='x64' || !process.versions.node.startsWith('24.')) process.exit(1)"
if ($LASTEXITCODE) { throw '请使用 Node.js 24 x64。' }

$desktop = Join-Path $PSScriptRoot '核心/OS/Client/Desktop'
$modules = Join-Path $desktop 'node_modules'
$python = Join-Path $PSScriptRoot '核心/OS/Program/official/link/product/runtime/python'
$pth = Join-Path $python 'python313._pth'
$pythonExe = Join-Path $python 'python.exe'
$version = (Get-Content -LiteralPath "$desktop/package.json" -Raw | ConvertFrom-Json).devDependencies.electron
if ($version -ne '44.4.5') { throw '请先核对桌面 Electron 版本及对应校验值。' }
if (!(Test-Path -LiteralPath $pth -PathType Leaf)) { throw "缺少 Link 的路径配置 $pth" }

# 取自 Python 官方发布页对应的 .zip.sigstore 和锁文件固定的 electron/checksums.json。
$pyUrl = 'https://www.python.org/ftp/python/3.13.11/python-3.13.11-embed-amd64.zip'
$pyHash = '1ec066fb61ba5e8c73e29e048cd07c26850f74585e3a116005135b31b8004890'
$elUrl = "https://github.com/electron/electron/releases/download/v$version/electron-v$version-win32-x64.zip"
$elHash = '11c395820a5aaa8ebcc0686b476d0ac98a730274ebfbdc8cf5538a7c2815cb5d'

function Get-AieyraArchive([string]$Local, [string]$Url, [string]$Hash, [string]$Option) {
    if ($Local) {
        $file = (Resolve-Path -LiteralPath $Local).ProviderPath
    } else {
        if ($Offline) { throw "离线安装需要 $Option 指定本地文件。原始地址 $Url" }
        $file = Join-Path $stage ([IO.Path]::GetFileName($Url))
        Write-Host "下载 $Url"
        Invoke-WebRequest -Uri $Url -OutFile $file -TimeoutSec 300
    }
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $Hash) {
        throw "SHA-256 校验失败，请重新获取 $Url"
    }
    return $file
}

function Test-AieyraPython {
    if (!(Test-Path -LiteralPath $pythonExe -PathType Leaf)) { return $false }
    $probe = @'
import sys, sqlite3, ssl, struct, importlib.util
assert sys.version_info[:3] == (3, 13, 11) and struct.calcsize('P') == 8
assert importlib.util.find_spec('coordination_core') and importlib.util.find_spec('agent_protocol')
'@
    & $pythonExe -I -B -c $probe
    return $LASTEXITCODE -eq 0
}

function Assert-AieyraDesktop([string]$Directory) {
    Push-Location -LiteralPath $Directory
    try {
        $exe = Get-Item -LiteralPath 'node_modules/electron/dist/electron.exe'
        $entry = Get-Content -LiteralPath 'node_modules/electron/path.txt' -Raw
        if ($exe.VersionInfo.ProductVersion -ne $version -or $entry -cne 'electron.exe') {
            throw "Electron 版本或入口异常，需要 $version Windows x64。"
        }
        & npm.cmd ls --depth=0 --include=dev --offline
        if ($LASTEXITCODE) { throw '桌面依赖不完整。' }
        & node.exe -e "for (const k of ['react','react-dom','ssh2','socks','vite']) require(k)"
        if ($LASTEXITCODE) { throw '桌面模块无法加载。' }
    } finally { Pop-Location }
}

$stage = Join-Path $PSScriptRoot ('.cache/setup-' + [guid]::NewGuid().ToString('N'))
$created = $false
try {
    if (!$CheckOnly) {
        New-Item -ItemType Directory -Path $stage | Out-Null
        $created = $true
        $needPython = !(Test-AieyraPython)
        $needModules = !(Test-Path -LiteralPath $modules)
        $needElectron = !(Test-Path -LiteralPath "$modules/electron/dist")
        if ($needPython -or $PythonZip) {
            $pyFile = Get-AieyraArchive $PythonZip $pyUrl $pyHash '-PythonZip'
        }
        if ($needElectron -or $ElectronZip) {
            $elFile = Get-AieyraArchive $ElectronZip $elUrl $elHash '-ElectronZip'
        }
        # npm ci 会清空目标目录。只在新建目录安装，保留原有 node_modules。
        $installRoot = $desktop
        if ($needModules) {
            $installRoot = $stage
            Copy-Item -LiteralPath "$desktop/package.json","$desktop/package-lock.json" -Destination $stage
            Push-Location -LiteralPath $stage
            try {
                # ssh2 可用纯 JS 实现。跳过本机 C++ 扩展编译，Electron 单独安装。
                $flags = @('ci','--include=dev','--include=optional','--no-audit','--no-fund','--ignore-scripts')
                if ($Offline) { $flags += '--offline' }
                & npm.cmd @flags
                if ($LASTEXITCODE) { throw 'npm ci 失败。离线模式需要已填充的 npm 缓存。' }
            } finally { Pop-Location }
        }
        if ($needElectron) {
            $electron = Join-Path $installRoot 'node_modules/electron'
            if (!(Test-Path -LiteralPath "$electron/package.json" -PathType Leaf)) {
                throw "已有 node_modules 缺少 Electron。请备份并移出 $modules 后重试。"
            }
            $package = Get-Content -LiteralPath "$electron/package.json" -Raw | ConvertFrom-Json
            if ($package.version -ne $version) { throw '本地 Electron 包版本不匹配。' }
            # 44.4.5 的 Windows 发行包解压到 dist，入口与官方 install.js 保持一致。
            $dist = Join-Path $stage 'electron-dist'
            [IO.Compression.ZipFile]::ExtractToDirectory($elFile, $dist)
            [IO.Directory]::Move($dist, (Join-Path $electron 'dist'))
            [IO.File]::WriteAllText((Join-Path $electron 'path.txt'), 'electron.exe')
        }
        if ($needModules) {
            Assert-AieyraDesktop $stage
            [IO.Directory]::Move((Join-Path $stage 'node_modules'), $modules)
        }
        if ($needPython) {
            $unpacked = Join-Path $stage 'python'
            [IO.Compression.ZipFile]::ExtractToDirectory($pyFile, $unpacked)
            # 保留仓库的路径配置与所有额外文件，冲突时先停止。
            $missing = foreach ($file in Get-ChildItem -LiteralPath $unpacked -File) {
                if ($file.Name -eq 'python313._pth') { continue }
                $target = Join-Path $python $file.Name
                if (!(Test-Path -LiteralPath $target)) {
                    $file
                } elseif ((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) {
                    throw "已有不同版本的文件，请先备份并移出后重试 $target"
                }
            }
            foreach ($file in $missing) { [IO.File]::Move($file.FullName, (Join-Path $python $file.Name)) }
        }
    }
    Assert-AieyraDesktop $desktop
    & node.exe "$desktop/tools/check.cjs" runtime
    if ($LASTEXITCODE) { throw '桌面入口检查失败。' }
    if (!(Test-AieyraPython)) { throw '请检查 Link Python 3.13.11 x64 运行库和 python313._pth。' }
    Write-Host 'Link Python 3.13.11 x64 与办公室模块已就绪。'
} finally {
    if ($created -and (Test-Path -LiteralPath $stage)) {
        Remove-Item -LiteralPath $stage -Force -Recurse
    }
}
