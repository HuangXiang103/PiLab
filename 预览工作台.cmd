@echo off
chcp 65001 >nul
cd /d "%~dp0"
node lab.mjs preview --open
if errorlevel 1 pause
