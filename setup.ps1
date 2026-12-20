# Run from a Windows x64 checkout. No elevation, global npm installs, or writes
# to an existing Arduino or VS Code installation are required.
[CmdletBinding()]
param(
    [ValidateSet('Preview', 'Pi', 'MCU', 'Full')]
    [string]$Profile = 'Preview',
    [string]$PythonExe = 'python.exe',
    [int]$SshPort = 0,
    [switch]$SkipBuild,
    [switch]$BundledRuntime
)
$ErrorActionPreference = 'Stop'
function Invoke-PiLabTool {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "PiLab setup failed in $Program ($LASTEXITCODE)" }
}
Push-Location -LiteralPath $PSScriptRoot
$originalPath = $env:Path
try {
    if (-not [Environment]::Is64BitOperatingSystem) { throw 'Use a 64-bit Windows host.' }
    if ($BundledRuntime) {
        $env:Path = (Join-Path $PSScriptRoot 'runtime') + ';' + $env:Path
        $PythonExe = Join-Path $PSScriptRoot 'runtime\python\python.exe'
        foreach ($file in 'runtime\node.exe','runtime\python\python.exe','node_modules\ws\package.json') {
            if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $file) -PathType Leaf)) {
                throw "Missing desktop runtime file: $file"
            }
        }
    }
    Invoke-PiLabTool 'node.exe' @('-e',"const [x,y]=process.versions.node.split('.').map(Number);if(x<22||x===22&&y<13)throw Error('Use Node >=22.13')")
    if ($Profile -ne 'Preview') {
        Invoke-PiLabTool $PythonExe @('-c',"import sys; assert sys.version_info >= (3,12), 'Use Python >=3.12'")
    }
    if ($BundledRuntime) {
        Write-Host 'Using the included Windows runtime and locked dependencies.'
    } elseif (Test-Path -LiteralPath 'node_modules') {
        Invoke-PiLabTool 'npm.cmd' @('install','--ignore-scripts','--no-fund','--no-audit')
    } else {
        Invoke-PiLabTool 'npm.cmd' @('ci','--ignore-scripts','--no-fund','--no-audit')
    }
    Invoke-PiLabTool 'node.exe' @('--input-type=module','-e',"import {ensureEditor} from './editor/build.mjs';ensureEditor()")
    if ($Profile -eq 'Full' -or $Profile -eq 'Pi') {
        $arguments = @('-B','-u','setup/install.py','all')
        if ($SshPort -ne 0) { $arguments += @('--ssh-port', [string]$SshPort) }
        Invoke-PiLabTool $PythonExe $arguments
    }
    if ($Profile -eq 'Full' -or $Profile -eq 'MCU') {
        Invoke-PiLabTool $PythonExe @('-B','-u','setup/avr.py')
        & "$PSScriptRoot\stm32\install.ps1"
        & "$PSScriptRoot\stm32\install-renode.ps1"
        Invoke-PiLabTool $PythonExe @('-B','-u','setup/esp.py')
        if (-not $SkipBuild) {
            foreach ($family in 'stm32','avr','pico','esp32') {
                Invoke-PiLabTool 'node.exe' @("$family/$family.mjs",'build','all')
            }
        }
    }
    Invoke-PiLabTool 'node.exe' @('doctor.mjs','--en')
    $start = switch ($Profile) {
        Preview { 'npm run preview' }
        MCU { 'npm run mcu' }
        default { 'npm start' }
    }
    if ($BundledRuntime) {
        Write-Host 'Setup complete. Select a mode in the PiLab window.'
    } else {
        Write-Host "Setup done. Start PiLab with $start"
    }
} finally {
    if ($BundledRuntime) { $env:Path = $originalPath }
    Pop-Location
}
