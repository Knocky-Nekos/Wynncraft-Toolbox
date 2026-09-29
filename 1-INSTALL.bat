@echo off
title NPM - Installer
cd /d "%~dp0"

echo ================================================
echo Installing Dependencies...
echo ================================================
call npm install --legacy-peer-deps

echo.
echo ================================================
echo DONE!
echo ================================================
pause