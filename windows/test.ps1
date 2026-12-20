# Exercise the actual release executable without changing an existing installation.
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Package)
$ErrorActionPreference = 'Stop'
$env:PSModulePath = "$PSHOME\Modules;" + $env:PSModulePath
$exe = (Resolve-Path -LiteralPath $Package).Path
$checksum = ((Get-Content -Raw -LiteralPath "$exe.sha256") -split '\s+')[0]
if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $checksum) { throw 'Incorrect executable checksum' }
$root = Split-Path -Parent $PSScriptRoot
$test = Join-Path $root ('.state\exe-test\' + [guid]::NewGuid().ToString('N').Substring(0,8))
$working = Join-Path $test ('PiLab ' + [char]0x6D4B + [char]0x8BD5)
$other = Join-Path $test 'occupied'
[IO.Directory]::CreateDirectory($other) | Out-Null
[IO.File]::WriteAllText("$other\keep.txt",'preserve')
$originalPath = $env:Path
$oldPort = $env:PILAB_DESKTOP_PORT
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
$listener.Start()
$port = $listener.LocalEndpoint.Port
$listener.Stop()

function Invoke-PiLabPackage([string]$Where,[string]$Operation,[int]$Expected) {
    $p = Start-Process -FilePath $exe -ArgumentList @('--home',('"' + $Where + '"'),$Operation) -WindowStyle Hidden -WorkingDirectory $test -PassThru -Wait -RedirectStandardError "$test\stderr.txt"
    if ($p.ExitCode -ne $Expected) {
        Get-Content -LiteralPath "$test\stderr.txt"
        if (Test-Path -LiteralPath "$Where\.state\desktop-test.log") {
            Get-Content -Encoding UTF8 -LiteralPath "$Where\.state\desktop-test.log" | Select-Object -First 3
        }
        throw "Unexpected exit $($p.ExitCode) during $Operation"
    }
    if ($Operation -eq '--self-test') {
        $status = Get-Content -Encoding UTF8 -LiteralPath "$Where\.state\desktop-test.log" -TotalCount 1
        if ($status -notlike 'PASS WebView2*') { throw 'Desktop smoke test failed.' }
        Write-Host $status
        $pending = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
        if ($pending | Where-Object { $_.Port -eq $port }) { throw 'The local service did not shut down.' }
    }
}
try {
    $env:Path = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\OpenSSH;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
    $env:PILAB_DESKTOP_PORT = "$port"
    Invoke-PiLabPackage $other '--extract-only' 1
    if ([IO.File]::ReadAllText("$other\keep.txt") -ne 'preserve' -or @(Get-ChildItem -Force -LiteralPath $other).Count -ne 1) {
        throw 'An unrelated directory was changed.'
    }
    Invoke-PiLabPackage $working '--self-test' 0
    [IO.File]::WriteAllText("$working\keep.txt",'saved project')
    Invoke-PiLabPackage $working '--self-test' 0
    if ([IO.File]::ReadAllText("$working\keep.txt") -ne 'saved project') { throw 'Relaunch replaced the workspace.' }
    if (@(Get-ChildItem -Path "$working\samples\output\PiLab-*\*.robot.json").Count -ne 6) { throw 'Missing examples' }
    foreach ($file in '.git','.state\os.img','.state\dev_key','.state\known_hosts','esp32\.state','.state\web.token') {
        if (Test-Path -LiteralPath (Join-Path $working $file)) { throw "Unexpected local data in package: $file" }
    }
    Push-Location -LiteralPath $working
    try {
        & '.\runtime\python\python.exe' -B -c 'import tools, packages, prepare, esp, avr, install, pathlib; assert tools.ROOT == pathlib.Path.cwd()'
        if ($LASTEXITCODE) { throw 'Bundled Python could not load the installers.' }
        & '.\runtime\node.exe' doctor.mjs --en --json > '.state\doctor.json'
        if ($LASTEXITCODE) { throw 'Missing required desktop dependencies.' }
        & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File '.\setup.ps1' -BundledRuntime -Profile Preview > '.state\preview-check.log'
        if ($LASTEXITCODE) { throw 'Bundled setup failed.' }
    } finally { Pop-Location }
    Write-Host 'PASS SHA-256, clean workspace, existing folder protection, restart, samples, bundled Python and Node.js, local service shutdown.'
} finally {
    $env:PILAB_DESKTOP_PORT = $oldPort
    $env:Path = $originalPath
}
