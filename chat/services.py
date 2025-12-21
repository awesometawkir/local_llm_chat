import requests
import json
import os
import time

# Global cache for the working URL
_WORKING_OLLAMA_URL = None

def get_ollama_url():
    """
    Determine the correct Ollama URL by testing candidates.
    Caches the result to avoid repeated probing.
    """
    global _WORKING_OLLAMA_URL
    if _WORKING_OLLAMA_URL:
        return _WORKING_OLLAMA_URL

    # Candidates to check
    candidates = []
    
    # 1. Environment Variable
    env_url = os.environ.get('OLLAMA_HOST')
    if env_url:
        candidates.append(env_url.rstrip('/'))
        
    # 2. Standard Defaults
    candidates.extend([
        "http://127.0.0.1:11434",
        "http://localhost:11434",
        "http://host.docker.internal:11434", # Docker
    ])

    print(f"DEBUG: Probing Ollama URLs: {candidates}")

    for url in candidates:
        api_url = f"{url}/api"
        try:
            # Short timeout for probing
            response = requests.get(f"{api_url}/tags", timeout=1)
            if response.status_code == 200:
                print(f"DEBUG: Successfully connected to Ollama at {api_url}")
                _WORKING_OLLAMA_URL = api_url
                return api_url
        except requests.RequestException:
            continue
    
    # Fallback if nothing works (will likely fail later, but return default)
    print("DEBUG: Could not connect to any Ollama URL. Defaulting to 127.0.0.1")
    return "http://127.0.0.1:11434/api"

def get_models():
    """Fetch available models from Ollama."""
    base_url = get_ollama_url()
    try:
        response = requests.get(f"{base_url}/tags", timeout=5)
        response.raise_for_status()
        data = response.json()
        models = data.get('models', [])
        return models
    except requests.RequestException as e:
        print(f"Error fetching models from {base_url}: {e}")
        return []

def chat_stream(model, messages, system_context=""):
    """
    Stream chat response from Ollama.
    Yields chunks of the response.
    """
    base_url = get_ollama_url()
    url = f"{base_url}/chat"
    
    # Inject Context if present
    if system_context:
        MAX_CONTEXT_CHARS = 20000
        truncated_note = ""
        if len(system_context) > MAX_CONTEXT_CHARS:
             system_context = system_context[:MAX_CONTEXT_CHARS] + "\n...[CONTENT TRUNCATED]..."
             truncated_note = " (Content truncated)."

        # Prepend system message with context
        context_message = {
            "role": "system", 
            "content": (
                f"Use the following Context to answer.\n"
                f"{truncated_note}\n\n"
                f"=== CONTEXT ===\n{system_context}\n=== END ===\n\n"
            )
        }
        messages.insert(0, context_message)

    payload = {
        "model": model,
        "messages": messages,
        "stream": True
    }
    
    try:
        with requests.post(url, json=payload, stream=True) as response:
            response.raise_for_status()
            for line in response.iter_lines():
                if line:
                    decoded_line = line.decode('utf-8')
                    try:
                        json_line = json.loads(decoded_line)
                        if 'message' in json_line:
                            yield json.dumps(json_line) + "\n"
                        elif json_line.get('done', False):
                            yield json.dumps(json_line) + "\n"
                    except json.JSONDecodeError:
                        continue
    except requests.RequestException as e:
        yield json.dumps({"error": f"Connection error: {str(e)}"}) + "\n"

def extract_facts(text):
    """
    Analyze text to extract permanent facts.
    """
    if len(text) < 10: return []
    
    base_url = get_ollama_url()
    url = f"{base_url}/generate"
    
    prompt = (
        f"Extract personal facts from this text as a list. If none, say 'None'.\n"
        f"Text: \"{text}\"\n"
    )

    try:
        # Use a lightweight model if possible, or just the first available?
        # Ideally we'd pass the model in. For now, we try 'qwen2.5:7b' or 'llama3.2:3b' or just 'mistral'
        # Let's dynamically pick one if possible, or hardcode a common one.
        # We'll stick to a hardcoded guess for now as 'model' arg isn't passed here yet.
        # Update: Let's use 'llama3.2:3b' as preference, else 'mistral'.
        
        payload = {
            "model": "llama3.2:3b", 
            "prompt": prompt,
            "stream": False
        }
        
        response = requests.post(url, json=payload, timeout=10)
        if response.status_code != 200: return []
        
        res_json = response.json()
        output = res_json.get('response', '').strip()
        
        if "None" in output or not output: return []
            
        facts = []
        for line in output.split('\n'):
            line = line.strip()
            if line.startswith('- ') or line.startswith('* '):
                 facts.append(line[2:].strip())
                 
        return facts

    except Exception as e:
        print(f"Extraction Error: {e}")
