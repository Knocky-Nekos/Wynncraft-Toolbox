@echo off
title APP - Builder
cd /d "%~dp0"

echo ================================================
echo Building Windows (Installer + Portable)...
echo ================================================
call npm run build:win

echo.
echo ================================================
echo Building Linux (AppImage)...
echo ================================================
call npm run build:linux

echo.
echo ================================================
echo ALL BUILDS COMPLETE! Check your 'dist-electron' folder.
echo ================================================
pause