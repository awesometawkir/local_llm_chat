import os
import ssl

path = r"d:\project\ollama\venv\Lib\site-packages\sslserver\management\commands\runsslserver.py"

try:
    with open(path, "r", encoding="utf-8") as f:
        lines = f.readlines()

    new_lines = []
    patched = False
    
    for line in lines:
        if "ssl.wrap_socket(self.socket," in line:
            # Found the line! Replace it with valid 3.12 code.
            # Assuming 8 spaces indentation based on observation
            new_lines.append("        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)\n")
            new_lines.append("        context.load_cert_chain(self.certfile, self.keyfile)\n")
            new_lines.append("        self.socket = context.wrap_socket(self.socket, server_side=True)\n")
            patched = True
        else:
            new_lines.append(line)

    if patched:
        with open(path, "w", encoding="utf-8") as f:
            f.writelines(new_lines)
        print("Successfully patched runsslserver.py for Python 3.12")
    else:
        print("Target line not found, maybe already patched?")

except Exception as e:
    print(f"Error patching: {e}")
