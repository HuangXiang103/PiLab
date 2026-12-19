$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path -Parent $PSScriptRoot) 'setup\ToolArchive.ps1')
$version = '15.2.1-1.1'
$tool = "xpack-arm-none-eabi-gcc-$version"
$parameters = @{
    Folder = 'arm-toolchain'
    VersionFolder = $tool
    Program = 'bin\arm-none-eabi-gcc.exe'
    Url = "https://github.com/xpack-dev-tools/arm-none-eabi-gcc-xpack/releases/download/v$version/$tool-win32-x64.zip"
    Sha256 = 'bae6a3d1667697ce750c3b13d6d26d80973ecedc2cc87bf04869e83447fd93ea'
}
$exe = Install-PiLabToolArchive @parameters
& $exe --version
if ($LASTEXITCODE -ne 0) { throw 'Arm GCC version check failed' }
