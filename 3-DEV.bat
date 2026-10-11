@echo off
title APP - Developer Mode
cd /d "%~dp0"

echo ================================================
echo Starting the Vite UI Server...
echo ================================================
:: 'start' opens a new background window for the frontend server
start cmd /k "npm run dev"

echo Waiting a few seconds for the UI server to wake up...
timeout /t 3 /nobreak > nul

echo ================================================
echo Launching the Electron Desktop App...
echo ================================================
:: Starts the actual desktop window in this terminal
call npx electron .

echo.
echo ================================================
echo Electron closed. You can close this window now!
echo ================================================
pause