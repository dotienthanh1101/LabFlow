$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$bin = 'C:\Program Files\PostgreSQL\18\bin'
if ($env:PG_BIN) { $bin=$env:PG_BIN }
$data = Join-Path $PSScriptRoot '.pgdata'
if (!(Test-Path .pgpassword)) {
  if (Test-Path $data) { throw 'Missing .pgpassword' }
  [Guid]::NewGuid().ToString('N') | Set-Content .pgpassword -Encoding ascii
}
$password=Get-Content .pgpassword
if (!(Test-Path "$data\PG_VERSION")) {
  & "$bin\initdb.exe" -D $data -U labflow --pwfile=.pgpassword -A scram-sha-256 -E UTF8 --locale=C
  if ($LASTEXITCODE) {throw 'initdb failed'}
}
& "$bin\pg_ctl.exe" status -D $data | Out-Null
if ($LASTEXITCODE) {
  & "$bin\pg_ctl.exe" start -D $data -l "$PSScriptRoot\postgres.log" -o "-p 55438 -h 127.0.0.1" -w
  if ($LASTEXITCODE) {throw 'Postgres failed'}
}
$env:DATABASE_URL="postgresql://labflow:$password@127.0.0.1:55438/postgres"
