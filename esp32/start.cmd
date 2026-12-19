@echo off
setlocal
cd /d "%~dp0"
set "profile=lolin32"
if /i "%~1"=="s3wroom" set "profile=s3wroom"
if /i "%~1"=="s3mini" set "profile=s3mini"
if /i "%~1"=="c3mini" set "profile=c3mini"
echo PiLab %profile%  /  UART0  /  Ctrl+C to stop
echo Commands: 3000, auto, drive 90 -90
node esp32.mjs run %profile%
if errorlevel 1 pause
