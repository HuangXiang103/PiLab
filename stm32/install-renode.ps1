$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path -Parent $PSScriptRoot) 'setup\ToolArchive.ps1')
$version = '1.17.1'
$parameters = @{
    Folder = 'renode'
    VersionFolder = "renode_${version}-portable"
    Program = 'renode.exe'
    Url = "https://github.com/renode/renode/releases/download/v$version/renode-$version.windows-portable.zip"
    Sha256 = '226e7f984e9532847733ef3befe11063a225991e6ad7e7c1423d1f59edf2e744'
}
$exe = Install-PiLabToolArchive @parameters
Write-Host "Renode $version ready."
