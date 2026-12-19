# Keep portable tools in the current checkout. Retry a previously interrupted
# extraction, and never replace a working tool while an emulation is running.
function Install-PiLabToolArchive {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$Folder,
        [Parameter(Mandatory)][string]$VersionFolder,
        [Parameter(Mandatory)][string]$Program,
        [Parameter(Mandatory)][uri]$Url,
        [Parameter(Mandatory)][string]$Sha256
    )
    $ErrorActionPreference = 'Stop'
    $path = Split-Path -Parent $PSScriptRoot
    foreach ($component in '.state', $Folder, $VersionFolder) {
        if ($component -notmatch '^[a-zA-Z0-9._-]+$' -or $component -in '.', '..') { throw 'Invalid tool directory name' }
        $path = Join-Path $path $component
        if (Test-Path -LiteralPath $path) {
            $entry = Get-Item -Force -LiteralPath $path
            if (-not $entry.PSIsContainer -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                throw "Refusing a linked or invalid tool directory at $component"
            }
        } elseif ($component -ne $VersionFolder) {
            [void][IO.Directory]::CreateDirectory($path)
        }
    }
    $exe = Join-Path $path $Program
    $target = Split-Path -Parent $path
    $pending = Join-Path $target ".$VersionFolder.incomplete"
    if ((Test-Path -LiteralPath $exe -PathType Leaf) -and -not (Test-Path -LiteralPath $pending)) {
        Write-Host "$VersionFolder already installed."
        return $exe
    }
    $archive = Join-Path $target ([IO.Path]::GetFileName($Url.AbsolutePath))
    if ((Test-Path -LiteralPath $archive) -and
        ((Get-Item -Force -LiteralPath $archive).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Refusing a linked archive'
    }
    if (-not (Test-Path -LiteralPath $archive -PathType Leaf) -or
        (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $Sha256) {
        Write-Host "Downloading $VersionFolder"
        curl.exe -fsSL --proto '=https' --proto-redir '=https' --retry 3 --connect-timeout 20 --max-time 1200 -o $archive $Url.AbsoluteUri
        if ($LASTEXITCODE -ne 0) { throw "Download failed for $VersionFolder" }
        if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $Sha256) {
            throw "Checksum mismatch for $VersionFolder"
        }
    }
    Write-Host "Extracting $VersionFolder"
    if (-not (Test-Path -LiteralPath $pending)) {
        [IO.File]::Open($pending, 'CreateNew', 'Write').Dispose()
    }
    tar.exe -xf $archive -C $target
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $exe -PathType Leaf)) {
        throw "Extraction failed for $VersionFolder"
    }
    Remove-Item -LiteralPath $pending -Force
    return $exe
}
