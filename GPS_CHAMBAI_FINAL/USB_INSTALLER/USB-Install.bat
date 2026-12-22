@echo off
setlocal EnableDelayedExpansion
title GPS Chambai v1.6.5 (build078) - Direct USB APK Installer (pk.edu.gpschambai.schoolapp)
color 0A

echo ============================================================================
echo   GPS CHAMBAI KOHAT - STANDALONE ANDROID USB INSTALLER (v1.6.5 / build078)
echo   Package ID  : pk.edu.gpschambai.schoolapp
echo   Version      : 1.6.5 (versionCode 78 / build078)
echo   Build Mode  : Production Release (Signed v1 JAR + v2 APK Signature Block)
echo   Data Safety : In-place upgrade preserving all school database ^& storage
echo ============================================================================
echo.

set "SCRIPT_DIR=%~dp0"
set "APK_PATH="

if exist "%SCRIPT_DIR%GPS_Chambai_Kohat_1.6.5.apk" (
    set "APK_PATH=%SCRIPT_DIR%GPS_Chambai_Kohat_1.6.5.apk"
) else if exist "%SCRIPT_DIR%..\APK\GPS_Chambai_Kohat_1.6.5.apk" (
    set "APK_PATH=%SCRIPT_DIR%..\APK\GPS_Chambai_Kohat_1.6.5.apk"
) else if exist "%SCRIPT_DIR%APK\GPS_Chambai_Kohat_1.6.5.apk" (
    set "APK_PATH=%SCRIPT_DIR%APK\GPS_Chambai_Kohat_1.6.5.apk"
) else (
    color 0C
    echo [ERROR] Could not find GPS_Chambai_Kohat_1.6.5.apk!
    echo Expected path: "%SCRIPT_DIR%GPS_Chambai_Kohat_1.6.5.apk"
    echo Please ensure you extracted all files from GPS_Chambai_Kohat_1.6.5_USB_Installer.zip.
    pause
    exit /b 1
)

for %%A in ("%APK_PATH%") do set "APK_SIZE=%%~zA"
echo [1/5] Located Latest Release APK (v1.6.5 / build078):
echo       File : GPS_Chambai_Kohat_1.6.5.apk
echo       Path : "%APK_PATH%"
echo       Size : %APK_SIZE% bytes
echo.

:: Locate ADB (1. Bundled portable adb folder, 2. Local Android SDK, 3. System PATH, 4. Auto-download)
set "ADB_EXE="
if exist "%SCRIPT_DIR%adb\adb.exe" (
    set "ADB_EXE=%SCRIPT_DIR%adb\adb.exe"
) else if exist "%SCRIPT_DIR%adb\platform-tools\adb.exe" (
    set "ADB_EXE=%SCRIPT_DIR%adb\platform-tools\adb.exe"
) else if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" (
    set "ADB_EXE=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
) else (
    where adb >nul 2>nul
    if !errorlevel! equ 0 (
        for /f "delims=" %%i in ('where adb') do (
            if not defined ADB_EXE set "ADB_EXE=%%i"
        )
    )
)

if not defined ADB_EXE (
    echo [2/5] Portable ADB not found locally. Bootstrapping official Google Android Platform Tools...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%adb\Setup-Portable-ADB.ps1"
    if exist "%SCRIPT_DIR%adb\adb.exe" (
        set "ADB_EXE=%SCRIPT_DIR%adb\adb.exe"
    ) else if exist "%SCRIPT_DIR%adb\platform-tools\adb.exe" (
        set "ADB_EXE=%SCRIPT_DIR%adb\platform-tools\adb.exe"
    ) else (
        color 0E
        echo.
        echo [PREREQUISITE REQUIRED] Android Debug Bridge ^(adb.exe^) was not found and could not be downloaded automatically.
        echo Please download official Google Platform Tools from:
        echo   https://dl.google.com/android/repository/platform-tools-latest-windows.zip
        echo Extract adb.exe, AdbWinApi.dll, and AdbWinUsbApi.dll into:
        echo   "%SCRIPT_DIR%adb\"
        echo Then re-run USB-Install.bat.
        pause
        exit /b 1
    )
)

