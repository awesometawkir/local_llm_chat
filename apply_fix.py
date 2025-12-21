import os

target_path = r"D:\project\ollama\venv\Lib\site-packages\sslserver\management\commands\runsslserver.py"
source_path = r"D:\project\ollama\trace_runsslserver.txt"

# Defined the bad block (exactly as seen in trace)
bad_block = """class SecureHTTPServer(ThreadedWSGIServer):
    def __init__(self, address, handler_cls, certificate, key, ipv6=False):
        super(SecureHTTPServer, self).__init__(address, handler_cls, ipv6=ipv6)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(self.certfile, self.keyfile)
        self.socket = context.wrap_socket(self.socket, server_side=True)
                                      keyfile=key, server_side=True,
                                      ssl_version=_ssl_version,
                                      cert_reqs=ssl.CERT_NONE)"""

# Define the good block
good_block = """class SecureHTTPServer(ThreadedWSGIServer):
    def __init__(self, address, handler_cls, certificate, key, ipv6=False):
        super(SecureHTTPServer, self).__init__(address, handler_cls, ipv6=ipv6)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(certificate, key)
        self.socket = context.wrap_socket(self.socket, server_side=True)"""

try:
    with open(source_path, "r", encoding="utf-8") as f:
        content = f.read()
    
    if bad_block in content:
        new_content = content.replace(bad_block, good_block)
        with open(target_path, "w", encoding="utf-8") as f:
            f.write(new_content)
        print("Successfully patched runsslserver.py")
    else:
        print("Could not find the bad block in trace file. Patch failed.")
        # Debugging: print a snippet to see what's wrong
        start_idx = content.find("class SecureHTTPServer")
        if start_idx != -1:
             print("Found snippet:")
             print(content[start_idx:start_idx+500])

except Exception as e:
    print(f"Error: {e}")
