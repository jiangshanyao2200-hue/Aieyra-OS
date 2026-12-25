@echo off
setlocal
for /f "tokens=2 delims=:" %%C in ('chcp') do set "ROOT_CODEPAGE=%%C"
chcp 65001 >nul
node "%~dp0中枢\AIDEBUG\hub.mjs" %*
set "RESULT=%ERRORLEVEL%"
if defined ROOT_CODEPAGE chcp %ROOT_CODEPAGE% >nul
exit /b %RESULT%
