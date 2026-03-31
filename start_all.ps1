# A2A Travel Planner - Start All Services
# Run with: .\start_all.ps1

$ErrorActionPreference = "Continue"
$Python = "C:\Users\sujith.k\AppData\Local\Programs\Python\Python312\python.exe"
$WorkspaceRoot = $PSScriptRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " A2A Travel Planner - Starting Services" -ForegroundColor Cyan  
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Start Flights Service (Port 8001)
Write-Host "[1/4] Starting Flights Service on port 8001..." -ForegroundColor Yellow
$flights = Start-Process -FilePath $Python -ArgumentList "main.py" -WorkingDirectory "$WorkspaceRoot\flights_service" -PassThru -WindowStyle Minimized
Start-Sleep -Seconds 2

# Start Hotels Service (Port 8002)
Write-Host "[2/4] Starting Hotels Service on port 8002..." -ForegroundColor Yellow
$hotels = Start-Process -FilePath $Python -ArgumentList "main.py" -WorkingDirectory "$WorkspaceRoot\hotels_service" -PassThru -WindowStyle Minimized
Start-Sleep -Seconds 2

# Start Cars Service (Port 8003)
Write-Host "[3/4] Starting Cars Service on port 8003..." -ForegroundColor Yellow
$cars = Start-Process -FilePath $Python -ArgumentList "main.py" -WorkingDirectory "$WorkspaceRoot\cars_service" -PassThru -WindowStyle Minimized
Start-Sleep -Seconds 2

# Start Orchestrator (Port 8000)
Write-Host "[4/4] Starting Orchestrator on port 8000..." -ForegroundColor Yellow
$orchestrator = Start-Process -FilePath $Python -ArgumentList "main.py" -WorkingDirectory "$WorkspaceRoot\orchestrator" -PassThru -WindowStyle Minimized
Start-Sleep -Seconds 2

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host " All Services Started!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Service Endpoints:" -ForegroundColor White
Write-Host "  Orchestrator: http://localhost:8000" -ForegroundColor Cyan
Write-Host "  Flights:      http://localhost:8001" -ForegroundColor Cyan
Write-Host "  Hotels:       http://localhost:8002" -ForegroundColor Cyan
Write-Host "  Cars:         http://localhost:8003" -ForegroundColor Cyan
Write-Host ""
Write-Host "Agent Cards:" -ForegroundColor White
Write-Host "  http://localhost:8000/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host "  http://localhost:8001/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host "  http://localhost:8002/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host "  http://localhost:8003/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host ""
Write-Host "To test:" -ForegroundColor White
Write-Host "  cd orchestrator; python test_client.py" -ForegroundColor Gray
Write-Host ""
Write-Host "Press Ctrl+C to stop all services..." -ForegroundColor Yellow

# Wait for user to stop
try {
    while ($true) {
        Start-Sleep -Seconds 1
    }
} finally {
    Write-Host ""
    Write-Host "Stopping services..." -ForegroundColor Yellow
    Stop-Process -Id $orchestrator.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $cars.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $hotels.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $flights.Id -Force -ErrorAction SilentlyContinue
    Write-Host "All services stopped." -ForegroundColor Green
}
