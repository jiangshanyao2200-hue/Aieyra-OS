@echo off
setlocal
for /f "tokens=2 delims=:" %%C in ('chcp') do set "ROOT_CODEPAGE=%%C"
chcp 65001 >nul
for %%I in ("%~dp0..\..\..\..\..\..\..") do set "PROJECT=%%~fI"
set "GOMAXPROCS=1"
set "GOFLAGS=-p=1"
set "GOOS=windows"
set "GOARCH=amd64"
set "CGO_ENABLED=0"
pushd "%PROJECT%\中枢\Core" || exit /b 1
go build -mod=readonly -trimpath -ldflags="-H=windowsgui -s -w" -o "%PROJECT%\Aieyra Link.exe" ./cmd/aieyra-link
set "RESULT=%ERRORLEVEL%"
popd
if defined ROOT_CODEPAGE chcp %ROOT_CODEPAGE% >nul
exit /b %RESULT%
