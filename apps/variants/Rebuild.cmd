@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
    python variants.py
) else (
    py -3 variants.py
)
if errorlevel 1 (
    echo Build failed. Check Python 3.10 or later and the inputs folder.
    pause
    exit /b 1
)
start "" "Explore.html"
