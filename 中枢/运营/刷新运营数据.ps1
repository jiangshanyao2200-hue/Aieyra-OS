param([switch]$Watch, [string]$Collector = $env:AIEYRA_OPERATIONS_COLLECTOR)
$ErrorActionPreference = 'Stop'
if (!$Collector -or ![IO.Path]::IsPathFullyQualified($Collector) -or
    [IO.Path]::GetExtension($Collector) -ne '.py' -or !(Test-Path -LiteralPath $Collector -PathType Leaf)) {
    throw '请通过 -Collector 提供自己管理的 Python 采集脚本绝对路径。'
}
$tool = (Resolve-Path -LiteralPath $Collector).ProviderPath
do {
    & python.exe -B -X utf8 $tool
    if ($LASTEXITCODE -ne 0) { throw '采集失败，请检查采集脚本的本地配置。' }
    if ($Watch) { Start-Sleep -Seconds 900 }
} while ($Watch)
