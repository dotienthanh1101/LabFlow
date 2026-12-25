. "$PSScriptRoot\database.ps1"
$env:LAB_DEMO='1'
& .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8010
