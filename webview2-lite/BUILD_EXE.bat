@echo off
title Build Photo4x6Print.exe (Original Form1 + Ads + Integrity Guard)
echo.
echo ================================================================
echo  Photo 4x6 Print — Original WinForms + Ads-Only .EXE Builder
echo ================================================================
echo.

where dotnet >nul 2>nul
if errorlevel 1 (
  echo [ERROR] .NET 8 SDK nahi mila!
  echo Kripya yahan se install karein:
  echo https://dotnet.microsoft.com/en-us/download/dotnet/8.0
  echo.
  pause
  exit /b 1
)

echo Building single-file Photo4x6Print.exe (~2-3 MB) ...
dotnet publish Photo4x6Print.csproj -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o output

if errorlevel 1 (
  echo.
  echo [FAILED] Build fail ho gaya. Upar error check karein.
  pause
  exit /b 1
)

echo Generating SHA-256 integrity checksum...
powershell -NoProfile -Command "$h = (Get-FileHash 'output\Photo4x6Print.exe' -Algorithm SHA256).Hash.ToLower(); \"$h  Photo4x6Print.exe\" | Set-Content -Path 'output\Photo4x6Print.exe.sha256' -NoNewline"

echo.
echo [SUCCESS] Build complete!
echo Output EXE: %cd%\output\Photo4x6Print.exe
echo Checksum  : %cd%\output\Photo4x6Print.exe.sha256
echo.
explorer output
pause
