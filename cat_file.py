import os
path = r"d:\project\ollama\venv\Lib\site-packages\sslserver\management\commands\runsslserver.py"
if os.path.exists(path):
    with open(path, "r", encoding='utf-8') as f:
        print(f.read())
else:
    print("File not found")
