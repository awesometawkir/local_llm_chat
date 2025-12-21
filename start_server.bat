@echo off
cd /d "d:\project\ollama"
call venv\Scripts\activate.bat
echo Starting server at %date% %time% >> startup_debug.log
python -u manage.py runsslserver 0.0.0.0:8011 >> startup_debug.log 2>&1
