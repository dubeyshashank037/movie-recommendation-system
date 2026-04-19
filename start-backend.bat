@echo off
cd /d "%~dp0"
echo Starting Backend API...
python backend\ml_api.py
pause
