from chat import services
print("Testing services.get_models()...")
try:
    models = services.get_models()
    print(f"Models found: {models}")
except Exception as e:
    print(f"Error calling get_models: {e}")
