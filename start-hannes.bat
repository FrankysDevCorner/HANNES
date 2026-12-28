@echo off
setlocal
title HANNES - Local Server

REM Start in the directory where this script is located.
cd /d "%~dp0"

echo.
echo  =====================================
echo       HANNES - LOCAL SERVER
echo  =====================================
echo.

REM Check that Python is available.
where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python was not found.
    echo Install Python or add it to your PATH.
    echo.
    pause
    exit /b 1
)

echo [INFO] Starting HANNES at http://localhost:8000
echo [INFO] Keep this window open while using HANNES.
echo [INFO] Press Ctrl+C to stop the server.
echo.

if exist "tools\serve_local.py" (
    python tools\serve_local.py --port 8000 --open
) else (
    start "" "http://localhost:8000"
    python -m http.server 8000 --bind 127.0.0.1
)

echo.
echo [INFO] HANNES server stopped.
pause
