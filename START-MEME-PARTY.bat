@echo off
rem Meme-Party: Startskript fuer Windows (Node.js 16+ muss installiert sein)
cd /d "%~dp0"
set PORT=8123
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js wurde nicht gefunden. Bitte Node.js 16 oder neuer installieren.
  pause
  exit /b 1
)
echo.
echo   Meme-Party wird gestartet (Port %PORT%) ...
echo   Zum Beenden dieses Fenster schliessen.
echo.
start "" "http://localhost:%PORT%/"
node server.js %PORT%
