@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 22.16 or later is required to run the engine and naming tests.
  exit /b 1
)
for %%F in (tests/engine.test.mjs tests/naming.test.mjs) do (
  if not exist "%%F" (
    echo Missing test file: %%F 1>&2
    exit /b 1
  )
)
node --test tests/engine.test.mjs tests/naming.test.mjs
exit /b %ERRORLEVEL%
