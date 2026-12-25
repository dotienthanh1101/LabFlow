$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .venv\Scripts\python.exe)) {
    python -m venv .venv
    if ($LASTEXITCODE) { throw 'venv failed' }
}
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE) { throw 'pip failed' }
npm.cmd --prefix frontend ci
if ($LASTEXITCODE) { throw 'npm ci failed' }
npm.cmd --prefix frontend run build
if ($LASTEXITCODE) { throw 'build failed' }
. "$PSScriptRoot\run.ps1"
