# Coordination System — Hệ Thống Điều Phối Nguồn Lực An Sinh Xã Hội

Full-stack web application built with **React + Vite** (`frontend/`) and **Spring Boot REST API** (`backend/`) backed by **SQL Server** (`sql/`), designed around the 3-role inheritance architecture (`USER` → `COORDINATOR` → `ADMIN`).

## Quick Start

Double-click `start.bat` (or run `start.ps1` in PowerShell) to automatically start:
- **Backend API:** `http://localhost:8088` (Swagger UI: `http://localhost:8088/swagger-ui.html`)
- **React Frontend:** `http://localhost:5173`

### Database Setup (SQL Server)
1. Run `sql/Coordination.sql` to create `CoordinationDB` and its 21 tables/indexes. (**Warning: drops existing `CoordinationDB` first.**)
2. Run `sql/CoordinationData.sql` (with UTF-8 `-f 65001` if using `sqlcmd`) to seed roles, units, categories, catalog items, demo accounts, social services, collection points, and sample operational records.
3. Copy `backend/.env.example` to `backend/.env.local` and configure `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `APP_TOKEN_SECRET` (32+ bytes), and `APP_STAFF_REGISTRATION_PIN`.

### Demo Accounts (`DemoPass123!`)
- **ADMIN:** `demo.admin@coordination.local` (inherits `COORDINATOR` & `USER`)
- **COORDINATOR:** `demo.coordinator@coordination.local` (inherits `USER`)
- **USER (Donor):** `demo.donor@coordination.local`
- **USER (Recipient):** `demo.recipient@coordination.local`

## Architecture & Features (per Draw.io Specs)
- **Public Portal (`/`):** Live catalog inventory, active social services, Ngũ Hành Sơn collection points map (Leaflet), and unified Auth modal (Login by email/phone/CCCD, USER registration, Staff registration, Forgot password).
- **USER Workspace (`/app/*`):** Personal overview, assistance requests with multi-item lines & evidence attachments, supply donations with photos, shipment tracking & delivery feedback confirmation, warehouse stock & social service registrations, notifications, profile & password change.
- **COORDINATOR Workspace (`/coord/*`, inherits USER):** Coordination dashboard, full/partial/reject request review, donation approval into stock, supply allocation & cancellation, shipment creation from allocations & status event updates, warehouse inventory/movements & master-data CRUD (items, categories, units, collection points, shipping partners), social service registration review, summary reports & CSV export.
- **ADMIN Workspace (`/admin/*`, inherits COORDINATOR):** Account management & dynamic role assignment (`USER`, `COORDINATOR`, `ADMIN`), staff registration approval/rejection, social services CRUD.

## Run Manually
```powershell
# Backend (port 8088)
cd backend
.\mvnw.cmd spring-boot:run

# Frontend React + Vite (port 5173)
cd frontend
npm install
npm run dev
```

To run the backend locally without SQL Server, start it with the `local` profile. This uses an in-memory H2 database; its data is cleared when the backend stops.
```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-25"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$env:SPRING_PROFILES_ACTIVE = "local"
.\mvnw.cmd spring-boot:run
```
