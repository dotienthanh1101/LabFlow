. "$PSScriptRoot\database.ps1"
& .\.venv\Scripts\python.exe -m pytest -q --tb=short
exit $LASTEXITCODE
