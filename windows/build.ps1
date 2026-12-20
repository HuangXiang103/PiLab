# Package only the reviewed Git index and verified upstream runtime archives.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
# npm can inherit a PowerShell 7 module path even when launching Windows PowerShell.
$env:PSModulePath = "$PSHOME\Modules;" + $env:PSModulePath
$root = Split-Path -Parent $PSScriptRoot
$cache = Join-Path $root '.state\exe-release'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.Drawing

function Invoke-PiLabBuild([string]$Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Build step failed: $Program ($LASTEXITCODE)" }
}
function Get-PiLabArchive([string]$Name,[string]$Url,[string]$Digest,[string]$Local = '') {
    $dest = Join-Path $cache $Name
    if (!$Local -or !(Test-Path -LiteralPath $Local) -or (Get-FileHash -LiteralPath $Local).Hash -ne $Digest) {
        if (!(Test-Path -LiteralPath $dest) -or (Get-FileHash -LiteralPath $dest).Hash -ne $Digest) {
            Invoke-PiLabBuild curl.exe @('-q','-fLsS','--proto','=https','--proto-redir','=https','--connect-timeout','20','--max-time','300','--retry','2','--output',$dest,$Url)
        }
    } else {
        Copy-Item -LiteralPath $Local -Destination $dest
    }
    if ((Get-FileHash -LiteralPath $dest).Hash -ne $Digest) { throw "Hash mismatch for $Name" }
    return $dest
}
function New-PiLabIcon([string]$Dest) {
    $stream = [IO.File]::Create($Dest)
    $w = New-Object IO.BinaryWriter($stream)
    $sizes = @(16,24,32,48,64,128,256)
    $w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
    $at = 6 + 16 * $sizes.Count
    $images = New-Object 'Collections.Generic.List[byte[]]'
    foreach ($n in $sizes) {
        $bmp = New-Object Drawing.Bitmap($n,$n)
        $g = [Drawing.Graphics]::FromImage($bmp)
        $g.SmoothingMode = 'AntiAlias'
        $g.ScaleTransform($n/40.0,$n/40.0)
        $brush = New-Object Drawing.SolidBrush([Drawing.Color]::FromArgb(25,40,70))
        $g.FillEllipse($brush,0,0,40,40)
        foreach ($face in @(@('#FFFFFF',6,13,20,5,34,13,20,20),@('#5389FF',6,16,19,23,19,36,6,28),@('#A9CAFF',21,23,34,16,34,28,21,36))) {
            $brush.Color = [Drawing.ColorTranslator]::FromHtml($face[0])
            $points = foreach ($p in 1,3,5,7) { New-Object Drawing.PointF($face[$p],$face[$p+1]) }
            $g.FillPolygon($brush,[Drawing.PointF[]]$points)
        }
        $m = New-Object IO.MemoryStream
        $bmp.Save($m,[Drawing.Imaging.ImageFormat]::Png)
        $bytes = $m.ToArray()
        $images.Add($bytes)
        $w.Write([byte]($n % 256)); $w.Write([byte]($n % 256)); $w.Write([uint16]0)
        $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([int]$bytes.Length); $w.Write([int]$at)
        $at += $bytes.Length
        $m.Dispose(); $brush.Dispose(); $g.Dispose(); $bmp.Dispose()
    }
    foreach ($bytes in $images) { $w.Write($bytes) }
    $w.Dispose()
}
Push-Location -LiteralPath $root
try {
    if (!(Test-Path -LiteralPath $compiler)) { throw 'Install the Windows .NET Framework 4.8 runtime.' }
    foreach ($p in @((Join-Path $root '.state'),$cache)) {
        [IO.Directory]::CreateDirectory($p) | Out-Null
        if ((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Linked path $p" }
    }
    Invoke-PiLabBuild node.exe @('test/source.cjs')
    $tree = (git write-tree)
    if ($LASTEXITCODE -or $tree -notmatch '^[a-f0-9]{40,64}$') { throw 'Cannot read the Git index.' }
    $temp = Join-Path $cache ([guid]::NewGuid().ToString('N'))
    $app = Join-Path $temp 'app'
    [IO.Directory]::CreateDirectory($app) | Out-Null
    $sources = Join-Path $temp 'sources.zip'
    Invoke-PiLabBuild git.exe @('archive','--format=zip','-o',$sources,$tree)
    [IO.Compression.ZipFile]::ExtractToDirectory($sources,$app,[Text.Encoding]::UTF8)
    $version = (Get-Content -LiteralPath (Join-Path $app 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Unexpected product version' }
    $bin = Join-Path $app 'runtime'
    [IO.Directory]::CreateDirectory($bin) | Out-Null
    $node = Get-PiLabArchive 'node.exe' 'https://nodejs.org/dist/v24.18.0/win-x64/node.exe' '9a4eb5f1c29c6a2e93852ead46b999e284a6a5ca8bab4d4e241d587d025a52de' (Get-Command node.exe).Path
    $notice = Get-PiLabArchive 'node-license.txt' 'https://raw.githubusercontent.com/nodejs/node/v24.18.0/LICENSE' '148eacf7863ef4329224a29398623077200a27194aa075569faf4a0a85566ca5'
    $python = Get-PiLabArchive 'python.zip' 'https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip' '52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964'
    $wv = Get-PiLabArchive 'webview.zip' 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4402.50/microsoft.web.webview2.1.0.4402.50.nupkg' 'ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b'
    Copy-Item -LiteralPath $node,$notice -Destination $bin
    [IO.Compression.ZipFile]::ExtractToDirectory($python,(Join-Path $bin 'python'))
    Add-Content -LiteralPath (Join-Path $bin 'python\python314._pth') -Encoding Ascii -Value ("`r`n..\..\setup")
    $nuget = [IO.Compression.ZipFile]::OpenRead($wv)
    try {
        foreach ($name in 'Core','WinForms') {
            $file = "Microsoft.Web.WebView2.$name.dll"
            [IO.Compression.ZipFileExtensions]::ExtractToFile($nuget.GetEntry("lib/net462/$file"),(Join-Path $app $file))
        }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($nuget.GetEntry('runtimes/win-x64/native/WebView2Loader.dll'),(Join-Path $app 'WebView2Loader.dll'))
        foreach ($file in 'LICENSE.txt','NOTICE.txt') {
            [IO.Compression.ZipFileExtensions]::ExtractToFile($nuget.GetEntry($file),(Join-Path $bin "WebView2-$file"))
        }
    } finally { $nuget.Dispose() }
    Push-Location -LiteralPath $app
    try {
        Invoke-PiLabBuild npm.cmd @('ci','--ignore-scripts','--no-audit','--no-fund','--prefer-offline','--include=dev','--include=optional')
        Invoke-PiLabBuild "$bin\node.exe" @('--input-type=module','-e',"import {ensureEditor} from './editor/build.mjs';ensureEditor()")
        Invoke-PiLabBuild "$bin\python\python.exe" @('-B','setup/install.py','--help')
        Invoke-PiLabBuild "$bin\python\python.exe" @('-B','-c','import esp, avr, tools, packages, prepare')
        if (!$env:PILAB_BROWSER) { $env:PILAB_BROWSER = 'msedge' }
        Invoke-PiLabBuild "$bin\node.exe" @('samples/generate.cjs','--verify')
        # The browser harness creates an empty scratch directory. Reject any files.
        $scratch = Join-Path $app '.state'
        if (Test-Path -LiteralPath $scratch) { [IO.Directory]::Delete($scratch, $false) }
        if (Test-Path -LiteralPath '.state') { throw 'Unexpected machine-specific state in package' }
    } finally { Pop-Location }
    $cs = Join-Path $app 'windows'
    $icon = Join-Path $temp 'PiLab.ico'
    New-PiLabIcon $icon
    $stamp = Join-Path $temp 'version.cs'
    $info = "using System.Reflection;[assembly:AssemblyTitle(`"PiLab`")][assembly:AssemblyProduct(`"PiLab`")][assembly:AssemblyVersion(`"$version.0`")][assembly:AssemblyFileVersion(`"$version.0`")]"
    [IO.File]::WriteAllText($stamp,$info)
    $options = @('/nologo','/utf8output','/codepage:65001','/target:winexe','/platform:x64','/optimize+','/debug-',
        "/win32icon:$icon","/win32manifest:$cs\app.manifest",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll',
        '/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll')
    Invoke-PiLabBuild $compiler ($options + @("/r:$app\Microsoft.Web.WebView2.Core.dll","/r:$app\Microsoft.Web.WebView2.WinForms.dll","/out:$app\PiLab.Desktop.exe",$stamp,"$cs\Desktop.cs"))
    $payload = Join-Path $temp 'app.zip'
    # Exclude upstream test keypairs and CAD test logs. Keep the single public
    # STEP fixture used by PiLab's own CAD regression suite.
    $zip = [IO.Compression.ZipFile]::Open($payload,[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($source in [IO.Directory]::EnumerateFiles($app,'*',[IO.SearchOption]::AllDirectories)) {
            $entry = $source.Substring($app.Length + 1).Replace('\','/')
            if ($entry.StartsWith('node_modules/ssh2/test/')) { continue }
            if ($entry.StartsWith('node_modules/occt-import-js/test/') -and
                    $entry -ne 'node_modules/occt-import-js/test/testfiles/cax-if/as1_pe_203.stp') { continue }
            if ($entry -match '(^|/)(\.state|\.git|\.env|\.npmrc|dev_key|known_hosts)(/|$)|\.(key|pem|pfx|token|img|qcow2|log|bak)$') {
                throw "Unexpected file in desktop package: $entry"
            }
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$source,$entry)
        }
    } finally { $zip.Dispose() }
    $digest = (Get-FileHash -LiteralPath $payload).Hash
    [IO.File]::WriteAllText($stamp,$info+"internal static class Bundle { internal const string Digest=`"$digest`";internal const string Version=`"$version`"; }")
    $name = "PiLab-$version-windows-x64.exe"
    $out = Join-Path $temp $name
    Invoke-PiLabBuild $compiler ($options + @("/resource:$payload,PiLab.zip","/out:$out",$stamp,"$cs\Bootstrap.cs"))
    $hash = (Get-FileHash -LiteralPath $out).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText("$out.sha256","$hash  $name`n",[Text.Encoding]::ASCII)
    Write-Host "Tree $tree"
    Write-Host "SHA256 $hash"
    Write-Host "Package $out"
} finally { Pop-Location }
