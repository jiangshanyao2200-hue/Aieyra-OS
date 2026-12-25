#requires -Version 7.0
<#
.SYNOPSIS
在独立样本中验证安装、重跑、校验失败与已有文件冲突。需要两份官方压缩包及已填充的 npm 缓存。
.EXAMPLE
pwsh -NoProfile -File ./Test-AieyraSetup.ps1 -PythonZip ./python-3.13.11-embed-amd64.zip -ElectronZip ./electron-v44.4.5-win32-x64.zip
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$PythonZip,
    [Parameter(Mandatory)][string]$ElectronZip
)
$ErrorActionPreference = 'Stop'
$sample = Join-Path $PSScriptRoot ('.cache/setup-test-' + [guid]::NewGuid().ToString('N'))
$setup = Join-Path $sample 'Setup-Aieyra.ps1'
$desktop = '核心/OS/Client/Desktop'
$link = '核心/OS/Program/official/link/product'
$python = Join-Path $sample "$link/runtime/python"
$pth = Join-Path $python 'python313._pth'
$bad = Join-Path $sample 'invalid.zip'

function Assert-AieyraFailure([string]$Expected, [hashtable]$Options) {
    try { & $setup -Offline @Options }
    catch {
        if (!$_.Exception.Message.Contains($Expected)) { throw }
        return
    }
    throw "未按预期拒绝安装，预期信息包含 $Expected"
}

New-Item -ItemType Directory -Path $sample | Out-Null
try {
    # 只复制检查实际用到的公开入口，避免将开发者配置带入测试。
    foreach ($path in @(
        'Setup-Aieyra.ps1', "$desktop/package.json", "$desktop/package-lock.json",
        "$desktop/tools/check.cjs", "$desktop/host/main.cjs", "$desktop/ui/index.html",
        '核心/OS/Program/code/code.mjs', '核心/OS/Program/workspace/workspace.mjs',
        "$link/runtime/python/python313._pth", "$link/runtime/coordination_core/__init__.py",
        "$link/office/service/agent_protocol.py"
    )) {
        $dest = Join-Path $sample $path
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest)) | Out-Null
        [IO.File]::Copy((Join-Path $PSScriptRoot $path), $dest)
    }
    $original = (Get-FileHash -LiteralPath $pth).Hash
    [IO.File]::WriteAllText($bad, 'invalid archive')
    Assert-AieyraFailure '-PythonZip' @{}
    Assert-AieyraFailure 'SHA-256' @{ PythonZip = $bad }
    Assert-AieyraFailure 'SHA-256' @{ PythonZip = $PythonZip; ElectronZip = $bad }
    $conflict = Join-Path $python 'LICENSE.txt'
    [IO.File]::WriteAllText($conflict, 'existing')
    Assert-AieyraFailure 'LICENSE.txt' @{ PythonZip = $PythonZip; ElectronZip = $ElectronZip }
    if ([IO.File]::ReadAllText($conflict) -ne 'existing') { throw '原文件被覆盖。' }
    [IO.File]::Move($conflict, (Join-Path $python 'local.txt'))
    & $setup -Offline -PythonZip $PythonZip -ElectronZip $ElectronZip
    & $setup -Offline
    & $setup -CheckOnly
    if ((Get-FileHash -LiteralPath $pth).Hash -ne $original) { throw '路径配置发生了变化。' }
    if ([IO.File]::ReadAllText((Join-Path $python 'local.txt')) -ne 'existing') { throw '额外文件发生了变化。' }
    Write-Host '安装回归测试通过。'
} finally {
    Remove-Item -LiteralPath $sample -Recurse -Force
}
