# Khởi động MySQL 8 + Mailpit (:8025) + Adminer (:8081)
Set-Location (Join-Path $PSScriptRoot "..")
docker compose up -d
Write-Host "Infra started: MySQL(:3306) | Mailpit(http://localhost:8025) | Adminer(http://localhost:8081)" -ForegroundColor Green
