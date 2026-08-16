# A2A Travel Planner - Start All Services
# Run with: .\start_all.ps1
#
# Starts flights (8001), hotels (8002), cars (8003), orchestrator (8000),
# and the Vite frontend (3000). Python services use:
#   uv run --no-project python main.py
# from each service directory so that service's .venv is used.

$ErrorActionPreference = "Continue"
$WorkspaceRoot = $PSScriptRoot

$flights = $null
$hotels = $null
$cars = $null
$orchestrator = $null
$frontend = $null

function Resolve-UvPath {
    $uv = Get-Command uv -ErrorAction SilentlyContinue
    if (-not $uv) {
        $uv = Get-Command uv.exe -ErrorAction SilentlyContinue
    }
    if (-not $uv -or ($uv.Source -match "WindowsApps")) {
        throw "uv was not found on PATH. Install uv from https://docs.astral.sh/uv/getting-started/installation/ and retry."
    }
    return $uv.Source
}

function Resolve-NpmPath {
    $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npm) {
        $npm = Get-Command npm -ErrorAction SilentlyContinue
    }
    if ($npm) {
        return $npm.Source
    }
    return $null
}

function Ensure-ServiceVenv {
    param(
        [string]$UvPath,
        [string]$ServiceDir,
        [string]$ServiceName
    )
    $venvPython = Join-Path $ServiceDir ".venv\Scripts\python.exe"
    if (Test-Path -LiteralPath $venvPython) {
        Write-Host "  $ServiceName : existing .venv" -ForegroundColor Gray
        return
    }

    Write-Host "  $ServiceName : creating .venv (Python 3.12) and installing requirements..." -ForegroundColor DarkYellow
    $venvDir = Join-Path $ServiceDir ".venv"
    & $UvPath venv --python 3.12 $venvDir
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create .venv for $ServiceName. Ensure uv can use Python 3.12."
    }

    $req = Join-Path $ServiceDir "requirements.txt"
    if (Test-Path -LiteralPath $req) {
        & $UvPath pip install --python $venvPython -r $req
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to install requirements for $ServiceName."
        }
    }
}

function Start-UvPythonService {
    param(
        [string]$UvPath,
        [string]$WorkingDirectory
    )
    return Start-Process -FilePath $UvPath -ArgumentList @("run", "--no-project", "python", "main.py") -WorkingDirectory $WorkingDirectory -PassThru -WindowStyle Minimized
}

function Stop-OwnedProcessTree {
    param($Process)
    if ($null -eq $Process) {
        return
    }
    $procId = 0
    try {
        $procId = [int]$Process.Id
    } catch {
        return
    }
    if ($procId -le 0) {
        return
    }
    try {
        if ($Process.HasExited) {
            return
        }
    } catch {
        return
    }
    # Kill only the tree we started (this PID and its children), not other Python/Node processes.
    & taskkill.exe /PID $procId /T /F 2>$null | Out-Null
}

$UvPath = Resolve-UvPath
$NpmPath = Resolve-NpmPath

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " A2A Travel Planner - Starting Services" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "uv: $UvPath" -ForegroundColor Gray
Write-Host ""

Write-Host "Preparing Python environments..." -ForegroundColor Yellow
Ensure-ServiceVenv -UvPath $UvPath -ServiceDir "$WorkspaceRoot\flights_service" -ServiceName "flights"
Ensure-ServiceVenv -UvPath $UvPath -ServiceDir "$WorkspaceRoot\hotels_service" -ServiceName "hotels"
Ensure-ServiceVenv -UvPath $UvPath -ServiceDir "$WorkspaceRoot\cars_service" -ServiceName "cars"
Ensure-ServiceVenv -UvPath $UvPath -ServiceDir "$WorkspaceRoot\orchestrator" -ServiceName "orchestrator"
Write-Host ""

Write-Host "[1/5] Starting Flights Service on port 8001..." -ForegroundColor Yellow
$flights = Start-UvPythonService -UvPath $UvPath -WorkingDirectory "$WorkspaceRoot\flights_service"
Start-Sleep -Seconds 2

Write-Host "[2/5] Starting Hotels Service on port 8002..." -ForegroundColor Yellow
$hotels = Start-UvPythonService -UvPath $UvPath -WorkingDirectory "$WorkspaceRoot\hotels_service"
Start-Sleep -Seconds 2

Write-Host "[3/5] Starting Cars Service on port 8003..." -ForegroundColor Yellow
$cars = Start-UvPythonService -UvPath $UvPath -WorkingDirectory "$WorkspaceRoot\cars_service"
Start-Sleep -Seconds 2

Write-Host "[4/5] Starting Orchestrator on port 8000..." -ForegroundColor Yellow
$orchestrator = Start-UvPythonService -UvPath $UvPath -WorkingDirectory "$WorkspaceRoot\orchestrator"
Start-Sleep -Seconds 2

$frontendDir = Join-Path $WorkspaceRoot "frontend"
$frontendReady = $false
if (-not (Test-Path (Join-Path $frontendDir "package.json"))) {
    Write-Host "[5/5] Skipping frontend (frontend/package.json not found)." -ForegroundColor DarkYellow
} elseif (-not $NpmPath) {
    Write-Host "[5/5] Skipping frontend (npm not found on PATH). Install Node.js, then run 'npm install' and 'npm run dev' in frontend/." -ForegroundColor DarkYellow
} else {
    $nodeModules = Join-Path $frontendDir "node_modules"
    if (-not (Test-Path -LiteralPath $nodeModules)) {
        Write-Host "[5/5] frontend/node_modules missing; running npm install..." -ForegroundColor DarkYellow
        Push-Location $frontendDir
        try {
            & $NpmPath install
            if ($LASTEXITCODE -ne 0) {
                Write-Host "  npm install failed. Skipping frontend. Run 'npm install' in frontend/, then re-run this script." -ForegroundColor DarkYellow
            } else {
                $frontendReady = $true
            }
        } finally {
            Pop-Location
        }
    } else {
        $frontendReady = $true
    }

    if ($frontendReady) {
        Write-Host "[5/5] Starting frontend (npm run dev) on port 3000..." -ForegroundColor Yellow
        $frontend = Start-Process -FilePath $NpmPath -ArgumentList @("run", "dev") -WorkingDirectory $frontendDir -PassThru -WindowStyle Minimized
    }
}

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
if ($frontend) {
    Write-Host "  Frontend:     http://localhost:3000" -ForegroundColor Cyan
}
Write-Host ""
Write-Host "Agent Cards:" -ForegroundColor White
Write-Host "  http://localhost:8000/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host "  http://localhost:8001/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host "  http://localhost:8002/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host "  http://localhost:8003/.well-known/agent-card.json" -ForegroundColor Gray
Write-Host ""
Write-Host "To test:" -ForegroundColor White
Write-Host "  cd orchestrator; uv run --no-project python test_client.py" -ForegroundColor Gray
Write-Host ""
Write-Host "Press Ctrl+C to stop all services..." -ForegroundColor Yellow

try {
    while ($true) {
        Start-Sleep -Seconds 1
    }
} finally {
    Write-Host ""
    Write-Host "Stopping services..." -ForegroundColor Yellow
    Stop-OwnedProcessTree -Process $frontend
    Stop-OwnedProcessTree -Process $orchestrator
    Stop-OwnedProcessTree -Process $cars
    Stop-OwnedProcessTree -Process $hotels
    Stop-OwnedProcessTree -Process $flights
    Write-Host "All services stopped." -ForegroundColor Green
}
