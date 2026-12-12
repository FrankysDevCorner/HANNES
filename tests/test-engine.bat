@echo off
setlocal
cd /d "%~dp0.."
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 22.16 or later is required to run the engine tests.
  exit /b 1
)
node --test tests/engine.test.mjs
exit /b %errorlevel%
