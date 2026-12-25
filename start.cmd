@echo off
cd /d "%~dp0"
set "LAB_OPEN_BROWSER=1"
if not exist ".venv\Scripts\python.exe" goto setup
if not exist "frontend\dist\index.html" goto setup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
goto done
:setup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
:done
if errorlevel 1 pause
