@echo off
cd /d "%~dp0"
py -3 -c "import sys;sys.exit(sys.version_info[:2] < (3,10))" >nul 2>&1
if not errorlevel 1 (
  py -3 desktop.py
  pause
  exit /b
)
python -c "import sys;sys.exit(sys.version_info[:2] < (3,10))" >nul 2>&1
if not errorlevel 1 (
  python desktop.py
  pause
  exit /b
)
start "" "%~dp0Review.html"
