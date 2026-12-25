# <AI-CHAIN v1>
# Map: CODEMAP.md
# Owner: Core/AGENTS.md | ring 0
# Chains: module-local; query impact before editing
# Regions: Get-SourceDigest
# Impact: python -B scripts/code-atlas.py show Core/build.ps1
# Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
# </AI-CHAIN>

#Requires -Version 7.0
[CmdletBinding()]
param(
    [string]$Version = '',
    [ValidateSet('research')][string]$Edition = 'research',
    [string]$Output = '',
    [switch]$Check,
    [switch]$Tests,
    [switch]$VerifyOnly,
    [switch]$SkipTests,
    [switch]$LiveTests,
    [switch]$Run,
    [switch]$Restart,
    [string]$CandidateManifest = ''
)

$ErrorActionPreference = 'Stop'
# Run the same checks against the shared code without replacing the installed EXE.
if ($VerifyOnly) {
    if ($Run -or $Restart -or $SkipTests) { throw '-VerifyOnly runs the full local tests without launching the application.' }
    $Check = $true
    $Tests = $true
}
$utf8 = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
if ($CandidateManifest) {
    $CandidateManifest = (Resolve-Path -LiteralPath $CandidateManifest -ErrorAction Stop).Path
}
function Assert-JointCandidate {
    if (!$CandidateManifest) { return }
    $check = node (Join-Path $root '中枢/AIDEBUG/hub.mjs') candidate verify $CandidateManifest $root
    if ($LASTEXITCODE -ne 0) { throw "联合候选与当前源码不一致，保留原构建。$check" }
}
$rootPrefix = $root.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
$desktop = Join-Path $root '核心/OS/Client/Desktop'
$engine = Join-Path $root '核心/OS/Core'
$target = './cmd/aieyra-os'
$editionId = if ([string]::IsNullOrWhiteSpace($Edition)) { 'research' } else { $Edition.Trim().ToLowerInvariant() }
$editionsDir = Join-Path $PSScriptRoot 'editions'
$modulesPath = Join-Path $editionsDir 'modules.json'
$recipePath = Join-Path $editionsDir "$editionId.json"
if (-not (Test-Path -LiteralPath $modulesPath) -or -not (Test-Path -LiteralPath $recipePath)) {
    throw "未知版本配方：$Edition"
}
$modulesRegistry = Get-Content -LiteralPath $modulesPath -Raw -Encoding UTF8 | ConvertFrom-Json
$recipe = Get-Content -LiteralPath $recipePath -Raw -Encoding UTF8 | ConvertFrom-Json
$moduleLookup = @{}
foreach ($mod in $modulesRegistry.modules) { $moduleLookup[$mod.id] = $mod }
$recipeModules = [Collections.Generic.List[string]]::new()
$recipeModuleSet = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($modId in $recipe.modules) {
    if (-not $moduleLookup.ContainsKey($modId)) { throw "版本 $editionId 引用了未登记模块：$modId" }
    if ($recipeModuleSet.Add($modId)) { $recipeModules.Add($modId) }
}
$recipeCaps = [Collections.Generic.List[string]]::new()
$recipeCapSet = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($modId in $recipeModules) {
    $mod = $moduleLookup[$modId]
    foreach ($req in $mod.requires) {
        if (-not $recipeModuleSet.Contains($req)) { throw "版本 $editionId 的模块 $modId 缺少依赖：$req" }
    }
    foreach ($capName in $mod.capabilities) {
        if ($recipeCapSet.Add($capName)) { $recipeCaps.Add($capName) }
    }
}
# Apply the same edition selection to both the source digest and the binary.
$programTags = @()
if (-not $recipeModuleSet.Contains('official-programs')) {
    $programTags = @('-tags=aieyra_no_official_programs')
}
if ($recipe.id -cne $editionId -or $recipe.output -cne '.') { throw '当前产品的配方或安装路径不符。' }
$Output = if ($Output) {
    $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
} else {
    [IO.Path]::GetFullPath((Join-Path (Join-Path $root $recipe.output) $recipe.exe))
}
if (-not $Output.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw "原地版本 $editionId 不能输出到工程外：$Output"
}
if (-not $Version) {
    $hostSource = Get-Content -LiteralPath (Join-Path $engine 'host/app.go') -Raw
    if ($hostSource -notmatch 'var Version = "([^"]+)"') { throw 'Cannot read host.Version.' }
    $Version = $Matches[1]
}
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a version in x.y.z form.' }

