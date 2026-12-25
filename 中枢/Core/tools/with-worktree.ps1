#requires -Version 7.0
param([Parameter(Mandatory)][string]$Root, [Parameter(Mandatory)][scriptblock]$Run)
$ErrorActionPreference = 'Stop'
function Invoke-AieyraWorktree([string]$Project) {
    $priorToolchain = $env:GOTOOLCHAIN
    try {
        # go version 也会在缓存仅剩 bin 时报告成功。仅自动模式可改用已缓存的兼容版本。
        $info = & go.exe -C "$Project/中枢/Core" env -json GOROOT GOMODCACHE
        if ($LASTEXITCODE) { throw '无法选择 Go 工具链，请检查 go.mod 所需版本和模块下载设置。' }
        $info = $info | ConvertFrom-Json
        if (!(Test-Path -LiteralPath (Join-Path $info.GOROOT 'src/runtime/runtime.go') -PathType Leaf)) {
            $cache = Join-Path $info.GOMODCACHE 'golang.org/toolchain@v0.0.1-go1.26.12.windows-amd64'
            $mode = & go.exe -C "$Project" env GOTOOLCHAIN
            if ($LASTEXITCODE -eq 0 -and $mode -eq 'auto' -and
                (Test-Path -LiteralPath "$cache/src/runtime/runtime.go" -PathType Leaf) -and
                (Test-Path -LiteralPath "$cache/bin/go.exe" -PathType Leaf)) {
                Write-Warning '默认 Go 工具链缺少标准库。本次使用已缓存的 Go 1.26.12。'
                $env:GOTOOLCHAIN = 'go1.26.12'
            } else {
                throw '当前 Go 工具链缺少标准库。请安装完整的 Windows x64 Go 工具链，或通过 GOTOOLCHAIN 指定兼容版本。'
            }
        }
        & $Run $Project
    } finally {
        $env:GOTOOLCHAIN = $priorToolchain
    }
}

if (!$Root.Contains('[')) {
    Invoke-AieyraWorktree $Root
    return
}

# Go 将 //go:embed 的绝对路径解释为 glob。在本机临时目录提供无方括号的入口。
# 源码、Git 工作树、编译结果均留在原位置。只释放本次创建的联接。
$parent = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
if ($parent.Contains('[')) { throw 'Go 无法处理同时含有左方括号的工程路径和临时目录，请将工程放在普通目录中。' }
$entry = Join-Path $parent ('aieyra-build-' + [guid]::NewGuid().ToString('N'))
$oldOptions = $env:NODE_OPTIONS
$created = $false
try {
    $null = New-Item -ItemType Junction -Path $entry -Target $Root
    $created = $true
    $env:NODE_OPTIONS = "$oldOptions --preserve-symlinks --preserve-symlinks-main".Trim()
    Invoke-AieyraWorktree $entry
} finally {
    $env:NODE_OPTIONS = $oldOptions
    if ($created) {
        $link = Get-Item -LiteralPath $entry -Force
        if ($link.LinkType -eq 'Junction' -and $link.Target -eq $Root) {
            [IO.Directory]::Delete($entry, $false)
        } else {
            Write-Warning '临时联接指向已更改，已保留现场。'
        }
    }
}
