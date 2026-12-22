@echo off
setlocal
cd /d "%~dp0"
if not defined EXPIM_PORT set "EXPIM_PORT=8765"
if not exist "dist\index.html" (
  echo Missing dist folder. Extract the complete ZIP first.
  goto fail
)
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv || goto fail
)
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements.txt || goto fail
echo Open http://127.0.0.1:%EXPIM_PORT% after startup. Stop with Ctrl+C.
".venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port "%EXPIM_PORT%"
if errorlevel 1 goto fail
exit /b 0
:fail
echo Check Python 3.14, network access and the port number. See README.md.
pause
exit /b 1
