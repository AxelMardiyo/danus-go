@echo off
cd /d "%~dp0.."
echo Memulai refresh sesi hari ini...
python -u seed\refresh_today.py
if errorlevel 1 (
  echo.
  echo [GAGAL] Pastikan Python terpasang dan .env.supabase sudah benar.
)
echo.
pause
