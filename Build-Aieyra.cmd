@echo off
setlocal
where pwsh.exe >nul 2>&1
if errorlevel 1 (
    echo PowerShell 7 is required. See README.md.
    pause
    exit /b 1
)
pwsh.exe -NoProfile -File "%~dp0Build-Aieyra.ps1"
set "BUILD_CODE=%ERRORLEVEL%"
pause
exit /b %BUILD_CODE%
