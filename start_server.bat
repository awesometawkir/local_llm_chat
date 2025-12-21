@echo off
cd /d "d:\project\ollama"
echo Starting server at %date% %time% >> startup_debug.log
"d:\project\ollama\venv\Scripts\python.exe" -u manage.py runserver 0.0.0.0:8011 >> startup_debug.log 2>&1
