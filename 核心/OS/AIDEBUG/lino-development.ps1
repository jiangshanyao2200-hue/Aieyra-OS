#Requires -Version 7.0
# AI-CHAIN: link.canvas -> desktop.ipc | Isolated program and Link search checks. | link | link.development
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Exe,
    [switch]$Matrix,
    [switch]$Full
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../..')).Path
$candidate = (Resolve-Path -LiteralPath $Exe).Path
$evidence = Join-Path ([IO.Path]::GetTempPath()) ("aieyra-lino-" + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($evidence)
Write-Host "Lino · $evidence"
function Invoke-LinoCheck([string]$Command, [string[]]$Arguments) {
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Lino 检查失败 $Command $($Arguments -join ' ')，证据保留在 $evidence" }
}
$previous = @{}
foreach ($name in 'GOMAXPROCS','GOFLAGS','AIEYRA_LINO_NATIVE','AIEYRA_LINO_MATRIX','AIEYRA_LINO_WIRE','AIEYRA_LINO_SEARCH_REPLAY','AIEYRA_AIDEBUG_OUTPUT') {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name)
}
Push-Location -LiteralPath $root
try {
    $env:GOMAXPROCS = '1'
    $env:GOFLAGS = '-p=1'
    $env:AIEYRA_LINO_NATIVE = '1'
    $env:AIEYRA_LINO_MATRIX = if ($Matrix) { '1' } else { '0' }
    $env:AIEYRA_LINO_WIRE = Join-Path $evidence 'wire'
    [void][IO.Directory]::CreateDirectory($env:AIEYRA_LINO_WIRE)
    Set-Location -LiteralPath '核心/OS'
    foreach ($case in 'link-archive-test.py','link-join.test.py','link-board-test.py') {
        Invoke-LinoCheck './Program/official/link/product/runtime/python/python.exe' @('-B','-X','utf8',"AIDEBUG/ui-probe/$case")
    }
    Invoke-LinoCheck node @('--test','Client/Desktop/test/link-lino.test.cjs','Client/Desktop/test/link-observation.test.cjs')
    Set-Location -LiteralPath Core
    Invoke-LinoCheck go @('test','.', '-count=1','-run','^Test(Lino|SeraSingleDeveloperUpgrade|SeraPortableSettingsHost|PortableManualProjection|PortableOuterCalls|PortableLiveDirectory|DynamicPromptTailDoesNotRewriteStablePrefix)','-v')
    Set-Location -LiteralPath $root
    $env:AIEYRA_AIDEBUG_OUTPUT = Join-Path $evidence 'desktop'
    $env:AIEYRA_LINO_SEARCH_REPLAY = '1'
    Invoke-LinoCheck python @('-B','-X','utf8','./核心/OS/AIDEBUG/settings-controls/launch.py','--part','lino','--exe',$candidate)
    $record = Get-Content -LiteralPath (Join-Path $env:AIEYRA_AIDEBUG_OUTPUT 'observation.json') -Encoding utf8 -Raw | ConvertFrom-Json
    if (!$record.passed -or !$record.report.sameSession -or $record.report.queries -ne 2 -or $record.report.tools.Count -ne 8) {
        throw "Lino 现场回执不完整，见 $evidence"
    }
    if ($Full) {
        Invoke-LinoCheck node @('./中枢/AIDEBUG/hub.mjs','replay','link','--isolated','--exe',$candidate,'--out',(Join-Path $evidence 'link'))
    }
    Write-Host "Lino 通过 · 证据 $evidence"
} finally {
    Pop-Location
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name,$previous[$name]) }
}
