@echo off
setlocal DisableDelayedExpansion
set "AIEYRA_CONTROL_HOME="
set "AIEYRA_CONTROL_DATA="
set "AIEYRA_CONTROL_STORAGE="
if defined AIEYRA_LINK_TEST_ROOT set "AIEYRA_RESEARCH_LINK_PROFILE=%AIEYRA_LINK_TEST_ROOT%"
if not defined AIEYRA_RESEARCH_LINK_PROFILE set "AIEYRA_RESEARCH_LINK_PROFILE=%LOCALAPPDATA%\AieyraOS-PublicSource\CoreData\Programs\Link Office"
if not defined AIEYRA_RESEARCH_LINK_PORT set "AIEYRA_RESEARCH_LINK_PORT=17936"
if not defined AIEYRA_RESEARCH_LINK_PROJECT for %%I in ("%~dp0..\..\..\..\..") do set "AIEYRA_RESEARCH_LINK_PROJECT=%%~fI"
if /I "%~1"=="office" goto office
rem Keep the original cmd /c invocation as data. Batch argument expansion
rem drops everything after a quoted line break in PowerShell arguments.
setlocal EnableDelayedExpansion
set "AIEYRA_LINK_CMDLINE=!cmdcmdline!"
setlocal DisableDelayedExpansion
"%~dp0product\runtime\python\python.exe" -B -X utf8 "%~dp0product\office\scripts\link-office.py" %*
exit /b %errorlevel%

:office
set "NODE_OPTIONS="
set "ELECTRON_RUN_AS_NODE="
if defined AIEYRA_LINK_TEST_ROOT goto isolated
if "%AIEYRA_RESEARCH_LINK_PORT%"=="0" goto host
"%~dp0..\..\..\..\..\Aieyra Link.exe" office "%~2" "%~3"
exit /b %errorlevel%

:isolated
set "AIEYRA_RESEARCH_LINK_PROFILE=%AIEYRA_LINK_TEST_ROOT%"
set "AIEYRA_RESEARCH_LINK_PORT=0"
:host
set "ELECTRON_RUN_AS_NODE=1"
"%~dp0..\..\..\Client\Desktop\node_modules\electron\dist\electron.exe" "%~dp0product\desktop\office-control.cjs" "%~2" "%~3"
exit /b %errorlevel%
