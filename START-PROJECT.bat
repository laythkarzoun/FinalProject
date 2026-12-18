@echo off
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

set "BACKEND_PORT=3000"
set "FRONTEND_PORT=5173"

echo ========================================================
echo   Student Task Manager - Project Launcher
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js was not found. Please install Node.js LTS ^(v20+^) first.
    echo.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] npm was not found. Please reinstall Node.js LTS and try again.
    echo.
    pause
    exit /b 1
)

if not exist "%ROOT_DIR%\backend\node_modules" (
    echo [ERROR] Backend dependencies are not installed yet.
    echo         Please run INSTALL.bat first.
    echo.
    pause
    exit /b 1
)

if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo [ERROR] Frontend dependencies are not installed yet.
    echo         Please run INSTALL.bat first.
    echo.
    pause
    exit /b 1
)

echo Checking required ports ^(%BACKEND_PORT% and %FRONTEND_PORT%^)...

set "PORT_BUSY=0"

netstat -ano | findstr /R /C:":%BACKEND_PORT% .*LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [ERROR] Port %BACKEND_PORT% ^(Backend^) is already in use by another process.
    set "PORT_BUSY=1"
)

netstat -ano | findstr /R /C:":%FRONTEND_PORT% .*LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [ERROR] Port %FRONTEND_PORT% ^(Frontend^) is already in use by another process.
    set "PORT_BUSY=1"
)

if "%PORT_BUSY%"=="1" (
    echo.
    echo Startup was cancelled so existing processes are not interrupted
    echo and the application does not silently switch to different ports.
    echo.
    echo Please close the application using the busy port^(s^) and run START-PROJECT.bat again.
    echo.
    pause
    exit /b 1
)

echo Ports %BACKEND_PORT% and %FRONTEND_PORT% are available.
echo.
echo Starting Backend server on http://localhost:%BACKEND_PORT% ...
start "Student Task Manager - Backend (Port %BACKEND_PORT%)" /D "%ROOT_DIR%\backend" cmd /k npm start

echo Starting Frontend server on http://localhost:%FRONTEND_PORT% ...
start "Student Task Manager - Frontend (Port %FRONTEND_PORT%)" /D "%ROOT_DIR%\frontend" cmd /k npm run dev -- --port %FRONTEND_PORT% --strictPort

echo.
echo ========================================================
echo   Both servers are starting in separate windows!
echo.
echo   Application URL : http://localhost:%FRONTEND_PORT%
echo   Backend API URL : http://localhost:%BACKEND_PORT%
echo   Health Check    : http://localhost:%BACKEND_PORT%/api/health
echo.
echo   To stop the project, close the two server windows.
echo ========================================================
echo.
pause
exit /b 0
