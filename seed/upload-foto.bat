@echo off
cd /d "%~dp0.."
echo Memulai upload foto produk seeder...
python -u seed\seed_photos.py --force
if errorlevel 1 (
  echo.
  echo [GAGAL] Pastikan Python terpasang dan .env.supabase sudah benar.
)
echo.
pause
