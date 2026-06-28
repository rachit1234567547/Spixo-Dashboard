# Spixo Runner Script
# This script starts both the FastAPI backend and the Vite frontend.

Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "          Starting Spixo Platform             " -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

# 1. Start backend FastAPI server
Write-Host "Starting Backend FastAPI server..." -ForegroundColor Yellow
$BackendProcess = Start-Process -FilePath "backend/venv/Scripts/python.exe" -ArgumentList "-m uvicorn backend.app:app --host 127.0.0.1 --port 8000 --reload" -WindowStyle Minimized -PassThru

# 2. Start frontend Vite development server
Write-Host "Starting Frontend Vite server..." -ForegroundColor Yellow
$FrontendProcess = Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run dev --prefix frontend" -WindowStyle Minimized -PassThru

Write-Host "Waiting for servers to initialize..." -ForegroundColor Green
Start-Sleep -Seconds 3

# 3. Open browser
Write-Host "Opening Spixo Dashboard in browser..." -ForegroundColor Cyan
Start-Process "http://localhost:5173"

Write-Host "==============================================" -ForegroundColor Green
Write-Host "Spixo is running!" -ForegroundColor Green
Write-Host "- Frontend: http://localhost:5173" -ForegroundColor Green
Write-Host "- Backend API: http://localhost:8000" -ForegroundColor Green
Write-Host "==============================================" -ForegroundColor Green
Write-Host "Press Ctrl+C or close the minimised windows to stop." -ForegroundColor Yellow
