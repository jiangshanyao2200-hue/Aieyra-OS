@echo off
setlocal
if not exist "%~dp0Aieyra OS.exe" (
    echo Run Build-Aieyra.cmd first to build Aieyra OS.
    exit /b 1
)
for /f "tokens=2 delims=:" %%C in ('chcp') do set "ROOT_CODEPAGE=%%C"
chcp 65001 >nul
start "" "%~dp0Aieyra OS.exe" %*
set "LAUNCH_CODE=%ERRORLEVEL%"
if defined ROOT_CODEPAGE chcp %ROOT_CODEPAGE% >nul
exit /b %LAUNCH_CODE%
