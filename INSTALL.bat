@echo off
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

echo ========================================================
echo   Student Task Manager - Dependency Installation
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js was not found on this computer.
    echo         Please install Node.js LTS ^(v20 or newer^) from https://nodejs.org/
    echo         Then close this window and run INSTALL.bat again.
    echo.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] npm was not found on this computer.
    echo         Please reinstall Node.js LTS from https://nodejs.org/ and try again.
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%V in ('node -v') do set "NODE_VER=%%V"
for /f "delims=" %%V in ('npm -v') do set "NPM_VER=%%V"
echo Detected Node.js %NODE_VER% and npm %NPM_VER%
echo Project folder: %ROOT_DIR%
echo.

echo [1/2] Installing Backend dependencies...
pushd "%ROOT_DIR%\backend" || (
    echo [ERROR] Could not find the "backend" folder.
    pause
    exit /b 1
)
if exist "package-lock.json" (
    call npm ci
) else (
    call npm install
)
if errorlevel 1 (
    popd
    echo.
    echo [ERROR] Failed to install Backend dependencies.
    pause
    exit /b 1
)
popd

echo.
echo [2/2] Installing Frontend dependencies...
pushd "%ROOT_DIR%\frontend" || (
    echo [ERROR] Could not find the "frontend" folder.
    pause
    exit /b 1
)
if exist "package-lock.json" (
    call npm ci
) else (
    call npm install
)
if errorlevel 1 (
    popd
    echo.
    echo [ERROR] Failed to install Frontend dependencies.
    pause
    exit /b 1
)
popd

echo.
echo ========================================================
echo   Installation completed successfully!
echo   Next step: double-click START-PROJECT.bat to launch.
echo ========================================================
echo.
pause
exit /b 0
