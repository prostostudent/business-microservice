@echo off
rem Starts the Web UI (Angular dev server) at http://localhost:4200.
rem Run it after scripts\start-all.cmd: the UI calls only the API Gateway (http://localhost:8080/api).
rem The dev server keeps running in this console window; stop it with Ctrl+C.
rem Uses npm.cmd instead of npm, so it works even when running .ps1 scripts is disabled.
rem Usage: scripts\start-web.cmd
setlocal
cd /d "%~dp0..\web-ui" || goto :error

curl.exe -s -o nul --max-time 3 http://localhost:8080/api/health
if errorlevel 1 echo [web-ui] warning: API Gateway http://localhost:8080/api is not responding - run scripts\start-all.cmd first

if not exist "node_modules\" (
  echo [web-ui] node_modules not found, running npm install ...
  call npm.cmd install
  if errorlevel 1 goto :error
)

echo [web-ui] starting dev server: http://localhost:4200  (stop: Ctrl+C)
call npm.cmd start
if errorlevel 1 goto :error
exit /b 0

:error
echo [web-ui] failed, see the messages above
pause
exit /b 1
