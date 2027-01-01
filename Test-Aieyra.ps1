#requires -Version 7.0
<#
.SYNOPSIS
构建后核对两个入口、Link 重开、中枢地图、核心装配与桌面行为。
.DESCRIPTION
-Extended 追加中枢、完整桌面测试和核心升级、兼容性测试。无需登录或提供模型密钥。
#>
[CmdletBinding()]
param([switch]$Extended)
$ErrorActionPreference = 'Stop'
& "$PSScriptRoot/Setup-Aieyra.ps1" -CheckOnly
& "$PSScriptRoot/中枢/Core/tools/with-worktree.ps1" $PSScriptRoot {
    param($project)
    Push-Location -LiteralPath $project
    try {
        & node.exe './中枢/Core/tools/check-development.mjs'
        if ($LASTEXITCODE) { throw '请先重新构建并检查以上启动错误。' }
        & go.exe -C '中枢/Core' test -mod=readonly -count=1 ./...
        if ($LASTEXITCODE) { throw 'Go 装配测试失败。' }

        & go.exe -C '核心/OS/API' test -mod=readonly -count=1 ./transport
        if ($LASTEXITCODE) { throw '公开版模型连接与安全规则测试失败。' }
        $tests = @(
            '核心/OS/Client/Desktop/test/model-safety.test.cjs'
            '核心/OS/scripts/workspace-connections.test.mjs'
            '核心/OS/scripts/link-growth-review.test.mjs'
        )
        if ($Extended) {
            $tests += @('中枢/AIDEBUG/*.test.mjs', '中枢/AIDEBUG/*.test.cjs', '中枢/UI/*.test.mjs')
        } else {
            $tests += '中枢/AIDEBUG/growth.test.mjs'
            $tests += '核心/OS/Client/Desktop/test/link-hot-reload-delivery.test.mjs'
            $tests += '核心/OS/Client/Desktop/test/community-growth-offline.test.cjs'
            $tests += '核心/OS/Client/Desktop/test/context-compact-feedback.test.cjs'
            $tests += @('desktop-tools','*update*','*contact*','link-*','growth*') | ForEach-Object {
                "核心/OS/Client/Desktop/test/$($_).test.cjs"
            }
        }
        & node.exe --test @tests
        if ($LASTEXITCODE) { throw '桌面或界面测试失败。' }
        if ($Extended) {
            & node.exe './核心/OS/Client/Desktop/tools/check.cjs' test
            if ($LASTEXITCODE) { throw '完整桌面测试失败。' }
            $runtime = './核心/OS/Program/official/link/product/runtime'
            foreach ($suite in @('./核心/OS/scripts/link-task-activity.test.py', "$runtime/coordination_core/test_jobs_refresh.py")) {
                & "$runtime/python/python.exe" -B -X utf8 $suite
                if ($LASTEXITCODE) { throw "Link 离线回归失败 $suite" }
            }
            $selection = '^Test(Official|CodexSub2|Sub2|ManagedUpdate|ManagedDesktop|ManagedPlan|ManagedFile|ManagedRecovery|LinkPublic|ManualCompact|HomeManualCompact|CompactionWindow|UpdateFreeze)'
            & go.exe -C '核心/OS/Core' test -mod=readonly -p 2 -count=1 -v -run $selection ./host ./extensionhost .
            if ($LASTEXITCODE) { throw '核心升级与兼容性测试失败。' }
        }
        Write-Host '开发检查通过。'
    } finally {
        Pop-Location
    }
}
