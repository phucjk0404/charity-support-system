# Khởi động Frontend React + Vite (HMR tại http://localhost:5173)
Set-Location (Join-Path $PSScriptRoot "..\frontend")
if (-not (Test-Path "node_modules")) {
    npm install
}
npm run dev
