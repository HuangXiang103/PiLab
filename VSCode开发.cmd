@echo off
chcp 65001 >nul
cd /d "%~dp0"
node lab.mjs ready
if not errorlevel 1 node vscode.mjs
if errorlevel 1 pause
