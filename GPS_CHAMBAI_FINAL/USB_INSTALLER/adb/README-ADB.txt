================================================================================
PORTABLE ADB (ANDROID DEBUG BRIDGE) DIRECTORY
================================================================================

How USB-Install.bat locates ADB on Windows:
1. Checks this folder (/GPS_CHAMBAI_FINAL/USB_INSTALLER/adb/adb.exe).
2. Checks %LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe.
3. Checks Windows system PATH.
4. If not found, USB-Install.bat automatically runs Setup-Portable-ADB.ps1 to
   download the official Google Windows Platform Tools package from:
   https://dl.google.com/android/repository/platform-tools-latest-windows.zip

Manual Offline Setup (if the Windows PC has no internet connection):
1. Download platform-tools-latest-windows.zip from Google on any PC.
2. Copy these 3 files into this folder (/GPS_CHAMBAI_FINAL/USB_INSTALLER/adb/):
   - adb.exe
   - AdbWinApi.dll
   - AdbWinUsbApi.dll
3. Double-click USB-Install.bat.
================================================================================
