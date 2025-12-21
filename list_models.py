import requests

try:
    url = "http://localhost:11434/api/tags"
    res = requests.get(url)
    if res.status_code == 200:
        data = res.json()
        models = data.get('models', [])
        print(f"Found {len(models)} models:")
        for m in models:
            print(f"- {m['name']} ({m['size'] / 1024 / 1024 / 1024:.2f} GB)")
    else:
        print(f"Error: {res.status_code} - {res.text}")
except Exception as e:
    print(f"Exception: {e}")
