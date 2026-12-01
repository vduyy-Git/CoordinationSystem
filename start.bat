@echo off
chcp 65001 > nul
echo ========================================================
echo  HE THONG DIEU PHOI CUU TRO & AN SINH XA HOI (COORDSYSTEM)
echo  React + Vite Frontend (5173) & Spring Boot API (8088)
echo ========================================================
echo.
echo [1/3] Cau hinh moi truong Java...
set "JAVA_HOME=C:\Program Files\Java\jdk-25"
set "PATH=%JAVA_HOME%\bin;%PATH%"

echo [2/3] Dang khoi dong Backend Spring Boot (http://localhost:8088)...
start "CoordSystem Spring Boot Backend" cmd /c "cd /d %~dp0backend && .\mvnw.cmd spring-boot:run"

echo [3/3] Dang khoi dong React Vite Frontend (http://localhost:5173)...
if not exist "%~dp0frontend\node_modules" (
  echo Cai dat thu vien React lan dau...
  cd /d "%~dp0frontend" && call npm install
)
start "CoordSystem React Frontend" cmd /c "cd /d %~dp0frontend && npm run dev"

timeout /t 5 /nobreak > nul
start "" "http://localhost:5173"

echo.
echo ========================================================
echo  HE THONG DA DUOC KHOI DONG!
echo  - Web React:    http://localhost:5173
echo  - Backend API:  http://localhost:8088/api
echo  - Swagger UI:   http://localhost:8088/swagger-ui.html
echo ========================================================
exit
