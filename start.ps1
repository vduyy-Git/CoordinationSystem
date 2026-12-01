# Script khoi dong tu dong toan bo he thong CoordSystem (Backend + React Vite)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " KHỞI ĐỘNG HỆ THỐNG ĐIỀU PHỐI AN SINH XÃ HỘI (COORDSYSTEM)" -ForegroundColor Yellow
Write-Host " React + Vite Frontend (5173) & Spring Boot API (8088)" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Cyan

$env:JAVA_HOME = "C:\Program Files\Java\jdk-25"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

$backendDir = Join-Path $PSScriptRoot "backend"
$frontendDir = Join-Path $PSScriptRoot "frontend"

Write-Host "`n[1/2] Đang khởi động Backend Spring Boot API (http://localhost:8088)..." -ForegroundColor Yellow
Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", "cd '$backendDir'; `$env:JAVA_HOME='$env:JAVA_HOME'; `$env:Path=`$env:JAVA_HOME + '\bin;' + `$env:Path; .\mvnw.cmd spring-boot:run"

Write-Host "[2/2] Đang khởi động React Vite Frontend (http://localhost:5173)..." -ForegroundColor Green
if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
  Push-Location $frontendDir
  npm install
  Pop-Location
}
Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm run dev"

Start-Sleep -Seconds 4
Start-Process "http://localhost:5173"

Write-Host "`nĐÃ KHỞI CHẠY TOÀN BỘ HỆ THỐNG!" -ForegroundColor Cyan
Write-Host "   - Web React:    http://localhost:5173" -ForegroundColor White
Write-Host "   - Backend API:  http://localhost:8088/api" -ForegroundColor White
Write-Host "   - Swagger Docs: http://localhost:8088/swagger-ui.html`n" -ForegroundColor White
