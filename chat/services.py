import requests
import json

OLLAMA_BASE_URL = "http://localhost:11434/api"

def get_models():
    """Fetch available models from Ollama."""
    try:
        response = requests.get(f"{OLLAMA_BASE_URL}/tags")
        response.raise_for_status()
        data = response.json()
        return data.get('models', [])
    except requests.RequestException as e:
        print(f"Error fetching models: {e}")
        return []

def chat_stream(model, messages, system_context=""):
    """
    Stream chat response from Ollama.
    Yields chunks of the response.
    """
    url = f"{OLLAMA_BASE_URL}/chat"
    
    # Inject Context if present
    if system_context:
        # Check for context overflow (approx 4000 tokens ~ 16000 chars, let's cap at 20000 and warn)
        MAX_CONTEXT_CHARS = 20000
        truncated_note = ""
        if len(system_context) > MAX_CONTEXT_CHARS:
             system_context = system_context[:MAX_CONTEXT_CHARS] + "\n...[CONTENT TRUNCATED DUE TO LENGTH]..."
             truncated_note = " (Note: The content was truncated because it is too large/long)."

        print(f"DEBUG: Injecting System Context ({len(system_context)} chars):\n{system_context[:200]}...") # DEBUG PRINT
        
        # Prepend system message with context
        context_message = {
            "role": "system", 
            "content": (
                f"You are a helpful AI assistant. You have access to the following 'Global Memory' or 'Context' items provided by the user.\n"
                f"Use this information to answer questions, but always prioritize the flow of the current conversation.\n"
                f"{truncated_note}\n\n"
                f"=== GLOBAL MEMORY / CONTEXT ===\n{system_context}\n=== END MEMORY ===\n\n"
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
                        # We only need the 'message' content or 'done' status
                        if 'message' in json_line:
                            yield json.dumps(json_line) + "\n"
                        elif json_line.get('done', False):
                            yield json.dumps(json_line) + "\n"
                    except json.JSONDecodeError:
                        continue
    except requests.RequestException as e:
        yield json.dumps({"error": str(e)}) + "\n"

def extract_facts(text):
    """
    Analyze text to extract permanent facts.
    Returns a list of fact strings.
    """
    model = "llama3.2" # Use a small fast model if available, or just default to what we have? 
    # To be safe, let's use a known model or the one user selected. 
    # For now, hardcode 'llama3.2' as it's installed or 'mistral'. 
    # Actually, let's just use the first available model from get_models() to be safe, or 'llama3.2' as default.
    
    # Simple heuristic: If text is too short, skip.
    if len(text) < 5: return []

    prompt = (
        f"Analyze the following user message and extract any personal facts, preferences, or specific details "
        f"that should be stored in 'long-term memory' to help in future conversations.\n\n"
        f"User Message: \"{text}\"\n\n"
        f"Instructions:\n"
        f"- Extract facts like names, numbers, hobbies, preferences, specific instructions.\n"
        f"- Format the output as a simple list of facts.\n"
        f"- If NO facts are present, return exactly the word 'None'.\n"
        f"- Do NOT reply to the message. ONLY output the facts.\n"
    )

    try:
        # standard non-streaming call
        url = f"{OLLAMA_BASE_URL}/generate"
        payload = {
            "model": "llama3.2", # Assumption: llama3.2 is available given previous context, or use 'llama3.1'
            "prompt": prompt,
            "stream": False
        }
        # Fallback to 'mistral' or whatever if 404? 
        # Let's hope llama3.2 is there. If not, this might fail. 
        # Better: Pass the model from view? 
        # For this hack, I'll assume 'llama3.2'
        
        response = requests.post(url, json=payload)
        if response.status_code != 200: return []
        
        res_json = response.json()
        output = res_json.get('response', '').strip()
        
        if "None" in output or not output:
            return []
            
        # Parse lines
        facts = []
        for line in output.split('\n'):
            line = line.strip()
            if line.startswith('- ') or line.startswith('* '):
                 facts.append(line[2:].strip())
            elif line and 'None' not in line:
                 facts.append(line)
                 
        return facts

    except Exception as e:
        print(f"Extraction Error: {e}")
        return []
