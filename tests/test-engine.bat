@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
where python >nul 2>&1 || (
  echo Python 3 is required. See tests\README.md for prerequisites. 1>&2
  exit /b 1
)
python -B tests\quality_gate.py all
exit /b %ERRORLEVEL%
