@echo off
rem Creates the desktop shortcut for the game service panel.
rem This bat is pure ASCII on purpose: cmd parses bat files in the OEM
rem codepage, so Chinese text here would be mojibake. Chinese output
rem lives in create-desktop-shortcut.ps1 (UTF-8 with BOM).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0create-desktop-shortcut.ps1"
pause
