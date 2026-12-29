# Run from the existing terminal. No CMD, interactive prompts or desktop launch.
# Example: & ./中枢/AIDEBUG/quiet.ps1 { node ./中枢/AIDEBUG/hub.mjs home-reset }
[CmdletBinding()]
param([Parameter(Mandatory, Position=0)][scriptblock] $Task)
$ErrorActionPreference = 'Stop'
$pwsh = Join-Path $env:ProgramFiles 'PowerShell\7\pwsh.exe'
if (!(Test-Path -LiteralPath $pwsh)) { throw 'PowerShell 7 is required.' }
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$setup = @'
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$OutputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$env:GOMAXPROCS = '1'
$env:GOFLAGS = '-p=1'
Add-Type -Namespace Aieyra -Name ConsoleCheck -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("kernel32.dll")]
public static extern System.IntPtr GetConsoleWindow();
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool IsWindowVisible(System.IntPtr hWnd);
"@
$consoleHandle = [Aieyra.ConsoleCheck]::GetConsoleWindow()
if ([Aieyra.ConsoleCheck]::IsWindowVisible($consoleHandle)) {
    throw 'A visible console was detected. Test cancelled.'
}
'@
$code = $setup + [Environment]::NewLine + $Task.ToString() + [Environment]::NewLine + 'if ($null -ne $LASTEXITCODE) {exit $LASTEXITCODE}'
$encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($code))
$prefix = Join-Path ([IO.Path]::GetTempPath()) ('aieyra-check-' + [guid]::NewGuid().ToString('N'))
$stdout = "$prefix.out"
$stderr = "$prefix.err"
$rc = 1
try {
    $child = Start-Process -FilePath $pwsh -WorkingDirectory $root -WindowStyle Hidden `
        -ArgumentList @('-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-OutputFormat', 'Text', '-EncodedCommand', $encoded) `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    # Start-Process -Wait also waits for descendants, including a Link service
    # or desktop that intentionally survives a successful handoff. The task
    # shell owns the exit code and waits for its foreground commands itself.
    $child.WaitForExit()
    if ($null -eq $child.ExitCode) { throw 'Missing test exit code.' }
    $rc = $child.ExitCode
    [Console]::Out.Write([IO.File]::ReadAllText($stdout))
    [Console]::Error.Write([IO.File]::ReadAllText($stderr))
} finally {
    if ($child) { $child.Dispose() }
    Remove-Item -LiteralPath $stdout,$stderr -Force -ErrorAction SilentlyContinue
}
exit $rc
