@echo off
cd /d "%~dp0"
node motor-local.mjs
if errorlevel 1 pause
