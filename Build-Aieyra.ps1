#requires -Version 7.0
<#
.SYNOPSIS
准备 Windows x64 桌面环境并构建两个启动器，完成后手动启动。
#>
[CmdletBinding()]
param(
    [string]$PythonZip,
    [string]$ElectronZip,
    [switch]$Offline
)
$ErrorActionPreference = 'Stop'
if (!(Get-Command go.exe -ErrorAction SilentlyContinue)) {
    throw '请先安装 Go 1.26.8 或更新的兼容工具链。'
}
if ($Offline) {
    # 只影响此次构建进程，缺少缓存时由 Go 报出具体模块。
    $previousProxy = $env:GOPROXY
    $env:GOPROXY = 'off'
}
try {
    & "$PSScriptRoot/Setup-Aieyra.ps1" @PSBoundParameters
    Push-Location -LiteralPath $PSScriptRoot
    try {
        & './中枢/Core/build.ps1'
        if ($LASTEXITCODE -ne 0) { throw '启动器构建失败。' }
        & node.exe './中枢/Core/tools/stage-edition.mjs' all check
        if ($LASTEXITCODE -ne 0) { throw '版本配方检查失败。' }
        foreach ($name in 'Aieyra OS.exe','Aieyra Link.exe') {
            if (!(Test-Path -LiteralPath $name -PathType Leaf)) { throw "未生成 $name" }
        }
        Write-Host '已构建完成。双击 Start-Aieyra-OS.cmd 进入桌面，或用 Start-Aieyra-Link.cmd 单独打开 Link。'
    } finally {
        Pop-Location
    }
} finally {
    if ($Offline) { $env:GOPROXY = $previousProxy }
}
