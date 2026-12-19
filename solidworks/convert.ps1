[CmdletBinding()]
param([string]$InputFile, [switch]$Check)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
try {
    if (-not [Environment]::Is64BitProcess) { throw '请使用 64 位 Windows PowerShell。' }
    $clsid = (Get-Item -LiteralPath 'Registry::HKEY_CLASSES_ROOT\SldWorks.Application.34\CLSID').GetValue('')
    $command = (Get-Item -LiteralPath "Registry::HKEY_CLASSES_ROOT\CLSID\$clsid\LocalServer32").GetValue('')
    if ($command -notmatch '^"?(.+?\\SLDWORKS\.exe)"?(?:\s|$)') { throw '未找到 SOLIDWORKS 2026。' }
    $exe = Get-Item -LiteralPath $Matches[1] -ErrorAction Stop
    $redist = Join-Path $exe.DirectoryName 'api\redist'
    $dlls = @('sldworks', 'swconst') | ForEach-Object {
        $path = Join-Path $redist "SolidWorks.Interop.$_.dll"
        [void][Reflection.Assembly]::LoadFrom($path)
        $path
    }
    Add-Type -Path (Join-Path $PSScriptRoot 'StepExport.cs') -ReferencedAssemblies $dlls
    if ($Check) {
        Write-Output "SOLIDWORKS $($exe.VersionInfo.ProductVersion) / 64-bit COM / STEP API OK"
        Write-Output "This check does not start SOLIDWORKS or verify its license. Native conversion requires a working license."
        exit 0
    }

    if ([string]::IsNullOrWhiteSpace($InputFile)) {
        Add-Type -AssemblyName System.Windows.Forms
        $picker = New-Object System.Windows.Forms.OpenFileDialog
        $picker.Title = '选择一个本机零件或顶层装配体'
        $picker.Filter = 'SOLIDWORKS 模型|*.SLDPRT;*.SLDASM'
        try {
            if ($picker.ShowDialog() -ne 'OK') { exit 0 }
            $InputFile = $picker.FileName
        } finally { $picker.Dispose() }
    }
    $file = Get-Item -LiteralPath $InputFile
    if ($file -isnot [IO.FileInfo] -or $file.Extension -notin '.sldprt', '.sldasm' -or
        $file.FullName -notmatch '^[a-z]:\\[^:]+$' -or
        [IO.DriveInfo]::new($file.Directory.Root.Name).DriveType -eq 'Network') {
        throw '请选择本机磁盘上的一个 .SLDPRT 或 .SLDASM 文件。'
    }
    $stem = $file.BaseName
    if ($stem.Length -gt 60) { $stem = $stem.Substring(0, 60) }
    $tag = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8)
    $folder = Join-Path (Join-Path $PSScriptRoot 'exports') "$stem-$tag"
    $dest = Join-Path $folder "$stem.step"
    Write-Host '正在启动独立的 SOLIDWORKS 进程。若出现授权或首次启动窗口，请在窗口中完成操作。'
    [PiLab.StepExport]::ConvertFile($exe.FullName, $file.FullName, $dest)
    if ((Get-Content -LiteralPath $dest -TotalCount 1) -notmatch '^ISO-10303-21;' -or
        -not ((Get-Content -LiteralPath $dest -Tail 4) -match '^END-ISO-10303-21;')) {
        throw '导出文件缺少完整的 STEP 标记，请检查 SOLIDWORKS 的提示。'
    }
    Write-Host '将下面的 STEP 文件拖入 PiLab 模型导入区。'
    Write-Output $dest
    if (@(Get-ChildItem -LiteralPath $folder -File).Count -gt 1) {
        Write-Warning '本次生成了多个文件。若预览缺少零件，请用 SOLIDWORKS 导出单文件 STEP。'
    }
} catch {
    [Console]::Error.WriteLine($_.Exception.GetBaseException().Message)
    exit 1
}
