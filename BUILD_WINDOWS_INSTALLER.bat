@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js 24 LTS or later from https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules\electron-builder\out\cli\cli.js" (
  call npm install
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)
call npm run dist:win
if errorlevel 1 pause
endlocal
