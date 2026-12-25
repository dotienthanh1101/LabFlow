$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:8010/'
function Test-LabFlowReady {
    try {
        $info = Invoke-RestMethod -Uri ($url + 'openapi.json') -TimeoutSec 2
        if ($info.info.title -ne 'LabFlow') { return $false }
        $page = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2
        return $page.Content.Contains('LabFlow')
    } catch { return $false }
}
if ($env:LAB_OPEN_BROWSER -eq '1' -and (Test-LabFlowReady)) {
    Start-Process $url
    return
}
. "$PSScriptRoot\database.ps1"
$env:LAB_DEMO='1'
if ($env:LAB_OPEN_BROWSER -eq '1') {
    Write-Host "Starting LabFlow at $url - keep this window open."
    $server = Start-Process -FilePath "$PSScriptRoot\.venv\Scripts\python.exe" -ArgumentList '-m uvicorn backend.main:app --host 127.0.0.1 --port 8010' -NoNewWindow -PassThru
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($server.HasExited) { throw 'LabFlow failed to start. Check the error above.' }
        if (Test-LabFlowReady) {
            Start-Process $url
            $server.WaitForExit()
            exit $server.ExitCode
        }
        Start-Sleep -Milliseconds 500
    }
    throw "LabFlow is not ready. Try opening $url manually."
}
& .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8010
