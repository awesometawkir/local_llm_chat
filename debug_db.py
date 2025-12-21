import os
import django
import sys

sys.path.append(r'd:\project\ollama')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ollama_chat.settings')
django.setup()

from chat.models import ChatSession, ChatMessage, MemoryItem

print(f"Sessions: {ChatSession.objects.count()}")
for s in ChatSession.objects.order_by('-updated_at')[:5]:
    try:
        print(f" - [{s.id}] {s.title.encode('utf-8', 'ignore').decode('utf-8')} (Msgs: {s.messages.count()})")
    except: print(f" - [{s.id}] (Title Error)")

print(f"\nMemories: {MemoryItem.objects.count()}")
for m in MemoryItem.objects.order_by('-created_at')[:5]:
    try:
        print(f" - {m.source}: {m.content.encode('utf-8', 'ignore').decode('utf-8')}")
    except: print(f" - (Content Error)")
