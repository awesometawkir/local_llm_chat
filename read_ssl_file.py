path = r"D:\project\ollama\venv\Lib\site-packages\sslserver\management\commands\runsslserver.py"
try:
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    with open("trace_runsslserver.txt", "w", encoding="utf-8") as f:
        f.write(content)
    print("File content copied to trace_runsslserver.txt")
except Exception as e:
    print(f"Error: {e}")