function Get-SourceDigest {
    # Go selects the source, embedded files and native objects for this build target.
    $listFormat = '{{if .Module}}{{ $dir := .Dir }}{{range .GoFiles}}{{print $dir}}/{{println .}}{{end}}{{range .CgoFiles}}{{print $dir}}/{{println .}}{{end}}{{range .CFiles}}{{print $dir}}/{{println .}}{{end}}{{range .CXXFiles}}{{print $dir}}/{{println .}}{{end}}{{range .MFiles}}{{print $dir}}/{{println .}}{{end}}{{range .HFiles}}{{print $dir}}/{{println .}}{{end}}{{range .FFiles}}{{print $dir}}/{{println .}}{{end}}{{range .SFiles}}{{print $dir}}/{{println .}}{{end}}{{range .SwigFiles}}{{print $dir}}/{{println .}}{{end}}{{range .SwigCXXFiles}}{{print $dir}}/{{println .}}{{end}}{{range .SysoFiles}}{{print $dir}}/{{println .}}{{end}}{{range .EmbedFiles}}{{print $dir}}/{{println .}}{{end}}{{with .Module}}{{if .GoMod}}{{println .GoMod}}{{end}}{{with .Replace}}{{if .GoMod}}{{println .GoMod}}{{end}}{{end}}{{end}}{{end}}'
    $sources = @(go list -mod=readonly -trimpath @programTags -deps -f $listFormat $target)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot list the OS build inputs.' }

    $paths = [Collections.Generic.SortedSet[string]]::new([StringComparer]::Ordinal)
    foreach ($source in $sources) {
        if ([string]::IsNullOrWhiteSpace($source)) { continue }
        $file = [IO.Path]::GetFullPath($source)
        if (-not $file.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) { continue }
        $relative = $file.Substring($rootPrefix.Length).Replace('\', '/')
        $null = $paths.Add($relative)
        if ([IO.Path]::GetFileName($file) -eq 'go.mod') {
            $sumPath = $relative.Substring(0, $relative.Length - 3) + 'sum'
            if ([IO.File]::Exists((Join-Path $root $sumPath))) { $null = $paths.Add($sumPath) }
        }
    }
    if ($paths.Count -eq 0) { throw 'The build has no local inputs.' }

    $hash = [Security.Cryptography.SHA256]::Create()
    try {
        $manifest = foreach ($relative in $paths) {
            $fileHash = (Get-FileHash -LiteralPath (Join-Path $root $relative) -Algorithm SHA256).Hash
            "$fileHash  $relative"
        }
        $bytes = $utf8.GetBytes($manifest -join [char]10)
        return [BitConverter]::ToString($hash.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
    } finally {
        $hash.Dispose()
    }
}

$linkBuildTicket = $null
$linkBuildResult = 'failed'
$linkBuildQueue = Join-Path $root '中枢/AIDEBUG/link-queue.mjs'
$priorGomaxprocs = $env:GOMAXPROCS
$priorGoFlags = $env:GOFLAGS
Push-Location -LiteralPath $PSScriptRoot
try {
    $env:GOMAXPROCS = '1'
    $env:GOFLAGS = '-p=1'
    if (-not (Get-Command go -ErrorAction SilentlyContinue)) { throw 'Go is required.' }
    if ($Check) {
        go vet -mod=readonly ./...
        if ($LASTEXITCODE -ne 0) { throw 'Core go vet failed.' }
    }
    if ($Tests -and -not $SkipTests) {
        go test -mod=readonly -count=1 ./...
        if ($LASTEXITCODE -ne 0) { throw 'Core assembly tests failed.' }
    }
    if ($Check -or ($Tests -and -not $SkipTests) -or $LiveTests) {
        Push-Location -LiteralPath $engine
        try {
            if ($Check) {
                go vet -mod=readonly ./...
                if ($LASTEXITCODE -ne 0) { throw 'Business Core go vet failed.' }
            }
            if ($Tests -and -not $SkipTests) {
                # More than a thousand cases share the Core package. Keep the
                # individual operation deadlines and bound the whole package separately.
                go test -mod=readonly -count=1 -timeout=30m ./...
                if ($LASTEXITCODE -ne 0) { throw 'Business Core tests failed.' }
            }
            if ($LiveTests) {
                go test -mod=readonly -count=1 -tags live ./ -run TestLive -timeout 600s
                if ($LASTEXITCODE -ne 0) { throw 'Live API tests failed.' }
            }
        } finally {
            Pop-Location
        }
    }
    if ($Check -or ($Tests -and -not $SkipTests)) {
        Push-Location -LiteralPath $desktop
        try {
            if ($Check) {
                node ./tools/check.cjs syntax
                if ($LASTEXITCODE -ne 0) { throw 'Desktop syntax check failed.' }
            }
            if ($Tests -and -not $SkipTests) {
                node ./tools/check.cjs test
                if ($LASTEXITCODE -ne 0) { throw 'Desktop tests failed.' }
            }
        } finally {
            Pop-Location
        }
    }

    if ($VerifyOnly) {
        Assert-JointCandidate
        Write-Host 'Assembly, business Core and desktop checks passed. Build outputs unchanged.'
        return
    }
    # The shared release and generated graphs must remain stable during a replay.
    $linkBuildTicket = node --disable-warning=ExperimentalWarning $linkBuildQueue build $PID
    if ($LASTEXITCODE -ne 0 -or $linkBuildTicket -notmatch '^[0-9a-f-]{36}$') {
        throw 'Cannot acquire the build queue.'
    }
    Assert-JointCandidate
    $resource = Join-Path $PSScriptRoot 'cmd/aieyra-os/resource_windows_amd64.syso'
    $resourceSource = Join-Path $PSScriptRoot 'cmd/aieyra-os/resource.rc'
    $resourceVersion = [regex]::Escape($Version)
    $resourceProduct = [regex]::Escape($recipe.product)
    $resourceExe = [regex]::Escape($recipe.exe)
    $resourceRaw = if (Test-Path -LiteralPath $resourceSource) { Get-Content -LiteralPath $resourceSource -Raw } else { '' }
    if (!(Test-Path -LiteralPath $resource) -or
        !$resourceRaw -or
        $resourceRaw -notmatch ('VALUE "ProductVersion", "' + $resourceVersion + '\\0"') -or
        $resourceRaw -notmatch ('VALUE "ProductName", "' + $resourceProduct + '\\0"') -or
        $resourceRaw -notmatch ('VALUE "OriginalFilename", "' + $resourceExe + '\\0"')) {
        & (Join-Path $PSScriptRoot 'tools/build-resources.ps1') -Version $Version -ProductName $recipe.product -ExecutableName $recipe.exe
    }

    $buildId = [Guid]::NewGuid().ToString('N')
    $outDir = Split-Path -Parent $Output
    $stageTool = Join-Path $PSScriptRoot 'tools/stage-edition.mjs'
    $networkBuilder = Join-Path $root '中枢/AIDEBUG/hub.mjs'
    $buildDir = $outDir
    node $stageTool $editionId sync-inplace
    if ($LASTEXITCODE -ne 0) { throw 'Cannot sync runtime manifests.' }
    node $networkBuilder build-network
    if ($LASTEXITCODE -ne 0) { throw 'Cannot assemble AIDEBUG network.' }
    $runtimeDigest = node $networkBuilder resource-digest
    if ($LASTEXITCODE -ne 0 -or $runtimeDigest -notmatch '^[a-f0-9]{64}$') { throw 'Cannot identify runtime resources.' }
    $sourceDigest = Get-SourceDigest
    $builtAt = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", [Globalization.CultureInfo]::InvariantCulture)
    $package = 'github.com/aieyra/aieyra-os/CORE/host'
    $linker = "-H=windowsgui -s -w -X $package.Version=$Version -X $package.BuildID=$buildId -X $package.SourceDigest=$sourceDigest -X $package.RuntimeDigest=$runtimeDigest -X $package.BuiltAt=$builtAt"

    $null = [IO.Directory]::CreateDirectory($buildDir)
    $targetExe = Join-Path $buildDir ([IO.Path]::GetFileName($Output))
    $temporary = Join-Path $buildDir ".aieyra-build-$buildId.exe"
    $receiptPath = "$targetExe.build.json"
    $receiptTemp = "$receiptPath.$buildId.tmp"
    try {
        go build -mod=readonly -trimpath @programTags -ldflags $linker -o $temporary $target
        if ($LASTEXITCODE -ne 0) { throw 'OS build failed.' }
        if ((Get-SourceDigest) -cne $sourceDigest) { throw 'OS source changed during compilation. Build again.' }
        Assert-JointCandidate
        $latestRuntime = node $networkBuilder resource-digest
        if ($LASTEXITCODE -ne 0 -or $latestRuntime -cne $runtimeDigest) { throw 'Desktop resources changed during compilation. Build again.' }
        # Stage the receipt before publishing. Hash the candidate, not a target another build can replace.
        $receipt = [ordered]@{
            runtime=$runtimeDigest
            binarySHA=(Get-FileHash -LiteralPath $temporary -Algorithm SHA256).Hash.ToLowerInvariant()
            build=[ordered]@{
                build_id=$buildId
                source_digest=$sourceDigest
                runtime_digest=$runtimeDigest
                built_at=$builtAt
                version=$Version
                edition=$editionId
                product=$recipe.product
                modules=@($recipeModules)
                capabilities=@($recipeCaps)
            }
        }
        if ($CandidateManifest) {
            $receipt.candidate = [IO.Path]::GetFileNameWithoutExtension($CandidateManifest)
        }
        [IO.File]::WriteAllText($receiptTemp, ($receipt | ConvertTo-Json -Compress -Depth 4), $utf8)
        try {
            # Verify receipt target is writable before swapping the executable so a locked receipt cannot leave mismatched binaries.
            if ([IO.File]::Exists($receiptPath)) {
                $probeStream = [IO.File]::Open($receiptPath, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
                $probeStream.Close()
            }
            # ReplaceFile can rename a running image to .exe~RF*.TMP.
            # A same-directory move replaces the launcher only when Windows permits it.
            [IO.File]::Move($temporary, $targetExe, $true)
            [IO.File]::Move($receiptTemp, $receiptPath, $true)
        } catch [IO.IOException], [UnauthorizedAccessException] {
            throw "Cannot publish $Output. Close any instance using this executable or receipt and try again. $($_.Exception.GetBaseException().Message)"
        }
    } finally {
        if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) }
        if ([IO.File]::Exists($receiptTemp)) { [IO.File]::Delete($receiptTemp) }
    }
    Write-Host "$Output ($Version)"
    Write-Host "build_id=$buildId source_digest=$sourceDigest built_at=$builtAt"
    if ($recipeCapSet.Contains('link.office') -and ([IO.Path]::GetFileName($Output) -ieq $recipe.exe)) {
        $linkExe = Join-Path $buildDir 'Aieyra Link.exe'
        $linkTemp = Join-Path $buildDir ".aieyra-link-build-$buildId.exe"
        try {
            go build -mod=readonly -trimpath -ldflags '-H=windowsgui -s -w' -o $linkTemp ./cmd/aieyra-link
            if ($LASTEXITCODE -ne 0) { throw 'Aieyra Link build failed.' }
            [IO.File]::Move($linkTemp, $linkExe, $true)
            Write-Host "$linkExe ($Version)"
        } catch [IO.IOException], [UnauthorizedAccessException] {
            throw "Cannot publish $linkExe. Close any instance using this executable and try again. $($_.Exception.GetBaseException().Message)"
        } finally {
            if ([IO.File]::Exists($linkTemp)) { [IO.File]::Delete($linkTemp) }
        }
    }
    $linkBuildResult = 'passed'
} finally {
    Pop-Location
    $env:GOMAXPROCS = $priorGomaxprocs
    $env:GOFLAGS = $priorGoFlags
    if ($linkBuildTicket -match '^[0-9a-f-]{36}$') {
        node --disable-warning=ExperimentalWarning $linkBuildQueue finish $linkBuildTicket $linkBuildResult
        if ($LASTEXITCODE -ne 0) { Write-Warning 'Link build queue did not confirm the release.' }
    }
}
if ($Restart) { & $Output -restart }
elseif ($Run) { & $Output }
