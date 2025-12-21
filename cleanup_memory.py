import os
import django
import sys

sys.path.append(r'd:\project\ollama')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ollama_chat.settings')
django.setup()

from chat.models import MemoryItem

print("Scanning for corrupted/large memory items...")
items = MemoryItem.objects.all()
deleted_count = 0
for m in items:
    # Heuristic: Delete items > 2000 chars (likely full book dumps)
    # Heuristic: Delete items with "LL II NN UU XX" (OCR artifacts)
    if len(m.content) > 2000:
        print(f"Deleting LARGE memory ({len(m.content)} chars): {m.source}")
        m.delete()
        deleted_count += 1
    elif "LL II NN" in m.content or "B B A A" in m.content:
        print(f"Deleting CORRUPTED memory: {m.source}")
        m.delete()
        deleted_count += 1

print(f"Cleanup complete. Deleted {deleted_count} items.")
