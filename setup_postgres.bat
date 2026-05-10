@echo off
setlocal
cd /d "%~dp0"

REM Idempotent Postgres bootstrap (Docker compose if available; else Windows service if installed)
powershell -NoProfile -ExecutionPolicy Bypass -File "ops\\setup-postgres.ps1" -ProjectRoot "%cd%"
exit /b %errorlevel%

