@echo off
rem Starts all backend services in Docker (see start-all.ps1).
rem Works even when running .ps1 scripts is disabled: the execution policy is bypassed
rem only for this one PowerShell process, system settings are not changed.
rem Usage: scripts\start-all.cmd [-Prod]
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-all.ps1" %*
exit /b %ERRORLEVEL%
