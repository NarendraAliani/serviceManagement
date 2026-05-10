@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "USE_DOCKER_INFRA=0"

:parse_args
if "%~1"=="" goto args_done
if /I "%~1"=="--docker" (set "USE_DOCKER_INFRA=1" & shift & goto parse_args)
shift
goto parse_args
:args_done

if "%USE_DOCKER_INFRA%"=="1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "ops\\setup-infra.ps1" -ProjectRoot "%cd%" -Mode dev || exit /b 1
)

REM One master launcher (runs API + Web + Worker with supervision)
powershell -NoProfile -ExecutionPolicy Bypass -File "ops\\supervisor.ps1" -ApiPort 8004 -WebPort 8005
exit /b %errorlevel%
