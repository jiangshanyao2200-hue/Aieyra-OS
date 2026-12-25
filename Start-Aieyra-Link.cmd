@echo off
setlocal
if not exist "%~dp0Aieyra Link.exe" (
    echo Run Build-Aieyra.cmd first to build Aieyra Link.
    exit /b 1
)
"%~dp0Aieyra Link.exe" %*
exit /b %errorlevel%