echo [2/5] Using ADB executable:
echo       "%ADB_EXE%"
"%ADB_EXE%" start-server >nul 2>nul
echo.

:CHECK_DEVICE
echo [3/5] Scanning for USB-connected Android devices...
set "DEVICE_SERIAL="
set "DEVICE_STATE="

for /f "skip=1 tokens=1,2" %%a in ('"%ADB_EXE%" devices') do (
    if not "%%a"=="" (
        if not "%%a"=="*" (
            set "DEVICE_SERIAL=%%a"
            set "DEVICE_STATE=%%b"
        )
    )
)

if not defined DEVICE_SERIAL (
    color 0E
    echo.
    echo ============================================================================
    echo   NO ANDROID DEVICE DETECTED OVER USB
    echo ============================================================================
    echo   Please follow these steps on your Android phone or tablet:
    echo   1. Connect your Android device to this Windows PC using a data USB cable.
    echo   2. Open Settings ^> About Phone and tap "Build Number" 7 times to enable
    echo      Developer Options.
    echo   3. Open Settings ^> System ^> Developer Options and turn ON "USB Debugging".
    echo   4. Set USB mode to "File Transfer (MTP)" or "PTP" if prompted.
    echo ============================================================================
    echo.
    choice /c RQ /m "Press [R] to Retry scanning or [Q] to Quit"
    if errorlevel 2 exit /b 1
    color 0A
    echo.
    goto CHECK_DEVICE
)

if /i "%DEVICE_STATE%"=="unauthorized" (
    color 0E
    echo.
    echo ============================================================================
    echo   USB DEBUGGING AUTHORIZATION REQUIRED ON DEVICE [%DEVICE_SERIAL%]
    echo ============================================================================
    echo   Your Android device is connected, but USB Debugging is not yet authorized.
    echo.
    echo   ACTION REQUIRED ON YOUR PHONE SCREEN NOW:
    echo   1. Unlock your Android phone screen.
    echo   2. Look for the popup: "Allow USB debugging?"
    echo   3. Check "Always allow from this computer".
    echo   4. Tap "Allow" ^(or "OK"^).
    echo ============================================================================
    echo.
    choice /c RQ /m "After tapping Allow on your phone, press [R] to Retry or [Q] to Quit"
    if errorlevel 2 exit /b 1
    color 0A
    echo.
    goto CHECK_DEVICE
)

if /i not "%DEVICE_STATE%"=="device" (
    color 0E
    echo [WARNING] Device "%DEVICE_SERIAL%" reported state "%DEVICE_STATE%".
    echo Please reconnect the USB cable and ensure USB Debugging is enabled.
    choice /c RQ /m "Press [R] to Retry or [Q] to Quit"
    if errorlevel 2 exit /b 1
    goto CHECK_DEVICE
)

:: Gather connected device information
for /f "delims=" %%m in ('"%ADB_EXE%" -s "%DEVICE_SERIAL%" shell getprop ro.product.manufacturer 2^>nul') do set "DEV_MANUF=%%m"
for /f "delims=" %%m in ('"%ADB_EXE%" -s "%DEVICE_SERIAL%" shell getprop ro.product.model 2^>nul') do set "DEV_MODEL=%%m"
for /f "delims=" %%m in ('"%ADB_EXE%" -s "%DEVICE_SERIAL%" shell getprop ro.build.version.release 2^>nul') do set "DEV_ANDROID=%%m"
for /f "delims=" %%m in ('"%ADB_EXE%" -s "%DEVICE_SERIAL%" shell getprop ro.build.version.sdk 2^>nul') do set "DEV_SDK=%%m"
for /f "delims=" %%m in ('"%ADB_EXE%" -s "%DEVICE_SERIAL%" shell getprop ro.product.cpu.abi 2^>nul') do set "DEV_ABI=%%m"

