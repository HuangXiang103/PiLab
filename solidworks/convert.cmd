@echo off
setlocal DisableDelayedExpansion
if not "%~2"=="" (
  echo Please select one part or top-level assembly at a time.
  pause
  exit /b 2
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -STA -ExecutionPolicy RemoteSigned -File "%~dp0convert.ps1" -InputFile "%~1"
set "result=%errorlevel%"
pause
exit /b %result%
