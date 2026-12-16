@echo off
rem Stops all services (see stop-all.ps1). -Volumes also removes data volumes.
rem The execution policy is bypassed only for this one PowerShell process.
rem Usage: scripts\stop-all.cmd [-Volumes]
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-all.ps1" %*
exit /b %ERRORLEVEL%
