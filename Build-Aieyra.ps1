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
$options = @{} + $PSBoundParameters
try {
    & "$PSScriptRoot/中枢/Core/tools/with-worktree.ps1" $PSScriptRoot {
        param($project)
        Write-Host '正在检查两个启动器所需的 Go 工具链与模块…'
        # 在模块目录选用 go.mod 要求的工具链，先确认两个入口的依赖可读。
        Push-Location -LiteralPath "$project/中枢/Core"
        try {
            $target = & go.exe env GOOS GOARCH
            if ($LASTEXITCODE) { throw '无法加载 Go 工具链。请安装 Go 1.26.8 或更新的兼容版本，或检查工具链下载是否可用。' }
            if (($target -join '/') -ne 'windows/amd64') { throw '请检查 Go 目标平台，构建需要 windows/amd64。' }
            & go.exe list -mod=readonly -deps ./cmd/aieyra-os ./cmd/aieyra-link | Out-Null
            if ($LASTEXITCODE) { throw 'Go 依赖检查失败。请检查上方错误、Go 版本和 GOPROXY。离线构建需预先缓存工具链和依赖。' }
        } finally {
            Pop-Location
        }

        & "$project/Setup-Aieyra.ps1" @options
        Push-Location -LiteralPath $project
        try {
            Write-Host '正在构建 Aieyra OS 和 Link，并生成中枢工程地图…'
            & './中枢/Core/build.ps1'
            if ($LASTEXITCODE -ne 0) { throw '启动器构建失败。' }
            & node.exe './中枢/Core/tools/stage-edition.mjs' all check | Out-Null
            if ($LASTEXITCODE -ne 0) { throw '版本配方检查失败。' }
            foreach ($name in 'Aieyra OS.exe','Aieyra Link.exe') {
                if (!(Test-Path -LiteralPath $name -PathType Leaf)) { throw "未生成 $name" }
            }
        } finally {
            Pop-Location
        }
    }
    Write-Host '已构建完成。双击 Start-Aieyra-OS.cmd 进入桌面，或用 Start-Aieyra-Link.cmd 单独打开 Link。'
} finally {
    if ($Offline) { $env:GOPROXY = $previousProxy }
}
