# Setup-Portable-ADB.ps1
# Automatically downloads and extracts official Google Android SDK Platform Tools (adb.exe)
# into /GPS_CHAMBAI_FINAL/USB_INSTALLER/adb/ if not already installed on the Windows PC.

$ErrorActionPreference = "Stop"
$TargetDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ZipPath = Join-Path $TargetDir "platform-tools-latest-windows.zip"
$Url = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip"

Write-Host "Downloading official Google Android Platform Tools (ADB)..." -ForegroundColor Cyan
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -Uri $Url -OutFile $ZipPath -UseBasicParsing

Write-Host "Extracting adb.exe, AdbWinApi.dll, and AdbWinUsbApi.dll..." -ForegroundColor Cyan
Expand-Archive -Path $ZipPath -DestinationPath $TargetDir -Force

$ExtractedDir = Join-Path $TargetDir "platform-tools"
if (Test-Path $ExtractedDir) {
    Get-ChildItem -Path $ExtractedDir -File | ForEach-Object {
        Copy-Item -Path $_.FullName -Destination (Join-Path $TargetDir $_.Name) -Force
    }
}

Remove-Item -Path $ZipPath -Force -ErrorAction SilentlyContinue
Write-Host "Portable ADB is ready in: $TargetDir" -ForegroundColor Green
