# Khởi động Backend Spring Boot (mặc định dùng profile dev/MySQL; truyền -Profile h2 nếu không dùng Docker)
param(
    [string]$Profile = "dev"
)
Set-Location (Join-Path $PSScriptRoot "..\backend")
Write-Host "Starting Spring Boot with profile: $Profile (Swagger: http://localhost:8080/swagger-ui.html)" -ForegroundColor Cyan
mvn spring-boot:run "-Dspring-boot.run.profiles=$Profile"
