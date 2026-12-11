@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 22 is required to run the engine tests.
  exit /b 1
)
node --experimental-default-type=module --test tests/engine.test.mjs
exit /b %errorlevel%