echo [4/5] Connected Android Device Verified ^& Authorized:
echo       Serial Number  : %DEVICE_SERIAL%
echo       Manufacturer   : %DEV_MANUF%
echo       Device Model   : %DEV_MODEL%
echo       Android OS     : Android %DEV_ANDROID% (API Level %DEV_SDK%)
echo       CPU ABI        : %DEV_ABI%
echo.

echo [5/5] Installing GPS_Chambai_Kohat_1.6.5.apk (Version 1.6.5 / versionCode 78 / build078)...
echo       Command: adb -s %DEVICE_SERIAL% install -r "%APK_PATH%"
echo       (In-place upgrade preserving all existing school records, fonts ^& photos)
echo.

set "ADB_LOG=%TEMP%\gps_chambai_adb_install_v155.log"
"%ADB_EXE%" -s "%DEVICE_SERIAL%" install -r "%APK_PATH%" > "%ADB_LOG%" 2>&1
set "INSTALL_RC=%errorlevel%"
type "%ADB_LOG%"

echo.
if %INSTALL_RC% equ 0 (
    del /q "%ADB_LOG%" >nul 2>nul
    color 0A
    echo ============================================================================
    echo   [SUCCESS] GPS CHAMBAI v1.6.5 (build078) INSTALLED SUCCESSFULLY!
    echo ============================================================================
    echo   Package Name : pk.edu.gpschambai.schoolapp
    echo   Version      : 1.6.5 ^(versionCode 78 / build078^)
    echo   APK Installed: GPS_Chambai_Kohat_1.6.5.apk
    echo   Data Status  : Existing database ^& storage preserved intact.
    echo   Standalone   : Runs 100%% offline on device without PC or Android Studio.
    echo.
    echo   Launching GPS Chambai v1.6.5 on %DEV_MODEL%...
    "%ADB_EXE%" -s "%DEVICE_SERIAL%" shell am start -n pk.edu.gpschambai.schoolapp/.MainActivity >nul 2>nul
    echo   You may now safely disconnect the USB cable.
    echo ============================================================================
    pause
    exit /b 0
) else (
    color 0C
    findstr /i "INSTALL_FAILED_UPDATE_INCOMPATIBLE" "%ADB_LOG%" >nul 2>nul
    if !errorlevel! equ 0 (
        echo ============================================================================
        echo   [SIGNATURE MISMATCH DETECTED - INSTALLATION STOPPED SAFELY]
        echo ============================================================================
        echo   Android reported: INSTALL_FAILED_UPDATE_INCOMPATIBLE
        echo   The version currently installed on your phone was signed with a different
        echo   certificate than this release package.
        echo.
        echo   To protect your school database and internal storage, this installer has
        echo   STOPPED without modifying or removing your existing application data.
        echo   Please export a full backup from Other ^> Backup ^& Restore on your phone
        echo   before manually replacing the application.
        echo ============================================================================
        del /q "%ADB_LOG%" >nul 2>nul
        pause
        exit /b %INSTALL_RC%
    )
    del /q "%ADB_LOG%" >nul 2>nul
    echo ============================================================================
    echo   [INSTALLATION FAILED] ADB returned exit code %INSTALL_RC%.
    echo ============================================================================
    echo   Common Causes ^& Solutions:
    echo   1. Check that your phone has at least 100 MB of free internal storage.
    echo   2. Ensure "Install via USB" / "Verify apps over USB" allows installation
    echo      in Developer Options ^(especially on Xiaomi/MIUI, Vivo, Oppo, Infinix^).
    echo   3. NOTE: This installer NEVER automatically clears or removes your existing
    echo      app data in order to protect your school database records.
    echo ============================================================================
    pause
    exit /b %INSTALL_RC%
)
