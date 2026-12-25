@echo off
setlocal
for /f "tokens=2 delims=:" %%C in ('chcp') do set "ROOT_CODEPAGE=%%C"
chcp 65001 >nul
start "" "%~dp0..\Aieyra OS.exe" -module hub %*
set "LAUNCH_CODE=%ERRORLEVEL%"
if defined ROOT_CODEPAGE chcp %ROOT_CODEPAGE% >nul
exit /b %LAUNCH_CODE%
