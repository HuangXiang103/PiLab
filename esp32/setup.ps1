param(
    [string]$ArduinoCli = $env:PILAB_ARDUINO_CLI,
    [string]$ArduinoData = "$env:LOCALAPPDATA\Arduino15"
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$state = Join-Path $PSScriptRoot '.state'
if (-not $ArduinoCli) {
    $command = Get-Command -Name arduino-cli.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $possible = @(
        $command.Source,
        "$env:ProgramFiles\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe",
        "$env:LOCALAPPDATA\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe"
    )
    $ArduinoCli = $possible | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
}
if (-not $ArduinoCli -or -not (Test-Path -LiteralPath $ArduinoCli -PathType Leaf)) {
    throw 'Supply -ArduinoCli with the path to arduino-cli.exe, or use python setup/esp.py from the PiLab root.'
}
foreach ($path in @($state, "$state\data", "$state\data\packages")) {
    if (Test-Path -LiteralPath $path) {
        if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Refusing a linked tool directory: $path"
        }
    } else {
        New-Item -ItemType Directory -Path $path | Out-Null
    }
}

# Use actual local copies, not a link to the installed Arduino package tree.
$dirs = @('builtin', 'esp32\hardware\esp32\3.3.12',
          'esp32\tools\esp-x32\2601', 'esp32\tools\esp-rv32\2601',
          'esp32\tools\esptool_py\5.3.1', 'esp32\tools\esp32-libs\3.3.12',
          'esp32\tools\esp32s3-libs\3.3.12', 'esp32\tools\esp32c3-libs\3.3.12')
foreach ($dir in $dirs) {
    if (!(Test-Path -LiteralPath "$ArduinoData\packages\$dir")) { throw "Missing Arduino package: $dir" }
}
Copy-Item -LiteralPath $ArduinoCli -Destination "$state\arduino-cli.exe"
foreach ($file in @('package_index.json', 'package_index.json.sig', 'package_esp32_index.json')) {
    Copy-Item -LiteralPath "$ArduinoData\$file" -Destination "$state\data"
}
[IO.File]::WriteAllText("$state\data\library_index.json", '{"libraries":[]}')
foreach ($dir in $dirs) {
    Write-Host "Copying $dir"
    robocopy.exe "$ArduinoData\packages\$dir" "$state\data\packages\$dir" /E /MT:4 /R:1 /W:1 /XJ /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { throw "Could not copy $dir" }
}

$digests = @{
    xtensa = '1ffa852b5f80ac6d51cdfac463658323c27a22b94c0d7e74b58065b00b2bf25f'
    riscv32 = '2ad104a99f4db4ec16faf016910562738522b0b63d9ab485358e8f6f95604708'
}
foreach ($arch in $digests.Keys) {
    $archive = "$state\$arch.tar.xz"
    $asset = "espressif/qemu/releases/download/esp-develop-9.2.2-20261109/qemu-$arch-softmmu-esp_develop_9.2.2_20261109-x86_64-w64-mingw32.tar.xz"
    foreach ($prefix in @('https://dl.espressif.com/github_assets/', 'https://github.com/')) {
        if ((Test-Path -LiteralPath $archive) -and (Get-FileHash -LiteralPath $archive).Hash -eq $digests[$arch]) { break }
        try { Invoke-WebRequest -UseBasicParsing -Uri ($prefix + $asset) -OutFile $archive -TimeoutSec 120 }
        catch { Write-Warning $_ }
    }
    if ((Get-FileHash -LiteralPath $archive).Hash -ne $digests[$arch]) { throw "SHA-256 mismatch for $arch" }
    New-Item -ItemType Directory -Path "$state\$arch" -Force | Out-Null
    tar.exe -xf $archive -C "$state\$arch"
    if ($LASTEXITCODE -ne 0) { throw "Unable to unpack $arch" }
}
Write-Host 'Local tools ready. Run node esp32.mjs build all'
