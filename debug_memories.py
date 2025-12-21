
import os
import django
import sys

# Setup Django environment
sys.path.append('d:\\project\\ollama')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ollama_chat.settings')
django.setup()

from chat.models import MemoryItem

print(f"Total Memory Items: {MemoryItem.objects.count()}")
for item in MemoryItem.objects.all():
    print(f"ID: {item.id} | Source: {item.source} | Content Length: {len(item.content)}")
    print(f"Content Preview: {item.content[:100]}...")
